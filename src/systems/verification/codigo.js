
import { createHash, randomBytes } from 'node:crypto';
import { banco } from '../../database/conexao.js';

const CARACTERES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gerarCodigoCurto() {
  let codigo = '';

  for (let i = 0; i < 6; i++) {
    codigo += CARACTERES[
      randomBytes(1)[0] % CARACTERES.length
    ];
  }

  return codigo;
}

function gerarHash(codigo) {
  return createHash('sha256')
    .update(String(codigo).trim().toUpperCase())
    .digest('hex');
}

export async function gerarCodigo(
  usosMaximos = 1,
  validadeDias = 7
) {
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
          usos_maximos,
          expira_em
        )
        VALUES (
          $1,
          $2,
          CASE
            WHEN $3::INTEGER IS NULL THEN NULL
            ELSE NOW() + ($3::INTEGER * INTERVAL '1 day')
          END
        )
        RETURNING id, usos_maximos, expira_em`,
        [gerarHash(codigo), usosMaximos, validadeDias]
      );

      return {
        codigo,
        id: resultado.rows[0].id,
        usosMaximos: resultado.rows[0].usos_maximos,
        expiraEm: resultado.rows[0].expira_em
      };
    } catch (erro) {
      if (erro.code !== '23505') throw erro;
    }
  }

  throw new Error('Não foi possível gerar um código exclusivo.');
}

export async function validarCodigo(codigo) {
  if (typeof codigo !== 'string' || !codigo.trim()) {
    return { valido: false, motivo: 'Informe um código.' };
  }

  const resultado = await banco.query(
    `SELECT id, usos_maximos, usos_atuais, ativo, expira_em
     FROM codigos_acesso
     WHERE codigo_hash = $1
     LIMIT 1`,
    [gerarHash(codigo)]
  );

  if (resultado.rows.length === 0) {
    return { valido: false, motivo: 'Código inexistente.' };
  }

  const registro = resultado.rows[0];

  if (!registro.ativo) {
    return { valido: false, motivo: 'Código revogado ou utilizado.' };
  }

  if (
    registro.expira_em &&
    new Date(registro.expira_em) <= new Date()
  ) {
    await banco.query(
      `UPDATE codigos_acesso
       SET ativo = FALSE
       WHERE id = $1`,
      [registro.id]
    );

    return { valido: false, motivo: 'Código expirado.' };
  }

  if (Number(registro.usos_atuais) >= Number(registro.usos_maximos)) {
    return { valido: false, motivo: 'Limite de usos atingido.' };
  }

  return {
    valido: true,
    motivo: 'Código válido.',
    codigoId: registro.id
  };
}

/*
 * Conclui o uso do código e registra o membro
 * na mesma transação do PostgreSQL.
 *
 * Se qualquer operação falhar, nenhuma das duas
 * alterações será confirmada.
 */
export async function concluirVerificacaoComCodigo(
  codigoId,
  guildId,
  discordId
) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const consulta = await conexao.query(
      `SELECT id, usos_maximos, usos_atuais, ativo, expira_em
       FROM codigos_acesso
       WHERE id = $1
       FOR UPDATE`,
      [codigoId]
    );

    if (consulta.rows.length === 0) {
      throw new Error('Código não encontrado.');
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
         WHERE id = $1`,
        [codigoId]
      );

      throw new Error('Este código expirou.');
    }

    if (
      Number(codigo.usos_atuais) >=
      Number(codigo.usos_maximos)
    ) {
      throw new Error('Este código atingiu o limite de usos.');
    }

    await conexao.query(
      `UPDATE codigos_acesso
       SET usos_atuais = usos_atuais + 1,
           ativo = CASE
             WHEN usos_atuais + 1 >= usos_maximos
             THEN FALSE
             ELSE TRUE
           END
       WHERE id = $1`,
      [codigoId]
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
      VALUES ($1, $2, 'codigo', 'aprovado', NOW(), $1)`,
      [discordId, guildId]
    );

    await conexao.query('COMMIT');

    return {
      sucesso: true,
      mensagem: 'Verificação concluída com sucesso.'
    };
  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function consumirCodigo(codigoId) {
  const resultado = await banco.query(
    `UPDATE codigos_acesso
     SET usos_atuais = usos_atuais + 1,
         ativo = CASE
           WHEN usos_atuais + 1 >= usos_maximos
           THEN FALSE
           ELSE TRUE
         END
     WHERE id = $1
       AND ativo = TRUE
       AND usos_atuais < usos_maximos
       AND (expira_em IS NULL OR expira_em > NOW())
     RETURNING id, usos_atuais, usos_maximos`,
    [codigoId]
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

export async function revogarCodigo(id) {
  const resultado = await banco.query(
    `UPDATE codigos_acesso
     SET ativo = FALSE
     WHERE id = $1
       AND ativo = TRUE
     RETURNING id`,
    [id]
  );

  return resultado.rowCount > 0;
}
