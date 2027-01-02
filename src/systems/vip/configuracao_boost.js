import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  RoleSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { config } from '../../config/ambiente.js';

import {
  obterConfiguracaoVIP,
  salvarConfiguracaoVIP
} from './consultas.js';

export async function criarPainelConfiguracaoBoost(guildId) {
  const configuracao = await obterConfiguracaoVIP(guildId);
  const boost = configuracao.boost || {};

  const cargo = new RoleSelectMenuBuilder()
    .setCustomId('boost:config:cargo')
    .setPlaceholder('Selecionar cargo de impulsionador')
    .setMinValues(1)
    .setMaxValues(1);

  const canalGeral = new ChannelSelectMenuBuilder()
    .setCustomId('boost:config:geral')
    .setPlaceholder('Selecionar canal de notificações')
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  const canalBeneficios = new ChannelSelectMenuBuilder()
    .setCustomId('boost:config:beneficios')
    .setPlaceholder('Selecionar canal de benefícios')
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  const botaoSolicitacoes = new ButtonBuilder()
    .setCustomId('boost:config:alternar_solicitacoes')
    .setLabel(
      boost.solicitacoesAtivas
        ? 'Desativar solicitações'
        : 'Ativar solicitações'
    )
    .setStyle(
      boost.solicitacoesAtivas
        ? ButtonStyle.Danger
        : ButtonStyle.Success
    );

  const botaoAvisos = new ButtonBuilder()
    .setCustomId('boost:config:alternar_avisos')
    .setLabel(
      boost.ativo
        ? 'Desativar avisos'
        : 'Ativar avisos'
    )
    .setStyle(
      boost.ativo
        ? ButtonStyle.Danger
        : ButtonStyle.Success
    );

  const botaoPersonalizar = new ButtonBuilder()
    .setCustomId('boost:config:personalizar')
    .setLabel('Personalizar painel de benefícios')
    .setStyle(ButtonStyle.Primary);

  return {
    content:
      '🩸 **DIABAS — Configuração de Boosters**\n\n' +
      `**Cargo de impulsionador:** ${boost.cargoId ? `<@&${boost.cargoId}>` : 'Não configurado'}\n` +
      `**Canal de notificações:** ${boost.canalGeralId ? `<#${boost.canalGeralId}>` : 'Não configurado'}\n` +
      `**Canal de benefícios:** ${boost.canalBeneficiosId ? `<#${boost.canalBeneficiosId}>` : 'Não configurado'}\n\n` +
      `**Solicitações:** ${boost.solicitacoesAtivas ? 'Ativadas' : 'Desativadas'}\n` +
      `**Avisos de novos Boosters:** ${boost.ativo ? 'Ativados' : 'Desativados'}\n\n` +
      '**Personalização do painel:**\n' +
      `Título: ${boost.painelTitulo || 'DIABAS — Benefícios exclusivos'}\n` +
      `Descrição: ${boost.painelDescricao || 'Descrição padrão'}\n` +
      `Botão: ${boost.botaoTexto || 'Solicitar meu VIP'}\n\n` +
      'Selecione os cargos e canais abaixo e configure cada função separadamente.',

    components: [
      new ActionRowBuilder().addComponents(cargo),
      new ActionRowBuilder().addComponents(canalGeral),
      new ActionRowBuilder().addComponents(canalBeneficios),
      new ActionRowBuilder().addComponents(
        botaoSolicitacoes,
        botaoAvisos
      ),
      new ActionRowBuilder().addComponents(botaoPersonalizar)
    ]
  };
}

function criarCampo(id, titulo, valor, estilo, limite) {
  const campo = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(titulo)
    .setStyle(estilo)
    .setMaxLength(limite)
    .setRequired(false);

  if (valor) {
    campo.setValue(String(valor).slice(0, limite));
  }

  return new ActionRowBuilder().addComponents(campo);
}

async function abrirModalPersonalizacao(interaction) {
  const configuracao = await obterConfiguracaoVIP(
    interaction.guild.id
  );

  const boost = configuracao.boost || {};

  const modal = new ModalBuilder()
    .setCustomId('boost:config:salvar_personalizacao')
    .setTitle('Personalizar benefícios Boost');

  modal.addComponents(
    criarCampo(
      'titulo',
      'Título do painel',
      boost.painelTitulo || 'DIABAS — Benefícios exclusivos',
      TextInputStyle.Short,
      100
    ),
    criarCampo(
      'descricao',
      'Descrição do painel',
      boost.painelDescricao || '',
      TextInputStyle.Paragraph,
      1000
    ),
    criarCampo(
      'botao',
      'Texto do botão',
      boost.botaoTexto || 'Solicitar meu VIP',
      TextInputStyle.Short,
      80
    )
  );

  await interaction.showModal(modal);
}

export async function processarConfiguracaoBoost(interaction) {
  const customId = interaction.customId || '';

  if (!customId.startsWith('boost:config:')) {
    return false;
  }

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Você não tem autorização para configurar os Boosters.',
      ephemeral: true
    });

    return true;
  }

  if (!interaction.guild) {
    await interaction.reply({
      content: 'Essa configuração só pode ser feita dentro do servidor.',
      ephemeral: true
    });

    return true;
  }

  try {
    const configuracao = await obterConfiguracaoVIP(
      interaction.guild.id
    );

    const boost = configuracao.boost || {};

    if (
      interaction.isButton() &&
      customId === 'boost:config:personalizar'
    ) {
      await abrirModalPersonalizacao(interaction);
      return true;
    }

    if (
      interaction.isModalSubmit() &&
      customId === 'boost:config:salvar_personalizacao'
    ) {
      const titulo = interaction.fields
        .getTextInputValue('titulo')
        .trim();

      const descricao = interaction.fields
        .getTextInputValue('descricao')
        .trim();

      const botaoTexto = interaction.fields
        .getTextInputValue('botao')
        .trim();

      await salvarConfiguracaoVIP(interaction.guild.id, {
        boost: {
          ...boost,
          painelTitulo: titulo || 'DIABAS — Benefícios exclusivos',
          painelDescricao: descricao,
          botaoTexto: botaoTexto || 'Solicitar meu VIP'
        }
      });

      await interaction.reply({
        content: 'Personalização do painel de benefícios salva com sucesso!',
        ephemeral: true
      });

      return true;
    }

    if (interaction.isRoleSelectMenu()) {
      await salvarConfiguracaoVIP(interaction.guild.id, {
        boost: {
          ...boost,
          cargoId: interaction.values[0]
        }
      });

    } else if (interaction.isChannelSelectMenu()) {
      const canalId = interaction.values[0];

      if (customId === 'boost:config:geral') {
        await salvarConfiguracaoVIP(interaction.guild.id, {
          boost: {
            ...boost,
            canalGeralId: canalId
          }
        });
      }

      if (customId === 'boost:config:beneficios') {
        await salvarConfiguracaoVIP(interaction.guild.id, {
          boost: {
            ...boost,
            canalBeneficiosId: canalId
          }
        });
      }

    } else if (
      interaction.isButton() &&
      customId === 'boost:config:alternar_solicitacoes'
    ) {
      const ativar = !boost.solicitacoesAtivas;

      if (
        ativar &&
        (
          !boost.cargoId ||
          !boost.canalGeralId ||
          !boost.canalBeneficiosId
        )
      ) {
        await interaction.reply({
          content: 'Configure primeiro o cargo de impulsionador e os dois canais.',
          ephemeral: true
        });

        return true;
      }

      await salvarConfiguracaoVIP(interaction.guild.id, {
        boost: {
          ...boost,
          solicitacoesAtivas: ativar
        }
      });

    } else if (
      interaction.isButton() &&
      customId === 'boost:config:alternar_avisos'
    ) {
      const ativar = !boost.ativo;

      if (ativar && (!boost.cargoId || !boost.canalGeralId)) {
        await interaction.reply({
          content: 'Configure primeiro o cargo de impulsionador e o canal de notificações.',
          ephemeral: true
        });

        return true;
      }

      await salvarConfiguracaoVIP(interaction.guild.id, {
        boost: {
          ...boost,
          ativo: ativar
        }
      });

    } else {
      return false;
    }

    const painel = await criarPainelConfiguracaoBoost(
      interaction.guild.id
    );

    await interaction.update(painel);

    return true;

  } catch (erro) {
    console.error('[BOOST] Erro na configuração:', erro);

    const resposta = {
      content: 'Não foi possível salvar essa configuração.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => null);
    } else {
      await interaction.reply(resposta).catch(() => null);
    }

    return true;
  }
}