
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

import {
  publicarPainelTickets
} from './painel.js';

import {
  criarPainelAssuntosTickets
} from './assuntos.js';

async function obterCargosSuporte(guild, configuracao) {
  const ids = [
    ...new Set([
      ...(configuracao.suporte.cargosIds || []),
      ...(configuracao.suporte.cargoId
        ? [configuracao.suporte.cargoId]
        : [])
    ])
  ];

  const cargos = [];

  for (const id of ids) {
    const cargo = await guild.roles.fetch(id).catch(() => null);

    if (cargo) cargos.push(cargo);
  }

  return cargos;
}

async function criarEmbed(guild, configuracao) {
  const canalTickets = configuracao.canais.ticketsId
    ? `<#${configuracao.canais.ticketsId}>`
    : 'Não configurado';

  const categoria = configuracao.canais.categoriaId
    ? `<#${configuracao.canais.categoriaId}>`
    : 'Não configurada';

  const canalAvaliacoes = configuracao.canais.avaliacoesId
    ? `<#${configuracao.canais.avaliacoesId}>`
    : 'Não configurado';

  const cargos = await obterCargosSuporte(guild, configuracao);

  const textoCargos = cargos.length
    ? cargos.map(cargo => `<@&${cargo.id}>`).join('\n')
    : 'Nenhum cargo configurado';

  return new EmbedBuilder()
    .setColor(configuracao.painel.cor || '#8B1E3F')
    .setTitle('DIABAS — CENTRAL DE TICKETS')
    .setDescription(
      'Configure o sistema de atendimento diretamente por este painel.\n\n' +
      `**Sistema:** ${configuracao.ativo ? '🟢 Ativado' : '🔴 Desativado'}\n` +
      `**Painel de abertura:** ${configuracao.painel.mensagemId ? '🟢 Publicado' : '🔴 Não publicado'}\n\n` +
      '**CANAIS E CATEGORIA**\n' +
      `**Canal de tickets:** ${canalTickets}\n` +
      `**Categoria SUPORTE:** ${categoria}\n` +
      `**Canal de avaliações:** ${canalAvaliacoes}\n\n` +
      '**EQUIPE DE SUPORTE**\n' +
      `${textoCargos}\n\n` +
      `**Assuntos cadastrados:** ${configuracao.assuntos.length}/25`
    )
    .setFooter({
      text: 'DEVIL BOT • Administração de tickets'
    });
}

export async function criarPainelAdministracaoTickets(guildId, guild) {
  const configuracao = await obterConfiguracaoTickets(guildId);

  const servidor = guild ||
    await globalThis.__devilClient.guilds.fetch(guildId);

  const seletorTickets = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_tickets')
    .setPlaceholder('Selecionar canal de atendimento')
    .setChannelTypes([ChannelType.GuildText])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorCategoria = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:categoria')
    .setPlaceholder('Selecionar categoria SUPORTE')
    .setChannelTypes([ChannelType.GuildCategory])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorAvaliacoes = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_avaliacoes')
    .setPlaceholder('Selecionar canal de avaliações')
    .setChannelTypes([ChannelType.GuildText])
    .setMinValues(1)
    .setMaxValues(1);

  const seletorCargos = new RoleSelectMenuBuilder()
    .setCustomId('tickets:admin:cargos_suporte')
    .setPlaceholder('Selecionar cargos da equipe de suporte')
    .setMinValues(1)
    .setMaxValues(25);

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tickets:admin:publicar')
      .setLabel('Publicar painel')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('tickets:admin:assuntos')
      .setLabel('Gerenciar assuntos')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('tickets:admin:alternar')
      .setLabel(configuracao.ativo ? 'Desativar sistema' : 'Ativar sistema')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('tickets:admin:atualizar')
      .setLabel('Atualizar')
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    embeds: [await criarEmbed(servidor, configuracao)],
    components: [
      new ActionRowBuilder().addComponents(seletorTickets),
      new ActionRowBuilder().addComponents(seletorCategoria),
      new ActionRowBuilder().addComponents(seletorAvaliacoes),
      new ActionRowBuilder().addComponents(seletorCargos),
      botoes
    ]
  };
}

export async function processarAdministracaoTickets(interaction) {
  if (!interaction.customId?.startsWith('tickets:admin:')) {
    return false;
  }

  if (!interaction.guild) return true;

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
    const canal = await interaction.guild.channels
      .fetch(interaction.values[0])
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

    await salvarConfiguracaoTickets(interaction.guild.id, configuracao);
    await interaction.update(
      await criarPainelAdministracaoTickets(interaction.guild.id, interaction.guild)
    );
    return true;
  }

  if (interaction.isRoleSelectMenu()) {
    if (interaction.customId !== 'tickets:admin:cargos_suporte') {
      return true;
    }

    const cargosValidos = [];

    for (const cargoId of interaction.values) {
      const cargo = await interaction.guild.roles
        .fetch(cargoId)
        .catch(() => null);

      if (
        cargo &&
        !cargo.managed &&
        cargo.id !== interaction.guild.id
      ) {
        cargosValidos.push(cargo.id);
      }
    }

    if (!cargosValidos.length) {
      await interaction.reply({
        content: 'Selecione pelo menos um cargo válido para a equipe de suporte.',
        ephemeral: true
      });
      return true;
    }

    configuracao.suporte.cargosIds = [...new Set(cargosValidos)];
    configuracao.suporte.cargoId = cargosValidos[0];

    await salvarConfiguracaoTickets(interaction.guild.id, configuracao);

    await interaction.update(
      await criarPainelAdministracaoTickets(interaction.guild.id, interaction.guild)
    );
    return true;
  }

  if (!interaction.isButton()) return true;

  if (interaction.customId === 'tickets:admin:assuntos') {
    await interaction.reply({
      ...await criarPainelAssuntosTickets(interaction.guild.id),
      ephemeral: true
    });
    return true;
  }

  if (interaction.customId === 'tickets:admin:atualizar') {
    await interaction.update(
      await criarPainelAdministracaoTickets(interaction.guild.id, interaction.guild)
    );
    return true;
  }

  if (interaction.customId === 'tickets:admin:publicar') {
    await interaction.deferReply({ ephemeral: true });

    try {
      const resultado = await publicarPainelTickets({
        guild: interaction.guild,
        configuracao
      });

      await salvarConfiguracaoTickets(
        interaction.guild.id,
        resultado.configuracao
      );

      await interaction.message.edit(
        await criarPainelAdministracaoTickets(interaction.guild.id, interaction.guild)
      );

      await interaction.editReply(
        '🩸 Painel de abertura publicado ou atualizado com sucesso!'
      );
    } catch (erro) {
      console.error('Erro ao publicar painel de tickets:', erro);
      await interaction.editReply(
        `Não foi possível publicar o painel: ${erro.message}`
      );
    }
    return true;
  }

  if (interaction.customId === 'tickets:admin:alternar') {
    if (!configuracao.ativo) {
      const faltando = [];

      if (!configuracao.canais.ticketsId) faltando.push('canal de atendimento');
      if (!configuracao.canais.categoriaId) faltando.push('categoria SUPORTE');
      if (!configuracao.canais.avaliacoesId) faltando.push('canal de avaliações');

      const cargos = await obterCargosSuporte(
        interaction.guild,
        configuracao
      );

      if (!cargos.length) faltando.push('pelo menos um cargo de suporte');
      if (!configuracao.painel.mensagemId) faltando.push('publicação do painel');
      if (!configuracao.assuntos.some(assunto => assunto.ativo)) {
        faltando.push('pelo menos um assunto ativo');
      }

      if (faltando.length) {
        await interaction.reply({
          content: 'Antes de ativar, configure: ' + faltando.join(', ') + '.',
          ephemeral: true
        });
        return true;
      }
    }

    configuracao.ativo = !configuracao.ativo;
    await salvarConfiguracaoTickets(interaction.guild.id, configuracao);

    await interaction.update(
      await criarPainelAdministracaoTickets(interaction.guild.id, interaction.guild)
    );
    return true;
  }

  return true;
}
