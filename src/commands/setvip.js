import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from 'discord.js';

import { config } from '../config/ambiente.js';

export const nome = 'setvip';

export async function executar(message) {
  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem permissão para conceder VIP.'
    );
  }

  const usuario = message.mentions.users.first();

  if (!usuario) {
    return message.reply(
      'Utilize: `d!setvip @membro`'
    );
  }

  if (usuario.bot) {
    return message.reply(
      'Não é possível conceder VIP a um bot.'
    );
  }

  const embed = new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('DIABAS — Concessão de VIP')
    .setDescription(
      `Escolha a duração do VIP de ${usuario}.\n\n` +
      '**Permanente:** sem data de expiração.\n' +
      '**30 dias:** expiração automática após o período.'
    )
    .setFooter({
      text: 'DIABAS • Administração VIP'
    });

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(
        `vip:conceder:permanente:${usuario.id}:${message.author.id}`
      )
      .setLabel('Permanente')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId(
        `vip:conceder:30_dias:${usuario.id}:${message.author.id}`
      )
      .setLabel('30 dias')
      .setStyle(ButtonStyle.Danger)
  );

  await message.reply({
    embeds: [embed],
    components: [botoes]
  });
}