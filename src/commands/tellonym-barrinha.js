
import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  salvarDivisoriaTellonym,
  removerDivisoriaTellonym
} from '../systems/tellonym/banco.js';

import {
  atualizarConfiguracaoTellonym
} from '../systems/tellonym/configuracao.js';

export const nome = 'tellonym-barrinha';

const TAMANHO_MAXIMO = 8 * 1024 * 1024;

const FORMATOS_PERMITIDOS = [
  'image/png',
  'image/jpeg',
  'image/webp'
];

export async function executar(message, argumentos = []) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para alterar a barrinha do Tellonym.'
    );
  }

  const acao = argumentos[0]?.toLowerCase();

  try {
    if (acao === 'remover') {
      await removerDivisoriaTellonym(message.guild.id);

      await atualizarConfiguracaoTellonym(
        message.guild.id,
        {
          divisoria: {
            ativada: false,
            imagemUrl: null
          }
        }
      );

      await message.reply(
        'A barrinha ornamental foi removida. As publicações não terão mais essa imagem divisória.'
      );

      return;
    }

    const anexo = message.attachments.first();

    if (!anexo) {
      await message.reply(
        'Anexe a imagem da barrinha nesta mesma mensagem e envie `d!tellonym-barrinha`.'
      );

      return;
    }

    const contentType = anexo.contentType?.split(';')[0]?.toLowerCase();

    if (!FORMATOS_PERMITIDOS.includes(contentType)) {
      await message.reply(
        'Formato não permitido. Envie uma imagem PNG, JPG ou WEBP.'
      );

      return;
    }

    if (anexo.size > TAMANHO_MAXIMO) {
      await message.reply(
        'A imagem é muito grande. O limite é de 8 MB.'
      );

      return;
    }

    const resposta = await fetch(anexo.url);

    if (!resposta.ok) {
      throw new Error('Não foi possível baixar a imagem enviada.');
    }

    const imagem = Buffer.from(await resposta.arrayBuffer());

    if (!imagem.length || imagem.length > TAMANHO_MAXIMO) {
      await message.reply(
        'A imagem está vazia ou ultrapassa o limite de 8 MB.'
      );

      return;
    }

    await salvarDivisoriaTellonym({
      guildId: message.guild.id,
      imagem,
      contentType,
      nomeArquivo: anexo.name || 'tellonym-barrinha'
    });

    await atualizarConfiguracaoTellonym(
      message.guild.id,
      {
        divisoria: {
          ativada: true,
          imagemUrl: null
        }
      }
    );

    await message.reply(
      '🩸 Barrinha ornamental salva com sucesso! A imagem está guardada permanentemente no banco de dados e poderá ser substituída enviando outra.'
    );

  } catch (erro) {
    console.error('Erro ao configurar a barrinha do Tellonym:', erro);

    await message.reply(
      'Não foi possível salvar a barrinha. Tente novamente.'
    );
  }
}
