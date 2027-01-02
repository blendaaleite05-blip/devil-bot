
import {
  Client,
  GatewayIntentBits,
  Events,
  Partials
} from 'discord.js';

import { createServer } from 'node:http';

import { config } from './config/ambiente.js';

import {
  banco,
  testarConexao
} from './database/conexao.js';

import { criarTabelas } from './database/tabelas.js';
import { carregarComandos } from './commands/index.js';
import { carregarEventos } from './eventos/index.js';

import {
  prepararVerificacao
} from './systems/verification/banco.js';

import {
  prepararBancoTickets
} from './systems/tickets/banco.js';

import {
  prepararBancoTellonym
} from './systems/tellonym/banco.js';

import {
  prepararBancoVIP
} from './systems/vip/banco.js';

import {
  verificarSolicitacoesExpiradas
} from './systems/verification/expiracao.js';

import {
  verificarVIPs
} from './systems/vip/rotina.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],

  partials: [
    Partials.Message
  ]
});

// Servidor HTTP para o Render e o UptimeRobot.
const servidorHTTP = createServer((req, res) => {
  const caminho = new URL(
    req.url,
    `http://${req.headers.host || 'localhost'}`
  ).pathname;

  if (caminho === '/' || caminho === '/health') {
    const online = client.isReady();

    res.writeHead(online ? 200 : 503, {
      'Content-Type': 'application/json; charset=utf-8'
    });

    res.end(JSON.stringify({
      servico: 'DEVIL BOT',
      servidor: 'DIABAS',
      status: online ? 'online' : 'inicializando',
      discord: online
    }));

    return;
  }

  res.writeHead(404, {
    'Content-Type': 'application/json; charset=utf-8'
  });

  res.end(JSON.stringify({
    erro: 'Rota não encontrada'
  }));
});

const PORT = Number(process.env.PORT) || 3000;

servidorHTTP.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor HTTP ativo na porta ${PORT}`);
});

let rotinaExpiracaoAtiva = false;
let rotinaVIPAtiva = false;

async function executarExpiracao() {
  try {
    const resultado = await verificarSolicitacoesExpiradas(client);

    if (
      resultado.expiradas > 0 ||
      resultado.canaisRemovidos > 0
    ) {
      console.log(
        `Expiração: ${resultado.expiradas} solicitação(ões) expirada(s); ${resultado.canaisRemovidos} canal(is) removido(s).`
      );
    }
  } catch (erro) {
    console.error('Erro na rotina de expiração:', erro);
  }
}

function iniciarRotinaExpiracao() {
  if (rotinaExpiracaoAtiva) return;

  rotinaExpiracaoAtiva = true;

  console.log('Rotina de expiração ativada!');

  executarExpiracao();

  setInterval(executarExpiracao, 60_000);
}

async function executarRotinaVIP() {
  try {
    const resultado = await verificarVIPs(client);

    if (resultado.avisos > 0 || resultado.expirados > 0) {
      console.log(
        `VIP: ${resultado.avisos} aviso(s) enviado(s); ${resultado.expirados} VIP(s) expirado(s).`
      );
    }
  } catch (erro) {
    console.error('Erro na rotina VIP:', erro);
  }
}

function iniciarRotinaVIP() {
  if (rotinaVIPAtiva) return;

  rotinaVIPAtiva = true;

  console.log('Rotina VIP ativada!');

  executarRotinaVIP();

  setInterval(executarRotinaVIP, 60_000);
}

async function iniciarBot() {
  try {
    await testarConexao();

    await criarTabelas();
    await prepararVerificacao();
    await prepararBancoTickets();
    await prepararBancoTellonym();
    await prepararBancoVIP();

    await carregarComandos();
    await carregarEventos(client);

    await client.login(config.token);

  } catch (erro) {
    console.error(
      'Não foi possível iniciar o DEVIL BOT:',
      erro
    );

    await banco.end().catch(() => {});
    servidorHTTP.close();

    process.exit(1);
  }
}

client.once(Events.ClientReady, (bot) => {
  console.log('--------------------------------');
  console.log(`DEVIL BOT conectado como ${bot.user.tag}`);
  console.log(`Prefixo: ${config.prefix}`);
  console.log('DIABAS está pronto!');
  console.log('--------------------------------');

  iniciarRotinaExpiracao();
  iniciarRotinaVIP();
});

process.on('unhandledRejection', (erro) => {
  console.error('Erro não tratado:', erro);
});

process.on('SIGTERM', async () => {
  console.log('Encerrando DEVIL BOT...');

  client.destroy();

  await banco.end().catch(() => {});

  servidorHTTP.close(() => {
    process.exit(0);
  });
});

iniciarBot();
