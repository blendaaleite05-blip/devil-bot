
import {
  obterConfiguracaoVIP,
  salvarConfiguracaoVIP
} from './consultas.js';

import {
  obterDiasRestantesVIP,
  obterDataExpiracaoVIP
} from './tempo.js';

import { renderizarPainel } from '../panels/renderizar.js';

const CHAVE_MODELO = 'painel_vip_modelo';

export function criarModeloPainelVIP() {
  return {
    formato: 'container',

    aparencia: {
      titulo: 'DIABAS — CENTRAL VIP',
      descricao:
        'Seu espaço, suas regras.\nGerencie seus benefícios e personalize sua experiência.',
      cor: '#8B1E3F',

      autor: {
        ativo: false,
        nome: '',
        icone: null
      },

      banner: null,
      thumbnail: null,

      rodape: {
        ativo: true,
        texto: 'DIABAS • SEU VIP, SUAS REGRAS',
        icone: null
      }
    },

    organizacao: {
      separadorGrande: true,
      separadorPequeno: false
    },

    elementos: [
      {
        id: 'vip_info',
        tipo: 'texto',
        ativo: true,
        conteudo:
          '**MEMBRO VIP**\n{membro}\n\n' +
          '**SEU PLANO**\n{plano}\n\n' +
          '**TEMPO RESTANTE**\n{tempo}\n\n' +
          '**EXPIRAÇÃO**\n{expiracao}\n\n' +
          '**SEUS RECURSOS**\n' +
          'Cargo de amigos: {cargo}\n' +
          'Call exclusiva: {call}'
      },
      {
        id: 'vip_criar_cargo',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Criar cargo de amigos',
        emoji: '🛡️',
        acao: 'vip:gerenciar:cargo'
      },
      {
        id: 'vip_criar_call',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Criar call',
        emoji: '🎙️',
        acao: 'vip:gerenciar:call'
      },
      {
        id: 'vip_emoji',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Adicionar emoji ao cargo',
        emoji: '✨',
        acao: 'vip:gerenciar:emoji'
      },
      {
        id: 'vip_cor',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Definir cor do cargo',
        emoji: '🎨',
        acao: 'vip:gerenciar:cor'
      },
      {
        id: 'vip_renomear_cargo',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Renomear cargo',
        emoji: '✏️',
        acao: 'vip:gerenciar:renomear:cargo'
      },
      {
        id: 'vip_renomear_call',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Renomear call',
        emoji: '✏️',
        acao: 'vip:gerenciar:renomear:call'
      },
      {
        id: 'vip_limite',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Limite de pessoas',
        emoji: '👥',
        acao: 'vip:gerenciar:limite'
      },
      {
        id: 'vip_privar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Privar call',
        emoji: '🔒',
        acao: 'vip:gerenciar:privar'
      },
      {
        id: 'vip_desprivar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Tornar call pública',
        emoji: '🔓',
        acao: 'vip:gerenciar:desprivar'
      },
      {
        id: 'vip_ocultar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Ocultar call',
        emoji: '🙈',
        acao: 'vip:gerenciar:ocultar'
      },
      {
        id: 'vip_mostrar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Mostrar call',
        emoji: '👁️',
        acao: 'vip:gerenciar:mostrar'
      },
      {
        id: 'vip_emoji_alterar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Alterar emoji',
        emoji: '✨',
        acao: 'vip:gerenciar:emoji'
      },
      {
        id: 'vip_cor_alterar',
        tipo: 'botao_acao',
        ativo: true,
        texto: 'Alterar cor',
        emoji: '🎨',
        acao: 'vip:gerenciar:cor'
      }
    ]
  };
}

export async function obterModeloPainelVIP(guildId) {
  const configuracao = await obterConfiguracaoVIP(guildId);

  return (
    configuracao?.[CHAVE_MODELO] ||
    criarModeloPainelVIP()
  );
}

export async function salvarModeloPainelVIP(guildId, modelo) {
  if (
    !modelo ||
    !modelo.aparencia ||
    !Array.isArray(modelo.elementos)
  ) {
    throw new Error('Modelo do painel VIP inválido.');
  }

  await salvarConfiguracaoVIP(guildId, {
    [CHAVE_MODELO]: modelo
  });

  return modelo;
}

function substituirVariaveis(texto, valores) {
  if (typeof texto !== 'string') return texto;

  return texto.replace(
    /\{(membro|plano|tempo|expiracao|cargo|call)\}/g,
    (correspondencia, chave) => valores[chave] ?? correspondencia
  );
}

function prepararModelo(modelo, valores) {
  const copia = JSON.parse(JSON.stringify(modelo));

  const substituirObjeto = objeto => {
    if (!objeto || typeof objeto !== 'object') return;

    for (const chave of Object.keys(objeto)) {
      const valor = objeto[chave];

      if (typeof valor === 'string') {
        objeto[chave] = substituirVariaveis(valor, valores);
      } else if (valor && typeof valor === 'object') {
        substituirObjeto(valor);
      }
    }
  };

  substituirObjeto(copia);

  return copia;
}

async function obterNomeRecurso(guild, id, tipo) {
  if (!id) return 'Não criado';

  try {
    if (tipo === 'cargo') {
      const cargo = await guild.roles.fetch(id);
      return cargo ? cargo.name : 'Não encontrado';
    }

    const canal = await guild.channels.fetch(id);
    return canal ? canal.name : 'Não encontrado';
  } catch {
    return 'Não encontrado';
  }
}

function ajustarOpcoesDoPainel(
  configuracao,
  possuiCargo,
  possuiCall
) {
  const acoesIniciais = new Set([
    'vip:gerenciar:cargo',
    'vip:gerenciar:call',
    'vip:gerenciar:emoji',
    'vip:gerenciar:cor'
  ]);

  const acoesAvancadas = new Set([
    'vip:gerenciar:renomear:cargo',
    'vip:gerenciar:renomear:call',
    'vip:gerenciar:limite',
    'vip:gerenciar:privar',
    'vip:gerenciar:desprivar',
    'vip:gerenciar:ocultar',
    'vip:gerenciar:mostrar'
  ]);

  const ultimasOcorrencias = new Map();

  configuracao.elementos.forEach((elemento, indice) => {
    if (
      elemento.tipo === 'botao_acao' &&
      (
        elemento.acao === 'vip:gerenciar:emoji' ||
        elemento.acao === 'vip:gerenciar:cor'
      )
    ) {
      ultimasOcorrencias.set(elemento.acao, indice);
    }
  });

  configuracao.elementos = configuracao.elementos.filter(
    (elemento, indice) => {
      if (elemento.tipo !== 'botao_acao') return true;

      if (elemento.acao === 'vip:gerenciar:cargo') {
        return !possuiCargo;
      }

      if (elemento.acao === 'vip:gerenciar:call') {
        return !possuiCall;
      }

      if (
        elemento.acao === 'vip:gerenciar:emoji' ||
        elemento.acao === 'vip:gerenciar:cor'
      ) {
        return (
          possuiCargo &&
          ultimasOcorrencias.get(elemento.acao) === indice
        );
      }

      if (acoesAvancadas.has(elemento.acao)) {
        return possuiCargo && possuiCall;
      }

      if (acoesIniciais.has(elemento.acao)) {
        return true;
      }

      return true;
    }
  );

  return configuracao;
}

export async function criarPainelDoMembroVIP(guild, vip) {
  if (!guild || !vip) {
    throw new Error('Não foi possível carregar os dados do VIP.');
  }

  const modelo = await obterModeloPainelVIP(guild.id);

  let membro = null;

  try {
    membro = await guild.members.fetch(vip.usuario_id);
  } catch {
    // O painel ainda pode ser exibido sem o membro no servidor.
  }

  const cargo = await obterNomeRecurso(
    guild,
    vip.cargo_amigos_id,
    'cargo'
  );

  const call = await obterNomeRecurso(
    guild,
    vip.canal_voz_id,
    'canal'
  );

  const possuiCargo =
    Boolean(vip.cargo_amigos_id) &&
    cargo !== 'Não encontrado';

  const possuiCall =
    Boolean(vip.canal_voz_id) &&
    call !== 'Não encontrado';

  const permanente =
    vip.tipo === 'permanente' || !vip.expira_em;

  const valores = {
    membro: membro
      ? `${membro}`
      : `<@${vip.usuario_id}>`,

    plano: permanente
      ? 'Permanente'
      : '30 dias',

    tempo: obterDiasRestantesVIP(vip) || 'Indisponível',

    expiracao: obterDataExpiracaoVIP(vip),

    cargo,

    call
  };

  const configuracao = prepararModelo(modelo, valores);

  ajustarOpcoesDoPainel(
    configuracao,
    possuiCargo,
    possuiCall
  );

  return renderizarPainel(configuracao);
}
