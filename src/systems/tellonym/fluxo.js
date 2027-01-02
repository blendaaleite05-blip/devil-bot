
import {
  obterConfiguracaoCompletaTellonym
} from './configuracao.js';

import {
  obterTellonym
} from './banco.js';

import {
  construirSelecaoDestinatarios,
  construirEscolhaAnonimato
} from './selecao.js';

import {
  construirFormularioTellonym
} from './formulario.js';

import {
  construirFormularioComentario,
  publicarComentarioTellonym,
  obterOuCriarThreadTellonym
} from './comentarios.js';

import {
  publicarTellonym
} from './publicar.js';

const enviosPendentes = new Map();

const TEMPO_EXPIRACAO_ENVIO = 15 * 60 * 1000;

function criarChave(interaction) {
  return `${interaction.guildId}:${interaction.user.id}`;
}

function limparEnviosExpirados() {
  const agora = Date.now();

  for (const [chave, envio] of enviosPendentes.entries()) {
    if (
      !envio.iniciadoEm ||
      agora - envio.iniciadoEm >= TEMPO_EXPIRACAO_ENVIO
    ) {
      enviosPendentes.delete(chave);
    }
  }
}

function obterEnvioPendente(interaction) {
  limparEnviosExpirados();

  const chave = criarChave(interaction);
  const envio = enviosPendentes.get(chave);

  if (!envio) {
    return null;
  }

  if (Date.now() - envio.iniciadoEm >= TEMPO_EXPIRACAO_ENVIO) {
    enviosPendentes.delete(chave);
    return null;
  }

  return envio;
}

async function responderErro(interaction, mensagem) {
  const resposta = {
    content: mensagem,
    ephemeral: true
  };

  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(resposta).catch(() => {});
  } else {
    await interaction.reply(resposta).catch(() => {});
  }
}

async function iniciarEnvio(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Esse recurso só pode ser utilizado dentro do servidor.'
    );
  }

  const configuracao = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  if (!configuracao.ativo) {
    return responderErro(
      interaction,
      'O sistema de Tellonym está temporariamente desativado.'
    );
  }

  if (
    !configuracao.envio.permitirAnonimo &&
    !configuracao.envio.permitirIdentificacao
  ) {
    return responderErro(
      interaction,
      'Nenhuma modalidade de envio está disponível.'
    );
  }

  enviosPendentes.set(criarChave(interaction), {
    destinatarios: [],
    iniciadoEm: Date.now()
  });

  await interaction.reply({
    content:
      'Selecione quem deseja mencionar. Você também pode continuar sem selecionar ninguém.',
    components: construirSelecaoDestinatarios(configuracao),
    ephemeral: true
  });
}

async function selecionarDestinatarios(interaction) {
  const envio = obterEnvioPendente(interaction);

  if (!envio) {
    return responderErro(
      interaction,
      'Seu envio expirou. Clique novamente no botão do Tellonym.'
    );
  }

  const configuracao = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  const limite = Math.min(
    5,
    Math.max(1, configuracao.envio.limiteDestinatarios || 5)
  );

  envio.destinatarios = interaction.values.slice(0, limite);

  enviosPendentes.set(criarChave(interaction), envio);

  await interaction.update({
    content:
      `${envio.destinatarios.length} destinatário(s) selecionado(s). Você pode alterar a seleção ou continuar.`,
    components: construirSelecaoDestinatarios(configuracao)
  });
}

async function continuarEnvio(interaction) {
  const envio = obterEnvioPendente(interaction);

  if (!envio) {
    return responderErro(
      interaction,
      'Seu envio expirou. Comece novamente.'
    );
  }

  const configuracao = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  if (
    envio.destinatarios.length === 0 &&
    !configuracao.envio.permitirSemDestinatario
  ) {
    return interaction.update({
      content:
        'Você precisa selecionar pelo menos um destinatário para continuar.',
      components: construirSelecaoDestinatarios(configuracao)
    });
  }

  await interaction.update({
    content: 'Como deseja publicar sua mensagem?',
    components: construirEscolhaAnonimato(configuracao)
  });
}

async function escolherModalidade(interaction, anonimo) {
  const envio = obterEnvioPendente(interaction);

  if (!envio) {
    return responderErro(
      interaction,
      'Seu envio expirou. Comece novamente.'
    );
  }

  const configuracao = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  if (
    (anonimo && !configuracao.envio.permitirAnonimo) ||
    (!anonimo && !configuracao.envio.permitirIdentificacao)
  ) {
    return responderErro(
      interaction,
      'Essa modalidade de envio não está disponível.'
    );
  }

  envio.anonimo = anonimo;

  enviosPendentes.set(criarChave(interaction), envio);

  await interaction.showModal(
    construirFormularioTellonym(configuracao)
  );
}

async function enviarFormulario(interaction) {
  const chave = criarChave(interaction);
  const envio = obterEnvioPendente(interaction);

  if (!envio) {
    return responderErro(
      interaction,
      'Seu envio expirou. Clique novamente no botão do Tellonym.'
    );
  }

  enviosPendentes.delete(chave);

  await interaction.deferReply({ ephemeral: true });

  try {
    const configuracao = await obterConfiguracaoCompletaTellonym(
      interaction.guild.id
    );

    const conteudo = interaction.fields
      .getTextInputValue('tellonym_conteudo')
      .trim();

    if (!conteudo) {
      return interaction.editReply({
        content: 'A mensagem não pode ficar vazia.'
      });
    }

    const ids = envio.destinatarios || [];

    const destinatarios = await Promise.all(
      ids.map(id => interaction.guild.members.fetch(id))
    );

    const limite = Math.min(
      5,
      Math.max(1, configuracao.envio.limiteDestinatarios || 5)
    );

    if (destinatarios.length > limite) {
      return interaction.editReply({
        content: 'O limite de destinatários foi ultrapassado.'
      });
    }

    if (
      destinatarios.length === 0 &&
      !configuracao.envio.permitirSemDestinatario
    ) {
      return interaction.editReply({
        content: 'É necessário selecionar pelo menos um destinatário.'
      });
    }

    const autorMembro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const resultado = await publicarTellonym({
      guild: interaction.guild,
      autorMembro,
      anonimo: envio.anonimo,
      conteudo,
      destinatarios,
      configuracao
    });

    await interaction.editReply({
      content:
        `Seu Tellonym foi publicado com sucesso! Publicação #${resultado.publicacaoId}.`
    });
  } catch (erro) {
    console.error('Erro ao enviar Tellonym:', erro);

    await interaction.editReply({
      content:
        erro.message || 'Não foi possível publicar seu Tellonym.'
    }).catch(() => {});
  }
}

async function iniciarComentario(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Os comentários só podem ser utilizados dentro do servidor.'
    );
  }

  const publicacaoId = interaction.customId.split(':')[2];

  const configuracao = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  if (!configuracao.comentarios.ativados) {
    return responderErro(
      interaction,
      'Os comentários estão desativados.'
    );
  }

  await interaction.showModal(
    construirFormularioComentario(configuracao, publicacaoId)
  );
}

async function visualizarComentarios(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Os comentários só podem ser visualizados dentro do servidor.'
    );
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const publicacaoId = interaction.customId.split(':')[2];

    const configuracao = await obterConfiguracaoCompletaTellonym(
      interaction.guild.id
    );

    if (!configuracao.comentarios.ativados) {
      return interaction.editReply({
        content: 'Os comentários estão desativados.'
      });
    }

    const publicacao = await obterTellonym(publicacaoId);

    if (!publicacao) {
      return interaction.editReply({
        content: 'Essa publicação não foi encontrada.'
      });
    }

    if (
      String(publicacao.guild_id) !==
      String(interaction.guild.id)
    ) {
      return interaction.editReply({
        content: 'Essa publicação não pertence a este servidor.'
      });
    }

    const { thread } = await obterOuCriarThreadTellonym({
      guild: interaction.guild,
      publicacao
    });

    const link =
      `https://discord.com/channels/${interaction.guild.id}/${thread.id}`;

    await interaction.editReply({
      content:
        `🩸 **Comentários da publicação #${publicacaoId}**\n` +
        `Total registrado: **${publicacao.quantidade_comentarios || 0}**\n\n` +
        `Acesse a conversa pública por aqui: ${link}`
    });
  } catch (erro) {
    console.error('Erro ao visualizar comentários:', erro);

    await interaction.editReply({
      content:
        'Não foi possível abrir os comentários dessa publicação.'
    }).catch(() => {});
  }
}

async function enviarComentario(interaction) {
  await interaction.deferReply({ ephemeral: true });

  try {
    const publicacaoId = interaction.customId.split(':')[2];

    const configuracao = await obterConfiguracaoCompletaTellonym(
      interaction.guild.id
    );

    if (!configuracao.comentarios.ativados) {
      return interaction.editReply({
        content: 'Os comentários estão desativados.'
      });
    }

    const conteudo = interaction.fields
      .getTextInputValue('tellonym_comentario')
      .trim();

    if (!conteudo) {
      return interaction.editReply({
        content: 'O comentário não pode ficar vazio.'
      });
    }

    await publicarComentarioTellonym({
      interaction,
      publicacaoId,
      conteudo,
      configuracao
    });

    await interaction.editReply({
      content: 'Seu comentário foi publicado!'
    });
  } catch (erro) {
    console.error('Erro ao publicar comentário:', erro);

    await interaction.editReply({
      content:
        erro.message || 'Não foi possível publicar seu comentário.'
    }).catch(() => {});
  }
}

export async function processarInteracaoTellonym(interaction) {
  limparEnviosExpirados();

  const id = interaction.customId;

  if (!id?.startsWith('tellonym:')) {
    return false;
  }

  try {
    if (
      interaction.isButton() &&
      id === 'tellonym:enviar'
    ) {
      await iniciarEnvio(interaction);
      return true;
    }

    if (
      interaction.isUserSelectMenu() &&
      id === 'tellonym:selecionar_destinatarios'
    ) {
      await selecionarDestinatarios(interaction);
      return true;
    }

    if (
      interaction.isButton() &&
      id === 'tellonym:continuar_envio'
    ) {
      await continuarEnvio(interaction);
      return true;
    }

    if (
      interaction.isButton() &&
      id === 'tellonym:modo:anonimo'
    ) {
      await escolherModalidade(interaction, true);
      return true;
    }

    if (
      interaction.isButton() &&
      id === 'tellonym:modo:identificado'
    ) {
      await escolherModalidade(interaction, false);
      return true;
    }

    if (
      interaction.isModalSubmit() &&
      id === 'tellonym:formulario'
    ) {
      await enviarFormulario(interaction);
      return true;
    }

    if (
      interaction.isButton() &&
      id.startsWith('tellonym:comentar:')
    ) {
      await iniciarComentario(interaction);
      return true;
    }

    if (
      interaction.isButton() &&
      id.startsWith('tellonym:ver_comentarios:')
    ) {
      await visualizarComentarios(interaction);
      return true;
    }

    if (
      interaction.isModalSubmit() &&
      id.startsWith('tellonym:form_comentario:')
    ) {
      await enviarComentario(interaction);
      return true;
    }

    return false;
  } catch (erro) {
    console.error('Erro no fluxo do Tellonym:', erro);

    await responderErro(
      interaction,
      'Ocorreu um erro ao processar essa etapa do Tellonym.'
    );

    return true;
  }
}
