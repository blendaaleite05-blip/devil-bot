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