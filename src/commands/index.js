
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const pastaAtual = fileURLToPath(new URL('.', import.meta.url));

export const comandos = new Map();

export async function carregarComandos() {
  const arquivos = await readdir(pastaAtual);

  for (const arquivo of arquivos) {
    if (!arquivo.endsWith('.js') || arquivo === 'index.js') continue;

    const caminho = join(pastaAtual, arquivo);
    const modulo = await import(pathToFileURL(caminho));

    if (!modulo.nome || typeof modulo.executar !== 'function') {
      console.warn(`Comando ignorado: ${arquivo}`);
      continue;
    }

    comandos.set(modulo.nome, modulo);
  }

  console.log(`${comandos.size} comando(s) carregado(s).`);
}
