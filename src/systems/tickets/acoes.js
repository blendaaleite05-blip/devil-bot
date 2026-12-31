
import {
  ActionRowBuilder,
  UserSelectMenuBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId,
  assumirTicket,
  registrarHistorico
} from './operacoes.js';

import {
  adicionarMembroThread
} from './threads.js';

export async function processarAcaoTicket(interaction) {
  const ehBotao = interaction.isButton();
  const ehSelecao = interaction.isUserSelectMenu();

  if (!ehBotao && !ehSelecao) return false;

  const partes = interaction.customId.split(':');

  if (partes[0] !== 'ticket') return false;

  const acao = partes[1];

  // Este arquivo só trata estas três ações.
  // Avaliações por DM devem chegar ao avaliacao.js.
  if (
    !['adicionar_selecionado', 'adicionar', 'assumir'].includes(acao)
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

  if (acao === 'adicionar_selecionado') {
    if (interaction.user.id !== process.env.OWNER_ID) {
      await interaction.reply({
        content: 'Somente a proprietária pode adicionar membros.',
        ephemeral: true
      });

      return true;
    }

    await interaction.deferReply({ ephemeral: true });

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

    const usuarioId = interaction.values[0];

    try {
      const membro = await adicionarMembroThread(
        interaction.channel,
        usuarioId
      );

      await registrarHistorico(
        ticket.id,
        interaction.guild.id,
        interaction.user.id,
        'membro_adicionado',
        { usuarioId }
      );

      await interaction.editReply(
        `${membro} foi adicionado ao ticket **#${String(ticket.numero).padStart(3, '0')}**.`
      );
    } catch (erro) {
      console.error('Erro ao adicionar membro:', erro);

      await interaction.editReply(
        'Não foi possível adicionar esse membro ao ticket.'
      );
    }

    return true;
  }

  if (acao === 'adicionar') {
    if (interaction.user.id !== process.env.OWNER_ID) {
      await interaction.reply({
        content: 'Somente a proprietária pode adicionar membros aos tickets.',
        ephemeral: true
      });

      return true;
    }

    const ticket = await buscarTicketPorId(ticketId);

    if (
      !ticket ||
      ticket.guild_id !== interaction.guild.id ||
      ticket.thread_id !== interaction.channelId ||
      ticket.status !== 'aberto'
    ) {
      await interaction.reply({
        content: 'Este ticket não existe ou já foi encerrado.',
        ephemeral: true
      });

      return true;
    }

    const seletor = new UserSelectMenuBuilder()
      .setCustomId(`ticket:adicionar_selecionado:${ticket.id}`)
      .setPlaceholder('Escolha quem poderá participar...')
      .setMinValues(1)
      .setMaxValues(1);

    const linha = new ActionRowBuilder()
      .addComponents(seletor);

    await interaction.reply({
      content: 'Selecione o membro que deseja adicionar ao atendimento:',
      components: [linha],
      ephemeral: true
    });

    return true;
  }

  if (acao !== 'assumir' || !ehBotao) return false;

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
