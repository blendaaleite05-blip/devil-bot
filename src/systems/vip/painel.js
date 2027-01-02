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
  if (!modelo || !modelo.aparencia || !Array.isArray(modelo.elementos)) {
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

  return renderizarPainel(configuracao);
}