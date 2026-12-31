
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
    await responder(interaction, 'Selecione um canal de texto ou de anúncios válido.');
    return;
  }

  const permissao = canal.permissionsFor(interaction.guild.members.me);

  if (
    !permissao?.has('ViewChannel') ||
    !permissao?.has('SendMessages')
  ) {
    await responder(
      interaction,
      'O bot precisa das permissões Ver canal e Enviar mensagens no canal escolhido.'
    );
    return;
  }

  const mensagem = await canal.send(renderizarPainel(configuracao));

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
    `Painel publicado com sucesso em ${canal}!\n[Ver painel](${mensagem.url})`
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
    content: 'Em qual canal deseja publicar o painel?',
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

  if (!['discord.com', 'www.discord.com', 'discordapp.com', 'www.discordapp.com'].includes(endereco.hostname)) {
    await responder(interaction, 'Informe um link de mensagem do Discord.');
    return;
  }

  const partes = endereco.pathname.split('/').filter(Boolean);

  if (partes.length !== 4 || partes[0] !== 'channels') {
    await responder(interaction, 'Não consegui identificar a mensagem nesse link.');
    return;
  }

  const [, guildId, canalId, mensagemId] = partes;

  if (guildId !== interaction.guildId) {
    await responder(interaction, 'A mensagem precisa pertencer a este servidor.');
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const canal = await interaction.guild.channels.fetch(canalId);

    if (!canal?.isTextBased() || !canal.messages) {
      await interaction.editReply('O canal dessa mensagem não foi encontrado.');
      return;
    }

    const mensagem = await canal.messages.fetch(mensagemId);

    if (mensagem.author.id !== interaction.client.user.id) {
      await interaction.editReply(
        'Só posso atualizar mensagens publicadas pelo DEVIL BOT.'
      );
      return;
    }

    const configuracao = await obterRascunhoPainel(
      interaction.guildId,
      interaction.user.id
    );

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
      `Painel carregado e atualizado com sucesso!\n[Ver painel](${mensagem.url})`
    );
  } catch (erro) {
    console.error('Erro ao atualizar painel existente:', erro);

    await interaction.editReply(
      'Não foi possível carregar essa mensagem. Verifique se ela existe e se o bot tem acesso ao canal.'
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
    await responder(interaction, 'Você não tem autorização para publicar ou atualizar painéis.');
    return true;
  }

  if (!interaction.guild || !interaction.guildId) {
    await responder(interaction, 'Essa ação só pode ser utilizada dentro do servidor.');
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
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      await publicarNoCanal(interaction, interaction.values[0]);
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
    console.error('Erro na publicação do painel:', erro);

    await responder(
      interaction,
      'Ocorreu um erro ao publicar ou atualizar o painel.'
    ).catch(() => {});

    return true;
  }
}
