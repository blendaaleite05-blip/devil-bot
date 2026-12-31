import { banco } from '../../database/conexao.js';

export async function criarIndicacao(
  solicitanteId,
  indicadorId,
  guildId
) {
  if (!solicitanteId || !indicadorId || !guildId) {
    throw new Error('Não foi possível identificar todos os envolvidos.');
  }

  if (solicitanteId === indicadorId) {
    throw new Error('Você não pode indicar a si mesmo.');
  }

  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(
      `SELECT pg_advisory_xact_lock(
        hashtext($1),
        hashtext($2)
      )`,
      [guildId, solicitanteId]
    );

    const indicador = await conexao.query(
      `SELECT verificado
       FROM membros
       WHERE discord_id = $1
         AND guild_id = $2
       LIMIT 1`,
      [indicadorId, guildId]
    );

    if (
      indicador.rows.length === 0 ||
      indicador.rows[0].verificado !== true
    ) {
      throw new Error(
        'Essa pessoa ainda não possui acesso liberado a este servidor.'
      );
    }

    // Encerra solicitações que já passaram das 24 horas.
    await conexao.query(
      `UPDATE verificacoes
       SET status = 'expirada',
           atualizado_em = NOW()
       WHERE solicitante_id = $1
         AND guild_id = $2
         AND status = 'pendente'
         AND expira_em IS NOT NULL
         AND expira_em <= NOW()`,
      [solicitanteId, guildId]
    );

    // Impede solicitações pendentes duplicadas.
    const pendente = await conexao.query(
      `SELECT id
       FROM verificacoes
       WHERE solicitante_id = $1
         AND guild_id = $2
         AND status = 'pendente'
         AND (
           expira_em IS NULL
           OR expira_em > NOW()
         )
       LIMIT 1`,
      [solicitanteId, guildId]
    );

    if (pendente.rows.length > 0) {
      throw new Error('Você já possui uma solicitação pendente.');
    }

    const solicitacao = await conexao.query(
      `INSERT INTO verificacoes (
        solicitante_id,
        indicador_id,
        guild_id,
        metodo,
        status,
        expira_em
      )
      VALUES (
        $1,
        $2,
        $3,
        'indicacao',
        'pendente',
        NOW() + INTERVAL '24 hours'
      )
      RETURNING id`,
      [solicitanteId, indicadorId, guildId]
    );

    await conexao.query('COMMIT');

    return solicitacao.rows[0].id;

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});
    throw erro;

  } finally {
    conexao.release();
  }
}

export async function consultarIndicacao(id, guildId = null) {
  if (!id) return null;

  const resultado = await banco.query(
    `SELECT *
     FROM verificacoes
     WHERE id = $1
       AND ($2::VARCHAR IS NULL OR guild_id = $2)
     LIMIT 1`,
    [id, guildId]
  );

  return resultado.rows[0] ?? null;
}