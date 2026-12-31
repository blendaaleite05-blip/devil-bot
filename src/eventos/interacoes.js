
import {
  processarResposta
} from '../sistemas/verificação/resposta.js';

import {
  processarInteracaoEditor
} from '../sistemas/verificação/editor/interacoes.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    // Editor do painel de verificação
    if (
      interaction.customId?.startsWith('verificacao_editor:')
    ) {
      await processarInteracaoEditor(interaction);
      return;
    }

    // Aprovação e recusa de indicações
    if (
      interaction.isButton() &&
      interaction.customId.startsWith('verificacao:')
    ) {
      await processarResposta(interaction);
    }

  } catch (erro) {
    console.error(
      'Erro ao processar interação:',
      erro
    );

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Ocorreu um erro ao processar essa interação.',
        ephemeral: true
      }).catch(() => {});
    }
  }
}
