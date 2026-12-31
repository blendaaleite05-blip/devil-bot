
import { processarInteracaoPainel } from '../systems/panels/interacoes.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  if (!interaction.customId?.startsWith('painel_editor:')) {
    return;
  }

  try {
    await processarInteracaoPainel(interaction);
  } catch (erro) {
    console.error('Erro nas interações do painel universal:', erro);

    const resposta = {
      content: 'Não foi possível processar essa ação do painel.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => {});
    } else {
      await interaction.reply(resposta).catch(() => {});
    }
  }
}
