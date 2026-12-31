import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

function criarEstrela(numero, configuracao) {
  const emoji = numero === 1
    ? configuracao.avaliacao.emojiPreenchido
    : configuracao.avaliacao.emojiContorno;

  return emoji || (numero === 1 ? '⭐' : '☆');
}

function criarEstrelas(nota, configuracao) {
  const preenchida =
    configuracao.avaliacao.emojiPreenchido || '⭐';

  const contorno =
    configuracao.avaliacao.emojiContorno || '☆';

  return Array.from(
    { length: 5 },
    (_, indice) => indice < nota ? preenchida : contorno
  ).join(' ');
}

export async function enviarPedidoAvaliacao({
  guild,
  ticket
}) {
  const configuracao = await obterConfiguracaoTickets(
    guild.id
  );

  if (!configuracao.avaliacao.ativa) {
    return false;
  }

  const usuario = await guild.client.users.fetch(
    ticket.solicitante_id
  );

  const botoes = new ActionRowBuilder();

  for (let nota = 1; nota <= 5; nota++) {
    botoes.addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket:avaliar:${ticket.id}:${nota}`)
        .setLabel(String(nota))
        .setEmoji(
          configuracao.avaliacao.emojiPreenchido || '⭐'
        )
        .setStyle(
          nota >= 4
            ? ButtonStyle.Success
            : nota >= 3
              ? ButtonStyle.Primary
              : ButtonStyle.Secondary
        )
    );
  }

  await usuario.send({
    content: [
      `**${configuracao.avaliacao.titulo}**`,
      '',
      configuracao.avaliacao.descricao,
      '',
      configuracao.avaliacao.pergunta,
      '',
      `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
      '',
      'Escolha uma nota de 1 a 5:',
      'Sua avaliação é opcional.'
    ].join('\n'),
    components: [botoes]
  });

  return true;
}

export async function publicarAvaliacao({
  guild,
  ticket,
  nota,
  comentario = null
}) {
  const configuracao = await obterConfiguracaoTickets(
    guild.id
  );

  const canalId = configuracao.canais.avaliacoesId;

  if (!canalId) {
    throw new Error(
      'O canal de avaliações ainda não foi configurado.'
    );
  }

  const canal = await guild.channels.fetch(canalId)
    .catch(() => null);

  if (!canal || !canal.isTextBased() || !canal.isSendable()) {
    throw new Error(
      'O canal de avaliações não é válido.'
    );
  }

  const responsavel = ticket.responsavel_id
    ? `<@${ticket.responsavel_id}>`
    : 'Sem responsável';

  const linhas = [
    `**${configuracao.avaliacao.mensagemPublicacao}**`,
    '',
    `**Pessoa atendida:** <@${ticket.solicitante_id}>`,
    `**Responsável:** ${responsavel}`,
    `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
    '',
    `**Nota:** ${criarEstrelas(nota, configuracao)}`,
    `**Avaliação:** ${nota}/5`
  ];

  if (comentario) {
    linhas.push('', '**Comentário:**', comentario);
  }

  const mensagem = await canal.send({
    content: linhas.join('\n'),
    allowedMentions: {
      users: [
        ticket.solicitante_id,
        ...(ticket.responsavel_id
          ? [ticket.responsavel_id]
          : [])
      ]
    }
  });

  return mensagem;
}

export { criarEstrelas };