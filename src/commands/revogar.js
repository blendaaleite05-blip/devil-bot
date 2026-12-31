
import { revogarCodigo } from '../systems/verification/codigo.js';

import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

export const nome = 'revogar';

export async function executar(message, argumentos = []) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para revogar códigos.'
    );
  }

  const idTexto = argumentos[0];

  if (!idTexto || !/^\d+$/.test(idTexto)) {
    return message.reply(
      'Informe o ID do código. Exemplo: d!revogar 15'
    );
  }

  try {
    const revogado = await revogarCodigo(
      idTexto,
      message.guild.id
    );

    if (!revogado) {
      return message.reply(
        'Não encontrei um código ativo com esse ID neste servidor.'
      );
    }

    return message.reply(
      `O código de ID **${idTexto}** foi revogado com sucesso.`
    );

  } catch (erro) {
    console.error('Erro ao revogar código:', erro);

    return message.reply(
      'Ocorreu um erro ao tentar revogar esse código.'
    );
  }
}
