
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

async function verificarPermissoes(canal, membroBot, precisaEnviar = true) {
  const permissoes = canal.permissionsFor(membroBot);

  if (
    !permissoes?.has('ViewChannel') ||
    !permissoes?.has('ReadMessageHistory') ||
    (precisaEnviar && !permissoes?.has('SendMessages'))
  ) {
    throw new Error(
      'O bot precisa de Ver canal, Ver histórico de mensagens e Enviar mensagens.'
    );
  }
}

async function publicarNoCanal(interaction, canalId) {
  const configuracao = await obterRascunhoPainel(
    interaction.guildId,
    interaction.user.id
  );

  const canal = await interaction.guild.channels.fetch(canalId);

  if (
    !canal ||
    ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(canal.type)
  ) {
    await responder(
      interaction,
      'Selecione um canal de texto ou de anúncios válido.'
    );
    return;
  }

  const membroBot = await obterMembroBot(interaction.guild);

  await verificarPermissoes(canal, membroBot);

  const conteudo = renderizarPainel(configuracao);
  let mensagem = null;

  // Se já existe um painel registrado nesse mesmo canal,
  // atualiza a mensagem em vez de publicar outra.
  if (
    configuracao.publicacao?.publicado &&
    configuracao.publicacao.guildId === interaction.guildId &&
    configuracao.publicacao.canalId === canal.id &&
    configuracao.publicacao.mensagemId
  ) {
    try {
      const existente = await canal.messages.fetch(
        configuracao.publicacao.mensagemId
      );

      if (existente.author.id === interaction.client.user.id) {
        mensagem = await existente.edit(conteudo);
      }
    } catch (erro) {
      console.warn(
        '[PAINÉIS] Não foi possível atualizar a publicação anterior:',
        erro.message
      );
    }
  }

  // Se não encontrou a publicação anterior, cria uma nova.
  if (!mensagem) {
    mensagem = await canal.send(conteudo);
  }

  configuracao.publicacao = {
    canalId: canal.id,
    mensagemId: mensagem.id,
    guildId: interaction.guildId,
    linkMensagem: mensagem.url,
    publicado: true
  };

  await salvarRascunhoPainel(configuracao);

  await responder(
    interaction,
    `Painel ${mensagem.id === configuracao.publicacao.mensagemId ? 'publicado ou atualizado' : 'publicado'} com sucesso em ${canal}!\n[Ver painel](${mensagem.url})`
  );
}

async function abrirSelecaoCanal(interaction) {
  const seletor = new ChannelSelectMenuBuilder()
    .setCustomId('painel_publicacao:selecionar_canal')
    .setPlaceholder('Escolha onde publicar o painel')
    .setChannelTypes(
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement
    )
    .setMinValues(1)
    .setMaxValues(1);

  await interaction.reply({
    content: 'Em qual canal deseja publicar ou atualizar o painel?',
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirModalLink(interaction) {
  const modal = new ModalBuilder()
    .setCustomId('painel_publicacao:carregar_link')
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

  await interaction.showModal(modal);
}

async function atualizarPainelPorLink(interaction) {
  const link = interaction.fields.getTextInputValue('link').trim();

  let endereco;

  try {
    endereco = new URL(link);
  } catch {
    await responder(interaction, 'O link informado não é válido.');
    return;
  }

  const dominiosPermitidos = [
    'discord.com',
    'www.discord.com',
    'discordapp.com',
    'www.discordapp.com'
  ];

  if (!dominiosPermitidos.includes(endereco.hostname)) {
    await responder(interaction, 'Informe um link de mensagem do Discord.');
    return;
  }

  const partes = endereco.pathname.split('/').filter(Boolean);

  if (partes.length !== 4 || partes[0] !== 'channels') {
    await responder(
      interaction,
      'Não consegui identificar a mensagem nesse link.'
    );
    return;
  }

  const [, guildId, canalId, mensagemId] = partes;

  if (guildId !== interaction.guildId) {
    await responder(
      interaction,
      'A mensagem precisa pertencer a este servidor.'
    );
    return;
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  try {
    const configuracao = await obterRascunhoPainel(
      interaction.guildId,
      interaction.user.id
    );

    const publicacao = configuracao.publicacao;

    // Impede que o link de uma mensagem aleatória do bot
    // seja usado para sobrescrevê-la.
    if (
      !publicacao?.publicado ||
      publicacao.guildId !== interaction.guildId ||
      publicacao.canalId !== canalId ||
      publicacao.mensagemId !== mensagemId
    ) {
      await interaction.editReply(
        'Esse link não corresponde a um painel registrado neste rascunho. Abra o painel que deseja editar usando o rascunho responsável pela publicação.'
      );
      return;
    }

    const canal = await interaction.guild.channels.fetch(canalId);

    if (
      !canal?.isTextBased() ||
      !canal.messages ||
      !canal.permissionsFor
    ) {
      await interaction.editReply(
        'O canal dessa mensagem não foi encontrado ou não é compatível.'
      );
      return;
    }

    const membroBot = await obterMembroBot(interaction.guild);

    await verificarPermissoes(canal, membroBot);

    const mensagem = await canal.messages.fetch(mensagemId);

    if (mensagem.author.id !== interaction.client.user.id) {
      await interaction.editReply(
        'Essa mensagem não foi publicada pelo DEVIL BOT.'
      );
      return;
    }

    // Atualiza o conteúdo usando o rascunho salvo.
    await mensagem.edit(renderizarPainel(configuracao));

    configuracao.publicacao = {
      canalId: canal.id,
      mensagemId: mensagem.id,
      guildId: interaction.guildId,
      linkMensagem: mensagem.url,
      publicado: true
    };

    await salvarRascunhoPainel(configuracao);

    await interaction.editReply(
      `Painel atualizado com sucesso!\n[Ver painel](${mensagem.url})`
    );

  } catch (erro) {
    console.error(
      '[PAINÉIS] Erro ao atualizar painel existente:',
      erro
    );

    await interaction.editReply(
      'Não foi possível atualizar essa mensagem. Confira se ela existe e se o bot tem acesso ao canal.'
    ).catch(() => {});
  }
}

export async function processarInteracaoPublicacao(interaction) {
  const customId = interaction.customId || '';

  if (
    !customId.startsWith('painel_editor:') &&
    !customId.startsWith('painel_publicacao:')
  ) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await responder(
      interaction,
      'Você não tem autorização para publicar ou atualizar painéis.'
    );
    return true;
  }

  if (!interaction.guild || !interaction.guildId) {
    await responder(
      interaction,
      'Essa ação só pode ser utilizada dentro do servidor.'
    );
    return true;
  }

  try {
    if (
      interaction.isButton() &&
      customId === 'painel_editor:publicar'
    ) {
      await abrirSelecaoCanal(interaction);
      return true;
    }

    if (
      interaction.isButton() &&
      customId === 'painel_editor:editar_link'
    ) {
      await abrirModalLink(interaction);
      return true;
    }

    if (
      interaction.isChannelSelectMenu() &&
      customId === 'painel_publicacao:selecionar_canal'
    ) {
      await interaction.deferReply({
        flags: MessageFlags.Ephemeral
      });

      await publicarNoCanal(
        interaction,
        interaction.values[0]
      );

      return true;
    }

    if (
      interaction.isModalSubmit() &&
      customId === 'painel_publicacao:carregar_link'
    ) {
      await atualizarPainelPorLink(interaction);
      return true;
    }

    return false;

  } catch (erro) {
    console.error(
      '[PAINÉIS] Erro na publicação:',
      erro
    );

    await responder(
      interaction,
      erro.message?.includes('permissões')
        ? erro.message
        : 'Ocorreu um erro ao publicar ou atualizar o painel.'
    ).catch(() => {});

    return true;
  }
}
