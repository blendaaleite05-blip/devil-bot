import { banco } from '../../database/conexao.js';

export async function registrarSolicitacaoVIP({
  guildId,
  usuarioId
}) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(
      `SELECT pg_advisory_xact_lock(
        hashtext($1),
        hashtext($2)
      )`,
      [guildId, usuarioId]
    );

    const existente = await conexao.query(
      `SELECT *
       FROM devil_vip_solicitacoes
       WHERE guild_id = $1
         AND usuario_id = $2
         AND status = 'pendente'
       ORDER BY criada_em DESC
       LIMIT 1`,
      [guildId, usuarioId]
    );

    if (existente.rows[0]) {
      await conexao.query('COMMIT');

      return {
        criada: false,
        solicitacao: existente.rows[0]
      };
    }

    const resultado = await conexao.query(
      `INSERT INTO devil_vip_solicitacoes (
        guild_id,
        usuario_id,
        status
      )
      VALUES ($1, $2, 'pendente')
      RETURNING *`,
      [guildId, usuarioId]
    );

    await conexao.query('COMMIT');

    return {
      criada: true,
      solicitacao: resultado.rows[0]
    };

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;

  } finally {
    conexao.release();
  }
}

export async function marcarSolicitacaoVIPAtendida({
  guildId,
  usuarioId
}) {
  const resultado = await banco.query(
    `UPDATE devil_vip_solicitacoes
     SET
       status = 'atendida',
       atendida_em = NOW()
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'pendente'
     RETURNING *`,
    [guildId, usuarioId]
  );

  return resultado.rows;
}

export async function cancelarSolicitacaoVIP({
  guildId,
  usuarioId
}) {
  const resultado = await banco.query(
    `UPDATE devil_vip_solicitacoes
     SET status = 'cancelada'
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'pendente'
     RETURNING *`,
    [guildId, usuarioId]
  );

  return resultado.rows;
}

export async function obterSolicitacaoPendenteVIP({
  guildId,
  usuarioId
}) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_vip_solicitacoes
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'pendente'
     ORDER BY criada_em DESC
     LIMIT 1`,
    [guildId, usuarioId]
  );

  return resultado.rows[0] || null;
}