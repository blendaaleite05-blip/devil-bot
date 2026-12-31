
export function obterIdentidadeServidor(membro) {
  if (!membro) {
    throw new Error('Não foi possível identificar o membro.');
  }

  const usuario = membro.user || membro;

  const nome = membro.displayName || usuario.globalName || usuario.username || 'Membro';

  const avatar =
    membro.displayAvatarURL?.({
      extension: 'png',
      size: 256,
      forceStatic: true
    }) ||
    usuario.displayAvatarURL?.({
      extension: 'png',
      size: 256,
      forceStatic: true
    }) ||
    null;

  return {
    id: usuario.id,
    nome,
    arroba: `@${usuario.username || 'membro'}`,
    avatar
  };
}

export function obterIdentidadeAnonima() {
  return {
    nome: 'Anônimo',
    arroba: '@anonimo',
    avatar: null
  };
}

export function obterIdentidadesDestinatarios(membros) {
  if (!Array.isArray(membros)) {
    return [];
  }

  return membros.slice(0, 5).map(membro => {
    return obterIdentidadeServidor(membro);
  });
}

export function obterIdentidadeAutor(membro, anonimo) {
  if (anonimo) {
    return obterIdentidadeAnonima();
  }

  return obterIdentidadeServidor(membro);
}
