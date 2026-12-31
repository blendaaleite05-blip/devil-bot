import { banco } from '../../database/conexao.js';

export async function salvarConfiguracao(guildId, chave, valor) {
  await banco.query(
    `INSERT INTO configuracoes (chave, valor)
     VALUES ($1, $2)
     ON CONFLICT (chave)
     DO UPDATE SET
       valor = EXCLUDED.valor,
       atualizado_em = NOW()`,
    [`${guildId}:${chave}`, JSON.stringify(valor)]
  );
}

export async function obterConfiguracao(guildId, chave) {
  const resultado = await banco.query(
    `SELECT valor FROM configuracoes
     WHERE chave = $1`,
    [`${guildId}:${chave}`]
  );

  return resultado.rows[0]?.valor ?? null;
}
