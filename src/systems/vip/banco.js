import { banco } from '../../database/conexao.js';

export async function prepararBancoVIP() {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    await conexao.query(`
      CREATE TABLE IF NOT EXISTS devil_vip_configuracoes (
        guild_id VARCHAR(20) PRIMARY KEY,
        configuracoes JSONB NOT NULL DEFAULT '{}'::JSONB,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS devil_vips (
        id BIGSERIAL PRIMARY KEY,
        guild_id VARCHAR(20) NOT NULL,
        usuario_id VARCHAR(20) NOT NULL,
        tipo VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'ativo',
        expira_em TIMESTAMPTZ,
        aviso_expiracao_em TIMESTAMPTZ,
        cargo_vip_id VARCHAR(20),
        cargo_amigos_id VARCHAR(20),
        canal_voz_id VARCHAR(20),
        criado_por VARCHAR(20) NOT NULL,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        renovado_em TIMESTAMPTZ,
        atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      ALTER TABLE devil_vips
        DROP CONSTRAINT IF EXISTS devil_vip_usuario_unico;

      ALTER TABLE devil_vips
        DROP CONSTRAINT IF EXISTS devil_vip_tipo_valido;

      ALTER TABLE devil_vips
        ADD CONSTRAINT devil_vip_tipo_valido
        CHECK (tipo IN ('30_dias', 'permanente'));

      ALTER TABLE devil_vips
        DROP CONSTRAINT IF EXISTS devil_vip_status_valido;

      ALTER TABLE devil_vips
        ADD CONSTRAINT devil_vip_status_valido
        CHECK (
          status IN (
            'ativo',
            'cancelado',
            'expirado',
            'removido'
          )
        );

      ALTER TABLE devil_vips
        DROP CONSTRAINT IF EXISTS devil_vip_permanente_sem_expiracao;

      ALTER TABLE devil_vips
        ADD CONSTRAINT devil_vip_permanente_sem_expiracao
        CHECK (
          (tipo = 'permanente' AND expira_em IS NULL)
          OR
          (tipo = '30_dias' AND expira_em IS NOT NULL)
        );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_devil_vip_usuario_ativo
        ON devil_vips (guild_id, usuario_id)
        WHERE status = 'ativo';
      CREATE TABLE IF NOT EXISTS devil_vip_solicitacoes (
        id BIGSERIAL PRIMARY KEY,
        guild_id VARCHAR(20) NOT NULL,
        usuario_id VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pendente',
        criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        atendida_em TIMESTAMPTZ,
        CONSTRAINT devil_vip_solicitacao_status_valido
          CHECK (
            status IN ('pendente', 'atendida', 'cancelada')
          )
      );

      ALTER TABLE devil_vip_solicitacoes
        ALTER COLUMN atendida_em DROP DEFAULT;

      CREATE TABLE IF NOT EXISTS devil_vip_historico (
        id BIGSERIAL PRIMARY KEY,
        guild_id VARCHAR(20) NOT NULL,
        usuario_id VARCHAR(20) NOT NULL,
        administrador_id VARCHAR(20),
        acao VARCHAR(50) NOT NULL,
        detalhes JSONB NOT NULL DEFAULT '{}'::JSONB,
        criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_devil_vips_expiracao
        ON devil_vips (expira_em)
        WHERE status = 'ativo'
          AND tipo = '30_dias';

      CREATE INDEX IF NOT EXISTS idx_devil_vips_status
        ON devil_vips (guild_id, status);

      CREATE INDEX IF NOT EXISTS idx_devil_vips_cargo_amigos
        ON devil_vips (cargo_amigos_id);

      CREATE INDEX IF NOT EXISTS idx_devil_vip_solicitacoes_usuario
        ON devil_vip_solicitacoes (
          guild_id,
          usuario_id,
          criada_em DESC
        );

      CREATE INDEX IF NOT EXISTS idx_devil_vip_solicitacoes_pendentes
        ON devil_vip_solicitacoes (guild_id, status);

      CREATE INDEX IF NOT EXISTS idx_devil_vip_historico_usuario
        ON devil_vip_historico (
          guild_id,
          usuario_id,
          criado_em DESC
        );
    `);

    await conexao.query('COMMIT');

    console.log('Banco de dados do VIP preparado com sucesso!');
  } catch (erro) {
    await conexao.query('ROLLBACK');

    console.error(
      'Erro ao preparar o banco de dados do VIP:',
      erro
    );

    throw erro;
  } finally {
    conexao.release();
  }
}