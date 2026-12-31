
import { banco } from '../../database/conexao.js';

export async function prepararBancoTellonym() {
  await banco.query(`
    CREATE TABLE IF NOT EXISTS tellonym_configuracoes (
      guild_id VARCHAR(20) PRIMARY KEY,
      configuracoes JSONB NOT NULL DEFAULT '{}'::jsonb,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tellonym_publicacoes (
      id BIGSERIAL PRIMARY KEY,
      guild_id VARCHAR(20) NOT NULL,
      autor_id VARCHAR(20) NOT NULL,
      anonimo BOOLEAN NOT NULL DEFAULT TRUE,
      conteudo TEXT NOT NULL,
      destinatarios JSONB NOT NULL DEFAULT '[]'::jsonb,
      dados_autor JSONB NOT NULL DEFAULT '{}'::jsonb,
      mensagem_discord_id VARCHAR(20),
      canal_discord_id VARCHAR(20),
      quantidade_comentarios INTEGER NOT NULL DEFAULT 0,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tellonym_comentarios (
      id BIGSERIAL PRIMARY KEY,
      publicacao_id BIGINT NOT NULL
        REFERENCES tellonym_publicacoes(id)
        ON DELETE CASCADE,
      autor_id VARCHAR(20) NOT NULL,
      conteudo TEXT NOT NULL,
      dados_autor JSONB NOT NULL DEFAULT '{}'::jsonb,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS
      idx_tellonym_publicacoes_guild
      ON tellonym_publicacoes(guild_id, criado_em DESC);

    CREATE INDEX IF NOT EXISTS
      idx_tellonym_publicacoes_autor
      ON tellonym_publicacoes(guild_id, autor_id);

    CREATE INDEX IF NOT EXISTS
      idx_tellonym_comentarios_publicacao
      ON tellonym_comentarios(publicacao_id, criado_em ASC);
  `);

  console.log('Banco de dados do Tellonym preparado!');
}

export async function obterConfiguracaoTellonym(guildId) {
  const resultado = await banco.query(
    `SELECT configuracoes
     FROM tellonym_configuracoes
     WHERE guild_id = $1`,
    [guildId]
  );

  return resultado.rows[0]?.configuracoes || {};
}

export async function salvarConfiguracaoTellonym(guildId, configuracoes) {
  await banco.query(
    `INSERT INTO tellonym_configuracoes
      (guild_id, configuracoes, atualizado_em)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (guild_id)
     DO UPDATE SET
       configuracoes = EXCLUDED.configuracoes,
       atualizado_em = NOW()`,
    [guildId, JSON.stringify(configuracoes)]
  );

  return true;
}

export async function registrarTellonym({
  guildId,
  autorId,
  anonimo,
  conteudo,
  destinatarios = [],
  dadosAutor = {},
  mensagemDiscordId = null,
  canalDiscordId = null
}) {
  const resultado = await banco.query(
    `INSERT INTO tellonym_publicacoes (
      guild_id,
      autor_id,
      anonimo,
      conteudo,
      destinatarios,
      dados_autor,
      mensagem_discord_id,
      canal_discord_id
    )
    VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)
    RETURNING *`,
    [
      guildId,
      autorId,
      anonimo,
      conteudo,
      JSON.stringify(destinatarios),
      JSON.stringify(dadosAutor),
      mensagemDiscordId,
      canalDiscordId
    ]
  );

  return resultado.rows[0];
}

export async function obterTellonym(publicacaoId) {
  const resultado = await banco.query(
    `SELECT *
     FROM tellonym_publicacoes
     WHERE id = $1`,
    [publicacaoId]
  );

  return resultado.rows[0] || null;
}

export async function registrarComentarioTellonym({
  publicacaoId,
  autorId,
  conteudo,
  dadosAutor = {}
}) {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const publicacao = await conexao.query(
      `SELECT id
       FROM tellonym_publicacoes
       WHERE id = $1
       FOR UPDATE`,
      [publicacaoId]
    );

    if (!publicacao.rows.length) {
      throw new Error('Tellonym não encontrado.');
    }

    const comentario = await conexao.query(
      `INSERT INTO tellonym_comentarios (
        publicacao_id,
        autor_id,
        conteudo,
        dados_autor
      )
      VALUES ($1, $2, $3, $4::jsonb)
      RETURNING *`,
      [
        publicacaoId,
        autorId,
        conteudo,
        JSON.stringify(dadosAutor)
      ]
    );

    await conexao.query(
      `UPDATE tellonym_publicacoes
       SET quantidade_comentarios = quantidade_comentarios + 1
       WHERE id = $1`,
      [publicacaoId]
    );

    await conexao.query('COMMIT');

    return comentario.rows[0];

  } catch (erro) {
    await conexao.query('ROLLBACK');
    throw erro;

  } finally {
    conexao.release();
  }
}

export async function listarComentariosTellonym(publicacaoId) {
  const resultado = await banco.query(
    `SELECT *
     FROM tellonym_comentarios
     WHERE publicacao_id = $1
     ORDER BY criado_em ASC`,
    [publicacaoId]
  );

  return resultado.rows;
}
