
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from 'discord.js';

import { banco } from '../../database/conexao.js';

async function registrarTentativaDeAviso(vip) {
  await banco.query(
    `UPDATE devil_vips
     SET aviso_expiracao_em = NOW()
     WHERE id = $1
       AND status = 'ativo'
       AND aviso_expiracao_em IS NULL`,
    [vip.id]
  );
}

async function enviarAvisoExpiracao(client, vip) {
  try {
    const usuario = await client.users.fetch(vip.usuario_id);

    const embed = new EmbedBuilder()
      .setColor('#8B1E3F')
      .setTitle('🩸 Seu VIP está chegando ao fim')
      .setDescription(
        'Seu período VIP está perto de terminar.\n\n' +
        'Você ainda tem **2 dias** para decidir o que deseja fazer.\n\n' +
        'Escolha abaixo se deseja renovar ou cancelar seu VIP.'
      )
      .setFooter({
        text: 'DIABAS • Sua presença faz parte do nosso inferno'
      });

    const botoes = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`vip:renovar:${vip.id}`)
        .setLabel('Renovar')
        .setStyle(ButtonStyle.Success),

      new ButtonBuilder()
        .setCustomId(`vip:cancelar:${vip.id}`)
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Danger)
    );

    await usuario.send({
      embeds: [embed],
      components: [botoes]
    });

    await registrarTentativaDeAviso(vip);

    return true;

  } catch (erro) {
    console.error(
      `[VIP] Não foi possível enviar o aviso para ${vip.usuario_id}:`,
      erro
    );

    try {
      await registrarTentativaDeAviso(vip);
    } catch (erroBanco) {
      console.error(
        `[VIP] Não foi possível registrar a tentativa do VIP ${vip.id}:`,
        erroBanco
      );
    }

    return false;
  }
}

async function expirarVIP(guild, vip) {
  const membro = await guild.members.fetch(
    vip.usuario_id
  ).catch(() => null);

  if (membro && vip.cargo_vip_id) {
    const cargoVip = await guild.roles.fetch(
      vip.cargo_vip_id
    ).catch(() => null);

    if (cargoVip && membro.roles.cache.has(cargoVip.id)) {
      await membro.roles.remove(
        cargoVip,
        'VIP expirado automaticamente'
      ).catch(erro => {
        console.error('Erro ao remover cargo VIP:', erro);
      });
    }
  }

  if (vip.canal_voz_id) {
    const canal = await guild.channels.fetch(
      vip.canal_voz_id
    ).catch(() => null);

    if (canal) {
      await canal.delete(
        'VIP expirado automaticamente'
      ).catch(erro => {
        console.error('Erro ao excluir call VIP:', erro);
      });
    }
  }

  if (vip.cargo_amigos_id) {
    const cargo = await guild.roles.fetch(
      vip.cargo_amigos_id
    ).catch(() => null);

    if (cargo) {
      await cargo.delete(
        'VIP expirado automaticamente'
      ).catch(erro => {
        console.error('Erro ao excluir cargo de amigos:', erro);
      });
    }
  }

  await banco.query(
    `UPDATE devil_vips
     SET
       status = 'expirado',
       atualizado_em = NOW()
     WHERE id = $1
       AND status = 'ativo'`,
    [vip.id]
  );

  await banco.query(
    `INSERT INTO devil_vip_historico (
      guild_id,
      usuario_id,
      acao,
      detalhes
    )
    VALUES ($1, $2, $3, $4)`,
    [
      guild.id,
      vip.usuario_id,
      'vip_expirado',
      JSON.stringify({
        motivo: 'Prazo de 30 dias encerrado.'
      })
    ]
  );
}

export async function verificarVIPs(client) {
  const avisos = await banco.query(
    `SELECT *
     FROM devil_vips
     WHERE status = 'ativo'
       AND tipo = '30_dias'
       AND expira_em > NOW()
       AND expira_em <= NOW() + INTERVAL '2 days'
       AND aviso_expiracao_em IS NULL`
  );

  for (const vip of avisos.rows) {
    await enviarAvisoExpiracao(client, vip);
  }

  const expirados = await banco.query(
    `SELECT *
     FROM devil_vips
     WHERE status = 'ativo'
       AND tipo = '30_dias'
       AND expira_em <= NOW()`
  );

  let totalExpirados = 0;

  for (const vip of expirados.rows) {
    try {
      const guild = await client.guilds.fetch(vip.guild_id);

      await expirarVIP(guild, vip);
      totalExpirados++;

    } catch (erro) {
      console.error(
        `[VIP] Erro ao expirar o VIP ${vip.id}:`,
        erro
      );
    }
  }

  return {
    avisos: avisos.rows.length,
    expirados: totalExpirados
  };
}
