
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
    .update(codigo.trim().toUpperCase())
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
    const codigoHash = gerarHash(codigo);

    try {
      const resultado = await banco.query(
        `INSERT INTO codigos_acesso
          (codigo_hash, usos_maximos, expira_em)
         VALUES (
           $1,
           $2,
           CASE
             WHEN $3::INTEGER IS NULL THEN NULL
             ELSE NOW() + ($3::INTEGER * INTERVAL '1 day')
           END
         )
         RETURNING id, usos_maximos, expira_em`,
        [codigoHash, usosMaximos, validadeDias]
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
  const codigoHash = gerarHash(codigo);

  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `SELECT * FROM codigos_acesso
       WHERE codigo_hash = $1
       FOR UPDATE`,
      [codigoHash]
    );

    if (resultado.rows.length === 0) {
      await conexao.query('ROLLBACK');
      return { valido: false, motivo: 'Código inexistente.' };
    }

    const registro = resultado.rows[0];

    if (!registro.ativo) {
      await conexao.query('ROLLBACK');
      return { valido: false, motivo: 'Código revogado ou utilizado.' };
    }

    if (
      registro.expira_em &&
      new Date(registro.expira_em) <= new Date()
    ) {
      await conexao.query(
        `UPDATE codigos_acesso
         SET ativo = FALSE
         WHERE id = $1`,
        [registro.id]
      );

      await conexao.query('COMMIT');

      return { valido: false, motivo: 'Código expirado.' };
    }

    if (registro.usos_atuais >= registro.usos_maximos) {
      await conexao.query('ROLLBACK');
      return { valido: false, motivo: 'Limite de usos atingido.' };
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
      [registro.id]
    );

    await conexao.query('COMMIT');

    return {
      valido: true,
      motivo: 'Código aceito.'
    };

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function revogarCodigo(id) {
  const resultado = await banco.query(
    `UPDATE codigos_acesso
     SET ativo = FALSE
     WHERE id = $1
     RETURNING id`,
    [id]
  );

  return resultado.rowCount > 0;
}
