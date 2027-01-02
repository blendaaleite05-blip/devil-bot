import {
  processarSolicitacaoBoost
} from '../systems/vip/boost.js';

import {
  processarConfiguracaoBoost
} from '../systems/vip/configuracao_boost.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    const configuracaoProcessada =
      await processarConfiguracaoBoost(interaction);

    if (configuracaoProcessada) return;

    await processarSolicitacaoBoost(interaction);

  } catch (erro) {
    console.error(
      '[BOOST] Erro ao processar interação:',
      erro
    );

    const resposta = {
      content: 'Não foi possível processar essa ação. Tente novamente.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => null);
    } else {
      await interaction.reply(resposta).catch(() => null);
    }
  }
}