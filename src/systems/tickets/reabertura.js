
import { banco } from '../../database/conexao.js';

import {
  obterConfiguracaoTickets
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

  if (
    !configuracao.ativo ||
    !configuracao.atendimento.permitirReabrir
  ) {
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

  const ehSuporte =
    configuracao.suporte.cargoId &&
    membro.roles.cache.has(configuracao.suporte.cargoId);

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

  try {
    await reabrirThreadTicket(interaction.channel);
    threadReaberta = true;

    await conexao.query('BEGIN');

    const outroTicket = await conexao.query(
      `SELECT id
       FROM devil_tickets
       WHERE guild_id = $1
         AND solicitante_id = $2
         AND status = 'aberto'
         AND id <> $3
       LIMIT 1
       FOR UPDATE`,
      [
        interaction.guild.id,
        ticket.solicitante_id,
        ticket.id
      ]
    );

    if (outroTicket.rows.length > 0) {
      await conexao.query('ROLLBACK');

      await interaction.channel.setArchived(
        true,
        'Reabertura cancelada: solicitante já possui outro ticket aberto.'
      );

      await interaction.editReply(
        'Não foi possível reabrir: o solicitante já possui outro atendimento aberto.'
      );

      return true;
    }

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
      await conexao.query('ROLLBACK');

      await interaction.channel.setArchived(
        true,
        'Reabertura cancelada.'
      );

      await interaction.editReply(
        'Este ticket não pôde ser reaberto. Atualize e tente novamente.'
      );

      return true;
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

    await interaction.channel.send({
      content: [
        '🔓 **Atendimento reaberto!**',
        `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
        `**Reaberto por:** <@${interaction.user.id}>`,
        `O atendimento continuará neste mesmo tópico.`
      ].join('\n'),
      allowedMentions: {
        users: [interaction.user.id]
      }
    });

    await interaction.editReply(
      `O ticket **#${String(ticket.numero).padStart(3, '0')}** foi reaberto com sucesso!`
    );

    return true;

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});

    if (threadReaberta) {
      await interaction.channel.setArchived(
        true,
        'Reabertura não concluída.'
      ).catch(() => {});
    }

    console.error('[TICKETS] Erro ao reabrir ticket:', erro);

    await interaction.editReply(
      'Ocorreu um erro ao tentar reabrir este atendimento.'
    );

    return true;

  } finally {
    conexao.release();
  }
}
