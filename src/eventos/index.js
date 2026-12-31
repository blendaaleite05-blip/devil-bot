
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const pastaAtual = new URL('.', import.meta.url);

export async function carregarEventos(client) {
  const caminhoPasta = join(
    decodeURIComponent(pastaAtual.pathname),
    ''
  );

  const arquivos = await readdir(caminhoPasta);

  for (const arquivo of arquivos) {
    if (!arquivo.endsWith('.js') || arquivo === 'index.js') continue;

    const caminho = join(caminhoPasta, arquivo);
    const modulo = await import(pathToFileURL(caminho));

    if (!modulo.nome || typeof modulo.executar !== 'function') {
      console.warn(`Evento ignorado: ${arquivo}`);
      continue;
    }

    if (modulo.umaVez) {
      client.once(modulo.nome, (...args) => modulo.executar(...args, client));
    } else {
      client.on(modulo.nome, (...args) => modulo.executar(...args, client));
    }
  }

  console.log('Eventos carregados com sucesso!');
}
