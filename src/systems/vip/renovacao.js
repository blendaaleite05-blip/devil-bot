
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';
import { config } from '../../config/ambiente.js';

import {
  concederVIP,
  registrarHistorico,
  atualizarRecursosVIP
} from './consultas.js';

import {
  marcarSolicitacaoVIPAtendida
} from './solicitacoes.js';

import {
  concederCargoPrincipal,
  removerVIPCompleto
} from './servicos.js';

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

async function concederVIPPeloPainel(interaction, partes) {
  const tipo = partes[2];
  const usuarioId = partes[3];
  const ownerId = partes[4];

  if (
    interaction.user.id !== config.ownerId ||
    ownerId !== config.ownerId
  ) {
    await interaction.reply({
      content: 'Você não tem autorização para conceder VIP.',
      ephemeral: true
    });

    return true;
  }

  if (!['30_dias', 'permanente'].includes(tipo)) {
    await interaction.reply({
      content: 'Tipo de VIP inválido.',
      ephemeral: true
    });

    return true;
  }

  if (!interaction.guild || !usuarioId) {
    await interaction.reply({
      content: 'Não foi possível identificar o servidor ou membro.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferUpdate();

  try {
    const membro = await interaction.guild.members.fetch(usuarioId);

    const vipCriado = await concederVIP({
      guildId: interaction.guild.id,
      usuarioId: membro.id,
      tipo,
      administradorId: interaction.user.id
    });

    try {
      const cargo = await concederCargoPrincipal(
        interaction.guild,
        membro
      );

      await atualizarRecursosVIP({
        guildId: interaction.guild.id,
        usuarioId: membro.id,
        cargoVipId: cargo.id
      });

      await registrarHistorico({
        guildId: interaction.guild.id,
        usuarioId: membro.id,
        administradorId: interaction.user.id,
        acao: 'cargo_principal_vip_concedido',
        detalhes: {
          vipId: vipCriado.id,
          cargoId: cargo.id
        }
      });

      await marcarSolicitacaoVIPAtendida({
        guildId: interaction.guild.id,
        usuarioId: membro.id
      });

    } catch (erroCargo) {
      await removerVIPCompleto(
        interaction.guild,
        membro.id,
        interaction.user.id,
        'Falha ao atribuir o cargo principal VIP.'
      ).catch(() => null);

      throw erroCargo;
    }

    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`vip:conceder:${tipo}:${membro.id}:${config.ownerId}`)
        .setLabel('VIP concedido')
        .setStyle(ButtonStyle.Success)
        .setDisabled(true),

      new ButtonBuilder()
        .setCustomId('vip:concedido:finalizado')
        .setLabel(tipo === 'permanente' ? 'Permanente' : '30 dias')
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true)
    );

    await interaction.editReply({
      content:
        `🩸 VIP concedido com sucesso para ${membro}.\n` +
        `**Duração:** ${tipo === 'permanente' ? 'Permanente' : '30 dias'}\n` +
        'O cargo principal VIP foi atribuído.',
      components: [botoes]
    });

    return true;

  } catch (erro) {
    console.error('[VIP] Erro ao conceder VIP:', erro);

    await interaction.editReply({
      content: `Não foi possível conceder o VIP: ${erro.message}`,
      components: []
    }).catch(() => null);

    return true;
  }
}

async function renovarVIP(interaction, vip) {
  const resultado = await banco.query(
    `UPDATE devil_vips
     SET
       expira_em = GREATEST(expira_em, NOW()) + INTERVAL '30 days',
       aviso_expiracao_em = NULL,
       renovado_em = NOW(),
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
    await interaction.reply({
      content: 'Não foi possível renovar. Esse VIP não está mais ativo.',
      ephemeral: true
    });

    return;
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
      .setCustomId(`vip:renovado:${vip.id}`)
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

  if (acao === 'conceder') {
    return concederVIPPeloPainel(interaction, partes);
  }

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
