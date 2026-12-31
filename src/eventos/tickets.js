import {
  processarAberturaTicket
} from '../systems/tickets/abertura.js';

import {
  processarAcaoTicket
} from '../systems/tickets/acoes.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    const abriuTicket = await processarAberturaTicket(
      interaction
    );

    if (abriuTicket) return;

    const executouAcao = await processarAcaoTicket(
      interaction
    );

    if (executouAcao) return;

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