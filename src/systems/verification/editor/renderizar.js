
import {
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} from 'discord.js';

const estilos = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
};

function aplicarEmoji(botao, emoji) {
  if (!emoji) return botao;

  const personalizado = emoji.match(
    /^<(a?):([^:]+):(\d+)>$/
  );

  if (personalizado) {
    botao.setEmoji({
      animated: personalizado[1] === 'a',
      name: personalizado[2],
      id: personalizado[3]
    });
  } else {
    botao.setEmoji(emoji);
  }

  return botao;
}

function criarBotoes(configuracao) {
  const componentes = [];

  if (
    configuracao.recursos.permitirIndicacao &&
    configuracao.botoes.indicacao.ativo
  ) {
    const dados = configuracao.botoes.indicacao;

    const botao = new ButtonBuilder()
      .setCustomId('verificacao:iniciar_indicacao')
      .setLabel(dados.texto)
      .setStyle(estilos[dados.estilo] || ButtonStyle.Primary);

    aplicarEmoji(botao, dados.emoji);

    componentes.push(botao);
  }

  if (
    configuracao.recursos.permitirCodigo &&
    configuracao.botoes.codigo.ativo
  ) {
    const dados = configuracao.botoes.codigo;

    const botao = new ButtonBuilder()
      .setCustomId('verificacao:iniciar_codigo')
      .setLabel(dados.texto)
      .setStyle(estilos[dados.estilo] || ButtonStyle.Secondary);

    aplicarEmoji(botao, dados.emoji);

    componentes.push(botao);
  }

  if (componentes.length === 0) return [];

  const linhas = [];

  for (let i = 0; i < componentes.length; i += 5) {
    linhas.push(
      new ActionRowBuilder().addComponents(
        componentes.slice(i, i + 5)
      )
    );
  }

  return linhas;
}

export function renderizarPainelVerificacao(configuracao) {
  const aparencia = configuracao.aparencia;

  const cor = parseInt(
    aparencia.cor.replace('#', ''),
    16
  );

  const botoes = criarBotoes(configuracao);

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
      components: botoes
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

  if (botoes.length > 0) {
    container.addActionRowComponents(...botoes);
  }

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}
