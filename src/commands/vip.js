import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from 'discord.js';

import { obterVIPAtivo } from '../systems/vip/consultas.js';
import {
  obterDiasRestantesVIP,
  obterDataExpiracaoVIP
} from '../systems/vip/tempo.js';

export const nome = 'vip';

export async function executar(message) {
  if (!message.guild) return;

  try {
    const vip = await obterVIPAtivo(
      message.guild.id,
      message.author.id
    );

    if (!vip) {
      return message.reply(
        'Você não possui um VIP ativo neste servidor.'
      );
    }

    const membro = await message.guild.members.fetch(
      message.author.id
    );

    const cargoAmigos = vip.cargo_amigos_id
      ? message.guild.roles.cache.get(vip.cargo_amigos_id)
      : null;

    const call = vip.canal_voz_id
      ? message.guild.channels.cache.get(vip.canal_voz_id)
      : null;

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('DIABAS — Painel VIP')
      .setDescription(
        `Bem-vindo ao seu painel, ${membro}.\n\n` +
        'Gerencie seus recursos VIP por aqui.'
      )
      .addFields(
        {
          name: 'Seu VIP',
          value: vip.tipo === 'permanente'
            ? 'Permanente'
            : '30 dias',
          inline: true
        },
        {
          name: 'Tempo restante',
          value: obterDiasRestantesVIP(vip),
          inline: true
        },
        {
          name: 'Expiração',
          value: obterDataExpiracaoVIP(vip),
          inline: true
        },
        {
          name: 'Cargo personalizado',
          value: cargoAmigos
            ? `${cargoAmigos}`
            : 'Ainda não criado',
          inline: true
        },
        {
          name: 'Sua call',
          value: call
            ? `${call}`
            : 'Ainda não criada',
          inline: true
        }
      )
      .setFooter({
        text: 'DIABAS • Administração pessoal VIP'
      });

    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('vip:gerenciar:cargo')
        .setLabel('Criar cargo')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(Boolean(cargoAmigos)),

      new ButtonBuilder()
        .setCustomId('vip:gerenciar:call')
        .setLabel('Criar call')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(Boolean(call))
    );

    await message.reply({
      embeds: [embed],
      components: [botoes]
    });
  } catch (erro) {
    console.error('[VIP] Erro ao abrir painel:', erro);

    await message.reply(
      'Não foi possível abrir seu painel VIP.'
    );
  }
}