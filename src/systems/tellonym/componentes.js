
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

  const comentarios = configuracao.comentarios;

  const botaoComentar = new ButtonBuilder()
    .setCustomId(`tellonym:comentar:${publicacaoId}`)
    .setLabel(comentarios.textoBotaoComentar || 'Comentar')
    .setStyle(ButtonStyle.Danger);

  if (comentarios.emojiBotaoComentar) {
    botaoComentar.setEmoji(comentarios.emojiBotaoComentar);
  }

  const botaoVer = new ButtonBuilder()
    .setCustomId(`tellonym:ver_comentarios:${publicacaoId}`)
    .setLabel(
      `${comentarios.textoBotaoVer || 'Ver comentários'} (${quantidadeComentarios})`
    )
    .setStyle(ButtonStyle.Secondary);

  if (comentarios.emojiBotaoVer) {
    botaoVer.setEmoji(comentarios.emojiBotaoVer);
  }

  return [
    new ActionRowBuilder().addComponents(
      botaoComentar,
      botaoVer
    )
  ];
}
