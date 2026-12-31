import { MessageFlags } from 'discord.js';

import {
  processarInteracaoPainel
} from '../systems/panels/interacoes.js';

import {
  processarInteracaoPublicacao
} from '../systems/panels/publicacao.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  const customId = interaction.customId || '';

  const ehPublicacao =
    customId === 'painel_editor:publicar' ||
    customId === 'painel_editor:carregar' ||
    customId === 'painel_editor:editar_link' ||
    customId.startsWith('painel_publicacao:');

  const ehEditor = customId.startsWith('painel_editor:');

  if (!ehPublicacao && !ehEditor) return;

  try {
    if (ehPublicacao) {
      await processarInteracaoPublicacao(interaction);
      return;
    }

    await processarInteracaoPainel(interaction);

  } catch (erro) {
    console.error(
      '[PAINÉIS] Erro ao processar interação:',
      erro
    );

    const resposta = {
      content: 'Ocorreu um erro ao executar essa ação. Tente novamente.',
      flags: MessageFlags.Ephemeral
    };

    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(resposta);
      } else {
        await interaction.reply(resposta);
      }
    } catch (erroResposta) {
      console.error(
        '[PAINÉIS] Não foi possível enviar a resposta:',
        erroResposta
      );
    }
  }
}