
import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

export async function processarRecursosEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesReconhecidas = ['recursos', 'salvar_recursos'];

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

  if (!interaction.guildId) return false;

  if (interaction.isButton() && acao === 'recursos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_recursos')
      .setTitle('Métodos de entrada');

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

    modal.addComponents(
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
