
import {
  processarInteracaoWelcome
} from '../systems/welcome/interacoes.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  if (!interaction.customId?.startsWith('welcome:')) {
    return;
  }

  try {
    await processarInteracaoWelcome(interaction);
  } catch (erro) {
    console.error('Erro no sistema WELCOME:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Ocorreu um erro ao executar essa opção. Tente novamente.',
        ephemeral: true
      }).catch(() => {});
    }
  }
}
