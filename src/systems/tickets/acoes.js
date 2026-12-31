import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId,
  assumirTicket
} from './operacoes.js';

export async function processarAcaoTicket(interaction) {
  if (!interaction.isButton()) return false;

  const partes = interaction.customId.split(':');

  if (partes[0] !== 'ticket') return false;

  const acao = partes[1];
  const ticketId = partes[2];

  if (acao !== 'assumir') return false;

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só pode ser realizada dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  const configuracao = await obterConfiguracaoTickets(
    interaction.guild.id
  );

  if (!configuracao.ativo) {
    await interaction.reply({
      content: 'O sistema de tickets está desativado.',
      ephemeral: true
    });

    return true;
  }

  const cargoSuporteId = configuracao.suporte.cargoId;

  const membro = await interaction.guild.members.fetch(
    interaction.user.id
  );

  const ehSuporte = cargoSuporteId &&
    membro.roles.cache.has(cargoSuporteId);

  if (!ehSuporte) {
    await interaction.reply({
      content: 'Somente a equipe de suporte pode assumir atendimentos.',
      ephemeral: true
    });

    return true;
  }

  const ticket = await buscarTicketPorId(ticketId);

  if (
    !ticket ||
    ticket.guild_id !== interaction.guild.id ||
    ticket.thread_id !== interaction.channelId
  ) {
    await interaction.reply({
      content: 'Não encontrei um ticket válido para esta ação.',
      ephemeral: true
    });

    return true;
  }

  if (ticket.status !== 'aberto') {
    await interaction.reply({
      content: 'Este ticket já está encerrado.',
      ephemeral: true
    });

    return true;
  }

  if (ticket.responsavel_id) {
    await interaction.reply({
      content: `Este atendimento já foi assumido por <@${ticket.responsavel_id}>.`,
      ephemeral: true
    });

    return true;
  }

  const atualizado = await assumirTicket(
    ticket.id,
    interaction.guild.id,
    interaction.user.id
  );

  if (!atualizado) {
    await interaction.reply({
      content: 'Outra pessoa acabou de assumir este atendimento. Atualize e tente novamente.',
      ephemeral: true
    });

    return true;
  }

  await interaction.reply({
    content: `Você assumiu o atendimento **#${String(ticket.numero).padStart(3, '0')}** com sucesso!`,
    ephemeral: true
  });

  return true;
}