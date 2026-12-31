import {
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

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

  const suporteId = configuracao.suporte.cargoId;

  const permissoes = [
    {
      id: guild.roles.everyone.id,
      deny: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect
      ]
    },
    {
      id: ticket.solicitante_id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak
      ]
    }
  ];

  if (suporteId) {
    permissoes.push({
      id: suporteId,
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