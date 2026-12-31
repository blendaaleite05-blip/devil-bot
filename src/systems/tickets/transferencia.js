
import {
  ActionRowBuilder,
  UserSelectMenuBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  membroTemCargoSuporte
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

  if (!interaction.guild || !interaction.channel?.isThread()) {
    await interaction.reply({
      content: 'Essa ação precisa ser realizada dentro do tópico do ticket.',
      ephemeral: true
    });
    return true;
  }

  const ticketId = partes[2];

  const configuracao = await obterConfiguracaoTickets(
    interaction.guild.id
  );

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

  const novoResponsavelId = interaction.values?.[0];

  if (!novoResponsavelId) {
    await interaction.reply({
      content: 'Não foi possível identificar o novo responsável.',
      ephemeral: true
    });
    return true;
  }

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

  if (!membroTemCargoSuporte(novoResponsavel, configuracao)) {
    await interaction.reply({
      content: 'Selecione alguém que tenha um dos cargos de suporte configurados.',
      ephemeral: true
    });
    return true;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    // O novo responsável precisa ter acesso ao tópico antes da transferência.
    await interaction.channel.members.add(novoResponsavelId);

    const atualizado = await transferirTicket(
      ticket.id,
      interaction.guild.id,
      interaction.user.id,
      novoResponsavelId
    );

    if (!atualizado) {
      await interaction.editReply(
        'Não foi possível transferir: o ticket pode ter sido encerrado ou alterado por outra pessoa.'
      );
      return true;
    }

    // A transferência já foi salva no banco.
    // Uma falha ao publicar o aviso não desfaz a transferência.
    let avisoPublicado = true;

    try {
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
    } catch (erroAviso) {
      avisoPublicado = false;
      console.error(
        '[TICKETS] Transferência salva, mas não foi possível publicar o aviso:',
        erroAviso
      );
    }

    const mensagem = avisoPublicado
      ? `O ticket **#${String(ticket.numero).padStart(3, '0')}** foi transferido para ${novoResponsavel}.`
      : `O ticket **#${String(ticket.numero).padStart(3, '0')}** foi transferido para ${novoResponsavel}, mas não consegui publicar o aviso dentro do tópico.`;

    await interaction.editReply(mensagem);

    return true;

  } catch (erro) {
    console.error(
      '[TICKETS] Erro ao transferir atendimento:',
      erro
    );

    await interaction.editReply(
      'Não foi possível concluir a transferência. Verifique as permissões do bot no tópico e tente novamente.'
    );

    return true;
  }
}
