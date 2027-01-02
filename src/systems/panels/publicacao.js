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
function criarSeletorCanal(namespace, acao) {
  return new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId(`${prefixo(namespace)}:canal:${acao}`)
      .setPlaceholder(
        acao === 'publicar'
          ? 'Selecione onde publicar o painel'
          : 'Selecione o canal do painel'
      )
      .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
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
    components: [
      criarSeletorCanal(namespace, 'publicar')
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirModalCarregar(interaction, namespace) {
  const modal = new ModalBuilder()
    .setCustomId(`${prefixo(namespace)}:modal:carregar`)
    .setTitle('Carregar painel existente');

  const campoLink = new TextInputBuilder()
    .setCustomId('link')
    .setLabel('Link da mensagem do painel')
    .setPlaceholder('Cole o link da mensagem aqui')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(campoLink)
  );

  return interaction.showModal(modal);
}

function extrairIdMensagem(link) {
  if (typeof link !== 'string') return null;

  const correspondencia = link.match(
    /discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/
  );

  if (!correspondencia) return null;

  return {
    guildId: correspondencia[1],
    channelId: correspondencia[2],
    messageId: correspondencia[3]
  };
}

async function carregarMensagemExistente(interaction, namespace) {
  const link = interaction.fields.getTextInputValue('link').trim();
  const dadosLink = extrairIdMensagem(link);

  if (!dadosLink) {
    return responder(
      interaction,
      'O link informado não é válido. Copie o link de uma mensagem do Discord.'
    );
  }

  if (dadosLink.guildId !== interaction.guild.id) {
    return responder(
      interaction,
      'Essa mensagem não pertence a este servidor.'
    );
  }

  let canal;
  let mensagem;

  try {
    canal = await interaction.guild.channels.fetch(
      dadosLink.channelId
    );

    if (!canal?.isTextBased() || !canal.messages) {
      throw new Error('Canal incompatível.');
    }

    mensagem = await canal.messages.fetch(
      dadosLink.messageId
    );
  } catch {
    return responder(
      interaction,
      'Não consegui encontrar essa mensagem. Verifique o link e as permissões do bot.'
    );
  }

  if (mensagem.author.id !== interaction.client.user.id) {
    return responder(
      interaction,
      'Só posso carregar mensagens publicadas pelo próprio bot.'
    );
  }

  if (!mensagem.components?.length && !mensagem.embeds?.length) {
    return responder(
      interaction,
      'Essa mensagem não possui um painel compatível para carregar.'
    );
  }

  const elementos = [];

  try {
    validarComponentes(mensagem.components);
    extrairComponentes(mensagem.components, elementos);

    if (mensagem.embeds.length) {
      const embed = mensagem.embeds[0].toJSON();

      elementos.unshift(
        novoElemento('embed', {
          titulo: embed.title || '',
          descricao: embed.description || '',
          cor: embed.color
            ? `#${embed.color.toString(16).padStart(6, '0')}`
            : '#8B1E3F',
          imagem: embed.image?.url || null,
          thumbnail: embed.thumbnail?.url || null,
          rodape: embed.footer?.text || '',
          autor: embed.author?.name || ''
        })
      );
    }

    if (!elementos.length) {
      return responder(
        interaction,
        'Não encontrei elementos que possam ser editados nesse painel.'
      );
    }
  } catch (erro) {
    return responder(
      interaction,
      erro.message || 'Não foi possível interpretar esse painel.'
    );
  }

  const rascunho = await obterRascunho(interaction, namespace);

  if (!rascunho) {
    return responder(
      interaction,
      'Não encontrei o rascunho deste editor.'
    );
  }

  rascunho.elementos = elementos;
  rascunho.publicacao = {
    ...(rascunho.publicacao || {}),
    guildId: interaction.guild.id,
    channelId: canal.id,
    messageId: mensagem.id,
    link: mensagem.url,
    publicado: true
  };

  await salvarRascunhoPainel(
    interaction.guild.id,
    interaction.user.id,
    rascunho
  );

  return responder(
    interaction,
    'Painel carregado no editor. As alterações ainda não foram publicadas.'
  );
}
async function publicarPainel(interaction, namespace, canalId) {
  const rascunho = await obterRascunho(interaction, namespace);

  if (!rascunho) {
    return responder(interaction, 'Não encontrei o rascunho do painel.');
  }

  const canal = await interaction.guild.channels.fetch(canalId);

  if (
    !canal ||
    !canal.isTextBased() ||
    !canal.messages
  ) {
    return responder(
      interaction,
      'O canal selecionado não permite publicar mensagens.'
    );
  }

  const membroBot = await obterMembroBot(interaction.guild);

  try {
    await verificarPermissoes(canal, membroBot);
  } catch (erro) {
    return responder(interaction, erro.message);
  }

  let payload;

  try {
    payload = await renderizarPainel(rascunho);
  } catch (erro) {
    return responder(
      interaction,
      `Não consegui montar o painel: ${erro.message}`
    );
  }

  const publicacaoAnterior = rascunho.publicacao;
  let mensagem;

  if (
    publicacaoAnterior?.messageId &&
    publicacaoAnterior?.channelId
  ) {
    try {
      const canalAnterior = await interaction.guild.channels.fetch(
        publicacaoAnterior.channelId
      );

      if (
        canalAnterior?.isTextBased() &&
        canalAnterior.messages
      ) {
        mensagem = await canalAnterior.messages.fetch(
          publicacaoAnterior.messageId
        );
      }
    } catch {
      mensagem = null;
    }
  }

  try {
    if (mensagem) {
      await mensagem.edit(payload);
    } else {
      mensagem = await canal.send(payload);
    }
  } catch (erro) {
    return responder(
      interaction,
      `Não foi possível publicar o painel: ${erro.message}`
    );
  }

  rascunho.publicacao = {
    guildId: interaction.guild.id,
    channelId: canal.id,
    messageId: mensagem.id,
    link: mensagem.url,
    publicado: true
  };

  await salvarRascunhoPainel(
    interaction.guild.id,
    interaction.user.id,
    rascunho
  );

  return responder(
    interaction,
    mensagem.id === publicacaoAnterior?.messageId
      ? 'Painel atualizado na mensagem anterior.'
      : 'Painel publicado com sucesso.'
  );
}

async function processarSelecaoCanal(interaction, namespace) {
  const canalId = interaction.values?.[0];

  if (!canalId) {
    return responder(
      interaction,
      'Nenhum canal foi selecionado.'
    );
  }

  await interaction.deferUpdate();

  return publicarPainel(
    interaction,
    namespace,
    canalId
  );
}

function identificarAcaoPublicacao(customId, namespace) {
  const prefixoAtual = prefixo(namespace);

  if (customId === `${prefixoAtual}:canal:publicar`) {
    return 'publicar';
  }

  if (customId === `${prefixoAtual}:canal:carregar`) {
    return 'carregar';
  }

  if (customId === `${prefixoAtual}:modal:carregar`) {
    return 'modal_carregar';
  }

  return null;
}
export async function processarInteracaoPublicacao(interaction) {
  if (!interaction.guild || !interaction.customId) {
    return false;
  }

  const namespace = obterNamespace(interaction);
  const customId = interaction.customId;

  const acao = identificarAcaoPublicacao(
    customId,
    namespace
  );

  if (!acao) return false;

  if (interaction.user.id !== config.ownerId) {
    await responder(
      interaction,
      'Somente a proprietária pode gerenciar a publicação dos painéis.'
    );

    return true;
  }

  try {
    if (
      interaction.isButton() &&
      customId === `${prefixoEditor(namespace)}:publicar`
    ) {
      await abrirSelecaoPublicacao(interaction, namespace);
      return true;
    }

    if (
      interaction.isButton() &&
      customId === `${prefixoEditor(namespace)}:carregar`
    ) {
      await abrirModalCarregar(interaction, namespace);
      return true;
    }

    if (
      interaction.isChannelSelectMenu() &&
      acao === 'publicar'
    ) {
      await processarSelecaoCanal(interaction, namespace);
      return true;
    }

    if (
      interaction.isModalSubmit() &&
      acao === 'modal_carregar'
    ) {
      await carregarMensagemExistente(interaction, namespace);
      return true;
    }

    return false;
  } catch (erro) {
    console.error('[PAINEL PUBLICAÇÃO]', erro);

    await responder(
      interaction,
      'Ocorreu um erro ao processar a publicação do painel.'
    );

    return true;
  }
}
function identificarAcaoPublicacao(customId, namespace) {
  const editor = prefixoEditor(namespace);
  const publicacao = prefixo(namespace);

  if (
    customId === `${editor}:publicar` ||
    customId === `${publicacao}:publicar`
  ) {
    return 'publicar';
  }

  if (
    customId === `${editor}:carregar` ||
    customId === `${publicacao}:carregar`
  ) {
    return 'carregar';
  }

  if (customId === `${publicacao}:modal:carregar`) {
    return 'modal_carregar';
  }

  if (customId === `${publicacao}:canal:publicar`) {
    return 'publicar';
  }

  return null;
}