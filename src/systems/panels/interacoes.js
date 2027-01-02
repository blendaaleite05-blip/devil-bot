import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  MessageFlags
} from 'discord.js';

import {
  adicionarElementoPainel,
  editarElementoPainel,
  removerElementoPainel,
  salvarRascunhoPainel,
  reorganizarElementosPainel,
  obterRascunhoPainel
} from './index.js';

import { renderizarPainel } from './renderizar.js';

const ACOES_INTERNAS = [
  'vip:gerenciar:cargo',
  'vip:gerenciar:call',
  'vip:gerenciar:emoji',
  'vip:gerenciar:cor',
  'vip:gerenciar:renomear:cargo',
  'vip:gerenciar:renomear:call',
  'vip:gerenciar:limite',
  'vip:gerenciar:privar',
  'vip:gerenciar:desprivar',
  'vip:gerenciar:ocultar',
  'vip:gerenciar:mostrar'
];

function obterNamespace(interaction) {
  return interaction.customId?.startsWith('painel_editor_vip:')
    ? 'vip'
    : 'principal';
}

function prefixo(interaction) {
  return obterNamespace(interaction) === 'vip'
    ? 'painel_editor_vip'
    : 'painel_editor';
}

function idEditor(interaction, sufixo) {
  return `${prefixo(interaction)}:${sufixo}`;
}

async function obterRascunho(interaction) {
  return obterRascunhoPainel(
    interaction.guildId,
    interaction.user.id,
    obterNamespace(interaction)
  );
}

function campo(
  id,
  titulo,
  valor = '',
  estilo = TextInputStyle.Short,
  limite = 1000,
  obrigatorio = false
) {
  const input = new TextInputBuilder()
    .setCustomId(id)
    .setLabel(titulo)
    .setStyle(estilo)
    .setMaxLength(limite)
    .setRequired(obrigatorio);

  if (valor !== undefined && valor !== null && valor !== '') {
    input.setValue(String(valor).slice(0, limite));
  }

  return new ActionRowBuilder().addComponents(input);
}

async function responder(interaction, mensagem) {
  const resposta = {
    content: mensagem,
    flags: MessageFlags.Ephemeral
  };

  if (interaction.replied || interaction.deferred) {
    return interaction.followUp(resposta);
  }

  return interaction.reply(resposta);
}

function obterTexto(interaction, id) {
  return interaction.fields.getTextInputValue(id).trim();
}

function validarUrl(url) {
  if (!url) return true;

  try {
    const endereco = new URL(url);
    return ['http:', 'https:'].includes(endereco.protocol);
  } catch {
    return false;
  }
}

function validarAcaoInterna(acao) {
  return ACOES_INTERNAS.includes(acao);
}

function obterDescricaoElemento(elemento) {
  if (elemento.tipo === 'texto') {
    return elemento.conteudo || 'Texto sem conteúdo';
  }

  if (elemento.tipo === 'imagem') {
    return elemento.url || 'Imagem sem endereço';
  }

  if (elemento.tipo === 'galeria') {
    return `${elemento.imagens?.length || 0} imagens`;
  }

  if (
    elemento.tipo === 'botao' ||
    elemento.tipo === 'botao_acao'
  ) {
    return elemento.texto || 'Botão sem nome';
  }

  if (elemento.tipo === 'separador') {
    return `Separador ${elemento.tamanho || 'grande'}`;
  }

  return elemento.tipo || 'Elemento';
}

async function abrirGerenciador(interaction, configuracao) {
  const elementos = configuracao.elementos || [];

  if (!elementos.length) {
    await responder(
      interaction,
      'Seu painel ainda não possui elementos para administrar.'
    );
    return;
  }

  const opcoes = elementos.slice(0, 25).map((elemento, indice) => ({
    label: `${indice + 1}. ${elemento.tipo}`.slice(0, 100),
    description: obterDescricaoElemento(elemento).slice(0, 100),
    value: elemento.id
  }));

  const seletor = new StringSelectMenuBuilder()
    .setCustomId(idEditor(interaction, 'selecionar_elemento'))
    .setPlaceholder('Selecione um elemento')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(opcoes);

  await interaction.reply({
    content:
      `**Gerenciador de elementos**\n` +
      `Total: ${elementos.length}\n\n` +
      'Escolha o elemento que deseja administrar:',
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirAcoesElemento(interaction, configuracao, id) {
  const indice = configuracao.elementos.findIndex(
    elemento => elemento.id === id
  );

  if (indice === -1) {
    await responder(interaction, 'Esse elemento não foi encontrado.');
    return;
  }

  const elemento = configuracao.elementos[indice];

  const botoes = [
    new ButtonBuilder()
      .setCustomId(idEditor(interaction, `editar:${id}`))
      .setLabel('Editar')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId(idEditor(interaction, `remover:${id}`))
      .setLabel('Remover')
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId(idEditor(interaction, `alternar:${id}`))
      .setLabel(elemento.ativo === false ? 'Ativar' : 'Desativar')
      .setStyle(ButtonStyle.Secondary)
  ];

  if (elemento.tipo === 'separador') {
    botoes.push(
      new ButtonBuilder()
        .setCustomId(idEditor(interaction, `tamanho:${id}:grande`))
        .setLabel('Grande')
        .setStyle(ButtonStyle.Secondary),

      new ButtonBuilder()
        .setCustomId(idEditor(interaction, `tamanho:${id}:pequeno`))
        .setLabel('Pequeno')
        .setStyle(ButtonStyle.Secondary)
    );
  }

  const movimento = [
    new ButtonBuilder()
      .setCustomId(idEditor(interaction, `mover:${id}:cima`))
      .setLabel('Mover para cima')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(indice === 0),

    new ButtonBuilder()
      .setCustomId(idEditor(interaction, `mover:${id}:baixo`))
      .setLabel('Mover para baixo')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(indice === configuracao.elementos.length - 1)
  ];

  await interaction.reply({
    content:
      `**Elemento:** ${elemento.tipo}\n` +
      `**Posição:** ${indice + 1} de ${configuracao.elementos.length}\n` +
      `**Estado:** ${elemento.ativo === false ? 'Desativado' : 'Ativado'}\n\n` +
      'Escolha uma ação:',
    components: [
      new ActionRowBuilder().addComponents(botoes),
      new ActionRowBuilder().addComponents(movimento)
    ],
    flags: MessageFlags.Ephemeral
  });
}
async function abrirModalAdicionarAcao(interaction) {
  const seletor = new StringSelectMenuBuilder()
    .setCustomId(idEditor(interaction, 'escolher_acao'))
    .setPlaceholder('Escolha a ação do botão')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions([
      { label: 'Criar cargo de amigos', value: 'vip:gerenciar:cargo' },
      { label: 'Criar call VIP', value: 'vip:gerenciar:call' },
      { label: 'Adicionar emoji ao cargo', value: 'vip:gerenciar:emoji' },
      { label: 'Definir cor do cargo', value: 'vip:gerenciar:cor' },
      { label: 'Renomear cargo', value: 'vip:gerenciar:renomear:cargo' },
      { label: 'Renomear call', value: 'vip:gerenciar:renomear:call' },
      { label: 'Alterar limite da call', value: 'vip:gerenciar:limite' },
      { label: 'Privar call', value: 'vip:gerenciar:privar' },
      { label: 'Desprivar call', value: 'vip:gerenciar:desprivar' },
      { label: 'Ocultar call', value: 'vip:gerenciar:ocultar' },
      { label: 'Mostrar call', value: 'vip:gerenciar:mostrar' }
    ]);

  await interaction.reply({
    content:
      '**Ação interna**\n' +
      'Escolha o que o botão deverá executar quando alguém clicar:',
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function abrirModalTextoAcao(interaction, acao) {
  if (!validarAcaoInterna(acao)) {
    await responder(interaction, 'Essa ação não é permitida.');
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, `salvar_acao:${acao}`))
    .setTitle('Configurar botão de ação');

  modal.addComponents(
    campo('texto', 'Texto exibido no botão', '', TextInputStyle.Short, 80, true),
    campo('emoji', 'Emoji do botão (opcional)', '', TextInputStyle.Short, 100, false)
  );

  await interaction.showModal(modal);
}

async function salvarAcaoInterna(interaction, acao) {
  if (!validarAcaoInterna(acao)) {
    await responder(interaction, 'Essa ação não é permitida.');
    return;
  }

  const texto = obterTexto(interaction, 'texto');
  const emoji = obterTexto(interaction, 'emoji');

  if (!texto) {
    await responder(interaction, 'Informe o texto do botão.');
    return;
  }

  const configuracao = await obterRascunho(interaction);
  const dados = { texto, acao };

  if (emoji) dados.emoji = emoji;

  await adicionarElementoPainel(configuracao, 'botao_acao', dados);

  await responder(interaction, 'Botão de ação interna adicionado ao painel.');
}

async function abrirModalAdicionarTexto(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_texto'))
    .setTitle('Adicionar texto');

  modal.addComponents(
    campo('conteudo', 'Conteúdo do texto', '', TextInputStyle.Paragraph, 4000, true)
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarImagem(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_imagem'))
    .setTitle('Adicionar imagem');

  modal.addComponents(
    campo('url', 'Endereço da imagem', '', TextInputStyle.Short, 1000, true)
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarBotao(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_botao'))
    .setTitle('Adicionar botão com link');

  modal.addComponents(
    campo('texto', 'Texto do botão', '', TextInputStyle.Short, 80, true),
    campo('url', 'Link do botão', '', TextInputStyle.Short, 1000, true),
    campo('emoji', 'Emoji (opcional)', '', TextInputStyle.Short, 100, false)
  );

  await interaction.showModal(modal);
}

async function abrirModalAdicionarGaleria(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_galeria'))
    .setTitle('Adicionar galeria');

  modal.addComponents(
    campo(
      'urls',
      'Links das imagens separados por linha',
      '',
      TextInputStyle.Paragraph,
      4000,
      true
    )
  );

  await interaction.showModal(modal);
}

async function abrirModalAparencia(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_aparencia'))
    .setTitle('Aparência do painel');

  modal.addComponents(
    campo('cor', 'Cor hexadecimal', '', TextInputStyle.Short, 7, false),
    campo('titulo', 'Título do painel', '', TextInputStyle.Short, 256, false),
    campo('descricao', 'Descrição', '', TextInputStyle.Paragraph, 4000, false),
    campo('banner', 'URL do banner', '', TextInputStyle.Short, 1000, false),
    campo('miniatura', 'URL da miniatura', '', TextInputStyle.Short, 1000, false)
  );

  await interaction.showModal(modal);
}

async function abrirModalAutor(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_autor'))
    .setTitle('Configurar autor');

  modal.addComponents(
    campo('nome', 'Nome do autor', '', TextInputStyle.Short, 256, false),
    campo('icone', 'URL do ícone', '', TextInputStyle.Short, 1000, false)
  );

  await interaction.showModal(modal);
}

async function abrirModalRodape(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_rodape'))
    .setTitle('Configurar rodapé');

  modal.addComponents(
    campo('texto', 'Texto do rodapé', '', TextInputStyle.Short, 2048, false),
    campo('icone', 'URL do ícone', '', TextInputStyle.Short, 1000, false)
  );

  await interaction.showModal(modal);
}

async function abrirModalOrganizacao(interaction) {
  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, 'salvar_organizacao'))
    .setTitle('Organização do painel');

  modal.addComponents(
    campo(
      'separador',
      'Separador: grande, pequeno ou nenhum',
      'grande',
      TextInputStyle.Short,
      20,
      true
    )
  );

  await interaction.showModal(modal);
}

async function abrirModalFormato(interaction) {
  const seletor = new StringSelectMenuBuilder()
    .setCustomId(idEditor(interaction, 'escolher_formato'))
    .setPlaceholder('Escolha o formato')
    .addOptions([
      {
        label: 'Container V2',
        value: 'container',
        description: 'Painel moderno com blocos e componentes.'
      },
      {
        label: 'Embed tradicional',
        value: 'embed',
        description: 'Painel no formato clássico do Discord.'
      }
    ]);

  await interaction.reply({
    content: 'Escolha o formato do painel:',
    components: [
      new ActionRowBuilder().addComponents(seletor)
    ],
    flags: MessageFlags.Ephemeral
  });
}

async function salvarTexto(interaction) {
  const conteudo = obterTexto(interaction, 'conteudo');

  if (!conteudo) {
    await responder(interaction, 'O texto não pode ficar vazio.');
    return;
  }

  const configuracao = await obterRascunho(interaction);

  await adicionarElementoPainel(configuracao, 'texto', { conteudo });

  await responder(interaction, 'Texto adicionado ao painel.');
}

async function salvarImagem(interaction) {
  const url = obterTexto(interaction, 'url');

  if (!validarUrl(url) || !url) {
    await responder(interaction, 'Informe uma URL válida para a imagem.');
    return;
  }

  const configuracao = await obterRascunho(interaction);

  await adicionarElementoPainel(configuracao, 'imagem', { url });

  await responder(interaction, 'Imagem adicionada ao painel.');
}

async function salvarBotao(interaction) {
  const texto = obterTexto(interaction, 'texto');
  const url = obterTexto(interaction, 'url');
  const emoji = obterTexto(interaction, 'emoji');

  if (!texto || !validarUrl(url) || !url) {
    await responder(interaction, 'Informe um texto e uma URL válida para o botão.');
    return;
  }

  const configuracao = await obterRascunho(interaction);
  const dados = { texto, url };

  if (emoji) dados.emoji = emoji;

  await adicionarElementoPainel(configuracao, 'botao', dados);

  await responder(interaction, 'Botão com link adicionado.');
}

async function salvarGaleria(interaction) {
  const urls = obterTexto(interaction, 'urls')
    .split(/\r?\n/)
    .map(url => url.trim())
    .filter(Boolean);

  if (!urls.length || urls.length > 10 || urls.some(url => !validarUrl(url))) {
    await responder(interaction, 'Informe de 1 a 10 URLs válidas, uma por linha.');
    return;
  }

  const configuracao = await obterRascunho(interaction);

  await adicionarElementoPainel(configuracao, 'galeria', {
    imagens: urls
  });

  await responder(interaction, 'Galeria adicionada ao painel.');
}
async function salvarAparencia(interaction) {
  const configuracao = await obterRascunho(interaction);

  const cor = obterTexto(interaction, 'cor');
  const titulo = obterTexto(interaction, 'titulo');
  const descricao = obterTexto(interaction, 'descricao');
  const banner = obterTexto(interaction, 'banner');
  const miniatura = obterTexto(interaction, 'miniatura');

  if (cor && !/^#[0-9a-fA-F]{6}$/.test(cor)) {
    await responder(interaction, 'A cor deve estar no formato #8B1E3F.');
    return;
  }

  if ((banner && !validarUrl(banner)) || (miniatura && !validarUrl(miniatura))) {
    await responder(interaction, 'Uma das URLs informadas é inválida.');
    return;
  }

  await salvarRascunhoPainel({
    ...configuracao,
    aparencia: {
      ...configuracao.aparencia,
      ...(cor ? { cor } : {}),
      ...(titulo ? { titulo } : {}),
      ...(descricao ? { descricao } : {}),
      ...(banner ? { banner } : {}),
      ...(miniatura ? { thumbnail: miniatura } : {})
    }
  });

  await responder(interaction, 'Aparência atualizada.');
}

async function salvarAutor(interaction) {
  const configuracao = await obterRascunho(interaction);
  const nome = obterTexto(interaction, 'nome');
  const icone = obterTexto(interaction, 'icone');

  if (icone && !validarUrl(icone)) {
    await responder(interaction, 'A URL do ícone é inválida.');
    return;
  }

  await salvarRascunhoPainel({
    ...configuracao,
    aparencia: {
      ...configuracao.aparencia,
      autor: {
        ativo: Boolean(nome),
        nome,
        icone: icone || null
      }
    }
  });

  await responder(interaction, 'Autor atualizado.');
}

async function salvarRodape(interaction) {
  const configuracao = await obterRascunho(interaction);
  const texto = obterTexto(interaction, 'texto');
  const icone = obterTexto(interaction, 'icone');

  if (icone && !validarUrl(icone)) {
    await responder(interaction, 'A URL do ícone é inválida.');
    return;
  }

  await salvarRascunhoPainel({
    ...configuracao,
    aparencia: {
      ...configuracao.aparencia,
      rodape: {
        ativo: Boolean(texto),
        texto,
        icone: icone || null
      }
    }
  });

  await responder(interaction, 'Rodapé atualizado.');
}

async function salvarOrganizacao(interaction) {
  const configuracao = await obterRascunho(interaction);
  const separador = obterTexto(interaction, 'separador').toLowerCase();

  if (!['grande', 'pequeno', 'nenhum'].includes(separador)) {
    await responder(interaction, 'Escolha grande, pequeno ou nenhum.');
    return;
  }

  await salvarRascunhoPainel({
    ...configuracao,
    organizacao: {
      separadorGrande: separador === 'grande',
      separadorPequeno: separador === 'pequeno'
    }
  });

  await responder(interaction, 'Organização atualizada.');
}

async function processarModalEdicao(interaction, elementoId) {
  const configuracao = await obterRascunho(interaction);

  const elemento = configuracao.elementos.find(
    item => item.id === elementoId
  );

  if (!elemento) {
    await responder(interaction, 'Elemento não encontrado.');
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(idEditor(interaction, `salvar_edicao:${elementoId}`))
    .setTitle('Editar elemento');

  if (elemento.tipo === 'texto') {
    modal.addComponents(
      campo('conteudo', 'Conteúdo', elemento.conteudo, TextInputStyle.Paragraph, 4000, true)
    );
  } else if (elemento.tipo === 'imagem') {
    modal.addComponents(
      campo('url', 'URL da imagem', elemento.url, TextInputStyle.Short, 1000, true)
    );
  } else if (elemento.tipo === 'botao') {
    modal.addComponents(
      campo('texto', 'Texto', elemento.texto, TextInputStyle.Short, 80, true),
      campo('url', 'URL', elemento.url, TextInputStyle.Short, 1000, true),
      campo('emoji', 'Emoji', elemento.emoji || '', TextInputStyle.Short, 100, false)
    );
  } else if (elemento.tipo === 'botao_acao') {
    modal.addComponents(
      campo('texto', 'Texto', elemento.texto, TextInputStyle.Short, 80, true),
      campo('emoji', 'Emoji', elemento.emoji || '', TextInputStyle.Short, 100, false)
    );
  } else if (elemento.tipo === 'galeria') {
    modal.addComponents(
      campo(
        'urls',
        'URLs, uma por linha',
        (elemento.imagens || []).join('\n'),
        TextInputStyle.Paragraph,
        4000,
        true
      )
    );
  } else {
    await responder(interaction, 'Este tipo de elemento não possui campos editáveis.');
    return;
  }

  await interaction.showModal(modal);
}

async function salvarEdicaoElemento(interaction, elementoId) {
  const configuracao = await obterRascunho(interaction);

  const elemento = configuracao.elementos.find(
    item => item.id === elementoId
  );

  if (!elemento) {
    await responder(interaction, 'Elemento não encontrado.');
    return;
  }

  let alteracoes = {};

  if (elemento.tipo === 'texto') {
    alteracoes.conteudo = obterTexto(interaction, 'conteudo');

    if (!alteracoes.conteudo) {
      await responder(interaction, 'O texto não pode ficar vazio.');
      return;
    }
  }

  if (elemento.tipo === 'imagem') {
    const url = obterTexto(interaction, 'url');

    if (!validarUrl(url) || !url) {
      await responder(interaction, 'Informe uma URL válida.');
      return;
    }

    alteracoes.url = url;
  }

  if (elemento.tipo === 'botao') {
    const texto = obterTexto(interaction, 'texto');
    const url = obterTexto(interaction, 'url');
    const emoji = obterTexto(interaction, 'emoji');

    if (!texto || !url || !validarUrl(url)) {
      await responder(interaction, 'Texto ou URL inválidos.');
      return;
    }

    alteracoes = { texto, url, emoji: emoji || null };
  }

  if (elemento.tipo === 'botao_acao') {
    const texto = obterTexto(interaction, 'texto');
    const emoji = obterTexto(interaction, 'emoji');

    if (!texto || !validarAcaoInterna(elemento.acao)) {
      await responder(interaction, 'Dados do botão inválidos.');
      return;
    }

    alteracoes = { texto, emoji: emoji || null };
  }

  if (elemento.tipo === 'galeria') {
    const imagens = obterTexto(interaction, 'urls')
      .split(/\r?\n/)
      .map(url => url.trim())
      .filter(Boolean);

    if (!imagens.length || imagens.length > 10 || imagens.some(url => !validarUrl(url))) {
      await responder(interaction, 'Informe de 1 a 10 URLs válidas.');
      return;
    }

    alteracoes.imagens = imagens;
  }

  await editarElementoPainel(configuracao, elementoId, alteracoes);

  await responder(interaction, 'Elemento atualizado com sucesso.');
}
export async function processarInteracaoPainel(
  interaction,
  namespaceForcado = null
) {
  const customId = interaction.customId || '';

  if (!customId.startsWith('painel_editor')) return false;

  const namespace = namespaceForcado ||
    (customId.startsWith('painel_editor_vip:')
      ? 'vip'
      : 'principal');

  if (!interaction.guildId || !interaction.user) return true;

  if (interaction.isButton()) {
    const acao = customId.split(':').slice(1);

    const configuracao = await obterRascunhoPainel(
      interaction.guildId,
      interaction.user.id,
      namespace
    );

    const botoes = {
      adicionar_texto: () => abrirModalAdicionarTexto(interaction),
      adicionar_imagem: () => abrirModalAdicionarImagem(interaction),
      adicionar_galeria: () => abrirModalAdicionarGaleria(interaction),
      adicionar_botao: () => abrirModalAdicionarBotao(interaction),
      adicionar_acao: () => abrirModalAdicionarAcao(interaction),
      aparencia: () => abrirModalAparencia(interaction),
      autor: () => abrirModalAutor(interaction),
      rodape: () => abrirModalRodape(interaction),
      organizacao: () => abrirModalOrganizacao(interaction),
      formato: () => abrirModalFormato(interaction),
      gerenciar: () => abrirGerenciador(interaction, configuracao)
    };

    if (botoes[acao[0]]) {
      await botoes[acao[0]]();
      return true;
    }

    if (acao[0] === 'adicionar_separador') {
      await adicionarElementoPainel(
        configuracao,
        'separador',
        { tamanho: 'grande' }
      );

      await responder(interaction, 'Separador adicionado ao painel.');
      return true;
    }

    if (acao[0] === 'preview') {
      const resultado = renderizarPainel(configuracao);

      await interaction.reply({
        ...resultado,
        flags: resultado.flags
          ? resultado.flags | MessageFlags.Ephemeral
          : MessageFlags.Ephemeral
      });

      return true;
    }

    if (acao[0] === 'salvar') {
      await salvarRascunhoPainel(configuracao);
      await responder(interaction, 'Rascunho salvo com sucesso.');
      return true;
    }

    if (acao[0] === 'editar') {
      await processarModalEdicao(interaction, acao[1]);
      return true;
    }

    if (acao[0] === 'remover') {
      await removerElementoPainel(configuracao, acao[1]);
      await responder(interaction, 'Elemento removido.');
      return true;
    }

    if (acao[0] === 'alternar') {
      const elemento = configuracao.elementos.find(
        item => item.id === acao[1]
      );

      if (!elemento) {
        await responder(interaction, 'Elemento não encontrado.');
        return true;
      }

      await editarElementoPainel(
        configuracao,
        acao[1],
        { ativo: elemento.ativo === false }
      );

      await responder(
        interaction,
        elemento.ativo === false
          ? 'Elemento ativado.'
          : 'Elemento desativado.'
      );

      return true;
    }

    if (acao[0] === 'tamanho') {
      await editarElementoPainel(
        configuracao,
        acao[1],
        { tamanho: acao[2] }
      );

      await responder(interaction, 'Tamanho do separador atualizado.');
      return true;
    }

    if (acao[0] === 'mover') {
      const indice = configuracao.elementos.findIndex(
        item => item.id === acao[1]
      );

      if (indice === -1) {
        await responder(interaction, 'Elemento não encontrado.');
        return true;
      }

      const destino = acao[2] === 'cima'
        ? indice - 1
        : indice + 1;

      if (
        destino < 0 ||
        destino >= configuracao.elementos.length
      ) {
        await responder(interaction, 'Esse elemento não pode ser movido nessa direção.');
        return true;
      }

      const ordem = configuracao.elementos.map(item => item.id);

      [ordem[indice], ordem[destino]] = [
        ordem[destino],
        ordem[indice]
      ];

      await reorganizarElementosPainel(configuracao, ordem);
      await responder(interaction, 'Posição do elemento atualizada.');
      return true;
    }

    return true;
  }

  if (interaction.isStringSelectMenu()) {
    const partes = customId.split(':');
    const acao = partes.slice(1).join(':');

    if (acao === 'selecionar_elemento') {
      const configuracao = await obterRascunho(interaction);

      await abrirAcoesElemento(
        interaction,
        configuracao,
        interaction.values[0]
      );

      return true;
    }

    if (acao === 'escolher_acao') {
      await abrirModalTextoAcao(
        interaction,
        interaction.values[0]
      );

      return true;
    }

    if (acao === 'escolher_formato') {
      const formato = interaction.values[0];

      if (!['embed', 'container'].includes(formato)) {
        await responder(interaction, 'Formato inválido.');
        return true;
      }

      const configuracao = await obterRascunho(interaction);

      await salvarRascunhoPainel({
        ...configuracao,
        formato
      });

      await responder(
        interaction,
        `Formato alterado para ${formato === 'container' ? 'Container V2' : 'Embed tradicional'}.`
      );

      return true;
    }

    return true;
  }

  if (interaction.isModalSubmit()) {
    const partes = customId.split(':');
    const acao = partes[1];
    const complemento = partes.slice(2).join(':');

    const formularios = {
      salvar_texto: () => salvarTexto(interaction),
      salvar_imagem: () => salvarImagem(interaction),
      salvar_botao: () => salvarBotao(interaction),
      salvar_galeria: () => salvarGaleria(interaction),
      salvar_aparencia: () => salvarAparencia(interaction),
      salvar_autor: () => salvarAutor(interaction),
      salvar_rodape: () => salvarRodape(interaction),
      salvar_organizacao: () => salvarOrganizacao(interaction)
    };

    if (formularios[acao]) {
      await formularios[acao]();
      return true;
    }

    if (acao === 'salvar_acao') {
      await salvarAcaoInterna(interaction, complemento);
      return true;
    }

    if (acao === 'salvar_edicao') {
      await salvarEdicaoElemento(interaction, complemento);
      return true;
    }

    return true;
  }

  return true;
}