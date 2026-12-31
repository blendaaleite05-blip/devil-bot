
import { banco } from '../../database/conexao.js';

export async function prepararVerificacao() {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(`
      CREATE TABLE IF NOT EXISTS verificacoes (
        id BIGSERIAL PRIMARY KEY,
        solicitante_id VARCHAR(20) NOT NULL,
        indicador_id VARCHAR(20),
        guild_id VARCHAR(20),
        canal_id VARCHAR(20),
        destino VARCHAR(20),
        metodo VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pendente',
        tentativas INTEGER NOT NULL DEFAULT 0,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expira_em TIMESTAMPTZ,
        respondido_em TIMESTAMPTZ,
        respondido_por VARCHAR(20)
      );

      ALTER TABLE verificacoes
        ADD COLUMN IF NOT EXISTS guild_id VARCHAR(20),
        ADD COLUMN IF NOT EXISTS indicador_id VARCHAR(20),
        ADD COLUMN IF NOT EXISTS canal_id VARCHAR(20),
        ADD COLUMN IF NOT EXISTS destino VARCHAR(20),
        ADD COLUMN IF NOT EXISTS tentativas INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS expira_em TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS respondido_em TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS respondido_por VARCHAR(20);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_solicitante
        ON verificacoes (guild_id, solicitante_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_indicador
        ON verificacoes (guild_id, indicador_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_guild
        ON verificacoes (guild_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_expiracao
        ON verificacoes (expira_em)
        WHERE status = 'pendente';

      CREATE INDEX IF NOT EXISTS idx_verificacoes_pendentes
        ON verificacoes (guild_id, solicitante_id, status);

      CREATE TABLE IF NOT EXISTS codigos_acesso (
        id BIGSERIAL PRIMARY KEY,
        codigo_hash TEXT UNIQUE NOT NULL,
        usos_maximos INTEGER NOT NULL DEFAULT 1,
        usos_atuais INTEGER NOT NULL DEFAULT 0,
        ativo BOOLEAN NOT NULL DEFAULT TRUE,
        expira_em TIMESTAMPTZ,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE codigos_acesso
        ADD COLUMN IF NOT EXISTS usos_maximos INTEGER NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS usos_atuais INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS expira_em TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW();

      CREATE INDEX IF NOT EXISTS idx_codigos_acesso_ativos
        ON codigos_acesso (ativo, expira_em);

      CREATE TABLE IF NOT EXISTS tentativas_codigo (
        guild_id VARCHAR(20) NOT NULL,
        discord_id VARCHAR(20) NOT NULL,
        tentativas INTEGER NOT NULL DEFAULT 0,
        inicio_janela TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        bloqueado_ate TIMESTAMPTZ,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (guild_id, discord_id)
      );

      CREATE INDEX IF NOT EXISTS idx_tentativas_codigo_bloqueio
        ON tentativas_codigo (bloqueado_ate);
    `);

    await conexao.query('COMMIT');

    console.log('Banco da verificação preparado com sucesso!');

  } catch (erro) {
    await conexao.query('ROLLBACK');
    console.error('Erro ao preparar o banco da verificação:', erro);
    throw erro;

  } finally {
    conexao.release();
  }
}

import { banco } from '../../database/conexao.js';

export async function prepararVerificacao() {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(`
      CREATE TABLE IF NOT EXISTS verificacoes (
        id BIGSERIAL PRIMARY KEY,
        solicitante_id VARCHAR(20) NOT NULL,
        indicador_id VARCHAR(20),
        guild_id VARCHAR(20),
        canal_id VARCHAR(20),
        destino VARCHAR(20),
        metodo VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pendente',
        tentativas INTEGER NOT NULL DEFAULT 0,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expira_em TIMESTAMPTZ,
        respondido_em TIMESTAMPTZ,
        respondido_por VARCHAR(20)
      );

      ALTER TABLE verificacoes
        ADD COLUMN IF NOT EXISTS guild_id VARCHAR(20),
        ADD COLUMN IF NOT EXISTS canal_id VARCHAR(20),
        ADD COLUMN IF NOT EXISTS destino VARCHAR(20),
        ADD COLUMN IF NOT EXISTS respondido_por VARCHAR(20),
        ADD COLUMN IF NOT EXISTS tentativas INTEGER NOT NULL DEFAULT 0;

      CREATE INDEX IF NOT EXISTS idx_verificacoes_solicitante
        ON verificacoes (guild_id, solicitante_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_indicador
        ON verificacoes (guild_id, indicador_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_guild
        ON verificacoes (guild_id);

      CREATE INDEX IF NOT EXISTS idx_verificacoes_expiracao
        ON verificacoes (expira_em)
        WHERE status = 'pendente';

      CREATE INDEX IF NOT EXISTS idx_verificacoes_pendentes
        ON verificacoes (guild_id, solicitante_id, status);

      CREATE TABLE IF NOT EXISTS codigos_acesso (
        id BIGSERIAL PRIMARY KEY,
        codigo_hash TEXT UNIQUE NOT NULL,
        usos_maximos INTEGER NOT NULL DEFAULT 1,
        usos_atuais INTEGER NOT NULL DEFAULT 0,
        ativo BOOLEAN NOT NULL DEFAULT TRUE,
        expira_em TIMESTAMPTZ,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE codigos_acesso
        ADD COLUMN IF NOT EXISTS usos_maximos INTEGER NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS usos_atuais INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS expira_em TIMESTAMPTZ;

      CREATE INDEX IF NOT EXISTS idx_codigos_acesso_ativos
        ON codigos_acesso (ativo, expira_em);

      CREATE TABLE IF NOT EXISTS tentativas_codigo (
        guild_id VARCHAR(20) NOT NULL,
        discord_id VARCHAR(20) NOT NULL,
        tentativas INTEGER NOT NULL DEFAULT 0,
        inicio_janela TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        bloqueado_ate TIMESTAMPTZ,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (guild_id, discord_id)
      );

      CREATE INDEX IF NOT EXISTS idx_tentativas_codigo_bloqueio
        ON tentativas_codigo (bloqueado_ate);
    `);

    await conexao.query('COMMIT');

    console.log('Banco da verificação preparado com sucesso!');

  } catch (erro) {
    await conexao.query('ROLLBACK');
    console.error('Erro ao preparar o banco da verificação:', erro);
    throw erro;

  } finally {
    conexao.release();
  }
}
