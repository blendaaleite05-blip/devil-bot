
import {
  ActionRowBuilder,
  UserSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

export function construirSelecaoDestinatarios(configuracao) {
  const limite = Math.min(
    5,
    Math.max(1, configuracao.envio.limiteDestinatarios || 5)
  );

  const seletor = new UserSelectMenuBuilder()
    .setCustomId('tellonym:selecionar_destinatarios')
    .setPlaceholder('Escolha até cinco pessoas...')
    .setMinValues(0)
    .setMaxValues(limite);

  const continuar = new ButtonBuilder()
    .setCustomId('tellonym:continuar_envio')
    .setLabel('Continuar')
    .setStyle(ButtonStyle.Danger);

  return [
    new ActionRowBuilder().addComponents(seletor),
    new ActionRowBuilder().addComponents(continuar)
  ];
}

export function construirEscolhaAnonimato(configuracao) {
  const botoes = [];

  if (configuracao.envio.permitirAnonimo) {
    botoes.push(
      new ButtonBuilder()
        .setCustomId('tellonym:modo:anonimo')
        .setLabel('Enviar anonimamente')
        .setStyle(ButtonStyle.Danger)
    );
  }

  if (configuracao.envio.permitirIdentificacao) {
    botoes.push(
      new ButtonBuilder()
        .setCustomId('tellonym:modo:identificado')
        .setLabel('Revelar minha identidade')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  return [
    new ActionRowBuilder().addComponents(botoes)
  ];
}
