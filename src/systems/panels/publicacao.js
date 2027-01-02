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

function obterNamespace(interaction) {
  return interaction.customId?.includes('vip')
    ? 'vip'
    : 'principal';
}

function prefixo(namespace) {
  return namespace === 'vip'
    ? 'painel_publicacao_vip'
    : 'painel_publicacao';
}

function prefixoEditor(namespace) {
  return namespace === 'vip'
    ? 'painel_editor_vip'
    : 'painel_editor';
}

async function obterRascunho(interaction, namespace) {
  return obterRascunhoPainel(
    interaction.guild.id,
    interaction.user.id,
    namespace
  );
}

async function responder(interaction, conteudo) {
  const resposta = {
    content: conteudo,
    flags: MessageFlags.Ephemeral
  };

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
        dados.components.some(botao =>
          botao.type !== 2 ||
          botao.style !== 5 ||
          !urlValida(botao.url)
        )
      ) {
        throw new Error(
          'O painel contém botões que o editor não consegue importar.'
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

        elementos.push(
          novoElemento('botao', {
            texto: botao.label || 'Abrir',
            url: botao.url,
            emoji
          })
        );
      }
    }
  }
}

function criarSeletorCanal(namespace) {
  return new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId(`${prefixo(namespace)}:canal:publicar`)
      .setPlaceholder('Selecione onde publicar o painel')
      .setChannelTypes(
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement
      )
      .setMinValues(1)
      .setMaxValues(1)
  );
}

async function abrirSelecaoPublicacao(interaction, namespace) {
  const rascunho = await obterRascunho(interaction, namespace);

  if (!rascunho) {
    return responder(
      interaction,
      'Não encontrei um rascunho para publicar.'
    );
  }

  return interaction.reply({
    content: namespace === 'vip'
      ? 'Selecione o canal onde o painel VIP será publicado.'
      : 'Selecione o canal onde o painel será publicado.',
    components: [criarSeletorCanal(namespace)],
    flags: MessageFlags.Ephemeral
  });
}