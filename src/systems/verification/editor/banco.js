
import {
  obterConfiguracao,
  salvarConfiguracao
} from '../../configuracoes/index.js';

import { configuracaoPadrao } from './configuracao.js';

const CHAVE = 'painel_verificacao_editor';

export async function obterPainelVerificacao(guildId) {
  const configuracao = await obterConfiguracao(
    guildId,
    CHAVE
  );

  if (!configuracao) {
    return structuredClone(configuracaoPadrao);
  }

  return {
    ...structuredClone(configuracaoPadrao),
    ...configuracao,
    aparencia: {
      ...configuracaoPadrao.aparencia,
      ...configuracao.aparencia
    },
    organizacao: {
      ...configuracaoPadrao.organizacao,
      ...configuracao.organizacao
    },
    textos: {
      ...configuracaoPadrao.textos,
      ...configuracao.textos
    },
    botoes: {
      ...configuracaoPadrao.botoes,
      ...configuracao.botoes
    },
    recursos: {
      ...configuracaoPadrao.recursos,
      ...configuracao.recursos
    },
    publicacao: {
      ...configuracaoPadrao.publicacao,
      ...configuracao.publicacao
    }
  };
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

  const atualizada = {
    ...configuracao,
    atualizadoEm: new Date().toISOString()
  };

  await salvarConfiguracao(
    guildId,
    CHAVE,
    atualizada
  );

  return atualizada;
}
