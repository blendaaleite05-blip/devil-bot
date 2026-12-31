import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  MessageFlags
} from 'discord.js';

import { config } from '../../config/ambiente.js';

import {
  obterRascunhoPainel,
  adicionarElementoPainel,
  editarElementoPainel,
  removerElementoPainel,
  atualizarAparenciaPainel,
  atualizarOrganizacaoPainel,
  alterarFormatoPainel,
  salvarRascunhoPainel,
  reorganizarElementosPainel
} from './index.js';

import { renderizarPainel } from './renderizar.js';

function campo(
  id,
  titulo,
  valor = '',
  estilo = TextInputStyle.Short,
  limite = 1000,
  obrigatorio = false
) {
  const input = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(titulo)
    .setStyle(estilo)
    .setMaxLength(limite)
    .setRequired(obrigatorio);

  if (valor !== undefined && valor !== null && valor !== '') {
    input.setValue(String(valor).slice(0, limite));
  }

  return new ActionRowBuilder().addComponents(input);
}

async function responder(interaction, mensagem) {
  const resposta = {
    content: mensagem,
    flags: MessageFlags.Ephemeral
  };

  if (interaction.replied || interaction.deferred) {
    return interaction.followUp(resposta);
  }

  return interaction.reply(resposta);
}

async function abrirModal(interaction, titulo, id, campos) {
  const modal = new ModalBuilder()
    .setCustomId(id)
    .setTitle(titulo);

  modal.addComponents(...campos);

  await interaction.showModal(modal);
}

function obterTexto(interaction, id) {
  return interaction.fields.getTextInputValue(id).trim();
}

function validarUrl(url) {
  if (!url) return true;

  try {
    const endereco = new URL(url);

    return ['http:', 'https:'].includes(endereco.protocol);
  } catch {
    return false;
  }
}

function obterDescricaoElemento(elemento) {
  if (elemento.tipo === 'texto') {
    return elemento.conteudo || 'Texto sem conteúdo';
  }

  if (elemento.tipo === 'imagem') {
    return elemento.url || 'Imagem sem endereço';
  }

  if (elemento.tipo === 'galeria') {
    return `${elemento.imagens?.length || 0} imagens`;
  }

  if (elemento.tipo === 'botao') {
    return elemento.texto || 'Botão sem nome';
  }

  if (elemento.tipo === 'separador') {
    return `Separador ${elemento.tamanho || 'grande'}`;
  }

  return elemento.tipo;
}

async function abrirGerenciador(interaction, configuracao) {
  const elementos = configuracao.elementos || [];

  if (!elementos.length) {
    await responder(
      interaction,
      'Seu painel ainda não possui elementos para administrar.'
    );
    return;
  }

  const opcoes = elementos.slice(0, 25).map(
    (elemento, indice) => ({
      label: `${indice + 1}. ${elemento.tipo}`.slice(0, 100),

      description: obterDescricaoElemento(elemento).slice(0, 100),

      value: elemento.id
    })
  );

  const seletor = new StringSelectMenuBuilder()
    .setCustomId('painel_editor:selecionar_elemento')
    .setPlaceholder('Selecione um elemento')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(opcoes);

  await interaction.reply({
    content: `**Gerenciador de elementos**\nTotal: ${elementos.length}\n\nEscolha o elemento que deseja administrar:`,
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirAcoesElemento(interaction, configuracao, id) {
  const indice = configuracao.elementos.findIndex(
    elemento => elemento.id === id
  );

  if (indice === -1) {
    await responder(interaction, 'Esse elemento não foi encontrado.');
    return;
  }

  const elemento = configuracao.elementos[indice];

  const botoes = [
    new ButtonBuilder()
      .setCustomId(`painel_editor:editar:${id}`)
      .setLabel('Editar')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId(`painel_editor:remover:${id}`)
      .setLabel('Remover')
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId(`painel_editor:alternar:${id}`)
      .setLabel(elemento.ativo === false ? 'Ativar' : 'Desativar')
      .setStyle(ButtonStyle.Secondary)
  ];

  if (elemento.tipo === 'separador') {
    botoes.push(
      new ButtonBuilder()
        .setCustomId(`painel_editor:tamanho:${id}:grande`)
        .setLabel('Grande')
        .setStyle(ButtonStyle.Secondary),

      new ButtonBuilder()
        .setCustomId(`painel_editor:tamanho:${id}:pequeno`)
        .setLabel('Pequeno')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const movimento = [
    new ButtonBuilder()
      .setCustomId(`painel_editor:mover:${id}:cima`)
      .setLabel('Mover para cima')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(indice === 0),

    new ButtonBuilder()
      .setCustomId(`painel_editor:mover:${id}:baixo`)
      .setLabel('Mover para baixo')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(indice === configuracao.elementos.length - 1)
  ];

  await interaction.reply({
    content:
      `**Elemento selecionado:** ${elemento.tipo}\n` +
      `**Posição:** ${indice + 1} de ${configuracao.elementos.length}\n` +
      `**Estado:** ${elemento.ativo === false ? 'Desativado' : 'Ativado'}\n\n` +
      'Escolha uma ação:',
    components: [
      new ActionRowBuilder().addComponents(botoes),
      new ActionRowBuilder().addComponents(movimento)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirEdicaoElemento(interaction, configuracao, id) {
  const elemento = configuracao.elementos.find(
    item => item.id === id
  );

  if (!elemento) {
    await responder(interaction, 'Esse elemento não foi encontrado.');
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`painel_editor:salvar_edicao:${id}`)
    .setTitle('Editar elemento');

  if (elemento.tipo === 'texto') {
    modal.addComponents(
      campo(
        'conteudo',
        'Conteúdo do texto',
        elemento.conteudo,
        TextInputStyle.Paragraph,
        4000,
        true
      )
    );
  } else if (elemento.tipo === 'imagem') {
    modal.addComponents(
      campo(
        'url',
        'URL da imagem',
        elemento.url,
        TextInputStyle.Short,
        1000,
        true
      )
    );
  } else if (elemento.tipo === 'botao') {
    modal.addComponents(
      campo('texto', 'Texto do botão', elemento.texto, TextInputStyle.Short, 80, true),
      campo('url', 'Link do botão', elemento.url, TextInputStyle.Short, 1000, true),
      campo('emoji', 'Emoji opcional', elemento.emoji || '', TextInputStyle.Short, 100)
    );
  } else if (elemento.tipo === 'galeria') {
    modal.addComponents(
      campo(
        'imagens',
        'URLs das imagens, uma por linha',
        (elemento.imagens || []).join('\n'),
        TextInputStyle.Paragraph,
        4000,
        true
      )
    );
  } else {
    await responder(
      interaction,
      'Este tipo de elemento não precisa de formulário de edição.'
    );
    return;
  }

  await interaction.showModal(modal);
}