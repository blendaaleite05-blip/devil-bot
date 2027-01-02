import { adicionarAmigoVIP } from '../systems/vip/servicos.js';

export const nome = 'add';

export async function executar(message) {
  if (!message.guild) return;

  const usuario = message.mentions.users.first();

  if (!usuario) {
    return message.reply(
      'Mencione quem você deseja adicionar. Exemplo: `d!add @membro`'
    );
  }

  if (usuario.bot) {
    return message.reply('Você não pode adicionar bots ao seu VIP.');
  }

  if (usuario.id === message.author.id) {
    return message.reply('Você não pode adicionar a si mesmo.');
  }

  try {
    const vipMembro = await message.guild.members.fetch(
      message.author.id
    );

    const amigo = await message.guild.members.fetch(
      usuario.id
    );

    const cargo = await adicionarAmigoVIP(
      message.guild,
      vipMembro,
      amigo
    );

    await message.reply(
      `${amigo} recebeu seu cargo personalizado ${cargo}.`
    );
  } catch (erro) {
    await message.reply(
      erro.message || 'Não foi possível adicionar esse membro.'
    );
  }
}