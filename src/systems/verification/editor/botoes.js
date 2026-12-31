
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { config } from '../../../config/ambiente.js';

import {
  obterPainelVerificacao,
  salvarRascunhoPainel
} from './banco.js';

const estilos = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
};

function criarCampo(id, nome, valor, limite = 80) {
  const campo = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(nome)
    .setStyle(TextInputStyle.Short)
    .setMaxLength(limite)
    .setRequired(false);

  if (valor) {
    campo.setValue(String(valor));
  }

  return new ActionRowBuilder().addComponents(campo);
}

function validarEmoji(emoji) {
  if (!emoji) {
    return { valido: true };
  }

  const personalizado = emoji.match(
    /^<(a?):([A-Za-z0-9_]{2,32}):(\d{17,20})>$/
  );

  if (personalizado) {
    return { valido: true };
  }

  const unicode =
    /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(emoji);

  if (unicode && emoji.length <= 16) {
    return { valido: true };
  }

  return {
    valido: false,
    motivo:
      'Emoji inválido. Utilize um emoji normal ou um emoji personalizado no formato <:nome:id> ou <a:nome:id>.'
  };
}

export async function processarBotoesEditor(interaction) {
  if (!interaction.customId?.startsWith('verificacao_editor:')) {
    return false;
  }

  const acao = interaction.customId.split(':')[1];

  const acoesDoEditor = [
    'botoes',
    'editar_indicacao',
    'editar_codigo',
    'salvar_botao_indicacao',
    'salvar_botao_codigo'
  ];

  if (!acoesDoEditor.includes(acao)) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para editar os botões.',
      ephemeral: true
    });

    return true;
  }

  if (!interaction.guildId) {
    await interaction.reply({
      content: 'Este editor só pode ser utilizado dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  // ESCOLHER BOTÃO
  if (interaction.isButton() && acao === 'botoes') {
    const linha = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('verificacao_editor:editar_indicacao')
        .setLabel('Botão de indicação')
        .setStyle(ButtonStyle.Primary),

      new ButtonBuilder()
        .setCustomId('verificacao_editor:editar_codigo')
        .setLabel('Botão de código')
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({
      content: '**Personalização dos botões**\nEscolha qual botão deseja editar:',
      components: [linha],
      ephemeral: true
    });

    return true;
  }

  // ABRIR EDIÇÃO
  if (
    interaction.isButton() &&
    ['editar_indicacao', 'editar_codigo'].includes(acao)
  ) {
    const cfg = await obterPainelVerificacao(interaction.guildId);

    const tipo = acao === 'editar_indicacao'
      ? 'indicacao'
      : 'codigo';

    const botao = cfg.botoes[tipo];

    const modal = new ModalBuilder()
      .setCustomId(`verificacao_editor:salvar_botao_${tipo}`)
      .setTitle(
        tipo === 'indicacao'
          ? 'Editar botão de indicação'
          : 'Editar botão de código'
      );

    modal.addComponents(
      criarCampo('texto', 'Texto do botão', botao.texto),
      criarCampo('emoji', 'Emoji (opcional)', botao.emoji || ''),
      criarCampo('estilo', 'Estilo do botão', botao.estilo)
    );

    await interaction.showModal(modal);

    return true;
  }

  // SALVAR EDIÇÃO
  if (
    interaction.isModalSubmit() &&
    ['salvar_botao_indicacao', 'salvar_botao_codigo'].includes(acao)
  ) {
    const tipo = acao === 'salvar_botao_indicacao'
      ? 'indicacao'
      : 'codigo';

    const texto = interaction.fields
      .getTextInputValue('texto')
      .trim();

    const emoji = interaction.fields
      .getTextInputValue('emoji')
      .trim();

    const estilo = interaction.fields
      .getTextInputValue('estilo')
      .trim()
      .toLowerCase();

    if (!texto) {
      await interaction.reply({
        content: 'O texto do botão não pode ficar vazio.',
        ephemeral: true
      });

      return true;
    }

    if (!estilos[estilo]) {
      await interaction.reply({
        content:
          'Estilo inválido. Utilize primary, secondary, success ou danger.',
        ephemeral: true
      });

      return true;
    }

    const validacaoEmoji = validarEmoji(emoji);

    if (!validacaoEmoji.valido) {
      await interaction.reply({
        content: validacaoEmoji.motivo,
        ephemeral: true
      });

      return true;
    }

    const cfg = await obterPainelVerificacao(interaction.guildId);

    cfg.botoes[tipo].texto = texto;
    cfg.botoes[tipo].emoji = emoji || null;
    cfg.botoes[tipo].estilo = estilo;

    await salvarRascunhoPainel(interaction.guildId, cfg);

    await interaction.reply({
      content:
        `Botão de ${tipo === 'indicacao' ? 'indicação' : 'código'} atualizado e salvo no rascunho!`,
      ephemeral: true
    });

    return true;
  }

  return false;
}
