import { config } from '../config/ambiente.js';
import { comandos } from '../commands/index.js';

import {
  processarUploadBarrinhaTellonym
} from '../systems/tellonym/administracao.js';

export const nome = 'messageCreate';

const comandosPublicos = new Set([
  'vip',
  'add',
  'rem'
]);

export async function executar(message) {
  if (!message.guild || message.author.bot) return;

  if (!message.content.startsWith(config.prefix)) {
    if (message.author.id !== config.ownerId) return;

    try {
      const uploadProcessado =
        await processarUploadBarrinhaTellonym(message);

      if (uploadProcessado) return;
    } catch (erro) {
      console.error('Erro ao processar imagem da barrinha:', erro);

      await message.reply(
        'Ocorreu um erro ao receber a barrinha ornamental.'
      );

      return;
    }

    return;
  }

  const argumentos = message.content
    .slice(config.prefix.length)
    .trim()
    .split(/\s+/);

  const nomeComando = argumentos.shift()?.toLowerCase();

  if (!nomeComando) return;

  const comando = comandos.get(nomeComando);

  if (!comando) return;

  if (
    message.author.id !== config.ownerId &&
    !comandosPublicos.has(nomeComando)
  ) {
    return;
  }

  try {
    await comando.executar(message, argumentos);
  } catch (erro) {
    console.error(`Erro no comando ${nomeComando}:`, erro);

    await message.reply(
      'Ocorreu um erro ao executar esse comando.'
    );
  }
}