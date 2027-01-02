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

  const cargo = guild.roles.cache.get(vip.cargo_amigos_id);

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

  const canal = guild.channels.cache.get(vip.canal_voz_id);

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

export async function concederCargoPrincipal(guild, membro) {
  const cargo = await obterCargoPrincipalVIP(guild);

  if (!membro.roles.cache.has(cargo.id)) {
    await membro.roles.add(cargo, 'Concessão de acesso VIP');
  }

  return cargo;
}

export async function criarCargoAmigos(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

  if (vip.cargo_amigos_id && guild.roles.cache.has(vip.cargo_amigos_id)) {
    throw new Error('Você já possui um cargo de amigos.');
  }

  const cargo = await guild.roles.create({
    name: `Amigos de ${membro.displayName}`,
    color: '#8B1E3F',
    reason: `Cargo personalizado do VIP ${membro.user.tag}`
  });

  try {
    // O próprio VIP também recebe seu cargo personalizado.
    await membro.roles.add(
      cargo,
      'Atribuição automática do próprio cargo de amigos VIP'
    );

    await atualizarRecursosVIP({
      guildId: guild.id,
      usuarioId: membro.id,
      cargoAmigosId: cargo.id
    });
  } catch (erro) {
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

export async function criarCallVIP(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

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

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_criada',
    { canalId: canal.id }
  );

  return canal;
}

export async function adicionarAmigoVIP(guild, vipMembro, amigo) {
  const { cargo } = await obterCargoAmigos(guild, vipMembro);

  if (amigo.id === vipMembro.id) {
    throw new Error('Você não pode adicionar a si mesmo.');
  }

  if (amigo.roles.cache.has(cargo.id)) {
    throw new Error('Essa pessoa já possui seu cargo de amigos.');
  }

  await amigo.roles.add(cargo, `Adicionado por ${vipMembro.user.tag} ao VIP`);

  await registrarAlteracao(
    guild,
    vipMembro,
    'amigo_adicionado',
    { amigoId: amigo.id }
  );

  return cargo;
}

export async function removerAmigoVIP(guild, vipMembro, amigo) {
  const { cargo } = await obterCargoAmigos(guild, vipMembro);

  if (!amigo.roles.cache.has(cargo.id)) {
    throw new Error('Essa pessoa não possui seu cargo de amigos.');
  }

  await amigo.roles.remove(cargo, `Removido por ${vipMembro.user.tag} do VIP`);

  await registrarAlteracao(
    guild,
    vipMembro,
    'amigo_removido',
    { amigoId: amigo.id }
  );

  return cargo;
}

export async function alterarNomeCargoVIP(guild, membro, nome) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const nomeLimpo = String(nome).trim();

  if (!nomeLimpo || nomeLimpo.length > 100) {
    throw new Error('O nome deve ter entre 1 e 100 caracteres.');
  }

  await cargo.setName(nomeLimpo);

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_nome_alterado',
    { nome: nomeLimpo }
  );

  return cargo;
}

export async function alterarCorCargoVIP(guild, membro, cor) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const corLimpa = String(cor).trim();

  if (!/^#[0-9A-Fa-f]{6}$/.test(corLimpa)) {
    throw new Error('Informe uma cor hexadecimal válida. Exemplo: #8B1E3F');
  }

  await cargo.setColor(corLimpa);

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_cor_alterada',
    { cor: corLimpa }
  );

  return cargo;
}

export async function alterarEmojiCargoVIP(guild, membro, emoji) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const emojiLimpo = String(emoji).trim();

  if (!emojiLimpo) {
    throw new Error('Informe um emoji válido.');
  }

  if (emojiLimpo.length > 100) {
    throw new Error('O emoji informado é inválido.');
  }

  await cargo.setUnicodeEmoji(emojiLimpo).catch(() => {
    throw new Error(
      'Não foi possível aplicar esse emoji. Verifique se o servidor permite ícones nos cargos.'
    );
  });

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_emoji_alterado',
    { emoji: emojiLimpo }
  );

  return cargo;
}

export async function alterarNomeCallVIP(guild, membro, nome) {
  const { canal } = await obterCallVIP(guild, membro);

  const nomeLimpo = String(nome).trim();

  if (!nomeLimpo || nomeLimpo.length > 100) {
    throw new Error('O nome deve ter entre 1 e 100 caracteres.');
  }

  await canal.setName(nomeLimpo);

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_nome_alterado',
    { nome: nomeLimpo }
  );

  return canal;
}

export async function alterarLimiteCallVIP(guild, membro, limite) {
  const { canal } = await obterCallVIP(guild, membro);

  const numero = Number(limite);

  if (!Number.isInteger(numero) || numero < 0 || numero > 99) {
    throw new Error('O limite deve ser de 0 a 99. Use 0 para ilimitado.');
  }

  await canal.setUserLimit(numero);

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_limite_alterado',
    { limite: numero }
  );

  return canal;
}

export async function alterarPrivacidadeCallVIP(guild, membro, privada) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  const permissoes = [
    {
      id: guild.roles.everyone.id,
      allow: privada
        ? []
        : [PermissionFlagsBits.Connect],
      deny: privada
        ? [PermissionFlagsBits.Connect]
        : []
    }
  ];

  if (vip.cargo_amigos_id) {
    permissoes.push({
      id: vip.cargo_amigos_id,
      allow: [
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.ViewChannel
      ],
      deny: []
    });
  }

  await canal.permissionOverwrites.set(
    [
      ...canal.permissionOverwrites.cache
        .filter(overwrite =>
          overwrite.id !== guild.roles.everyone.id &&
          overwrite.id !== vip.cargo_amigos_id
        )
        .map(overwrite => ({
          id: overwrite.id,
          allow: overwrite.allow.bitfield,
          deny: overwrite.deny.bitfield
        })),
      ...permissoes
    ],
    privada
      ? 'Call VIP privada'
      : 'Call VIP liberada para todos'
  );

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_privacidade_alterada',
    { privada }
  );

  return canal;
}

export async function alterarVisibilidadeCallVIP(guild, membro, visivel) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  await canal.permissionOverwrites.edit(
    guild.roles.everyone,
    {
      ViewChannel: Boolean(visivel),
      Connect: visivel
        ? canal.permissionOverwrites.cache.get(guild.roles.everyone.id)
            ?.allow.has(PermissionFlagsBits.Connect) || false
        : false
    }
  );

  if (vip.cargo_amigos_id) {
    await canal.permissionOverwrites.edit(
      vip.cargo_amigos_id,
      {
        ViewChannel: true
      }
    );
  }

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_visibilidade_alterada',
    { visivel }
  );

  return canal;
}

export async function removerVIPCompleto(
  guild,
  usuarioId,
  administradorId = null,
  motivo = 'VIP removido'
) {
  const vip = await obterVIPAtivo(guild.id, usuarioId);

  if (!vip) {
    throw new Error('Esse membro não possui VIP ativo.');
  }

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