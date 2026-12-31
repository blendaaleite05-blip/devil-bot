import {
  AttachmentBuilder
} from 'discord.js';

import {
  buscarTicketPorId,
  buscarTicketPorThread,
  registrarHistorico
} from './operacoes.js';

import {
  obterConfiguracaoTickets
} from './configuracao.js';

import {
  banco
} from '../../database/conexao.js';

export async function gerarTranscricao(thread, configuracao) {
  const mensagens = [];
  let ultimaMensagemId = null;

  while (true) {
    const lote = await thread.messages.fetch({
      limit: 100,
      ...(ultimaMensagemId
        ? { before: ultimaMensagemId }
        : {})
    });

    if (lote.size === 0) break;

    mensagens.push(...lote.values());

    ultimaMensagemId = lote.last().id;

    if (lote.size < 100) break;
  }

  mensagens.sort(
    (a, b) => a.createdTimestamp - b.createdTimestamp
  );

  const ticket = await buscarTicketPorThread(thread.id);

  let edicoesPorMensagem = new Map();

  if (
    configuracao.transcricao.incluirEdicoes &&
    ticket
  ) {
    const resultado = await banco.query(
      `SELECT mensagem_id, autor_id,
              conteudo_anterior, conteudo_novo, editada_em
       FROM devil_ticket_edicoes
       WHERE ticket_id = $1
       ORDER BY editada_em ASC`,
      [ticket.id]
    );

    for (const edicao of resultado.rows) {
      if (!edicoesPorMensagem.has(edicao.mensagem_id)) {
        edicoesPorMensagem.set(edicao.mensagem_id, []);
      }

      edicoesPorMensagem.get(edicao.mensagem_id).push(edicao);
    }
  }

  const linhas = [
    'DIABAS — TRANSCRIÇÃO DE ATENDIMENTO',
    `Tópico: ${thread.name}`,
    `Servidor: ${thread.guild.name}`,
    `Data da exportação: ${new Date().toLocaleString('pt-BR')}`,
    '',
    '========================================',
    ''
  ];

  for (const mensagem of mensagens) {
    const data = new Date(
      mensagem.createdTimestamp
    ).toLocaleString('pt-BR');

    linhas.push(
      `[${data}] ${mensagem.author.tag}`
    );

    if (mensagem.content) {
      linhas.push(mensagem.content);
    }

    if (
      configuracao.transcricao.incluirAnexos &&
      mensagem.attachments.size
    ) {
      linhas.push('Anexos:');

      for (const anexo of mensagem.attachments.values()) {
        linhas.push(`${anexo.name || 'Arquivo'}: ${anexo.url}`);
      }
    }

    if (configuracao.transcricao.incluirEdicoes) {
      const edicoes = edicoesPorMensagem.get(mensagem.id) || [];

      if (edicoes.length) {
        linhas.push('');
        linhas.push('HISTÓRICO DE EDIÇÕES:');

        for (const edicao of edicoes) {
          linhas.push(
            `Editada em: ${new Date(edicao.editada_em).toLocaleString('pt-BR')}`
          );

          linhas.push(
            `Autor da edição: <@${edicao.autor_id}>`
          );

          linhas.push('Conteúdo anterior:');
          linhas.push(edicao.conteudo_anterior || '(mensagem vazia)');

          linhas.push('Conteúdo novo:');
          linhas.push(edicao.conteudo_novo || '(mensagem vazia)');

          linhas.push('------------------------------');
        }
      } else if (mensagem.editedTimestamp) {
        linhas.push(
          `[Mensagem editada em ${new Date(
            mensagem.editedTimestamp
          ).toLocaleString('pt-BR')}, mas sem histórico registrado.]`
        );
      }
    }

    linhas.push('');
  }