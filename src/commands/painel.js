
import { config } from '../config/ambiente.js';

import {
  obterRascunhoPainel,
  salvarRascunhoPainel
} from '../systems/panels/index.js';

import {
  criarInterfacePainel
} from '../systems/panels/interface.js';

import {
  obterModeloPainelVIP
} from '../systems/vip/painel.js';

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

    let configuracao = await obterRascunhoPainel(
      message.guild.id,
      message.author.id,
      namespace
    );

    if (
      modoVIP &&
      configuracao.elementos.length === 0 &&
      !configuracao.aparencia.titulo
    ) {
      const modeloVIP = await obterModeloPainelVIP(
        message.guild.id
      );

      configuracao = await salvarRascunhoPainel({
        ...modeloVIP,
        guildId: message.guild.id,
        ownerId: message.author.id,
        namespace: 'vip'
      });
    }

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
