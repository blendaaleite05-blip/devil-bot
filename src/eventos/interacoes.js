
import { processarResposta } from '../sistemas/verificação/resposta.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  if (!interaction.isButton()) return;

  if (!interaction.customId.startsWith('verificacao:')) {
    return;
  }

  try {
    await processarResposta(interaction);
  } catch (erro) {
    console.error('Erro ao processar botão de verificação:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Ocorreu um erro ao processar sua resposta. Tente novamente.',
        ephemeral: true
      }).catch(() => {});
    }
  }
}
