
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import {
  verificarProprietaria
} from '../../utils/permissoes.js';

import {
  obterConfiguracaoWelcome,
  salvarConfiguracaoWelcome,
  configuracaoWelcomePadrao
} from './index.js';

export async function criarPainelWelcome(guildId) {
  const configuracao = await obterConfiguracaoWelcome(guildId);

  const canal = configuracao.canalId
    ? `<#${configuracao.canalId}>`
    : 'Nenhum canal selecionado';

  const painel = new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('WELCOME — PAINEL DE ADMINISTRAÇÃO')
    .setDescription(
      'Configure as mensagens de entrada do servidor.\n\n' +
      `**Sistema:** ${configuracao.ativo ? 'Ativado' : 'Desativado'}\n` +
      `**Canal:** ${canal}\n` +
      `**Mensagens aleatórias:** ${configuracao.aleatorio ? 'Ativadas' : 'Desativadas'}\n` +
      `**Evitar repetição:** ${configuracao.evitarRepeticao ? 'Sim' : 'Não'}\n` +
      `**Tempo para apagar:** ${configuracao.tempoApagar} segundos\n\n` +
      'Selecione uma opção abaixo para administrar.'
    )
    .setFooter({
      text: 'DEVIL BOT • Administração'
    });

  const seletorCanal = new ChannelSelectMenuBuilder()
    .setCustomId('welcome:selecionar_canal')
    .setPlaceholder('Selecione o canal de entrada')
    .setChannelTypes([
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement
    ])
    .setMinValues(1)
    .setMaxValues(1);

  const linhaCanal = new ActionRowBuilder()
    .addComponents(seletorCanal);

  const linhaBotoes = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('welcome:alternar')
        .setLabel(
          configuracao.ativo
            ? 'Desativar sistema'
            : 'Ativar sistema'
        )
        .setStyle(
          configuracao.ativo
            ? ButtonStyle.Danger
            : ButtonStyle.Success
        ),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens')
        .setLabel('Gerenciar mensagens')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:atualizar')
        .setLabel('Atualizar painel')
        .setStyle(ButtonStyle.Primary)
    );

  return {
    embeds: [painel],
    components: [linhaCanal, linhaBotoes]
  };
}

async function criarPainelMensagens(guildId, selecionadaId = null) {
  const configuracao = await obterConfiguracaoWelcome(guildId);

  const mensagens = configuracao.mensagens || [];
  const selecionada = mensagens.find(
    mensagem => mensagem.id === selecionadaId
  );

  const painel = new EmbedBuilder()
    .setColor('#8B1E3F')
    .setTitle('WELCOME — GERENCIAR MENSAGENS')
    .setDescription(
      `**Mensagens cadastradas:** ${mensagens.length}/25\n` +
      `**Escolha aleatória:** ${configuracao.aleatorio ? 'Ativada' : 'Desativada'}\n` +
      `**Evitar repetição:** ${configuracao.evitarRepeticao ? 'Ativado' : 'Desativado'}\n\n` +
      (
        selecionada
          ? `**Mensagem selecionada:**\n${selecionada.texto}\n\n**Status:** ${selecionada.ativa ? 'Ativa' : 'Desativada'}`
          : 'Selecione uma mensagem na lista para editar, ativar, desativar ou excluir.'
      )
    )
    .setFooter({
      text: 'Você pode cadastrar até 25 mensagens.'
    });

  const componentes = [];

  if (mensagens.length > 0) {
    const opcoes = mensagens.slice(0, 25).map(mensagem => ({
      label: `Mensagem ${mensagem.id}`.slice(0, 100),
      description: mensagem.texto.slice(0, 100),
      value: mensagem.id
    }));

    componentes.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('welcome:mensagens:selecionar')
          .setPlaceholder('Selecione uma mensagem')
          .addOptions(opcoes)
      )
    );
  }

  const botoes = new ActionRowBuilder()
    .addComponents(
      new ButtonBuilder()
        .setCustomId('welcome:mensagens:adicionar')
        .setLabel('Adicionar')
        .setStyle(ButtonStyle.Success)
        .setDisabled(mensagens.length >= 25),
      new ButtonBuilder()
        .setCustomId(
          selecionada
            ? `welcome:mensagens:editar:${selecionada.id}`
            : 'welcome:mensagens:editar:nenhuma'
        )
        .setLabel('Editar')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(!selecionada),
      new ButtonBuilder()
        .setCustomId(
          selecionada
            ? `welcome:mensagens:alternar:${selecionada.id}`
            : 'welcome:mensagens:alternar:nenhuma'
        )
        .setLabel(
          selecionada
            ? selecionada.ativa ? 'Desativar' : 'Ativar'
            : 'Ativar / desativar'
        )
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!selecionada),
      new ButtonBuilder()
        .setCustomId(
          selecionada
            ? `welcome:mensagens:excluir:${selecionada.id}`
            : 'welcome:mensagens:excluir:nenhuma'
        )
        .setLabel('Excluir')
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!selecionada)
    );

  componentes.push(botoes);

  componentes.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('welcome:mensagens:aleatorio')
        .setLabel(
          configuracao.aleatorio
            ? 'Desligar aleatório'
            : 'Ligar aleatório'
        )
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens:repeticao')
        .setLabel(
          configuracao.evitarRepeticao
            ? 'Permitir repetição'
            : 'Evitar repetição'
        )
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens:restaurar')
        .setLabel('Restaurar originais')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('welcome:mensagens:voltar')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Primary)
    )
  );

  return {
    embeds: [painel],
    components: componentes
  };
}

function criarModalMensagem(acao, mensagem = null) {
  const modal = new ModalBuilder()
    .setCustomId(
      mensagem
        ? `welcome:mensagens:salvar:${mensagem.id}`
        : 'welcome:mensagens:salvar:nova'
    )
    .setTitle(
      mensagem
        ? 'Editar mensagem'
        : 'Adicionar mensagem'
    );

  const campo = new TextInputBuilder()
    .setCustomId('texto')
    .setLabel('Texto da mensagem')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Use {usuario} e {servidor} quando quiser.')
    .setMaxLength(1000)
    .setRequired(true);

  if (mensagem) {
    campo.setValue(mensagem.texto.slice(0, 1000));
  }

  modal.addComponents(
    new ActionRowBuilder().addComponents(campo)
  );

  return modal;
}

export async function processarInteracaoWelcome(interaction) {
  if (!interaction.customId?.startsWith('welcome:')) {
    return false;
  }

  if (!interaction.guild) {
    return true;
  }

  if (!verificarProprietaria(interaction)) {
    await interaction.reply({
      content: 'Você não tem autorização para administrar esse sistema.',
      ephemeral: true
    });
    return true;
  }

  const configuracao = await obterConfiguracaoWelcome(
    interaction.guild.id
  );

  if (interaction.isModalSubmit()) {
    if (!interaction.customId.startsWith('welcome:mensagens:salvar:')) {
      return true;
    }

    const id = interaction.customId.split(':')[3];
    const texto = interaction.fields.getTextInputValue('texto').trim();

    if (!texto) {
      await interaction.reply({
        content: 'A mensagem não pode ficar vazia.',
        ephemeral: true
      });
      return true;
    }

    if (id === 'nova') {
      if (configuracao.mensagens.length >= 25) {
        await interaction.reply({
          content: 'Você atingiu o limite de 25 mensagens.',
          ephemeral: true
        });
        return true;
      }

      configuracao.mensagens.push({
        id: `custom-${Date.now()}`,
        texto,
        ativa: true
      });
    } else {
      const mensagem = configuracao.mensagens.find(
        item => item.id === id
      );

      if (!mensagem) {
        await interaction.reply({
          content: 'Essa mensagem não foi encontrada.',
          ephemeral: true
        });
        return true;
      }

      mensagem.texto = texto;
    }

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.reply({
      ...await criarPainelMensagens(interaction.guild.id),
      ephemeral: true
    });

    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId !== 'welcome:selecionar_canal') {
      return true;
    }

    const canalId = interaction.values[0];

    const canal = await interaction.guild.channels
      .fetch(canalId)
      .catch(() => null);

    if (
      !canal ||
      !canal.isTextBased() ||
      !canal.isSendable()
    ) {
      await interaction.reply({
        content: 'Não consegui utilizar esse canal. Selecione outro.',
        ephemeral: true
      });
      return true;
    }

    configuracao.canalId = canal.id;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );

    return true;
  }

  if (interaction.isStringSelectMenu()) {
    if (interaction.customId === 'welcome:mensagens:selecionar') {
      await interaction.update(
        await criarPainelMensagens(
          interaction.guild.id,
          interaction.values[0]
        )
      );
      return true;
    }
  }

  if (!interaction.isButton()) {
    return true;
  }

  if (interaction.customId === 'welcome:alternar') {
    if (!configuracao.ativo && !configuracao.canalId) {
      await interaction.reply({
        content: 'Antes de ativar o sistema, selecione o canal de entrada.',
        ephemeral: true
      });
      return true;
    }

    configuracao.ativo = !configuracao.ativo;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );

    return true;
  }

  if (interaction.customId === 'welcome:atualizar') {
    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );
    return true;
  }

  if (interaction.customId === 'welcome:mensagens') {
    await interaction.reply({
      ...await criarPainelMensagens(interaction.guild.id),
      ephemeral: true
    });
    return true;
  }

  if (interaction.customId === 'welcome:mensagens:adicionar') {
    await interaction.showModal(
      criarModalMensagem('adicionar')
    );
    return true;
  }

  if (interaction.customId.startsWith('welcome:mensagens:editar:')) {
    const id = interaction.customId.split(':')[3];
    const mensagem = configuracao.mensagens.find(
      item => item.id === id
    );

    if (!mensagem) {
      await interaction.reply({
        content: 'Selecione uma mensagem válida primeiro.',
        ephemeral: true
      });
      return true;
    }

    await interaction.showModal(
      criarModalMensagem('editar', mensagem)
    );
    return true;
  }

  if (interaction.customId.startsWith('welcome:mensagens:alternar:')) {
    const id = interaction.customId.split(':')[3];
    const mensagem = configuracao.mensagens.find(
      item => item.id === id
    );

    if (!mensagem) {
      await interaction.reply({
        content: 'Selecione uma mensagem válida primeiro.',
        ephemeral: true
      });
      return true;
    }

    mensagem.ativa = !mensagem.ativa;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelMensagens(interaction.guild.id, id)
    );
    return true;
  }

  if (interaction.customId.startsWith('welcome:mensagens:excluir:')) {
    const id = interaction.customId.split(':')[3];
    const quantidadeAntes = configuracao.mensagens.length;

    configuracao.mensagens = configuracao.mensagens.filter(
      item => item.id !== id
    );

    if (configuracao.mensagens.length === quantidadeAntes) {
      await interaction.reply({
        content: 'Selecione uma mensagem válida primeiro.',
        ephemeral: true
      });
      return true;
    }

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelMensagens(interaction.guild.id)
    );
    return true;
  }

  if (interaction.customId === 'welcome:mensagens:aleatorio') {
    configuracao.aleatorio = !configuracao.aleatorio;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelMensagens(interaction.guild.id)
    );
    return true;
  }

  if (interaction.customId === 'welcome:mensagens:repeticao') {
    configuracao.evitarRepeticao = !configuracao.evitarRepeticao;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelMensagens(interaction.guild.id)
    );
    return true;
  }

  if (interaction.customId === 'welcome:mensagens:restaurar') {
    configuracao.mensagens = configuracaoWelcomePadrao().mensagens;

    await salvarConfiguracaoWelcome(
      interaction.guild.id,
      configuracao
    );

    await interaction.update(
      await criarPainelMensagens(interaction.guild.id)
    );
    return true;
  }

  if (interaction.customId === 'welcome:mensagens:voltar') {
    await interaction.update(
      await criarPainelWelcome(interaction.guild.id)
    );
    return true;
  }

  return true;
}
