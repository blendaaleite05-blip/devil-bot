import {
  processarAberturaTicket
} from '../systems/tickets/abertura.js';

export const nome = 'tickets';

export async function executar(interaction) {
  try {
    const processou = await processarAberturaTicket(
      interaction
    );

    if (processou) return;
  } catch (erro) {
    console.error(
      'Erro no evento de tickets:',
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