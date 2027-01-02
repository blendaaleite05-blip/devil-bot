
import {
  createHash,
  randomInt
} from 'node:crypto';

import { banco } from '../../database/conexao.js';

const CARACTERES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gerarCodigoCurto() {
  let codigo = '';

  for (let i = 0; i < 6; i++) {
    codigo += CARACTERES[randomInt(0, CARACTERES.length)];
  }

  return codigo;
}

function gerarHash(codigo) {
  return createHash('sha256')
    .update(String(codigo).trim().toUpperCase())
    .digest('hex');
}

function validarServidor(guildId) {
  if (typeof guildId !== 'string' || !/^\d{17,20}$/.test(guildId)) {
    throw new Error('Servidor inválido.');
  }
}

export async function gerarCodigo(
  guildId,
  usosMaximos = 1,
  validadeDias = 7
) {
  validarServidor(guildId);

  if (!Number.isInteger(usosMaximos) || usosMaximos < 1) {
    throw new Error('O limite de usos precisa ser maior que zero.');
  }

  if (
    validadeDias !== null &&
    (!Number.isInteger(validadeDias) || validadeDias < 1)
  ) {
    throw new Error('A validade precisa ser maior que zero ou nula.');
  }

  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const codigo = gerarCodigoCurto();

    try {
      const resultado = await banco.query(
        `INSERT INTO codigos_acesso (
          codigo_hash,
          guild_id,
          usos_maximos,
          expira_em
        )
        VALUES (
          $1,
          $2,
          $3,
          CASE
            WHEN $4::INTEGER IS NULL THEN NULL
            ELSE NOW() + ($4::INTEGER * INTERVAL '1 day')
          END
        )
        RETURNING id, usos_maximos, expira_em`,
        [
          gerarHash(codigo),
          guildId,
          usosMaximos,
          validadeDias
        ]
      );

      return {
        codigo,
        id: resultado.rows[0].id,
        guildId,
        usosMaximos: resultado.rows[0].usos_maximos,
        expiraEm: resultado.rows[0].expira_em
      };
    } catch (erro) {
      if (erro.code !== '23505') {
        throw erro;
      }
    }
  }

  throw new Error('Não foi possível gerar um código exclusivo.');
}

export async function validarCodigo(codigo, guildId) {
  validarServidor(guildId);

  if (typeof codigo !== 'string' || !codigo.trim()) {
    return {
      valido: false,
      motivo: 'Informe um código.'
    };
  }

  const resultado = await banco.query(
    `SELECT id, usos_maximos, usos_atuais, ativo, expira_em
     FROM codigos_acesso
     WHERE codigo_hash = $1
       AND guild_id = $2
     LIMIT 1`,
    [gerarHash(codigo), guildId]
  );

  if (resultado.rows.length === 0) {
    return {
      valido: false,
      motivo: 'Código inexistente ou não pertence a este servidor.'
    };
  }

  const registro = resultado.rows[0];

  if (!registro.ativo) {
    return {
      valido: false,
      motivo: 'Código revogado ou utilizado.'
    };
  }

  if (
    registro.expira_em &&
    new Date(registro.expira_em) <= new Date()
  ) {
    await banco.query(
      `UPDATE codigos_acesso
       SET ativo = FALSE
       WHERE id = $1
         AND guild_id = $2`,
      [registro.id, guildId]
    );

    return {
      valido: false,
      motivo: 'Código expirado.'
    };
  }

  if (
    Number(registro.usos_atuais) >=
    Number(registro.usos_maximos)
  ) {
    return {
      valido: false,
      motivo: 'Limite de usos atingido.'
    };
  }

  return {
    valido: true,
    motivo: 'Código válido.',
    codigoId: registro.id
  };
}

export async function concluirVerificacaoComCodigo(
  codigoId,
  guildId,
  discordId,
  executarLiberacao
) {
  validarServidor(guildId);

  if (typeof discordId !== 'string' || !/^\d{17,20}$/.test(discordId)) {
    throw new Error('Membro inválido.');
  }

  if (typeof executarLiberacao !== 'function') {
    throw new Error('A liberação do acesso não foi configurada.');
  }

  const conexao = await banco.connect();

  let transacaoAberta = false;
  let desfazerLiberacao = null;
  let liberacaoExecutada = false;

  try {
    await conexao.query('BEGIN');
    transacaoAberta = true;

    const consulta = await conexao.query(
      `SELECT id, guild_id, usos_maximos, usos_atuais, ativo, expira_em
       FROM codigos_acesso
       WHERE id = $1
         AND guild_id = $2
       FOR UPDATE`,
      [codigoId, guildId]
    );

    if (consulta.rows.length === 0) {
      throw new Error('Código não encontrado neste servidor.');
    }

    const codigo = consulta.rows[0];

    if (!codigo.ativo) {
      throw new Error('Este código foi revogado ou utilizado.');
    }

    if (
      codigo.expira_em &&
      new Date(codigo.expira_em) <= new Date()
    ) {
      await conexao.query(
        `UPDATE codigos_acesso
         SET ativo = FALSE
         WHERE id = $1
           AND guild_id = $2`,
        [codigoId, guildId]
      );

      await conexao.query('COMMIT');
      transacaoAberta = false;

      throw new Error('Este código expirou.');
    }

    if (
      Number(codigo.usos_atuais) >=
      Number(codigo.usos_maximos)
    ) {
      throw new Error('Este código atingiu o limite de usos.');
    }

    const membroExistente = await conexao.query(
      `SELECT verificado
       FROM membros
       WHERE guild_id = $1
         AND discord_id = $2
       FOR UPDATE`,
      [guildId, discordId]
    );

    if (membroExistente.rows[0]?.verificado) {
      throw new Error('Você já está verificado.');
    }

    // O código permanece bloqueado enquanto o Discord libera o cargo.
    desfazerLiberacao = await executarLiberacao();
    liberacaoExecutada = true;

    await conexao.query(
      `UPDATE codigos_acesso
       SET usos_atuais = usos_atuais + 1,
           ativo = CASE
             WHEN usos_atuais + 1 >= usos_maximos
             THEN FALSE
             ELSE TRUE
           END
       WHERE id = $1
         AND guild_id = $2`,
      [codigoId, guildId]
    );

    await conexao.query(
      `INSERT INTO membros (
        discord_id,
        guild_id,
        verificado
      )
      VALUES ($1, $2, TRUE)
      ON CONFLICT (guild_id, discord_id)
      DO UPDATE SET verificado = TRUE`,
      [discordId, guildId]
    );

    await conexao.query(
      `INSERT INTO verificacoes (
        solicitante_id,
        guild_id,
        metodo,
        status,
        respondido_em,
        respondido_por
      )
      VALUES ($1, $2, 'codigo', 'aprovada', NOW(), $1)`,
      [discordId, guildId]
    );

    await conexao.query('COMMIT');
    transacaoAberta = false;

    return {
      sucesso: true,
      mensagem: 'Verificação concluída com sucesso.'
    };
  } catch (erro) {
    if (transacaoAberta) {
      await conexao.query('ROLLBACK').catch(() => {});
    }

    if (liberacaoExecutada && typeof desfazerLiberacao === 'function') {
      await desfazerLiberacao().catch(erroCompensacao => {
        console.error(
          'Não foi possível desfazer a liberação do cargo:',
          erroCompensacao
        );
      });
    }

    throw erro;
  } finally {
    conexao.release();
  }
}

export async function consumirCodigo(codigoId, guildId) {
  validarServidor(guildId);

  const resultado = await banco.query(
    `UPDATE codigos_acesso
     SET usos_atuais = usos_atuais + 1,
         ativo = CASE
           WHEN usos_atuais + 1 >= usos_maximos
           THEN FALSE
           ELSE TRUE
         END
     WHERE id = $1
       AND guild_id = $2
       AND ativo = TRUE
       AND usos_atuais < usos_maximos
       AND (expira_em IS NULL OR expira_em > NOW())
     RETURNING id, usos_atuais, usos_maximos`,
    [codigoId, guildId]
  );

  if (resultado.rows.length === 0) {
    return {
      sucesso: false,
      motivo: 'O código expirou, foi revogado ou atingiu o limite de usos.'
    };
  }

  return {
    sucesso: true,
    ...resultado.rows[0]
  };
}

export async function revogarCodigo(id, guildId) {
  validarServidor(guildId);

  const resultado = await banco.query(
    `UPDATE codigos_acesso
     SET ativo = FALSE
     WHERE id = $1
       AND guild_id = $2
       AND ativo = TRUE
     RETURNING id`,
    [id, guildId]
  );

  return resultado.rowCount > 0;
}

export async function consultarBloqueioCodigo(guildId, discordId) {
  const resultado = await banco.query(
    `SELECT tentativas, inicio_janela, bloqueado_ate
     FROM tentativas_codigo
     WHERE guild_id = $1 AND discord_id = $2`,
    [guildId, discordId]
  );

  if (resultado.rows.length === 0) {
    return { bloqueado: false, tentativas: 0 };
  }

  const registro = resultado.rows[0];

  if (
    registro.bloqueado_ate &&
    new Date(registro.bloqueado_ate) > new Date()
  ) {
    return {
      bloqueado: true,
      ate: registro.bloqueado_ate,
      tentativas: Number(registro.tentativas)
    };
  }

  if (
    new Date(registro.inicio_janela).getTime() <=
    Date.now() - 15 * 60 * 1000
  ) {
    await banco.query(
      `UPDATE tentativas_codigo
       SET tentativas = 0,
           inicio_janela = NOW(),
           bloqueado_ate = NULL,
           atualizado_em = NOW()
       WHERE guild_id = $1 AND discord_id = $2`,
      [guildId, discordId]
    );

    return { bloqueado: false, tentativas: 0 };
  }

  return {
    bloqueado: false,
    tentativas: Number(registro.tentativas)
  };
}

export async function registrarFalhaCodigo(guildId, discordId) {
  const resultado = await banco.query(
    `INSERT INTO tentativas_codigo (
      guild_id,
      discord_id,
      tentativas,
      inicio_janela
    )
    VALUES ($1, $2, 1, NOW())
    ON CONFLICT (guild_id, discord_id)
    DO UPDATE SET
      tentativas = CASE
        WHEN tentativas_codigo.inicio_janela <= NOW() - INTERVAL '15 minutes'
        THEN 1
        ELSE tentativas_codigo.tentativas + 1
      END,
      inicio_janela = CASE
        WHEN tentativas_codigo.inicio_janela <= NOW() - INTERVAL '15 minutes'
        THEN NOW()
        ELSE tentativas_codigo.inicio_janela
      END,
      bloqueado_ate = CASE
        WHEN tentativas_codigo.inicio_janela <= NOW() - INTERVAL '15 minutes'
        THEN NULL
        WHEN tentativas_codigo.tentativas + 1 >= 5
        THEN NOW() + INTERVAL '15 minutes'
        ELSE tentativas_codigo.bloqueado_ate
      END,
      atualizado_em = NOW()
    RETURNING tentativas, bloqueado_ate`,
    [guildId, discordId]
  );

  return {
    tentativas: Number(resultado.rows[0].tentativas),
    bloqueado: Boolean(resultado.rows[0].bloqueado_ate),
    ate: resultado.rows[0].bloqueado_ate
  };
}

export async function limparTentativasCodigo(guildId, discordId) {
  await banco.query(
    `DELETE FROM tentativas_codigo
     WHERE guild_id = $1 AND discord_id = $2`,
    [guildId, discordId]
  );
}
