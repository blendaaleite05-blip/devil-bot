import { banco } from '../database/conexao.js';
import { buscarTicketPorThread } from '../systems/tickets/operacoes.js';

export const nome = 'messageUpdate';

export async function executar(mensagemAntiga, mensagemNova) {
  try {
    if (!mensagemAntiga || !mensagemNova) return;

    // Não buscar a mensagem antiga se ela for parcial:
    // o Discord pode retornar a versão já editada.
    if (mensagemAntiga.partial) return;

    if (mensagemNova.partial) {
      mensagemNova = await mensagemNova.fetch();
    }

    if (!mensagemNova.guild || !mensagemNova.channel?.isThread()) {
      return;
    }

    if (!mensagemNova.author || mensagemNova.author.bot) {
      return;
    }

    const conteudoAnterior = mensagemAntiga.content || '';
    const conteudoNovo = mensagemNova.content || '';

    if (conteudoAnterior === conteudoNovo) {
      return;
    }

    const ticket = await buscarTicketPorThread(
      mensagemNova.channel.id
    );

    if (!ticket || ticket.status !== 'aberto') return;

    await banco.query(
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

  } catch (erro) {
    console.error(
      'Erro ao registrar edição de mensagem em ticket:',
      erro
    );
  }
}