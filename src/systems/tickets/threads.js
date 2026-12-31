import { ChannelType } from 'discord.js';

export async function criarThreadTicket({
  guild,
  canalPaiId,
  numero,
  nomeSolicitante,
  solicitanteId
}) {
  const canalPai = await guild.channels.fetch(canalPaiId);

  if (!canalPai || canalPai.type !== ChannelType.GuildText) {
    throw new Error(
      'O canal configurado para os tickets não é um canal de texto válido.'
    );
  }

  const nomeLimpo = String(nomeSolicitante)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70) || 'membro';

  const nomeThread = `${String(numero).padStart(3, '0')}・${nomeLimpo}`;

  const thread = await canalPai.threads.create({
    name: nomeThread,
    type: ChannelType.PrivateThread,
    autoArchiveDuration: 1440,
    invitable: false,
    reason: `Abertura do ticket ${numero}`
  });

  try {
    await thread.members.add(solicitanteId);

    return thread;
  } catch (erro) {
    try {
      await thread.delete(
        'Não foi possível adicionar o solicitante ao ticket.'
      );
    } catch {}

    throw erro;
  }
}

export async function adicionarMembroThread(
  thread,
  usuarioId
) {
  if (!thread || !thread.isThread()) {
    throw new Error('O tópico do ticket não foi encontrado.');
  }

  const membro = await thread.guild.members.fetch(usuarioId);

  if (!membro) {
    throw new Error('O membro selecionado não foi encontrado.');
  }

  await thread.members.add(usuarioId);

  return membro;
}

export async function removerMembroThread(
  thread,
  usuarioId
) {
  if (!thread || !thread.isThread()) {
    throw new Error('O tópico do ticket não foi encontrado.');
  }

  await thread.members.remove(usuarioId);

  return true;
}

export async function buscarThreadTicket(
  guild,
  threadId
) {
  const canal = await guild.channels.fetch(threadId)
    .catch(() => null);

  if (!canal || !canal.isThread()) {
    return null;
  }

  return canal;
}

export async function arquivarThreadTicket(thread) {
  if (!thread || !thread.isThread()) {
    throw new Error('O tópico do ticket não foi encontrado.');
  }

  if (thread.archived) {
    return true;
  }

  await thread.setArchived(
    true,
    'Ticket encerrado.'
  );

  return true;
}

export async function reabrirThreadTicket(thread) {
  if (!thread || !thread.isThread()) {
    throw new Error('O tópico do ticket não foi encontrado.');
  }

  if (!thread.archived) {
    return true;
  }

  await thread.setArchived(
    false,
    'Ticket reaberto.'
  );

  return true;
}