
import { banco } from '../../database/conexao.js';

export async function criarIndicacao(solicitanteId, indicadorId) {
  if (solicitanteId === indicadorId) {
    throw new Error('Você não pode indicar a si mesmo.');
  }

  const resultado = await banco.query(
    `SELECT id FROM verificacoes
     WHERE solicitante_id = $1
     AND status = 'pendente'
     LIMIT 1`,
    [solicitanteId]
  );

  if (resultado.rows.length > 0) {
    throw new Error('Você já possui uma solicitação pendente.');
  }

  const indicacaoAnterior = await banco.query(
    `SELECT id FROM verificacoes
     WHERE indicador_id = $1
     AND status IN ('pendente', 'aprovada')
     LIMIT 1`,
    [indicadorId]
  );

  if (indicacaoAnterior.rows.length > 0) {
    throw new Error('Esta pessoa já possui uma indicação registrada.');
  }

  const solicitacao = await banco.query(
    `INSERT INTO verificacoes
      (solicitante_id, indicador_id, metodo, status, expira_em)
     VALUES ($1, $2, 'indicacao', 'pendente', NOW() + INTERVAL '24 hours')
     RETURNING id`,
    [solicitanteId, indicadorId]
  );

  return solicitacao.rows[0].id;
}

export async function consultarIndicacao(id) {
  const resultado = await banco.query(
    `SELECT * FROM verificacoes WHERE id = $1`,
    [id]
  );

  return resultado.rows[0] ?? null;
}
