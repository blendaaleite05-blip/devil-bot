import { config } from '../config/ambiente.js';
import { removerVIPCompleto } from '../systems/vip/servicos.js';

export const nome = 'remvip';

export async function executar(message) {
  if (!message.guild) return;

  if (message.author.id !== config.ownerId) {
    return message.reply(
      'Você não tem permissão para remover VIP.'
    );
  }

  const usuario = message.mentions.users.first();

  if (!usuario) {
    return message.reply(
      'Utilize: `d!remvip @membro`'
    );
  }

  if (usuario.bot) {
    return message.reply(
      'Não é possível remover o VIP de um bot.'
    );
  }

  try {
    await removerVIPCompleto(
      message.guild,
      usuario.id,
      message.author.id,
      'VIP removido pela administração'
    );

    await message.reply(
      `O VIP de ${usuario} foi removido com sucesso.\n\n` +
      'O cargo VIP, o cargo personalizado de amigos e a call foram excluídos.'
    );
  } catch (erro) {
    await message.reply(
      erro.message || 'Não foi possível remover esse VIP.'
    );
  }
}