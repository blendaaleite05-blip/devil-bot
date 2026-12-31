
import {
  obterConfiguracao,
  salvarConfiguracao
} from '../../configuracoes/index.js';

import { configuracaoPadrao } from './configuracao.js';

const CHAVE = 'painel_verificacao_editor';

function mesclarConfiguracoes(padrao, salva) {
  const resultado = { ...padrao };

  for (const chave of Object.keys(salva || {})) {
    const valorPadrao = padrao?.[chave];
    const valorSalvo = salva[chave];

    if (
      valorPadrao &&
      valorSalvo &&
      typeof valorPadrao === 'object' &&
      typeof valorSalvo === 'object' &&
      !Array.isArray(valorPadrao) &&
      !Array.isArray(valorSalvo)
    ) {
      resultado[chave] = mesclarConfiguracoes(
        valorPadrao,
        valorSalvo
      );
    } else {
      resultado[chave] = valorSalvo;
    }
  }

  return resultado;
}

export async function obterPainelVerificacao(guildId) {
  if (!guildId) {
    throw new Error('Servidor não informado.');
  }

  const configuracao = await obterConfiguracao(
    guildId,
    CHAVE
  );

  if (!configuracao) {
    return structuredClone(configuracaoPadrao);
  }

  return mesclarConfiguracoes(
    structuredClone(configuracaoPadrao),
    configuracao
  );
}

export async function salvarRascunhoPainel(
  guildId,
  configuracao
) {
  if (!guildId || !configuracao) {
    throw new Error(
      'Servidor ou configuração não informado.'
    );
  }

  const atualizada = mesclarConfiguracoes(
    structuredClone(configuracaoPadrao),
    configuracao
  );

  atualizada.atualizadoEm = new Date().toISOString();

  await salvarConfiguracao(
    guildId,
    CHAVE,
    atualizada
  );

  return atualizada;
}
