import {
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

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

const PREFIXO_MODAL = 'vip:gerenciar:modal:';

const ACOES = {
  'vip:gerenciar:cargo': {
    executar: criarCargoAmigos,
    mensagem: recurso =>
      `Seu cargo foi criado e atribuído a você: ${recurso}.`
  },

  'vip:gerenciar:call': {
    executar: criarCallVIP,
    mensagem: recurso =>
      `Sua call VIP foi criada: ${recurso}.`
  },

  'vip:gerenciar:emoji': {
    executar: alterarEmojiCargoVIP,
    pergunta:
      'Emoji Unicode, emoji do servidor ou URL HTTPS de imagem.',
    sucesso: 'Ícone do cargo alterado com sucesso.',
    maxLength: 4000
  },

  'vip:gerenciar:cor': {
    executar: alterarCorCargoVIP,
    pergunta: 'Envie a cor hexadecimal desejada. Exemplo: #8B1E3F',
    sucesso: 'Cor do cargo alterada com sucesso.',
    maxLength: 7
  },

  'vip:gerenciar:renomear:cargo': {
    executar: alterarNomeCargoVIP,
    pergunta: 'Envie o novo nome do seu cargo personalizado.',
    sucesso: 'Nome do cargo alterado com sucesso.',
    maxLength: 100
  },

  'vip:gerenciar:renomear:call': {
    executar: alterarNomeCallVIP,
    pergunta: 'Envie o novo nome da sua call.',
    sucesso: 'Nome da call alterado com sucesso.',
    maxLength: 100
  },

  'vip:gerenciar:limite': {
    executar: alterarLimiteCallVIP,
    pergunta:
      'Informe o limite de pessoas. Digite 0 para deixar ilimitada.',
    sucesso: 'Limite da call alterado com sucesso.',
    maxLength: 2
  },

  'vip:gerenciar:privar': {
    executar: (guild, membro) =>
      alterarPrivacidadeCallVIP(guild, membro, true),
    mensagem: () => 'Sua call agora está privada.'
  },

  'vip:gerenciar:desprivar': {
    executar: (guild, membro) =>
      alterarPrivacidadeCallVIP(guild, membro, false),
    mensagem: () => 'Sua call agora está pública.'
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

function criarModal(acaoId, acao) {
  const modal = new ModalBuilder()
    .setCustomId(`${PREFIXO_MODAL}${acaoId}`)
    .setTitle('Personalizar recurso VIP');

  const campo = new TextInputBuilder()
    .setCustomId('valor')
    .setLabel('Sua resposta')
    .setPlaceholder(acao.pergunta)
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(acao.maxLength || 100)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
  );

  return modal;
}

async function executarAcao(
  interaction,
  acaoId,
  acao,
  texto = null
) {
  await interaction.deferReply({
    ephemeral: true
  });

  try {
    const membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const resultado = texto !== null
      ? await acao.executar(
          interaction.guild,
          membro,
          texto
        )
      : await acao.executar(
          interaction.guild,
          membro
        );

    await interaction.editReply({
      content: acao.mensagem
        ? acao.mensagem(resultado)
        : acao.sucesso
    });

  } catch (erro) {
    console.error('[VIP] Erro no gerenciamento:', erro);

    await interaction.editReply({
      content:
        erro.message ||
        'Não foi possível concluir essa ação.'
    }).catch(() => {});
  }

  return true;
}

export async function processarGerenciamentoVIP(
  interaction,
  acaoForcada = null
) {
  if (
    !interaction.isButton() &&
    !interaction.isModalSubmit()
  ) {
    return false;
  }

  let acaoId = acaoForcada || interaction.customId;

  if (interaction.isModalSubmit()) {
    if (!interaction.customId.startsWith(PREFIXO_MODAL)) {
      return false;
    }

    acaoId = interaction.customId.slice(
      PREFIXO_MODAL.length
    );
  }

  const acao = ACOES[acaoId];

  if (!acao) return false;

  if (!interaction.guild) {
    if (interaction.isRepliable()) {
      await interaction.reply({
        content:
          'Essa ação só pode ser usada dentro do servidor.',
        ephemeral: true
      }).catch(() => {});
    }

    return true;
  }

  if (interaction.isButton() && acao.pergunta) {
    await interaction.showModal(
      criarModal(acaoId, acao)
    );

    return true;
  }

  if (interaction.isModalSubmit()) {
    const texto = interaction.fields
      .getTextInputValue('valor')
      .trim();

    return executarAcao(
      interaction,
      acaoId,
      acao,
      texto
    );
  }

  return executarAcao(
    interaction,
    acaoId,
    acao
  );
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