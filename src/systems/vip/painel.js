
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
