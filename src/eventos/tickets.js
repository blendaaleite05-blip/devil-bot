
import {
  processarAberturaTicket
} from '../systems/tickets/abertura.js';

import {
  processarAcaoTicket
} from '../systems/tickets/acoes.js';

import {
  processarCallTicket
} from '../systems/tickets/interacoes-call.js';

import {
  processarSalvarTicket
} from '../systems/tickets/transcricao.js';

import {
  processarFechamentoTicket
} from '../systems/tickets/fechamento.js';

import {
  processarAvaliacaoTicket,
  processarComentarioAvaliacao
} from '../systems/tickets/avaliacao.js';

export const nome = 'interactionCreate';

export async function executar(interaction, client) {
  try {
    // Disponibiliza o cliente para avaliações recebidas por DM.
    globalThis.__devilClient = client;

    if (await processarAberturaTicket(interaction)) return;

    if (await processarAcaoTicket(interaction)) return;

    if (await processarCallTicket(interaction)) return;

    if (await processarSalvarTicket(interaction)) return;

    if (await processarFechamentoTicket(interaction)) return;

    // O modal de comentário precisa ser tratado antes
    // do handler geral de avaliação.
    if (await processarComentarioAvaliacao(interaction)) return;

    if (await processarAvaliacaoTicket(interaction)) return;

  } catch (erro) {
    console.error(
      'Erro no sistema de tickets:',
      erro
    );

    if (!interaction.isRepliable()) return;

    const mensagem = {
      content: 'Ocorreu um erro ao processar essa ação. Tente novamente.',
      ephemeral: true
    };

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(mensagem).catch(() => {});
    } else {
      await interaction.reply(mensagem).catch(() => {});
    }
  }
}
