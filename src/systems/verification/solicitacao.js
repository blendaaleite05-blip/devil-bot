
import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

import { banco } from '../../database/conexao.js';

export async function enviarSolicitacao({
  guild,
  solicitante,
  indicador,
  equipeRoleIds = []
}) {
  const resultado = await banco.query(
    `SELECT id
     FROM verificacoes
     WHERE solicitante_id = $1
       AND indicador_id = $2
       AND guild_id = $3
       AND metodo = 'indicacao'
       AND status = 'pendente'
     ORDER BY criado_em DESC
     LIMIT 1`,
    [solicitante.id, indicador.id, guild.id]
  );

  const solicitacaoId = resultado.rows[0]?.id;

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
    console.warn('Falha no envio por DM:', erro.message);
  }

  const botMembro = guild.members.me;

  if (!botMembro) {
    throw new Error('Não foi possível localizar o bot no servidor.');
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
      id: botMembro.id,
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

  try {
    await canal.send({
      embeds: [embed],
      components: [botoes]
    });

    await banco.query(
      `UPDATE verificacoes
       SET canal_id = $1,
           atualizado_em = NOW()
       WHERE id = $2
         AND status = 'pendente'`,
      [canal.id, solicitacaoId]
    );

    return {
      sucesso: true,
      destino: 'canal_privado',
      canalId: canal.id,
      solicitacaoId
    };
  } catch (erro) {
    await canal.delete().catch(() => {});
    throw erro;
  }
}
