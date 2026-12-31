import 'dotenv/config';

const obrigatorias = [
  'DISCORD_TOKEN',
  'OWNER_ID',
  'DATABASE_URL'
];

for (const variavel of obrigatorias) {
  if (!process.env[variavel]) {
    console.error(`Variável ausente: ${variavel}`);
    process.exit(1);
  }
}

export const config = Object.freeze({
  token: process.env.DISCORD_TOKEN,
  ownerId: process.env.OWNER_ID,
  databaseUrl: process.env.DATABASE_URL,
  prefix: process.env.PREFIX || 'd!',
  ambiente: process.env.NODE_ENV || 'production'
});
