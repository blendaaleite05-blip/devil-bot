
import {
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';

export async function criarThreadTicket({
  guild,
  canalPaiId,
  numero,
  nomeSolicitante,
  solicitanteId,
  cargoSuporteId,
  cargosSuporteIds = []
}) {
  const canalPai = await guild.channels.fetch(canalPaiId);

  if (!canalPai || canalPai.type !== ChannelType.GuildText) {
    throw new Error(
      'O canal configurado para os tickets não é um canal de texto válido.'
    );
  }

  const cargosIds = [
    ...new Set([
      ...(Array.isArray(cargosSuporteIds)
        ? cargosSuporteIds
        : []),
      cargoSuporteId
    ].filter(Boolean))
  ];

  if (cargosIds.length === 0) {
    throw new Error('Nenhum cargo de suporte foi configurado.');
  }

  const cargosValidos = [];

  for (const cargoId of cargosIds) {
    const cargo = await guild.roles.fetch(cargoId)
      .catch(() => null);

    if (cargo && !cargo.managed) {
      cargosValidos.push(cargo.id);
    }
  }

  if (cargosValidos.length === 0) {
    throw new Error(
      'Nenhum dos cargos de suporte configurados foi encontrado.'
    );
  }

  const botMembro = guild.members.me
    ?? await guild.members.fetchMe();

  const permissoes = canalPai.permissionsFor(botMembro);

  const permissoesNecessarias = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.CreatePrivateThreads,
    PermissionFlagsBits.SendMessagesInThreads,
    PermissionFlagsBits.ManageThreads
  ];

  const faltando = permissoesNecessarias.filter(
    permissao => !permissoes?.has(permissao)
  );

  if (faltando.length > 0) {
    throw new Error(
      'O DEVIL BOT não possui todas as permissões necessárias no canal de tickets.'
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

    const proprietariaId = process.env.OWNER_ID;

    if (
      proprietariaId &&
      proprietariaId !== solicitanteId
    ) {
      const proprietaria = await guild.members.fetch(
        proprietariaId
      ).catch(() => null);

      if (proprietaria) {
        await thread.members.add(proprietaria.id);
      }
    }

    const membros = await guild.members.fetch();

    const equipeSuporte = membros.filter(membro =>
      cargosValidos.some(cargoId =>
        membro.roles.cache.has(cargoId)
      )
    );

    const falhas = [];

    for (const membro of equipeSuporte.values()) {
      if (
        membro.id === solicitanteId ||
        membro.id === proprietariaId
      ) {
        continue;
      }

      try {
        await thread.members.add(membro.id);
      } catch (erro) {
        falhas.push({
          usuarioId: membro.id,
          erro: erro.message
        });
      }
    }

    if (falhas.length > 0) {
      console.error(
        `Falha ao adicionar ${falhas.length} membro(s) de suporte ao ticket ${numero}:`,
        falhas
      );
    }

    return thread;

  } catch (erro) {
    await thread.delete(
      'Não foi possível configurar os participantes do ticket.'
    ).catch(() => {});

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
