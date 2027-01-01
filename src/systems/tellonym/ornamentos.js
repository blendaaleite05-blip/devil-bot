
const CORES = {
  vermelho: '#B50932',
  vermelhoClaro: '#E52B50',
  vinho: '#650D25',
  prata: '#BDAEB5'
};

function desenharCereja(ctx, x, y, escala = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(escala, escala);

  ctx.strokeStyle = '#A8A0A4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(8, -8, 17, -13, 25, -17);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(25, -17);
  ctx.bezierCurveTo(31, -23, 36, -22, 39, -17);
  ctx.stroke();

  for (const [cx, cy] of [[-3, 13], [17, 15]]) {
    const gradiente = ctx.createRadialGradient(
      cx - 4, cy - 5, 1,
      cx, cy, 13
    );

    gradiente.addColorStop(0, '#F45B75');
    gradiente.addColorStop(0.45, '#B50932');
    gradiente.addColorStop(1, '#450817');

    ctx.fillStyle = gradiente;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - 4, cy - 5, 2, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function desenharBeijo(ctx, x, y, escala = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(escala, escala);

  ctx.globalAlpha = 0.58;
  ctx.fillStyle = '#A50931';
  ctx.shadowColor = '#B50932';
  ctx.shadowBlur = 8;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-13, -12, -27, -10, -25, 2);
  ctx.bezierCurveTo(-23, 12, -8, 20, 0, 25);
  ctx.bezierCurveTo(8, 20, 23, 12, 25, 2);
  ctx.bezierCurveTo(27, -10, 13, -12, 0, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function desenharBrilho(ctx, x, y, tamanho = 5) {
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = CORES.vermelhoClaro;
  ctx.shadowColor = CORES.vermelho;
  ctx.shadowBlur = 9;

  ctx.beginPath();
  ctx.moveTo(x, y - tamanho);
  ctx.lineTo(x + tamanho * 0.22, y - tamanho * 0.22);
  ctx.lineTo(x + tamanho, y);
  ctx.lineTo(x + tamanho * 0.22, y + tamanho * 0.22);
  ctx.lineTo(x, y + tamanho);
  ctx.lineTo(x - tamanho * 0.22, y + tamanho * 0.22);
  ctx.lineTo(x - tamanho, y);
  ctx.lineTo(x - tamanho * 0.22, y - tamanho * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function desenharDetalheInfernal(ctx, x, y, largura) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = CORES.prata;
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(
    x + largura * 0.25,
    y - 8,
    x + largura * 0.7,
    y + 8,
    x + largura,
    y
  );
  ctx.stroke();

  ctx.strokeStyle = CORES.vermelho;
  ctx.beginPath();
  ctx.moveTo(x + largura * 0.2, y + 5);
  ctx.lineTo(x + largura * 0.8, y + 5);
  ctx.stroke();

  ctx.restore();
}

export function desenharOrnamentosTellonym(ctx) {
  // Cereja pequena no canto superior direito.
  desenharCereja(ctx, 1040, 65, 0.65);

  // Marca de beijo discreta no canto inferior esquerdo.
  desenharBeijo(ctx, 72, 365, 0.65);

  // Pequenos brilhos e detalhes metálicos.
  desenharBrilho(ctx, 350, 55, 5);
  desenharBrilho(ctx, 1060, 310, 5);
  desenharBrilho(ctx, 90, 230, 4);

  desenharDetalheInfernal(ctx, 870, 390, 110);
}
