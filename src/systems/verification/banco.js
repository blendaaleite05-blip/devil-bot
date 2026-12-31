
import { banco } from '../../database/conexao.js';

export async function prepararVerificacao() {
  await banco.query(`
    CREATE TABLE IF NOT EXISTS verificacoes (
      id BIGSERIAL PRIMARY KEY,
      solicitante_id VARCHAR(20) NOT NULL,
      indicador_id VARCHAR(20),
      guild_id VARCHAR(20),
      canal_id VARCHAR(20),
      metodo VARCHAR(20) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pendente',
      tentativas INTEGER NOT NULL DEFAULT 0,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expira_em TIMESTAMPTZ,
      respondido_em TIMESTAMPTZ
    );

    ALTER TABLE verificacoes
    ADD COLUMN IF NOT EXISTS guild_id VARCHAR(20);

    ALTER TABLE verificacoes
    ADD COLUMN IF NOT EXISTS canal_id VARCHAR(20);

    CREATE INDEX IF NOT EXISTS idx_verificacoes_solicitante
    ON verificacoes (solicitante_id);

    CREATE INDEX IF NOT EXISTS idx_verificacoes_indicador
    ON verificacoes (indicador_id);

    CREATE INDEX IF NOT EXISTS idx_verificacoes_guild
    ON verificacoes (guild_id);

    CREATE INDEX IF NOT EXISTS idx_verificacoes_expiracao
    ON verificacoes (expira_em)
    WHERE status = 'pendente';

    CREATE TABLE IF NOT EXISTS codigos_acesso (
      id BIGSERIAL PRIMARY KEY,
      codigo_hash TEXT UNIQUE NOT NULL,
      usos_maximos INTEGER NOT NULL DEFAULT 1,
      usos_atuais INTEGER NOT NULL DEFAULT 0,
      ativo BOOLEAN NOT NULL DEFAULT TRUE,
      expira_em TIMESTAMPTZ,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  console.log('Banco da verificação preparado!');
}
