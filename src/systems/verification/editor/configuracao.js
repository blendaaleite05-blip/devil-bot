
export const configuracaoPadrao = {
  formato: 'container',

  aparencia: {
    titulo: 'DIABAS — Acesso ao servidor',
    descricao:
      'Para entrar no DIABAS, escolha uma das opções abaixo e conclua sua verificação.',
    cor: '#8B1E3F',

    autor: {
      ativo: false,
      nome: 'DIABAS',
      icone: null
    },

    banner: null,
    thumbnail: null,
    imagem: null,

    rodape: {
      ativo: true,
      texto: 'DIABAS • Verificação de acesso',
      icone: null
    }
  },

  organizacao: {
    separadorGrande: true,
    separadorPequeno: true,
    mostrarTitulo: true,
    mostrarDescricao: true
  },

  textos: {
    indicacao: {
      titulo: 'Entrar por indicação',
      descricao:
        'Escolha uma pessoa que já tenha acesso liberado ao DIABAS. Ela precisará autorizar sua entrada.'
    },

    codigo: {
      titulo: 'Entrar com código',
      descricao:
        'Utilize um código de acesso válido para liberar sua entrada.'
    }
  },

  botoes: {
    indicacao: {
      ativo: true,
      texto: 'Solicitar indicação',
      emoji: null,
      estilo: 'primary'
    },

    codigo: {
      ativo: true,
      texto: 'Usar código',
      emoji: null,
      estilo: 'secondary'
    }
  },

  recursos: {
    permitirIndicacao: true,
    permitirCodigo: true
  },

  publicacao: {
    canalId: null,
    mensagemId: null,
    guildId: null,
    linkMensagem: null
  },

  atualizadoEm: null
};
