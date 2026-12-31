export const nome = 'ping';

export async function executar(message) {
  const resposta = await message.reply('🏓 Calculando latência...');

  const latencia = resposta.createdTimestamp - message.createdTimestamp;

  await resposta.edit(
    `🏓 Pong!\nLatência: ${latencia}ms`
  );
}
