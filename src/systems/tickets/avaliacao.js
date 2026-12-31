
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId
} from './operacoes.js';

function criarEstrelas(nota, configuracao) {
  const preenchida =
    configuracao.avaliacao.emojiPreenchido || '⭐';

  const contorno =
    configuracao.avaliacao.emojiContorno || '☆';

  return Array.from(
    { length: 5 },
    (_, indice) => indice < nota
      ? preenchida
      : contorno
  ).join(' ');
}

async function obterTicketDaAvaliacao(
  ticketId,
  usuarioId,
  client
) {
  const ticket = await buscarTicketPorId(ticketId);

  if (!ticket) {
    throw new Error('Este ticket não foi encontrado.');
  }

  if (ticket.solicitante_id !== usuarioId) {
    throw new Error('Esta avaliação não pertence a você.');
  }

  if (ticket.status !== 'fechado') {
    throw new Error('Este atendimento ainda não foi encerrado.');
  }

  const guild = await client.guilds.fetch(ticket.guild_id)
    .catch(() => null);

  if (!guild) {
    throw new Error('Não foi possível localizar o servidor.');
  }

  return { ticket, guild };
}

async function concluirAvaliacao({
  interaction,
  ticket,
  guild,
  nota,
  comentario = null
}) {
  const configuracao = await obterConfiguracaoTickets(
    guild.id
  );

  const conexao = await banco.connect();

  let avaliacao;

  try {
    await conexao.query('BEGIN');

    const existente = await conexao.query(
      `SELECT id
       FROM devil_ticket_avaliacoes
       WHERE ticket_id = $1
       LIMIT 1`,
      [ticket.id]
    );

    if (existente.rows.length) {
      await conexao.query('ROLLBACK');

      await interaction.reply({
        content: 'Você já enviou uma avaliação para este atendimento.',
        ephemeral: true
      }).catch(() => {});

      return;
    }

    const inserida = await conexao.query(
      `INSERT INTO devil_ticket_avaliacoes (
        ticket_id,
        guild_id,
        solicitante_id,
        responsavel_id,
        nota,
        comentario
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        ticket.id,
        guild.id,
        ticket.solicitante_id,
        ticket.responsavel_id,
        nota,
        comentario
      ]
    );

    avaliacao = inserida.rows[0];

    await conexao.query('COMMIT');

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;
  } finally {
    conexao.release();
  }
