
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  EmbedBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder
} from 'discord.js';

function urlValida(url) {
  if (typeof url !== 'string' || !url.trim()) return false;

  try {
    const endereco = new URL(url);
    return ['http:', 'https:'].includes(endereco.protocol);
  } catch {
    return false;
  }
}

function obterCor(cor) {
  if (typeof cor !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(cor)) {
    return 0x8B1E3F;
  }

  return Number.parseInt(cor.slice(1), 16);
}

function textoSeguro(valor) {
  return typeof valor === 'string' ? valor : '';
}

function criarBotao(elemento) {
  const url = textoSeguro(elemento.url);

  if (!urlValida(url)) return null;

  const botao = new ButtonBuilder()
    .setLabel(textoSeguro(elemento.texto).slice(0, 80) || 'Abrir')
    .setStyle(ButtonStyle.Link)
    .setURL(url);

  if (elemento.emoji) {
    botao.setEmoji(elemento.emoji);
  }

  return botao;
}

function criarBotoes(elementos) {
  const botoes = elementos
    .filter(elemento => elemento.ativo !== false && elemento.tipo === 'botao')
    .map(criarBotao)
    .filter(Boolean)
    .slice(0, 25);

  const linhas = [];

  for (let i = 0; i < botoes.length; i += 5) {
    linhas.push(
      new ActionRowBuilder().addComponents(
        ...botoes.slice(i, i + 5)
      )
    );
  }

  return linhas;
}

function obterImagens(configuracao) {
  const imagens = [];

  if (urlValida(configuracao.aparencia.banner)) {
    imagens.push(configuracao.aparencia.banner);
  }

  for (const elemento of configuracao.elementos) {
    if (
      elemento.ativo !== false &&
      elemento.tipo === 'imagem' &&
      urlValida(elemento.url)
    ) {
      imagens.push(elemento.url);
    }

    if (
      elemento.ativo !== false &&
      elemento.tipo === 'galeria' &&
      Array.isArray(elemento.imagens)
    ) {
      for (const url of elemento.imagens) {
        if (urlValida(url)) imagens.push(url);
      }
    }
  }

  return [...new Set(imagens)].slice(0, 10);
}

function criarTextoElementos(elementos) {
  return elementos
    .filter(elemento => elemento.ativo !== false && elemento.tipo === 'texto')
    .map(elemento => textoSeguro(elemento.conteudo))
    .filter(Boolean);
}

function criarContainer(configuracao) {
  const container = new ContainerBuilder()
    .setAccentColor(obterCor(configuracao.aparencia.cor));

  const aparencia = configuracao.aparencia;

  if (aparencia.titulo) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${textoSeguro(aparencia.titulo)}`
      )
    );
  }

  if (aparencia.descricao) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        textoSeguro(aparencia.descricao)
      )
    );
  }

  for (const elemento of configuracao.elementos) {
    if (elemento.ativo === false) continue;

    if (elemento.tipo === 'texto' && elemento.conteudo) {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          textoSeguro(elemento.conteudo)
        )
      );
    }

    if (elemento.tipo === 'separador') {
      container.addSeparatorComponents(
        new SeparatorBuilder()
          .setDivider(true)
          .setSpacing(
            elemento.tamanho === 'pequeno'
              ? SeparatorSpacingSize.Small
              : SeparatorSpacingSize.Large
          )
      );
    }
  }

  const imagens = obterImagens(configuracao);

  if (imagens.length) {
    const galeria = new MediaGalleryBuilder().addItems(
      ...imagens.map(url =>
        new MediaGalleryItemBuilder().setURL(url)
      )
    );

    container.addMediaGalleryComponents(galeria);
  }

  const botoes = criarBotoes(configuracao.elementos);

  for (const linha of botoes) {
    container.addActionRowComponents(linha);
  }

  if (aparencia.rodape?.ativo && aparencia.rodape.texto) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# ${textoSeguro(aparencia.rodape.texto)}`
      )
    );
  }

  return container;
}

function criarEmbed(configuracao) {
  const aparencia = configuracao.aparencia;

  const embed = new EmbedBuilder()
    .setColor(obterCor(aparencia.cor));

  if (aparencia.titulo) {
    embed.setTitle(textoSeguro(aparencia.titulo).slice(0, 256));
  }

  const textos = [
    textoSeguro(aparencia.descricao),
    ...criarTextoElementos(configuracao.elementos)
  ].filter(Boolean);

  if (textos.length) {
    embed.setDescription(textos.join('\n\n').slice(0, 4096));
  }

  if (aparencia.autor?.ativo && aparencia.autor.nome) {
    const autor = {
      name: textoSeguro(aparencia.autor.nome).slice(0, 256)
    };

    if (urlValida(aparencia.autor.icone)) {
      autor.iconURL = aparencia.autor.icone;
    }

    embed.setAuthor(autor);
  }

  if (aparencia.rodape?.ativo && aparencia.rodape.texto) {
    const rodape = {
      text: textoSeguro(aparencia.rodape.texto).slice(0, 2048)
    };

    if (urlValida(aparencia.rodape.icone)) {
      rodape.iconURL = aparencia.rodape.icone;
    }

    embed.setFooter(rodape);
  }

  if (urlValida(aparencia.thumbnail)) {
    embed.setThumbnail(aparencia.thumbnail);
  }

  const imagens = obterImagens(configuracao);

  if (imagens.length) {
    embed.setImage(imagens[0]);
  }

  return embed;
}

export function renderizarPainel(configuracao) {
  if (!configuracao || !configuracao.aparencia) {
    throw new Error('Configuração do painel inválida.');
  }

  const botoes = criarBotoes(configuracao.elementos);

  if (configuracao.formato === 'embed') {
    return {
      embeds: [criarEmbed(configuracao)],
      components: botoes
    };
  }

  if (configuracao.formato === 'container') {
    return {
      components: [
        criarContainer(configuracao),
        ...botoes
      ].slice(0, 5),
      flags: MessageFlags.IsComponentsV2
    };
  }

  throw new Error('Formato de painel não reconhecido.');
}
