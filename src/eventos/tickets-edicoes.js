
import { banco } from '../database/conexao.js';
import { buscarTicketPorThread } from '../systems/tickets/operacoes.js';

export const nome = 'messageUpdate';

export async function executar(mensagemAntiga, mensagemNova) {
  if (!mensagemAntiga || !mensagemNova) return;

  try {
    if (mensagemNova.partial) {
      mensagemNova = await mensagemNova.fetch();
    }

    if (!mensagemNova.guild || !mensagemNova.channel?.isThread()) {
      return;
    }

    if (!mensagemNova.author || mensagemNova.author.bot) {
      return;
    }

    const ticket = await buscarTicketPorThread(
      mensagemNova.channel.id
    );

    if (!ticket || ticket.status !== 'aberto') return;

    let conexao;

    try {
      conexao = await banco.connect();

      await conexao.query('BEGIN');

      const resultado = await conexao.query(
        `SELECT conteudo
         FROM devil_ticket_mensagens
         WHERE mensagem_id = $1
         FOR UPDATE`,
        [mensagemNova.id]
      );

      let conteudoAnterior;

      if (resultado.rows.length > 0) {
        conteudoAnterior = resultado.rows[0].conteudo || '';
      } else {
        if (mensagemAntiga.partial) {
          await conexao.query('ROLLBACK');
          return;
        }

        conteudoAnterior = mensagemAntiga.content || '';
      }

      const conteudoNovo = mensagemNova.content || '';

      if (conteudoAnterior === conteudoNovo) {
        await conexao.query('ROLLBACK');
        return;
      }

      await conexao.query(
        `INSERT INTO devil_ticket_edicoes (
          ticket_id,
          guild_id,
          thread_id,
          mensagem_id,
          autor_id,
          conteudo_anterior,
          conteudo_novo
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          ticket.id,
          mensagemNova.guild.id,
          mensagemNova.channel.id,
          mensagemNova.id,
          mensagemNova.author.id,
          conteudoAnterior,
          conteudoNovo
        ]
      );

      await conexao.query(
        `INSERT INTO devil_ticket_mensagens (
          mensagem_id,
          ticket_id,
          guild_id,
          thread_id,
          autor_id,
          conteudo,
          atualizado_em
        )
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        ON CONFLICT (mensagem_id)
        DO UPDATE SET
          conteudo = EXCLUDED.conteudo,
          atualizado_em = NOW()`,
        [
          mensagemNova.id,
          ticket.id,
          mensagemNova.guild.id,
          mensagemNova.channel.id,
          mensagemNova.author.id,
          conteudoNovo
        ]
      );

      await conexao.query('COMMIT');

    } catch (erro) {
      if (conexao) {
        await conexao.query('ROLLBACK').catch(() => {});
      }

      throw erro;

    } finally {
      conexao?.release();
    }

  } catch (erro) {
    console.error(
      '[TICKETS] Erro ao registrar edição de mensagem:',
      erro
    );
  }
}
