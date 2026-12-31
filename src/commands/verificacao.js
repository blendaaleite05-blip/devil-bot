import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  obterPainelVerificacao
} from '../systems/verification/editor/banco.js';

import {
  criarInterfaceVerificacao
} from '../systems/verification/editor/interface.js';

export const nome = 'verificacao';

export async function executar(message) {
  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para usar esse comando.'
    );
  }

  const configuracao = await obterPainelVerificacao(
    message.guild.id
  );

  const interfaceEditor = criarInterfaceVerificacao(
    configuracao
  );

  await message.reply(interfaceEditor);
}
import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  obterPainelVerificacao
} from '../sistemas/verificação/editor/banco.js';

import {
  criarInterfaceVerificacao
} from '../sistemas/verificação/editor/interface.js';

export const nome = 'verificacao';

export async function executar(message) {
  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para usar esse comando.'
    );
  }

  const configuracao = await obterPainelVerificacao(
    message.guild.id
  );

  const interfaceEditor = criarInterfaceVerificacao(
    configuracao
  );

  await message.reply(interfaceEditor);
}
