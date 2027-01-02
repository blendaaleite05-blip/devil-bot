import { config } from '../config/ambiente.js';

import {
  criarPainelConfiguracaoBoost
} from '../systems/vip/configuracao_boost.js';

export const nome = 'boostconfig';

export async function executar(message) {
  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para configurar os Boosters.'
    );
  }

  if (!message.guild) return;

  try {
    const painel = await criarPainelConfiguracaoBoost(
      message.guild.id
    );

    await message.reply(painel);

  } catch (erro) {
    console.error('[BOOST] Erro ao abrir configuração:', erro);

    await message.reply(
      'Não foi possível abrir a configuração dos Boosters.'
    );
  }
}