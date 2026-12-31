
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from 'discord.js';

import {
  obterCargosSuporteIds
} from './configuracao.js';

function converterCor(cor) {
  if (typeof cor !== 'string') return 0x8B1E3F;

  const hexadecimal = cor.replace('#', '');

  if (!/^[0-9A-Fa-f]{6}$/.test(hexadecimal)) {
    return 0x8B1E3F;
  }

  return parseInt(hexadecimal, 16);
}

export async function enviarMensagemInicialTicket({
  thread,
  ticket,
  solicitante,
  configuracao
}) {
  const assunto = configuracao.assuntos.find(
    item => item.id === ticket.assunto_id
  );

  if (!assunto) {
    throw new Error('O assunto deste ticket não foi encontrado.');
  }

  const cargosSuporteIds = obterCargosSuporteIds(
    configuracao
  );

  const descricao = [
    assunto.mensagem,
    '',
    `**Ticket:** #${String(ticket.numero).padStart(3, '0')}`,
    `**Solicitante:** ${solicitante}`,
    `**Assunto:** ${assunto.nome}`,
    '',
    'A equipe de atendimento poderá acompanhar esta conversa por aqui.',
    'Envie todas as informações necessárias para que possamos ajudar.'
  ].join('\n');

  const embed = new EmbedBuilder()
    .setColor(converterCor(assunto.cor || configuracao.painel.cor))
    .setTitle(assunto.titulo || assunto.nome)
    .setDescription(descricao)
    .setFooter({
      text: 'DIABAS • Central de Atendimento'
    })
    .setTimestamp();

  const linha1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:assumir:${ticket.id}`)
      .setLabel('Assumir')
      .setEmoji('🙋')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId(`ticket:transferir:${ticket.id}`)
      .setLabel('Transferir')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`ticket:adicionar:${ticket.id}`)
      .setLabel('Adicionar membro')
      .setEmoji('👤')
      .setStyle(ButtonStyle.Secondary)
  );

  const linha2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`ticket:call:${ticket.id}`)
      .setLabel('Criar call')
      .setEmoji('🔊')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`ticket:salvar:${ticket.id}`)
      .setLabel('Salvar')
      .setEmoji('📄')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`ticket:fechar:${ticket.id}`)
      .setLabel('Fechar')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger)
  );

  const mencoesSuporte = cargosSuporteIds.map(
    cargoId => `<@&${cargoId}>`
  );

  const conteudo = [
    `<@${solicitante.id}>`,
    ...mencoesSuporte
  ].join(' ');

  const mensagem = await thread.send({
    content: conteudo,
    embeds: [embed],
    components: [linha1, linha2],
    allowedMentions: {
      users: [solicitante.id],
      roles: cargosSuporteIds
    }
  });

  return mensagem;
}
