
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  RoleSelectMenuBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  salvarConfiguracaoTickets
} from './configuracao.js';

function criarEmbed(configuracao) {
  const canalTickets = configuracao.canais.ticketsId
    ? `<#${configuracao.canais.ticketsId}>`
    : 'Não configurado';

  const categoria = configuracao.canais.categoriaId
    ? `<#${configuracao.canais.categoriaId}>`
    : 'Não configurada';

  const canalAvaliacoes = configuracao.canais.avaliacoesId
    ? `<#${configuracao.canais.avaliacoesId}>`
    : 'Não configurado';

  const cargoSuporte = configuracao.suporte.cargoId
    ? `<@&${configuracao.suporte.cargoId}>`
    : 'Não configurado';

  return new EmbedBuilder()
    .setColor(configuracao.painel.cor || '#8B1E3F')
    .setTitle('DIABAS — CENTRAL DE TICKETS')
    .setDescription(
      'Configure o sistema de atendimento da comunidade diretamente por este painel.\n\n' +
      `**Sistema:** ${configuracao.ativo ? '🟢 Ativado' : '🔴 Desativado'}\n\n` +
      '**CANAIS E CATEGORIA**\n' +
      `**Canal de tickets:** ${canalTickets}\n` +
      `**Categoria SUPORTE:** ${categoria}\n` +
      `**Canal de avaliações:** ${canalAvaliacoes}\n\n` +
      '**EQUIPE**\n' +
      `**Cargo de suporte:** ${cargoSuporte}\n\n` +
      '**PRÓXIMA ETAPA**\n' +
      'Depois de configurar esses campos, você poderá administrar os assuntos, mensagens, aparência, avaliações e demais recursos.'
    )
    .setFooter({
      text: 'DEVIL BOT • Administração de tickets'
    });
}

export async function criarPainelAdministracaoTickets(guildId) {
  const configuracao = await obterConfiguracaoTickets(guildId);

  const seletorTickets = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_tickets')
    .setPlaceholder('Selecionar canal de atendimento')
    .setChannelTypes([
      ChannelType.GuildText
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorCategoria = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:categoria')
    .setPlaceholder('Selecionar categoria SUPORTE')
    .setChannelTypes([
      ChannelType.GuildCategory
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorAvaliacoes = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_avaliacoes')
    .setPlaceholder('Selecionar canal de avaliações')
    .setChannelTypes([
      ChannelType.GuildText
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorCargo = new RoleSelectMenuBuilder()
    .setCustomId('tickets:admin:cargo_suporte')
    .setPlaceholder('Selecionar cargo de suporte')
    .setMinValues(1)
    .setMaxValues(1);

  const botoes = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('tickets:admin:alternar')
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
        .setCustomId('tickets:admin:atualizar')
        .setLabel('Atualizar painel')
        .setStyle(ButtonStyle.Primary)
    );

  return {
    embeds: [criarEmbed(configuracao)],
    components: [
      new ActionRowBuilder().addComponents(seletorTickets),
      new ActionRowBuilder().addComponents(seletorCategoria),
      new ActionRowBuilder().addComponents(seletorAvaliacoes),
      new ActionRowBuilder().addComponents(seletorCargo),
      botoes
    ]
  };
}

export async function processarAdministracaoTickets(interaction) {
  if (!interaction.customId?.startsWith('tickets:admin:')) {
    return false;
  }

  if (!interaction.guild) {
    return true;
  }

  if (interaction.user.id !== process.env.OWNER_ID) {
    await interaction.reply({
      content: 'Somente a proprietária pode administrar os tickets.',
      ephemeral: true
    });

    return true;
  }

  const configuracao = await obterConfiguracaoTickets(
    interaction.guild.id
  );

  if (interaction.isChannelSelectMenu()) {
    const canalId = interaction.values[0];

    const canal = await interaction.guild.channels
      .fetch(canalId)
      .catch(() => null);

    if (!canal) {
      await interaction.reply({
        content: 'Não consegui encontrar esse canal.',
        ephemeral: true
      });

      return true;
    }

    if (interaction.customId === 'tickets:admin:canal_tickets') {
      if (canal.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: 'Selecione um canal de texto normal.',
          ephemeral: true
        });

        return true;
      }

      configuracao.canais.ticketsId = canal.id;
    }

    if (interaction.customId === 'tickets:admin:categoria') {
      if (canal.type !== ChannelType.GuildCategory) {
        await interaction.reply({
          content: 'Selecione uma categoria válida.',
          ephemeral: true
        });

        return true;
      }

      configuracao.canais.categoriaId = canal.id;
    }

    if (interaction.customId === 'tickets:admin:canal_avaliacoes') {
      if (canal.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: 'Selecione um canal de texto normal.',
          ephemeral: true
        });

        return true;
      }

      configuracao.canais.avaliacoesId = canal.id;
    }

    await salvarConfiguracaoTickets(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelAdministracaoTickets(
        interaction.guild.id
      )
    );

    return true;
  }

  if (interaction.isRoleSelectMenu()) {
    if (interaction.customId !== 'tickets:admin:cargo_suporte') {
      return true;
    }

    const cargoId = interaction.values[0];

    const cargo = await interaction.guild.roles
      .fetch(cargoId)
      .catch(() => null);

    if (!cargo || cargo.managed || cargo.id === interaction.guild.id) {
      await interaction.reply({
        content: 'Selecione um cargo válido para a equipe de suporte.',
        ephemeral: true
      });

      return true;
    }

    configuracao.suporte.cargoId = cargo.id;

    await salvarConfiguracaoTickets(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelAdministracaoTickets(
        interaction.guild.id
      )
    );

    return true;
  }

  if (!interaction.isButton()) {
    return true;
  }

  if (interaction.customId === 'tickets:admin:atualizar') {
    await interaction.update(
      await criarPainelAdministracaoTickets(
        interaction.guild.id
      )
    );

    return true;
  }

  if (interaction.customId === 'tickets:admin:alternar') {
    if (!configuracao.ativo) {
      const faltando = [];

      if (!configuracao.canais.ticketsId) {
        faltando.push('canal de atendimento');
      }

      if (!configuracao.canais.categoriaId) {
        faltando.push('categoria SUPORTE');
      }

      if (!configuracao.canais.avaliacoesId) {
        faltando.push('canal de avaliações');
      }

      if (!configuracao.suporte.cargoId) {
        faltando.push('cargo de suporte');
      }

      if (faltando.length > 0) {
        await interaction.reply({
          content:
            'Antes de ativar o sistema, configure: ' +
            faltando.join(', ') + '.',
          ephemeral: true
        });

        return true;
      }
    }

    configuracao.ativo = !configuracao.ativo;

    await salvarConfiguracaoTickets(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelAdministracaoTickets(
        interaction.guild.id
      )
    );

    return true;
  }

  return true;
}
