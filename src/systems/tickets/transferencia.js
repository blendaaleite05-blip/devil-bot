
import {
  ActionRowBuilder,
  UserSelectMenuBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId,
  transferirTicket
} from './operacoes.js';

export async function processarTransferenciaTicket(interaction) {
  if (
    !interaction.isButton() &&
    !interaction.isUserSelectMenu()
  ) {
    return false;
  }

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    !['transferir', 'transferir_selecionado'].includes(partes[1])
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
  const configuracao = await obterConfiguracaoTickets(interaction.guild.id);

  const membro = await interaction.guild.members.fetch(interaction.user.id);

  const ehProprietaria = interaction.user.id === process.env.OWNER_ID;

  const ehSuporte =
    configuracao.suporte.cargoId &&
    membro.roles.cache.has(configuracao.suporte.cargoId);

  if (!ehProprietaria && !ehSuporte) {
    await interaction.reply({
      content: 'Somente a equipe de suporte pode transferir atendimentos.',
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

  if (partes[1] === 'transferir') {
    const seletor = new UserSelectMenuBuilder()
      .setCustomId(`ticket:transferir_selecionado:${ticket.id}`)
      .setPlaceholder('Escolha o novo responsável...')
      .setMinValues(1)
      .setMaxValues(1);

    await interaction.reply({
      content: 'Selecione quem ficará responsável por este atendimento:',
      components: [
        new ActionRowBuilder().addComponents(seletor)
      ],
      ephemeral: true
    });

    return true;
  }

  const novoResponsavelId = interaction.values[0];

  if (novoResponsavelId === ticket.responsavel_id) {
    await interaction.reply({
      content: 'Essa pessoa já é a responsável pelo atendimento.',
      ephemeral: true
    });
    return true;
  }

  const novoResponsavel = await interaction.guild.members.fetch(
    novoResponsavelId
  ).catch(() => null);

  if (!novoResponsavel) {
    await interaction.reply({
      content: 'Não encontrei esse membro no servidor.',
      ephemeral: true
    });
    return true;
  }

  if (
    !configuracao.suporte.cargoId ||
    !novoResponsavel.roles.cache.has(configuracao.suporte.cargoId)
  ) {
    await interaction.reply({
      content: 'Você precisa selecionar alguém que tenha o cargo de suporte.',
      ephemeral: true
    });
    return true;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    // Garante que o novo responsável consiga acessar o tópico privado.
    await interaction.channel.members.add(novoResponsavelId);

    const atualizado = await transferirTicket(
      ticket.id,
      interaction.guild.id,
      interaction.user.id,
      novoResponsavelId
    );

    if (!atualizado) {
      await interaction.editReply(
        'Não foi possível transferir. O ticket pode ter sido encerrado.'
      );
      return true;
    }

    await interaction.channel.send({
      content: [
        '🔄 **Responsabilidade do atendimento transferida.**',
        `**Responsável anterior:** ${ticket.responsavel_id ? `<@${ticket.responsavel_id}>` : 'Nenhum'}`,
        `**Novo responsável:** <@${novoResponsavelId}>`,
        `**Transferido por:** <@${interaction.user.id}>`
      ].join('\n'),
      allowedMentions: {
        users: [
          ...(ticket.responsavel_id ? [ticket.responsavel_id] : []),
          novoResponsavelId,
          interaction.user.id
        ]
      }
    });

    await interaction.editReply(
      `O atendimento **#${String(ticket.numero).padStart(3, '0')}** foi transferido para ${novoResponsavel}.`
    );

    return true;

  } catch (erro) {
    console.error('[TICKETS] Erro ao transferir atendimento:', erro);

    await interaction.editReply(
      'Não foi possível concluir a transferência. Verifique as permissões do bot no tópico.'
    );

    return true;
  }
}
