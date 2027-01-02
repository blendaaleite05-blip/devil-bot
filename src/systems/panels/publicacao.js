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
async function abrirModalCarregar(interaction, namespace) {
  const modal = new ModalBuilder()
    .setCustomId(`${prefixo(namespace)}:modal:carregar`)
    .setTitle('Carregar painel existente');

  const campo = new TextInputBuilder()
    .setCustomId('link_mensagem')
    .setLabel('Link da mensagem do painel')
    .setPlaceholder('Cole aqui o link da mensagem')
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(300);

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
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
    canalId: correspondencia[2],
    mensagemId: correspondencia[3]
  };
}

async function carregarMensagemExistente(interaction, namespace) {
  const link = interaction.fields.getTextInputValue('link_mensagem');
  const identificadores = extrairIdMensagem(link);

  if (!identificadores) {
    return responder(
      interaction,
      'O link informado não é válido. Copie o link da mensagem do painel e tente novamente.'
    );
  }

  if (identificadores.guildId !== interaction.guild.id) {
    return responder(
      interaction,
      'Essa mensagem não pertence a este servidor.'
    );
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  try {
    const canal = await interaction.guild.channels.fetch(
      identificadores.canalId
    );

    if (!canal?.isTextBased() || !canal.messages) {
      return interaction.editReply(
        'Não consegui acessar o canal dessa mensagem.'
      );
    }

    const membroBot = await obterMembroBot(interaction.guild);
    await verificarPermissoes(canal, membroBot);

    const mensagem = await canal.messages.fetch(
      identificadores.mensagemId
    );

    if (!mensagem) {
      return interaction.editReply(
        'Não encontrei essa mensagem.'
      );
    }

    const elementos = [];

    validarComponentes(mensagem.components);
    extrairComponentes(mensagem.components, elementos);

    const embed = mensagem.embeds?.[0]?.toJSON?.() || null;

    const configuracao = {
      namespace,
      formato: mensagem.flags?.has?.(32768) ? 'container' : 'embed',
      titulo: embed?.title || '',
      descricao: embed?.description || mensagem.content || '',
      cor: embed?.color
        ? `#${embed.color.toString(16).padStart(6, '0')}`
        : '#8B1E3F',
      autor: embed?.author?.name || '',
      rodape: embed?.footer?.text || '',
      banner: embed?.image?.url || '',
      miniatura: embed?.thumbnail?.url || '',
      elementos,
      mensagemId: mensagem.id,
      canalId: canal.id
    };

    await salvarRascunhoPainel(
      interaction.guild.id,
      interaction.user.id,
      configuracao
    );

    return interaction.editReply(
      'Painel carregado! Agora você pode editar os elementos pelo editor.'
    );
  } catch (erro) {
    console.error('[PAINEL] Erro ao carregar mensagem:', erro);

    return interaction.editReply(
      erro.message?.includes('O bot precisa de')
        ? erro.message
        : 'Não consegui carregar essa mensagem. Confira o link e as permissões do bot.'
    );
  }
}
async function publicarPainel(interaction, namespace, canal) {
  const rascunho = await obterRascunho(interaction, namespace);

  if (!rascunho) {
    return responder(interaction, 'Não encontrei um rascunho para publicar.');
  }

  const membroBot = await obterMembroBot(interaction.guild);
  await verificarPermissoes(canal, membroBot);

  const mensagem = await renderizarPainel(rascunho, namespace);

  if (rascunho.mensagemId && rascunho.canalId) {
    try {
      const canalAnterior = await interaction.guild.channels.fetch(
        rascunho.canalId
      );

      if (canalAnterior?.isTextBased() && canalAnterior.messages) {
        const mensagemAnterior = await canalAnterior.messages.fetch(
          rascunho.mensagemId
        );

        await mensagemAnterior.edit(mensagem);

        rascunho.canalId = canalAnterior.id;

        await salvarRascunhoPainel(
          interaction.guild.id,
          interaction.user.id,
          rascunho
        );

        return responder(interaction, 'Painel atualizado com sucesso!');
      }
    } catch {
      // Se a mensagem anterior não existir mais, publica uma nova.
    }
  }

  const publicada = await canal.send(mensagem);

  rascunho.mensagemId = publicada.id;
  rascunho.canalId = canal.id;

  await salvarRascunhoPainel(
    interaction.guild.id,
    interaction.user.id,
    rascunho
  );

  return responder(interaction, 'Painel publicado com sucesso!');
}

async function processarSelecaoCanal(interaction, namespace) {
  const canalId = interaction.values?.[0];

  if (!canalId) {
    return responder(interaction, 'Selecione um canal válido.');
  }

  await interaction.deferUpdate();

  try {
    const canal = await interaction.guild.channels.fetch(canalId);

    if (!canal) {
      return interaction.followUp({
        content: 'Não consegui encontrar esse canal.',
        flags: MessageFlags.Ephemeral
      });
    }

    return publicarPainel(interaction, namespace, canal);
  } catch (erro) {
    console.error('[PAINEL] Erro ao publicar:', erro);

    return interaction.followUp({
      content: erro.message || 'Não foi possível publicar o painel.',
      flags: MessageFlags.Ephemeral
    });
  }
}

function identificarAcaoPublicacao(customId) {
  if (!customId) return null;

  if (
    customId === 'painel_editor:publicar' ||
    customId === 'painel_editor_vip:publicar'
  ) {
    return 'publicar';
  }

  if (
    customId === 'painel_editor:carregar' ||
    customId === 'painel_editor_vip:carregar'
  ) {
    return 'carregar';
  }

  if (/^painel_publicacao(_vip)?:canal:publicar$/.test(customId)) {
    return 'selecionar_canal';
  }

  if (/^painel_publicacao(_vip)?:modal:carregar$/.test(customId)) {
    return 'modal_carregar';
  }

  return null;
}
export async function processarInteracaoPublicacao(interaction) {
  const acao = identificarAcaoPublicacao(interaction.customId);

  if (!acao) return false;

  if (!interaction.guild || interaction.user.id !== config.ownerId) {
    await responder(
      interaction,
      'Somente a proprietária pode realizar essa ação.'
    );

    return true;
  }

  const namespace = obterNamespace(interaction);

  try {
    if (acao === 'publicar') {
      await abrirSelecaoPublicacao(interaction, namespace);
      return true;
    }

    if (acao === 'carregar') {
      await abrirModalCarregar(interaction, namespace);
      return true;
    }

    if (acao === 'selecionar_canal') {
      await processarSelecaoCanal(interaction, namespace);
      return true;
    }

    if (acao === 'modal_carregar') {
      await carregarMensagemExistente(interaction, namespace);
      return true;
    }

    return false;
  } catch (erro) {
    console.error('[PAINEL] Erro na publicação:', erro);

    await responder(
      interaction,
      erro.message || 'Ocorreu um erro ao processar o painel.'
    );

    return true;
  }
}