
import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  criarPainelAdministracaoTellonym
} from '../systems/tellonym/administracao.js';

export const nome = 'tellonym';

export async function executar(message) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para administrar o Tellonym.'
    );
  }

  try {
    const painel = await criarPainelAdministracaoTellonym(
      message.guild
    );

    await message.reply(painel);
  } catch (erro) {
    console.error(
      'Erro ao abrir o painel administrativo do Tellonym:',
      erro
    );

    await message.reply(
      'Não foi possível abrir o painel administrativo do Tellonym. Tente novamente.'
    );
  }
}
