
import { createCanvas, loadImage } from '@napi-rs/canvas';

const TAMANHO_PADRAO = {
  largura: 1100,
  altura: 560
};

function arredondarRetangulo(ctx, x, y, largura, altura, raio) {
  ctx.beginPath();
  ctx.roundRect(x, y, largura, altura, raio);
}

function desenharTextoAjustado(
  ctx,
  texto,
  x,
  y,
  larguraMaxima,
  tamanhoInicial,
  tamanhoMinimo = 14
) {
  let tamanho = tamanhoInicial;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  while (tamanho > tamanhoMinimo) {
    ctx.font = `${tamanho}px sans-serif`;

    if (ctx.measureText(texto).width <= larguraMaxima) {
      break;
    }

    tamanho -= 1;
  }

  ctx.font = `${tamanho}px sans-serif`;

  let textoFinal = texto;

  while (
    textoFinal.length > 0 &&
    ctx.measureText(`${textoFinal}…`).width > larguraMaxima
  ) {
    textoFinal = textoFinal.slice(0, -1);
  }

  ctx.fillText(
    textoFinal.length < texto.length
      ? `${textoFinal}…`
      : textoFinal,
    x,
    y
  );
}

function quebrarTexto(ctx, texto, larguraMaxima) {
  const palavras = String(texto).split(/\s+/);
  const linhas = [];
  let linha = '';

  for (const palavra of palavras) {
    const teste = linha ? `${linha} ${palavra}` : palavra;

    if (
      ctx.measureText(teste).width > larguraMaxima &&
      linha
    ) {
      linhas.push(linha);
      linha = palavra;
    } else {
      linha = teste;
    }
  }

  if (linha) linhas.push(linha);

  return linhas;
}

function desenharFundo(ctx, largura, altura, visual) {
  const gradiente = ctx.createLinearGradient(
    0,
    0,
    largura,
    altura
  );

  gradiente.addColorStop(0, visual.corFundo || '#10090D');
  gradiente.addColorStop(0.5, '#1B0A12');
  gradiente.addColorStop(1, '#090609');

  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, largura, altura);

  ctx.save();

  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = visual.corDetalhes || '#C52B50';
  ctx.lineWidth = 2;

  for (let i = -altura; i < largura; i += 38) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + altura, altura);
    ctx.stroke();
  }

  ctx.restore();

  ctx.save();

  ctx.shadowColor = visual.corBorda || '#8F1838';
  ctx.shadowBlur = 24;
  ctx.strokeStyle = visual.corBorda || '#8F1838';
  ctx.lineWidth = 3;

  arredondarRetangulo(ctx, 18, 18, largura - 36, altura - 36, 24);
  ctx.stroke();

  ctx.restore();

  ctx.strokeStyle = visual.corDetalhes || '#C52B50';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;

  arredondarRetangulo(ctx, 30, 30, largura - 60, altura - 60, 18);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function desenharOrnamentos(ctx, largura) {
  ctx.save();

  ctx.fillStyle = '#C52B50';
  ctx.globalAlpha = 0.8;

  ctx.beginPath();
  ctx.arc(largura / 2, 38, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#B99DA8';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(80, 65);
  ctx.bezierCurveTo(150, 35, 200, 90, 270, 65);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(largura - 80, 65);
  ctx.bezierCurveTo(
    largura - 150,
    35,
    largura - 200,
    90,
    largura - 270,
    65
  );
  ctx.stroke();

  ctx.restore();
}

async function carregarAvatar(url) {
  if (!url) return null;

  try {
    return await loadImage(url);
  } catch {
    return null;
  }
}

function desenharAvatar(ctx, imagem, x, y, tamanho) {
  ctx.save();

  ctx.beginPath();
  ctx.arc(
    x + tamanho / 2,
    y + tamanho / 2,
    tamanho / 2,
    0,
    Math.PI * 2
  );
  ctx.clip();

  if (imagem) {
    ctx.drawImage(imagem, x, y, tamanho, tamanho);
  } else {
    ctx.fillStyle = '#4A1829';
    ctx.fillRect(x, y, tamanho, tamanho);

    ctx.fillStyle = '#F5E9ED';
    ctx.font = `bold ${tamanho * 0.48}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + tamanho / 2, y + tamanho / 2);
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#C52B50';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(
    x + tamanho / 2,
    y + tamanho / 2,
    tamanho / 2,
    0,
    Math.PI * 2
  );
  ctx.stroke();
  ctx.restore();
}

function desenharIconeDiscord(ctx, x, y, tamanho) {
  ctx.save();

  ctx.fillStyle = '#F5E9ED';
  ctx.font = `bold ${tamanho}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText('☁', x + tamanho / 2, y + tamanho / 2);

  ctx.restore();
}

function desenharCoroa(ctx, x, y) {
  ctx.save();

  ctx.fillStyle = '#D52D50';
  ctx.strokeStyle = '#FF8198';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(x, y + 17);
  ctx.lineTo(x + 4, y + 5);
  ctx.lineTo(x + 13, y + 13);
  ctx.lineTo(x + 21, y);
  ctx.lineTo(x + 29, y + 13);
  ctx.lineTo(x + 38, y + 5);
  ctx.lineTo(x + 42, y + 17);
  ctx.closePath();

  ctx.fill();
  ctx.stroke();

  ctx.fillRect(x + 3, y + 19, 36, 5);

  ctx.restore();
}

function desenharDestinatarios(ctx, destinatarios, largura) {
  const x = 625;
  const y = 145;
  const areaLargura = largura - x - 75;
  const areaAltura = 190;

  ctx.fillStyle = '#F5E9ED';
  ctx.font = 'bold 25px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Mencionados', x, 112);

  ctx.save();

  ctx.fillStyle = 'rgba(80, 15, 37, 0.28)';
  arredondarRetangulo(
    ctx,
    x - 15,
    y - 15,
    areaLargura + 30,
    areaAltura + 30,
    18
  );
  ctx.fill();

  ctx.strokeStyle = 'rgba(197, 43, 80, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  const lista = destinatarios.slice(0, 5);
  const alturaLinha = areaAltura / 5;

  lista.forEach((destinatario, indice) => {
    const linhaY = y + indice * alturaLinha;
    const nome = destinatario.nome || 'Membro';

    ctx.fillStyle = '#F5E9ED';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    desenharTextoAjustado(
      ctx,
      nome,
      x,
      linhaY + 14,
      areaLargura - 85,
      19,
      12
    );

    if (destinatario.avatarCarregado) {
      desenharAvatar(
        ctx,
        destinatario.avatarCarregado,
        x + areaLargura - 58,
        linhaY + 2,
        48
      );
    } else {
      desenharAvatar(
        ctx,
        null,
        x + areaLargura - 58,
        linhaY + 2,
        48
      );
    }
  });

  if (lista.length === 0) {
    ctx.fillStyle = '#B99DA8';
    ctx.font = 'italic 18px sans-serif';
    ctx.fillText('Nenhum destinatário', x, y + 25);
  }
}

export async function gerarImagemTellonym({
  configuracao,
  conteudo,
  anonimo,
  autor,
  destinatarios = [],
  numeroPublicacao = null
}) {
  const visual = configuracao.visual || {};

  const largura = Number(visual.largura) || TAMANHO_PADRAO.largura;
  const altura = Number(visual.altura) || TAMANHO_PADRAO.altura;

  const canvas = createCanvas(largura, altura);
  const ctx = canvas.getContext('2d');

  desenharFundo(ctx, largura, altura, visual);
  desenharOrnamentos(ctx, largura);

  ctx.fillStyle = '#F5E9ED';
  ctx.font = 'bold 27px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('T E L L O N Y M', largura / 2, 73);

  const avatarAutor = anonimo
    ? null
    : await carregarAvatar(autor?.avatar);

  if (anonimo) {
    desenharIconeDiscord(ctx, 100, 145, 72);
  } else {
    desenharAvatar(ctx, avatarAutor, 100, 145, 82);
  }

  const nomeAutor = anonimo
    ? 'Anônimo'
    : autor?.nome || 'Membro';

  ctx.fillStyle = '#F5E9ED';
  ctx.font = 'bold 27px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.fillText(nomeAutor, 205, 154);

  ctx.fillStyle = '#B99DA8';
  ctx.font = '18px sans-serif';

  ctx.fillText(
    anonimo ? '@anonimo' : autor?.arroba || '@membro',
    205,
    193
  );

  if (!anonimo && visual.coroaAtivada) {
    desenharCoroa(ctx, 205, 225);
  }

  const destinatariosComAvatar = await Promise.all(
    destinatarios.slice(0, 5).map(async destinatario => ({
      ...destinatario,
      avatarCarregado: await carregarAvatar(destinatario.avatar)
    }))
  );

  desenharDestinatarios(
    ctx,
    destinatariosComAvatar,
    largura
  );

  const caixaX = 75;
  const caixaY = 370;
  const caixaLargura = largura - 150;
  const caixaAltura = 115;

  ctx.save();

  ctx.fillStyle = 'rgba(55, 9, 25, 0.65)';
  arredondarRetangulo(
    ctx,
    caixaX,
    caixaY,
    caixaLargura,
    caixaAltura,
    18
  );
  ctx.fill();

  ctx.strokeStyle = 'rgba(197, 43, 80, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  ctx.fillStyle = '#F5E9ED';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const linhas = quebrarTexto(
    ctx,
    conteudo,
    caixaLargura - 50
  );

  const maxLinhas = 3;
  const linhasVisiveis = linhas.slice(0, maxLinhas);

  if (linhas.length > maxLinhas) {
    let ultima = linhasVisiveis[maxLinhas - 1];

    while (
      ultima.length > 0 &&
      ctx.measureText(`${ultima}…`).width > caixaLargura - 65
    ) {
      ultima = ultima.slice(0, -1);
    }

    linhasVisiveis[maxLinhas - 1] = `${ultima}…`;
  }

  linhasVisiveis.forEach((linha, indice) => {
    ctx.fillText(
      linha,
      caixaX + 25,
      caixaY + 20 + indice * 27
    );
  });

  ctx.fillStyle = '#B99DA8';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';

  ctx.fillText(
    numeroPublicacao
      ? `PUBLICAÇÃO #${numeroPublicacao}`
      : 'DIABAS • TELLONYM',
    largura / 2,
    altura - 42
  );

  return canvas.toBuffer('image/png');
}
