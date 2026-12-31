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
export async function processarInteracaoPainel(interaction) {
  if (!interaction.customId?.startsWith('painel_editor:')) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await responder(interaction, 'Você não tem autorização para administrar painéis.');
    return true;
  }

  if (!interaction.guildId) {
    await responder(interaction, 'Essa ação só pode ser utilizada dentro do servidor.');
    return true;
  }

  try {
    let configuracao = await obterRascunhoPainel(
      interaction.guildId,
      interaction.user.id
    );

    const id = interaction.customId;

    if (id === 'painel_editor:adicionar_texto') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('painel_editor:salvar_texto')
          .setTitle('Adicionar texto')
          .addComponents(
            campo(
              'conteudo',
              'Conteúdo do texto',
              '',
              TextInputStyle.Paragraph,
              4000,
              true
            )
          )
      );
      return true;
    }

    if (id === 'painel_editor:salvar_texto') {
      const conteudo = obterTexto(interaction, 'conteudo');

      configuracao = await adicionarElementoPainel(
        configuracao,
        'texto',
        { conteudo }
      );

      await responder(interaction, 'Texto adicionado ao painel!');
      return true;
    }

    if (id === 'painel_editor:adicionar_imagem') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('painel_editor:salvar_imagem')
          .setTitle('Adicionar imagem')
          .addComponents(
            campo('url', 'URL da imagem', '', TextInputStyle.Short, 1000, true)
          )
      );
      return true;
    }

    if (id === 'painel_editor:salvar_imagem') {
      const url = obterTexto(interaction, 'url');

      if (!validarUrl(url)) {
        await responder(interaction, 'Informe uma URL válida começando com http:// ou https://.');
        return true;
      }

      configuracao = await adicionarElementoPainel(
        configuracao,
        'imagem',
        { url }
      );

      await responder(interaction, 'Imagem adicionada ao painel!');
      return true;
    }

    if (id === 'painel_editor:adicionar_galeria') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('painel_editor:salvar_galeria')
          .setTitle('Adicionar galeria')
          .addComponents(
            campo(
              'imagens',
              'URLs das imagens, uma por linha',
              '',
              TextInputStyle.Paragraph,
              4000,
              true
            )
          )
      );
      return true;
    }

    if (id === 'painel_editor:salvar_galeria') {
      const imagens = obterTexto(interaction, 'imagens')
        .split('\n')
        .map(url => url.trim())
        .filter(Boolean);

      if (!imagens.length || imagens.length > 10 || imagens.some(url => !validarUrl(url))) {
        await responder(interaction, 'Informe de 1 a 10 URLs válidas, uma por linha.');
        return true;
      }

      configuracao = await adicionarElementoPainel(
        configuracao,
        'galeria',
        { imagens }
      );

      await responder(interaction, 'Galeria adicionada ao painel!');
      return true;
    }

    if (id === 'painel_editor:adicionar_separador') {
      configuracao = await adicionarElementoPainel(
        configuracao,
        'separador',
        { tamanho: 'grande' }
      );

      await responder(interaction, 'Separador adicionado ao painel!');
      return true;
    }

    if (id === 'painel_editor:adicionar_botao') {
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId('painel_editor:salvar_botao')
          .setTitle('Adicionar botão')
          .addComponents(
            campo('texto', 'Texto do botão', '', TextInputStyle.Short, 80, true),
            campo('url', 'Link do botão', '', TextInputStyle.Short, 1000, true),
            campo('emoji', 'Emoji opcional', '', TextInputStyle.Short, 100)
          )
      );
      return true;
    }

    if (id === 'painel_editor:salvar_botao') {
      const texto = obterTexto(interaction, 'texto');
      const url = obterTexto(interaction, 'url');
      const emoji = obterTexto(interaction, 'emoji');

      if (!validarUrl(url)) {
        await responder(interaction, 'Informe um link válido começando com http:// ou https://.');
        return true;
      }

      configuracao = await adicionarElementoPainel(
        configuracao,
        'botao',
        { texto, url, emoji: emoji || null }
      );

      await responder(interaction, 'Botão adicionado ao painel!');
      return true;
    }

    if (id === 'painel_editor:aparencia') {
      const aparencia = configuracao.aparencia;

      const modal = new ModalBuilder()
        .setCustomId('painel_editor:salvar_aparencia')
        .setTitle('Aparência do painel');

      modal.addComponents(
        campo('titulo', 'Título', aparencia.titulo || '', TextInputStyle.Short, 256),
        campo('descricao', 'Descrição', aparencia.descricao || '', TextInputStyle.Paragraph, 4000),
        campo('cor', 'Cor hexadecimal (#8B1E3F)', aparencia.cor || '#8B1E3F', TextInputStyle.Short, 7),
        campo('banner', 'URL do banner (opcional)', aparencia.banner || '', TextInputStyle.Short, 1000),
        campo('thumbnail', 'URL da thumbnail (opcional)', aparencia.thumbnail || '', TextInputStyle.Short, 1000)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (id === 'painel_editor:salvar_aparencia') {
      const titulo = obterTexto(interaction, 'titulo');
      const descricao = obterTexto(interaction, 'descricao');
      const cor = obterTexto(interaction, 'cor');
      const banner = obterTexto(interaction, 'banner');
      const thumbnail = obterTexto(interaction, 'thumbnail');

      if (!/^#[0-9a-fA-F]{6}$/.test(cor)) {
        await responder(interaction, 'A cor precisa estar no formato hexadecimal, como #8B1E3F.');
        return true;
      }

      if (!validarUrl(banner) || !validarUrl(thumbnail)) {
        await responder(interaction, 'As URLs do banner e da thumbnail precisam ser válidas.');
        return true;
      }

      configuracao.aparencia = {
        ...configuracao.aparencia,
        titulo,
        descricao,
        cor,
        banner: banner || null,
        thumbnail: thumbnail || null
      };

      await salvarRascunhoPainel(configuracao);
      await responder(interaction, 'Aparência salva no rascunho!');
      return true;
    }

    if (id === 'painel_editor:autor') {
      const aparencia = configuracao.aparencia;

      const modal = new ModalBuilder()
        .setCustomId('painel_editor:salvar_autor')
        .setTitle('Configurar autor');

      modal.addComponents(
        campo('nome', 'Nome do autor', aparencia.autor?.nome || '', TextInputStyle.Short, 256),
        campo('icone', 'URL do ícone (opcional)', aparencia.autor?.icone || '', TextInputStyle.Short, 1000)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (id === 'painel_editor:salvar_autor') {
      const nome = obterTexto(interaction, 'nome');
      const icone = obterTexto(interaction, 'icone');

      if (!validarUrl(icone)) {
        await responder(interaction, 'A URL do ícone precisa ser válida.');
        return true;
      }

      configuracao.aparencia.autor = {
        ativo: Boolean(nome),
        nome,
        icone: icone || null
      };

      await salvarRascunhoPainel(configuracao);
      await responder(interaction, 'Configuração do autor salva!');
      return true;
    }

    if (id === 'painel_editor:rodape') {
      const aparencia = configuracao.aparencia;

      const modal = new ModalBuilder()
        .setCustomId('painel_editor:salvar_rodape')
        .setTitle('Configurar rodapé');

      modal.addComponents(
        campo('texto', 'Texto do rodapé', aparencia.rodape?.texto || '', TextInputStyle.Short, 2048),
        campo('icone', 'URL do ícone (opcional)', aparencia.rodape?.icone || '', TextInputStyle.Short, 1000)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (id === 'painel_editor:salvar_rodape') {
      const texto = obterTexto(interaction, 'texto');
      const icone = obterTexto(interaction, 'icone');

      if (!validarUrl(icone)) {
        await responder(interaction, 'A URL do ícone precisa ser válida.');
        return true;
      }

      configuracao.aparencia.rodape = {
        ativo: Boolean(texto),
        texto,
        icone: icone || null
      };

      await salvarRascunhoPainel(configuracao);
      await responder(interaction, 'Configuração do rodapé salva!');
      return true;
    }