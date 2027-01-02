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
    const gerenciamentoCompleto = possuiCargo && possuiCall;

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('DIABAS — CENTRAL VIP')
      .setDescription(
        `Seu espaço, suas regras.\n` +
        `Gerencie seus benefícios e personalize sua experiência.\n\n` +
        `**MEMBRO VIP**\n${membro}`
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
            `**Cargo:** ${cargoAmigos || 'Ainda não criado'}\n` +
            `**Call:** ${call || 'Ainda não criada'}`
        }
      );

    const botoes = [];

    const botoesIniciais = new ActionRowBuilder().addComponents(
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
        .setLabel('Adicionar emoji')
        .setEmoji('✨')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!possuiCargo),

      new ButtonBuilder()
        .setCustomId('vip:gerenciar:cor')
        .setLabel('Definir cor')
        .setEmoji('🎨')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!possuiCargo)
    );

    botoes.push(botoesIniciais);

    if (gerenciamentoCompleto) {
      embed.addFields({
        name: 'PERSONALIZAÇÃO DO CARGO',
        value: 'Altere a aparência e o nome do seu cargo de amigos.'
      });

      const botoesCargo = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('vip:gerenciar:renomear:cargo')
          .setLabel('Renomear cargo')
          .setEmoji('✏️')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:emoji')
          .setLabel('Alterar emoji')
          .setEmoji('✨')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:cor')
          .setLabel('Alterar cor')
          .setEmoji('🎨')
          .setStyle(ButtonStyle.Secondary)
      );

      const botoesCall = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('vip:gerenciar:renomear:call')
          .setLabel('Renomear call')
          .setEmoji('✏️')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:limite')
          .setLabel('Limite de pessoas')
          .setEmoji('👥')
          .setStyle(ButtonStyle.Secondary)
      );

      const botoesPrivacidade = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('vip:gerenciar:privar')
          .setLabel('Privar call')
          .setEmoji('🔒')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:desprivar')
          .setLabel('Desprivar call')
          .setEmoji('🔓')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:ocultar')
          .setLabel('Ocultar call')
          .setEmoji('🙈')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('vip:gerenciar:mostrar')
          .setLabel('Mostrar call')
          .setEmoji('👁️')
          .setStyle(ButtonStyle.Secondary)
      );

      botoes.push(
        botoesCargo,
        botoesCall,
        botoesPrivacidade
      );
    } else {
      embed.addFields({
        name: 'CONFIGURAÇÃO INICIAL',
        value:
          'Crie seu cargo personalizado e sua call para liberar todas as opções de gerenciamento.'
      });
    }

    embed.setFooter({
      text: 'DIABAS • SEU VIP, SUAS REGRAS'
    });

    await message.reply({
      embeds: [embed],
      components: botoes
    });

  } catch (erro) {
    console.error('[VIP] Erro ao abrir painel:', erro);

    await message.reply(
      'Não foi possível abrir seu painel VIP.'
    );
  }
}