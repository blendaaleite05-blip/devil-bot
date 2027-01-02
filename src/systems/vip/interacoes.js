import {
  criarCargoAmigos,
  criarCallVIP,
  alterarEmojiCargoVIP,
  alterarCorCargoVIP
} from './servicos.js';

const ACOES = {
  'vip:gerenciar:cargo': {
    executar: criarCargoAmigos,
    mensagem: recurso => `Seu cargo personalizado foi criado e atribuído a você: ${recurso}.`
  },

  'vip:gerenciar:call': {
    executar: criarCallVIP,
    mensagem: recurso => `Sua call VIP foi criada: ${recurso}.`
  },

  'vip:gerenciar:emoji': {
    executar: alterarEmojiCargoVIP,
    pergunta: 'Envie o emoji que deseja aplicar ao seu cargo personalizado.'
  },

  'vip:gerenciar:cor': {
    executar: alterarCorCargoVIP,
    pergunta: 'Envie a cor hexadecimal desejada para seu cargo. Exemplo: #8B1E3F'
  }
};

async function solicitarTexto(interaction, pergunta) {
  await interaction.editReply({
    content: pergunta
  });

  const mensagens = await interaction.channel.awaitMessages({
    filter: mensagem =>
      mensagem.author.id === interaction.user.id,
    max: 1,
    time: 60000,
    errors: ['time']
  });

  const resposta = mensagens.first();

  return resposta.content.trim();
}

export async function processarGerenciamentoVIP(interaction) {
  if (!interaction.isButton()) return false;

  const acao = ACOES[interaction.customId];

  if (!acao) return false;

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa ação só pode ser usada dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  await interaction.deferReply({
    ephemeral: true
  });

  try {
    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    let recurso;

    if (acao.pergunta) {
      const texto = await solicitarTexto(
        interaction,
        acao.pergunta
      );

      recurso = await acao.executar(
        interaction.guild,
        membro,
        texto
      );

      await interaction.editReply({
        content: interaction.customId === 'vip:gerenciar:emoji'
          ? `O emoji do seu cargo foi alterado para ${texto}.`
          : `A cor do seu cargo foi alterada para ${texto}.`
      });

      return true;
    }

    recurso = await acao.executar(
      interaction.guild,
      membro
    );

    await interaction.editReply({
      content: acao.mensagem(recurso)
    });

  } catch (erro) {
    console.error('[VIP] Erro no gerenciamento:', erro);

    await interaction.editReply({
      content: erro.message === 'time'
        ? 'O tempo para responder acabou. Abra o painel novamente.'
        : erro.message || 'Não foi possível concluir essa ação.'
    }).catch(() => {});
  }

  return true;
}