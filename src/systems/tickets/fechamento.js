
import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId,
  fecharRegistroTicket
} from './operacoes.js';

import {
  gerarTranscricao
} from './transcricao.js';

import {
  arquivarThreadTicket
} from './threads.js';

import {
  enviarPedidoAvaliacao
} from './avaliacao.js';

export async function processarFechamentoTicket(interaction) {
  const ehBotao = interaction.isButton();
  const ehModal = interaction.isModalSubmit();

  if (!ehBotao && !ehModal) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    !['fechar', 'confirmar_fechamento'].includes(partes[1])
  ) {
    return false;
  }

  const ticketId = partes[2];

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só funciona dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  if (ehBotao) {
    const ticket = await buscarTicketPorId(ticketId);

    if (
      !ticket ||
      ticket.guild_id !== interaction.guild.id ||
      ticket.thread_id !== interaction.channelId ||
      ticket.status !== 'aberto'
    ) {
      await interaction.reply({
        content: 'Este ticket não existe ou já está encerrado.',
        ephemeral: true
      });

      return true;
    }

    const configuracao = await obterConfiguracaoTickets(
      interaction.guild.id
    );

    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const ehSuporte =
      configuracao.suporte.cargoId &&
      membro.roles.cache.has(configuracao.suporte.cargoId);

    const ehProprietaria =
      interaction.user.id === process.env.OWNER_ID;

    if (!ehSuporte && !ehProprietaria) {
      await interaction.reply({
        content: 'Somente a equipe de suporte pode encerrar este atendimento.',
        ephemeral: true
      });

      return true;
    }

    const modal = new ModalBuilder()
      .setCustomId(`ticket:confirmar_fechamento:${ticket.id}`)
      .setTitle('Encerrar atendimento');

    const campoMotivo = new TextInputBuilder()
      .setCustomId('motivo')
      .setLabel('Motivo do encerramento (opcional)')
      .setPlaceholder('Descreva o motivo, se desejar...')
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(false)
      .setMaxLength(1000);

    modal.addComponents(
      new ActionRowBuilder().addComponents(campoMotivo)
    );

    await interaction.showModal(modal);

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  try {
    const ticket = await buscarTicketPorId(ticketId);

    if (
      !ticket ||
      ticket.guild_id !== interaction.guild.id ||
      ticket.thread_id !== interaction.channelId ||
      ticket.status !== 'aberto'
    ) {
      await interaction.editReply(
        'Este ticket não existe ou já foi encerrado.'
      );

      return true;
    }

    const configuracao = await obterConfiguracaoTickets(
      interaction.guild.id
    );

    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const ehSuporte =
      configuracao.suporte.cargoId &&
      membro.roles.cache.has(configuracao.suporte.cargoId);

    const ehProprietaria =
      interaction.user.id === process.env.OWNER_ID;

    if (!ehSuporte && !ehProprietaria) {
      await interaction.editReply(
        'Você não tem permissão para encerrar este atendimento.'
      );

      return true;
    }

    const motivo = interaction.fields.getTextInputValue(
      'motivo'
    ).trim() || null;

    const thread = interaction.channel;

    const transcricao = configuracao.transcricao.ativa
      ? await gerarTranscricao(thread, configuracao)
      : null;

    const fechado = await fecharRegistroTicket({
      ticketId: ticket.id,
      guildId: interaction.guild.id,
      autorId: interaction.user.id,
      motivo,
      transcricao
    });

    if (!fechado) {
      await interaction.editReply(
        'Este atendimento já foi encerrado.'
      );

      return true;
    }

    // Cada etapa abaixo é independente.
    // Uma falha não impede as próximas tentativas.

    let avisoEnviado = false;
    let erroAviso = false;

    try {
      await thread.send({
        content: [
          '🔒 **Atendimento encerrado.**',
          motivo ? `**Motivo:** ${motivo}` : '',
          `**Encerrado por:** <@${interaction.user.id}>`
        ].filter(Boolean).join('\n')
      });

      avisoEnviado = true;
    } catch (erro) {
      erroAviso = true;

      console.error(
        'Não foi possível enviar o aviso de encerramento:',
        erro
      );
    }

    let ticketArquivado = false;
    let erroArquivamento = false;

    try {
      await arquivarThreadTicket(thread);
      ticketArquivado = true;
    } catch (erro) {
      erroArquivamento = true;

      console.error(
        'Não foi possível arquivar o ticket:',
        erro
      );
    }

    let avaliacaoEnviada = false;
    let erroAvaliacao = false;

    try {
      avaliacaoEnviada = await enviarPedidoAvaliacao({
        guild: interaction.guild,
        ticket: fechado
      });
    } catch (erro) {
      erroAvaliacao = true;

      console.error(
        'Não foi possível enviar a avaliação do ticket:',
        erro
      );
    }

    const numero = String(ticket.numero).padStart(3, '0');

    let mensagemFinal = '';

    if (ticketArquivado) {
      mensagemFinal =
        `O ticket **#${numero}** foi encerrado e arquivado com sucesso.`;
    } else {
      mensagemFinal =
        `O ticket **#${numero}** foi encerrado, mas não foi possível arquivá-lo automaticamente.`;
    }

    if (avisoEnviado) {
      mensagemFinal += '\nO aviso de encerramento foi enviado.';
    } else if (erroAviso) {
      mensagemFinal += '\nNão foi possível enviar o aviso dentro do ticket.';
    }

    if (avaliacaoEnviada) {
      mensagemFinal += '\nA solicitação de avaliação foi enviada por DM.';
    } else if (erroAvaliacao) {
      mensagemFinal += '\nOcorreu um erro ao tentar enviar a avaliação por DM.';
    } else {
      mensagemFinal += '\nNão foi possível enviar a avaliação por DM.';
    }

    await interaction.editReply(mensagemFinal);

    return true;

  } catch (erro) {
    console.error('Erro ao fechar ticket:', erro);

    await interaction.editReply(
      'Não foi possível concluir o fechamento do atendimento. Verifique os registros do bot.'
    ).catch(() => {});

    return true;
  }
}
