
import { config } from '../config/ambiente.js';

import {
  criarPainelAdministracaoTickets
} from '../systems/tickets/administracao.js';

export const nome = 'tickets';

export async function executar(message) {
  if (!message.guild) {
    return message.reply(
      'Este comando só pode ser utilizado dentro do servidor.'
    );
  }

  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para administrar os tickets.'
    );
  }

  try {
    const painel = await criarPainelAdministracaoTickets(
      message.guild.id
    );

    await message.reply(painel);
  } catch (erro) {
    console.error('Erro ao abrir o painel de tickets:', erro);

    await message.reply(
      'Não foi possível abrir o painel de administração dos tickets. Tente novamente.'
    );
  }
}
