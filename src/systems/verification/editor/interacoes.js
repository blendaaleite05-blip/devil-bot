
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

function criarCampo(id, rotulo, valor, estilo = TextInputStyle.Short, limite = 1000) {
  const campo = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(rotulo)
    .setStyle(estilo)
    .setMaxLength(limite)
    .setRequired(true);

  if (valor) {
    campo.setValue(valor);
  }

  return new ActionRowBuilder().addComponents(campo);
}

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

  // EDITAR APARÊNCIA
  if (interaction.isButton() && acao === 'aparencia') {
    const cfg = await obterPainelVerificacao(interaction.guildId);
    const aparencia = cfg.aparencia;

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_aparencia')
      .setTitle('Editar aparência');

    modal.addComponents(
      criarCampo('titulo', 'Título do painel', aparencia.titulo),
      criarCampo('descricao', 'Descrição', aparencia.descricao, TextInputStyle.Paragraph),
      criarCampo('cor', 'Cor hexadecimal', aparencia.cor, TextInputStyle.Short, 7),
      criarCampo('autor', 'Nome do autor', aparencia.autor.nome || ''),
      criarCampo('banner', 'URL do banner', aparencia.banner || '')
    );

    await interaction.showModal(modal);
    return true;
  }

  // SALVAR APARÊNCIA
  if (interaction.isModalSubmit() && acao === 'salvar_aparencia') {
    const cor = interaction.fields.getTextInputValue('cor').trim();

    if (!/^#[0-9A-Fa-f]{6}$/.test(cor)) {
      await interaction.reply({
        content: 'Informe uma cor válida, como #8B1E3F.',
        ephemeral: true
      });
      return true;
    }

    const cfg = await obterPainelVerificacao(interaction.guildId);

    const nomeAutor = interaction.fields.getTextInputValue('autor').trim();
    const banner = interaction.fields.getTextInputValue('banner').trim();

    cfg.aparencia.titulo = interaction.fields.getTextInputValue('titulo').trim();
    cfg.aparencia.descricao = interaction.fields.getTextInputValue('descricao').trim();
    cfg.aparencia.cor = cor;
    cfg.aparencia.autor.ativo = Boolean(nomeAutor);
    cfg.aparencia.autor.nome = nomeAutor;
    cfg.aparencia.banner = banner || null;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Aparência salva no rascunho!',
      ephemeral: true
    });

    return true;
  }

  // EDITAR TEXTOS
  if (interaction.isButton() && acao === 'textos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_textos')
      .setTitle('Editar textos do painel');

    modal.addComponents(
      criarCampo(
        'titulo_indicacao',
        'Título da indicação',
        cfg.textos.indicacao.titulo
      ),
      criarCampo(
        'descricao_indicacao',
        'Descrição da indicação',
        cfg.textos.indicacao.descricao,
        TextInputStyle.Paragraph
      ),
      criarCampo(
        'titulo_codigo',
        'Título do código',
        cfg.textos.codigo.titulo
      ),
      criarCampo(
        'descricao_codigo',
        'Descrição do código',
        cfg.textos.codigo.descricao,
        TextInputStyle.Paragraph
      )
    );

    await interaction.showModal(modal);
    return true;
  }

  // SALVAR TEXTOS
  if (interaction.isModalSubmit() && acao === 'salvar_textos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    cfg.textos.indicacao.titulo =
      interaction.fields.getTextInputValue('titulo_indicacao').trim();

    cfg.textos.indicacao.descricao =
      interaction.fields.getTextInputValue('descricao_indicacao').trim();

    cfg.textos.codigo.titulo =
      interaction.fields.getTextInputValue('titulo_codigo').trim();

    cfg.textos.codigo.descricao =
      interaction.fields.getTextInputValue('descricao_codigo').trim();

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Textos atualizados e salvos no rascunho!',
      ephemeral: true
    });

    return true;
  }

  // PRÉ-VISUALIZAÇÃO
  if (interaction.isButton() && acao === 'preview') {
    const cfg = await obterPainelVerificacao(interaction.guildId);
    const painel = renderizarPainelVerificacao(cfg);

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
