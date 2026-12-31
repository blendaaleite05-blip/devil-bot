
import { createCanvas, loadImage } from '@napi-rs/canvas';

const LARGURA = 1100;
const ALTURA = 430;

const CORES = {
  preto: '#080507',
  vinho: '#260711',
  vermelho: '#B50932',
  vermelhoClaro: '#F02B55',
  vermelhoEscuro: '#650D25',
  branco: '#F8E9ED',
  prata: '#BDAEB5',
  secundario: '#C7AEB7'
};

function arredondar(ctx, x, y, largura, altura, raio) {
  ctx.beginPath();
  ctx.roundRect(x, y, largura, altura, raio);
}

function carregarImagem(url) {
  if (!url) return Promise.resolve(null);

  return loadImage(url).catch(() => null);
}

function desenharFundo(ctx) {
  const fundo = ctx.createLinearGradient(0, 0, 1100, 430);

  fundo.addColorStop(0, '#080507');
  fundo.addColorStop(0.48, '#1C050D');
  fundo.addColorStop(1, '#080507');

  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, 1100, 430);

  const brilho = ctx.createRadialGradient(
    550, 10, 10,
    550, 10, 520
  );

  brilho.addColorStop(0, 'rgba(160, 0, 43, 0.24)');
  brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, 1100, 430);

  ctx.save();

  ctx.shadowColor = CORES.vermelho;
  ctx.shadowBlur = 20;
  ctx.strokeStyle = CORES.vermelhoEscuro;
  ctx.lineWidth = 3;

  arredondar(ctx, 18, 18, 1064, 394, 25);
  ctx.stroke();

  ctx.restore();

  ctx.strokeStyle = 'rgba(240, 43, 85, 0.55)';
  ctx.lineWidth = 1;

  arredondar(ctx, 27, 27, 1046, 376, 19);
  ctx.stroke();

  ctx.save();

  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#B50932';

  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(
      1000 + i * 12,
      270 + i * 12,
      100 - i * 9,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.restore();
}

function desenharBrilho(ctx, x, y, tamanho = 12) {
  ctx.save();

  ctx.shadowColor = CORES.vermelhoClaro;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#FF5475';

  ctx.beginPath();
  ctx.moveTo(x, y - tamanho);
  ctx.lineTo(x + tamanho * 0.16, y - tamanho * 0.16);
  ctx.lineTo(x + tamanho, y);
  ctx.lineTo(x + tamanho * 0.16, y + tamanho * 0.16);
  ctx.lineTo(x, y + tamanho);
  ctx.lineTo(x - tamanho * 0.16, y + tamanho * 0.16);
  ctx.lineTo(x - tamanho, y);
  ctx.lineTo(x - tamanho * 0.16, y - tamanho * 0.16);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function desenharCorrente(ctx, x, y, quantidade, tamanho, inclinacao = 0) {
  ctx.save();

  ctx.translate(x, y);
  ctx.rotate(inclinacao);

  for (let i = 0; i < quantidade; i++) {
    const posicao = i * tamanho * 0.85;

    ctx.save();
    ctx.translate(posicao, Math.sin(i * 0.55) * 5);
    ctx.rotate(i % 2 === 0 ? 0.25 : -0.25);

    ctx.strokeStyle = '#54101F';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.ellipse(0, 0, tamanho * 0.65, tamanho * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(210, 75, 105, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, tamanho * 0.52, tamanho * 0.23, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

function desenharLaco(ctx, x, y) {
  ctx.save();

  ctx.translate(x, y);
  ctx.strokeStyle = '#8E1735';
  ctx.fillStyle = '#20050D';
  ctx.lineWidth = 3;

  ctx.shadowColor = '#B50932';
  ctx.shadowBlur = 8;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-45, -48, -85, -22, -65, 12);
  ctx.bezierCurveTo(-43, 35, -18, 13, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(45, -48, 85, -22, 65, 12);
  ctx.bezierCurveTo(43, 35, 18, 13, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-6, 8);
  ctx.bezierCurveTo(-16, 48, -34, 64, -28, 90);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(6, 8);
  ctx.bezierCurveTo(18, 42, 22, 55, 16, 78);
  ctx.stroke();

  ctx.restore();
}

function desenharLabios(ctx, x, y, escala = 1) {
  ctx.save();

  ctx.translate(x, y);
  ctx.scale(escala, escala);

  ctx.fillStyle = '#7D0A29';
  ctx.strokeStyle = '#B50932';
  ctx.lineWidth = 2;

  ctx.shadowColor = '#B50932';
  ctx.shadowBlur = 12;

  ctx.beginPath();
  ctx.moveTo(-58, 0);
  ctx.bezierCurveTo(-35, -28, -14, -23, 0, -9);
  ctx.bezierCurveTo(14, -23, 35, -28, 58, 0);
  ctx.bezierCurveTo(35, 31, 14, 35, 0, 17);
  ctx.bezierCurveTo(-14, 35, -35, 31, -58, 0);
  ctx.closePath();

  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-49, 0);
  ctx.bezierCurveTo(-20, -9, 20, -9, 49, 0);
  ctx.stroke();

  ctx.restore();
}

function desenharTridente(ctx, x, y) {
  ctx.save();

  ctx.translate(x, y);
  ctx.strokeStyle = '#81112D';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 100);
  ctx.moveTo(0, 24);
  ctx.bezierCurveTo(-25, 18, -30, -5, -27, -20);
  ctx.moveTo(0, 24);
  ctx.bezierCurveTo(25, 18, 30, -5, 27, -20);
  ctx.moveTo(0, 24);
  ctx.lineTo(0, -28);
  ctx.stroke();

  ctx.restore();
}

function desenharOrnamentos(ctx) {
  desenharLaco(ctx, 105, 75);
  desenharCorrente(ctx, 380, 35, 13, 22, 0.08);
  desenharCorrente(ctx, 45, 315, 9, 20, -0.75);
  desenharTridente(ctx, 65, 275);
  desenharLabios(ctx, 75, 350, 0.75);

  desenharBrilho(ctx, 330, 38, 13);
  desenharBrilho(ctx, 780, 105, 9);
  desenharBrilho(ctx, 1050, 280, 10);
  desenharBrilho(ctx, 260, 210, 6);
}

async function desenharAvatar(ctx, imagem, x, y, tamanho) {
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
    ctx.fillStyle = '#4A1022';
    ctx.fillRect(x, y, tamanho, tamanho);

    ctx.fillStyle = CORES.branco;
    ctx.font = `bold ${tamanho * 0.45}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + tamanho / 2, y + tamanho / 2);
  }

  ctx.restore();

  ctx.save();

  ctx.shadowColor = CORES.vermelhoClaro;
  ctx.shadowBlur = 13;
  ctx.strokeStyle = CORES.vermelhoClaro;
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

function desenharDiscord(ctx, x, y, tamanho) {
  ctx.save();

  ctx.translate(x, y);
  ctx.scale(tamanho / 100, tamanho / 100);

  ctx.fillStyle = '#F27B98';

  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.quadraticCurveTo(50, 5, 80, 20);
  ctx.quadraticCurveTo(94, 42, 92, 67);
  ctx.quadraticCurveTo(76, 83, 60, 87);
  ctx.lineTo(55, 78);
  ctx.quadraticCurveTo(70, 75, 78, 68);
  ctx.quadraticCurveTo(50, 82, 22, 68);
  ctx.quadraticCurveTo(30, 75, 45, 78);
  ctx.lineTo(40, 87);
  ctx.quadraticCurveTo(20, 82, 8, 67);
  ctx.quadraticCurveTo(6, 42, 20, 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#300711';

  ctx.beginPath();
  ctx.ellipse(35, 50, 6, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(65, 50, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function desenharCoroa(ctx, x, y) {
  ctx.save();

  ctx.fillStyle = '#D20B3D';
  ctx.strokeStyle = '#FF5475';
  ctx.lineWidth = 2;

  ctx.shadowColor = '#F02B55';
  ctx.shadowBlur = 10;

  ctx.beginPath();
  ctx.moveTo(x, y + 25);
  ctx.lineTo(x + 5, y + 4);
  ctx.lineTo(x + 18, y + 17);
  ctx.lineTo(x + 29, y - 2);
  ctx.lineTo(x + 41, y + 17);
  ctx.lineTo(x + 55, y + 4);
  ctx.lineTo(x + 60, y + 25);
  ctx.closePath();

  ctx.fill();
  ctx.stroke();

  ctx.fillRect(x + 5, y + 29, 50, 6);

  ctx.restore();
}

function textoAjustado(ctx, texto, x, y, largura, tamanho, minimo = 12) {
  let fonte = tamanho;

  while (fonte > minimo) {
    ctx.font = `bold ${fonte}px sans-serif`;

    if (ctx.measureText(texto).width <= largura) break;

    fonte--;
  }

  ctx.font = `bold ${fonte}px sans-serif`;

  let final = String(texto);

  while (
    final.length &&
    ctx.measureText(`${final}…`).width > largura
  ) {
    final = final.slice(0, -1);
  }

  ctx.fillText(
    final.length < String(texto).length ? `${final}…` : final,
    x,
    y
  );
}

function desenharAutor(ctx, autor, anonimo, avatar) {
  const x = 130;
  const y = 105;

  if (anonimo) {
    ctx.save();

    ctx.shadowColor = CORES.vermelhoClaro;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = CORES.vermelhoClaro;
    ctx.lineWidth = 3;

    ctx.beginPath();
    ctx.arc(x + 48, y + 48, 51, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    desenharDiscord(ctx, x + 13, y + 13, 70);
  } else {
    desenharAvatar(ctx, avatar, x, y, 96);
  }

  const nome = anonimo ? 'Anônimo' : autor?.nome || 'Membro';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = CORES.branco;

  textoAjustado(ctx, nome, 255, 120, 330, 35, 18);

  if (!anonimo) {
    desenharCoroa(ctx, 255 + Math.min(ctx.measureText(nome).width, 260) + 12, 119);
  }

  ctx.fillStyle = anonimo ? '#C7AEB7' : '#F07898';
  ctx.font = '24px sans-serif';

  ctx.fillText(
    anonimo ? '@anonimo' : autor?.arroba || '@membro',
    255,
    166
  );
}

async function desenharDestinatarios(ctx, destinatarios) {
  const x = 790;
  const y = 105;
  const alturaLinha = 48;
  const lista = destinatarios.slice(0, 5);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F4A6BA';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Mencionados', x, 65);

  for (let i = 0; i < lista.length; i++) {
    const pessoa = lista[i];
    const linhaY = y + i * alturaLinha;
    const avatar = await carregarImagem(pessoa.avatar);

    const nome = pessoa.nome || 'Membro';

    ctx.font = '20px sans-serif';

    const larguraNome = Math.min(
      ctx.measureText(nome).width + 34,
      145
    );

    const pillX = x + 5;
    const pillY = linhaY + 5;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.strokeStyle = '#72112C';
    ctx.lineWidth = 2;

    arredondar(ctx, pillX, pillY, larguraNome, 36, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CORES.branco;
    ctx.textBaseline = 'middle';

    textoAjustado(
      ctx,
      nome,
      pillX + 17,
      pillY + 18,
      larguraNome - 30,
      19,
      11
    );

    await desenharAvatar(
      ctx,
      avatar,
      x + larguraNome + 12,
      linhaY - 1,
      48
    );
  }

  if (lista.length === 0) {
    ctx.fillStyle = CORES.secundario;
    ctx.font = 'italic 17px sans-serif';
    ctx.fillText('Ninguém mencionado', x, y + 10);
  }
}

function quebrarTexto(ctx, texto, larguraMaxima) {
  const palavras = String(texto).split(/\s+/);
  const linhas = [];
  let linha = '';

  for (const palavraOriginal of palavras) {
    let palavra = palavraOriginal;

    while (ctx.measureText(palavra).width > larguraMaxima) {
      let parte = '';

      for (const letra of palavra) {
        if (
          ctx.measureText(parte + letra).width > larguraMaxima &&
          parte
        ) {
          linhas.push(linha ? `${linha} ${parte}` : parte);
          linha = '';
          parte = letra;
        } else {
          parte += letra;
        }
      }

      palavra = parte;
    }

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

function desenharMensagem(ctx, conteudo) {
  ctx.save();

  ctx.fillStyle = CORES.branco;
  ctx.font = '29px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const linhas = quebrarTexto(ctx, conteudo, 850);
  const limite = 2;
  const visiveis = linhas.slice(0, limite);

  if (linhas.length > limite) {
    let ultima = visiveis[limite - 1];

    while (
      ultima.length &&
      ctx.measureText(`${ultima}…`).width > 850
    ) {
      ultima = ultima.slice(0, -1);
    }

    visiveis[limite - 1] = `${ultima}…`;
  }

  visiveis.forEach((linha, indice) => {
    ctx.fillText(linha, 130, 235 + indice * 39);
  });

  ctx.restore();
}

function desenharRodape(ctx) {
  ctx.save();

  ctx.strokeStyle = 'rgba(190, 15, 55, 0.65)';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(125, 335);
  ctx.lineTo(1075, 335);
  ctx.stroke();

  ctx.strokeStyle = '#E8C6D0';
  ctx.lineWidth = 3;

  arredondar(ctx, 160, 365, 48, 35, 13);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(172, 400);
  ctx.lineTo(165, 411);
  ctx.lineTo(184, 400);
  ctx.stroke();

  ctx.fillStyle = '#E8C6D0';

  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(174 + i * 10, 382, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = CORES.secundario;
  ctx.font = '21px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('há poucos segundos', 1040, 385);

  ctx.restore();
}

export async function gerarImagemTellonym({
  configuracao,
  conteudo,
  anonimo,
  autor,
  destinatarios = [],
  numeroPublicacao = null
}) {
  const canvas = createCanvas(LARGURA, ALTURA);
  const ctx = canvas.getContext('2d');

  desenharFundo(ctx);
  desenharOrnamentos(ctx);

  const avatarAutor = anonimo
    ? null
    : await carregarImagem(autor?.avatar);

  desenharAutor(ctx, autor, anonimo, avatarAutor);

  await desenharDestinatarios(ctx, destinatarios);

  desenharMensagem(ctx, conteudo);

  desenharRodape(ctx);

  return canvas.toBuffer('image/png');
}
