
import {
  obterConfiguracao,
  salvarConfiguracao
} from '../configuracoes/index.js';

export const CONFIGURACAO_TICKETS_PADRAO = {
  ativo: false,

  canais: {
    categoriaId: null,
    ticketsId: null,
    avaliacoesId: null
  },

  suporte: {
    cargoId: null,
    cargosIds: []
  },

  painel: {
    titulo: 'Central de Atendimento',
    descricao: 'Selecione abaixo o assunto do seu atendimento.',
    cor: '#8B1E3F',
    emoji: '🎫',
    mensagemFinal: 'Escolha uma opção para abrir seu atendimento.',
    mensagemId: null
  },

  assuntos: [
    {
      id: 'suporte',
      nome: 'Suporte',
      descricao: 'Preciso de ajuda.',
      emoji: '🛟',
      ativo: true,
      titulo: 'Atendimento de Suporte',
      mensagem: 'Explique detalhadamente como podemos ajudar.',
      cor: '#8B1E3F'
    },
    {
      id: 'denuncia',
      nome: 'denuncia',
      descricao: 'Quero realizar uma denúncia.',
      emoji: '🚨',
      ativo: true,
      titulo: 'Central de Denúncias',
      mensagem: 'Descreva o ocorrido e apresente as informações disponíveis.',
      cor: '#8B1E3F'
    },
    {
      id: 'sugestao',
      nome: 'Sugestão',
      descricao: 'Quero enviar uma ideia.',
      emoji: '💡',
      ativo: true,
      titulo: 'Envie sua Sugestão',
      mensagem: 'Conte sua ideia para melhorar nossa comunidade.',
      cor: '#8B1E3F'
    },
    {
      id: 'outros',
      nome: 'Outros',
      descricao: 'Outro assunto.',
      emoji: '✨',
      ativo: true,
      titulo: 'Outros Assuntos',
      mensagem: 'Conte como podemos ajudar.',
      cor: '#8B1E3F'
    }
  ],

  atendimento: {
    mencionarSuporte: true,
    permitirAdicionarMembro: true,
    permitirCriarCall: true,
    permitirSalvar: true,
    permitirTransferir: true,
    permitirReabrir: true,
    limitarTicketAberto: true,
    limitePorPessoa: 1,
    nomeComNumero: true
  },

  avaliacao: {
    ativa: true,
    titulo: 'Avalie nosso atendimento',
    descricao: 'Sua opinião é importante para nós!',
    pergunta: 'Como foi sua experiência com o suporte?',
    comentarioAtivo: true,
    comentarioObrigatorio: false,
    textoComentario: 'Deseja deixar um comentário? (Opcional)',
    emojiPreenchido: null,
    emojiContorno: null,
    cor: '#8B1E3F',
    mensagemAgradecimento: 'Obrigada por avaliar nosso atendimento!',
    publicarSemComentario: true,
    mensagemPublicacao: 'AVALIAÇÃO DE ATENDIMENTO'
  },

  transcricao: {
    ativa: true,
    incluirAnexos: true,
    incluirEdicoes: true
  }
};

function copiarPadrao() {
  return JSON.parse(
    JSON.stringify(CONFIGURACAO_TICKETS_PADRAO)
  );
}

function mesclarObjeto(padrao, salvo) {
  if (
    !padrao ||
    typeof padrao !== 'object' ||
    Array.isArray(padrao)
  ) {
    return salvo ?? padrao;
  }

  const resultado = { ...padrao };

  if (
    !salvo ||
    typeof salvo !== 'object' ||
    Array.isArray(salvo)
  ) {
    return resultado;
  }

  for (const chave of Object.keys(padrao)) {
    if (
      padrao[chave] &&
      typeof padrao[chave] === 'object' &&
      !Array.isArray(padrao[chave])
    ) {
      resultado[chave] = mesclarObjeto(
        padrao[chave],
        salvo[chave]
      );
    } else if (salvo[chave] !== undefined) {
      resultado[chave] = salvo[chave];
    }
  }

  return resultado;
}

export function obterCargosSuporteIds(configuracao) {
  const cargos = [
    ...(Array.isArray(configuracao?.suporte?.cargosIds)
      ? configuracao.suporte.cargosIds
      : []),
    configuracao?.suporte?.cargoId
  ];

  return [
    ...new Set(
      cargos.filter(
        cargoId =>
          typeof cargoId === 'string' &&
          cargoId.trim().length > 0
      )
    )
  ];
}

export function membroTemCargoSuporte(
  membro,
  configuracao
) {
  const cargosSuporte = obterCargosSuporteIds(
    configuracao
  );

  if (!membro || cargosSuporte.length === 0) {
    return false;
  }

  return cargosSuporte.some(cargoId =>
    membro.roles.cache.has(cargoId)
  );
}

export function normalizarConfiguracaoTickets(salva) {
  const padrao = copiarPadrao();

  if (!salva || typeof salva !== 'object') {
    return padrao;
  }

  const resultado = mesclarObjeto(padrao, salva);

  resultado.assuntos = Array.isArray(salva.assuntos)
    ? salva.assuntos.slice(0, 25)
    : padrao.assuntos;

  resultado.suporte.cargosIds = Array.isArray(
    salva.suporte?.cargosIds
  )
    ? [...new Set(salva.suporte.cargosIds)]
    : [];

  return resultado;
}

export async function obterConfiguracaoTickets(guildId) {
  const salva = await obterConfiguracao(
    guildId,
    'tickets'
  );

  return normalizarConfiguracaoTickets(salva);
}

export async function salvarConfiguracaoTickets(
  guildId,
  configuracao
) {
  if (!guildId) {
    throw new Error('Servidor não identificado.');
  }

  const normalizada = normalizarConfiguracaoTickets(
    configuracao
  );

  await salvarConfiguracao(
    guildId,
    'tickets',
    normalizada
  );

  return normalizada;
}
