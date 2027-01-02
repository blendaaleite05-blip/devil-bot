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

    const possuiCargo = Boolean(cargoAmigos);
    const possuiCall = Boolean(call);

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('DIABAS — CENTRAL VIP')
      .setDescription(
        `Seu espaço, suas regras.\\n` +
        `Gerencie seus benefícios e personalize sua experiência.\\n\\n` +
        `**MEMBRO VIP**\\n${membro}`
      )
      .addFields(
        {
          name: 'SEU PLANO',
          value: vip.tipo === 'permanente'
            ? 'Permanente'
            : 'VIP de 30 dias',
          inline: true
        },
        {
          name: 'TEMPO RESTANTE',
          value: obterDiasRestantesVIP(vip),
          inline: true
        },
        {
          name: 'EXPIRAÇÃO',
          value: obterDataExpiracaoVIP(vip),
          inline: true
        },
        {
          name: 'SEUS RECURSOS',
          value:
            `**Cargo:** ${cargoAmigos || 'Ainda não criado'}\\n` +
            `**Call:** ${call || 'Ainda não criada'}`
        }
      )
      .setFooter({
        text: 'DIABAS • SEU VIP, SUAS REGRAS'
      });

    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('vip:gerenciar:cargo')
        .setLabel('Criar cargo')
        .setEmoji('🛡️')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(possuiCargo),

      new ButtonBuilder()
        .setCustomId('vip:gerenciar:call')
        .setLabel('Criar call')
        .setEmoji('🎙️')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(possuiCall),

      new ButtonBuilder()
        .setCustomId('vip:gerenciar:emoji')
        .setLabel('Alterar emoji')
        .setEmoji('✨')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!possuiCargo),

      new ButtonBuilder()
        .setCustomId('vip:gerenciar:cor')
        .setLabel('Alterar cor')
        .setEmoji('🎨')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!possuiCargo)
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