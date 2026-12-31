
import {
  Client,
  GatewayIntentBits,
  Events
} from 'discord.js';

import { config } from './config/ambiente.js';
import {
  banco,
  testarConexao
} from './database/conexao.js';

import { criarTabelas } from './database/tabelas.js';
import { carregarComandos } from './comandos/index.js';
import { carregarEventos } from './eventos/index.js';

import {
  prepararVerificacao
} from './sistemas/verificação/banco.js';

import {
  verificarSolicitacoesExpiradas
} from './sistemas/verificação/expiracao.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

let rotinaExpiracaoAtiva = false;

async function executarExpiracao() {
  try {
    const quantidade = await verificarSolicitacoesExpiradas(client);

    if (quantidade > 0) {
      console.log(
        `${quantidade} solicitação(ões) expirada(s).`
      );
    }
  } catch (erro) {
    console.error(
      'Erro na rotina de expiração:',
      erro
    );
  }
}

function iniciarRotinaExpiracao() {
  if (rotinaExpiracaoAtiva) return;

  rotinaExpiracaoAtiva = true;

  console.log('Rotina de expiração ativada!');

  executarExpiracao();

  setInterval(() => {
    executarExpiracao();
  }, 60_000);
}

async function iniciarBot() {
  try {
    await testarConexao();

    await criarTabelas();
    await prepararVerificacao();

    await carregarComandos();
    await carregarEventos(client);

    await client.login(config.token);

  } catch (erro) {
    console.error(
      'Não foi possível iniciar o DEVIL BOT:',
      erro
    );

    await banco.end().catch(() => {});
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
});

process.on('unhandledRejection', (erro) => {
  console.error('Erro não tratado:', erro);
});

iniciarBot();
