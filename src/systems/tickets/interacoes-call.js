
import {
  PermissionFlagsBits
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  obterCargosSuporteIds
} from './configuracao.js';

import {
  criarCallTicket
} from './call.js';

import {
  banco
} from '../../database/conexao.js';

export async function processarCallTicket(interaction) {
  if (!interaction.isButton()) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    partes[1] !== 'call'
  ) {
    return false;
  }

  if (
    !interaction.guild ||
    !interaction.channel?.isThread()
  ) {
    await interaction.reply({
      content: 'A criação da call precisa ser feita dentro do tópico do ticket.',
      ephemeral: true
    });
    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  let conexao;
  let canalCriado = null;
  let transacaoIniciada = false;

  try {
    const guild = interaction.guild;
    const ticketId = partes[2];

    const configuracao = await obterConfiguracaoTickets(
      guild.id
    );

    if (
      !configuracao.ativo ||
      !configuracao.atendimento.permitirCriarCall
    ) {
      await interaction.editReply(
        'A criação de calls está desativada.'
      );
      return true;
    }

    const ticketInicial = await banco.query(
      `SELECT *
       FROM devil_tickets
       WHERE id = $1
         AND guild_id = $2
         AND thread_id = $3`,
      [ticketId, guild.id, interaction.channelId]
    );

    const registroInicial = ticketInicial.rows[0];

    if (!registroInicial) {
      await interaction.editReply(
        'Este botão não pertence a um ticket válido.'
      );
      return true;
    }

    if (registroInicial.status !== 'aberto') {
      await interaction.editReply(
        'Este ticket já foi encerrado.'
      );
      return true;
    }

    const ehSolicitante =
      interaction.user.id === registroInicial.solicitante_id;

    const ehProprietaria =
      interaction.user.id === process.env.OWNER_ID;

    if (!ehSolicitante && !ehProprietaria) {
      await interaction.editReply(
        'Somente a proprietária ou quem abriu o ticket pode criar a call.'
      );
      return true;
    }

    const bot = guild.members.me ?? await guild.members.fetchMe();

    if (
      !bot.permissions.has(
        PermissionFlagsBits.ManageChannels
      )
    ) {
      await interaction.editReply(
        'Preciso da permissão Gerenciar Canais para criar a call.'
      );
      return true;
    }

    conexao = await banco.connect();

    await conexao.query('BEGIN');
    transacaoIniciada = true;

    const resultadoTicket = await conexao.query(
      `SELECT *
       FROM devil_tickets
       WHERE id = $1
         AND guild_id = $2
         AND thread_id = $3
       FOR UPDATE`,
      [ticketId, guild.id, interaction.channelId]
    );

    const ticket = resultadoTicket.rows[0];

    if (!ticket || ticket.status !== 'aberto') {
      await conexao.query('ROLLBACK');
      transacaoIniciada = false;

      await interaction.editReply(
        'Este ticket não existe ou já foi encerrado.'
      );
      return true;
    }

    let canalExistente = null;

    if (ticket.canal_voz_id) {
      canalExistente = await guild.channels.fetch(
        ticket.canal_voz_id
      ).catch(() => null);
    }

    if (canalExistente) {
      await conexao.query('COMMIT');
      transacaoIniciada = false;

      await interaction.editReply(
        `A call deste atendimento já existe: <#${canalExistente.id}>`
      );
      return true;
    }

    if (ticket.canal_voz_id) {
      await conexao.query(
        `UPDATE devil_tickets
         SET canal_voz_id = NULL,
             atualizado_em = NOW()
         WHERE id = $1
           AND guild_id = $2`,
        [ticket.id, guild.id]
      );

      ticket.canal_voz_id = null;
    }

    const resultado = await criarCallTicket({
      guild,
      ticket,
      configuracao
    });

    canalCriado = resultado.criado
      ? resultado.canal
      : null;

    await conexao.query(
      `UPDATE devil_tickets
       SET canal_voz_id = $2,
           atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $3`,
      [ticket.id, resultado.canal.id, guild.id]
    );

    if (resultado.criado) {
      await conexao.query(
        `INSERT INTO devil_ticket_historico
          (ticket_id, guild_id, autor_id, acao, detalhes)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          ticket.id,
          guild.id,
          interaction.user.id,
          'call_criada',
          JSON.stringify({
            canalId: resultado.canal.id
          })
        ]
      );
    }

    await conexao.query('COMMIT');
    transacaoIniciada = false;

    const cargosSuporteIds = obterCargosSuporteIds(
      configuracao
    );

    const mensagem = resultado.criado
      ? [
          '🔊 **Call criada!**',
          `<#${resultado.canal.id}>`,
          `<@${ticket.solicitante_id}>`,
          ...cargosSuporteIds.map(
            cargoId => `<@&${cargoId}>`
          ),
          'A sala está disponível para o atendimento.'
        ].join('\n')
      : `🔊 A call deste atendimento já existe: <#${resultado.canal.id}>`;

    await interaction.channel.send({
      content: mensagem,
      allowedMentions: {
        users: resultado.criado
          ? [ticket.solicitante_id]
          : [],
        roles: resultado.criado
          ? cargosSuporteIds
          : []
      }
    });

    await interaction.editReply(
      resultado.criado
        ? 'A call foi criada com sucesso!'
        : 'A call deste ticket já estava criada.'
    );

    return true;

  } catch (erro) {
    console.error(
      '[TICKETS] Erro ao criar call do ticket:',
      erro
    );

    if (transacaoIniciada && conexao) {
      await conexao.query('ROLLBACK').catch(() => {});
      transacaoIniciada = false;
    }

    if (canalCriado) {
      await canalCriado.delete(
        'Limpeza de call criada sem registro confirmado no banco'
      ).catch(erroLimpeza => {
        console.error(
          '[TICKETS] Não foi possível remover a call órfã:',
          erroLimpeza
        );
      });
    }

    await interaction.editReply(
      'Não foi possível criar a call. Tente novamente e, se o erro continuar, verifique as permissões do bot.'
    ).catch(() => {});

    return true;

  } finally {
    if (conexao) {
      conexao.release();
    }
  }
}
