import { randomUUID } from 'node:crypto';

import {
  salvarConfiguracao,
  obterConfiguracao
} from '../configuracoes/index.js';

import {
  criarConfiguracaoPainelPadrao,
  normalizarConfiguracaoPainel
} from './configuracao.js';

function chaveRascunho(ownerId, namespace = 'principal') {
  if (namespace === 'principal') {
    return `painel:rascunho:${ownerId}`;
  }

  return `painel:rascunho:${namespace}:${ownerId}`;
}

export async function obterRascunhoPainel(
  guildId,
  ownerId,
  namespace = 'principal'
) {
  const salvo = await obterConfiguracao(
    guildId,
    chaveRascunho(ownerId, namespace)
  );

  if (!salvo) {
    return criarRascunhoPainel(guildId, ownerId, namespace);
  }

  return normalizarConfiguracaoPainel({
    ...salvo,
    guildId,
    ownerId,
    namespace
  });
}

export async function criarRascunhoPainel(
  guildId,
  ownerId,
  namespace = 'principal'
) {
  const configuracao = {
    ...criarConfiguracaoPainelPadrao(guildId, ownerId),
    namespace
  };

  await salvarRascunhoPainel(configuracao);

  return configuracao;
}

/**
 * Aceita as duas formas:
 * salvarRascunhoPainel(configuracao)
 * salvarRascunhoPainel(guildId, ownerId, configuracao)
 */
export async function salvarRascunhoPainel(
  configuracaoOuGuildId,
  ownerId,
  dados
) {
  let configuracao;

  if (
    typeof configuracaoOuGuildId === 'string' &&
    typeof ownerId === 'string' &&
    dados &&
    typeof dados === 'object'
  ) {
    configuracao = {
      ...dados,
      guildId: configuracaoOuGuildId,
      ownerId
    };
  } else {
    configuracao = configuracaoOuGuildId;
  }

  if (!configuracao?.guildId || !configuracao?.ownerId) {
    throw new Error('Dados do painel incompletos.');
  }

  const namespace = configuracao.namespace || 'principal';

  const normalizada = normalizarConfiguracaoPainel({
    ...configuracao,
    namespace
  });

  normalizada.namespace = namespace;
  normalizada.atualizadoEm = new Date().toISOString();

  await salvarConfiguracao(
    normalizada.guildId,
    chaveRascunho(normalizada.ownerId, namespace),
    normalizada
  );

  return normalizada;
}
export async function adicionarElementoPainel(
  configuracao,
  tipo,
  dados = {}
) {
  const permitidos = [
    'texto',
    'imagem',
    'separador',
    'botao',
    'botao_acao',
    'galeria'
  ];

  if (!permitidos.includes(tipo)) {
    throw new Error('Tipo de elemento não permitido.');
  }

  if (tipo === 'botao_acao') {
    if (
      typeof dados.acao !== 'string' ||
      !/^[a-zA-Z0-9:_-]{1,80}$/.test(dados.acao)
    ) {
      throw new Error('A ação interna do botão é inválida.');
    }

    if (
      typeof dados.texto !== 'string' ||
      !dados.texto.trim()
    ) {
      throw new Error('O botão precisa ter um texto.');
    }
  }

  const painel = normalizarConfiguracaoPainel(configuracao);

  const elemento = {
    id: randomUUID(),
    tipo,
    ativo: true,
    ...dados
  };

  painel.elementos.push(elemento);

  return salvarRascunhoPainel(painel);
}

export async function editarElementoPainel(
  configuracao,
  elementoId,
  alteracoes = {}
) {
  const painel = normalizarConfiguracaoPainel(configuracao);

  const indice = painel.elementos.findIndex(
    elemento => elemento.id === elementoId
  );

  if (indice === -1) {
    throw new Error('Elemento não encontrado.');
  }

  const elementoAtual = painel.elementos[indice];

  painel.elementos[indice] = {
    ...elementoAtual,
    ...alteracoes,
    id: elementoAtual.id,
    tipo: elementoAtual.tipo
  };

  return salvarRascunhoPainel(painel);
}

export async function removerElementoPainel(
  configuracao,
  elementoId
) {
  const painel = normalizarConfiguracaoPainel(configuracao);

  painel.elementos = painel.elementos.filter(
    elemento => elemento.id !== elementoId
  );

  return salvarRascunhoPainel(painel);
}

export async function reorganizarElementosPainel(
  configuracao,
  ordemIds
) {
  const painel = normalizarConfiguracaoPainel(configuracao);

  if (!Array.isArray(ordemIds)) {
    throw new Error('A ordem dos elementos é inválida.');
  }

  const elementos = new Map(
    painel.elementos.map(elemento => [elemento.id, elemento])
  );

  if (
    ordemIds.length !== painel.elementos.length ||
    new Set(ordemIds).size !== ordemIds.length ||
    ordemIds.some(id => !elementos.has(id))
  ) {
    throw new Error('A nova ordem dos elementos é inválida.');
  }

  painel.elementos = ordemIds.map(
    id => elementos.get(id)
  );

  return salvarRascunhoPainel(painel);
}

export async function atualizarAparenciaPainel(
  configuracao,
  alteracoes = {}
) {
  const painel = normalizarConfiguracaoPainel(configuracao);

  painel.aparencia = {
    ...painel.aparencia,
    ...alteracoes
  };

  return salvarRascunhoPainel(painel);
}

export async function atualizarOrganizacaoPainel(
  configuracao,
  alteracoes = {}
) {
  const painel = normalizarConfiguracaoPainel(configuracao);

  painel.organizacao = {
    ...painel.organizacao,
    ...alteracoes
  };

  return salvarRascunhoPainel(painel);
}

export async function alterarFormatoPainel(
  configuracao,
  formato
) {
  if (!['embed', 'container'].includes(formato)) {
    throw new Error('Formato de painel inválido.');
  }

  const painel = normalizarConfiguracaoPainel(configuracao);

  painel.formato = formato;

  return salvarRascunhoPainel(painel);
}