
import { PermissionFlagsBits } from 'discord.js';

import { banco } from '../../database/conexao.js';
import { obterConfiguracao } from '../configuracoes/index.js';
import { enviarMensagemEntrada } from '../welcome/index.js';

async function responderAviso(interaction, mensagem) {
  const resposta = {
    content: mensagem,
    ephemeral: true
  };

  if (interaction.deferred || interaction.replied) {
    await interaction.followUp(resposta).catch(() => {});
  } else {
    await interaction.reply(resposta).catch(() => {});
  }
}

export async function processarResposta(interaction) {
  const partes = interaction.customId?.split(':');

  if (
    !partes ||
    partes.length !== 3 ||
    partes[0] !== 'verificacao'
  ) {
    return false;
  }

  const acao = partes[1];
  const solicitacaoId = partes[2];

  if (!['autorizar', 'recusar'].includes(acao)) {
    return false;
  }

  let conexao;
  let transacaoIniciada = false;
  let transacaoConfirmada = false;
  let cargoAdicionado = false;
  let membroDiscord = null;
  let guildDiscord = null;
  let cargoId = null;
  let guildId;
  let discordId;
  let bloqueioAdquirido = false;

  try {
    await interaction.deferUpdate();

    conexao = await banco.connect();

    const resultadoInicial = await conexao.query(
      `SELECT *
       FROM verificacoes
       WHERE id = $1`,
      [solicitacaoId]
    );

    if (resultadoInicial.rows.length === 0) {
      await responderAviso(interaction, 'Essa solicitação não existe.');
      return true;
    }

    const inicial = resultadoInicial.rows[0];

    guildId = inicial.guild_id;
    discordId = inicial.solicitante_id;

    if (inicial.metodo !== 'indicacao') {
      await responderAviso(
        interaction,
        'Essa solicitação não pertence ao sistema de indicação.'
      );
      return true;
    }

    if (inicial.indicador_id !== interaction.user.id) {
      await responderAviso(
        interaction,
        'Somente a pessoa responsável pela indicação pode responder.'
      );
      return true;
    }

    if (
      interaction.guildId &&
      interaction.guildId !== guildId
    ) {
      await responderAviso(
        interaction,
        'Essa solicitação pertence a outro servidor.'
      );
      return true;
    }

    if (
      !interaction.guildId &&
      inicial.destino !== 'dm'
    ) {
      await responderAviso(
        interaction,
        'Essa solicitação não pode ser respondida por mensagem privada.'
      );
      return true;
    }

    if (
      interaction.guildId &&
      inicial.destino === 'canal_privado' &&
      interaction.channelId !== inicial.canal_id
    ) {
      await responderAviso(
        interaction,
        'Essa solicitação precisa ser respondida no canal correto.'
      );
      return true;
    }

    if (acao === 'autorizar') {
      await conexao.query(
        `SELECT pg_advisory_lock(
          hashtextextended($1, 0)
        )`,
        [`verificacao:${guildId}:${discordId}`]
      );

      bloqueioAdquirido = true;
    }

    await conexao.query('BEGIN');
    transacaoIniciada = true;

    const resultadoAtual = await conexao.query(
      `SELECT *
       FROM verificacoes
       WHERE id = $1
         AND guild_id = $2
       FOR UPDATE`,
      [solicitacaoId, guildId]
    );

    if (resultadoAtual.rows.length === 0) {
      throw new Error('A solicitação não foi encontrada.');
    }

    const solicitacao = resultadoAtual.rows[0];

    if (solicitacao.status !== 'pendente') {
      await conexao.query('ROLLBACK');
      transacaoIniciada = false;

      await responderAviso(
        interaction,
        'Essa solicitação já foi respondida ou encerrada.'
      );
      return true;
    }

    if (
      solicitacao.expira_em &&
      new Date(solicitacao.expira_em) <= new Date()
    ) {
      await conexao.query(
        `UPDATE verificacoes
         SET status = 'expirada',
             atualizado_em = NOW()
         WHERE id = $1
           AND guild_id = $2`,
        [solicitacaoId, guildId]
      );

      await conexao.query('COMMIT');
      transacaoIniciada = false;
      transacaoConfirmada = true;

      await interaction.editReply({
        content: 'Essa solicitação expirou e não pode mais ser respondida.',
        embeds: [],
        components: []
      });

      if (interaction.channel?.guild) {
        await interaction.channel.delete(
          'Solicitação de acesso expirada'
        ).catch(() => {});
      }

      return true;
    }

    if (acao === 'autorizar') {
      guildDiscord = await interaction.client.guilds.fetch(guildId);

      const configuracaoCargo = await obterConfiguracao(
        guildId,
        'cargo_verificado'
      );

      cargoId = typeof configuracaoCargo === 'string'
        ? configuracaoCargo
        : configuracaoCargo?.cargoId ?? configuracaoCargo?.id;

      if (!cargoId) {
        throw new Error(
          'O cargo de membro verificado ainda não foi configurado.'
        );
      }

      const cargo = await guildDiscord.roles.fetch(cargoId);

      if (!cargo) {
        throw new Error(
          'O cargo de membro verificado não existe mais.'
        );
      }

      const botMembro = await guildDiscord.members.fetchMe();

      if (!botMembro.permissions.has(
        PermissionFlagsBits.ManageRoles
      )) {
        throw new Error(
          'O bot precisa da permissão Gerenciar Cargos.'
        );
      }

      if (
        botMembro.roles.highest.comparePositionTo(cargo) <= 0
      ) {
        throw new Error(
          'O cargo do bot precisa estar acima do cargo de verificado.'
        );
      }

      membroDiscord = await guildDiscord.members.fetch(discordId);

      if (!membroDiscord.roles.cache.has(cargoId)) {
        await membroDiscord.roles.add(
          cargoId,
          'Verificação autorizada por indicação'
        );

        cargoAdicionado = true;
      }

      await conexao.query(
        `INSERT INTO membros (
          discord_id,
          guild_id,
          verificado
        )
        VALUES ($1, $2, TRUE)
        ON CONFLICT (guild_id, discord_id)
        DO UPDATE SET verificado = TRUE`,
        [discordId, guildId]
      );
    }

    const novoStatus = acao === 'autorizar'
      ? 'aprovada'
      : 'recusada';

    await conexao.query(
      `UPDATE verificacoes
       SET status = $1,
           respondido_em = NOW(),
           respondido_por = $2,
           atualizado_em = NOW()
       WHERE id = $3
         AND guild_id = $4`,
      [
        novoStatus,
        interaction.user.id,
        solicitacaoId,
        guildId
      ]
    );

    await conexao.query('COMMIT');
    transacaoIniciada = false;
    transacaoConfirmada = true;

    if (acao === 'autorizar' && guildDiscord && membroDiscord) {
      await enviarMensagemEntrada(
        guildDiscord,
        membroDiscord
      ).catch(erro => {
        console.error(
          'A aprovação foi concluída, mas não foi possível enviar a mensagem de entrada:',
          erro
        );
      });
    }

    await interaction.editReply({
      content: acao === 'autorizar'
        ? 'A solicitação foi autorizada! O acesso foi liberado.'
        : 'A solicitação foi recusada.',
      embeds: [],
      components: []
    });

    if (interaction.channel?.guild) {
      await interaction.channel.delete(
        `Solicitação ${novoStatus}`
      ).catch(erro => {
        console.error(
          'Não foi possível apagar o canal:',
          erro.message
        );
      });
    }

    return true;

  } catch (erro) {
    if (conexao && transacaoIniciada) {
      await conexao.query('ROLLBACK').catch(() => {});
      transacaoIniciada = false;
    }

    if (
      cargoAdicionado &&
      membroDiscord &&
      cargoId &&
      conexao &&
      !transacaoConfirmada
    ) {
      try {
        const estado = await conexao.query(
          `SELECT verificado
           FROM membros
           WHERE guild_id = $1
             AND discord_id = $2`,
          [guildId, discordId]
        );

        if (estado.rows[0]?.verificado !== true) {
          await membroDiscord.roles.remove(
            cargoId,
            'Reversão: falha ao registrar a aprovação no banco'
          );
        }
      } catch (erroRemocao) {
        console.error(
          'Não foi possível verificar o estado ou reverter o cargo:',
          erroRemocao
        );
      }
    }

    console.error(
      'Erro ao processar resposta da verificação:',
      erro
    );

    await responderAviso(
      interaction,
      transacaoConfirmada
        ? 'A decisão foi registrada, mas houve um problema ao atualizar a mensagem.'
        : 'Não foi possível concluir a solicitação. A equipe responsável deverá verificar o ocorrido.'
    );

    return true;

  } finally {
    if (conexao && bloqueioAdquirido) {
      await conexao.query(
        `SELECT pg_advisory_unlock(
          hashtextextended($1, 0)
        )`,
        [`verificacao:${guildId}:${discordId}`]
      ).catch(erro => {
        console.error(
          'Erro ao liberar bloqueio da indicação:',
          erro
        );
      });
    }

    conexao?.release();
  }
}
