
import { banco } from './conexao.js';

export async function criarTabelas() {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(`
      CREATE TABLE IF NOT EXISTS configuracoes (
        chave TEXT PRIMARY KEY,
        valor JSONB NOT NULL,
        atualizado_em TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS membros (
        id BIGSERIAL PRIMARY KEY,
        discord_id VARCHAR(20) NOT NULL,
        guild_id VARCHAR(20),
        verificado BOOLEAN NOT NULL DEFAULT FALSE,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS logs (
        id BIGSERIAL PRIMARY KEY,
        tipo TEXT NOT NULL,
        discord_id VARCHAR(20),
        detalhes JSONB,
        criado_em TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Migração de bancos que já possuem a tabela membros.
    await conexao.query(`
      ALTER TABLE membros
      ADD COLUMN IF NOT EXISTS guild_id VARCHAR(20);

      ALTER TABLE membros
      ALTER COLUMN verificado SET DEFAULT FALSE;

      UPDATE membros
      SET verificado = FALSE
      WHERE verificado IS NULL;
    `);

    // Remove a antiga unicidade global do Discord ID.
    await conexao.query(`
      ALTER TABLE membros
      DROP CONSTRAINT IF EXISTS membros_discord_id_key;
    `);

    // Agora cada membro é identificado dentro do seu servidor.
    await conexao.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
      idx_membros_guild_discord
      ON membros (guild_id, discord_id);

      CREATE INDEX IF NOT EXISTS
      idx_membros_discord
      ON membros (discord_id);

      CREATE INDEX IF NOT EXISTS
      idx_membros_verificados
      ON membros (guild_id, verificado);
    `);

    await conexao.query('COMMIT');

    console.log('Tabelas iniciais e migrações verificadas com sucesso!');

  } catch (erro) {
    await conexao.query('ROLLBACK');
    console.error('Erro ao preparar as tabelas:', erro);
    throw erro;

  } finally {
    conexao.release();
  }
}
