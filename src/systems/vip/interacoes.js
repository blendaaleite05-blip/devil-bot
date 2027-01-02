import {
  criarCargoAmigos,
  criarCallVIP
} from './servicos.js';

export async function processarGerenciamentoVIP(interaction) {
  const acoes = {
    'vip:gerenciar:cargo': criarCargoAmigos,
    'vip:gerenciar:call': criarCallVIP
  };

  const acao = acoes[interaction.customId];

  if (!acao || !interaction.isButton()) return false;

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só pode ser usada dentro do servidor.',
      ephemeral: true
    });
    return true;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const recurso = await acao(
      interaction.guild,
      membro
    );

    await interaction.editReply({
      content: interaction.customId === 'vip:gerenciar:cargo'
        ? `Seu cargo personalizado foi criado: ${recurso}.`
        : `Sua call VIP foi criada: ${recurso}.`
    });
  } catch (erro) {
    console.error('[VIP] Erro ao criar recurso:', erro);

    await interaction.editReply({
      content: erro.message || 'Não foi possível criar esse recurso.'
    }).catch(() => {});
  }

  return true;
}