import { banco } from '../../database/conexao.js';

export async function prepararVerificacao() {
  await banco.query(`
    CREATE TABLE IF NOT EXISTS verificacoes (
      id BIGSERIAL PRIMARY KEY,
      solicitante_id VARCHAR(20) NOT NULL,
      indicador_id VARCHAR(20),
      metodo VARCHAR(20) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pendente',
      tentativas INTEGER NOT NULL DEFAULT 0,
      criado_em TIMESTAMPTZ DEFAULT NOW(),
      atualizado_em TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS codigos_acesso (
      id BIGSERIAL PRIMARY KEY,
      codigo_hash TEXT UNIQUE NOT NULL,
      usos_maximos INTEGER NOT NULL DEFAULT 1,
      usos_atuais INTEGER NOT NULL DEFAULT 0,
      expira_em TIMESTAMPTZ,
      ativo BOOLEAN NOT NULL DEFAULT TRUE,
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}
