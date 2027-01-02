
import {
  criarCargoAmigos,
  criarCallVIP,
  alterarEmojiCargoVIP,
  alterarCorCargoVIP,
  alterarNomeCargoVIP,
  alterarNomeCallVIP,
  alterarLimiteCallVIP,
  alterarPrivacidadeCallVIP,
  alterarVisibilidadeCallVIP
} from './servicos.js';

const ACOES = {
  'vip:gerenciar:cargo': {
    executar: criarCargoAmigos,
    mensagem: recurso => `Seu cargo foi criado e atribuído a você: ${recurso}.`
  },

  'vip:gerenciar:call': {
    executar: criarCallVIP,
    mensagem: recurso => `Sua call VIP foi criada: ${recurso}.`
  },

  'vip:gerenciar:emoji': {
    executar: alterarEmojiCargoVIP,
    pergunta: 'Envie o emoji que deseja aplicar ao seu cargo.',
    sucesso: 'Emoji do cargo alterado com sucesso.'
  },

  'vip:gerenciar:cor': {
    executar: alterarCorCargoVIP,
    pergunta: 'Envie a cor hexadecimal desejada. Exemplo: #8B1E3F',
    sucesso: 'Cor do cargo alterada com sucesso.'
  },

  'vip:gerenciar:renomear:cargo': {
    executar: alterarNomeCargoVIP,
    pergunta: 'Envie o novo nome do seu cargo personalizado.',
    sucesso: 'Nome do cargo alterado com sucesso.'
  },

  'vip:gerenciar:renomear:call': {
    executar: alterarNomeCallVIP,
    pergunta: 'Envie o novo nome da sua call.',
    sucesso: 'Nome da call alterado com sucesso.'
  },

  'vip:gerenciar:limite': {
    executar: alterarLimiteCallVIP,
    pergunta: 'Informe o limite de pessoas da call. Digite 0 para deixar ilimitada.',
    sucesso: 'Limite da call alterado com sucesso.'
  },

  'vip:gerenciar:privar': {
    executar: (guild, membro) =>
      alterarPrivacidadeCallVIP(guild, membro, true),
    mensagem: () => 'Sua call agora está privada.'
  },

  'vip:gerenciar:desprivar': {
    executar: (guild, membro) =>
      alterarPrivacidadeCallVIP(guild, membro, false),
    mensagem: () => 'Sua call agora está desprivada.'
  },

  'vip:gerenciar:ocultar': {
    executar: (guild, membro) =>
      alterarVisibilidadeCallVIP(guild, membro, false),
    mensagem: () => 'Sua call foi ocultada.'
  },

  'vip:gerenciar:mostrar': {
    executar: (guild, membro) =>
      alterarVisibilidadeCallVIP(guild, membro, true),
    mensagem: () => 'Sua call voltou a ficar visível.'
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

  return mensagens.first().content.trim();
}

export async function processarGerenciamentoVIP(
  interaction,
  acaoForcada = null
) {
  if (!interaction.isButton()) return false;

  const acaoId = acaoForcada || interaction.customId;
  const acao = ACOES[acaoId];

  if (!acao) return false;

  if (!interaction.guild || !interaction.channel) {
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

    let resultado;

    if (acao.pergunta) {
      const texto = await solicitarTexto(
        interaction,
        acao.pergunta
      );

      resultado = await acao.executar(
        interaction.guild,
        membro,
        texto
      );

      await interaction.editReply({
        content: acao.sucesso
      });

      return true;
    }

    resultado = await acao.executar(
      interaction.guild,
      membro
    );

    await interaction.editReply({
      content: acao.mensagem(resultado)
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

export async function processarAcaoInternaVIP(
  interaction,
  acao
) {
  if (!Object.hasOwn(ACOES, acao)) {
    return false;
  }

  return processarGerenciamentoVIP(
    interaction,
    acao
  );
}
