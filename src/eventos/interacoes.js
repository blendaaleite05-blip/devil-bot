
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

import {
  processarFormatoEditor
} from '../sistemas/verificação/editor/formato.js';

import {
  processarPublicacaoEditor
} from '../sistemas/verificação/editor/publicacao.js';

import {
  processarEdicaoEditor
} from '../sistemas/verificação/editor/editar.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  try {
    if (interaction.customId?.startsWith('verificacao_editor:')) {
      if (await processarBotoesEditor(interaction)) return;

      if (await processarRecursosEditor(interaction)) return;

      if (await processarFormatoEditor(interaction)) return;

      if (await processarPublicacaoEditor(interaction)) return;

      if (await processarEdicaoEditor(interaction)) return;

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
