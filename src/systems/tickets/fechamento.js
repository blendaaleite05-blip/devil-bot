
import {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';

import {
  obterConfiguracaoTickets,
  membroTemCargoSuporte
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

async function processarReenvioAvaliacao(interaction, ticketId) {
  const ticket = await buscarTicketPorId(ticketId);

  if (
    !ticket ||
    ticket.guild_id !== interaction.guild.id ||
    ticket.status !== 'fechado'
  ) {
    await interaction.reply({
      content: 'Não encontrei um atendimento encerrado com esse identificador.',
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

  const autorizado =
    interaction.user.id === process.env.OWNER_ID ||
    membroTemCargoSuporte(membro, configuracao);

  if (!autorizado) {
    await interaction.reply({
      content: 'Somente a proprietária ou a equipe de suporte pode reenviar a avaliação.',
      ephemeral: true
    });
    return true;
  }

  if (!configuracao.avaliacao.ativa) {
    await interaction.reply({
      content: 'O sistema de avaliações está desativado.',
      ephemeral: true
    });
    return true;
  }

  const existente = await banco.query(
    `SELECT id
     FROM devil_ticket_avaliacoes
     WHERE ticket_id = $1
     LIMIT 1`,
    [ticket.id]
  );

  if (existente.rows.length) {
    await interaction.reply({
      content: 'Este atendimento já possui uma avaliação registrada. Não é necessário enviar outro pedido.',
      ephemeral: true
    });
    return true;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    await enviarPedidoAvaliacao({
      guild: interaction.guild,
      ticket
    });

    await interaction.editReply(
      'O pedido de avaliação foi enviado novamente por mensagem privada.'
    );
  } catch (erro) {
    console.error(
      '[TICKETS] Erro ao reenviar avaliação:',
      erro
    );

    await interaction.editReply(
      'Não consegui enviar a avaliação por DM. A pessoa pode estar com mensagens privadas bloqueadas.'
    );
  }

  return true;
}

export async function processarFechamentoTicket(interaction) {
  const ehBotao = interaction.isButton();
  const ehModal = interaction.isModalSubmit();

  if (!ehBotao && !ehModal) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    ![
      'fechar',
      'confirmar_fechamento',
      'reenviar_avaliacao'
    ].includes(partes[1])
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

  if (partes[1] === 'reenviar_avaliacao') {
    if (!ehBotao) return false;

    return processarReenvioAvaliacao(
      interaction,
      ticketId
    );
  }

  if (ehBotao) {
    if (partes[1] !== 'fechar') return false;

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

    const ehSuporte = membroTemCargoSuporte(
      membro,
      configuracao
    );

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

  if (!ehModal || partes[1] !== 'confirmar_fechamento') {
    return false;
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
        'Este ticket não existe ou já está encerrado.'
      );

      return true;
    }

    const configuracao = await obterConfiguracaoTickets(
      interaction.guild.id
    );

    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const ehSuporte = membroTemCargoSuporte(
      membro,
      configuracao
    );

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

    let avisoEnviado = false;
    let erroAviso = false;

    try {
      const componentes = [];

      if (configuracao.atendimento.permitirReabrir) {
        const botaoReabrir = new ButtonBuilder()
          .setCustomId(`ticket:reabrir:${ticket.id}`)
          .setLabel('Reabrir ticket')
          .setEmoji('🔓')
          .setStyle(ButtonStyle.Success);

        componentes.push(
          new ActionRowBuilder().addComponents(botaoReabrir)
        );
      }

      await thread.send({
        content: [
          '🔒 **Atendimento encerrado.**',
          motivo ? `**Motivo:** ${motivo}` : '',
          `**Encerrado por:** <@${interaction.user.id}>`,
          configuracao.atendimento.permitirReabrir
            ? 'A equipe de suporte poderá reabrir este atendimento pelo botão abaixo.'
            : ''
        ].filter(Boolean).join('\n'),
        components: componentes,
        allowedMentions: {
          users: [interaction.user.id]
        }
      });

      avisoEnviado = true;

    } catch (erro) {
      erroAviso = true;

      console.error(
        'Não foi possível enviar o aviso de encerramento:',
        erro
      );
    }

    let callExcluida = false;
    let erroCall = false;

    if (ticket.canal_voz_id) {
      try {
        const canalVoz = await interaction.guild.channels.fetch(
          ticket.canal_voz_id
        ).catch(() => null);

        if (canalVoz) {
          await canalVoz.delete(
            `Call removida pelo encerramento do ticket ${ticket.numero}`
          );

          callExcluida = true;
        } else {
          callExcluida = true;
        }

      } catch (erro) {
        erroCall = true;

        console.error(
          'Não foi possível excluir a call do ticket:',
          erro
        );
      }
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
    let avaliacaoJaConcluida = false;
    let avaliacaoDesativada = false;
    let erroAvaliacao = false;

    try {
      if (!configuracao.avaliacao.ativa) {
        avaliacaoDesativada = true;

      } else {
        const resultadoAvaliacao = await banco.query(
          `SELECT id
           FROM devil_ticket_avaliacoes
           WHERE ticket_id = $1
           LIMIT 1`,
          [ticket.id]
        );

        if (resultadoAvaliacao.rows.length > 0) {
          avaliacaoJaConcluida = true;

        } else {
          avaliacaoEnviada = await enviarPedidoAvaliacao({
            guild: interaction.guild,
            ticket: fechado
          });
        }
      }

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

    if (ticket.canal_voz_id) {
      if (callExcluida) {
        mensagemFinal += '\nA call temporária foi removida.';
      } else if (erroCall) {
        mensagemFinal += '\nNão foi possível remover a call temporária.';
      }
    }

    if (avaliacaoEnviada) {
      mensagemFinal += '\nA solicitação de avaliação foi enviada por DM.';
    } else if (avaliacaoJaConcluida) {
      mensagemFinal += '\nA pessoa já havia avaliado este atendimento.';
    } else if (avaliacaoDesativada) {
      mensagemFinal += '\nO sistema de avaliações está desativado.';
    } else if (erroAvaliacao) {
      mensagemFinal += '\nNão foi possível enviar a avaliação por DM. Você pode tentar novamente pelo botão abaixo.';
    } else {
      mensagemFinal += '\nNão foi possível enviar a avaliação por DM.';
    }

    const componentes = [];

    if (erroAvaliacao && configuracao.avaliacao.ativa) {
      componentes.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`ticket:reenviar_avaliacao:${ticket.id}`)
            .setLabel('Reenviar avaliação')
            .setEmoji('🔄')
            .setStyle(ButtonStyle.Primary)
        )
      );
    }

    await interaction.editReply({
      content: mensagemFinal,
      components: componentes
    });

    return true;

  } catch (erro) {
    console.error('Erro ao fechar ticket:', erro);

    await interaction.editReply(
      'Não foi possível concluir o fechamento do atendimento. Verifique os registros do bot.'
    ).catch(() => {});

    return true;
  }
}
