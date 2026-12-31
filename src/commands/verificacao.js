
import { verificarProprietariaMensagem } from '../utils/permissoes.js';
import { obterPainelVerificacao } from '../sistemas/verificação/editor/banco.js';

export const nome = 'verificacao';

export async function executar(message) {
  if (!verificarProprietariaMensagem(message)) {
    return message.reply('Você não tem autorização para usar esse comando.');
  }

  const configuracao = await obterPainelVerificacao(
    message.guild.id
  );

  const resumo = [
    '**EDITOR DO PAINEL DE VERIFICAÇÃO**',
    '',
    `Formato: ${configuracao.formato}`,
    `Título: ${configuracao.aparencia.titulo}`,
    `Cor: ${configuracao.aparencia.cor}`,
    '',
    `Indicação: ${configuracao.recursos.permitirIndicacao ? 'Ativada' : 'Desativada'}`,
    `Código: ${configuracao.recursos.permitirCodigo ? 'Ativado' : 'Desativado'}`,
    '',
    'O editor está preparado para receber as opções de personalização.'
  ].join('\n');

  await message.reply(resumo);
}
