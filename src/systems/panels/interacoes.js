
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
  adicionarElementoPainel,
  editarElementoPainel,
  removerElementoPainel,
  salvarRascunhoPainel,
  reorganizarElementosPainel,
  obterRascunhoPainel
} from './index.js';

import { renderizarPainel } from './renderizar.js';

const ACOES_INTERNAS = [
  'vip:gerenciar:cargo',
  'vip:gerenciar:call',
  'vip:gerenciar:emoji',
  'vip:gerenciar:cor',
  'vip:gerenciar:renomear:cargo',
  'vip:gerenciar:renomear:call',
  'vip:gerenciar:limite',
  'vip:gerenciar:privar',
  'vip:gerenciar:desprivar',
  'vip:gerenciar:ocultar',
  'vip:gerenciar:mostrar'
];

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

function validarAcaoInterna(acao) {
  return ACOES_INTERNAS.includes(acao);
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

  if (
    elemento.tipo === 'botao' ||
    elemento.tipo === 'botao_acao'
  ) {
    return elemento.texto || 'Botão sem nome';
  }

  if (elemento.tipo === 'separador') {
    return `Separador ${elemento.tamanho || 'grande'}`;
  }

  return elemento.tipo || 'Elemento';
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

  const opcoes = elementos.slice(0, 25).map((elemento, indice) => ({
    label: `${indice + 1}. ${elemento.tipo}`.slice(0, 100),
    description: obterDescricaoElemento(elemento).slice(0, 100),
    value: elemento.id
  }));

  const seletor = new StringSelectMenuBuilder()
    .setCustomId('painel_editor:selecionar_elemento')
    .setPlaceholder('Selecione um elemento')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(opcoes);

  await interaction.reply({
    content:
      `**Gerenciador de elementos**\n` +
      `Total: ${elementos.length}\n\n` +
      'Escolha o elemento que deseja administrar:',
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
      `**Elemento:** ${elemento.tipo}\n` +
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

async function abrirModalAdicionarAcao(interaction) {
  const seletor = new StringSelectMenuBuilder()
    .setCustomId('painel_editor:escolher_acao')
    .setPlaceholder('Escolha a ação do botão')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions([
      {
        label: 'Criar cargo de amigos',
        value: 'vip:gerenciar:cargo'
      },
      {
        label: 'Criar call VIP',
        value: 'vip:gerenciar:call'
      },
      {
        label: 'Adicionar emoji ao cargo',
        value: 'vip:gerenciar:emoji'
      },
      {
        label: 'Definir cor do cargo',
        value: 'vip:gerenciar:cor'
      },
      {
        label: 'Renomear cargo',
        value: 'vip:gerenciar:renomear:cargo'
      },
      {
        label: 'Renomear call',
        value: 'vip:gerenciar:renomear:call'
      },
      {
        label: 'Alterar limite da call',
        value: 'vip:gerenciar:limite'
      },
      {
        label: 'Privar call',
        value: 'vip:gerenciar:privar'
      },
      {
        label: 'Desprivar call',
        value: 'vip:gerenciar:desprivar'
      },
      {
        label: 'Ocultar call',
        value: 'vip:gerenciar:ocultar'
      },
      {
        label: 'Mostrar call',
        value: 'vip:gerenciar:mostrar'
      }
    ]);

  await interaction.reply({
    content:
      '**Ação interna**\n' +
      'Escolha o que o botão deverá executar quando alguém clicar:',
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirModalTextoAcao(interaction, acao) {
  if (!validarAcaoInterna(acao)) {
    await responder(interaction, 'Essa ação não é permitida.');
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`painel_editor:salvar_acao:${acao}`)
    .setTitle('Configurar botão de ação');

  modal.addComponents(
    campo(
      'texto',
      'Texto exibido no botão',
      '',
      TextInputStyle.Short,
      80,
      true
    ),
    campo(
      'emoji',
      'Emoji do botão (opcional)',
      '',
      TextInputStyle.Short,
      100,
      false
    )
  );

  await interaction.showModal(modal);
}

async function salvarAcaoInterna(interaction, acao) {
  if (!validarAcaoInterna(acao)) {
    await responder(interaction, 'Essa ação não é permitida.');
    return;
  }

  const texto = obterTexto(interaction, 'texto');
  const emoji = obterTexto(interaction, 'emoji');

  if (!texto) {
    await responder(interaction, 'Informe o texto do botão.');
    return;
  }

  const configuracao = await obterRascunhoPainel(
    interaction.guildId,
    interaction.user.id
  );

  const dados = {
    texto,
    acao
  };

  if (emoji) {
    dados.emoji = emoji;
  }

  await adicionarElementoPainel(
    configuracao,
    'botao_acao',
    dados
  );

  await responder(
    interaction,
    'Botão de ação interna adicionado ao painel.'
  );
}

async function abrirModalAdicionarTexto(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_editor:salvar_texto')
    .setTitle('Adicionar texto');

  modal.addComponents(
    campo(
      'conteudo',
      'Conteúdo do texto',
      '',
      TextInputStyle.Paragraph,
      4000,
      true
    )
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarImagem(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_editor:salvar_imagem')
    .setTitle('Adicionar imagem');

  modal.addComponents(
    campo(
      'url',
      'Endereço da imagem',
      '',
      TextInputStyle.Short,
      1000,
      true
    )
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarBotao(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_editor:salvar_botao')
    .setTitle('Adicionar botão com link');

  modal.addComponents(
    campo('texto', 'Texto do botão', '', TextInputStyle.Short, 80, true),
    campo('url', 'Link do botão', '', TextInputStyle.Short, 1000, true),
    campo('emoji', 'Emoji (opcional)', '', TextInputStyle.Short, 100, false)
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarGaleria(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_editor:salvar_galeria')
    .setTitle('Adicionar galeria');

  modal.addComponents(
    campo(
      'urls',
      'Links das imagens separados por linha',
      '',
      TextInputStyle.Paragraph,
      4000,
      true
    )
  );

  await interaction.showModal(modal);
}

async function abrirModalAparencia(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_editor:salvar_aparencia')
    .setTitle('Aparência do painel');

  modal.addComponents(
    campo('cor', 'Cor hexadecimal', '', TextInputStyle.Short, 7, false),
    campo('titulo', 'Título do painel', '', TextInputStyle.Short, 256, false),
    campo('descricao', 'Descrição', '', TextInputStyle.Paragraph, 4000, false),
    campo('banner', 'URL do banner', '', TextInputStyle.Short, 1000, false),
    campo('miniatura', 'URL da miniatura', '', TextInputStyle.Short, 1000, false)
  );

  await interaction.showModal(modal);
}
