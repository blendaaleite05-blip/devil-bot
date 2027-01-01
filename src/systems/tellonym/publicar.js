
import { AttachmentBuilder } from 'discord.js';

import { banco } from '../../database/conexao.js';

import {
  registrarTellonym,
  obterDivisoriaTellonym
} from './banco.js';

import {
  gerarImagemTellonym
} from './imagem.js';

import {
  construirBotoesPublicacao
} from './componentes.js';

export async function publicarTellonym({
  guild,
  autorMembro,
  anonimo,
  conteudo,
  destinatarios,
  configuracao
}) {
  if (!guild) {
    throw new Error('Servidor não encontrado.');
  }

  if (!configuracao.canalPublicacoesId) {
    throw new Error('O canal de publicações ainda não foi configurado.');
  }

  const canal = await guild.channels.fetch(
    configuracao.canalPublicacoesId
  );

  if (!canal || !canal.isTextBased() || !canal.send) {
    throw new Error('O canal de publicações não é válido.');
  }

  const autorId = autorMembro.id;

  const identidadeAutor = {
    nome: autorMembro.displayName,
    arroba: `@${autorMembro.user.username}`,
    avatar: autorMembro.displayAvatarURL({
      extension: 'png',
      size: 256,
      forceStatic: true
    })
  };

  const identidadePublica = anonimo
    ? {
        nome: 'Anônimo',
        arroba: '@anonimo',
        avatar: null
      }
    : identidadeAutor;

  const destinatariosSalvos = destinatarios.map(membro => ({
    id: membro.id,
    nome: membro.displayName,
    avatar: membro.displayAvatarURL({
      extension: 'png',
      size: 256,
      forceStatic: true
    })
  }));

  const imagem = await gerarImagemTellonym({
    configuracao,
    conteudo,
    anonimo,
    autor: identidadePublica,
    destinatarios: destinatariosSalvos
  });

  const publicacao = await registrarTellonym({
    guildId: guild.id,
    autorId,
    anonimo,
    conteudo,
    destinatarios: destinatariosSalvos,
    dadosAutor: identidadeAutor,
    canalDiscordId: canal.id
  });

  let mensagemPublicacao = null;

  try {
    const arquivo = new AttachmentBuilder(imagem, {
      name: `tellonym-${publicacao.id}.png`
    });

    const botoes = construirBotoesPublicacao({
      publicacaoId: publicacao.id,
      quantidadeComentarios: 0,
      configuracao
    });

    mensagemPublicacao = await canal.send({
      files: [arquivo],
      components: botoes,
      allowedMentions: {
        parse: []
      }
    });

    await banco.query(
      `UPDATE tellonym_publicacoes
       SET mensagem_discord_id = $1
       WHERE id = $2`,
      [mensagemPublicacao.id, publicacao.id]
    );

  } catch (erro) {
    if (mensagemPublicacao) {
      await mensagemPublicacao.delete().catch(() => {});
    }

    await banco.query(
      `DELETE FROM tellonym_publicacoes
       WHERE id = $1`,
      [publicacao.id]
    ).catch(() => {});

    throw erro;
  }

  if (configuracao.divisoria?.ativada) {
    try {
      const divisoria = await obterDivisoriaTellonym(guild.id);

      if (divisoria?.imagem) {
        const arquivoDivisoria = new AttachmentBuilder(
          divisoria.imagem,
          {
            name: divisoria.nome_arquivo || 'tellonym-barrinha.png'
          }
        );

        await canal.send({
          files: [arquivoDivisoria],
          allowedMentions: {
            parse: []
          }
        });
      }
    } catch (erro) {
      console.error(
        'A publicação foi enviada, mas houve um erro ao enviar a barrinha ornamental:',
        erro
      );
    }
  }

  return {
    sucesso: true,
    publicacaoId: publicacao.id,
    mensagemId: mensagemPublicacao.id,
    canalId: canal.id
  };
}
