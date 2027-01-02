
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

async function configurarAcessoDaCall(guild, membro, vip, canal, privada = true) {
  await canal.permissionOverwrites.edit(
    guild.roles.everyone.id,
    privada
      ? {
          ViewChannel: false,
          Connect: false
        }
      : {
          ViewChannel: true,
          Connect: true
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
        await canal.permissionOverwrites.edit(
          cargo.id,
          permissoesDeAcessoVIP()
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

export async function adicionarAmigoVIP(guild, donoVIP, amigo) {
  const { vip, cargo } = await obterCargoAmigos(guild, donoVIP);

  if (amigo.id === donoVIP.id) {
    throw new Error('Você já possui seu próprio cargo de amigos.');
  }

  if (amigo.user.bot) {
    throw new Error('Não é possível adicionar bots.');
  }

  if (amigo.roles.cache.has(cargo.id)) {
    throw new Error('Esse membro já possui acesso aos seus amigos VIP.');
  }

  await amigo.roles.add(
    cargo,
    `Adicionado pelo VIP ${donoVIP.user.tag}`
  );

  await registrarAlteracao(
    guild,
    donoVIP,
    'amigo_adicionado',
    {
      amigoId: amigo.id,
      cargoId: cargo.id,
      canalId: vip.canal_voz_id || null
    }
  );

  return cargo;
}

export async function removerAmigoVIP(guild, donoVIP, amigo) {
  const { cargo } = await obterCargoAmigos(guild, donoVIP);

  if (!amigo.roles.cache.has(cargo.id)) {
    throw new Error('Esse membro não possui seu cargo de amigos.');
  }

  await amigo.roles.remove(
    cargo,
    `Removido pelo VIP ${donoVIP.user.tag}`
  );

  await registrarAlteracao(
    guild,
    donoVIP,
    'amigo_removido',
    {
      amigoId: amigo.id,
      cargoId: cargo.id
    }
  );

  return cargo;
}

export async function alterarNomeCargoVIP(guild, membro, novoNome) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const nome = String(novoNome || '').trim();

  if (!nome || nome.length > 100) {
    throw new Error('O nome deve ter entre 1 e 100 caracteres.');
  }

  await cargo.setName(nome);

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_renomeado',
    { nome }
  );

  return cargo;
}

export async function alterarCorCargoVIP(guild, membro, cor) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const hexadecimal = String(cor || '').trim();

  if (!/^#[0-9A-Fa-f]{6}$/.test(hexadecimal)) {
    throw new Error('Informe uma cor hexadecimal válida. Exemplo: #8B1E3F');
  }

  await cargo.setColor(hexadecimal);

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_cor_alterada',
    { cor: hexadecimal }
  );

  return cargo;
}

export async function alterarEmojiCargoVIP(guild, membro, emoji) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const valor = String(emoji || '').trim();

  if (!valor) {
    throw new Error('Informe um emoji válido.');
  }

  if (!cargo.setUnicodeEmoji || valor.length > 16) {
    throw new Error(
      'Este emoji não é compatível com o ícone do cargo. Use um emoji Unicode.'
    );
  }

  await cargo.setUnicodeEmoji(valor);

  await registrarAlteracao(
    guild,
    membro,
    'cargo_amigos_emoji_alterado',
    { emoji: valor }
  );

  return cargo;
}

export async function alterarNomeCallVIP(guild, membro, novoNome) {
  const { canal } = await obterCallVIP(guild, membro);

  const nome = String(novoNome || '').trim();

  if (!nome || nome.length > 100) {
    throw new Error('O nome deve ter entre 1 e 100 caracteres.');
  }

  await canal.setName(nome);

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_renomeada',
    { nome }
  );

  return canal;
}

export async function alterarLimiteCallVIP(guild, membro, limite) {
  const { canal } = await obterCallVIP(guild, membro);

  const quantidade = Number(limite);

  if (
    !Number.isInteger(quantidade) ||
    quantidade < 0 ||
    quantidade > 99
  ) {
    throw new Error('O limite deve ser um número entre 0 e 99. Use 0 para ilimitado.');
  }

  await canal.setUserLimit(quantidade);

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_limite_alterado',
    { limite: quantidade }
  );

  return canal;
}

export async function alterarPrivacidadeCallVIP(guild, membro, privada) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  await configurarAcessoDaCall(
    guild,
    membro,
    vip,
    canal,
    Boolean(privada)
  );

  await registrarAlteracao(
    guild,
    membro,
    privada ? 'call_vip_privada' : 'call_vip_publica'
  );

  return canal;
}

export async function alterarVisibilidadeCallVIP(guild, membro, ocultar) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  if (ocultar) {
    // Mantém o dono e os amigos autorizados com acesso,
    // mas impede que @everyone veja a call.
    await canal.permissionOverwrites.edit(
      guild.roles.everyone.id,
      {
        ViewChannel: false,
        Connect: false
      }
    );
  } else {
    // A call volta a aparecer para o servidor.
    await canal.permissionOverwrites.edit(
      guild.roles.everyone.id,
      {
        ViewChannel: true,
        Connect: true
      }
    );

    // Reaplica as permissões individuais do dono e dos amigos.
    await configurarAcessoDaCall(
      guild,
      membro,
      vip,
      canal,
      true
    );
  }

  await registrarAlteracao(
    guild,
    membro,
    ocultar ? 'call_vip_ocultada' : 'call_vip_exibida'
  );

  return canal;
}

export async function removerVIPCompleto(guild, vip) {
  if (!guild || !vip) {
    throw new Error('Dados do VIP não encontrados.');
  }

  const membro = await guild.members
    .fetch(vip.usuario_id)
    .catch(() => null);

  if (membro && vip.cargo_vip_id) {
    await membro.roles.remove(vip.cargo_vip_id).catch(() => null);
  }

  if (membro && vip.cargo_amigos_id) {
    await membro.roles.remove(vip.cargo_amigos_id).catch(() => null);
  }

  if (vip.canal_voz_id) {
    const canal = await guild.channels
      .fetch(vip.canal_voz_id)
      .catch(() => null);

    if (canal) {
      await canal.delete(
        'VIP cancelado ou expirado'
      ).catch(() => null);
    }
  }

  if (vip.cargo_amigos_id) {
    const cargo = await guild.roles
      .fetch(vip.cargo_amigos_id)
      .catch(() => null);

    if (cargo) {
      await cargo.delete(
        'VIP cancelado ou expirado'
      ).catch(() => null);
    }
  }

  await banco.query(
    `UPDATE devil_vips
     SET cargo_amigos_id = NULL,
         canal_voz_id = NULL,
         atualizado_em = NOW()
     WHERE id = $1`,
    [vip.id]
  );

  await registrarHistorico({
    guildId: guild.id,
    usuarioId: vip.usuario_id,
    acao: 'recursos_vip_removidos',
    detalhes: {
      cargoAmigosId: vip.cargo_amigos_id || null,
      canalVozId: vip.canal_voz_id || null
    }
  });

  return true;
}
