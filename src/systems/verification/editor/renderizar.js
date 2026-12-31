
import {
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  MessageFlags
} from 'discord.js';

export function renderizarPainelVerificacao(configuracao) {
  const aparencia = configuracao.aparencia;
  const cor = parseInt(
    aparencia.cor.replace('#', ''),
    16
  );

  if (configuracao.formato === 'embed') {
    const embed = new EmbedBuilder()
      .setColor(cor)
      .setTitle(aparencia.titulo)
      .setDescription(aparencia.descricao);

    if (aparencia.autor.ativo && aparencia.autor.nome) {
      embed.setAuthor({
        name: aparencia.autor.nome,
        iconURL: aparencia.autor.icone || undefined
      });
    }

    if (aparencia.thumbnail) {
      embed.setThumbnail(aparencia.thumbnail);
    }

    if (aparencia.banner) {
      embed.setImage(aparencia.banner);
    }

    if (aparencia.rodape.ativo) {
      embed.setFooter({
        text: aparencia.rodape.texto,
        iconURL: aparencia.rodape.icone || undefined
      });
    }

    return {
      embeds: [embed],
      components: []
    };
  }

  const container = new ContainerBuilder()
    .setAccentColor(cor);

  if (configuracao.organizacao.mostrarTitulo) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${aparencia.titulo}`
      )
    );
  }

  if (configuracao.organizacao.separadorGrande) {
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setDivider(true)
        .setSpacing(SeparatorSpacingSize.Large)
    );
  }

  if (configuracao.organizacao.mostrarDescricao) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        aparencia.descricao
      )
    );
  }

  if (aparencia.banner) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `![Banner](${aparencia.banner})`
      )
    );
  }

  if (configuracao.organizacao.separadorPequeno) {
    container.addSeparatorComponents(
      new SeparatorBuilder()
        .setDivider(true)
        .setSpacing(SeparatorSpacingSize.Small)
    );
  }

  if (configuracao.recursos.permitirIndicacao) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**${configuracao.textos.indicacao.titulo}**\n${configuracao.textos.indicacao.descricao}`
      )
    );
  }

  if (configuracao.recursos.permitirCodigo) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**${configuracao.textos.codigo.titulo}**\n${configuracao.textos.codigo.descricao}`
      )
    );
  }

  if (aparencia.rodape.ativo) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# ${aparencia.rodape.texto}`
      )
    );
  }

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}
