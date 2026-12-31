
import { banco } from '../database/conexao.js';

import {
  obterConfiguracaoTickets
} from '../systems/tickets/configuracao.js';

export const nome = 'guildMemberUpdate';

export async function executar(membroAntigo, membroNovo) {
  try {
    const configuracao = await obterConfiguracaoTickets(
      membroNovo.guild.id
    );

    const cargoSuporteId = configuracao.suporte.cargoId;

    if (!cargoSuporteId) return;

    const tinhaCargo = membroAntigo.roles.cache.has(
      cargoSuporteId
    );

    const temCargo = membroNovo.roles.cache.has(
      cargoSuporteId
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

    for (const ticket of resultado.rows) {
      try {
        const thread = await membroNovo.guild.channels.fetch(
          ticket.thread_id
        ).catch(() => null);

        if (!thread || !thread.isThread()) continue;

        if (temCargo) {
          await thread.members.add(membroNovo.id);
        } else {
          // Nunca remove a pessoa do próprio atendimento.
          if (ticket.solicitante_id === membroNovo.id) continue;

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
