import { banco } from '../../database/conexao.js';

export async function prepararBancoTickets() {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(`
      CREATE TABLE IF NOT EXISTS devil_ticket_contadores (
        guild_id VARCHAR(20) PRIMARY KEY,
        proximo_numero BIGINT NOT NULL DEFAULT 1,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS devil_tickets (
        id BIGSERIAL PRIMARY KEY,
        guild_id VARCHAR(20) NOT NULL,
        numero BIGINT NOT NULL,
        canal_pai_id VARCHAR(20) NOT NULL,
        thread_id VARCHAR(20) UNIQUE,
        solicitante_id VARCHAR(20) NOT NULL,
        assunto_id VARCHAR(80) NOT NULL,
        assunto_nome VARCHAR(100) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'aberto',
        responsavel_id VARCHAR(20),
        canal_voz_id VARCHAR(20),
        encerrado_por VARCHAR(20),
        motivo_encerramento TEXT,
        transcricao TEXT,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        assumido_em TIMESTAMPTZ,
        encerrado_em TIMESTAMPTZ,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT devil_ticket_numero_unico
          UNIQUE (guild_id, numero),

        CONSTRAINT devil_ticket_status_valido
          CHECK (status IN ('aberto', 'fechado'))
      );

      CREATE TABLE IF NOT EXISTS devil_ticket_avaliacoes (
        id BIGSERIAL PRIMARY KEY,
        ticket_id BIGINT NOT NULL UNIQUE
          REFERENCES devil_tickets(id) ON DELETE CASCADE,
        guild_id VARCHAR(20) NOT NULL,
        solicitante_id VARCHAR(20) NOT NULL,
        responsavel_id VARCHAR(20),
        nota SMALLINT NOT NULL,
        comentario TEXT,
        mensagem_publicada_id VARCHAR(20),
        avaliado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT devil_ticket_nota_valida
          CHECK (nota BETWEEN 1 AND 5)
      );

      CREATE TABLE IF NOT EXISTS devil_ticket_historico (
        id BIGSERIAL PRIMARY KEY,
        ticket_id BIGINT NOT NULL
          REFERENCES devil_tickets(id) ON DELETE CASCADE,
        guild_id VARCHAR(20) NOT NULL,
        autor_id VARCHAR(20) NOT NULL,
        acao VARCHAR(50) NOT NULL,
        detalhes JSONB NOT NULL DEFAULT '{}'::JSONB,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS devil_ticket_edicoes (
        id BIGSERIAL PRIMARY KEY,
        ticket_id BIGINT NOT NULL
          REFERENCES devil_tickets(id) ON DELETE CASCADE,
        guild_id VARCHAR(20) NOT NULL,
        thread_id VARCHAR(20) NOT NULL,
        mensagem_id VARCHAR(20) NOT NULL,
        autor_id VARCHAR(20) NOT NULL,
        conteudo_anterior TEXT,
        conteudo_novo TEXT,
        editada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS devil_ticket_mensagens (
        mensagem_id VARCHAR(20) PRIMARY KEY,
        ticket_id BIGINT NOT NULL
          REFERENCES devil_tickets(id) ON DELETE CASCADE,
        guild_id VARCHAR(20) NOT NULL,
        thread_id VARCHAR(20) NOT NULL,
        autor_id VARCHAR(20) NOT NULL,
        conteudo TEXT,
        criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_devil_tickets_solicitante
        ON devil_tickets (guild_id, solicitante_id, status);

      CREATE INDEX IF NOT EXISTS idx_devil_tickets_responsavel
        ON devil_tickets (guild_id, responsavel_id);

      CREATE INDEX IF NOT EXISTS idx_devil_tickets_thread
        ON devil_tickets (thread_id);

      CREATE INDEX IF NOT EXISTS idx_devil_ticket_avaliacoes_guild
        ON devil_ticket_avaliacoes (guild_id, avaliado_em DESC);

      CREATE INDEX IF NOT EXISTS idx_devil_ticket_historico_ticket
        ON devil_ticket_historico (ticket_id, criado_em);

      CREATE INDEX IF NOT EXISTS idx_devil_ticket_edicoes_mensagem
        ON devil_ticket_edicoes (ticket_id, mensagem_id, editada_em);

      CREATE INDEX IF NOT EXISTS idx_devil_ticket_mensagens_ticket
        ON devil_ticket_mensagens (ticket_id, criada_em);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_devil_ticket_um_aberto_por_pessoa
        ON devil_tickets (guild_id, solicitante_id)
        WHERE status = 'aberto';
    `);

    await conexao.query('COMMIT');

    console.log('Banco de dados dos tickets preparado com sucesso!');
  } catch (erro) {
    await conexao.query('ROLLBACK');
    console.error('Erro ao preparar o banco dos tickets:', erro);
    throw erro;
  } finally {
    conexao.release();
  }
}