
import {
  obterConfiguracaoTellonym,
  salvarConfiguracaoTellonym
} from './banco.js';

export const configuracaoTellonymPadrao = {
  ativo: false,

  canalPainelId: null,
  canalPublicacoesId: null,

  painel: {
    mensagemId: null,
    titulo: '🩸 TELLONYM',
    descricao:
      'Envie mensagens para outras pessoas do servidor, anonimamente ou revelando sua identidade.',
    textoBotao: 'Enviar Tellonym',
    cor: '#781D35'
  },

  visual: {
    largura: 1100,
    altura: 430,
    corFundo: '#10090D',
    corBorda: '#8F1838',
    corDetalhes: '#C52B50',
    corTexto: '#F5E9ED',
    corTextoSecundario: '#B99DA8',
    coroaAtivada: false
  },

  divisoria: {
    ativada: true,
    imagemUrl: null
  },

  envio: {
    permitirAnonimo: true,
    permitirIdentificacao: true,
    permitirSemDestinatario: true,
    limiteDestinatarios: 5,
    limiteCaracteres: 1000
  },

  comentarios: {
    ativados: true,
    textoBotao: 'Comentários',
    textoBotaoComentar: 'Comentar',
    emojiBotaoComentar: '💬',
    textoBotaoVer: 'Ver comentários',
    emojiBotaoVer: '🩸',
    permitirTodos: true,
    limiteCaracteres: 1000
  }
};

export async function obterConfiguracaoCompletaTellonym(guildId) {
  const salva = await obterConfiguracaoTellonym(guildId);

  return {
    ...configuracaoTellonymPadrao,
    ...salva,

    painel: {
      ...configuracaoTellonymPadrao.painel,
      ...(salva.painel || {})
    },

    visual: {
      ...configuracaoTellonymPadrao.visual,
      ...(salva.visual || {})
    },

    divisoria: {
      ...configuracaoTellonymPadrao.divisoria,
      ...(salva.divisoria || {})
    },

    envio: {
      ...configuracaoTellonymPadrao.envio,
      ...(salva.envio || {})
    },

    comentarios: {
      ...configuracaoTellonymPadrao.comentarios,
      ...(salva.comentarios || {})
    }
  };
}

export async function atualizarConfiguracaoTellonym(
  guildId,
  alteracoes
) {
  const atual = await obterConfiguracaoCompletaTellonym(guildId);

  const nova = {
    ...atual,
    ...alteracoes,

    painel: {
      ...atual.painel,
      ...(alteracoes.painel || {})
    },

    visual: {
      ...atual.visual,
      ...(alteracoes.visual || {})
    },

    divisoria: {
      ...atual.divisoria,
      ...(alteracoes.divisoria || {})
    },

    envio: {
      ...atual.envio,
      ...(alteracoes.envio || {})
    },

    comentarios: {
      ...atual.comentarios,
      ...(alteracoes.comentarios || {})
    }
  };

  await salvarConfiguracaoTellonym(guildId, nova);

  return nova;
}
