import { banco } from '../../database/conexao.js';

function montarFiltros({
  guildId,
  inicio = null,
  fim = null,
  assuntoId = null,
  responsavelId = null
}) {
  const valores = [guildId];
  const condicoes = ['t.guild_id = $1'];

  if (inicio) {
    valores.push(inicio);
    condicoes.push(`t.criado_em >= $${valores.length}`);
  }

  if (fim) {
    valores.push(fim);
    condicoes.push(`t.criado_em < $${valores.length}`);
  }

  if (assuntoId) {
    valores.push(assuntoId);
    condicoes.push(`t.assunto_id = $${valores.length}`);
  }

  if (responsavelId) {
    valores.push(responsavelId);
    condicoes.push(`t.responsavel_id = $${valores.length}`);
  }

  return {
    valores,
    where: condicoes.join(' AND ')
  };
}

export async function obterEstatisticasTickets(filtros) {
  const { valores, where } = montarFiltros(filtros);

  const resultado = await banco.query(
    `
    SELECT
      COUNT(*)::INTEGER AS total,
      COUNT(*) FILTER (
        WHERE t.status = 'aberto'
      )::INTEGER AS abertos,
      COUNT(*) FILTER (
        WHERE t.status = 'fechado'
      )::INTEGER AS fechados,
      COUNT(*) FILTER (
        WHERE t.responsavel_id IS NOT NULL
      )::INTEGER AS atendidos,
      COUNT(*) FILTER (
        WHERE t.responsavel_id IS NULL
      )::INTEGER AS sem_responsavel,
      ROUND(
        AVG(EXTRACT(EPOCH FROM (
          t.encerrado_em - t.criado_em
        )) / 3600)::NUMERIC,
        2
      ) AS media_horas_ate_fechamento
    FROM devil_tickets t
    WHERE ${where}
    `,
    valores
  );

  const dados = resultado.rows[0];

  return {
    total: Number(dados.total || 0),
    abertos: Number(dados.abertos || 0),
    fechados: Number(dados.fechados || 0),
    atendidos: Number(dados.atendidos || 0),
    semResponsavel: Number(dados.sem_responsavel || 0),
    mediaHorasAteFechamento:
      Number(dados.media_horas_ate_fechamento || 0)
  };
}

export async function obterEstatisticasAvaliacoes(filtros) {
  const { valores, where } = montarFiltros(filtros);

  const resultado = await banco.query(
    `
    SELECT
      COUNT(a.id)::INTEGER AS total,
      ROUND(AVG(a.nota)::NUMERIC, 2) AS media,
      COUNT(a.id) FILTER (
        WHERE a.nota >= 4
      )::INTEGER AS positivas,
      COUNT(a.id) FILTER (
        WHERE a.nota <= 2
      )::INTEGER AS negativas,
      COUNT(a.id) FILTER (
        WHERE a.nota = 3
      )::INTEGER AS neutras
    FROM devil_tickets t
    LEFT JOIN devil_ticket_avaliacoes a
      ON a.ticket_id = t.id
    WHERE ${where}
    `,
    valores
  );

  const dados = resultado.rows[0];
  const total = Number(dados.total || 0);
  const positivas = Number(dados.positivas || 0);

  return {
    total,
    media: Number(dados.media || 0),
    positivas,
    negativas: Number(dados.negativas || 0),
    neutras: Number(dados.neutras || 0),
    percentualPositivo: total
      ? Number(((positivas / total) * 100).toFixed(2))
      : 0
  };
}

export async function obterEstatisticasPorAssunto(filtros) {
  const { valores, where } = montarFiltros(filtros);

  const resultado = await banco.query(
    `
    SELECT
      t.assunto_id,
      t.assunto_nome,
      COUNT(*)::INTEGER AS total,
      COUNT(*) FILTER (
        WHERE t.status = 'aberto'
      )::INTEGER AS abertos,
      COUNT(*) FILTER (
        WHERE t.status = 'fechado'
      )::INTEGER AS fechados
    FROM devil_tickets t
    WHERE ${where}
    GROUP BY t.assunto_id, t.assunto_nome
    ORDER BY total DESC, t.assunto_nome ASC
    `,
    valores
  );

  return resultado.rows.map(item => ({
    assuntoId: item.assunto_id,
    assuntoNome: item.assunto_nome,
    total: Number(item.total),
    abertos: Number(item.abertos),
    fechados: Number(item.fechados)
  }));
}

export async function obterEstatisticasPorSuporte(filtros) {
  const { valores, where } = montarFiltros(filtros);

  const resultado = await banco.query(
    `
    SELECT
      t.responsavel_id,
      COUNT(*)::INTEGER AS total,
      COUNT(*) FILTER (
        WHERE t.status = 'aberto'
      )::INTEGER AS abertos,
      COUNT(*) FILTER (
        WHERE t.status = 'fechado'
      )::INTEGER AS fechados,
      COUNT(a.id)::INTEGER AS avaliacoes,
      ROUND(AVG(a.nota)::NUMERIC, 2) AS media_avaliacao,
      COUNT(a.id) FILTER (
        WHERE a.nota >= 4
      )::INTEGER AS positivas
    FROM devil_tickets t
    LEFT JOIN devil_ticket_avaliacoes a
      ON a.ticket_id = t.id
    WHERE ${where}
      AND t.responsavel_id IS NOT NULL
    GROUP BY t.responsavel_id
    ORDER BY total DESC
    `,
    valores
  );

  return resultado.rows.map(item => ({
    responsavelId: item.responsavel_id,
    total: Number(item.total),
    abertos: Number(item.abertos),
    fechados: Number(item.fechados),
    avaliacoes: Number(item.avaliacoes),
    mediaAvaliacao: Number(item.media_avaliacao || 0),
    positivas: Number(item.positivas)
  }));
}

export async function gerarRelatorioTickets(filtros) {
  const [
    tickets,
    avaliacoes,
    assuntos,
    suportes
  ] = await Promise.all([
    obterEstatisticasTickets(filtros),
    obterEstatisticasAvaliacoes(filtros),
    obterEstatisticasPorAssunto(filtros),
    obterEstatisticasPorSuporte(filtros)
  ]);

  return {
    geradoEm: new Date().toISOString(),
    filtros: {
      inicio: filtros.inicio || null,
      fim: filtros.fim || null,
      assuntoId: filtros.assuntoId || null,
      responsavelId: filtros.responsavelId || null
    },
    tickets,
    avaliacoes,
    assuntos,
    suportes
  };
}

function escaparCSV(valor) {
  const texto = String(valor ?? '');
  return `"${texto.replace(/"/g, '""')}"`;
}

export function gerarCSVRelatorio(relatorio) {
  const linhas = [
    'RELATORIO DE TICKETS DIABAS',
    `Gerado em;${escaparCSV(relatorio.geradoEm)}`,
    '',
    'RESUMO',
    'Indicador;Valor',
    `Total de tickets;${relatorio.tickets.total}`,
    `Tickets abertos;${relatorio.tickets.abertos}`,
    `Tickets fechados;${relatorio.tickets.fechados}`,
    `Tickets atendidos;${relatorio.tickets.atendidos}`,
    `Sem responsavel;${relatorio.tickets.semResponsavel}`,
    `Media de horas ate fechamento;${relatorio.tickets.mediaHorasAteFechamento}`,
    '',
    'AVALIACOES',
    'Indicador;Valor',
    `Total de avaliacoes;${relatorio.avaliacoes.total}`,
    `Media das notas;${relatorio.avaliacoes.media}`,
    `Avaliacoes positivas;${relatorio.avaliacoes.positivas}`,
    `Avaliacoes neutras;${relatorio.avaliacoes.neutras}`,
    `Avaliacoes negativas;${relatorio.avaliacoes.negativas}`,
    `Percentual positivo;${relatorio.avaliacoes.percentualPositivo}%`,
    '',
    'POR ASSUNTO',
    'Assunto;Total;Abertos;Fechados'
  ];

  for (const assunto of relatorio.assuntos) {
    linhas.push([
      escaparCSV(assunto.assuntoNome),
      assunto.total,
      assunto.abertos,
      assunto.fechados
    ].join(';'));
  }

  linhas.push(
    '',
    'POR SUPORTE',
    'Responsavel ID;Total;Abertos;Fechados;Avaliacoes;Media;Positivas'
  );

  for (const suporte of relatorio.suportes) {
    linhas.push([
      escaparCSV(suporte.responsavelId),
      suporte.total,
      suporte.abertos,
      suporte.fechados,
      suporte.avaliacoes,
      suporte.mediaAvaliacao,
      suporte.positivas
    ].join(';'));
  }

  return '\uFEFF' + linhas.join('\n');
}