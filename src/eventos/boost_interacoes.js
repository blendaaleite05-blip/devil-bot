import {
  processarSolicitacaoBoost
} from '../systems/vip/boost.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    await processarSolicitacaoBoost(interaction);
  } catch (erro) {
    console.error(
      '[BOOST] Erro ao processar botão:',
      erro
    );

    const resposta = {
      content: 'Não foi possível processar sua solicitação. Tente novamente.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => null);
    } else {
      await interaction.reply(resposta).catch(() => null);
    }
  }
}