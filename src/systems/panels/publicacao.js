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