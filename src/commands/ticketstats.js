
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
  if (!message.guild) {
    return message.reply(
      'Este comando só pode ser utilizado dentro do servidor.'
    );
  }

  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para acessar os relatórios.'
    );
  }

  const dias = Number(argumentos[0] || 30);

  if (
    !Number.isInteger(dias) ||
    dias < 1 ||
    dias > 3650
  ) {
    return message.reply(
      'Informe um período entre 1 e 3650 dias. Exemplo: d!ticketstats 30'
    );
  }

  const fim = new Date();
  const inicio = new Date(
    fim.getTime() - dias * 24 * 60 * 60 * 1000
  );

  try {
    const relatorio = await gerarRelatorioTickets({
      guildId: message.guild.id,
      inicio: inicio.toISOString(),
      fim: fim.toISOString()
    });

    const { tickets, avaliacoes, assuntos, suportes } =
      relatorio;

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('🩸 DIABAS — RELATÓRIO DE ATENDIMENTO')
      .setDescription(
        `Indicadores dos últimos **${dias} dias**.\n` +
        `Período: <t:${Math.floor(inicio.getTime() / 1000)}:d> até <t:${Math.floor(fim.getTime() / 1000)}:d>`
      )
      .addFields(
        {
          name: '🎫 Central de tickets',
          value:
            `**Total:** ${tickets.total}\n` +
            `**Abertos:** ${tickets.abertos}\n` +
            `**Fechados:** ${tickets.fechados}\n` +
            `**Com responsável:** ${tickets.atendidos}\n` +
            `**Sem responsável:** ${tickets.semResponsavel}`,
          inline: true
        },
        {
          name: '⭐ Avaliações',
          value:
            `**Total:** ${avaliacoes.total}\n` +
            `**Média:** ${avaliacoes.media}/5\n` +
            `**Positivas:** ${avaliacoes.positivas}\n` +
            `**Neutras:** ${avaliacoes.neutras}\n` +
            `**Negativas:** ${avaliacoes.negativas}\n` +
            `**Índice positivo:** ${avaliacoes.percentualPositivo}%`,
          inline: true
        },
        {
          name: '⏱️ Tempo de atendimento',
          value:
            `${tickets.mediaHorasAteFechamento} horas em média entre a abertura e o fechamento.`,
          inline: false
        }
      );

    if (assuntos.length > 0) {
      const textoAssuntos = assuntos
        .slice(0, 8)
        .map((assunto, indice) =>
          `**${indice + 1}. ${assunto.assuntoNome}**\n` +
          `Total: ${assunto.total} • Abertos: ${assunto.abertos} • Fechados: ${assunto.fechados}`
        )
        .join('\n\n');

      embed.addFields({
        name: '📂 Atendimentos por assunto',
        value: textoAssuntos.slice(0, 1024),
        inline: false
      });
    }

    if (suportes.length > 0) {
      const textoSuportes = suportes
        .slice(0, 8)
        .map((suporte, indice) =>
          `**${indice + 1}. <@${suporte.responsavelId}>**\n` +
          `Tickets: ${suporte.total} • Fechados: ${suporte.fechados}\n` +
          `Avaliações: ${suporte.avaliacoes} • Média: ${suporte.mediaAvaliacao}/5`
        )
        .join('\n\n');

      embed.addFields({
        name: '🩸 Desempenho da equipe',
        value: textoSuportes.slice(0, 1024),
        inline: false
      });
    } else {
      embed.addFields({
        name: '🩸 Desempenho da equipe',
        value: 'Ainda não existem atendimentos atribuídos à equipe neste período.',
        inline: false
      });
    }

    embed
      .setFooter({
        text: 'DEVIL BOT • Relatório administrativo'
      })
      .setTimestamp();

    const csv = gerarCSVRelatorio(relatorio);

    const arquivo = new AttachmentBuilder(
      Buffer.from(csv, 'utf8'),
      {
        name: `relatorio-diabas-${dias}-dias.csv`
      }
    );

    await message.reply({
      embeds: [embed],
      files: [arquivo],
      allowedMentions: {
        parse: []
      }
    });

  } catch (erro) {
    console.error(
      'Erro ao gerar relatório de tickets:',
      erro
    );

    await message.reply(
      'Não foi possível gerar o relatório. Tente novamente mais tarde.'
    );
  }
}
