
import {
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import {
  obterTellonym,
  registrarComentarioTellonym
} from './banco.js';

import {
  construirBotoesPublicacao
} from './componentes.js';

export function construirFormularioComentario(configuracao, publicacaoId) {
  const limite = Math.min(
    4000,
    Math.max(1, configuracao.comentarios.limiteCaracteres || 1000)
  );

  const campo = new TextInputBuilder()
    .setCustomId('tellonym_comentario')
    .setLabel('Escreva seu comentário')
    .setPlaceholder('Digite seu comentário...')
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(1)
    .setMaxLength(limite)
    .setRequired(true);

  return new ModalBuilder()
    .setCustomId(`tellonym:form_comentario:${publicacaoId}`)
    .setTitle('Comentar no Tellonym')
    .addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
}

export async function obterOuCriarThreadTellonym({
  guild,
  publicacao
}) {
  if (!guild || !publicacao) {
    throw new Error('Não foi possível localizar a publicação.');
  }

  const canal = await guild.channels.fetch(
    publicacao.canal_discord_id
  );

  if (!canal || !canal.isTextBased() || !canal.threads) {
    throw new Error('O canal da publicação não está disponível.');
  }

  const mensagem = await canal.messages.fetch(
    publicacao.mensagem_discord_id
  );

  const nomeThread = `Comentários • Tellonym #${publicacao.id}`;

  let thread = mensagem.thread;

  if (!thread) {
    const arquivadas = await canal.threads.fetchArchived({
      type: 'public',
      fetchAll: true
    });

    thread = arquivadas.threads.find(
      (item) => item.name === nomeThread
    );
  }

  if (!thread) {
    thread = await mensagem.startThread({
      name: nomeThread,
      autoArchiveDuration: 1440,
      reason: 'Conversa pública da publicação Tellonym'
    });
  }

  if (thread.archived) {
    await thread.setArchived(false);
  }

  return {
    canal,
    mensagem,
    thread
  };
}

export async function publicarComentarioTellonym({
  interaction,
  publicacaoId,
  conteudo,
  configuracao
}) {
  const publicacao = await obterTellonym(publicacaoId);

  if (!publicacao) {
    throw new Error('Essa publicação não foi encontrada.');
  }

  if (String(publicacao.guild_id) !== String(interaction.guild.id)) {
    throw new Error('Essa publicação não pertence a este servidor.');
  }

  const membro = await interaction.guild.members.fetch(
    interaction.user.id
  );

  const identidade = {
    nome: membro.displayName,
    avatar: membro.displayAvatarURL({
      extension: 'png',
      size: 256,
      forceStatic: true
    })
  };

  const {
    mensagem,
    thread
  } = await obterOuCriarThreadTellonym({
    guild: interaction.guild,
    publicacao
  });

  const mensagemComentario = await thread.send({
    content: `**${identidade.nome}** comentou:\n${conteudo}`,
    allowedMentions: {
      parse: []
    }
  });

  let comentario;

  try {
    comentario = await registrarComentarioTellonym({
      publicacaoId,
      autorId: interaction.user.id,
      conteudo,
      dadosAutor: identidade
    });
  } catch (erro) {
    await mensagemComentario.delete().catch(() => {});
    throw erro;
  }

  const publicacaoAtualizada = await obterTellonym(publicacaoId);

  if (!publicacaoAtualizada) {
    throw new Error('Não foi possível atualizar a contagem de comentários.');
  }

  await mensagem.edit({
    components: construirBotoesPublicacao({
      publicacaoId,
      quantidadeComentarios:
        publicacaoAtualizada.quantidade_comentarios,
      configuracao
    })
  });

  return {
    sucesso: true,
    comentarioId: comentario.id,
    quantidadeComentarios:
      publicacaoAtualizada.quantidade_comentarios,
    threadId: thread.id
  };
}
