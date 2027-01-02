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

import { salvarModeloPainelVIP } from '../vip/painel.js';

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
      elementos.push(novoElemento('texto', {
        conteudo: dados.content
      }));
      continue;
    }

    if (dados.type === 14) {
      elementos.push(novoElemento('separador', {
        tamanho: dados.spacing === 1 ? 'pequeno' : 'grande'
      }));
      continue;
    }

    if (dados.type === 12) {
      const imagens = dados.items
        .map(item => item.media.url)
        .slice(0, 10);

      elementos.push(novoElemento('galeria', { imagens }));
      continue;
    }

    if (dados.type === 1) {
      for (const botao of dados.components) {
        const emoji = botao.emoji?.id
          ? `${botao.emoji.animated ? '<a:' : '<:'}${botao.emoji.name}:${botao.emoji.id}>`
          : botao.emoji?.name || null;

        if (botao.style === 5) {
          elementos.push(novoElemento('botao', {
            texto: botao.label || 'Abrir',
            url: botao.url,
            emoji
          }));
        }

        if (botao.style === 2) {
          elementos.push(novoElemento('botao_acao', {
            texto: botao.label || 'Ação',
            acao: botao.custom_id.slice('painel_acao:'.length),
            emoji
          }));
        }
      }
    }
  }
}

function extrairEmbed(mensagem) {
  if (!mensagem.embeds?.length) {
    throw new Error('A mensagem não possui uma embed para importar.');
  }

  if (mensagem.embeds.length !== 1) {
    throw new Error('O editor importa uma embed por painel.');
  }

  const embed = mensagem.embeds[0].toJSON();
  const elementos = [];

  if (embed.title || embed.description) {
    elementos.push(novoElemento('texto', {
      conteudo: [
        embed.title ? `# ${embed.title}` : '',
        embed.description || ''
      ].filter(Boolean).join('\n\n')
    }));
  }

  for (const campo of embed.fields || []) {
    elementos.push(novoElemento('texto', {
      conteudo: `**${campo.name}**\n${campo.value}`
    }));
  }

  if (embed.image?.url) {
    elementos.push(novoElemento('imagem', {
      url: embed.image.url
    }));
  }

  if (embed.thumbnail?.url) {
    elementos.push(novoElemento('imagem', {
      url: embed.thumbnail.url
    }));
  }

  return {
    formato: 'embed',
    elementos,
    aparencia: {
      titulo: embed.title || '',
      descricao: embed.description || '',
      cor: embed.color
        ? `#${embed.color.toString(16).padStart(6, '0')}`
        : '#8B1E3F',
      autor: embed.author?.name || '',
      autorIcone: embed.author?.icon_url || '',
      rodape: embed.footer?.text || '',
      rodapeIcone: embed.footer?.icon_url || '',
      imagem: embed.image?.url || '',
      miniatura: embed.thumbnail?.url || '',
      timestamp: Boolean(embed.timestamp)
    }
  };
}

function extrairContainer(mensagem) {
  const componentes = mensagem.components || [];

  if (!componentes.length) {
    throw new Error('A mensagem não possui um Container V2.');
  }

  const containers = componentes
    .map(obterDadosComponente)
    .filter(componente => componente.type === 17);

  if (containers.length !== 1) {
    throw new Error('O painel precisa possuir apenas um Container V2.');
  }

  validarComponentes(containers);

  const elementos = [];
  extrairComponentes(containers, elementos);

  return {
    formato: 'container',
    elementos,
    aparencia: {
      cor: containers[0].accent_color
        ? `#${containers[0].accent_color.toString(16).padStart(6, '0')}`
        : '#8B1E3F'
    }
  };
}

function extrairLinkMensagem(link) {
  const correspondencia = link.match(
    /discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/
  );

  if (!correspondencia) {
    throw new Error('O link da mensagem é inválido.');
  }

  return {
    guildId: correspondencia[1],
    canalId: correspondencia[2],
    mensagemId: correspondencia[3]
  };
}

async function carregarPainelPorLink(interaction, namespace, link) {
  const ids = extrairLinkMensagem(link);

  if (ids.guildId !== interaction.guildId) {
    throw new Error('O painel precisa estar neste servidor.');
  }

  const canal = await interaction.guild.channels.fetch(ids.canalId);

  if (!canal || !canal.isTextBased() || !canal.messages) {
    throw new Error('Não encontrei o canal dessa publicação.');
  }

  const mensagem = await canal.messages.fetch(ids.mensagemId);
  const membroBot = await obterMembroBot(interaction.guild);

  if (mensagem.author.id !== membroBot.id) {
    throw new Error(
      'Só é possível importar painéis publicados pelo próprio bot.'
    );
  }

  let importado;

  if (mensagem.embeds?.length) {
    importado = extrairEmbed(mensagem);
  } else {
    importado = extrairContainer(mensagem);
  }

  if (mensagem.components?.length) {
    validarComponentes(mensagem.components);

    if (importado.formato === 'embed') {
      extrairComponentes(mensagem.components, importado.elementos);
    }
  }

  const configuracao = await obterRascunhoPainel(
    interaction.guildId,
    interaction.user.id,
    namespace
  );

  const atualizada = {
    ...configuracao,
    ...importado,
    publicacao: {
      publicado: true,
      guildId: interaction.guildId,
      canalId: canal.id,
      mensagemId: mensagem.id,
      linkMensagem: mensagem.url
    }
  };

  await salvarRascunhoPainel(
    interaction.guildId,
    interaction.user.id,
    atualizada
  );

  return {
    configuracao: atualizada,
    mensagem
  };
}
async function publicarNoCanal(
  interaction,
  namespace,
  canal
) {
  const configuracao = await obterRascunhoPainel(
    interaction.guildId,
    interaction.user.id,
    namespace
  );

  if (!configuracao.elementos?.length) {
    throw new Error('Adicione pelo menos um elemento antes de publicar.');
  }

  const membroBot = await obterMembroBot(interaction.guild);

  await verificarPermissoes(canal, membroBot);

  const conteudo = renderizarPainel(configuracao);
  const publicacaoAnterior = configuracao.publicacao;

  let mensagem;

  if (
    publicacaoAnterior?.publicado &&
    publicacaoAnterior.guildId === interaction.guildId &&
    publicacaoAnterior.canalId === canal.id &&
    publicacaoAnterior.mensagemId
  ) {
    try {
      mensagem = await canal.messages.fetch(
        publicacaoAnterior.mensagemId
      );

      if (mensagem.author.id !== membroBot.id) {
        throw new Error(
          'A mensagem registrada não pertence ao bot.'
        );
      }

      await mensagem.edit(conteudo);
    } catch (erro) {
      if (erro.code !== 10008) throw erro;
      mensagem = await canal.send(conteudo);
    }
  } else {
    mensagem = await canal.send(conteudo);
  }

  configuracao.publicacao = {
    publicado: true,
    guildId: interaction.guildId,
    canalId: canal.id,
    mensagemId: mensagem.id,
    linkMensagem: mensagem.url
  };

  await salvarRascunhoPainel(
    interaction.guildId,
    interaction.user.id,
    configuracao
  );

  return mensagem;
}

export async function processarInteracaoPublicacao(interaction) {
  if (!interaction.guild || interaction.user.id !== config.ownerId) {
    return responder(
      interaction,
      'Somente a proprietária pode usar essa função.'
    );
  }

  const namespace = obterNamespace(interaction.customId);
  const prefixo = obterPrefixo(namespace);
  const prefixoPublicacao = obterPrefixoPublicacao(namespace);

  try {
    if (interaction.customId === `${prefixo}:publicar`) {
      if (namespace === 'vip') {
        const configuracao = await obterRascunhoPainel(
          interaction.guildId,
          interaction.user.id,
          'vip'
        );

        if (!configuracao.elementos?.length) {
          throw new Error(
            'Adicione pelo menos um elemento antes de salvar o modelo.'
          );
        }

        await salvarModeloPainelVIP(
          interaction.guildId,
          configuracao
        );

        return responder(
          interaction,
          'Modelo do painel VIP salvo! As próximas vezes que alguém usar `d!vip`, o painel seguirá essa personalização.'
        );
      }

      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(`${prefixoPublicacao}:canal`)
        .setPlaceholder('Selecione o canal de publicação')
        .setChannelTypes(
          ChannelType.GuildText,
          ChannelType.GuildAnnouncement
        );

      return interaction.reply({
        content: 'Onde deseja publicar ou atualizar este painel?',
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    if (interaction.customId === `${prefixo}:carregar`) {
      const modal = new ModalBuilder()
        .setCustomId(`${prefixoPublicacao}:modal_carregar`)
        .setTitle('Carregar painel publicado');

      const campo = new TextInputBuilder()
        .setCustomId('link')
        .setLabel('Link da mensagem do painel')
        .setPlaceholder('https://discord.com/channels/...')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(200);

      modal.addComponents(
        new ActionRowBuilder().addComponents(campo)
      );

      return interaction.showModal(modal);
    }

    if (
      interaction.customId ===
      `${prefixoPublicacao}:modal_carregar`
    ) {
      await interaction.deferReply({
        flags: MessageFlags.Ephemeral
      });

      const link = interaction.fields.getTextInputValue('link');

      const resultado = await carregarPainelPorLink(
        interaction,
        namespace,
        link
      );

      return interaction.editReply({
        content:
          `Painel carregado com sucesso!\n` +
          `Formato: **${resultado.configuracao.formato}**\n` +
          `Canal: <#${resultado.mensagem.channelId}>\n` +
          'Agora você pode editar e salvar novamente.'
      });
    }

    if (
      interaction.customId ===
      `${prefixoPublicacao}:canal`
    ) {
      const canalId = interaction.values?.[0];

      if (!canalId) {
        return responder(interaction, 'Selecione um canal válido.');
      }

      await interaction.deferReply({
        flags: MessageFlags.Ephemeral
      });

      const canal = await interaction.guild.channels.fetch(canalId);

      if (
        !canal ||
        !canal.isTextBased() ||
        !canal.messages
      ) {
        return interaction.editReply({
          content:
            'O canal selecionado não é compatível com publicação.'
        });
      }

      const mensagem = await publicarNoCanal(
        interaction,
        namespace,
        canal
      );

      return interaction.editReply({
        content:
          `Painel publicado/atualizado com sucesso!\n` +
          `Canal: <#${canal.id}>\n` +
          `[Abrir publicação](${mensagem.url})`
      });
    }
  } catch (erro) {
    console.error('[PAINÉIS] Erro na publicação:', erro);

    const mensagem = erro.message ||
      'Não foi possível concluir essa operação.';

    if (interaction.deferred || interaction.replied) {
      return interaction.editReply({
        content: `Não foi possível concluir: ${mensagem}`
      }).catch(() => null);
    }

    return responder(
      interaction,
      `Não foi possível concluir: ${mensagem}`
    );
  }
}