
import {
  PermissionFlagsBits
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  obterCargosSuporteIds
} from './configuracao.js';

import {
  buscarTicketPorId,
  registrarHistorico
} from './operacoes.js';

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

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só funciona dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  try {
    const guild = interaction.guild;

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

    const ticket = await buscarTicketPorId(partes[2]);

    if (
      !ticket ||
      ticket.guild_id !== guild.id ||
      ticket.thread_id !== interaction.channelId ||
      ticket.status !== 'aberto'
    ) {
      await interaction.editReply(
        'Este ticket não existe ou já foi encerrado.'
      );

      return true;
    }

    const ehSolicitante =
      interaction.user.id === ticket.solicitante_id;

    const ehProprietaria =
      interaction.user.id === process.env.OWNER_ID;

    if (!ehSolicitante && !ehProprietaria) {
      await interaction.editReply(
        'Somente a proprietária ou quem abriu o ticket pode criar a call.'
      );

      return true;
    }

    if (
      !guild.members.me.permissions.has(
        PermissionFlagsBits.ManageChannels
      )
    ) {
      await interaction.editReply(
        'Preciso da permissão Gerenciar Canais para criar a call.'
      );

      return true;
    }

    const resultado = await criarCallTicket({
      guild,
      ticket,
      configuracao
    });

    if (resultado.criado) {
      await banco.query(
        `UPDATE devil_tickets
         SET canal_voz_id = $2,
             atualizado_em = NOW()
         WHERE id = $1`,
        [ticket.id, resultado.canal.id]
      );

      await registrarHistorico(
        ticket.id,
        guild.id,
        interaction.user.id,
        'call_criada',
        { canalId: resultado.canal.id }
      );
    }

    const cargosSuporteIds = obterCargosSuporteIds(
      configuracao
    );

    const mencoesSuporte = cargosSuporteIds.map(
      cargoId => `<@&${cargoId}>`
    );

    const mensagem = resultado.criado
      ? [
          '🔊 **Call criada!**',
          `<#${resultado.canal.id}>`,
          `<@${ticket.solicitante_id}>`,
          ...mencoesSuporte,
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
    console.error('Erro ao criar call do ticket:', erro);

    await interaction.editReply(
      'Não foi possível criar a call. Verifique as permissões e tente novamente.'
    ).catch(() => {});

    return true;
  }
}
