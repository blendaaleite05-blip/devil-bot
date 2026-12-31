
import { banco } from './conexao.js';

export async function criarTabelas() {
  await banco.query(`
    CREATE TABLE IF NOT EXISTS configuracoes (
      chave TEXT PRIMARY KEY,
      valor JSONB NOT NULL,
      atualizado_em TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS membros (
      id BIGSERIAL PRIMARY KEY,
      discord_id VARCHAR(20) UNIQUE NOT NULL,
      verificado BOOLEAN DEFAULT FALSE,
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS logs (
      id BIGSERIAL PRIMARY KEY,
      tipo TEXT NOT NULL,
      discord_id VARCHAR(20),
      detalhes JSONB,
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  console.log('Tabelas iniciais verificadas com sucesso!');
}
