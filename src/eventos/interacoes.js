import {
  ActionRowBuilder,
  UserSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits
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

async function reverterCargoSeNaoVerificado(guildId, discordId, membro, cargo) {
  if (!membro || !cargo) return;

  try {
    const resultado = await banco.query(
      `SELECT verificado
       FROM membros
       WHERE guild_id = $1
         AND discord_id = $2`,
      [guildId, discordId]
    );

    const verificacaoConcluida =
      resultado.rows[0]?.verificado === true;

    if (verificacaoConcluida) return;

    await membro.roles.remove(
      cargo,
      'Reversão de verificação não concluída.'
    );
  } catch (erro) {
    console.error(
      'Não foi possível confirmar o estado da verificação ou reverter o cargo:',
      erro
    );
  }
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
async function iniciarCodigo(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Esse método só pode ser utilizado dentro do servidor.'
    );
  }

  const modal = new ModalBuilder()
    .setCustomId('verificacao:enviar_codigo')
    .setTitle('Verificação por código');

  const campo = new TextInputBuilder()
    .setCustomId('codigo')
    .setLabel('Digite seu código de acesso')
    .setPlaceholder('Exemplo: A7K9MP')
    .setStyle(TextInputStyle.Short)
    .setMinLength(6)
    .setMaxLength(6)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
  );

  await interaction.showModal(modal);
}

async function processarCodigo(interaction) {
  if (!interaction.guild) {
    return responderErro(
      interaction,
      'Esse método só pode ser utilizado dentro do servidor.'
    );
  }

  await interaction.deferReply({ ephemeral: true });

  let membro;
  let cargo;
  let cargoAdicionado = false;
  let conexaoBloqueio;

  try {
    const guildId = interaction.guild.id;
    const discordId = interaction.user.id;

    conexaoBloqueio = await banco.connect();

    await conexaoBloqueio.query(
      `SELECT pg_advisory_lock(
        hashtextextended($1, 0)
      )`,
      [`verificacao:${guildId}:${discordId}`]
    );

    const recursos = await obterRecursos(guildId);

    if (!recursos.permitirCodigo) {
      return interaction.editReply({
        content: 'A entrada por código está temporariamente desativada.'
      });
    }

    const configuracao = await obterConfiguracao(
      guildId,
      'cargo_verificado'
    );

    const cargoId = typeof configuracao === 'string'
      ? configuracao
      : configuracao?.cargoId || configuracao?.id;

    if (!cargoId) {
      return interaction.editReply({
        content:
          'O cargo de verificado ainda não foi configurado pela administração.'
      });
    }

    cargo = await interaction.guild.roles.fetch(cargoId);

    if (!cargo) {
      return interaction.editReply({
        content: 'O cargo de verificado configurado não existe.'
      });
    }

    membro = await interaction.guild.members.fetch(discordId);

    if (membro.roles.cache.has(cargo.id)) {
      await limparTentativasCodigo(guildId, discordId);

      return interaction.editReply({
        content: 'Você já possui acesso liberado ao servidor.'
      });
    }

    const botMembro = await interaction.guild.members.fetchMe();

    if (!botMembro.permissions.has(
      PermissionFlagsBits.ManageRoles
    )) {
      return interaction.editReply({
        content:
          'O bot precisa da permissão Gerenciar Cargos para concluir a verificação.'
      });
    }

    if (cargo.position >= botMembro.roles.highest.position) {
      return interaction.editReply({
        content:
          'O cargo de verificado está acima ou na mesma posição do cargo do bot. Ajuste a hierarquia.'
      });
    }

    const bloqueio = await consultarBloqueioCodigo(
      guildId,
      discordId
    );

    if (bloqueio.bloqueado) {
      return interaction.editReply({
        content:
          'Você atingiu o limite de tentativas. Aguarde o fim do bloqueio de 15 minutos para tentar novamente.'
      });
    }

    const codigo = interaction.fields
      .getTextInputValue('codigo')
      .trim()
      .toUpperCase();

    const validacao = await validarCodigo(codigo, guildId);

    if (!validacao.valido) {
      const falha = await registrarFalhaCodigo(
        guildId,
        discordId
      );

      if (falha.bloqueado) {
        return interaction.editReply({
          content:
            'Você atingiu 5 tentativas incorretas. A verificação por código foi bloqueada por 15 minutos.'
        });
      }

      return interaction.editReply({
        content:
          `${validacao.motivo} Tentativas incorretas: ${falha.tentativas}/5.`
      });
    }

    await membro.roles.add(
      cargo,
      'Verificação concluída por código de acesso.'
    );

    cargoAdicionado = true;

    try {
      await concluirVerificacaoComCodigo(
        validacao.codigoId,
        guildId,
        discordId
      );

      cargoAdicionado = false;
    } catch (erro) {
      await reverterCargoSeNaoVerificado(
        guildId,
        discordId,
        membro,
        cargo
      );

      cargoAdicionado = false;
      throw erro;
    }

    await limparTentativasCodigo(guildId, discordId);

    await enviarMensagemEntrada(
      interaction.guild,
      membro
    ).catch(erro => {
      console.error(
        'A verificação por código foi concluída, mas não foi possível enviar a mensagem de entrada:',
        erro
      );
    });

    await interaction.editReply({
      content:
        'Sua verificação foi concluída com sucesso! Seu acesso ao servidor foi liberado.'
    });
  } catch (erro) {
    console.error('Erro na verificação por código:', erro);

    if (cargoAdicionado && membro && cargo) {
      await reverterCargoSeNaoVerificado(
        interaction.guild.id,
        interaction.user.id,
        membro,
        cargo
      );
    }

    await interaction.editReply({
      content:
        erro.message || 'Não foi possível concluir a verificação.'
    }).catch(() => {});
  } finally {
    if (conexaoBloqueio) {
      await conexaoBloqueio.query(
        `SELECT pg_advisory_unlock(
          hashtextextended($1, 0)
        )`,
        [`verificacao:${interaction.guild.id}:${interaction.user.id}`]
      ).catch(erro => {
        console.error('Erro ao liberar bloqueio da verificação:', erro);
      });

      conexaoBloqueio.release();
    }
  }
}
export async function executar(interaction) {
  try {
    // Ações internas dos painéis publicados.
    if (
      interaction.isButton() &&
      interaction.customId?.startsWith('painel_acao:')
    ) {
      const acao = interaction.customId.slice(
        'painel_acao:'.length
      );

      if (await processarAcaoInternaVIP(interaction, acao)) {
        return;
      }
    }

    // Botões de concessão, renovação e cancelamento do VIP.
    if (
      interaction.isButton() &&
      interaction.customId?.startsWith('vip:')
    ) {
      if (await processarBotoesVIP(interaction)) return;
      if (await processarGerenciamentoVIP(interaction)) return;
    }

    // Administração e fluxo do Tellonym.
    if (await processarAdministracaoTellonym(interaction)) return;
    if (await processarInteracaoTellonym(interaction)) return;

    // Editor do painel de verificação.
    if (interaction.customId?.startsWith('verificacao_editor:')) {
      if (await processarBotoesEditor(interaction)) return;
      if (await processarRecursosEditor(interaction)) return;
      if (await processarFormatoEditor(interaction)) return;
      if (await processarPublicacaoEditor(interaction)) return;
      if (await processarEdicaoEditor(interaction)) return;

      await processarInteracaoEditor(interaction);
      return;
    }

    // Iniciar verificação por indicação.
    if (
      interaction.isButton() &&
      interaction.customId === 'verificacao:iniciar_indicacao'
    ) {
      await iniciarIndicacao(interaction);
      return;
    }

    // Iniciar verificação por código.
    if (
      interaction.isButton() &&
      interaction.customId === 'verificacao:iniciar_codigo'
    ) {
      await iniciarCodigo(interaction);
      return;
    }

    // Seleção do membro que fez a indicação.
    if (
      interaction.isUserSelectMenu() &&
      interaction.customId === 'verificacao:selecionar_indicador'
    ) {
      await selecionarIndicador(interaction);
      return;
    }

    // Envio do código de acesso.
    if (
      interaction.isModalSubmit() &&
      interaction.customId === 'verificacao:enviar_codigo'
    ) {
      await processarCodigo(interaction);
      return;
    }

    // Respostas às solicitações de verificação.
    if (
      interaction.isButton() &&
      interaction.customId?.startsWith('verificacao:')
    ) {
      await processarResposta(interaction);
    }
  } catch (erro) {
    console.error('Erro ao processar interação:', erro);

    await responderErro(
      interaction,
      'Ocorreu um erro ao processar essa interação.'
    );
  }
}