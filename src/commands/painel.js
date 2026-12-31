
import { config } from '../config/ambiente.js';

import {
  obterRascunhoPainel
} from '../systems/panels/index.js';

import {
  criarInterfacePainel
} from '../systems/panels/interface.js';

export const nome = 'painel';

export async function executar(message) {
  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para administrar os painéis.'
    );
  }

  if (!message.guild) {
    return message.reply(
      'Este comando só pode ser utilizado dentro do servidor.'
    );
  }

  try {
    const configuracao = await obterRascunhoPainel(
      message.guild.id,
      message.author.id
    );

    const interfacePainel = criarInterfacePainel(configuracao);

    await message.reply(interfacePainel);
  } catch (erro) {
    console.error('Erro ao abrir o editor universal:', erro);

    await message.reply(
      'Não foi possível abrir o editor de painéis. Tente novamente.'
    );
  }
}
