import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  salvarConfiguracaoTickets
} from './configuracao.js';

function criarEmbed(configuracao) {
  const assuntos = configuracao.assuntos;

  const descricao = assuntos.length
    ? assuntos.map((assunto, indice) => {
        const estado = assunto.ativo
          ? '🟢 Ativo'
          : '🔴 Inativo';

        return (
          `**${indice + 1}. ${assunto.emoji || '🎫'} ${assunto.nome}**\n` +
          `${assunto.descricao}\n` +
          `${estado} • ID: \`${assunto.id}\``
        );
      }).join('\n\n')
    : 'Nenhum assunto cadastrado.';

  return new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('DIABAS — ASSUNTOS DOS TICKETS')
    .setDescription(
      `${descricao}\n\n` +
      `**Total:** ${assuntos.length}/25\n` +
      'Adicione e organize os tipos de atendimento disponíveis para os membros.'
    )
    .setFooter({
      text: 'DEVIL BOT • Gerenciamento de assuntos'
    });
}

function criarSeletor(customId, placeholder, assuntos) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(customId)
      .setPlaceholder(placeholder)
      .setMinValues(1)
      .setMaxValues(1)
      .addOptions(
        assuntos.slice(0, 25).map(assunto => ({
          label: assunto.nome.slice(0, 100),
          description: `${assunto.ativo ? 'Ativo' : 'Inativo'} • ${assunto.descricao}`.slice(0, 100),
          value: assunto.id,
          ...(assunto.emoji ? { emoji: assunto.emoji } : {})
        }))
      )
  );
}

export async function criarPainelAssuntosTickets(guildId) {
  const configuracao = await obterConfiguracaoTickets(guildId);
  const assuntos = configuracao.assuntos;

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tickets:assuntos:novo')
      .setLabel('Adicionar assunto')
      .setStyle(ButtonStyle.Success)
      .setDisabled(assuntos.length >= 25),

    new ButtonBuilder()
      .setCustomId('tickets:assuntos:voltar')
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
  );

  const componentes = [botoes];

  if (assuntos.length > 0) {
    componentes.unshift(
      criarSeletor(
        'tickets:assuntos:editar',
        'Selecionar assunto para editar',
        assuntos
      ),
      criarSeletor(
        'tickets:assuntos:alternar',
        'Ativar ou desativar um assunto',
        assuntos
      ),
      criarSeletor(
        'tickets:assuntos:excluir',
        'Selecionar assunto para excluir',
        assuntos
      )
    );
  }

  return {
    embeds: [criarEmbed(configuracao)],
    components: componentes
  };
}

function criarModalAssunto(tipo, assunto = null) {
  const modal = new ModalBuilder()
    .setCustomId(
      assunto
        ? `tickets:assuntos:modal:editar:${assunto.id}`
        : 'tickets:assuntos:modal:novo'
    )
    .setTitle(assunto ? 'Editar assunto' : 'Novo assunto');

  const campos = [
    {
      id: 'nome',
      label: 'Nome do assunto',
      valor: assunto?.nome || '',
      estilo: TextInputStyle.Short,
      max: 100
    },
    {
      id: 'descricao',
      label: 'Descrição no menu',
      valor: assunto?.descricao || '',
      estilo: TextInputStyle.Short,
      max: 100
    },
    {
      id: 'emoji',
      label: 'Emoji do assunto (opcional)',
      valor: assunto?.emoji || '',
      estilo: TextInputStyle.Short,
      max: 100,
      obrigatorio: false
    },
    {
      id: 'titulo',
      label: 'Título da mensagem do ticket',
      valor: assunto?.titulo || '',
      estilo: TextInputStyle.Short,
      max: 100
    },
    {
      id: 'cor',
      label: 'Cor hexadecimal (ex.: #8B1E3F)',
      valor: assunto?.cor || '#8B1E3F',
      estilo: TextInputStyle.Short,
      max: 7
    }
  ];

  for (const campo of campos) {
    const input = new TextInputBuilder()
      .setCustomId(campo.id)
      .setLabel(campo.label)
      .setStyle(campo.estilo)
      .setMaxLength(campo.max)
      .setRequired(campo.obrigatorio !== false);

    if (campo.valor) {
      input.setValue(campo.valor);
    }

    modal.addComponents(
      new ActionRowBuilder().addComponents(input)
    );
  }

  return modal;
}

function criarModalMensagem(assunto) {
  const modal = new ModalBuilder()
    .setCustomId(
      `tickets:assuntos:modal:mensagem:${assunto.id}`
    )
    .setTitle('Mensagem do atendimento');

  const campo = new TextInputBuilder()
    .setCustomId('mensagem')
    .setLabel('Texto exibido ao abrir o ticket')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Explique detalhadamente como podemos ajudar.')
    .setMinLength(1)
    .setMaxLength(2000)
    .setRequired(true);

  if (assunto.mensagem) {
    campo.setValue(assunto.mensagem);
  }

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
  );

  return modal;
}

function criarIdAssunto(nome, assuntos) {
  const base = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 30) || 'assunto';

  let id = base;
  let numero = 2;

  while (assuntos.some(item => item.id === id)) {
    id = `${base}_${numero}`;
    numero++;
  }

  return id;
}