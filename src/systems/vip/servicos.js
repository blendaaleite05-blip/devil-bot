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

  const cargo = await guild.roles
    .fetch(vip.cargo_amigos_id)
    .catch(() => null);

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

  const canal = await guild.channels
    .fetch(vip.canal_voz_id)
    .catch(() => null);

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
  return {
    ViewChannel: true,
    Connect: true,
    Speak: true,
    Stream: true
  };
}

async function configurarAcessoDaCall(
  guild,
  membro,
  vip,
  canal,
  privada = true,
  oculta = false
) {
  await canal.permissionOverwrites.edit(
    guild.roles.everyone.id,
    {
      ViewChannel: !oculta,
      Connect: !privada
    }
  );

  await canal.permissionOverwrites.edit(membro.id, {
    ViewChannel: true,
    Connect: true,
    Speak: true,
    Stream: true,
    ManageChannels: true
  });

  if (vip.cargo_amigos_id) {
    const cargoAmigos = await guild.roles
      .fetch(vip.cargo_amigos_id)
      .catch(() => null);

    if (cargoAmigos) {
      await canal.permissionOverwrites.edit(
        cargoAmigos.id,
        permissoesDeAcessoVIP()
      );
    }
  }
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

    if (vip.canal_voz_id) {
      const canal = await guild.channels
        .fetch(vip.canal_voz_id)
        .catch(() => null);

      if (canal && canal.type === ChannelType.GuildVoice) {
        const everyone = canal.permissionOverwrites.cache.get(
          guild.roles.everyone.id
        );

        const privada = Boolean(
          everyone?.deny.has(PermissionFlagsBits.Connect)
        );

        const oculta = Boolean(
          everyone?.deny.has(PermissionFlagsBits.ViewChannel)
        );

        await configurarAcessoDaCall(
          guild,
          membro,
          { ...vip, cargo_amigos_id: cargo.id },
          canal,
          privada,
          oculta
        );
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
export async function criarCallVIP(guild, membro) {
  const vip = await obterRecursosDoVIP(guild, membro);

  if (vip.canal_voz_id) {
    const canalExistente = await guild.channels
      .fetch(vip.canal_voz_id)
      .catch(() => null);

    if (canalExistente) {
      throw new Error('Você já possui uma call VIP.');
    }
  }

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
        PermissionFlagsBits.Stream,
        PermissionFlagsBits.ManageChannels
      ]
    }
  ];

  if (vip.cargo_amigos_id) {
    const cargoAmigos = await guild.roles
      .fetch(vip.cargo_amigos_id)
      .catch(() => null);

    if (cargoAmigos) {
      permissoes.push({
        id: cargoAmigos.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
          PermissionFlagsBits.Stream
        ]
      });
    }
  }

  const nomeCall = `call-${membro.displayName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90) || 'call-vip';

  const canal = await guild.channels.create({
    name: nomeCall,
    type: ChannelType.GuildVoice,
    permissionOverwrites: permissoes,
    reason: `Call exclusiva do VIP ${membro.user.tag}`
  });

  try {
    await atualizarRecursosVIP({
      guildId: guild.id,
      usuarioId: membro.id,
      canalVozId: canal.id
    });
  } catch (erro) {
    await canal.delete(
      'Falha ao registrar a call VIP'
    ).catch(() => null);

    throw erro;
  }

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_criada',
    { canalId: canal.id }
  );

  return canal;
}

export async function adicionarAmigoVIP(guild, membro, amigo) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const membroAmigo = await guild.members.fetch(amigo.id);

  if (membroAmigo.user.bot) {
    throw new Error('Não é possível adicionar bots ao cargo.');
  }

  if (membroAmigo.roles.cache.has(cargo.id)) {
    throw new Error('Esse membro já possui o cargo de amigos.');
  }

  await membroAmigo.roles.add(
    cargo,
    `Adicionado ao cargo de amigos do VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'amigo_adicionado',
    {
      amigoId: membroAmigo.id,
      cargoId: cargo.id
    }
  );

  return membroAmigo;
}

export async function removerAmigoVIP(guild, membro, amigo) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const membroAmigo = await guild.members
    .fetch(amigo.id)
    .catch(() => null);

  if (!membroAmigo) {
    throw new Error('Esse membro não foi encontrado no servidor.');
  }

  if (!membroAmigo.roles.cache.has(cargo.id)) {
    throw new Error('Esse membro não possui seu cargo de amigos.');
  }

  await membroAmigo.roles.remove(
    cargo,
    `Removido do cargo de amigos do VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'amigo_removido',
    {
      amigoId: membroAmigo.id,
      cargoId: cargo.id
    }
  );

  return membroAmigo;
}

export async function alterarNomeCargoVIP(guild, membro, nome) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const novoNome = String(nome || '').trim();

  if (!novoNome || novoNome.length > 100) {
    throw new Error('O nome deve ter entre 1 e 100 caracteres.');
  }

  await cargo.setName(
    novoNome,
    `Nome alterado pelo VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_renomeado',
    { nome: novoNome }
  );

  return cargo;
}

export async function alterarCorCargoVIP(guild, membro, cor) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const hexadecimal = String(cor || '').trim();

  if (!/^#?([0-9a-fA-F]{6})$/.test(hexadecimal)) {
    throw new Error('Informe uma cor hexadecimal válida. Exemplo: #8B1E3F');
  }

  const corFinal = hexadecimal.startsWith('#')
    ? hexadecimal
    : `#${hexadecimal}`;

  await cargo.setColor(
    corFinal,
    `Cor alterada pelo VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_cor_alterada',
    { cor: corFinal }
  );

  return cargo;
}