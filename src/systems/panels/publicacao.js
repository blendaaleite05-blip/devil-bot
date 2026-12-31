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

async function verificarPermissoes(canal, membroBot) {
  const permissoes = canal.permissionsFor(membroBot);

  if (
    !permissoes?.has('ViewChannel') ||
    !permissoes?.has('ReadMessageHistory') ||
    !permissoes?.has('SendMessages')
  ) {
    throw new Error(
      'O bot precisa de Ver canal, Ver histórico de mensagens e Enviar mensagens.'
    );
  }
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

function novoElemento(tipo, dados) {
  return {
    tipo,
    ativo: true,
    ...dados
  };
}

function extrairComponentes(componentes, elementos) {
  for (const componente of componentes || []) {
    const dados = typeof componente.toJSON === 'function'
      ? componente.toJSON()
      : componente;

    if (!dados) continue;

    // Container V2
    if (dados.type === 17 && Array.isArray(dados.components)) {
      extrairComponentes(dados.components, elementos);
      continue;
    }

    // Texto do Container V2
    if (dados.type === 10 && dados.content) {
      elementos.push(
        novoElemento('texto', {
          conteudo: dados.content
        })
      );
      continue;
    }

    // Separador do Container V2
    if (dados.type === 14) {
      elementos.push(
        novoElemento('separador', {
          tamanho: dados.spacing === 1 ? 'pequeno' : 'grande'
        })
      );
      continue;
    }

    // Galeria de imagens do Container V2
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
            emoji: botao.emoji?.name || null
          })
        );
      }
    }
  }
}

function importarMensagemParaConfiguracao(mensagem, configuracao) {
  const nova = {
    ...configuracao,
    formato: 'container',
    aparencia: {
      ...configuracao.aparencia,
      titulo: '',
      descricao: '',
      banner: null,
      thumbnail: null,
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

  const embeds = mensagem.embeds || [];

  if (embeds.length) {
    const embed = embeds[0].toJSON();

    nova.formato = 'embed';
    nova.aparencia.titulo = embed.title || '';
    nova.aparencia.descricao = embed.description || '';
    nova.aparencia.cor = embed.color ?? '#8B1E3F';

    if (embed.thumbnail?.url) {
      nova.aparencia.thumbnail = embed.thumbnail.url;
    }

    if (embed.image?.url) {
      nova.aparencia.banner = embed.image.url;
    }

    if (embed.author?.name) {
      nova.aparencia.autor = {
        ativo: true,
        nome: embed.author.name,
        icone: embed.author.iconURL || null
      };
    }

    if (embed.footer?.text) {
      nova.aparencia.rodape = {
        ativo: true,
        texto: embed.footer.text,
        icone: embed.footer.iconURL || null
      };
    }

    for (const campo of embed.fields || []) {
      nova.elementos.push(
        novoElemento('texto', {
          conteudo: `**${campo.name}**\n${campo.value}`
        })
      );
    }
  }

  if (mensagem.components?.length) {
    const componentes = mensagem.components.map(componente =>
      typeof componente.toJSON === 'function'
        ? componente.toJSON()
        : componente
    );

    if (componentes.some(componente => componente.type === 17)) {
      nova.formato = 'container';
      nova.aparencia.titulo = '';
      nova.aparencia.descricao = '';
      nova.aparencia.banner = null;
      nova.aparencia.thumbnail = null;
      nova.aparencia.autor = {
        ativo: false,
        nome: '',
        icone: null
      };
      nova.aparencia.rodape = {
        ativo: false,
        texto: '',
        icone: null
      };
      nova.elementos = [];
    }

    extrairComponentes(componentes, nova.elementos);
  }

  return nova;
}