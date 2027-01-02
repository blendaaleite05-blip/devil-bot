import { removerAmigoVIP } from '../systems/vip/servicos.js';

export const nome = 'rem';

export async function executar(message) {
  if (!message.guild) return;

  const usuario = message.mentions.users.first();

  if (!usuario) {
    return message.reply(
      'Mencione quem você deseja remover do seu VIP. Exemplo: `d!rem @membro`'
    );
  }

  if (usuario.bot) {
    return message.reply('Você não pode remover bots do seu VIP.');
  }

  if (usuario.id === message.author.id) {
    return message.reply('Você não pode remover a si mesmo.');
  }

  try {
    const vipMembro = await message.guild.members.fetch(
      message.author.id
    );

    const amigo = await message.guild.members.fetch(
      usuario.id
    );

    const cargo = await removerAmigoVIP(
      message.guild,
      vipMembro,
      amigo
    );

    await message.reply(
      `${amigo} não possui mais seu cargo personalizado ${cargo}.`
    );
  } catch (erro) {
    await message.reply(
      erro.message || 'Não foi possível remover esse membro.'
    );
  }
}