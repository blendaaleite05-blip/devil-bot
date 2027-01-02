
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

async function baixarImagem(url) {
  let endereco;

  try {
    endereco = new URL(url);
  } catch {
    throw new Error('O endereço da imagem não é válido.');
  }

  const dominiosPermitidos = [
    'cdn.discordapp.com',
    'media.discordapp.net'
  ];

  if (
    endereco.protocol !== 'https:' ||
    !dominiosPermitidos.includes(endereco.hostname.toLowerCase()) ||
    endereco.username ||
    endereco.password ||
    endereco.port
  ) {
    throw new Error(
      'Por segurança, use uma imagem hospedada no CDN oficial do Discord.'
    );
  }

  const resposta = await fetch(endereco, {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  });

  if (!resposta.ok) {
    throw new Error('Não foi possível acessar a imagem informada.');
  }

  const tipo = resposta.headers
    .get('content-type')
    ?.split(';')[0]
    .trim()
    .toLowerCase();

  const tiposPermitidos = [
    'image/png',
    'image/jpeg',
    'image/webp'
  ];

  if (!tiposPermitidos.includes(tipo)) {
    throw new Error('Use uma imagem PNG, JPG ou WEBP.');
  }

  const limite = 256 * 1024;
  const tamanhoInformado = Number(
    resposta.headers.get('content-length') || 0
  );

  if (tamanhoInformado > limite) {
    throw new Error('A imagem precisa ter no máximo 256 KB.');
  }

  if (!resposta.body) {
    throw new Error('Não foi possível baixar a imagem.');
  }

  const leitor = resposta.body.getReader();
  const partes = [];
  let tamanhoTotal = 0;

  try {
    while (true) {
      const { done, value } = await leitor.read();

      if (done) break;

      tamanhoTotal += value.length;

      if (tamanhoTotal > limite) {
        await leitor.cancel();

        throw new Error('A imagem precisa ter no máximo 256 KB.');
      }

      partes.push(Buffer.from(value));
    }
  } finally {
    leitor.releaseLock();
  }

  if (!tamanhoTotal) {
    throw new Error('A imagem está vazia.');
  }

  return Buffer.concat(partes);
}

function extrairEmojiPersonalizado(texto) {
  const encontrado = texto.match(
    /^<a?:[a-zA-Z0-9_]{2,32}:(\d{17,20})>$/
  );

  return encontrado?.[1] || null;
}

function pareceEmojiUnicode(texto) {
  return /\p{Extended_Pictographic}/u.test(texto);
}

export async function alterarEmojiCargoVIP(guild, membro, emoji) {
  const { cargo } = await obterCargoAmigos(guild, membro);

  const entrada = String(emoji || '').trim();

  if (!entrada) {
    throw new Error('Informe um emoji ou endereço de imagem.');
  }

  const emojiId = extrairEmojiPersonalizado(entrada);

  if (emojiId) {
    const emojiServidor = await guild.emojis
      .fetch(emojiId)
      .catch(() => null);

    if (!emojiServidor) {
      throw new Error('Esse emoji personalizado não foi encontrado neste servidor.');
    }

    const imagem = await baixarImagem(
      emojiServidor.imageURL({
        extension: 'png',
        size: 256
      })
    );

    await cargo.setIcon(
      imagem,
      `Emoji personalizado alterado pelo VIP ${membro.user.tag}`
    );

    await registrarAlteracao(
      guild,
      membro,
      'cargo_amigos_emoji_alterado',
      {
        tipo: 'emoji_personalizado',
        emojiId: emojiServidor.id,
        emojiNome: emojiServidor.name
      }
    );

    return cargo;
  }

  if (/^https:\/\//i.test(entrada)) {
    const imagem = await baixarImagem(entrada);

    await cargo.setIcon(
      imagem,
      `Imagem do cargo alterada pelo VIP ${membro.user.tag}`
    );

    await registrarAlteracao(
      guild,
      membro,
      'cargo_amigos_emoji_alterado',
      {
        tipo: 'imagem_url',
        url: entrada
      }
    );

    return cargo;
  }

  if (pareceEmojiUnicode(entrada)) {
    if (typeof cargo.setUnicodeEmoji !== 'function') {
      throw new Error(
        'Esta versão do Discord não permite definir emoji Unicode nesse cargo.'
      );
    }

    await cargo.setUnicodeEmoji(
      entrada,
      `Emoji alterado pelo VIP ${membro.user.tag}`
    );

    await registrarAlteracao(
      guild,
      membro,
      'cargo_amigos_emoji_alterado',
      {
        tipo: 'unicode',
        emoji: entrada
      }
    );

    return cargo;
  }

  throw new Error(
    'Não reconheci o conteúdo. Envie um emoji Unicode, um emoji personalizado do servidor ou uma URL do CDN do Discord.'
  );
}

export async function alterarNomeCallVIP(guild, membro, nome) {
  const { canal } = await obterCallVIP(guild, membro);

  const nomeFinal = String(nome || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!nomeFinal) {
    throw new Error('Informe um nome válido para sua call.');
  }

  if (nomeFinal.length > 100) {
    throw new Error('O nome da call deve ter até 100 caracteres.');
  }

  await canal.setName(
    nomeFinal,
    `Nome alterado pelo VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_renomeada',
    { nome: nomeFinal }
  );

  return canal;
}

export async function alterarLimiteCallVIP(guild, membro, limite) {
  const { canal } = await obterCallVIP(guild, membro);

  const numero = Number(limite);

  if (
    !Number.isInteger(numero) ||
    numero < 0 ||
    numero > 99
  ) {
    throw new Error('O limite deve ser um número entre 0 e 99.');
  }

  await canal.setUserLimit(
    numero,
    `Limite alterado pelo VIP ${membro.user.tag}`
  );

  await registrarAlteracao(
    guild,
    membro,
    'call_vip_limite_alterado',
    { limite: numero }
  );

  return canal;
}

export async function alterarPrivacidadeCallVIP(
  guild,
  membro,
  privada
) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  const everyone = canal.permissionOverwrites.cache.get(
    guild.roles.everyone.id
  );

  const oculta = Boolean(
    everyone?.deny.has(PermissionFlagsBits.ViewChannel)
  );

  await configurarAcessoDaCall(
    guild,
    membro,
    vip,
    canal,
    Boolean(privada),
    oculta
  );

  await registrarAlteracao(
    guild,
    membro,
    privada ? 'call_vip_privada' : 'call_vip_publica'
  );

  return canal;
}

export async function alterarVisibilidadeCallVIP(
  guild,
  membro,
  mostrar
) {
  const { vip, canal } = await obterCallVIP(guild, membro);

  const everyone = canal.permissionOverwrites.cache.get(
    guild.roles.everyone.id
  );

  const privada = Boolean(
    everyone?.deny.has(PermissionFlagsBits.Connect)
  );

  await configurarAcessoDaCall(
    guild,
    membro,
    vip,
    canal,
    privada,
    !Boolean(mostrar)
  );

  await registrarAlteracao(
    guild,
    membro,
    mostrar ? 'call_vip_mostrada' : 'call_vip_ocultada'
  );

  return canal;
}

export async function removerVIPCompleto(
  guild,
  usuarioId,
  administradorId = null,
  motivo = 'Remoção dos recursos VIP'
) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_vips
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'ativo'
     LIMIT 1`,
    [guild.id, usuarioId]
  );

  const vip = resultado.rows[0];

  if (!vip) {
    throw new Error('Não foi encontrado um VIP ativo para esse membro.');
  }

  const membro = await guild.members
    .fetch(usuarioId)
    .catch(() => null);

  if (membro && vip.cargo_vip_id) {
    await membro.roles.remove(
      vip.cargo_vip_id,
      motivo
    ).catch(() => null);
  }

  if (membro && vip.cargo_amigos_id) {
    await membro.roles.remove(
      vip.cargo_amigos_id,
      motivo
    ).catch(() => null);
  }

  if (vip.canal_voz_id) {
    const canal = await guild.channels
      .fetch(vip.canal_voz_id)
      .catch(() => null);

    if (canal) {
      await canal.delete(motivo).catch(() => null);
    }
  }

  if (vip.cargo_amigos_id) {
    const cargo = await guild.roles
      .fetch(vip.cargo_amigos_id)
      .catch(() => null);

    if (cargo) {
      await cargo.delete(motivo).catch(() => null);
    }
  }

  await banco.query(
    `UPDATE devil_vips
     SET
       status = 'removido',
       atualizado_em = NOW()
     WHERE id = $1`,
    [vip.id]
  );

  await registrarHistorico({
    guildId: guild.id,
    usuarioId,
    administradorId,
    acao: 'vip_removido',
    detalhes: {
      vipId: vip.id,
      motivo
    }
  });

  return vip;
}
