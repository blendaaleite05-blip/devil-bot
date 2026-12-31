
import { processarResposta } from '../sistemas/verificação/resposta.js';

import {
  processarInteracaoEditor
} from '../sistemas/verificação/editor/interacoes.js';

import {
  processarBotoesEditor
} from '../sistemas/verificação/editor/botoes.js';

import {
  processarRecursosEditor
} from '../sistemas/verificação/editor/recursos.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    if (interaction.customId?.startsWith('verificacao_editor:')) {
      const botoesProcessados = await processarBotoesEditor(interaction);
      if (botoesProcessados) return;

      const recursosProcessados = await processarRecursosEditor(interaction);
      if (recursosProcessados) return;

      await processarInteracaoEditor(interaction);
      return;
    }

    if (
      interaction.isButton() &&
      interaction.customId.startsWith('verificacao:')
    ) {
      await processarResposta(interaction);
    }
  } catch (erro) {
    console.error('Erro ao processar interação:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Ocorreu um erro ao processar essa interação.',
        ephemeral: true
      }).catch(() => {});
    }
  }
}
