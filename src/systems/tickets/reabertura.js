
import { banco } from '../../database/conexao.js';

import {
  obterConfiguracaoTickets,
  membroTemCargoSuporte
} from './configuracao.js';

import {
  buscarTicketPorId
} from './operacoes.js';

import {
  reabrirThreadTicket
} from './threads.js';

export async function processarReaberturaTicket(interaction) {
  if (!interaction.isButton()) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    partes[1] !== 'reabrir'
  ) {
    return false;
  }

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só funciona dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  const ticketId = partes[2];

  const configuracao = await obterConfiguracaoTickets(
    interaction.guild.id
  );

  if (!configuracao.atendimento.permitirReabrir) {
    await interaction.reply({
      content: 'A reabertura de tickets está desativada.',
      ephemeral: true
    });

    return true;
  }

  const membro = await interaction.guild.members.fetch(
    interaction.user.id
  );

  const ehProprietaria =
    interaction.user.id === process.env.OWNER_ID;

  const ehSuporte = membroTemCargoSuporte(
    membro,
    configuracao
  );

  if (!ehProprietaria && !ehSuporte) {
    await interaction.reply({
      content: 'Somente a equipe de suporte pode reabrir atendimentos.',
      ephemeral: true
    });

    return true;
  }

  const ticket = await buscarTicketPorId(ticketId);

  if (
    !ticket ||
    ticket.guild_id !== interaction.guild.id ||
    ticket.thread_id !== interaction.channelId ||
    ticket.status !== 'fechado'
  ) {
    await interaction.reply({
      content: 'Não encontrei um ticket encerrado válido para reabrir.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  const conexao = await banco.connect();

  let threadReaberta = false;
  let transacaoIniciada = false;
  let reaberturaConfirmada = false;

  try {
    await conexao.query('BEGIN');
    transacaoIniciada = true;

    const bloqueio = await conexao.query(
      `SELECT id
       FROM devil_tickets
       WHERE id = $1
         AND guild_id = $2
         AND status = 'fechado'
       FOR UPDATE`,
      [ticket.id, interaction.guild.id]
    );

    if (!bloqueio.rows[0]) {
      await conexao.query('ROLLBACK');
      transacaoIniciada = false;

      await interaction.editReply(
        'Este ticket já foi alterado ou não pode mais ser reaberto.'
      );

      return true;
    }

    const outroTicket = await conexao.query(
      `SELECT id
       FROM devil_tickets
       WHERE guild_id = $1
         AND solicitante_id = $2
         AND status = 'aberto'
         AND id <> $3
       LIMIT 1`,
      [
        interaction.guild.id,
        ticket.solicitante_id,
        ticket.id
      ]
    );

    if (outroTicket.rows.length > 0) {
      await conexao.query('ROLLBACK');
      transacaoIniciada = false;

      await interaction.editReply(
        'Não foi possível reabrir: o solicitante já possui outro atendimento aberto.'
      );

      return true;
    }

    await reabrirThreadTicket(interaction.channel);
    threadReaberta = true;

    const atualizado = await conexao.query(
      `UPDATE devil_tickets
       SET status = 'aberto',
           encerrado_por = NULL,
           motivo_encerramento = NULL,
           encerrado_em = NULL,
           atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $2
         AND status = 'fechado'
       RETURNING *`,
      [ticket.id, interaction.guild.id]
    );

    if (!atualizado.rows[0]) {
      throw new Error('Não foi possível atualizar o ticket.');
    }

    await conexao.query(
      `INSERT INTO devil_ticket_historico
        (ticket_id, guild_id, autor_id, acao, detalhes)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        ticket.id,
        interaction.guild.id,
        interaction.user.id,
        'ticket_reaberto',
        JSON.stringify({
          responsavelId: ticket.responsavel_id
        })
      ]
    );

    await conexao.query('COMMIT');
    transacaoIniciada = false;
    reaberturaConfirmada = true;

    // A reabertura já foi confirmada no banco.
    // Uma falha no aviso não deve arquivar novamente o ticket.

    let avisoEnviado = true;

    try {
      await interaction.channel.send({
        content: [
          '🔓 **Atendimento reaberto!**',
          `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
          `**Reaberto por:** <@${interaction.user.id}>`,
          'O atendimento continuará neste mesmo tópico.'
        ].join('\n'),
        allowedMentions: {
          users: [interaction.user.id]
        }
      });
    } catch (erroAviso) {
      avisoEnviado = false;

      console.error(
        '[TICKETS] Reabertura salva, mas o aviso não foi enviado:',
        erroAviso
      );
    }

    await interaction.editReply(
      avisoEnviado
        ? `O ticket **#${String(ticket.numero).padStart(3, '0')}** foi reaberto com sucesso!`
        : `O ticket **#${String(ticket.numero).padStart(3, '0')}** foi reaberto, mas não consegui enviar o aviso dentro do tópico.`
    );

    return true;

  } catch (erro) {
    if (transacaoIniciada) {
      await conexao.query('ROLLBACK').catch(() => {});
      transacaoIniciada = false;
    }

    // Só arquiva novamente se a reabertura não foi confirmada.
    if (threadReaberta && !reaberturaConfirmada) {
      await interaction.channel.setArchived(
        true,
        'Reabertura não concluída.'
      ).catch(() => {});
    }

    console.error(
      '[TICKETS] Erro ao reabrir ticket:',
      erro
    );

    await interaction.editReply(
      'Ocorreu um erro ao tentar reabrir este atendimento.'
    ).catch(() => {});

    return true;

  } finally {
    conexao.release();
  }
}
