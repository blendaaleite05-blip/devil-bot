
export function criarConfiguracaoPainelPadrao(guildId, ownerId) {
  return {
    versao: 1,

    guildId,
    ownerId,

    formato: 'container',

    aparencia: {
      titulo: '',
      descricao: '',
      cor: '#8B1E3F',

      autor: {
        ativo: false,
        nome: '',
        icone: null
      },

      banner: null,
      thumbnail: null,

      rodape: {
        ativo: false,
        texto: '',
        icone: null
      }
    },

    organizacao: {
      separadorGrande: true,
      separadorPequeno: false
    },

    elementos: [],

    publicacao: {
      canalId: null,
      mensagemId: null,
      guildId: null,
      linkMensagem: null,
      publicado: false
    },

    criadoEm: new Date().toISOString(),
    atualizadoEm: new Date().toISOString()
  };
}

export function normalizarConfiguracaoPainel(configuracao) {
  const padrao = criarConfiguracaoPainelPadrao(
    configuracao?.guildId ?? null,
    configuracao?.ownerId ?? null
  );

  if (!configuracao || typeof configuracao !== 'object') {
    return padrao;
  }

  return {
    ...padrao,
    ...configuracao,

    aparencia: {
      ...padrao.aparencia,
      ...(configuracao.aparencia || {}),

      autor: {
        ...padrao.aparencia.autor,
        ...(configuracao.aparencia?.autor || {})
      },

      rodape: {
        ...padrao.aparencia.rodape,
        ...(configuracao.aparencia?.rodape || {})
      }
    },

    organizacao: {
      ...padrao.organizacao,
      ...(configuracao.organizacao || {})
    },

    elementos: Array.isArray(configuracao.elementos)
      ? configuracao.elementos
      : [],

    publicacao: {
      ...padrao.publicacao,
      ...(configuracao.publicacao || {})
    }
  };
}
