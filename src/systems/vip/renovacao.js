import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

import { banco } from '../../database/conexao.js';
import { config } from '../../config/ambiente.js';

import {
  concederVIP,
  registrarHistorico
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

  let vipCriado = null;

  try {
    const membro = await interaction.guild.members.fetch(usuarioId);

    vipCriado = await concederVIP({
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