
import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  obterConfiguracaoWelcome
} from '../systems/welcome/index.js';

import {
  criarPainelWelcome
} from '../systems/welcome/interacoes.js';

export const nome = 'welcome';

export async function executar(message) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para usar esse comando.'
    );
  }

  const configuracao = await obterConfiguracaoWelcome(
    message.guild.id
  );

  const painel = await criarPainelWelcome(
    message.guild.id
  );

  await message.reply(painel);
}
