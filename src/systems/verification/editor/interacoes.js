
import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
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

export async function processarInteracaoEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para editar este painel.',
      ephemeral: true
    });
    return true;
  }

  if (!interaction.guildId) {
    await interaction.reply({
      content: 'Este editor só pode ser utilizado dentro do servidor.',
      ephemeral: true
    });
    return true;
  }

  const acao = interaction.customId.split(':')[1];

  if (interaction.isButton() && acao === 'aparencia') {
    const configuracao = await obterPainelVerificacao(
      interaction.guildId
    );

    const aparencia = configuracao.aparencia;

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_aparencia')
      .setTitle('Editar aparência do painel');

    const titulo = new TextInputBuilder()
      .setCustomId('titulo')
      .setLabel('Título do painel')
      .setStyle(TextInputStyle.Short)
      .setMaxLength(100)
      .setRequired(true)
      .setValue(aparencia.titulo);

    const descricao = new TextInputBuilder()
      .setCustomId('descricao')
      .setLabel('Descrição')
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(1000)
      .setRequired(true)
      .setValue(aparencia.descricao);

    const cor = new TextInputBuilder()
      .setCustomId('cor')
      .setLabel('Cor hexadecimal (ex: #8B1E3F)')
      .setStyle(TextInputStyle.Short)
      .setMaxLength(7)
      .setRequired(true)
      .setValue(aparencia.cor);

    const autor = new TextInputBuilder()
      .setCustomId('autor')
      .setLabel('Nome do autor (opcional)')
      .setStyle(TextInputStyle.Short)
      .setMaxLength(100)
      .setRequired(false)
      .setValue(aparencia.autor.nome || '');

    const banner = new TextInputBuilder()
      .setCustomId('banner')
      .setLabel('URL do banner (opcional)')
      .setStyle(TextInputStyle.Short)
      .setMaxLength(500)
      .setRequired(false)
      .setValue(aparencia.banner || '');

    modal.addComponents(
      new ActionRowBuilder().addComponents(titulo),
      new ActionRowBuilder().addComponents(descricao),
      new ActionRowBuilder().addComponents(cor),
      new ActionRowBuilder().addComponents(autor),
      new ActionRowBuilder().addComponents(banner)
    );

    await interaction.showModal(modal);
    return true;
  }

  if (
    interaction.isModalSubmit() &&
    acao === 'salvar_aparencia'
  ) {
    const cor = interaction.fields.getTextInputValue('cor').trim();

    if (!/^#[0-9A-Fa-f]{6}$/.test(cor)) {
      await interaction.reply({
        content: 'Informe uma cor hexadecimal válida, como #8B1E3F.',
        ephemeral: true
      });
      return true;
    }

    const configuracao = await obterPainelVerificacao(
      interaction.guildId
    );

    const nomeAutor = interaction.fields
      .getTextInputValue('autor')
      .trim();

    const banner = interaction.fields
      .getTextInputValue('banner')
      .trim();

    configuracao.aparencia.titulo =
      interaction.fields.getTextInputValue('titulo').trim();

    configuracao.aparencia.descricao =
      interaction.fields.getTextInputValue('descricao').trim();

    configuracao.aparencia.cor = cor;
    configuracao.aparencia.autor.ativo = Boolean(nomeAutor);
    configuracao.aparencia.autor.nome = nomeAutor;
    configuracao.aparencia.banner = banner || null;

    await salvarRascunhoPainel(
      interaction.guildId,
      configuracao
    );

    await interaction.reply({
      content: 'Aparência atualizada e salva no rascunho!',
      ephemeral: true
    });

    return true;
  }

  if (interaction.isButton() && acao === 'preview') {
    const configuracao = await obterPainelVerificacao(
      interaction.guildId
    );

    const painel = renderizarPainelVerificacao(configuracao);

    const flags = painel.flags
      ? painel.flags | MessageFlags.Ephemeral
      : MessageFlags.Ephemeral;

    await interaction.reply({
      ...painel,
      flags
    });

    return true;
  }

  await interaction.reply({
    content: 'Essa seção ainda está sendo preparada.',
    ephemeral: true
  });

  return true;
}
