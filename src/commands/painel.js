import { config } from '../config/ambiente.js';

import {
  obterRascunhoPainel
} from '../systems/panels/index.js';

import {
  criarInterfacePainel
} from '../systems/panels/interface.js';

export const nome = 'painel';

export async function executar(message, argumentos = []) {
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
    const modoVIP = argumentos[0]?.toLowerCase() === 'vip';
    const namespace = modoVIP ? 'vip' : 'principal';

    const configuracao = await obterRascunhoPainel(
      message.guild.id,
      message.author.id,
      namespace
    );

    const interfacePainel = criarInterfacePainel(
      configuracao,
      namespace
    );

    await message.reply(interfacePainel);
  } catch (erro) {
    console.error('Erro ao abrir o editor de painéis:', erro);

    await message.reply(
      'Não foi possível abrir o editor de painéis. Tente novamente.'
    );
  }
}