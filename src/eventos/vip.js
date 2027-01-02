import {
  processarGerenciamentoVIP
} from '../systems/vip/interacoes.js';

export const nome = 'interactionCreate';

export async function executar(interaction) {
  if (!interaction.isButton()) return;

  if (
    !interaction.customId?.startsWith('vip:gerenciar:')
  ) return;

  try {
    await processarGerenciamentoVIP(interaction);
  } catch (erro) {
    console.error('[VIP] Erro na interação:', erro);

    const resposta = {
      content: 'Ocorreu um erro ao processar essa ação VIP.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => {});
    } else {
      await interaction.reply(resposta).catch(() => {});
    }
  }
}