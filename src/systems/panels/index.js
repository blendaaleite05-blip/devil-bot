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