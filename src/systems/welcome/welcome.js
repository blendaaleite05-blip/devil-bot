
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder
} from 'discord.js';

import {
  verificarProprietariaMensagem
} from '../utils/permissoes.js';

import {
  obterConfiguracaoWelcome
} from '../systems/welcome/index.js';

export const nome = 'welcome';

export async function executar(message) {
  if (!message.guild) return;

  if (!verificarProprietariaMensagem(message)) {
    return message.reply(
      'Você não tem autorização para administrar esse sistema.'
    );
  }

  const configuracao = await obterConfiguracaoWelcome(
    message.guild.id
  );

  const canal = configuracao.canalId
    ? `<#${configuracao.canalId}>`
    : 'Nenhum canal selecionado';

  const painel = new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('WELCOME — PAINEL DE ADMINISTRAÇÃO')
    .setDescription(
      'Configure as mensagens de entrada do servidor diretamente por aqui.\n\n' +
      `**Sistema:** ${configuracao.ativo ? 'Ativado' : 'Desativado'}\n` +
      `**Canal:** ${canal}\n` +
      `**Mensagens aleatórias:** ${configuracao.aleatorio ? 'Ativadas' : 'Desativadas'}\n` +
      `**Evitar repetição:** ${configuracao.evitarRepeticao ? 'Sim' : 'Não'}\n` +
      `**Tempo para apagar:** ${configuracao.tempoApagar} segundos\n\n` +
      'Selecione uma opção abaixo para começar.'
    )
    .setFooter({
      text: 'DEVIL BOT • Administração'
    });

  const seletorCanal = new ChannelSelectMenuBuilder()
    .setCustomId('welcome:selecionar_canal')
    .setPlaceholder('Selecione o canal de boas-vindas')
    .setChannelTypes([
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const linhaCanal = new ActionRowBuilder()
    .addComponents(seletorCanal);

  const linhaBotoes = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('welcome:alternar')
        .setLabel(
          configuracao.ativo
            ? 'Desativar sistema'
            : 'Ativar sistema'
        )
        .setStyle(
          configuracao.ativo
            ? ButtonStyle.Danger
            : ButtonStyle.Success
        ),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens')
        .setLabel('Gerenciar mensagens')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:atualizar')
        .setLabel('Atualizar painel')
        .setStyle(ButtonStyle.Primary)
    );

  await message.reply({
    embeds: [painel],
    components: [linhaCanal, linhaBotoes]
  });
}
