
import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

import { consultarIndicacao } from './indicacao.js';

export async function enviarSolicitacao({
  guild,
  solicitante,
  indicador,
  equipeRoleIds = []
}) {
  const solicitacaoId = await buscarSolicitacao(
    solicitante.id,
    indicador.id
  );

  if (!solicitacaoId) {
    throw new Error('Solicitação de indicação não encontrada.');
  }

  const embed = new EmbedBuilder()
    .setColor(0x8B1E3F)
    .setTitle('DIABAS — Solicitação de acesso')
    .setDescription(
      `Uma pessoa indicou você para entrar no DIABAS.\n\n` +
      `**Pessoa solicitando acesso:** ${solicitante}\n` +
      `**Pessoa responsável pela indicação:** ${indicador}\n\n` +
      `Você autoriza a entrada dessa pessoa no servidor?`
    )
    .setFooter({
      text: `Solicitação #${solicitacaoId} • Expira em 24 horas`
    })
    .setTimestamp();

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`verificacao:autorizar:${solicitacaoId}`)
      .setLabel('Autorizar')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId(`verificacao:recusar:${solicitacaoId}`)
      .setLabel('Recusar')
      .setStyle(ButtonStyle.Danger)
  );

  try {
    await indicador.send({
      embeds: [embed],
      components: [botoes]
    });

    return {
      sucesso: true,
      destino: 'dm',
      solicitacaoId
    };

  } catch (erro) {
    console.warn(
      'Não foi possível enviar a solicitação por DM:',
      erro.message
    );
  }

  const permissoes = [
    {
      id: guild.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: indicador.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.SendMessages
      ]
    },
    {
      id: solicitante.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: guild.members.me.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels
      ]
    }
  ];

  for (const cargoId of equipeRoleIds) {
    permissoes.push({
      id: cargoId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.SendMessages
      ]
    });
  }

  const canal = await guild.channels.create({
    name: 'aprovar・acesso',
    type: ChannelType.GuildText,
    topic: `Solicitação de aprovação #${solicitacaoId}`,
    permissionOverwrites: permissoes
  });

  await canal.send({
    embeds: [embed],
    components: [botoes]
  });

  return {
    sucesso: true,
    destino: 'canal_privado',
    canalId: canal.id,
    solicitacaoId
  };
}

async function buscarSolicitacao(solicitanteId, indicadorId) {
  const { banco } = await import('../../database/conexao.js');

  const resultado = await banco.query(
    `SELECT id
     FROM verificacoes
     WHERE solicitante_id = $1
       AND indicador_id = $2
       AND metodo = 'indicacao'
       AND status = 'pendente'
     ORDER BY criado_em DESC
     LIMIT 1`,
    [solicitanteId, indicadorId]
  );

  return resultado.rows[0]?.id ?? null;
}
