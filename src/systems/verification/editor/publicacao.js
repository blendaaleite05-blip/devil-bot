
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  PermissionFlagsBits,
  MessageFlags
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

import {
  renderizarPainelVerificacao
} from './renderizar.js';

export async function processarPublicacaoEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesReconhecidas = [
    'publicacao',
    'selecionar_canal',
    'confirmar_publicacao'
  ];

  if (!acoesReconhecidas.includes(acao)) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para publicar este painel.',
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (!interaction.guildId || !interaction.guild) return false;

  // ABRIR SELETOR DE CANAL
  if (interaction.isButton() && acao === 'publicacao') {
    const seletor = new ChannelSelectMenuBuilder()
      .setCustomId('verificacao_editor:selecionar_canal')
      .setPlaceholder('Escolha onde publicar o painel')
      .setChannelTypes(
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement
      );

    await interaction.reply({
      content: '**Publicação do painel**\n\nSelecione o canal em que deseja publicar a verificação.',
      components: [
        new ActionRowBuilder().addComponents(seletor)
      ],
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  // SALVAR CANAL ESCOLHIDO
  if (
    interaction.isChannelSelectMenu() &&
    acao === 'selecionar_canal'
  ) {
    const canalId = interaction.values[0];

    const canal = await interaction.guild.channels.fetch(canalId);

    if (
      !canal ||
      ![
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement
      ].includes(canal.type)
    ) {
      await interaction.update({
        content: 'Não foi possível utilizar esse canal. Escolha um canal de texto.',
        components: []
      });
      return true;
    }

    const permissoes = canal.permissionsFor(interaction.client.user);

    const permissaoEmbed =
      await obterPainelVerificacao(interaction.guildId);

    const precisaEmbed =
      permissaoEmbed.formato === 'embed';

    if (
      !permissoes?.has(PermissionFlagsBits.ViewChannel) ||
      !permissoes?.has(PermissionFlagsBits.SendMessages) ||
      (
        precisaEmbed &&
        !permissoes?.has(PermissionFlagsBits.EmbedLinks)
      )
    ) {
      await interaction.update({
        content: 'Não tenho todas as permissões necessárias para publicar nesse canal.',
        components: []
      });
      return true;
    }

    const cfg = permissaoEmbed;

    cfg.publicacao.canalId = canal.id;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    const publicar = new ButtonBuilder()
      .setCustomId('verificacao_editor:confirmar_publicacao')
      .setLabel('Publicar painel')
      .setStyle(ButtonStyle.Success);

    await interaction.update({
      content: `Canal selecionado: <#${canal.id}>\n\nConfirme abaixo para publicar o painel.`,
      components: [
        new ActionRowBuilder().addComponents(publicar)
      ]
    });

    return true;
  }

  // PUBLICAR PAINEL
  if (
    interaction.isButton() &&
    acao === 'confirmar_publicacao'
  ) {
    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    });

    const cfg = await obterPainelVerificacao(interaction.guildId);

    if (!cfg.publicacao.canalId) {
      await interaction.editReply(
        'Escolha um canal antes de publicar.'
      );
      return true;
    }

    const canal = await interaction.guild.channels.fetch(
      cfg.publicacao.canalId
    );

    if (
      !canal ||
      ![
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement
      ].includes(canal.type)
    ) {
      await interaction.editReply(
        'O canal salvo não está disponível. Escolha outro canal.'
      );
      return true;
    }

    const permissoes = canal.permissionsFor(interaction.client.user);

    if (
      !permissoes?.has(PermissionFlagsBits.ViewChannel) ||
      !permissoes?.has(PermissionFlagsBits.SendMessages) ||
      (
        cfg.formato === 'embed' &&
        !permissoes?.has(PermissionFlagsBits.EmbedLinks)
      )
    ) {
      await interaction.editReply(
        'Não tenho todas as permissões necessárias para publicar nesse canal.'
      );
      return true;
    }

    // EVITAR PUBLICAÇÃO DUPLICADA
    if (cfg.publicacao.mensagemId && cfg.publicacao.canalId) {
      const mensagemExistente = await canal.messages.fetch(
        cfg.publicacao.mensagemId
      ).catch(() => null);

      if (mensagemExistente) {
        await interaction.editReply(
          `Já existe um painel registrado nesse canal: ${mensagemExistente.url}\n\nUtilize a opção **Editar painel publicado** para atualizar a mensagem existente.`
        );
        return true;
      }
    }

    const painel = renderizarPainelVerificacao(cfg);

    const mensagem = await canal.send(painel);

    cfg.publicacao.canalId = canal.id;
    cfg.publicacao.mensagemId = mensagem.id;
    cfg.publicacao.guildId = interaction.guildId;
    cfg.publicacao.linkMensagem = mensagem.url;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.editReply(
      `**Painel publicado com sucesso!**\n\nCanal: <#${canal.id}>\n[Ver mensagem publicada](${mensagem.url})`
    );

    return true;
  }

  return false;
}
