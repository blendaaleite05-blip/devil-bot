
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  TextDisplayBuilder
} from 'discord.js';

export function construirPainelTellonym(configuracao) {
  const painel = configuracao.painel;

  const container = new ContainerBuilder()
    .setAccentColor(
      parseInt(
        painel.cor.replace('#', ''),
        16
      )
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${painel.titulo}\n${painel.descricao}`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('tellonym:enviar')
          .setLabel(painel.textoBotao)
          .setStyle(ButtonStyle.Danger)
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

export function construirBotoesPublicacao({
  publicacaoId,
  quantidadeComentarios = 0,
  configuracao
}) {
  if (!configuracao.comentarios.ativados) {
    return [];
  }

  const botao = new ButtonBuilder()
    .setCustomId(`tellonym:comentarios:${publicacaoId}`)
    .setLabel(
      `${configuracao.comentarios.textoBotao} (${quantidadeComentarios})`
    )
    .setStyle(ButtonStyle.Secondary);

  return [
    new ActionRowBuilder().addComponents(botao)
  ];
}
