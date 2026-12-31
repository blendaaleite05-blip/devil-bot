import {
  AttachmentBuilder,
  EmbedBuilder
} from 'discord.js';

import { config } from '../config/ambiente.js';

import {
  gerarRelatorioTickets,
  gerarCSVRelatorio
} from '../systems/tickets/estatisticas.js';

export const nome = 'ticketstats';

export async function executar(message, argumentos = []) {
  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para acessar os relatórios.'
    );
  }

  if (!message.guild) {
    return message.reply(
      'Este comando só pode ser utilizado dentro do servidor.'
    );
  }

  const diasInformados = Number(argumentos[0] || 30);

  if (
    !Number.isInteger(diasInformados) ||
    diasInformados < 1 ||
    diasInformados > 3650
  ) {
    return message.reply(
      'Informe um período válido entre 1 e 3650 dias.'
    );
  }

  const fim = new Date();
  const inicio = new Date(
    fim.getTime() - diasInformados * 24 * 60 * 60 * 1000
  );

  try {
    const relatorio = await gerarRelatorioTickets({
      guildId: message.guild.id,
      inicio: inicio.toISOString(),
      fim: fim.toISOString()
    });

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('🩸 DIABAS — RELATÓRIO DE ATENDIMENTO')
      .setDescription(
        `Indicadores dos últimos **${diasInformados} dias**.`
      )
      .addFields(
        {
          name: '🎫 Tickets',
          value:
            `**Total:** ${relatorio.tickets.total}\n` +
            `**Abertos:** ${relatorio.tickets.abertos}\n` +
            `**Fechados:** ${relatorio.tickets.fechados}\n` +
            `**Atendidos:** ${relatorio.tickets.atendidos}\n` +
            `**Sem responsável:** ${relatorio.tickets.semResponsavel}`,
          inline: true
        },
        {
          name: '⭐ Avaliações',
          value:
            `**Total:** ${relatorio.avaliacoes.total}\n` +
            `**Média:** ${relatorio.avaliacoes.media}/5\n` +
            `**Positivas:** ${relatorio.avaliacoes.positivas}\n` +
            `**Neutras:** ${relatorio.avaliacoes.neutras}\n` +
            `**Negativas:** ${relatorio.avaliacoes.negativas}\n` +
            `**Positividade:** ${relatorio.avaliacoes.percentualPositivo}%`,
          inline: true
        },
        {
          name: '⏱️ Tempo de atendimento',
          value:
            `${relatorio.tickets.mediaHorasAteFechamento} horas em média até o fechamento.`,
          inline: false
        }
      )
      .setFooter({
        text: 'DEVIL BOT • Relatório administrativo'
      })
      .setTimestamp();

    const csv = gerarCSVRelatorio(relatorio);

    const arquivo = new AttachmentBuilder(
      Buffer.from(csv, 'utf8'),
      {
        name: `relatorio-tickets-${diasInformados}-dias.csv`
      }
    );

    await message.reply({
      embeds: [embed],
      files: [arquivo]
    });

  } catch (erro) {
    console.error('Erro ao gerar relatório de tickets:', erro);

    await message.reply(
      'Não foi possível gerar o relatório. Verifique os registros e tente novamente.'
    );
  }
}