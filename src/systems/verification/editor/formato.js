
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

export async function processarFormatoEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesReconhecidas = [
    'formato',
    'formato_embed',
    'formato_container'
  ];

  if (!acoesReconhecidas.includes(acao)) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para alterar o formato.',
      ephemeral: true
    });
    return true;
  }

  if (!interaction.guildId) return false;

  if (interaction.isButton() && acao === 'formato') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const linha = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('verificacao_editor:formato_embed')
        .setLabel('Embed tradicional')
        .setStyle(
          cfg.formato === 'embed'
            ? ButtonStyle.Success
            : ButtonStyle.Secondary
        ),

      new ButtonBuilder()
        .setCustomId('verificacao_editor:formato_container')
        .setLabel('Container V2')
        .setStyle(
          cfg.formato === 'container'
            ? ButtonStyle.Success
            : ButtonStyle.Secondary
        )
    );

    await interaction.reply({
      content: `**Formato atual:** ${cfg.formato === 'embed' ? 'Embed tradicional' : 'Container V2'}\n\nEscolha o formato que deseja utilizar:`,
      components: [linha],
      ephemeral: true
    });

    return true;
  }

  if (
    interaction.isButton() &&
    ['formato_embed', 'formato_container'].includes(acao)
  ) {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    cfg.formato = acao === 'formato_embed' ? 'embed' : 'container';

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.update({
      content: `Formato alterado para **${cfg.formato === 'embed' ? 'Embed tradicional' : 'Container V2'}** e salvo no rascunho!`,
      components: []
    });

    return true;
  }

  return false;
}
