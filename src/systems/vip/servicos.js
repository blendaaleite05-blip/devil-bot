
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
    ? await guild.roles.fetch(configuracoes.cargoVipId).catch(() => null)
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

async function obterRecursosDoVIP(guild, membro) {
  const vip = await obterVIPAtivo(guild.id, membro.id);

  if (!vip) {
    throw new Error('Você não possui um VIP ativo.');
  }

  return vip;
}

async function obterCargoAmigos(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

  if (!vip.cargo_amigos_id) {
    throw new Error('Você ainda não criou seu cargo personalizado.');
  }

  const cargo = await guild.roles.fetch(vip.cargo_amigos_id).catch(() => null);

  if (!cargo) {
    throw new Error('Seu cargo personalizado não foi encontrado.');
  }

  return { vip, cargo };
}

async function obterCallVIP(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

  if (!vip.canal_voz_id) {
    throw new Error('Você ainda não criou sua call VIP.');
  }

  const canal = await guild.channels.fetch(vip.canal_voz_id).catch(() => null);

  if (!canal || canal.type !== ChannelType.GuildVoice) {
    throw new Error('Sua call VIP não foi encontrada.');
  }

  return { vip, canal };
}

async function registrarAlteracao(guild, membro, acao, detalhes = {}) {
  await registrarHistorico({
    guildId: guild.id,
    usuarioId: membro.id,
    acao,
    detalhes
  });
}

function permissoesDeAcessoVIP() {
  return [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.Connect,
    PermissionFlagsBits.Speak,
    PermissionFlagsBits.Stream
  ];
}

export async function concederCargoPrincipal(guild, membro) {
  const cargo = await obterCargoPrincipalVIP(guild);

  if (!membro.roles.cache.has(cargo.id)) {
    await membro.roles.add(cargo, 'Concessão de acesso VIP');
  }

  return cargo;
}

export async function criarCargoAmigos(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

  if (vip.cargo_amigos_id) {
    const cargoExistente = await guild.roles
      .fetch(vip.cargo_amigos_id)
      .catch(() => null);

    if (cargoExistente) {
      throw new Error('Você já possui um cargo de amigos.');
    }
  }

  const cargo = await guild.roles.create({
    name: `Amigos de ${membro.displayName}`,
    color: '#8B1E3F',
    reason: `Cargo personalizado do VIP ${membro.user.tag}`
  });

  try {
    await membro.roles.add(
      cargo,
      'Atribuição automática do próprio cargo de amigos VIP'
    );

    // Se a call já existir, o cargo também recebe acesso a ela.
    if (vip.canal_voz_id) {
      const canal = await guild.channels
        .fetch(vip.canal_voz_id)
        .catch(() => null);

      if (canal && canal.type === ChannelType.GuildVoice) {
        await canal.permissionOverwrites.edit(cargo.id, {
          ViewChannel: true,
          Connect: true,
          Speak: true,
          Stream: true
        });
      }
    }

    await atualizarRecursosVIP({
      guildId: guild.id,
      usuarioId: membro.id,
      cargoAmigosId: cargo.id
    });
  } catch (erro) {
    await membro.roles.remove(cargo).catch(() => null);
    await cargo.delete(
      'Falha ao configurar o cargo personalizado VIP'
    ).catch(() => null);

    throw erro;
  }

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_criado',
    { cargoId: cargo.id }
  );

  return cargo;
}
