
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { desenharOrnamentosTellonym } from './ornamentos.js';

const LARGURA = 1100;
const ALTURA = 430;

const CORES_PADRAO = {
  vermelho: '#B50932',
  vermelhoClaro: '#F02B55',
  vermelhoEscuro: '#650D25',
  branco: '#F8E9ED',
  prata: '#BDAEB5',
  secundario: '#C7AEB7'
};

function obterCores(configuracao) {
  const visual = configuracao?.visual || {};
  const corPrincipal = configuracao?.painel?.cor;

  return {
    ...CORES_PADRAO,
    vermelho: corPrincipal || visual.corDetalhes || CORES_PADRAO.vermelho,
    vermelhoClaro: corPrincipal || visual.corDetalhes || CORES_PADRAO.vermelhoClaro,
    vermelhoEscuro: corPrincipal || visual.corBorda || CORES_PADRAO.vermelhoEscuro,
    branco: visual.corTexto || CORES_PADRAO.branco,
    prata: CORES_PADRAO.prata,
    secundario: visual.corTextoSecundario || CORES_PADRAO.secundario
  };
}

function arredondar(ctx, x, y, largura, altura, raio) {
  ctx.beginPath();
  ctx.roundRect(x, y, largura, altura, raio);
}

function carregarImagem(url) {
  if (!url) return Promise.resolve(null);
  return loadImage(url).catch(() => null);
}

function desenharFundo(ctx, cores, configuracao) {
  const visual = configuracao?.visual || {};
  const corFundo = visual.corFundo || '#10090D';

  ctx.fillStyle = corFundo;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  const brilho = ctx.createRadialGradient(550, 10, 10, 550, 10, 520);
  brilho.addColorStop(0, 'rgba(160, 0, 43, 0.24)');
  brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  ctx.save();
  ctx.shadowColor = cores.vermelho;
  ctx.shadowBlur = 20;
  ctx.strokeStyle = cores.vermelhoEscuro;
  ctx.lineWidth = 3;
  arredondar(ctx, 18, 18, 1064, 394, 25);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = cores.vermelhoClaro;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  arredondar(ctx, 27, 27, 1046, 376, 19);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = cores.vermelho;

  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(1000 + i * 12, 270 + i * 12, 100 - i * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

async function desenharAvatar(ctx, imagem, x, y, tamanho, cores) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + tamanho / 2, y + tamanho / 2, tamanho / 2, 0, Math.PI * 2);
  ctx.clip();

  if (imagem) {
    ctx.drawImage(imagem, x, y, tamanho, tamanho);
  } else {
    ctx.fillStyle = cores.vermelhoEscuro;
    ctx.fillRect(x, y, tamanho, tamanho);
    ctx.fillStyle = cores.branco;
    ctx.font = `bold ${tamanho * 0.45}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + tamanho / 2, y + tamanho / 2);
  }

  ctx.restore();

  ctx.save();
  ctx.shadowColor = cores.vermelhoClaro;
  ctx.shadowBlur = 13;
  ctx.strokeStyle = cores.vermelhoClaro;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + tamanho / 2, y + tamanho / 2, tamanho / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function desenharDiscord(ctx, x, y, tamanho, cores) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(tamanho / 100, tamanho / 100);
  ctx.fillStyle = cores.vermelhoClaro;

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

  ctx.fillStyle = cores.vermelhoEscuro;
  ctx.beginPath();
  ctx.ellipse(35, 50, 6, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(65, 50, 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function desenharCoroa(ctx, x, y, cores) {
  ctx.save();
  ctx.fillStyle = cores.vermelho;
  ctx.strokeStyle = cores.vermelhoClaro;
  ctx.lineWidth = 2;
  ctx.shadowColor = cores.vermelhoClaro;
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
  const original = String(texto);

  while (fonte > minimo) {
    ctx.font = `bold ${fonte}px sans-serif`;
    if (ctx.measureText(original).width <= largura) break;
    fonte--;
  }

  ctx.font = `bold ${fonte}px sans-serif`;

  let final = original;

  while (final.length && ctx.measureText(`${final}…`).width > largura) {
    final = final.slice(0, -1);
  }

  const textoFinal = final.length < original.length
    ? `${final}…`
    : final;

  ctx.fillText(textoFinal, x, y);

  return {
    fonte,
    largura: ctx.measureText(textoFinal).width
  };
}

async function desenharAutor(ctx, autor, anonimo, avatar, cores, configuracao) {
  const x = 130;
  const y = 92;

  if (anonimo) {
    ctx.save();
    ctx.shadowColor = cores.vermelhoClaro;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = cores.vermelhoClaro;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 42, y + 42, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    desenharDiscord(ctx, x + 7, y + 7, 70, cores);
  } else {
    await desenharAvatar(ctx, avatar, x, y, 84, cores);
  }

  const nome = anonimo ? 'Anônimo' : autor?.nome || 'Membro';

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = cores.branco;

  const resultadoNome = textoAjustado(
    ctx,
    nome,
    245,
    103,
    anonimo ? 310 : 235,
    32,
    18
  );

  if (!anonimo && configuracao?.visual?.coroaAtivada !== false) {
    desenharCoroa(
      ctx,
      245 + resultadoNome.largura + 9,
      101,
      cores
    );
  }

  ctx.fillStyle = anonimo ? cores.secundario : cores.vermelhoClaro;
  ctx.font = '22px sans-serif';
  ctx.fillText(
    anonimo ? '@anonimo' : autor?.arroba || '@membro',
    245,
    148
  );
}

async function desenharDestinatarios(ctx, destinatarios, cores) {
  const x = 770;
  const y = 91;
  const alturaLinha = 29;
  const lista = destinatarios.slice(0, 5);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = cores.vermelhoClaro;
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText('Mencionados', x, 53);

  if (lista.length === 0) {
    ctx.fillStyle = cores.secundario;
    ctx.font = 'italic 16px sans-serif';
    ctx.fillText('Ninguém mencionado', x, y + 8);
    return;
  }

  for (let i = 0; i < lista.length; i++) {
    const pessoa = lista[i];
    const linhaY = y + i * alturaLinha;
    const avatar = await carregarImagem(pessoa.avatar);
    const nome = pessoa.nome || 'Membro';

    ctx.font = '17px sans-serif';
    ctx.fillStyle = cores.branco;
    ctx.textBaseline = 'middle';

    textoAjustado(ctx, nome, x, linhaY + 15, 205, 17, 11);

    await desenharAvatar(ctx, avatar, x + 218, linhaY, 27, cores);
  }
}

function quebrarTexto(ctx, texto, larguraMaxima) {
  const palavras = String(texto).split(/\s+/);
  const linhas = [];
  let linha = '';

  for (const palavraOriginal of palavras) {
    let palavra = palavraOriginal;

    if (ctx.measureText(palavra).width > larguraMaxima) {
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

    if (ctx.measureText(teste).width > larguraMaxima && linha) {
      linhas.push(linha);
      linha = palavra;
    } else {
      linha = teste;
    }
  }

  if (linha) linhas.push(linha);
  return linhas;
}

function desenharMensagem(ctx, conteudo, cores) {
  ctx.save();

  ctx.fillStyle = cores.branco;
  ctx.font = '25px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const linhas = quebrarTexto(ctx, conteudo, 850);
  const limite = 2;
  const visiveis = linhas.slice(0, limite);

  if (linhas.length > limite) {
    let ultima = visiveis[limite - 1];

    while (ultima.length && ctx.measureText(`${ultima}…`).width > 850) {
      ultima = ultima.slice(0, -1);
    }

    visiveis[limite - 1] = `${ultima}…`;
  }

  visiveis.forEach((linha, indice) => {
    ctx.fillText(linha, 130, 260 + indice * 34);
  });

  ctx.restore();
}

function desenharRodape(ctx, cores, dataPublicacao = new Date()) {
  ctx.save();

  ctx.strokeStyle = cores.vermelho;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(125, 345);
  ctx.lineTo(1075, 345);
  ctx.stroke();

  ctx.strokeStyle = cores.prata;
  ctx.lineWidth = 3;
  arredondar(ctx, 160, 365, 48, 35, 13);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(172, 400);
  ctx.lineTo(165, 411);
  ctx.lineTo(184, 400);
  ctx.stroke();

  ctx.fillStyle = cores.prata;

  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(174 + i * 10, 382, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const horario = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo'
  }).format(dataPublicacao);

  ctx.fillStyle = cores.secundario;
  ctx.font = '19px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(horario, 1040, 385);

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
  const largura = LARGURA;
  const altura = ALTURA;

  const canvas = createCanvas(largura, altura);
  const ctx = canvas.getContext('2d');
  const cores = obterCores(configuracao);

  desenharFundo(ctx, cores, configuracao);
  desenharOrnamentosTellonym(ctx);

  const avatarAutor = anonimo
    ? null
    : await carregarImagem(autor?.avatar);

  await desenharAutor(
    ctx,
    autor,
    anonimo,
    avatarAutor,
    cores,
    configuracao
  );

  await desenharDestinatarios(ctx, destinatarios, cores);
  desenharMensagem(ctx, conteudo, cores);
  desenharRodape(ctx, cores, new Date());

  return canvas.toBuffer('image/png');
}
