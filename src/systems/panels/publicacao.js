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

function obterNamespace(customId) {
  return customId?.includes('_vip:') ||
    customId?.startsWith('painel_publicacao_vip:')
    ? 'vip'
    : 'principal';
}

function obterPrefixo(namespace) {
  return namespace === 'vip'
    ? 'painel_editor_vip'
    : 'painel_editor';
}

function obterPrefixoPublicacao(namespace) {
  return namespace === 'vip'
    ? 'painel_publicacao_vip'
    : 'painel_publicacao';
}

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

async function verificarPermissoes(
  canal,
  membroBot,
  precisaEnviar = true
) {
  const permissoes = canal.permissionsFor(membroBot);

  if (
    !permissoes?.has('ViewChannel') ||
    (precisaEnviar && !permissoes?.has('SendMessages'))
  ) {
    throw new Error(
      'O bot precisa de Ver canal e Enviar mensagens para publicar nesse canal.'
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

function validarComponentes(componentes) {
  for (const componente of componentes || []) {
    const dados = obterDadosComponente(componente);

    if (!dados) {
      throw new Error('Foi encontrado um componente inválido.');
    }

    if (dados.type === 17) {
      if (!Array.isArray(dados.components)) {
        throw new Error('O Container V2 possui estrutura inválida.');
      }

      validarComponentes(dados.components);
      continue;
    }

    if (dados.type === 10) {
      if (typeof dados.content !== 'string') {
        throw new Error('Foi encontrado um bloco de texto inválido.');
      }

      continue;
    }

    if (dados.type === 14) continue;

    if (dados.type === 12) {
      if (
        !Array.isArray(dados.items) ||
        dados.items.some(item => !urlValida(item.media?.url))
      ) {
        throw new Error('A galeria contém imagens incompatíveis.');
      }

      continue;
    }

    if (dados.type === 1) {
      if (
        !Array.isArray(dados.components) ||
        dados.components.some(botao => {
          if (botao.type !== 2) return true;

          if (botao.style === 5) {
            return !urlValida(botao.url);
          }

          if (botao.style === 2) {
            const acao = botao.custom_id?.startsWith('painel_acao:')
              ? botao.custom_id.slice('painel_acao:'.length)
              : '';

            return !ACOES_INTERNAS.includes(acao);
          }

          return true;
        })
      ) {
        throw new Error(
          'O painel contém botões incompatíveis com o editor.'
        );
      }

      continue;
    }

    throw new Error(
      'O painel contém um componente que o editor ainda não consegue reproduzir.'
    );
  }
}

function extrairComponentes(componentes, elementos) {
  for (const componente of componentes || []) {
    const dados = obterDadosComponente(componente);

    if (!dados) continue;

    if (dados.type === 17) {
      extrairComponentes(dados.components, elementos);
      continue;
    }

    if (dados.type === 10 && typeof dados.content === 'string') {
      elementos.push(
        novoElemento('texto', {
          conteudo: dados.content
        })
      );

      continue;
    }

    if (dados.type === 14) {
      elementos.push(
        novoElemento('separador', {
          tamanho: dados.spacing === 1 ? 'pequeno' : 'grande'
        })
      );

      continue;
    }

    if (dados.type === 12) {
      const imagens = dados.items
        .map(item => item.media.url)
        .slice(0, 10);

      elementos.push(
        novoElemento('galeria', { imagens })
      );

      continue;
    }

    if (dados.type === 1) {
      for (const botao of dados.components) {
        const emoji = botao.emoji?.id
          ? `${botao.emoji.animated ? '<a:' : '<:'}${botao.emoji.name}:${botao.emoji.id}>`
          : botao.emoji?.name || null;

        if (botao.style === 5) {
          elementos.push(
            novoElemento('botao', {
              texto: botao.label || 'Abrir',
              url: botao.url,
              emoji
            })
          );
        }

        if (botao.style === 2) {
          elementos.push(
            novoElemento('botao_acao', {
              texto: botao.label || 'Ação',
              acao: botao.custom_id.slice('painel_acao:'.length),
              emoji
            })
          );
        }
      }
    }
  }
}