
import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  MessageFlags
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

import {
  renderizarPainelVerificacao
} from './renderizar.js';

export async function processarEdicaoEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesReconhecidas = [
    'editar_link',
    'confirmar_edicao_link'
  ];

  if (!acoesReconhecidas.includes(acao)) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para editar este painel.',
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (!interaction.guildId || !interaction.guild) return false;

  // ABRIR FORMULÁRIO
  if (interaction.isButton() && acao === 'editar_link') {
    const campo = new TextInputBuilder()
      .setCustomId('link_mensagem')
      .setLabel('Link da mensagem publicada')
      .setPlaceholder('https://discord.com/channels/...')
      .setStyle(TextInputStyle.Short)
      .setRequired(true);

    const modal = new ModalBuilder()
      .setCustomId('verificacao_editor:confirmar_edicao_link')
      .setTitle('Editar painel publicado')
      .addComponents(
        new ActionRowBuilder().addComponents(campo)
      );

    await interaction.showModal(modal);
    return true;
  }

  // LOCALIZAR E ATUALIZAR A MENSAGEM
  if (
    interaction.isModalSubmit() &&
    acao === 'confirmar_edicao_link'
  ) {
    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    });

    const link = interaction.fields
      .getTextInputValue('link_mensagem')
      .trim();

    const correspondencia = link.match(
      /^https:\/\/(?:canary\.|ptb\.)?discord\.com\/channels\/(\d{17,20})\/(\d{17,20})\/(\d{17,20})\/?$/
    );

    if (!correspondencia) {
      await interaction.editReply(
        'Link inválido. Envie o link completo da mensagem do Discord.'
      );
      return true;
    }

    const [, guildId, canalId, mensagemId] = correspondencia;

    if (guildId !== interaction.guildId) {
      await interaction.editReply(
        'Esse painel pertence a outro servidor.'
      );
      return true;
    }

    const cfg = await obterPainelVerificacao(interaction.guildId);

    // EXIGIR QUE A MENSAGEM SEJA O PAINEL REGISTRADO
    if (
      cfg.publicacao.mensagemId !== mensagemId ||
      cfg.publicacao.canalId !== canalId
    ) {
      await interaction.editReply(
        'Esse link não corresponde ao painel de verificação registrado. Não vou alterar outra mensagem do bot.'
      );
      return true;
    }

    const canal = await interaction.guild.channels
      .fetch(canalId)
      .catch(() => null);

    if (!canal?.isTextBased() || !canal.messages) {
      await interaction.editReply(
        'Não consegui acessar o canal dessa mensagem.'
      );
      return true;
    }

    const mensagem = await canal.messages
      .fetch(mensagemId)
      .catch(() => null);

    if (!mensagem) {
      await interaction.editReply(
        'Não encontrei essa mensagem. Ela pode ter sido apagada ou estar inacessível.'
      );
      return true;
    }

    if (mensagem.author.id !== interaction.client.user.id) {
      await interaction.editReply(
        'Essa mensagem não foi enviada pelo DEVIL BOT.'
      );
      return true;
    }

    const painel = renderizarPainelVerificacao(cfg);

    await mensagem.edit(painel);

    cfg.publicacao.canalId = canal.id;
    cfg.publicacao.mensagemId = mensagem.id;
    cfg.publicacao.guildId = interaction.guildId;
    cfg.publicacao.linkMensagem = mensagem.url;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.editReply(
      `**Painel atualizado com sucesso!**\n\n[Ver painel atualizado](${mensagem.url})`
    );

    return true;
  }

  return false;
}
