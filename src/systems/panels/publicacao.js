import {
  ActionRowBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags
} from 'discord.js';

import { config } from '../../config/ambiente.js';

import {
  obterRascunhoPainel,
  salvarRascunhoPainel
} from './index.js';

import { renderizarPainel } from './renderizar.js';

function respostaEphemeral(conteudo) {
  return {
    content: conteudo,
    flags: MessageFlags.Ephemeral
  };
}

async function responder(interaction, conteudo) {
  const resposta = respostaEphemeral(conteudo);

  if (interaction.replied || interaction.deferred) {
    return interaction.followUp(resposta);
  }

  return interaction.reply(resposta);
}

async function obterMembroBot(guild) {
  return guild.members.me ?? await guild.members.fetchMe();
}

function urlValida(url) {
  if (typeof url !== 'string' || !url.trim()) return false;

  try {
    const endereco = new URL(url);
    return ['http:', 'https:'].includes(endereco.protocol);
  } catch {
    return false;
  }
}

async function verificarPermissoes(canal, membroBot, precisaEnviar = true) {
  const permissoes = canal.permissionsFor(membroBot);

  if (
    !permissoes?.has('ViewChannel') ||
    !permissoes?.has('ReadMessageHistory') ||
    (precisaEnviar && !permissoes?.has('SendMessages'))
  ) {
    throw new Error(
      'O bot precisa de Ver canal e Ver histórico de mensagens. Para publicar, também precisa de Enviar mensagens.'
    );
  }
}

function novoElemento(tipo, dados) {
  return {
    tipo,
    ativo: true,
    ...dados
  };
}

function obterDadosComponente(componente) {
  return typeof componente.toJSON === 'function'
    ? componente.toJSON()
    : componente;
}

function extrairComponentes(componentes, elementos) {
  for (const componente of componentes || []) {
    const dados = obterDadosComponente(componente);

    if (!dados) continue;

    // Container V2
    if (dados.type === 17 && Array.isArray(dados.components)) {
      extrairComponentes(dados.components, elementos);
      continue;
    }

    // Texto
    if (dados.type === 10 && typeof dados.content === 'string') {
      elementos.push(
        novoElemento('texto', {
          conteudo: dados.content
        })
      );
      continue;
    }

    // Separador
    if (dados.type === 14) {
      elementos.push(
        novoElemento('separador', {
          tamanho: dados.spacing === 1 ? 'pequeno' : 'grande'
        })
      );
      continue;
    }

    // Galeria
    if (dados.type === 12 && Array.isArray(dados.items)) {
      const imagens = dados.items
        .map(item => item.media?.url)
        .filter(urlValida)
        .slice(0, 10);

      if (imagens.length) {
        elementos.push(
          novoElemento('galeria', { imagens })
        );
      }

      continue;
    }

    // Botões de link
    if (dados.type === 1 && Array.isArray(dados.components)) {
      for (const botao of dados.components) {
        if (botao.style !== 5 || !urlValida(botao.url)) continue;

        elementos.push(
          novoElemento('botao', {
            texto: botao.label || 'Abrir',
            url: botao.url,
            emoji: botao.emoji?.id
              ? `${botao.emoji.name}:${botao.emoji.id}`
              : botao.emoji?.name || null
          })
        );
      }
    }
  }
}
function importarEmbed(embedOriginal, configuracao) {
  const embed = embedOriginal.toJSON();

  configuracao.formato = 'embed';
  configuracao.aparencia.titulo = embed.title || '';
  configuracao.aparencia.descricao = embed.description || '';
  configuracao.aparencia.cor = embed.color ?? '#8B1E3F';

  configuracao.aparencia.thumbnail =
    embed.thumbnail?.url || null;

  configuracao.aparencia.banner =
    embed.image?.url || null;

  configuracao.aparencia.autor = {
    ativo: Boolean(embed.author?.name),
    nome: embed.author?.name || '',
    icone: embed.author?.icon_url || null
  };

  configuracao.aparencia.rodape = {
    ativo: Boolean(embed.footer?.text),
    texto: embed.footer?.text || '',
    icone: embed.footer?.icon_url || null
  };

  for (const campo of embed.fields || []) {
    configuracao.elementos.push(
      novoElemento('texto', {
        conteudo: `**${campo.name}**\n${campo.value}`
      })
    );
  }
}

function importarContainer(componentes, configuracao) {
  const container = componentes
    .map(obterDadosComponente)
    .find(componente => componente?.type === 17);

  if (!container) {
    throw new Error('Não encontrei um Container V2 compatível.');
  }

  configuracao.formato = 'container';

  configuracao.aparencia.titulo = '';
  configuracao.aparencia.descricao = '';
  configuracao.aparencia.banner = null;
  configuracao.aparencia.thumbnail = null;

  configuracao.aparencia.autor = {
    ativo: false,
    nome: '',
    icone: null
  };

  configuracao.aparencia.rodape = {
    ativo: false,
    texto: '',
    icone: null
  };

  // Recupera a cor original do Container V2.
  configuracao.aparencia.cor =
    container.accent_color ?? '#8B1E3F';

  configuracao.elementos = [];

  extrairComponentes(
    container.components || [],
    configuracao.elementos
  );
}

function importarMensagemParaConfiguracao(mensagem, configuracao) {
  const nova = {
    ...configuracao,

    aparencia: {
      ...configuracao.aparencia,

      autor: {
        ativo: false,
        nome: '',
        icone: null
      },

      rodape: {
        ativo: false,
        texto: '',
        icone: null
      }
    },

    elementos: []
  };

  const componentes = (mensagem.components || [])
    .map(obterDadosComponente);

  const possuiContainer = componentes.some(
    componente => componente?.type === 17
  );

  if (possuiContainer) {
    if (mensagem.embeds?.length) {
      throw new Error(
        'Essa mensagem mistura Embed e Container V2. Não posso importar os dois formatos com segurança.'
      );
    }

    importarContainer(componentes, nova);

  } else if (mensagem.embeds?.length) {
    importarEmbed(mensagem.embeds[0], nova);

    // Preserva botões de link que acompanham o Embed.
    extrairComponentes(componentes, nova.elementos);

  } else {
    throw new Error(
      'Essa mensagem não possui um Embed ou Container V2 compatível.'
    );
  }

  return nova;
}

async function abrirSelecaoCanal(interaction) {
  const seletor = new ChannelSelectMenuBuilder()
    .setCustomId('painel_publicacao:selecionar_canal')
    .setPlaceholder('Escolha onde publicar o painel')
    .setChannelTypes([
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement
    ]);

  const linha = new ActionRowBuilder().addComponents(seletor);

  await interaction.reply({
    content: 'Em qual canal você deseja publicar o painel?',
    components: [linha],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirModalLink(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_publicacao:carregar_link')
    .setTitle('Carregar painel publicado');

  const campo = new TextInputBuilder()
    .setCustomId('link')
    .setLabel('Link da mensagem publicada pelo bot')
    .setPlaceholder('Cole aqui o link da mensagem')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(300);

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
  );

  await interaction.showModal(modal);
}