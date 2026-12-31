import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  RoleSelectMenuBuilder,
  PermissionFlagsBits
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

import {
  obterConfiguracao,
  salvarConfiguracao
} from '../../configuracoes/index.js';

export async function processarRecursosEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesReconhecidas = [
    'recursos',
    'salvar_recursos',
    'cargo',
    'selecionar_cargo'
  ];

  if (!acoesReconhecidas.includes(acao)) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para alterar esses recursos.',
      ephemeral: true
    });
    return true;
  }

  if (!interaction.guildId || !interaction.guild) {
    return false;
  }

  if (interaction.isButton() && acao === 'cargo') {
    const seletor = new RoleSelectMenuBuilder()
      .setCustomId('verificacao_editor:selecionar_cargo')
      .setPlaceholder('Selecione o cargo de membro verificado')
      .setMinValues(1)
      .setMaxValues(1);

    await interaction.reply({
      content: '**Cargo de verificado**\n\nSelecione o cargo que será entregue após a aprovação da verificação.',
      components: [
        new ActionRowBuilder().addComponents(seletor)
      ],
      ephemeral: true
    });

    return true;
  }

  if (
    interaction.isRoleSelectMenu() &&
    acao === 'selecionar_cargo'
  ) {
    const cargoId = interaction.values?.[0];

    if (!cargoId || cargoId === interaction.guildId) {
      await interaction.update({
        content: 'Esse cargo não pode ser utilizado.',
        components: []
      });
      return true;
    }

    const cargo = await interaction.guild.roles.fetch(cargoId);

    if (!cargo || cargo.managed) {
      await interaction.update({
        content: 'Esse cargo não existe ou não pode ser atribuído pelo bot.',
        components: []
      });
      return true;
    }

    const botMembro = await interaction.guild.members.fetchMe();

    if (!botMembro.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await interaction.update({
        content: 'O DEVIL BOT precisa da permissão Gerenciar Cargos.',
        components: []
      });
      return true;
    }

    if (botMembro.roles.highest.position <= cargo.position) {
      await interaction.update({
        content: 'O cargo do DEVIL BOT precisa estar acima do cargo selecionado na hierarquia do servidor.',
        components: []
      });
      return true;
    }

    await salvarConfiguracao(
      interaction.guildId,
      'cargo_verificado',
      cargo.id
    );

    await interaction.update({
      content: `Cargo de verificado configurado com sucesso: <@&${cargo.id}>`,
      components: []
    });

    return true;
  }

  if (interaction.isButton() && acao === 'recursos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const indicacao = new TextInputBuilder()
      .setCustomId('indicacao')
      .setLabel('Permitir indicação? (sim ou nao)')
      .setStyle(TextInputStyle.Short)
      .setValue(cfg.recursos.permitirIndicacao ? 'sim' : 'nao')
      .setRequired(true);

    const codigo = new TextInputBuilder()
      .setCustomId('codigo')
      .setLabel('Permitir código? (sim ou nao)')
      .setStyle(TextInputStyle.Short)
      .setValue(cfg.recursos.permitirCodigo ? 'sim' : 'nao')
      .setRequired(true);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_recursos')
      .setTitle('Métodos de entrada')
      .addComponents(
        new ActionRowBuilder().addComponents(indicacao),
        new ActionRowBuilder().addComponents(codigo)
      );

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.isModalSubmit() && acao === 'salvar_recursos') {
    const indicacao = interaction.fields
      .getTextInputValue('indicacao')
      .trim()
      .toLowerCase();

    const codigo = interaction.fields
      .getTextInputValue('codigo')
      .trim()
      .toLowerCase();

    if (
      !['sim', 'nao'].includes(indicacao) ||
      !['sim', 'nao'].includes(codigo)
    ) {
      await interaction.reply({
        content: 'Responda somente com "sim" ou "nao".',
        ephemeral: true
      });
      return true;
    }

    if (indicacao === 'nao' && codigo === 'nao') {
      await interaction.reply({
        content: 'Você precisa manter pelo menos um método de entrada ativo.',
        ephemeral: true
      });
      return true;
    }

    const cfg = await obterPainelVerificacao(interaction.guildId);

    cfg.recursos.permitirIndicacao = indicacao === 'sim';
    cfg.recursos.permitirCodigo = codigo === 'sim';

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Métodos de entrada atualizados e salvos no rascunho!',
      ephemeral: true
    });

    return true;
  }

  return false;
}