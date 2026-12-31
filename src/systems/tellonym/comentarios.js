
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
    .setCustomId(`tellonym:comentar:${publicacaoId}`)
    .setTitle('Comentar no Tellonym')
    .addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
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

  const membro = interaction.member;

  const identidade = {
    nome: membro?.displayName || interaction.user.username,
    avatar: membro?.displayAvatarURL?.({
      extension: 'png',
      size: 256,
      forceStatic: true
    }) || interaction.user.displayAvatarURL({
      extension: 'png',
      size: 256,
      forceStatic: true
    })
  };

  const comentario = await registrarComentarioTellonym({
    publicacaoId,
    autorId: interaction.user.id,
    conteudo,
    dadosAutor: identidade
  });

  const canal = await interaction.guild.channels.fetch(
    publicacao.canal_discord_id
  );

  if (!canal || !canal.isTextBased()) {
    throw new Error('O canal da publicação não está disponível.');
  }

  const mensagem = await canal.messages.fetch(
    publicacao.mensagem_discord_id
  );

  let thread = mensagem.thread;

  if (!thread) {
    thread = await mensagem.startThread({
      name: `Comentários • Tellonym #${publicacaoId}`,
      autoArchiveDuration: 1440,
      reason: 'Conversa pública da publicação Tellonym'
    });
  }

  await thread.send({
    content: `**${identidade.nome}** comentou:\n${conteudo}`,
    allowedMentions: {
      parse: []
    }
  });

  // Busca a contagem real depois de registrar o comentário.
  const publicacaoAtualizada = await obterTellonym(publicacaoId);

  if (!publicacaoAtualizada) {
    throw new Error('Não foi possível atualizar a contagem de comentários.');
  }

  const quantidadeAtualizada =
    publicacaoAtualizada.quantidade_comentarios;

  await mensagem.edit({
    components: construirBotoesPublicacao({
      publicacaoId,
      quantidadeComentarios: quantidadeAtualizada,
      configuracao
    })
  });

  return {
    sucesso: true,
    comentarioId: comentario.id,
    quantidadeComentarios: quantidadeAtualizada,
    threadId: thread.id
  };
}
