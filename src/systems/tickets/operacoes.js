
import { banco } from '../../database/conexao.js';

export async function registrarHistorico(
  ticketId,
  guildId,
  autorId,
  acao,
  detalhes = {}
) {
  await banco.query(
    `INSERT INTO devil_ticket_historico
      (ticket_id, guild_id, autor_id, acao, detalhes)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      ticketId,
      guildId,
      autorId,
      acao,
      JSON.stringify(detalhes)
    ]
  );
}

export async function criarRegistroTicket({
  guildId,
  canalPaiId,
  solicitanteId,
  assuntoId,
  assuntoNome
}) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const contador = await conexao.query(
      `INSERT INTO devil_ticket_contadores
        (guild_id, proximo_numero)
       VALUES ($1, 2)
       ON CONFLICT (guild_id)
       DO UPDATE SET
         proximo_numero =
           devil_ticket_contadores.proximo_numero + 1,
         atualizado_em = NOW()
       RETURNING proximo_numero - 1 AS numero`,
      [guildId]
    );

    const numero = Number(contador.rows[0].numero);

    const resultado = await conexao.query(
      `INSERT INTO devil_tickets (
        guild_id,
        numero,
        canal_pai_id,
        solicitante_id,
        assunto_id,
        assunto_nome
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        guildId,
        numero,
        canalPaiId,
        solicitanteId,
        assuntoId,
        assuntoNome
      ]
    );

    await conexao.query('COMMIT');

    return resultado.rows[0];
  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function registrarThreadTicket(
  ticketId,
  threadId
) {
  await banco.query(
    `UPDATE devil_tickets
     SET thread_id = $2,
         atualizado_em = NOW()
     WHERE id = $1`,
    [ticketId, threadId]
  );
}

export async function buscarTicketPorThread(threadId) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_tickets
     WHERE thread_id = $1
     LIMIT 1`,
    [threadId]
  );

  return resultado.rows[0] ?? null;
}

export async function buscarTicketPorId(ticketId) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_tickets
     WHERE id = $1
     LIMIT 1`,
    [ticketId]
  );

  return resultado.rows[0] ?? null;
}

export async function buscarTicketAbertoDaPessoa(
  guildId,
  solicitanteId
) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_tickets
     WHERE guild_id = $1
       AND solicitante_id = $2
       AND status = 'aberto'
     ORDER BY criado_em DESC
     LIMIT 1`,
    [guildId, solicitanteId]
  );

  return resultado.rows[0] ?? null;
}

export async function assumirTicket(
  ticketId,
  guildId,
  responsavelId
) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `UPDATE devil_tickets
       SET responsavel_id = $3,
           assumido_em = NOW(),
           atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $2
         AND status = 'aberto'
         AND responsavel_id IS NULL
       RETURNING *`,
      [ticketId, guildId, responsavelId]
    );

    if (!resultado.rows[0]) {
      await conexao.query('ROLLBACK');
      return null;
    }

    await conexao.query(
      `INSERT INTO devil_ticket_historico
        (ticket_id, guild_id, autor_id, acao, detalhes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        ticketId,
        guildId,
        responsavelId,
        'ticket_assumido',
        JSON.stringify({ responsavelId })
      ]
    );

    await conexao.query('COMMIT');

    return resultado.rows[0];

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function transferirTicket(
  ticketId,
  guildId,
  autorId,
  novoResponsavelId
) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const atual = await conexao.query(
      `SELECT responsavel_id
       FROM devil_tickets
       WHERE id = $1
         AND guild_id = $2
         AND status = 'aberto'
       FOR UPDATE`,
      [ticketId, guildId]
    );

    if (!atual.rows[0]) {
      await conexao.query('ROLLBACK');
      return null;
    }

    const responsavelAnterior =
      atual.rows[0].responsavel_id;

    const atualizado = await conexao.query(
      `UPDATE devil_tickets
       SET responsavel_id = $3,
           assumido_em = COALESCE(assumido_em, NOW()),
           atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $2
       RETURNING *`,
      [ticketId, guildId, novoResponsavelId]
    );

    await conexao.query(
      `INSERT INTO devil_ticket_historico
        (ticket_id, guild_id, autor_id, acao, detalhes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        ticketId,
        guildId,
        autorId,
        'ticket_transferido',
        JSON.stringify({
          responsavelAnterior,
          novoResponsavelId
        })
      ]
    );

    await conexao.query('COMMIT');

    return atualizado.rows[0];
  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function fecharRegistroTicket({
  ticketId,
  guildId,
  autorId,
  motivo = null,
  transcricao = null
}) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `UPDATE devil_tickets
       SET status = 'fechado',
           encerrado_por = $3,
           motivo_encerramento = $4,
           transcricao = $5,
           encerrado_em = NOW(),
           atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $2
         AND status = 'aberto'
       RETURNING *`,
      [
        ticketId,
        guildId,
        autorId,
        motivo,
        transcricao
      ]
    );

    if (!resultado.rows[0]) {
      await conexao.query('ROLLBACK');
      return null;
    }

    await conexao.query(
      `INSERT INTO devil_ticket_historico
        (ticket_id, guild_id, autor_id, acao, detalhes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        ticketId,
        guildId,
        autorId,
        'ticket_fechado',
        JSON.stringify({ motivo })
      ]
    );

    await conexao.query('COMMIT');

    return resultado.rows[0];
  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function buscarHistoricoTicket(ticketId) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_ticket_historico
     WHERE ticket_id = $1
     ORDER BY criado_em ASC`,
    [ticketId]
  );

  return resultado.rows;
}
