
import { banco } from '../../database/conexao.js';

export async function criarIndicacao(solicitanteId, indicadorId) {
  if (solicitanteId === indicadorId) {
    throw new Error('Você não pode indicar a si mesmo.');
  }

  // Confere se quem está indicando já foi verificado.
  const indicador = await banco.query(
    `SELECT verificado
     FROM membros
     WHERE discord_id = $1`,
    [indicadorId]
  );

  if (
    indicador.rows.length === 0 ||
    indicador.rows[0].verificado !== true
  ) {
    throw new Error(
      'Essa pessoa ainda não possui acesso liberado ao servidor.'
    );
  }

  // Impede o solicitante de manter duas solicitações pendentes.
  const pendente = await banco.query(
    `SELECT id
     FROM verificacoes
     WHERE solicitante_id = $1
     AND status = 'pendente'
     LIMIT 1`,
    [solicitanteId]
  );

  if (pendente.rows.length > 0) {
    throw new Error('Você já possui uma solicitação pendente.');
  }

  // Registra a nova solicitação.
  const solicitacao = await banco.query(
    `INSERT INTO verificacoes
      (solicitante_id, indicador_id, metodo, status, expira_em)
     VALUES ($1, $2, 'indicacao', 'pendente',
       NOW() + INTERVAL '24 hours')
     RETURNING id`,
    [solicitanteId, indicadorId]
  );

  return solicitacao.rows[0].id;
}

export async function consultarIndicacao(id) {
  const resultado = await banco.query(
    `SELECT *
     FROM verificacoes
     WHERE id = $1`,
    [id]
  );

  return resultado.rows[0] ?? null;
}
