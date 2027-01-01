
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';
import { removerVIPCompleto } from './servicos.js';
import { registrarHistorico } from './consultas.js';

async function buscarVIP(vipId) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_vips
     WHERE id = $1
     LIMIT 1`,
    [vipId]
  );

  return resultado.rows[0] || null;
}

async function renovarVIP(interaction, vip) {
  const resultado = await banco.query(
    `UPDATE devil_vips
     SET
       expira_em = expira_em + INTERVAL '30 days',
       aviso_expiracao_em = NULL,
       atualizado_em = NOW()
     WHERE id = $1
       AND guild_id = $2
       AND usuario_id = $3
       AND status = 'ativo'
       AND tipo = '30_dias'
     RETURNING *`,
    [
      vip.id,
      vip.guild_id,
      interaction.user.id
    ]
  );

  if (!resultado.rows[0]) {
    return interaction.reply({
      content: 'Não foi possível renovar. Esse VIP não está mais ativo.',
      ephemeral: true
    });
  }

  await registrarHistorico({
    guildId: vip.guild_id,
    usuarioId: interaction.user.id,
    acao: 'vip_renovado',
    detalhes: {
      vipId: vip.id,
      novaExpiracao: resultado.rows[0].expira_em
    }
  });

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`vip:renovar:${vip.id}`)
      .setLabel('Renovado')
      .setStyle(ButtonStyle.Success)
      .setDisabled(true),

    new ButtonBuilder()
      .setCustomId(`vip:cancelar:${vip.id}`)
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(true)
  );

  await interaction.update({
    content: '🩸 Seu VIP foi renovado por mais 30 dias. Seus cargos e sua call foram mantidos.',
    components: [botoes]
  });
}

async function cancelarVIP(interaction, vip) {
  const guild = await interaction.client.guilds.fetch(
    vip.guild_id
  );

  await removerVIPCompleto(
    guild,
    interaction.user.id,
    null,
    'VIP cancelado pelo próprio membro.'
  );

  await registrarHistorico({
    guildId: vip.guild_id,
    usuarioId: interaction.user.id,
    acao: 'vip_cancelado_pelo_membro',
    detalhes: {
      vipId: vip.id
    }
  });

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`vip:renovar:${vip.id}`)
      .setLabel('Renovar')
      .setStyle(ButtonStyle.Success)
      .setDisabled(true),

    new ButtonBuilder()
      .setCustomId(`vip:cancelar:${vip.id}`)
      .setLabel('Cancelado')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(true)
  );

  await interaction.update({
    content: 'Seu VIP foi cancelado. O cargo VIP, seu cargo personalizado de amigos e sua call foram removidos.',
    components: [botoes]
  });
}

export async function processarBotoesVIP(interaction) {
  if (
    !interaction.isButton() ||
    !interaction.customId?.startsWith('vip:')
  ) {
    return false;
  }

  const partes = interaction.customId.split(':');
  const acao = partes[1];
  const vipId = Number(partes[2]);

  if (
    !['renovar', 'cancelar'].includes(acao) ||
    !Number.isInteger(vipId) ||
    vipId <= 0
  ) {
    return false;
  }

  const vip = await buscarVIP(vipId);

  if (!vip || vip.usuario_id !== interaction.user.id) {
    await interaction.reply({
      content: 'Essa solicitação não pertence a você ou não está mais disponível.',
      ephemeral: true
    });

    return true;
  }

  if (vip.status !== 'ativo' || vip.tipo !== '30_dias') {
    await interaction.reply({
      content: 'Esse VIP não está mais disponível para renovação ou cancelamento.',
      ephemeral: true
    });

    return true;
  }

  if (acao === 'renovar') {
    await renovarVIP(interaction, vip);
    return true;
  }

  await cancelarVIP(interaction, vip);
  return true;
}
