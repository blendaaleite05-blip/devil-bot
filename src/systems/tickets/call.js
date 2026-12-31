
import {
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

import {
  obterCargosSuporteIds
} from './configuracao.js';

export async function criarCallTicket({
  guild,
  ticket,
  configuracao
}) {
  const categoriaId = configuracao.canais.categoriaId;

  if (!categoriaId) {
    throw new Error(
      'A categoria SUPORTE ainda não foi configurada.'
    );
  }

  const categoria = await guild.channels.fetch(categoriaId)
    .catch(() => null);

  if (
    !categoria ||
    categoria.type !== ChannelType.GuildCategory
  ) {
    throw new Error(
      'A categoria configurada não é válida.'
    );
  }

  if (ticket.canal_voz_id) {
    const existente = await guild.channels.fetch(
      ticket.canal_voz_id
    ).catch(() => null);

    if (existente) {
      return {
        canal: existente,
        criado: false
      };
    }
  }

  const bot = guild.members.me;

  if (!bot) {
    throw new Error(
      'Não foi possível identificar o membro do bot no servidor.'
    );
  }

  if (
    !bot.permissions.has(
      PermissionFlagsBits.ManageChannels
    )
  ) {
    throw new Error(
      'O bot precisa da permissão Gerenciar Canais.'
    );
  }

  const cargosSuporteIds = obterCargosSuporteIds(
    configuracao
  );

  const permissoes = [
    {
      id: guild.roles.everyone.id,
      deny: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect
      ]
    },

    // Permissões do próprio bot.

    {
      id: bot.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.ManageChannels
      ]
    },

    // Permissões de quem abriu o ticket.

    {
      id: ticket.solicitante_id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak
      ]
    }
  ];

  // Permissões para todos os cargos de suporte.

  for (const cargoId of cargosSuporteIds) {
    const cargo = await guild.roles.fetch(cargoId)
      .catch(() => null);

    if (!cargo) continue;

    permissoes.push({
      id: cargo.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak
      ]
    });
  }

  const canal = await guild.channels.create({
    name: `call-${String(ticket.numero).padStart(3, '0')}`,
    type: ChannelType.GuildVoice,
    parent: categoria.id,
    permissionOverwrites: permissoes,
    reason: `Call temporária do ticket ${ticket.numero}`
  });

  return {
    canal,
    criado: true
  };
}
