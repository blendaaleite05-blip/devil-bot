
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

  } catch (erro) {
    console.error(
      `[VIP] Não foi possível enviar o aviso para ${vip.usuario_id}:`,
      erro
    );
  }

  // Registra a tentativa mesmo se a DM estiver fechada,
  // evitando que o bot tente enviar a mesma mensagem a cada minuto.
  await registrarTentativaDeAviso(vip);
}

function recursoJaNaoExiste(erro) {
  return [10003, 10007, 10011].includes(Number(erro?.code));
}

async function buscarMembro(guild, usuarioId) {
  try {
    return await guild.members.fetch(usuarioId);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return null;
    throw erro;
  }
}

async function buscarCargo(guild, cargoId) {
  if (!cargoId) return null;

  try {
    return await guild.roles.fetch(cargoId);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return null;
    throw erro;
  }
}

async function buscarCanal(guild, canalId) {
  if (!canalId) return null;

  try {
    return await guild.channels.fetch(canalId);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return null;
    throw erro;
  }
}

async function removerCargoDoMembro(membro, cargo, motivo) {
  if (!membro || !cargo) return;

  if (!membro.roles.cache.has(cargo.id)) return;

  try {
    await membro.roles.remove(cargo, motivo);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return;
    throw erro;
  }
}

async function excluirCanal(canal, motivo) {
  if (!canal) return;

  try {
    await canal.delete(motivo);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return;
    throw erro;
  }
}

async function excluirCargo(cargo, motivo) {
  if (!cargo) return;

  try {
    await cargo.delete(motivo);
  } catch (erro) {
    if (recursoJaNaoExiste(erro)) return;
    throw erro;
  }
}

async function registrarExpiracao(vip, guild) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `UPDATE devil_vips
       SET
         status = 'expirado',
         atualizado_em = NOW()
       WHERE id = $1
         AND guild_id = $2
         AND status = 'ativo'
         AND tipo = '30_dias'
         AND expira_em <= NOW()
       RETURNING id`,
      [vip.id, guild.id]
    );

    if (resultado.rowCount > 0) {
      await conexao.query(
        `INSERT INTO devil_vip_historico (
          guild_id,
          usuario_id,
          administrador_id,
          acao,
          detalhes
        )
        VALUES ($1, $2, NULL, $3, $4)`,
        [
          guild.id,
          vip.usuario_id,
          'vip_expirado',
          JSON.stringify({
            vipId: vip.id,
            motivo: 'Prazo de 30 dias encerrado.'
          })
        ]
      );
    }

    await conexao.query('COMMIT');

    return resultado.rowCount > 0;

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;

  } finally {
    conexao.release();
  }
}

async function expirarVIP(guild, vip) {
  const motivo = 'VIP expirado automaticamente';

  const membro = await buscarMembro(
    guild,
    vip.usuario_id
  );

  // O cargo principal é compartilhado.
  // Apenas removemos esse cargo do membro.
  const cargoVip = await buscarCargo(
    guild,
    vip.cargo_vip_id
  );

  await removerCargoDoMembro(
    membro,
    cargoVip,
    motivo
  );

  // A call é exclusiva do VIP e pode ser excluída.
  const canal = await buscarCanal(
    guild,
    vip.canal_voz_id
  );

  await excluirCanal(canal, motivo);

  // O cargo personalizado também é exclusivo do VIP.
  const cargoAmigos = await buscarCargo(
    guild,
    vip.cargo_amigos_id
  );

  await removerCargoDoMembro(
    membro,
    cargoAmigos,
    motivo
  );

  await excluirCargo(cargoAmigos, motivo);

  // Só altera o status depois que todas as remoções
  // necessárias forem concluídas sem falhas.
  return registrarExpiracao(vip, guild);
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

  let totalAvisos = 0;

  for (const vip of avisos.rows) {
    try {
      await enviarAvisoExpiracao(client, vip);
      totalAvisos++;
    } catch (erro) {
      console.error(
        `[VIP] Erro ao registrar aviso do VIP ${vip.id}:`,
        erro
      );
    }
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
      const guild = await client.guilds.fetch(
        vip.guild_id
      );

      const expirou = await expirarVIP(guild, vip);

      if (expirou) {
        totalExpirados++;
      }

    } catch (erro) {
      console.error(
        `[VIP] Erro ao expirar o VIP ${vip.id}. Ele continuará ativo no banco para nova tentativa:`,
        erro
      );
    }
  }

  return {
    avisos: totalAvisos,
    expirados: totalExpirados
  };
}
