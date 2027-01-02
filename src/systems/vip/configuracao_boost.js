import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  RoleSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  ChannelType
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

  const botao = new ButtonBuilder()
    .setCustomId('boost:config:alternar')
    .setLabel(
      boost.solicitacoesAtivas
        ? 'Desativar sistema de Boosters'
        : 'Ativar sistema de Boosters'
    )
    .setStyle(
      boost.solicitacoesAtivas
        ? ButtonStyle.Danger
        : ButtonStyle.Success
    );

  return {
    content:
      '🩸 **DIABAS — Configuração de Boosters**\n\n' +
      `**Cargo de impulsionador:** ${boost.cargoId ? `<@&${boost.cargoId}>` : 'Não configurado'}\n` +
      `**Canal de notificações:** ${boost.canalGeralId ? `<#${boost.canalGeralId}>` : 'Não configurado'}\n` +
      `**Canal de benefícios:** ${boost.canalBeneficiosId ? `<#${boost.canalBeneficiosId}>` : 'Não configurado'}\n` +
      `**Solicitações:** ${boost.solicitacoesAtivas ? 'Ativadas' : 'Desativadas'}\n` +
      `**Avisos de novos Boosters:** ${boost.ativo ? 'Ativados' : 'Desativados'}\n\n` +
      'Selecione os cargos e canais abaixo. Depois, ative o sistema quando tudo estiver configurado.',
    components: [
      new ActionRowBuilder().addComponents(cargo),
      new ActionRowBuilder().addComponents(canalGeral),
      new ActionRowBuilder().addComponents(canalBeneficios),
      new ActionRowBuilder().addComponents(botao)
    ]
  };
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
      customId === 'boost:config:alternar'
    ) {
      if (
        !boost.cargoId ||
        !boost.canalGeralId ||
        !boost.canalBeneficiosId
      ) {
        await interaction.reply({
          content: 'Configure primeiro o cargo de impulsionador e os dois canais.',
          ephemeral: true
        });

        return true;
      }

      const ativo = !boost.solicitacoesAtivas;

      await salvarConfiguracaoVIP(interaction.guild.id, {
        boost: {
          ...boost,
          ativo,
          solicitacoesAtivas: ativo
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