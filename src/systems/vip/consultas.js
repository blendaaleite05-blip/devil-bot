
import { banco } from '../../database/conexao.js';

export async function obterVIPAtivo(guildId, usuarioId) {
  const resultado = await banco.query(
    `SELECT *
     FROM devil_vips
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'ativo'
     LIMIT 1`,
    [guildId, usuarioId]
  );

  return resultado.rows[0] || null;
}

export async function concederVIP({
  guildId,
  usuarioId,
  tipo,
  administradorId
}) {
  if (!['30_dias', 'permanente'].includes(tipo)) {
    throw new Error('Tipo de VIP inválido.');
  }

  const existente = await obterVIPAtivo(
    guildId,
    usuarioId
  );

  if (existente) {
    throw new Error('Esse membro já possui um VIP ativo.');
  }

  const resultado = await banco.query(
    `INSERT INTO devil_vips (
      guild_id,
      usuario_id,
      tipo,
      status,
      expira_em,
      criado_por
    )
    VALUES (
      $1,
      $2,
      $3,
      'ativo',
      CASE
        WHEN $3 = '30_dias'
          THEN NOW() + INTERVAL '30 days'
        ELSE NULL
      END,
      $4
    )
    RETURNING *`,
    [
      guildId,
      usuarioId,
      tipo,
      administradorId
    ]
  );

  await registrarHistorico({
    guildId,
    usuarioId,
    administradorId,
    acao: 'vip_concedido',
    detalhes: { tipo }
  });

  return resultado.rows[0];
}

export async function atualizarRecursosVIP({
  guildId,
  usuarioId,
  cargoVipId,
  cargoAmigosId,
  canalVozId
}) {
  const resultado = await banco.query(
    `UPDATE devil_vips
     SET
       cargo_vip_id = COALESCE($3, cargo_vip_id),
       cargo_amigos_id = COALESCE($4, cargo_amigos_id),
       canal_voz_id = COALESCE($5, canal_voz_id),
       atualizado_em = NOW()
     WHERE guild_id = $1
       AND usuario_id = $2
       AND status = 'ativo'
     RETURNING *`,
    [
      guildId,
      usuarioId,
      cargoVipId || null,
      cargoAmigosId || null,
      canalVozId || null
    ]
  );

  return resultado.rows[0] || null;
}

export async function registrarHistorico({
  guildId,
  usuarioId,
  administradorId = null,
  acao,
  detalhes = {}
}) {
  await banco.query(
    `INSERT INTO devil_vip_historico (
      guild_id,
      usuario_id,
      administrador_id,
      acao,
      detalhes
    )
    VALUES ($1, $2, $3, $4, $5)`,
    [
      guildId,
      usuarioId,
      administradorId,
      acao,
      JSON.stringify(detalhes)
    ]
  );
}

export async function salvarConfiguracaoVIP(
  guildId,
  configuracoes
) {
  await banco.query(
    `INSERT INTO devil_vip_configuracoes (
      guild_id,
      configuracoes,
      atualizado_em
    )
    VALUES ($1, $2, NOW())
    ON CONFLICT (guild_id)
    DO UPDATE SET
      configuracoes = devil_vip_configuracoes.configuracoes || EXCLUDED.configuracoes,
      atualizado_em = NOW()`,
    [
      guildId,
      JSON.stringify(configuracoes)
    ]
  );
}

export async function obterConfiguracaoVIP(guildId) {
  const resultado = await banco.query(
    `SELECT configuracoes
     FROM devil_vip_configuracoes
     WHERE guild_id = $1`,
    [guildId]
  );

  return resultado.rows[0]?.configuracoes || {};
}
