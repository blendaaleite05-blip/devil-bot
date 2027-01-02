import { obterVIPAtivo } from '../systems/vip/consultas.js';
import { criarPainelDoMembroVIP } from '../systems/vip/painel.js';

export const nome = 'vip';

export async function executar(message) {
  if (!message.guild) return;

  try {
    const vip = await obterVIPAtivo(
      message.guild.id,
      message.author.id
    );

    if (!vip) {
      return message.reply(
        'Você não possui um VIP ativo neste servidor.'
      );
    }

    const painel = await criarPainelDoMembroVIP(
      message.guild,
      vip
    );

    await message.reply(painel);

  } catch (erro) {
    console.error('[VIP] Erro ao abrir painel:', erro);

    await message.reply(
      'Não foi possível abrir seu painel VIP. Tente novamente.'
    );
  }
}