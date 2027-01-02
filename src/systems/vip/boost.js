import { config } from '../../config/ambiente.js';

import { obterConfiguracaoVIP } from './consultas.js';

import {
  registrarSolicitacaoVIP,
  cancelarSolicitacaoVIP
} from './solicitacoes.js';

export async function processarSolicitacaoBoost(interaction) {
  if (
    !interaction.isButton() ||
    interaction.customId !== 'boost:solicitar_vip'
  ) {
    return false;
  }

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa solicitação só pode ser feita dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  try {
    const configuracao = await obterConfiguracaoVIP(
      interaction.guild.id
    );

    const boost = configuracao.boost || {};

    if (!boost.solicitacoesAtivas) {
      await interaction.editReply({
        content: 'As solicitações de VIP estão temporariamente desativadas.'
      });

      return true;
    }

    if (!boost.cargoId) {
      await interaction.editReply({
        content: 'O sistema de impulsionadores ainda não foi configurado.'
      });

      return true;
    }

    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    if (!membro.roles.cache.has(boost.cargoId)) {
      await interaction.editReply({
        content: 'Você precisa impulsionar o servidor para solicitar seu VIP.'
      });

      return true;
    }

    if (!boost.canalGeralId) {
      await interaction.editReply({
        content: 'O canal de notificações ainda não foi configurado.'
      });

      return true;
    }

    const canal = await interaction.guild.channels.fetch(
      boost.canalGeralId
    ).catch(() => null);

    if (!canal || !canal.isTextBased()) {
      await interaction.editReply({
        content: 'O canal de notificações configurado não está disponível.'
      });

      return true;
    }

    const resultado = await registrarSolicitacaoVIP({
      guildId: interaction.guild.id,
      usuarioId: interaction.user.id
    });

    if (!resultado.criada) {
      await interaction.editReply({
        content: 'Sua solicitação de VIP já está pendente. Aguarde a administração.'
      });

      return true;
    }

    try {
      await canal.send({
        content:
          `🩸 **Nova solicitação de VIP**\n\n` +
          `**Membro:** <@${interaction.user.id}>\n` +
          `**Solicitação:** aguardando concessão manual.\n\n` +
          `<@${config.ownerId}>, utilize \`d!setvip @membro\` para conceder o benefício.`,
        allowedMentions: {
          users: [interaction.user.id, config.ownerId],
          parse: []
        }
      });

    } catch (erroEnvio) {
      await cancelarSolicitacaoVIP({
        guildId: interaction.guild.id,
        usuarioId: interaction.user.id
      }).catch(() => null);

      throw erroEnvio;
    }

    await interaction.editReply({
      content: 'Sua solicitação de VIP foi enviada com sucesso! Aguarde a aprovação da administração. 🩸'
    });

    return true;

  } catch (erro) {
    console.error('[BOOST] Erro ao solicitar VIP:', erro);

    await interaction.editReply({
      content: 'Não foi possível enviar sua solicitação. Tente novamente mais tarde.'
    }).catch(() => null);

    return true;
  }
}