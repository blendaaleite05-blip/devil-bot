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

function textoSeguro(valor) {
  return typeof valor === 'string' ? valor : '';
}

function urlValida(url) {
  if (typeof url !== 'string' || !url.trim()) return false;

  try {
    const endereco = new URL(url);
    return ['http:', 'https:'].includes(endereco.protocol);
  } catch {
    return false;
  }
}

function obterMiniatura(aparencia) {
  return aparencia.thumbnail || aparencia.miniatura || null;
}

function obterImagemPrincipal(aparencia) {
  if (urlValida(aparencia.imagem)) return aparencia.imagem;
  if (urlValida(aparencia.banner)) return aparencia.banner;
  return null;
}

function obterCor(cor) {
  if (typeof cor === 'number' && Number.isInteger(cor)) {
    return cor;
  }

  if (
    typeof cor === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(cor)
  ) {
    return Number.parseInt(cor.slice(1), 16);
  }

  return 0x8B1E3F;
}

function elementosAtivos(configuracao) {
  return (configuracao.elementos || []).filter(
    elemento => elemento && elemento.ativo !== false
  );
}

function criarBotao(elemento) {
  const texto = textoSeguro(elemento.texto).slice(0, 80) || 'Abrir';

  if (elemento.tipo === 'botao_acao') {
    const acao = textoSeguro(elemento.acao);

    if (!/^[a-zA-Z0-9:_-]{1,80}$/.test(acao)) {
      return null;
    }

    const botao = new ButtonBuilder()
      .setLabel(texto)
      .setStyle(ButtonStyle.Secondary)
      .setCustomId(`painel_acao:${acao}`);

    if (elemento.emoji) {
      try {
        botao.setEmoji(elemento.emoji);
      } catch {}
    }

    return botao;
  }

  if (elemento.tipo === 'botao') {
    if (!urlValida(elemento.url)) return null;

    const botao = new ButtonBuilder()
      .setLabel(texto)
      .setStyle(ButtonStyle.Link)
      .setURL(elemento.url);

    if (elemento.emoji) {
      try {
        botao.setEmoji(elemento.emoji);
      } catch {}
    }

    return botao;
  }

  return null;
}

function criarLinhasBotoes(elementos) {
  const botoes = elementos
    .filter(elemento =>
      elemento.tipo === 'botao' ||
      elemento.tipo === 'botao_acao'
    )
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

function criarGaleria(urls) {
  const validas = [...new Set(
    (urls || []).filter(urlValida)
  )].slice(0, 10);

  if (!validas.length) return null;

  return new MediaGalleryBuilder().addItems(
    ...validas.map(url =>
      new MediaGalleryItemBuilder().setURL(url)
    )
  );
}

function criarSeparador(tamanho = 'grande') {
  return new SeparatorBuilder()
    .setDivider(true)
    .setSpacing(
      tamanho === 'pequeno'
        ? SeparatorSpacingSize.Small
        : SeparatorSpacingSize.Large
    );
}

function adicionarSeparadorAutomatico(container, configuracao) {
  const organizacao = configuracao.organizacao || {};

  if (organizacao.separadorGrande) {
    container.addSeparatorComponents(criarSeparador('grande'));
    return;
  }

  if (organizacao.separadorPequeno) {
    container.addSeparatorComponents(criarSeparador('pequeno'));
  }
}

function adicionarTexto(container, conteudo) {
  const texto = textoSeguro(conteudo).trim();

  if (!texto) return;

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto)
  );
}

function obterImagensElementos(elementos, aparencia = {}) {
  const imagens = [];

  for (const elemento of elementos) {
    if (elemento.tipo === 'imagem' && urlValida(elemento.url)) {
      imagens.push(elemento.url);
    }

    if (
      elemento.tipo === 'galeria' &&
      Array.isArray(elemento.imagens)
    ) {
      imagens.push(...elemento.imagens.filter(urlValida));
    }
  }

  const imagensReservadas = [
    aparencia.banner,
    aparencia.imagem,
    aparencia.thumbnail,
    aparencia.miniatura
  ].filter(urlValida);

  return [...new Set(imagens)].filter(
    url => !imagensReservadas.includes(url)
  );
}