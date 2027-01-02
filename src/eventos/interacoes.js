import {
  ActionRowBuilder,
  UserSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { banco } from '../database/conexao.js';

import { processarResposta } from '../systems/verification/resposta.js';
import { criarIndicacao } from '../systems/verification/indicacao.js';
import { enviarSolicitacao } from '../systems/verification/solicitacao.js';
import { enviarMensagemEntrada } from '../systems/welcome/index.js';

import {
  validarCodigo,
  concluirVerificacaoComCodigo,
  consultarBloqueioCodigo,
  registrarFalhaCodigo,
  limparTentativasCodigo
} from '../systems/verification/codigo.js';

import { obterConfiguracao } from '../systems/configuracoes/index.js';
import { obterPainelVerificacao } from '../systems/verification/editor/banco.js';
import { processarInteracaoEditor } from '../systems/verification/editor/interacoes.js';
import { processarBotoesEditor } from '../systems/verification/editor/botoes.js';
import { processarRecursosEditor } from '../systems/verification/editor/recursos.js';
import { processarFormatoEditor } from '../systems/verification/editor/formato.js';
import { processarPublicacaoEditor } from '../systems/verification/editor/publicacao.js';
import { processarEdicaoEditor } from '../systems/verification/editor/editar.js';

import {
  processarInteracaoPainel
} from '../systems/panels/interacoes.js';

import {
  processarInteracaoPublicacao
} from '../systems/panels/publicacao.js';

import { processarAdministracaoTellonym } from '../systems/tellonym/administracao.js';
import { processarInteracaoTellonym } from '../systems/tellonym/fluxo.js';

import { processarBotoesVIP } from '../systems/vip/renovacao.js';

import {
  processarGerenciamentoVIP,
  processarAcaoInternaVIP
} from '../systems/vip/interacoes.js';

export const nome = 'interactionCreate';

async function responderErro(interaction, mensagem) {
  const resposta = {
    content: mensagem,
    ephemeral: true
  };

  if (interaction.replied || interaction.deferred) {
    await interaction.followUp(resposta).catch(() => {});
  } else {
    await interaction.reply(resposta).catch(() => {});
  }
}

async function obterRecursos(guildId) {
  const configuracao = await obterPainelVerificacao(guildId);
  return configuracao.recursos;
}

async function iniciarIndicacao(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Esse método só pode ser utilizado dentro do servidor.'
    );
  }

  const seletor = new UserSelectMenuBuilder()
    .setCustomId('verificacao:selecionar_indicador')
    .setPlaceholder('Selecione quem indicou você')
    .setMinValues(1)
    .setMaxValues(1);

  const linha = new ActionRowBuilder().addComponents(seletor);

  await interaction.reply({
    content: 'Selecione o membro que indicou você.',
    components: [linha],
    ephemeral: true
  });
}