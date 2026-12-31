
import { banco } from '../../database/conexao.js';

export async function verificarSolicitacoesExpiradas(client) {
  // Marca como expiradas todas as solicitações cujo prazo terminou.
  const resultado = await banco.query(
    `UPDATE verificacoes
     SET status = 'expirada',
         atualizado_em = NOW()
     WHERE status = 'pendente'
       AND expira_em IS NOT NULL
       AND expira_em <= NOW()
     RETURNING id`
  );

  // Busca canais de solicitações expiradas que ainda precisam
  // ser removidos. Se uma exclusão falhar, haverá nova tentativa
  // na próxima execução desta função.
  const canais = await banco.query(
    `SELECT id, guild_id, canal_id
     FROM verificacoes
     WHERE status = 'expirada'
       AND canal_id IS NOT NULL`
  );

  let canaisRemovidos = 0;

  for (const solicitacao of canais.rows) {
    try {
      if (!solicitacao.guild_id) continue;

      const guild = await client.guilds.fetch(
        solicitacao.guild_id
      );

      const canal = await guild.channels.fetch(
        solicitacao.canal_id
      );

      // Se o canal já não existir, a limpeza também está concluída.
      if (canal) {
        await canal.delete(
          'Solicitação de acesso expirada após 24 horas'
        );
      }

      await banco.query(
        `UPDATE verificacoes
         SET canal_id = NULL,
             atualizado_em = NOW()
         WHERE id = $1
           AND status = 'expirada'`,
        [solicitacao.id]
      );

      canaisRemovidos++;

    } catch (erro) {
      console.error(
        `Não foi possível limpar o canal da solicitação ${solicitacao.id}:`,
        erro.message
      );
    }
  }

  return {
    expiradas: resultado.rowCount,
    canaisRemovidos
  };
}
