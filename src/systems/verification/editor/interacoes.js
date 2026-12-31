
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

  if (valor !== undefined && valor !== null && valor !== '') {
    campo.setValue(String(valor));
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
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (!interaction.guildId) {
    await interaction.reply({
      content: 'Este editor só pode ser utilizado dentro do servidor.',
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const acao = interaction.customId.split(':')[1];

  // APARÊNCIA
  if (interaction.isButton() && acao === 'aparencia') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_aparencia')
      .setTitle('Editar aparência');

    modal.addComponents(
      criarCampo('titulo', 'Título do painel', cfg.aparencia.titulo),
      criarCampo('descricao', 'Descrição', cfg.aparencia.descricao, TextInputStyle.Paragraph),
      criarCampo('cor', 'Cor hexadecimal', cfg.aparencia.cor, TextInputStyle.Short, 7),
      criarCampo('autor', 'Nome do autor', cfg.aparencia.autor.nome || ''),
      criarCampo('banner', 'URL do banner', cfg.aparencia.banner || '')
    );

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.isModalSubmit() && acao === 'salvar_aparencia') {
    const cor = interaction.fields.getTextInputValue('cor').trim();

    if (!/^#[0-9A-Fa-f]{6}$/.test(cor)) {
      await interaction.reply({
        content: 'Informe uma cor válida, como #8B1E3F.',
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    const cfg = await obterPainelVerificacao(interaction.guildId);

    const autor = interaction.fields.getTextInputValue('autor').trim();
    const banner = interaction.fields.getTextInputValue('banner').trim();

    cfg.aparencia.titulo = interaction.fields.getTextInputValue('titulo').trim();
    cfg.aparencia.descricao = interaction.fields.getTextInputValue('descricao').trim();
    cfg.aparencia.cor = cor;
    cfg.aparencia.autor.ativo = Boolean(autor);
    cfg.aparencia.autor.nome = autor;
    cfg.aparencia.banner = banner || null;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Aparência salva no rascunho!',
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  // TEXTOS
  if (interaction.isButton() && acao === 'textos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_textos')
      .setTitle('Editar textos');

    modal.addComponents(
      criarCampo('titulo_indicacao', 'Título da indicação', cfg.textos.indicacao.titulo),
      criarCampo('descricao_indicacao', 'Descrição da indicação', cfg.textos.indicacao.descricao, TextInputStyle.Paragraph),
      criarCampo('titulo_codigo', 'Título do código', cfg.textos.codigo.titulo),
      criarCampo('descricao_codigo', 'Descrição do código', cfg.textos.codigo.descricao, TextInputStyle.Paragraph)
    );

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.isModalSubmit() && acao === 'salvar_textos') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    cfg.textos.indicacao.titulo = interaction.fields.getTextInputValue('titulo_indicacao').trim();
    cfg.textos.indicacao.descricao = interaction.fields.getTextInputValue('descricao_indicacao').trim();
    cfg.textos.codigo.titulo = interaction.fields.getTextInputValue('titulo_codigo').trim();
    cfg.textos.codigo.descricao = interaction.fields.getTextInputValue('descricao_codigo').trim();

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Textos atualizados e salvos!',
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  // ORGANIZAÇÃO
  if (interaction.isButton() && acao === 'organizacao') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:salvar_organizacao')
      .setTitle('Organização do painel');

    modal.addComponents(
      criarCampo('titulo_visivel', 'Mostrar título? (sim ou nao)', cfg.organizacao.mostrarTitulo ? 'sim' : 'nao'),
      criarCampo('descricao_visivel', 'Mostrar descrição? (sim ou nao)', cfg.organizacao.mostrarDescricao ? 'sim' : 'nao'),
      criarCampo('separador_grande', 'Separador grande? (sim ou nao)', cfg.organizacao.separadorGrande ? 'sim' : 'nao'),
      criarCampo('separador_pequeno', 'Separador pequeno? (sim ou nao)', cfg.organizacao.separadorPequeno ? 'sim' : 'nao')
    );

    await interaction.showModal(modal);
    return true;
  }

  if (interaction.isModalSubmit() && acao === 'salvar_organizacao') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const campos = [
      'titulo_visivel',
      'descricao_visivel',
      'separador_grande',
      'separador_pequeno'
    ];

    const valores = {};

    for (const campo of campos) {
      const resposta = interaction.fields.getTextInputValue(campo).trim().toLowerCase();

      if (!['sim', 'nao'].includes(resposta)) {
        await interaction.reply({
          content: 'Utilize somente "sim" ou "nao" em todos os campos.',
          flags: MessageFlags.Ephemeral
        });
        return true;
      }

      valores[campo] = resposta === 'sim';
    }

    cfg.organizacao.mostrarTitulo = valores.titulo_visivel;
    cfg.organizacao.mostrarDescricao = valores.descricao_visivel;
    cfg.organizacao.separadorGrande = valores.separador_grande;
    cfg.organizacao.separadorPequeno = valores.separador_pequeno;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Organização atualizada e salva no rascunho!',
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  // PRÉ-VISUALIZAÇÃO
  if (interaction.isButton() && acao === 'preview') {
    const cfg = await obterPainelVerificacao(interaction.guildId);
    const painel = renderizarPainelVerificacao(cfg);

    await interaction.reply({
      ...painel,
      flags: (painel.flags || 0) | MessageFlags.Ephemeral
    });

    return true;
  }

  // SALVAR RASCUNHO
  if (interaction.isButton() && acao === 'salvar') {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content: 'Seu rascunho foi salvo com sucesso no banco de dados!',
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}
