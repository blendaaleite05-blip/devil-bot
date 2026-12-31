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

async function abrirGerenciador(interaction, configuracao) {
  if (!configuracao.elementos.length) {
    await responder(
      interaction,
      'Seu painel ainda não possui elementos.'
    );
    return;
  }

  const opcoes = configuracao.elementos.slice(0, 25).map(
    (elemento, indice) => ({
      label: `${indice + 1}. ${elemento.tipo}`.slice(0, 100),
      description: String(
        elemento.conteudo ||
        elemento.texto ||
        elemento.url ||
        elemento.tipo
      ).slice(0, 100),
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
    content: 'Selecione o elemento que deseja administrar:',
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

  const linhas = [
    new ActionRowBuilder().addComponents(botoes)
  ];

  linhas.push(
    new ActionRowBuilder().addComponents(movimento)
  );

  await interaction.reply({
    content: `Elemento selecionado: **${elemento.tipo}**\nEscolha o que deseja fazer:`,
    components: linhas,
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
      'Este tipo de elemento não possui edição por formulário.'
    );
    return;
  }

  await interaction.showModal(modal);
}
export async function processarInteracaoPainel(interaction) {
  const customId = interaction.customId || '';

  if (!customId.startsWith('painel_editor:')) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await responder(
      interaction,
      'Você não tem autorização para administrar os painéis.'
    );
    return true;
  }

  if (!interaction.guildId) {
    await responder(
      interaction,
      'Este editor só pode ser utilizado dentro do servidor.'
    );
    return true;
  }

  const partes = customId.split(':');
  const acao = partes[1];

  try {
    const configuracao = await obterRascunhoPainel(
      interaction.guildId,
      interaction.user.id
    );

    // ADICIONAR TEXTO
    if (interaction.isButton() && acao === 'adicionar_texto') {
      await abrirModal(
        interaction,
        'Adicionar texto',
        'painel_editor:salvar_texto',
        [
          campo(
            'conteudo',
            'Conteúdo do texto',
            '',
            TextInputStyle.Paragraph,
            4000,
            true
          )
        ]
      );
      return true;
    }

    if (interaction.isModalSubmit() && acao === 'salvar_texto') {
      const conteudo = obterTexto(interaction, 'conteudo');

      if (!conteudo) {
        await responder(interaction, 'Digite o conteúdo do texto.');
        return true;
      }

      await adicionarElementoPainel(
        configuracao,
        'texto',
        { conteudo }
      );

      await responder(interaction, 'Texto adicionado ao painel!');
      return true;
    }

    // ADICIONAR IMAGEM
    if (interaction.isButton() && acao === 'adicionar_imagem') {
      await abrirModal(
        interaction,
        'Adicionar imagem',
        'painel_editor:salvar_imagem',
        [
          campo(
            'url',
            'URL da imagem',
            '',
            TextInputStyle.Short,
            1000,
            true
          )
        ]
      );
      return true;
    }

    if (interaction.isModalSubmit() && acao === 'salvar_imagem') {
      const url = obterTexto(interaction, 'url');

      if (!validarUrl(url) || !url) {
        await responder(
          interaction,
          'Informe uma URL HTTP ou HTTPS válida.'
        );
        return true;
      }

      await adicionarElementoPainel(
        configuracao,
        'imagem',
        { url }
      );

      await responder(interaction, 'Imagem adicionada ao painel!');
      return true;
    }

    // ADICIONAR GALERIA
    if (interaction.isButton() && acao === 'adicionar_galeria') {
      await abrirModal(
        interaction,
        'Adicionar galeria',
        'painel_editor:salvar_galeria',
        [
          campo(
            'imagens',
            'URLs das imagens, uma por linha',
            '',
            TextInputStyle.Paragraph,
            4000,
            true
          )
        ]
      );
      return true;
    }

    if (interaction.isModalSubmit() && acao === 'salvar_galeria') {
      const imagens = obterTexto(interaction, 'imagens')
        .split('\n')
        .map(url => url.trim())
        .filter(Boolean);

      if (
        !imagens.length ||
        imagens.length > 10 ||
        imagens.some(url => !validarUrl(url))
      ) {
        await responder(
          interaction,
          'Informe de 1 a 10 URLs HTTP ou HTTPS válidas, uma por linha.'
        );
        return true;
      }

      await adicionarElementoPainel(
        configuracao,
        'galeria',
        { imagens }
      );

      await responder(interaction, 'Galeria adicionada ao painel!');
      return true;
    }

    // ADICIONAR SEPARADOR
    if (interaction.isButton() && acao === 'adicionar_separador') {
      const botoes = [
        new ButtonBuilder()
          .setCustomId('painel_editor:separador_grande')
          .setLabel('Grande')
          .setStyle(ButtonStyle.Primary),

        new ButtonBuilder()
          .setCustomId('painel_editor:separador_pequeno')
          .setLabel('Pequeno')
          .setStyle(ButtonStyle.Secondary)
      ];

      await interaction.reply({
        content: 'Escolha o tamanho do separador:',
        components: [
          new ActionRowBuilder().addComponents(botoes)
        ],
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (
      interaction.isButton() &&
      ['separador_grande', 'separador_pequeno'].includes(acao)
    ) {
      await adicionarElementoPainel(
        configuracao,
        'separador',
        {
          tamanho: acao === 'separador_grande'
            ? 'grande'
            : 'pequeno'
        }
      );

      await responder(interaction, 'Separador adicionado!');
      return true;
    }

    // ADICIONAR BOTÃO
    if (interaction.isButton() && acao === 'adicionar_botao') {
      await abrirModal(
        interaction,
        'Adicionar botão',
        'painel_editor:salvar_botao',
        [
          campo('texto', 'Texto do botão', '', TextInputStyle.Short, 80, true),
          campo('url', 'Link de destino', '', TextInputStyle.Short, 1000, true),
          campo('emoji', 'Emoji opcional', '', TextInputStyle.Short, 100)
        ]
      );
      return true;
    }

    if (interaction.isModalSubmit() && acao === 'salvar_botao') {
      const texto = obterTexto(interaction, 'texto');
      const url = obterTexto(interaction, 'url');
      const emoji = obterTexto(interaction, 'emoji');

      if (!texto || !url || !validarUrl(url)) {
        await responder(
          interaction,
          'Informe um texto e um link HTTP ou HTTPS válido.'
        );
        return true;
      }

      await adicionarElementoPainel(
        configuracao,
        'botao',
        {
          texto,
          url,
          emoji: emoji || null
        }
      );

      await responder(interaction, 'Botão adicionado ao painel!');
      return true;
    }

    // APARÊNCIA
    if (interaction.isButton() && acao === 'aparencia') {
      await abrirModal(
        interaction,
        'Editar aparência',
        'painel_editor:salvar_aparencia',
        [
          campo('titulo', 'Título', configuracao.aparencia.titulo, TextInputStyle.Short, 256),
          campo('descricao', 'Descrição', configuracao.aparencia.descricao, TextInputStyle.Paragraph, 4000),
          campo('cor', 'Cor hexadecimal', configuracao.aparencia.cor, TextInputStyle.Short, 7),
          campo('banner', 'URL do banner', configuracao.aparencia.banner, TextInputStyle.Short, 1000),
          campo('thumbnail', 'URL da thumbnail', configuracao.aparencia.thumbnail, TextInputStyle.Short, 1000)
        ]
      );
      return true;
    }

    if (interaction.isModalSubmit() && acao === 'salvar_aparencia') {
      const titulo = obterTexto(interaction, 'titulo');
      const descricao = obterTexto(interaction, 'descricao');
      const cor = obterTexto(interaction, 'cor');
      const banner = obterTexto(interaction, 'banner');
      const thumbnail = obterTexto(interaction, 'thumbnail');

      if (cor && !/^#[0-9a-fA-F]{6}$/.test(cor)) {
        await responder(
          interaction,
          'A cor precisa estar no formato #8B1E3F.'
        );
        return true;
      }

      if (!validarUrl(banner) || !validarUrl(thumbnail)) {
        await responder(
          interaction,
          'As imagens precisam ter URLs HTTP ou HTTPS válidas.'
        );
        return true;
      }

      await atualizarAparenciaPainel(
        configuracao,
        {
          titulo,
          descricao,
          cor: cor || '#8B1E3F',
          banner: banner || null,
          thumbnail: thumbnail || null
        }
      );

      await responder(interaction, 'Aparência salva no rascunho!');
      return true;
    }