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
      'O painel contém um componente que o editor ainda não consegue reproduzir. Nenhuma alteração foi feita.'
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
function importarEmbed(mensagem, configuracao) {
  if (mensagem.embeds.length !== 1) {
    throw new Error(
      'Só é possível carregar mensagens com exatamente um Embed.'
    );
  }

  validarComponentes(mensagem.components);

  const embed = mensagem.embeds[0].toJSON();

  configuracao.formato = 'embed';

  configuracao.aparencia = {
    ...configuracao.aparencia,
    titulo: embed.title || '',
    descricao: embed.description || '',
    cor: embed.color ?? 0x8B1E3F,
    autor: embed.author
      ? {
          ativo: true,
          nome: embed.author.name || '',
          icone: embed.author.icon_url || null
        }
      : {
          ativo: false,
          nome: '',
          icone: null
        },
    rodape: embed.footer
      ? {
          ativo: true,
          texto: embed.footer.text || '',
          icone: embed.footer.icon_url || null
        }
      : {
          ativo: false,
          texto: '',
          icone: null
        },
    thumbnail: embed.thumbnail?.url || null,
    banner: embed.image?.url || null
  };

  const elementos = [];

  if (Array.isArray(embed.fields)) {
    for (const campo of embed.fields) {
      elementos.push(
        novoElemento('texto', {
          conteudo: `**${campo.name}**\n${campo.value}`
        })
      );
    }
  }

  extrairComponentes(mensagem.components, elementos);

  configuracao.elementos = elementos;
}

function importarContainer(mensagem, configuracao) {
  if (mensagem.embeds.length > 0) {
    throw new Error(
      'Essa mensagem mistura Embed com Container V2 e não pode ser importada.'
    );
  }

  const componentes = mensagem.components || [];

  if (
    componentes.length !== 1 ||
    obterDadosComponente(componentes[0])?.type !== 17
  ) {
    throw new Error(
      'O Container V2 precisa estar sozinho na mensagem para ser importado com segurança.'
    );
  }

  validarComponentes(componentes);

  const container = obterDadosComponente(componentes[0]);

  configuracao.formato = 'container';
  configuracao.aparencia = {
    ...configuracao.aparencia,
    cor: container.accent_color ?? 0x8B1E3F
  };

  const elementos = [];
  extrairComponentes(container.components, elementos);

  configuracao.elementos = elementos;
}

function importarMensagemParaConfiguracao(mensagem, configuracao) {
  if (mensagem.embeds.length > 0) {
    importarEmbed(mensagem, configuracao);
    return configuracao;
  }

  importarContainer(mensagem, configuracao);

  return configuracao;
}

function extrairLinkDiscord(link) {
  if (typeof link !== 'string') return null;

  const correspondencia = link.trim().match(
    /^https?:\/\/(?:www\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)\/?$/
  );

  if (!correspondencia) return null;

  return {
    guildId: correspondencia[1],
    canalId: correspondencia[2],
    mensagemId: correspondencia[3]
  };
}

async function carregarPainelPorLink(link, guild, configuracao) {
  const dados = extrairLinkDiscord(link);

  if (!dados) {
    throw new Error(
      'O link informado não é um link válido de mensagem do Discord.'
    );
  }

  if (dados.guildId !== guild.id) {
    throw new Error(
      'Essa mensagem não pertence a este servidor.'
    );
  }

  const publicacao = configuracao.publicacao;

  if (
    !publicacao?.publicado ||
    publicacao.guildId !== dados.guildId ||
    publicacao.canalId !== dados.canalId ||
    publicacao.mensagemId !== dados.mensagemId
  ) {
    throw new Error(
      'Esse link não corresponde ao painel atualmente registrado neste rascunho. Somente a publicação registrada pode ser carregada por aqui.'
    );
  }

  const canal = await guild.channels.fetch(dados.canalId);

  if (
    !canal ||
    !canal.isTextBased() ||
    !canal.messages
  ) {
    throw new Error(
      'Não foi possível acessar o canal dessa publicação.'
    );
  }

  const membroBot = await obterMembroBot(guild);
  await verificarPermissoes(canal, membroBot, false);

  const mensagem = await canal.messages.fetch(dados.mensagemId);

  if (mensagem.author.id !== membroBot.id) {
    throw new Error(
      'A mensagem registrada não foi enviada pelo DEVIL BOT.'
    );
  }

  importarMensagemParaConfiguracao(mensagem, configuracao);

  return {
    configuracao,
    canal,
    mensagem
  };
}

async function publicarNoCanal(interaction, configuracao, canal) {
  if (
    !canal ||
    !canal.isTextBased() ||
    !canal.messages
  ) {
    throw new Error('Escolha um canal de texto válido.');
  }

  const membroBot = await obterMembroBot(interaction.guild);
  await verificarPermissoes(canal, membroBot, true);

  const conteudo = renderizarPainel(configuracao);
  const publicacaoAnterior = configuracao.publicacao;

  let mensagem = null;
  let atualizarExistente = false;

  if (
    publicacaoAnterior?.publicado &&
    publicacaoAnterior.guildId === interaction.guild.id &&
    publicacaoAnterior.canalId === canal.id &&
    publicacaoAnterior.mensagemId
  ) {
    try {
      mensagem = await canal.messages.fetch(
        publicacaoAnterior.mensagemId
      );

      if (mensagem.author.id !== membroBot.id) {
        throw new Error(
          'A publicação registrada não pertence ao DEVIL BOT. Nenhuma mensagem foi alterada.'
        );
      }

      atualizarExistente = true;
    } catch (erro) {
      if (erro.code === 10008) {
        mensagem = null;
      } else {
        throw erro;
      }
    }
  }

  if (atualizarExistente && mensagem) {
    await mensagem.edit(conteudo);
  } else {
    mensagem = await canal.send(conteudo);
  }

  configuracao.publicacao = {
    canalId: canal.id,
    mensagemId: mensagem.id,
    guildId: interaction.guild.id,
    linkMensagem: mensagem.url,
    publicado: true
  };

  await salvarRascunhoPainel(configuracao);

  return {
    mensagem,
    atualizada: atualizarExistente
  };
}
export async function processarInteracaoPublicacao(interaction) {
  if (interaction.user.id !== config.ownerId) {
    return responder(
      interaction,
      'Somente a proprietária pode administrar os painéis.'
    );
  }

  if (!interaction.guild) {
    return responder(
      interaction,
      'Essa função só pode ser usada dentro do servidor.'
    );
  }

  const customId = interaction.customId;
  const namespace = obterNamespace(customId);
  const prefixoEditor = obterPrefixo(namespace);
  const prefixoPublicacao = obterPrefixoPublicacao(namespace);

  if (customId === `${prefixoEditor}:publicar`) {
    const configuracao = await obterRascunhoPainel(
      interaction.guild.id,
      interaction.user.id,
      namespace
    );

    if (!configuracao.elementos?.length) {
      return responder(
        interaction,
        'Adicione pelo menos um elemento antes de publicar.'
      );
    }

    const seletor = new ChannelSelectMenuBuilder()
      .setCustomId(`${prefixoPublicacao}:canal`)
      .setPlaceholder('Escolha onde publicar o painel')
      .setChannelTypes([
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement
      ]);

    const linha = new ActionRowBuilder().addComponents(seletor);

    return interaction.reply({
      content: namespace === 'vip'
        ? 'Escolha o canal onde o modelo VIP será publicado:'
        : 'Escolha o canal em que deseja publicar ou atualizar o painel:',
      components: [linha],
      flags: MessageFlags.Ephemeral
    });
  }

  if (customId === `${prefixoEditor}:carregar`) {
    const modal = new ModalBuilder()
      .setCustomId(`${prefixoPublicacao}:carregar_modal`)
      .setTitle('Carregar painel publicado');

    const campo = new TextInputBuilder()
      .setCustomId('link')
      .setLabel('Link da mensagem publicada')
      .setPlaceholder('https://discord.com/channels/...')
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(200);

    modal.addComponents(
      new ActionRowBuilder().addComponents(campo)
    );

    return interaction.showModal(modal);
  }

  if (customId === `${prefixoPublicacao}:carregar_modal`) {
    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    });

    const link = interaction.fields.getTextInputValue('link');

    const configuracao = await obterRascunhoPainel(
      interaction.guild.id,
      interaction.user.id,
      namespace
    );

    const resultado = await carregarPainelPorLink(
      link,
      interaction.guild,
      configuracao
    );

    await salvarRascunhoPainel(resultado.configuracao);

    return interaction.editReply({
      content:
        'Painel carregado para edição! Abra novamente o editor com ' +
        (namespace === 'vip' ? '`d!painel vip`' : '`d!painel`') +
        ' para visualizar e modificar o conteúdo. A publicação original continua intacta até você escolher atualizá-la.'
    });
  }

  if (customId === `${prefixoPublicacao}:canal`) {
    const canalId = interaction.values?.[0];

    if (!canalId) {
      return responder(
        interaction,
        'Nenhum canal foi selecionado.'
      );
    }

    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    });

    const canal = await interaction.guild.channels.fetch(canalId);

    const configuracao = await obterRascunhoPainel(
      interaction.guild.id,
      interaction.user.id,
      namespace
    );

    const resultado = await publicarNoCanal(
      interaction,
      configuracao,
      canal
    );

    return interaction.editReply({
      content: resultado.atualizada
        ? `Painel atualizado com sucesso: ${resultado.mensagem.url}`
        : `Painel publicado com sucesso: ${resultado.mensagem.url}`
    });
  }
}