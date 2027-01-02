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

async function selecionarIndicador(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Esse método só pode ser utilizado dentro do servidor.'
    );
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const recursos = await obterRecursos(interaction.guild.id);

    if (!recursos.permitirIndicacao) {
      return interaction.editReply({
        content: 'A entrada por indicação está temporariamente desativada.'
      });
    }

    const indicadorId = interaction.values?.[0];

    if (!indicadorId) {
      return interaction.editReply({
        content: 'Não foi possível identificar o membro selecionado.'
      });
    }

    if (indicadorId === interaction.user.id) {
      return interaction.editReply({
        content: 'Você não pode indicar a si mesmo.'
      });
    }

    const solicitante = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const indicador = await interaction.guild.members.fetch(
      indicadorId
    );

    await criarIndicacao(
      solicitante.id,
      indicador.id,
      interaction.guild.id
    );

    await enviarSolicitacao({
      guild: interaction.guild,
      solicitante: solicitante.user,
      indicador: indicador.user
    });

    await interaction.editReply({
      content:
        'Sua solicitação foi enviada ao membro indicado. Aguarde a resposta dele.'
    });
  } catch (erro) {
    console.error('Erro ao iniciar indicação:', erro);

    const mensagem = erro.message?.includes('acesso liberado')
      ? 'O membro selecionado ainda não está verificado e não pode indicar outras pessoas.'
      : erro.message?.includes('pendente')
        ? 'Você já possui uma solicitação de verificação pendente.'
        : erro.message || 'Não foi possível enviar sua solicitação.';

    await interaction.editReply({
      content: mensagem
    }).catch(() => {});
  }
}
export async function executar(interaction) {
  try {
    const customId = interaction.customId || '';

    // PUBLICAÇÃO E CARREGAMENTO DO EDITOR UNIVERSAL
    if (
      customId === 'painel_editor:publicar' ||
      customId === 'painel_editor:carregar' ||
      customId.startsWith('painel_publicacao:')
    ) {
      await processarInteracaoPublicacao(interaction);
      return;
    }

    // EDITOR VIP — PUBLICAÇÃO SERÁ HABILITADA NO PRÓXIMO AJUSTE
    if (
      customId === 'painel_editor_vip:publicar' ||
      customId === 'painel_editor_vip:carregar' ||
      customId.startsWith('painel_publicacao_vip:')
    ) {
      await responderErro(
        interaction,
        'A publicação do modelo VIP está sendo configurada. Tente novamente após a próxima atualização.'
      );
      return;
    }

    // DEMAIS AÇÕES DO EDITOR VIP
    if (customId.startsWith('painel_editor_vip:')) {
      await processarInteracaoPainel(interaction, 'vip');
      return;
    }

    // DEMAIS AÇÕES DO EDITOR UNIVERSAL
    if (customId.startsWith('painel_editor:')) {
      await processarInteracaoPainel(interaction, 'principal');
      return;
    }

    // AÇÕES INTERNAS DOS PAINÉIS
    if (customId.startsWith('painel_acao:')) {
      await processarAcaoInternaVIP(
        interaction,
        customId.slice('painel_acao:'.length)
      );
      return;
    }

    // VIP
    if (customId.startsWith('vip:')) {
      if (await processarBotoesVIP(interaction)) return;
      if (await processarGerenciamentoVIP(interaction)) return;
    }

    // TELLONYM
    if (customId.startsWith('tellonym:')) {
      if (await processarAdministracaoTellonym(interaction)) return;
      if (await processarInteracaoTellonym(interaction)) return;
    }

    // EDITOR DE VERIFICAÇÃO
    if (customId.startsWith('verificacao_editor:')) {
      if (await processarInteracaoEditor(interaction)) return;
      if (await processarBotoesEditor(interaction)) return;
      if (await processarRecursosEditor(interaction)) return;
      if (await processarFormatoEditor(interaction)) return;
      if (await processarPublicacaoEditor(interaction)) return;
      if (await processarEdicaoEditor(interaction)) return;
    }

    // VERIFICAÇÃO POR INDICAÇÃO
    if (
      customId === 'verificacao:iniciar_indicacao' &&
      interaction.isButton()
    ) {
      await iniciarIndicacao(interaction);
      return;
    }

    if (
      customId === 'verificacao:selecionar_indicador' &&
      interaction.isUserSelectMenu()
    ) {
      await selecionarIndicador(interaction);
      return;
    }

    // VERIFICAÇÃO POR CÓDIGO
    if (
      customId === 'verificacao:iniciar_codigo' &&
      interaction.isButton()
    ) {
      await iniciarCodigo(interaction);
      return;
    }

    if (
      customId === 'verificacao:processar_codigo' &&
      interaction.isModalSubmit()
    ) {
      await processarCodigo(interaction);
      return;
    }

    // APROVAR OU RECUSAR SOLICITAÇÕES
    if (customId.startsWith('verificacao:')) {
      if (await processarResposta(interaction)) return;
    }

  } catch (erro) {
    console.error(
      'Erro ao processar interação:',
      erro
    );

    await responderErro(
      interaction,
      'Ocorreu um erro ao processar essa interação. Tente novamente.'
    );
  }
}