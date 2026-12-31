
import { banco } from '../database/conexao.js';

import {
  obterConfiguracaoTickets,
  membroTemCargoSuporte
} from '../systems/tickets/configuracao.js';

export const nome = 'guildMemberUpdate';

export async function executar(membroAntigo, membroNovo) {
  try {
    const configuracao = await obterConfiguracaoTickets(
      membroNovo.guild.id
    );

    const tinhaCargo = membroTemCargoSuporte(
      membroAntigo,
      configuracao
    );

    const temCargo = membroTemCargoSuporte(
      membroNovo,
      configuracao
    );

    if (tinhaCargo === temCargo) return;

    const resultado = await banco.query(
      `SELECT thread_id, solicitante_id
       FROM devil_tickets
       WHERE guild_id = $1
         AND status = 'aberto'
         AND thread_id IS NOT NULL`,
      [membroNovo.guild.id]
    );

    const proprietariaId = process.env.OWNER_ID;

    for (const ticket of resultado.rows) {
      try {
        const thread = await membroNovo.guild.channels.fetch(
          ticket.thread_id
        ).catch(() => null);

        if (!thread || !thread.isThread()) continue;

        if (temCargo) {
          await thread.members.add(membroNovo.id);
        } else {
          // Nunca remove o solicitante nem a proprietária.
          if (
            ticket.solicitante_id === membroNovo.id ||
            proprietariaId === membroNovo.id
          ) {
            continue;
          }

          await thread.members.remove(membroNovo.id);
        }

      } catch (erro) {
        console.error(
          `Não foi possível atualizar o acesso ao ticket ${ticket.thread_id}:`,
          erro
        );
      }
    }

    console.log(
      `Acesso aos tickets atualizado para ${membroNovo.user.tag}.`
    );

  } catch (erro) {
    console.error(
      'Erro ao atualizar acesso da equipe aos tickets:',
      erro
    );
  }
}
