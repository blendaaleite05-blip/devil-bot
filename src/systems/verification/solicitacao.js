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
  if (!guild || !solicitante || !indicador) {
    throw new Error('Não foi possível identificar os envolvidos.');
  }

  if (solicitante.id === indicador.id) {
    throw new Error('Uma pessoa não pode indicar a si mesma.');
  }

  const resultado = await banco.query(
    `SELECT id
     FROM verificacoes
     WHERE solicitante_id = $1
       AND indicador_id = $2
       AND guild_id = $3
       AND metodo = 'indicacao'
       AND status = 'pendente'
       AND expira_em > NOW()
     ORDER BY criado_em DESC
     LIMIT 1`,
    [solicitante.id, indicador.id, guild.id]
  );

  const solicitacaoId = resultado.rows[0]?.id;

  if (!solicitacaoId) {
    throw new Error('Solicitação de indicação não encontrada ou expirada.');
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

  let mensagemDM = null;

  try {
    mensagemDM = await indicador.send({
      embeds: [embed],
      components: [botoes]
    });
  } catch (erro) {
    console.warn(
      'Não foi possível enviar a solicitação por DM:',
      erro.message
    );
  }

  if (mensagemDM) {
    try {
      const atualizacao = await banco.query(
        `UPDATE verificacoes
         SET destino = 'dm',
             canal_id = NULL,
             atualizado_em = NOW()
         WHERE id = $1
           AND status = 'pendente'
           AND expira_em > NOW()
         RETURNING id`,
        [solicitacaoId]
      );

      if (atualizacao.rowCount === 0) {
        await mensagemDM.edit({
          content: 'Esta solicitação não está mais disponível.',
          embeds: [],
          components: []
        }).catch(() => {});

        throw new Error(
          'A solicitação foi encerrada antes do envio.'
        );
      }

      return {
        sucesso: true,
        destino: 'dm',
        solicitacaoId
      };

    } catch (erro) {
      if (
        erro.message ===
        'A solicitação foi encerrada antes do envio.'
      ) {
        throw erro;
      }

      await mensagemDM.edit({
        content:
          'Não foi possível registrar esta solicitação. Entre em contato com a administração.',
        embeds: [],
        components: []
      }).catch(() => {});

      // Tenta encerrar a solicitação para não deixá-la pendente.
      try {
        await banco.query(
          `UPDATE verificacoes
           SET status = 'falha_envio',
               atualizado_em = NOW()
           WHERE id = $1
             AND status = 'pendente'`,
          [solicitacaoId]
        );
      } catch (erroBanco) {
        console.error(
          'Não foi possível encerrar a solicitação após falha no registro da DM:',
          erroBanco
        );
      }

      throw new Error(
        'A mensagem privada foi enviada, mas não foi possível registrar o envio no banco de dados. A solicitação foi encerrada quando possível.'
      );
    }
  }

  let canal = null;

  try {
    const botMembro = guild.members.me ??
      await guild.members.fetchMe();

    if (!botMembro.permissions.has(
      PermissionFlagsBits.ManageChannels
    )) {
      throw new Error('O bot precisa da permissão Gerenciar Canais.');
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
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages
        ]
      }
    ];

    for (const cargoId of equipeRoleIds) {
      if (!guild.roles.cache.has(cargoId)) continue;

      permissoes.push({
        id: cargoId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.SendMessages
        ]
      });
    }

    canal = await guild.channels.create({
      name: 'aprovar・acesso',
      type: ChannelType.GuildText,
      topic: `Solicitação de aprovação #${solicitacaoId}`,
      permissionOverwrites: permissoes
    });

    await canal.send({
      embeds: [embed],
      components: [botoes]
    });

    const atualizacao = await banco.query(
      `UPDATE verificacoes
       SET destino = 'canal_privado',
           canal_id = $1,
           atualizado_em = NOW()
       WHERE id = $2
         AND status = 'pendente'
         AND expira_em > NOW()
       RETURNING id`,
      [canal.id, solicitacaoId]
    );

    if (atualizacao.rowCount === 0) {
      throw new Error(
        'A solicitação foi encerrada antes da criação do canal.'
      );
    }

    return {
      sucesso: true,
      destino: 'canal_privado',
      canalId: canal.id,
      solicitacaoId
    };

  } catch (erro) {
    if (canal) {
      await canal.delete(
        'Falha ao entregar ou registrar a solicitação de indicação'
      ).catch(() => {});
    }

    try {
      await banco.query(
        `UPDATE verificacoes
         SET status = 'falha_envio',
             atualizado_em = NOW()
         WHERE id = $1
           AND status = 'pendente'`,
        [solicitacaoId]
      );
    } catch (erroBanco) {
      console.error(
        'Não foi possível encerrar a solicitação que falhou:',
        erroBanco
      );
    }

    console.error(
      'Falha ao entregar solicitação por canal privado:',
      erro
    );

    throw new Error(
      erro.message ||
      'Não foi possível enviar a solicitação. Tente novamente.'
    );
  }
}