
import { banco } from '../database/conexao.js';
import { buscarTicketPorThread } from '../systems/tickets/operacoes.js';

export const nome = 'messageCreate';

export async function executar(mensagem) {
  try {
    if (!mensagem || !mensagem.guild) return;
    if (!mensagem.channel?.isThread()) return;
    if (!mensagem.author || mensagem.author.bot) return;

    const ticket = await buscarTicketPorThread(mensagem.channel.id);

    if (!ticket || ticket.status !== 'aberto') return;

    await banco.query(
      `INSERT INTO devil_ticket_mensagens (
        mensagem_id,
        ticket_id,
        guild_id,
        thread_id,
        autor_id,
        conteudo
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (mensagem_id) DO NOTHING`,
      [
        mensagem.id,
        ticket.id,
        mensagem.guild.id,
        mensagem.channel.id,
        mensagem.author.id,
        mensagem.content || ''
      ]
    );
  } catch (erro) {
    console.error(
      '[TICKETS] Erro ao salvar mensagem para histórico:',
      erro
    );
  }
}
