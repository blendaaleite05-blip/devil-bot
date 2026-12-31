
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder
} from 'discord.js';

import {
  verificarProprietaria
} from '../../utils/permissoes.js';

import {
  obterConfiguracaoWelcome,
  salvarConfiguracaoWelcome
} from './index.js';

async function criarPainelWelcome(guildId) {
  const configuracao = await obterConfiguracaoWelcome(guildId);

  const canal = configuracao.canalId
    ? `<#${configuracao.canalId}>`
    : 'Nenhum canal selecionado';

  const painel = new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('WELCOME — PAINEL DE ADMINISTRAÇÃO')
    .setDescription(
      'Configure as mensagens de entrada do servidor.\n\n' +
      `**Sistema:** ${configuracao.ativo ? 'Ativado' : 'Desativado'}\n` +
      `**Canal:** ${canal}\n` +
      `**Mensagens aleatórias:** ${configuracao.aleatorio ? 'Ativadas' : 'Desativadas'}\n` +
      `**Evitar repetição:** ${configuracao.evitarRepeticao ? 'Sim' : 'Não'}\n` +
      `**Tempo para apagar:** ${configuracao.tempoApagar} segundos\n\n` +
      'Selecione uma opção abaixo para administrar.'
    )
    .setFooter({
      text: 'DEVIL BOT • Administração'
    });

  const seletorCanal = new ChannelSelectMenuBuilder()
    .setCustomId('welcome:selecionar_canal')
    .setPlaceholder('Selecione o canal de entrada')
    .setChannelTypes([
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const linhaCanal = new ActionRowBuilder()
    .addComponents(seletorCanal);

  const linhaBotoes = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('welcome:alternar')
        .setLabel(
          configuracao.ativo
            ? 'Desativar sistema'
            : 'Ativar sistema'
        )
        .setStyle(
          configuracao.ativo
            ? ButtonStyle.Danger
            : ButtonStyle.Success
        ),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens')
        .setLabel('Gerenciar mensagens')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:atualizar')
        .setLabel('Atualizar painel')
        .setStyle(ButtonStyle.Primary)
    );

  return {
    embeds: [painel],
    components: [linhaCanal, linhaBotoes]
  };
}

export async function processarInteracaoWelcome(interaction) {
  if (!interaction.customId?.startsWith('welcome:')) {
    return false;
  }

  if (!interaction.guild) {
    return true;
  }

  if (!verificarProprietaria(interaction)) {
    await interaction.reply({
      content: 'Você não tem autorização para administrar esse sistema.',
      ephemeral: true
    });
    return true;
  }

  const configuracao = await obterConfiguracaoWelcome(
    interaction.guild.id
  );

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId !== 'welcome:selecionar_canal') {
      return true;
    }

    const canalId = interaction.values[0];

    const canal = await interaction.guild.channels
      .fetch(canalId)
      .catch(() => null);

    if (
      !canal ||
      !canal.isTextBased() ||
      !canal.isSendable()
    ) {
      await interaction.reply({
        content: 'Não consegui utilizar esse canal. Selecione outro.',
        ephemeral: true
      });
      return true;
    }

    configuracao.canalId = canal.id;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );

    return true;
  }

  if (!interaction.isButton()) {
    return true;
  }

  if (interaction.customId === 'welcome:alternar') {
    if (!configuracao.ativo && !configuracao.canalId) {
      await interaction.reply({
        content: 'Antes de ativar o sistema, selecione o canal de entrada.',
        ephemeral: true
      });
      return true;
    }

    configuracao.ativo = !configuracao.ativo;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );

    return true;
  }

  if (interaction.customId === 'welcome:atualizar') {
    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );

    return true;
  }

  if (interaction.customId === 'welcome:mensagens') {
    await interaction.reply({
      content: 'O gerenciamento das mensagens será aberto na próxima etapa de configuração.',
      ephemeral: true
    });

    return true;
  }

  return true;
}
