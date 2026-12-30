
import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Events
} from 'discord.js';

const requiredVariables = [
  'DISCORD_TOKEN',
  'OWNER_ID',
  'DATABASE_URL'
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    console.error(`Variável ausente: ${variable}`);
    process.exit(1);
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once(Events.ClientReady, (readyClient) => {
  console.log('--------------------------------');
  console.log(`DEVIL BOT conectado como ${readyClient.user.tag}`);
  console.log(`Prefixo: ${process.env.PREFIX || 'd!'}`);
  console.log('DIABAS está pronto!');
  console.log('--------------------------------');
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const prefix = process.env.PREFIX || 'd!';

  if (!message.content.startsWith(prefix)) return;

  if (message.author.id !== process.env.OWNER_ID) return;

  console.log(
    `Comando recebido: ${message.content.split(' ')[0]}`
  );
});

client.on(Events.Error, (error) => {
  console.error('Erro do Discord:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('Erro não tratado:', error);
});

client.login(process.env.DISCORD_TOKEN);
