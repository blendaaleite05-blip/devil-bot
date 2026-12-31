
import {
  gerarCodigo,
  revogarCodigo
} from '../systems/verification/codigo.js';

import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

export const nome = 'codigo';

export async function executar(message, argumentos = []) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para gerar códigos.'
    );
  }

  const usosTexto = argumentos[0] ?? '1';
  const validadeTexto = argumentos[1] ?? '7';

  const usosMaximos = Number(usosTexto);

  const validadeDias =
    validadeTexto.toLowerCase() === 'permanente'
      ? null
      : Number(validadeTexto);

  if (
    !Number.isInteger(usosMaximos) ||
    usosMaximos < 1 ||
    usosMaximos > 1000
  ) {
    return message.reply(
      'Informe uma quantidade de usos entre 1 e 1000.'
    );
  }

  if (
    validadeDias !== null &&
    (
      !Number.isInteger(validadeDias) ||
      validadeDias < 1 ||
      validadeDias > 365
    )
  ) {
    return message.reply(
      'A validade deve ser de 1 a 365 dias ou use "permanente".'
    );
  }

  let resultado;

  try {
    resultado = await gerarCodigo(
      message.guild.id,
      usosMaximos,
      validadeDias
    );

    await message.author.send({
      embeds: [{
        color: 0x8B1E3F,
        title: 'DEVIL BOT — Código de acesso',
        description:
          `Código gerado para o servidor **${message.guild.name}**.`,
        fields: [
          {
            name: 'Código',
            value: `\`${resultado.codigo}\``
          },
          {
            name: 'ID do código',
            value: `\`${resultado.id}\``
          },
          {
            name: 'Usos máximos',
            value: String(resultado.usosMaximos),
            inline: true
          },
          {
            name: 'Validade',
            value: validadeDias === null
              ? 'Permanente'
              : `${validadeDias} dia(s)`,
            inline: true
          }
        ],
        footer: {
          text: 'Mantenha este código em segurança.'
        },
        timestamp: new Date().toISOString()
      }]
    });

    await message.reply(
      'Código gerado e enviado para sua mensagem privada.'
    );

  } catch (erro) {
    console.error('Erro ao gerar ou enviar código:', erro);

    if (resultado?.id) {
      try {
        await revogarCodigo(
          resultado.id,
          message.guild.id
        );
      } catch (erroRevogacao) {
        console.error(
          'Erro ao revogar código não enviado:',
          erroRevogacao
        );
      }
    }

    if (erro.code === 23505) {
      return message.reply(
        'Não foi possível gerar um código exclusivo. Tente novamente.'
      );
    }

    if (erro.code === 50007) {
      return message.reply(
        'Não consegui enviar sua mensagem privada. O código foi revogado automaticamente. Ative suas mensagens diretas e tente novamente.'
      );
    }

    await message.reply(
      resultado
        ? 'O envio falhou e o código foi revogado automaticamente. Tente novamente.'
        : 'Ocorreu um erro ao gerar o código. Confira os registros do bot.'
    );
  }
}
