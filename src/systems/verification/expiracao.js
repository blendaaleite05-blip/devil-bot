
import { banco } from '../../database/conexao.js';

export async function verificarSolicitacoesExpiradas(client) {
  const resultado = await banco.query(
    `UPDATE verificacoes
     SET status = 'expirada',
         atualizado_em = NOW()
     WHERE status = 'pendente'
       AND expira_em IS NOT NULL
       AND expira_em <= NOW()
     RETURNING id, guild_id, canal_id`
  );

  for (const solicitacao of resultado.rows) {
    if (!solicitacao.guild_id || !solicitacao.canal_id) {
      continue;
    }

    try {
      const guild = await client.guilds.fetch(
        solicitacao.guild_id
      );

      const canal = await guild.channels.fetch(
        solicitacao.canal_id
      );

      if (canal) {
        await canal.delete(
          'Solicitação de acesso expirada após 24 horas'
        );
      }
    } catch (erro) {
      console.error(
        `Erro ao apagar canal da solicitação ${solicitacao.id}:`,
        erro.message
      );
    }
  }

  return resultado.rowCount;
}
