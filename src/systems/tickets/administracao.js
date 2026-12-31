
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import {
  obterConfiguracaoTickets,
  salvarConfiguracaoTickets
} from './configuracao.js';

import {
  publicarPainelTickets
} from './painel.js';

import {
  criarPainelAssuntosTickets
} from './assuntos.js';

async function obterCargosSuporte(guild, configuracao) {
  const ids = [
    ...new Set([
      ...(configuracao.suporte.cargosIds || []),
      ...(configuracao.suporte.cargoId
        ? [configuracao.suporte.cargoId]
        : [])
    ])
  ];

  const cargos = [];

  for (const id of ids) {
    const cargo = await guild.roles.fetch(id).catch(() => null);
    if (cargo) cargos.push(cargo);
  }

  return cargos;
}

async function criarEmbed(guild, configuracao) {
  const canalTickets = configuracao.canais.ticketsId
    ? `<#${configuracao.canais.ticketsId}>`
    : 'Não configurado';

  const categoria = configuracao.canais.categoriaId
    ? `<#${configuracao.canais.categoriaId}>`
    : 'Não configurada';

  const canalAvaliacoes = configuracao.canais.avaliacoesId
    ? `<#${configuracao.canais.avaliacoesId}>`
    : 'Não configurado';

  const cargos = await obterCargosSuporte(guild, configuracao);

  const textoCargos = cargos.length
    ? cargos.map(cargo => `<@&${cargo.id}>`).join('\n')
    : 'Nenhum cargo configurado';

  const atendimento = configuracao.atendimento;
  const avaliacao = configuracao.avaliacao;

  return new EmbedBuilder()
    .setColor(configuracao.painel.cor || '#8B1E3F')
    .setTitle('DIABAS — CENTRAL DE TICKETS')
    .setDescription(
      'Configure o sistema de atendimento diretamente por este painel.\n\n' +
      `**Sistema:** ${configuracao.ativo ? '🟢 Ativado' : '🔴 Desativado'}\n` +
      `**Painel de abertura:** ${configuracao.painel.mensagemId ? '🟢 Publicado' : '🔴 Não publicado'}\n\n` +
      '**CANAIS E CATEGORIA**\n' +
      `**Canal de tickets:** ${canalTickets}\n` +
      `**Categoria SUPORTE:** ${categoria}\n` +
      `**Canal de avaliações:** ${canalAvaliacoes}\n\n` +
      '**EQUIPE DE SUPORTE**\n' +
      `${textoCargos}\n\n` +
      `**Assuntos cadastrados:** ${configuracao.assuntos.length}/25\n\n` +
      '**ATENDIMENTO**\n' +
      `Adicionar membros: ${atendimento.permitirAdicionarMembro ? '🟢' : '🔴'}\n` +
      `Criar call: ${atendimento.permitirCriarCall ? '🟢' : '🔴'}\n` +
      `Salvar transcrição: ${atendimento.permitirSalvar ? '🟢' : '🔴'}\n` +
      `Transferir: ${atendimento.permitirTransferir ? '🟢' : '🔴'}\n` +
      `Reabrir: ${atendimento.permitirReabrir ? '🟢' : '🔴'}\n\n` +
      '**AVALIAÇÕES**\n' +
      `Sistema: ${avaliacao.ativa ? '🟢 Ativado' : '🔴 Desativado'}\n` +
      `Comentários: ${avaliacao.comentarioAtivo ? '🟢 Ativados' : '🔴 Desativados'}\n` +
      `Comentário obrigatório: ${avaliacao.comentarioObrigatorio ? '🟢 Sim' : '🔴 Não'}`
    )
    .setFooter({
      text: 'DEVIL BOT • Administração de tickets'
    });
}

async function criarPainelPrincipal(guild) {
  const configuracao = await obterConfiguracaoTickets(guild.id);

  const seletorTickets = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_tickets')
    .setPlaceholder('Selecionar canal de atendimento')
    .setChannelTypes([ChannelType.GuildText]);

  const seletorCategoria = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:categoria')
    .setPlaceholder('Selecionar categoria SUPORTE')
    .setChannelTypes([ChannelType.GuildCategory]);

  const seletorAvaliacoes = new ChannelSelectMenuBuilder()
    .setCustomId('tickets:admin:canal_avaliacoes')
    .setPlaceholder('Selecionar canal de avaliações')
    .setChannelTypes([ChannelType.GuildText]);

  const seletorCargos = new RoleSelectMenuBuilder()
    .setCustomId('tickets:admin:cargos_suporte')
    .setPlaceholder('Selecionar cargos da equipe de suporte')
    .setMinValues(1)
    .setMaxValues(25);

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tickets:admin:publicar')
      .setLabel('Publicar painel')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('tickets:admin:assuntos')
      .setLabel('Assuntos')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('tickets:admin:atendimento')
      .setLabel('Atendimento')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('tickets:admin:avaliacao')
      .setLabel('Avaliação')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('tickets:admin:alternar')
      .setLabel(configuracao.ativo ? 'Desativar' : 'Ativar')
      .setStyle(ButtonStyle.Danger)
  );

  return {
    embeds: [await criarEmbed(guild, configuracao)],
    components: [
      new ActionRowBuilder().addComponents(seletorTickets),
      new ActionRowBuilder().addComponents(seletorCategoria),
      new ActionRowBuilder().addComponents(seletorAvaliacoes),
      new ActionRowBuilder().addComponents(seletorCargos),
      botoes
    ]
  };
}

async function criarPainelAtendimento(guild) {
  const config = await obterConfiguracaoTickets(guild.id);
  const a = config.atendimento;

  const botoes = [
    ['adicionar', 'Adicionar membros', a.permitirAdicionarMembro],
    ['call', 'Criar call', a.permitirCriarCall],
    ['salvar', 'Salvar transcrição', a.permitirSalvar],
    ['transferir', 'Transferir responsável', a.permitirTransferir],
    ['reabrir', 'Reabrir tickets', a.permitirReabrir],
    ['limite', 'Limitar tickets por pessoa', a.limitarTicketAberto],
    ['mencionar', 'Mencionar suporte', a.mencionarSuporte]
  ];

  const linhas = botoes.map(([id, nome, ativo]) =>
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`tickets:admin:toggle_atendimento:${id}`)
        .setLabel(`${ativo ? '🟢' : '🔴'} ${nome}`)
        .setStyle(ativo ? ButtonStyle.Success : ButtonStyle.Secondary)
    )
  );

  linhas.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('tickets:admin:voltar')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
    )
  );

  return {
    content: '**CONFIGURAÇÕES DE ATENDIMENTO**\nSelecione uma opção para ativar ou desativar.',
    embeds: [],
    components: linhas
  };
}

async function criarPainelAvaliacao(guild) {
  const config = await obterConfiguracaoTickets(guild.id);
  const a = config.avaliacao;

  const botoes = [
    ['ativa', 'Sistema de avaliações', a.ativa],
    ['comentario', 'Permitir comentários', a.comentarioAtivo],
    ['obrigatorio', 'Exigir comentário', a.comentarioObrigatorio]
  ];

  const linhas = botoes.map(([id, nome, ativo]) =>
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`tickets:admin:toggle_avaliacao:${id}`)
        .setLabel(`${ativo ? '🟢' : '🔴'} ${nome}`)
        .setStyle(ativo ? ButtonStyle.Success : ButtonStyle.Secondary)
    )
  );

  linhas.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('tickets:admin:editar_textos_avaliacao')
        .setLabel('Editar textos da avaliação')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('tickets:admin:voltar')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
    )
  );

  return {
    content:
      '**CONFIGURAÇÕES DE AVALIAÇÃO**\n' +
      'Personalize o funcionamento e os textos enviados aos membros.',
    embeds: [],
    components: linhas
  };
}

function criarModalTextosAvaliacao(config) {
  const avaliacao = config.avaliacao;

  const modal = new ModalBuilder()
    .setCustomId('tickets:admin:salvar_textos_avaliacao')
    .setTitle('Personalizar avaliação');

  const campos = [
    ['titulo', 'Título', avaliacao.titulo, 100],
    ['descricao', 'Descrição', avaliacao.descricao, 400],
    ['pergunta', 'Pergunta da avaliação', avaliacao.pergunta, 400],
    ['agradecimento', 'Mensagem de agradecimento', avaliacao.mensagemAgradecimento, 400],
    ['publicacao', 'Título da publicação no canal', avaliacao.mensagemPublicacao, 100]
  ];

  for (const [id, nome, valor, limite] of campos) {
    const campo = new TextInputBuilder()
      .setCustomId(id)
      .setLabel(nome)
      .setStyle(
        limite > 100
          ? TextInputStyle.Paragraph
          : TextInputStyle.Short
      )
      .setRequired(true)
      .setMaxLength(limite)
      .setValue(String(valor || '').slice(0, limite));

    modal.addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
  }

  return modal;
}

export async function criarPainelAdministracaoTickets(guildId, guild) {
  const servidor = guild ||
    await globalThis.__devilClient.guilds.fetch(guildId);

  return criarPainelPrincipal(servidor);
}

export async function processarAdministracaoTickets(interaction) {
  if (!interaction.customId?.startsWith('tickets:admin:')) {
    return false;
  }

  if (!interaction.guild) return true;

  if (interaction.user.id !== process.env.OWNER_ID) {
    await interaction.reply({
      content: 'Somente a proprietária pode administrar os tickets.',
      ephemeral: true
    });
    return true;
  }

  const config = await obterConfiguracaoTickets(interaction.guild.id);
  const id = interaction.customId;

  if (interaction.isModalSubmit()) {
    if (id !== 'tickets:admin:salvar_textos_avaliacao') {
      return false;
    }

    config.avaliacao.titulo =
      interaction.fields.getTextInputValue('titulo');

    config.avaliacao.descricao =
      interaction.fields.getTextInputValue('descricao');

    config.avaliacao.pergunta =
      interaction.fields.getTextInputValue('pergunta');

    config.avaliacao.mensagemAgradecimento =
      interaction.fields.getTextInputValue('agradecimento');

    config.avaliacao.mensagemPublicacao =
      interaction.fields.getTextInputValue('publicacao');

    await salvarConfiguracaoTickets(interaction.guild.id, config);

    await interaction.reply({
      content: '🩸 Os textos da avaliação foram atualizados.',
      ephemeral: true
    });

    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    const canal = await interaction.guild.channels
      .fetch(interaction.values[0])
      .catch(() => null);

    if (!canal) {
      await interaction.reply({
        content: 'Não consegui encontrar esse canal.',
        ephemeral: true
      });
      return true;
    }

    if (id === 'tickets:admin:canal_tickets') {
      if (canal.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: 'Selecione um canal de texto normal.',
          ephemeral: true
        });
        return true;
      }
      config.canais.ticketsId = canal.id;
    } else if (id === 'tickets:admin:categoria') {
      if (canal.type !== ChannelType.GuildCategory) {
        await interaction.reply({
          content: 'Selecione uma categoria válida.',
          ephemeral: true
        });
        return true;
      }
      config.canais.categoriaId = canal.id;
    } else if (id === 'tickets:admin:canal_avaliacoes') {
      if (canal.type !== ChannelType.GuildText) {
        await interaction.reply({
          content: 'Selecione um canal de texto normal.',
          ephemeral: true
        });
        return true;
      }
      config.canais.avaliacoesId = canal.id;
    }

    await salvarConfiguracaoTickets(interaction.guild.id, config);

    await interaction.update(
      await criarPainelPrincipal(interaction.guild)
    );

    return true;
  }

  if (interaction.isRoleSelectMenu()) {
    if (id !== 'tickets:admin:cargos_suporte') return true;

    const cargosValidos = [];

    for (const cargoId of interaction.values) {
      const cargo = await interaction.guild.roles
        .fetch(cargoId)
        .catch(() => null);

      if (cargo && !cargo.managed && cargo.id !== interaction.guild.id) {
        cargosValidos.push(cargo.id);
      }
    }

    if (!cargosValidos.length) {
      await interaction.reply({
        content: 'Selecione pelo menos um cargo válido para a equipe.',
        ephemeral: true
      });
      return true;
    }

    config.suporte.cargosIds = [...new Set(cargosValidos)];
    config.suporte.cargoId = cargosValidos[0];

    await salvarConfiguracaoTickets(interaction.guild.id, config);

    await interaction.update(
      await criarPainelPrincipal(interaction.guild)
    );

    return true;
  }

  if (!interaction.isButton()) return true;

  if (id === 'tickets:admin:voltar') {
    await interaction.update(
      await criarPainelPrincipal(interaction.guild)
    );
    return true;
  }

  if (id === 'tickets:admin:atendimento') {
    await interaction.update(
      await criarPainelAtendimento(interaction.guild)
    );
    return true;
  }

  if (id === 'tickets:admin:avaliacao') {
    await interaction.update(
      await criarPainelAvaliacao(interaction.guild)
    );
    return true;
  }

  if (id === 'tickets:admin:editar_textos_avaliacao') {
    await interaction.showModal(
      criarModalTextosAvaliacao(config)
    );
    return true;
  }

  if (id.startsWith('tickets:admin:toggle_atendimento:')) {
    const opcao = id.split(':')[3];

    const propriedades = {
      adicionar: 'permitirAdicionarMembro',
      call: 'permitirCriarCall',
      salvar: 'permitirSalvar',
      transferir: 'permitirTransferir',
      reabrir: 'permitirReabrir',
      limite: 'limitarTicketAberto',
      mencionar: 'mencionarSuporte'
    };

    const propriedade = propriedades[opcao];

    if (!propriedade) return true;

    config.atendimento[propriedade] =
      !config.atendimento[propriedade];

    await salvarConfiguracaoTickets(interaction.guild.id, config);

    await interaction.update(
      await criarPainelAtendimento(interaction.guild)
    );

    return true;
  }

  if (id.startsWith('tickets:admin:toggle_avaliacao:')) {
    const opcao = id.split(':')[3];

    const propriedades = {
      ativa: 'ativa',
      comentario: 'comentarioAtivo',
      obrigatorio: 'comentarioObrigatorio'
    };

    const propriedade = propriedades[opcao];

    if (!propriedade) return true;

    config.avaliacao[propriedade] =
      !config.avaliacao[propriedade];

    if (
      propriedade === 'comentarioAtivo' &&
      !config.avaliacao.comentarioAtivo
    ) {
      config.avaliacao.comentarioObrigatorio = false;
    }

    if (
      propriedade === 'comentarioObrigatorio' &&
      config.avaliacao.comentarioObrigatorio
    ) {
      config.avaliacao.comentarioAtivo = true;
    }

    await salvarConfiguracaoTickets(interaction.guild.id, config);

    await interaction.update(
      await criarPainelAvaliacao(interaction.guild)
    );

    return true;
  }

  if (id === 'tickets:admin:assuntos') {
    await interaction.reply({
      ...await criarPainelAssuntosTickets(interaction.guild.id),
      ephemeral: true
    });
    return true;
  }

  if (id === 'tickets:admin:atualizar') {
    await interaction.update(
      await criarPainelPrincipal(interaction.guild)
    );
    return true;
  }

  if (id === 'tickets:admin:publicar') {
    await interaction.deferReply({ ephemeral: true });

    try {
      const resultado = await publicarPainelTickets({
        guild: interaction.guild,
        configuracao: config
      });

      await salvarConfiguracaoTickets(
        interaction.guild.id,
        resultado.configuracao
      );

      await interaction.message.edit(
        await criarPainelPrincipal(interaction.guild)
      );

      await interaction.editReply(
        '🩸 Painel de abertura publicado ou atualizado com sucesso!'
      );
    } catch (erro) {
      console.error('Erro ao publicar painel de tickets:', erro);

      await interaction.editReply(
        `Não foi possível publicar o painel: ${erro.message}`
      );
    }

    return true;
  }

  if (id === 'tickets:admin:alternar') {
    if (!config.ativo) {
      const faltando = [];

      if (!config.canais.ticketsId) faltando.push('canal de atendimento');
      if (!config.canais.categoriaId) faltando.push('categoria SUPORTE');
      if (!config.canais.avaliacoesId) faltando.push('canal de avaliações');

      const cargos = await obterCargosSuporte(
        interaction.guild,
        config
      );

      if (!cargos.length) faltando.push('cargo de suporte');
      if (!config.painel.mensagemId) faltando.push('publicação do painel');

      if (!config.assuntos.some(assunto => assunto.ativo)) {
        faltando.push('assunto ativo');
      }

      if (faltando.length) {
        await interaction.reply({
          content: 'Antes de ativar, configure: ' + faltando.join(', ') + '.',
          ephemeral: true
        });
        return true;
      }
    }

    config.ativo = !config.ativo;

    await salvarConfiguracaoTickets(
      interaction.guild.id,
      config
    );

    await interaction.update(
      await criarPainelPrincipal(interaction.guild)
    );

    return true;
  }

  return true;
}
