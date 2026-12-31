
import { banco } from '../../database/conexao.js';
import { obterConfiguracao } from '../configuracoes/index.js';

export async function processarResposta(interaction) {
  const partes = interaction.customId.split(':');

  if (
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

  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await conexao.query(
      `SELECT *
       FROM verificacoes
       WHERE id = $1
       FOR UPDATE`,
      [solicitacaoId]
    );

    if (resultado.rows.length === 0) {
      await conexao.query('ROLLBACK');

      await interaction.reply({
        content: 'Essa solicitação não existe.',
        ephemeral: true
      });

      return true;
    }

    const solicitacao = resultado.rows[0];

    if (solicitacao.indicador_id !== interaction.user.id) {
      await conexao.query('ROLLBACK');

      await interaction.reply({
        content: 'Você não pode responder a essa solicitação.',
        ephemeral: true
      });

      return true;
    }

    if (solicitacao.status !== 'pendente') {
      await conexao.query('ROLLBACK');

      await interaction.reply({
        content: 'Essa solicitação já foi respondida.',
        ephemeral: true
      });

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
         WHERE id = $1`,
        [solicitacaoId]
      );

      await conexao.query('COMMIT');

      await interaction.reply({
        content: 'Essa solicitação expirou.',
        ephemeral: true
      });

      return true;
    }

    if (acao === 'autorizar') {
      if (!solicitacao.guild_id) {
        throw new Error('Servidor não registrado na solicitação.');
      }

      const guild = await interaction.client.guilds.fetch(
        solicitacao.guild_id
      );

      const cargoId = await obterConfiguracao(
        solicitacao.guild_id,
        'cargo_verificado'
      );

      if (!cargoId) {
        throw new Error('Cargo de verificado não configurado.');
      }

      const membro = await guild.members.fetch(
        solicitacao.solicitante_id
      );

      await membro.roles.add(
        cargoId,
        'Solicitação de acesso autorizada'
      );

      await conexao.query(
        `INSERT INTO membros (discord_id, verificado)
         VALUES ($1, TRUE)
         ON CONFLICT (discord_id)
         DO UPDATE SET verificado = TRUE`,
        [solicitacao.solicitante_id]
      );
    }

    const novoStatus =
      acao === 'autorizar' ? 'aprovada' : 'recusada';

    await conexao.query(
      `UPDATE verificacoes
       SET status = $1,
           atualizado_em = NOW(),
           respondido_em = NOW()
       WHERE id = $2`,
      [novoStatus, solicitacaoId]
    );

    await conexao.query('COMMIT');

    await interaction.update({
      content: acao === 'autorizar'
        ? 'Solicitação autorizada! O acesso foi liberado.'
        : 'Solicitação recusada. O acesso não foi liberado.',
      embeds: [],
      components: []
    });

    // Só apaga o canal quando a resposta veio pelo servidor.
    if (interaction.guild && interaction.channel) {
      await interaction.channel.delete(
        'Solicitação de acesso finalizada'
      ).catch(() => {});
    }

    return true;

  } catch (erro) {
    await conexao.query('ROLLBACK').catch(() => {});

    console.error('Erro ao responder solicitação:', erro);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: 'Não foi possível concluir a decisão. Tente novamente.',
        ephemeral: true
      }).catch(() => {});
    }

    return true;

  } finally {
    conexao.release();
  }
}
