import { config } from '../config/ambiente.js';

import {
  publicarPainelBeneficiosBoost
} from '../systems/vip/painel_boost.js';

export const nome = 'painelboost';

export async function executar(message) {
  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem autorização para publicar esse painel.'
    );
  }

  if (!message.guild) return;

  try {
    const mensagem = await publicarPainelBeneficiosBoost(
      message.guild
    );

    await message.reply(
      `Painel de benefícios publicado com sucesso em ${mensagem.url}`
    );

  } catch (erro) {
    console.error('[BOOST] Erro ao publicar painel:', erro);

    await message.reply(
      `Não foi possível publicar o painel: ${erro.message}`
    );
  }
}