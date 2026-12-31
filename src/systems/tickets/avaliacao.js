
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  buscarTicketPorId
} from './operacoes.js';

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

function criarBotaoRecuperacao(ticketId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:recuperar_avaliacao:${ticketId}`)
      .setLabel('Tentar publicar avaliação')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Primary)
  );
}

function criarIdentificadorPublicacao(ticketId) {
  return `devil-ticket-avaliacao-${ticketId}`;
}

async function obterTicketDaAvaliacao(ticketId, usuarioId, client) {
  const ticket = await buscarTicketPorId(ticketId);

  if (!ticket) throw new Error('Este ticket não foi encontrado.');

  if (ticket.solicitante_id !== usuarioId) {
    throw new Error('Esta avaliação não pertence a você.');
  }

  if (ticket.status !== 'fechado') {
    throw new Error('Este atendimento ainda não foi encerrado.');
  }

  const guild = await client.guilds.fetch(ticket.guild_id)
    .catch(() => null);

  if (!guild) throw new Error('Não foi possível localizar o servidor.');

  return { ticket, guild };
}

async function recuperarPublicacaoAvaliacao({ ticket, guild }) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `SELECT *
       FROM devil_ticket_avaliacoes
       WHERE ticket_id = $1
       FOR UPDATE`,
      [ticket.id]
    );

    const avaliacao = resultado.rows[0];

    if (!avaliacao) {
      throw new Error('A avaliação não foi encontrada.');
    }

    if (avaliacao.mensagem_publicada_id) {
      await conexao.query('COMMIT');
      return true;
    }

    const mensagem = await publicarAvaliacao({
      guild,
      ticket,
      nota: Number(avaliacao.nota),
      comentario: avaliacao.comentario
    });

    await conexao.query(
      `UPDATE devil_ticket_avaliacoes
       SET mensagem_publicada_id = $2
       WHERE id = $1`,
      [avaliacao.id, mensagem.id]
    );

    await conexao.query('COMMIT');
    return true;

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});
    throw erro;
  } finally {
    conexao.release();
  }
}

async function responderAvaliacaoExistente({
  interaction,
  ticket,
  guild
}) {
  const resultado = await banco.query(
    `SELECT mensagem_publicada_id
     FROM devil_ticket_avaliacoes
     WHERE ticket_id = $1
     LIMIT 1`,
    [ticket.id]
  );

  const existente = resultado.rows[0];

  if (!existente) return false;

  if (!existente.mensagem_publicada_id) {
    try {
      await recuperarPublicacaoAvaliacao({ ticket, guild });

      await interaction.reply({
        content: 'Sua avaliação já estava registrada e a publicação foi recuperada com sucesso.',
        ephemeral: true
      }).catch(() => {});

    } catch (erro) {
      console.error('[TICKETS] Erro ao recuperar avaliação:', erro);

      await interaction.reply({
        content: 'Sua avaliação já está registrada, mas ainda não foi possível publicá-la. Você pode tentar novamente pelo botão abaixo.',
        components: [criarBotaoRecuperacao(ticket.id)],
        ephemeral: true
      }).catch(() => {});
    }

    return true;
  }

  await interaction.reply({
    content: 'Você já enviou uma avaliação para este atendimento.',
    ephemeral: true
  }).catch(() => {});

  return true;
}

async function concluirAvaliacao({
  interaction,
  ticket,
  guild,
  nota,
  comentario = null
}) {
  const configuracao = await obterConfiguracaoTickets(guild.id);

  const comentarioObrigatorio =
    configuracao.avaliacao.comentarioAtivo &&
    configuracao.avaliacao.comentarioObrigatorio === true;

  if (comentarioObrigatorio && !comentario?.trim()) {
    await interaction.reply({
      content: 'É necessário escrever um comentário para concluir sua avaliação.',
      ephemeral: true
    }).catch(() => {});

    return;
  }

  const conexao = await banco.connect();
  let avaliacao;

  try {
    await conexao.query('BEGIN');

    const existente = await conexao.query(
      `SELECT id
       FROM devil_ticket_avaliacoes
       WHERE ticket_id = $1
       LIMIT 1`,
      [ticket.id]
    );

    if (existente.rows.length) {
      await conexao.query('ROLLBACK');

      await responderAvaliacaoExistente({
        interaction,
        ticket,
        guild
      });

      return;
    }

    const inserida = await conexao.query(
      `INSERT INTO devil_ticket_avaliacoes (
        ticket_id,
        guild_id,
        solicitante_id,
        responsavel_id,
        nota,
        comentario
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        ticket.id,
        guild.id,
        ticket.solicitante_id,
        ticket.responsavel_id,
        nota,
        comentario?.trim() || null
      ]
    );

    avaliacao = inserida.rows[0];

    await conexao.query('COMMIT');

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});

    if (erro.code === '23505') {
      await responderAvaliacaoExistente({
        interaction,
        ticket,
        guild
      });

      return;
    }

    throw erro;
  } finally {
    conexao.release();
  }

  let mensagemPublicada = false;

  try {
    await recuperarPublicacaoAvaliacao({ ticket, guild });
    mensagemPublicada = true;

  } catch (erro) {
    console.error('[TICKETS] Erro ao publicar avaliação:', erro);
  }

  const agradecimento =
    configuracao.avaliacao.mensagemAgradecimento ||
    'Obrigada por avaliar nosso atendimento!';

  const resposta = {
    content: mensagemPublicada
      ? `**${agradecimento}**\n\nSua avaliação foi registrada e publicada com sucesso.`
      : `**${agradecimento}**\n\nSua nota foi registrada, mas não foi possível publicar no canal de avaliações. Use o botão abaixo para tentar publicar sua avaliação.`,
    components: mensagemPublicada
      ? []
      : [criarBotaoRecuperacao(ticket.id)]
  };

  await interaction.reply({
    ...resposta,
    ephemeral: true
  }).catch(async () => {
    await interaction.followUp({
      ...resposta,
      ephemeral: true
    }).catch(() => {});
  });
}

export async function enviarPedidoAvaliacao({ guild, ticket }) {
  const configuracao = await obterConfiguracaoTickets(guild.id);

  if (!configuracao.avaliacao.ativa) return false;

  const usuario = await guild.client.users.fetch(ticket.solicitante_id);
  const botoes = new ActionRowBuilder();

  for (let nota = 1; nota <= 5; nota++) {
    botoes.addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket:avaliar:${ticket.id}:${nota}`)
        .setLabel(String(nota))
        .setEmoji(configuracao.avaliacao.emojiPreenchido || '⭐')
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

export async function processarAvaliacaoTicket(interaction) {
  if (!interaction.isButton()) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    ![
      'avaliar',
      'comentario',
      'concluir_avaliacao',
      'recuperar_avaliacao'
    ].includes(partes[1])
  ) {
    return false;
  }

  const acao = partes[1];
  const ticketId = partes[2];

  if (!ticketId) {
    await interaction.reply({
      content: 'Essa avaliação não é válida.',
      ephemeral: true
    });

    return true;
  }

  try {
    const { ticket, guild } = await obterTicketDaAvaliacao(
      ticketId,
      interaction.user.id,
      interaction.client
    );

    if (acao === 'recuperar_avaliacao') {
      const existente = await banco.query(
        `SELECT id, mensagem_publicada_id
         FROM devil_ticket_avaliacoes
         WHERE ticket_id = $1
         LIMIT 1`,
        [ticket.id]
      );

      if (!existente.rows[0]) {
        await interaction.update({
          content: 'Nenhuma avaliação registrada foi encontrada para recuperar.',
          components: []
        });

        return true;
      }

      if (existente.rows[0].mensagem_publicada_id) {
        await interaction.update({
          content: 'Sua avaliação já foi publicada no canal de avaliações. Obrigada!',
          components: []
        });

        return true;
      }

      await interaction.deferUpdate();

      try {
        await recuperarPublicacaoAvaliacao({ ticket, guild });

        await interaction.editReply({
          content: 'Sua avaliação foi publicada com sucesso no canal de avaliações. Obrigada!',
          components: []
        });

      } catch (erro) {
        console.error('[TICKETS] Falha ao recuperar publicação:', erro);

        await interaction.editReply({
          content: 'Ainda não foi possível publicar sua avaliação. Sua nota continua salva. Você pode tentar novamente mais tarde.',
          components: [criarBotaoRecuperacao(ticket.id)]
        }).catch(() => {});
      }

      return true;
    }

    const nota = Number(partes[3]);

    if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
      await interaction.reply({
        content: 'Essa nota não é válida.',
        ephemeral: true
      });

      return true;
    }

    const configuracao = await obterConfiguracaoTickets(guild.id);

    const existente = await banco.query(
      `SELECT id
       FROM devil_ticket_avaliacoes
       WHERE ticket_id = $1
       LIMIT 1`,
      [ticket.id]
    );

    if (existente.rows.length) {
      await responderAvaliacaoExistente({
        interaction,
        ticket,
        guild
      });

      return true;
    }

    if (acao === 'avaliar') {
      const botoes = new ActionRowBuilder();

      if (configuracao.avaliacao.comentarioAtivo) {
        botoes.addComponents(
          new ButtonBuilder()
            .setCustomId(`ticket:comentario:${ticket.id}:${nota}`)
            .setLabel('Deixar comentário')
            .setStyle(ButtonStyle.Primary)
        );
      }

      const comentarioObrigatorio =
        configuracao.avaliacao.comentarioAtivo &&
        configuracao.avaliacao.comentarioObrigatorio === true;

      if (!comentarioObrigatorio) {
        botoes.addComponents(
          new ButtonBuilder()
            .setCustomId(`ticket:concluir_avaliacao:${ticket.id}:${nota}`)
            .setLabel('Concluir sem comentário')
            .setStyle(ButtonStyle.Secondary)
        );
      }

      await interaction.update({
        content: [
          `**Sua nota: ${nota}/5**`,
          '',
          criarEstrelas(nota, configuracao),
          '',
          comentarioObrigatorio
            ? 'Escreva um comentário para concluir sua avaliação.'
            : configuracao.avaliacao.comentarioAtivo
              ? configuracao.avaliacao.textoComentario
              : 'Você pode concluir sua avaliação.'
        ].join('\n'),
        components: [botoes]
      });

      return true;
    }

    if (acao === 'comentario') {
      if (!configuracao.avaliacao.comentarioAtivo) {
        await interaction.reply({
          content: 'Os comentários estão desativados.',
          ephemeral: true
        });

        return true;
      }

      const modal = new ModalBuilder()
        .setCustomId(`ticket:comentario:${ticket.id}:${nota}`)
        .setTitle('Comentário da avaliação');

      const campo = new TextInputBuilder()
        .setCustomId('comentario')
        .setLabel('Seu comentário')
        .setPlaceholder('Conte como foi sua experiência...')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(
          configuracao.avaliacao.comentarioObrigatorio === true
        )
        .setMaxLength(1000);

      modal.addComponents(
        new ActionRowBuilder().addComponents(campo)
      );

      await interaction.showModal(modal);
      return true;
    }

    if (acao === 'concluir_avaliacao') {
      if (
        configuracao.avaliacao.comentarioAtivo &&
        configuracao.avaliacao.comentarioObrigatorio === true
      ) {
        await interaction.reply({
          content: 'É necessário deixar um comentário para concluir sua avaliação.',
          ephemeral: true
        });

        return true;
      }

      await concluirAvaliacao({
        interaction,
        ticket,
        guild,
        nota
      });

      return true;
    }

    return true;

  } catch (erro) {
    console.error('[TICKETS] Erro ao processar avaliação:', erro);

    const resposta = {
      content: erro.message || 'Não foi possível registrar sua avaliação.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => {});
    } else {
      await interaction.reply(resposta).catch(() => {});
    }

    return true;
  }
}

export async function processarComentarioAvaliacao(interaction) {
  if (!interaction.isModalSubmit()) return false;

  const partes = interaction.customId.split(':');

  if (
    partes[0] !== 'ticket' ||
    partes[1] !== 'comentario'
  ) {
    return false;
  }

  const ticketId = partes[2];
  const nota = Number(partes[3]);

  if (
    !ticketId ||
    !Number.isInteger(nota) ||
    nota < 1 ||
    nota > 5
  ) {
    await interaction.reply({
      content: 'Essa avaliação não é válida.',
      ephemeral: true
    });

    return true;
  }

  try {
    const { ticket, guild } = await obterTicketDaAvaliacao(
      ticketId,
      interaction.user.id,
      interaction.client
    );

    const configuracao = await obterConfiguracaoTickets(guild.id);

    if (!configuracao.avaliacao.comentarioAtivo) {
      await interaction.reply({
        content: 'Os comentários estão desativados.',
        ephemeral: true
      });

      return true;
    }

    const comentario = interaction.fields
      .getTextInputValue('comentario')
      .trim();

    if (
      configuracao.avaliacao.comentarioObrigatorio === true &&
      !comentario
    ) {
      await interaction.reply({
        content: 'Escreva um comentário antes de concluir.',
        ephemeral: true
      });

      return true;
    }

    await concluirAvaliacao({
      interaction,
      ticket,
      guild,
      nota,
      comentario: comentario || null
    });

    return true;

  } catch (erro) {
    console.error('[TICKETS] Erro ao registrar comentário:', erro);

    await interaction.reply({
      content: erro.message || 'Não foi possível registrar sua avaliação.',
      ephemeral: true
    }).catch(() => {});

    return true;
  }
}

export async function publicarAvaliacao({
  guild,
  ticket,
  nota,
  comentario = null
}) {
  const configuracao = await obterConfiguracaoTickets(guild.id);
  const canalId = configuracao.canais.avaliacoesId;

  if (!canalId) {
    throw new Error('O canal de avaliações ainda não foi configurado.');
  }

  const canal = await guild.channels.fetch(canalId).catch(() => null);

  if (!canal || !canal.isTextBased() || !canal.isSendable()) {
    throw new Error('O canal de avaliações não é válido.');
  }

  const identificador = criarIdentificadorPublicacao(ticket.id);

  // Procura uma publicação anterior antes de enviar outra.
  // Isso evita duplicidade caso o Discord tenha recebido a mensagem,
  // mas o banco não tenha conseguido salvar o ID dela.
  const mensagensRecentes = await canal.messages.fetch({
    limit: 100
  });

  const mensagemExistente = mensagensRecentes.find(mensagem =>
    mensagem.author.id === guild.client.user.id &&
    mensagem.content.includes(identificador)
  );

  if (mensagemExistente) {
    return mensagemExistente;
  }

  const responsavel = ticket.responsavel_id
    ? `<@${ticket.responsavel_id}>`
    : 'Sem responsável';

  const linhas = [
    `**${configuracao.avaliacao.mensagemPublicacao || 'Nova avaliação recebida'}**`,
    '',
    `**Pessoa atendida:** <@${ticket.solicitante_id}>`,
    `**Responsável:** ${responsavel}`,
    `**Assunto:** ${ticket.assunto_nome}`,
    `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
    '',
    `**Nota:** ${criarEstrelas(nota, configuracao)}`,
    `**Avaliação:** ${nota}/5`
  ];

  if (comentario) {
    linhas.push('', '**Comentário:**', comentario);
  }

  linhas.push('', `||${identificador}||`);

  return canal.send({
    content: linhas.join('\n'),
    allowedMentions: {
      users: [
        ticket.solicitante_id,
        ...(ticket.responsavel_id ? [ticket.responsavel_id] : [])
      ]
    }
  });
}

export { criarEstrelas };
