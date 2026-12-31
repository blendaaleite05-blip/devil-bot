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

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    if (await processarAberturaTicket(interaction)) return;

    if (await processarAcaoTicket(interaction)) return;

    if (await processarCallTicket(interaction)) return;

    if (await processarSalvarTicket(interaction)) return;

    if (await processarFechamentoTicket(interaction)) return;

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