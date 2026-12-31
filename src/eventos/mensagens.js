
import { config } from '../config/ambiente.js';
import { comandos } from '../comandos/index.js';

export const nome = 'messageCreate';

export async function executar(message) {
  if (!message.guild || message.author.bot) return;

  if (message.author.id !== config.ownerId) return;

  if (!message.content.startsWith(config.prefix)) return;

  const argumentos = message.content
    .slice(config.prefix.length)
    .trim()
    .split(/\s+/);

  const nomeComando = argumentos.shift()?.toLowerCase();

  if (!nomeComando) return;

  const comando = comandos.get(nomeComando);

  if (!comando) return;

  try {
    await comando.executar(message, argumentos);
  } catch (erro) {
    console.error(`Erro no comando ${nomeComando}:`, erro);
    await message.reply('Ocorreu um erro ao executar esse comando.');
  }
}
