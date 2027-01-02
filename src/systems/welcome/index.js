
import {
  obterConfiguracao,
  salvarConfiguracao
} from '../configuracoes/index.js';

const MENSAGENS_PADRAO = [
  'A porta se abriu. {usuario} acaba de entrar em {servidor}. Cuidado com o que encontra por aqui.',
  'Nem todo mundo sai ileso dessa história. {usuario} agora faz parte de {servidor}.',
  'Uma nova presença foi registrada em {servidor}: {usuario}.',
  'As aparências enganam. {usuario} atravessou a porta e chegou a {servidor}.',
  'A história acaba de ganhar mais um personagem: {usuario}.',
  'Tem algo diferente no ar... {usuario} acabou de chegar a {servidor}.',
  'Mais uma pessoa entrou no jogo. Que comece a história, {usuario}.',
  'A noite ainda reserva surpresas. {usuario} agora está em {servidor}.'
];

export function configuracaoWelcomePadrao() {
  return {
    ativo: false,
    canalId: null,
    tempoApagar: 60,
    aleatorio: true,
    evitarRepeticao: true,
    ultimaMensagemId: null,
    mensagens: MENSAGENS_PADRAO.map((texto, indice) => ({
      id: String(indice + 1),
      texto,
      ativa: true
    }))
  };
}

export async function obterConfiguracaoWelcome(guildId) {
  const salva = await obterConfiguracao(guildId, 'welcome');
  const padrao = configuracaoWelcomePadrao();

  if (!salva || typeof salva !== 'object') {
    return padrao;
  }

  return {
    ...padrao,
    ...salva,
    tempoApagar: Number.isFinite(Number(salva.tempoApagar))
      ? Math.max(1, Math.min(86400, Math.floor(Number(salva.tempoApagar))))
      : padrao.tempoApagar,
    mensagens: Array.isArray(salva.mensagens)
      ? salva.mensagens
      : padrao.mensagens
  };
}

export async function salvarConfiguracaoWelcome(guildId, configuracao) {
  if (!guildId) {
    throw new Error('Servidor não identificado.');
  }

  await salvarConfiguracao(
    guildId,
    'welcome',
    configuracao
  );

  return configuracao;
}

export async function enviarMensagemEntrada(guild, membro) {
  if (!guild || !membro) return null;

  const configuracao = await obterConfiguracaoWelcome(guild.id);

  if (!configuracao.ativo || !configuracao.canalId) {
    return null;
  }

  const canal = await guild.channels.fetch(
    configuracao.canalId
  ).catch(() => null);

  if (!canal || !canal.isTextBased() || !canal.isSendable()) {
    console.error(
      'Canal de entrada não encontrado ou indisponível.'
    );
    return null;
  }

  const mensagensAtivas = configuracao.mensagens.filter(
    mensagem =>
      mensagem.ativa === true &&
      typeof mensagem.texto === 'string' &&
      mensagem.texto.trim().length > 0
  );

  if (mensagensAtivas.length === 0) {
    return null;
  }

  let mensagemEscolhida;

  if (configuracao.aleatorio) {
    let opcoes = mensagensAtivas;

    if (
      configuracao.evitarRepeticao &&
      mensagensAtivas.length > 1 &&
      configuracao.ultimaMensagemId
    ) {
      opcoes = mensagensAtivas.filter(
        mensagem =>
          mensagem.id !== configuracao.ultimaMensagemId
      );
    }

    mensagemEscolhida =
      opcoes[Math.floor(Math.random() * opcoes.length)];
  } else {
    mensagemEscolhida = mensagensAtivas[0];
  }

  const texto = mensagemEscolhida.texto
    .replaceAll('{usuario}', `<@${membro.id}>`)
    .replaceAll('{servidor}', guild.name);

  const enviada = await canal.send({
    content: texto,
    allowedMentions: {
      users: [membro.id]
    }
  });

  configuracao.ultimaMensagemId = mensagemEscolhida.id;

  await salvarConfiguracaoWelcome(
    guild.id,
    configuracao
  );

  const tempoApagar = configuracao.tempoApagar * 1000;

  setTimeout(async () => {
    await enviada.delete().catch(() => {});
  }, tempoApagar);

  return enviada;
}
