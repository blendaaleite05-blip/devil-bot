
import {
  ActionRowBuilder,
  UserSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits
} from 'discord.js';

import { processarResposta } from '../sistemas/verificação/resposta.js';

import {
  criarIndicacao
} from '../sistemas/verificação/indicacao.js';

import {
  enviarSolicitacao
} from '../sistemas/verificação/solicitacao.js';

import {
  validarCodigo,
  concluirVerificacaoComCodigo
} from '../sistemas/verificação/codigo.js';

import {
  obterConfiguracao
} from '../sistemas/configuracoes/index.js';

import {
  processarInteracaoEditor
} from '../sistemas/verificação/editor/interacoes.js';

import {
  processarBotoesEditor
} from '../sistemas/verificação/editor/botoes.js';

import {
  processarRecursosEditor
} from '../sistemas/verificação/editor/recursos.js';

import {
  processarFormatoEditor
} from '../sistemas/verificação/editor/formato.js';

import {
  processarPublicacaoEditor
} from '../sistemas/verificação/editor/publicacao.js';

import {
  processarEdicaoEditor
} from '../sistemas/verificação/editor/editar.js';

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

  const linha = new ActionRowBuilder()
    .addComponents(seletor);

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

  const indicadorId = interaction.values?.[0];

  if (!indicadorId) {
    return responderErro(
      interaction,
      'Não foi possível identificar o membro selecionado.'
    );
  }

  if (indicadorId === interaction.user.id) {
    return responderErro(
      interaction,
      'Você não pode indicar a si mesmo.'
    );
  }

  await interaction.deferReply({ ephemeral: true });

  try {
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

    const mensagem = erro.message?.includes('verificado')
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

  try {
    const codigo = interaction.fields
      .getTextInputValue('codigo')
      .trim()
      .toUpperCase();

    const validacao = await validarCodigo(codigo);

    if (!validacao.valido) {
      return interaction.editReply({
        content: validacao.motivo
      });
    }

    const configuracao = await obterConfiguracao(
      interaction.guild.id,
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

    membro = await interaction.guild.members.fetch(
      interaction.user.id
    );

    const jaPossuiaCargo = membro.roles.cache.has(cargo.id);

    if (!jaPossuiaCargo) {
      await membro.roles.add(
        cargo,
        'Verificação concluída por código de acesso.'
      );

      cargoAdicionado = true;
    }

    try {
      await concluirVerificacaoComCodigo(
        validacao.codigoId,
        interaction.guild.id,
        interaction.user.id
      );
    } catch (erro) {
      if (cargoAdicionado) {
        await membro.roles.remove(
          cargo,
          'Reversão de verificação não concluída.'
        ).catch(remocaoErro => {
          console.error(
            'Não foi possível reverter o cargo:',
            remocaoErro
          );
        });
      }

      throw erro;
    }

    await interaction.editReply({
      content:
        'Sua verificação foi concluída com sucesso! Seu acesso ao servidor foi liberado.'
    });
  } catch (erro) {
    console.error('Erro na verificação por código:', erro);

    await interaction.editReply({
      content:
        erro.message || 'Não foi possível concluir sua verificação.'
    }).catch(() => {});
  }
}

export async function executar(interaction) {
  try {
    if (interaction.customId?.startsWith('verificacao_editor:')) {
      if (await processarBotoesEditor(interaction)) return;
      if (await processarRecursosEditor(interaction)) return;
      if (await processarFormatoEditor(interaction)) return;
      if (await processarPublicacaoEditor(interaction)) return;
      if (await processarEdicaoEditor(interaction)) return;

      await processarInteracaoEditor(interaction);
      return;
    }

    if (
      interaction.isButton() &&
      interaction.customId === 'verificacao:iniciar_indicacao'
    ) {
      await iniciarIndicacao(interaction);
      return;
    }

    if (
      interaction.isButton() &&
      interaction.customId === 'verificacao:iniciar_codigo'
    ) {
      await iniciarCodigo(interaction);
      return;
    }

    if (
      interaction.isUserSelectMenu() &&
      interaction.customId === 'verificacao:selecionar_indicador'
    ) {
      await selecionarIndicador(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId === 'verificacao:enviar_codigo'
    ) {
      await processarCodigo(interaction);
      return;
    }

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
