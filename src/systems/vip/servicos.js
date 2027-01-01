import {
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

import {
  obterVIPAtivo,
  atualizarRecursosVIP,
  obterConfiguracaoVIP,
  salvarConfiguracaoVIP,
  registrarHistorico
} from './consultas.js';

import { banco } from '../../database/conexao.js';

async function obterCargoPrincipalVIP(guild) {
  const configuracoes = await obterConfiguracaoVIP(guild.id);

  let cargo = configuracoes.cargoVipId
    ? guild.roles.cache.get(configuracoes.cargoVipId)
    : null;

  if (!cargo) {
    cargo = await guild.roles.create({
      name: 'VIP',
      color: '#8B1E3F',
      reason: 'Cargo principal do sistema VIP DIABAS'
    });

    await salvarConfiguracaoVIP(guild.id, {
      cargoVipId: cargo.id
    });
  }

  return cargo;
}

export async function concederCargoPrincipal(guild, membro) {
  const cargo = await obterCargoPrincipalVIP(guild);

  if (!membro.roles.cache.has(cargo.id)) {
    await membro.roles.add(cargo, 'Concessão de acesso VIP');
  }

  return cargo;
}

export async function criarCargoAmigos(guild, membro) {
  const vip = await obterVIPAtivo(guild.id, membro.id);

  if (!vip) throw new Error('Você não possui um VIP ativo.');

  if (vip.cargo_amigos_id && guild.roles.cache.has(vip.cargo_amigos_id)) {
    throw new Error('Você já possui um cargo de amigos.');
  }

  const cargo = await guild.roles.create({
    name: `Amigos de ${membro.displayName}`,
    color: '#8B1E3F',
    reason: `Cargo personalizado do VIP ${membro.user.tag}`
  });

  await atualizarRecursosVIP({
    guildId: guild.id,
    usuarioId: membro.id,
    cargoAmigosId: cargo.id
  });

  await registrarHistorico({
    guildId: guild.id,
    usuarioId: membro.id,
    acao: 'cargo_amigos_criado',
    detalhes: { cargoId: cargo.id }
  });

  return cargo;
}

export async function criarCallVIP(guild, membro) {
  const vip = await obterVIPAtivo(guild.id, membro.id);

  if (!vip) throw new Error('Você não possui um VIP ativo.');

  if (vip.canal_voz_id && guild.channels.cache.has(vip.canal_voz_id)) {
    throw new Error('Você já possui uma call VIP.');
  }

  const configuracoes = await obterConfiguracaoVIP(guild.id);

  const permissoes = [
    {
      id: guild.roles.everyone.id,
      deny: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect
      ]
    },
    {
      id: membro.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.Stream
      ]
    }
  ];

  if (vip.cargo_amigos_id && guild.roles.cache.has(vip.cargo_amigos_id)) {
    permissoes.push({
      id: vip.cargo_amigos_id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.Stream
      ]
    });
  }

  const nome = `call-${membro.displayName}`
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90);

  const canal = await guild.channels.create({
    name: nome,
    type: ChannelType.GuildVoice,
    parent: configuracoes.categoriaVipId || null,
    permissionOverwrites: permissoes,
    reason: `Call particular do VIP ${membro.user.tag}`
  });

  await atualizarRecursosVIP({
    guildId: guild.id,
    usuarioId: membro.id,
    canalVozId: canal.id
  });

  await registrarHistorico({
    guildId: guild.id,
    usuarioId: membro.id,
    acao: 'call_vip_criada',
    detalhes: { canalId: canal.id }
  });

  return canal;
}

export async function adicionarAmigoVIP(guild, vipMembro, amigo) {
  const vip = await obterVIPAtivo(guild.id, vipMembro.id);

  if (!vip || !vip.cargo_amigos_id) {
    throw new Error('Crie seu cargo personalizado antes de adicionar amigos.');
  }

  const cargo = guild.roles.cache.get(vip.cargo_amigos_id);

  if (!cargo) throw new Error('Seu cargo personalizado não foi encontrado.');

  if (amigo.id === vipMembro.id) {
    throw new Error('Você não pode adicionar a si mesmo.');
  }

  if (amigo.roles.cache.has(cargo.id)) {
    throw new Error('Essa pessoa já possui seu cargo de amigos.');
  }

  await amigo.roles.add(cargo, `Adicionado por ${vipMembro.user.tag} ao VIP`);

  await registrarHistorico({
    guildId: guild.id,
    usuarioId: vipMembro.id,
    acao: 'amigo_adicionado',
    detalhes: { amigoId: amigo.id }
  });

  return cargo;
}

export async function removerAmigoVIP(guild, vipMembro, amigo) {
  const vip = await obterVIPAtivo(guild.id, vipMembro.id);

  if (!vip || !vip.cargo_amigos_id) {
    throw new Error('Você ainda não possui um cargo personalizado.');
  }

  const cargo = guild.roles.cache.get(vip.cargo_amigos_id);

  if (!cargo) throw new Error('Seu cargo personalizado não foi encontrado.');

  if (!amigo.roles.cache.has(cargo.id)) {
    throw new Error('Essa pessoa não possui seu cargo de amigos.');
  }

  await amigo.roles.remove(cargo, `Removido por ${vipMembro.user.tag} do VIP`);

  await registrarHistorico({
    guildId: guild.id,
    usuarioId: vipMembro.id,
    acao: 'amigo_removido',
    detalhes: { amigoId: amigo.id }
  });

  return true;
}

export async function removerVIPCompleto(
  guild,
  usuarioId,
  administradorId = null,
  motivo = 'VIP removido'
) {
  const vip = await obterVIPAtivo(guild.id, usuarioId);

  if (!vip) throw new Error('Esse membro não possui VIP ativo.');

  const membro = await guild.members.fetch(usuarioId).catch(() => null);
  const configuracoes = await obterConfiguracaoVIP(guild.id);

  if (membro && configuracoes.cargoVipId) {
    const cargoPrincipal = guild.roles.cache.get(configuracoes.cargoVipId);

    if (cargoPrincipal && membro.roles.cache.has(cargoPrincipal.id)) {
      await membro.roles.remove(cargoPrincipal, motivo);
    }
  }

  if (vip.canal_voz_id) {
    const canal = guild.channels.cache.get(vip.canal_voz_id);
    if (canal) await canal.delete(motivo);
  }

  if (vip.cargo_amigos_id) {
    const cargo = guild.roles.cache.get(vip.cargo_amigos_id);
    if (cargo) await cargo.delete(motivo);
  }

  await banco.query(
    `UPDATE devil_vips
     SET status = 'cancelado', atualizado_em = NOW()
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'ativo'`,
    [guild.id, usuarioId]
  );

  await registrarHistorico({
    guildId: guild.id,
    usuarioId,
    administradorId,
    acao: 'vip_removido',
    detalhes: { motivo }
  });

  return true;
}