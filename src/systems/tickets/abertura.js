
import {
  obterConfiguracaoTickets,
  obterCargosSuporteIds
} from './configuracao.js';

import {
  criarRegistroTicket,
  registrarThreadTicket,
  buscarTicketAbertoDaPessoa,
  fecharRegistroTicket
} from './operacoes.js';

import {
  criarThreadTicket
} from './threads.js';

import {
  enviarMensagemInicialTicket
} from './mensagem.js';

export async function processarAberturaTicket(interaction) {
  if (
    !interaction.isStringSelectMenu() ||
    interaction.customId !== 'ticket:abrir'
  ) {
    return false;
  }

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Este painel só funciona dentro de um servidor.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  let ticket = null;
  let thread = null;

  try {
    const guild = interaction.guild;

    const configuracao = await obterConfiguracaoTickets(
      guild.id
    );

    if (!configuracao.ativo) {
      await interaction.editReply(
        'A central de atendimento está temporariamente desativada.'
      );

      return true;
    }

    const assuntoId = interaction.values[0];

    const assunto = configuracao.assuntos.find(
      item => item.id === assuntoId && item.ativo
    );

    if (!assunto) {
      await interaction.editReply(
        'Esse tipo de atendimento não está disponível.'
      );

      return true;
    }

    const cargosSuporteIds = obterCargosSuporteIds(
      configuracao
    );

    if (
      !configuracao.canais.ticketsId ||
      cargosSuporteIds.length === 0
    ) {
      await interaction.editReply(
        'A central ainda não foi configurada completamente. Avise a administração.'
      );

      return true;
    }

    const cargosValidos = [];

    for (const cargoId of cargosSuporteIds) {
      const cargo = await guild.roles.fetch(cargoId)
        .catch(() => null);

      if (cargo) {
        cargosValidos.push(cargo.id);
      }
    }

    if (cargosValidos.length === 0) {
      await interaction.editReply(
        'Nenhum dos cargos de suporte configurados foi encontrado.'
      );

      return true;
    }

    const membro = await guild.members.fetch(
      interaction.user.id
    );

    const existente = await buscarTicketAbertoDaPessoa(
      guild.id,
      interaction.user.id
    );

    if (existente) {
      await interaction.editReply(
        `Você já possui um ticket aberto: <#${existente.thread_id}>. Feche esse atendimento antes de abrir outro.`
      );

      return true;
    }

    const canalPai = await guild.channels.fetch(
      configuracao.canais.ticketsId
    ).catch(() => null);

    if (!canalPai || !canalPai.isTextBased()) {
      await interaction.editReply(
        'O canal de tickets não foi encontrado ou não é válido.'
      );

      return true;
    }

    ticket = await criarRegistroTicket({
      guildId: guild.id,
      canalPaiId: canalPai.id,
      solicitanteId: interaction.user.id,
      assuntoId: assunto.id,
      assuntoNome: assunto.nome
    });

    thread = await criarThreadTicket({
      guild,
      canalPaiId: canalPai.id,
      numero: ticket.numero,
      nomeSolicitante: membro.user.username,
      solicitanteId: interaction.user.id,
      cargosSuporteIds: cargosValidos
    });

    await registrarThreadTicket(
      ticket.id,
      thread.id
    );

    await enviarMensagemInicialTicket({
      thread,
      ticket,
      solicitante: interaction.user,
      configuracao
    });

    await interaction.editReply(
      `Seu atendimento foi aberto com sucesso: ${thread}`
    );

    return true;

  } catch (erro) {
    console.error('Erro ao abrir ticket:', erro);

    if (erro.code === '23505') {
      const existente = await buscarTicketAbertoDaPessoa(
        interaction.guild.id,
        interaction.user.id
      ).catch(() => null);

      if (existente) {
        await interaction.editReply(
          `Você já possui um ticket aberto: <#${existente.thread_id}>. Feche esse atendimento antes de abrir outro.`
        );

        return true;
      }
    }

    if (ticket) {
      await fecharRegistroTicket({
        ticketId: ticket.id,
        guildId: interaction.guild.id,
        autorId: interaction.user.id,
        motivo: 'Falha durante a abertura do ticket.'
      }).catch(console.error);
    }

    if (thread) {
      await thread.delete(
        'Falha durante a abertura do ticket.'
      ).catch(console.error);
    }

    await interaction.editReply(
      'Não foi possível abrir seu atendimento. Tente novamente ou avise a administração.'
    ).catch(() => {});

    return true;
  }
}
