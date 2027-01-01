
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

import { config } from '../../config/ambiente.js';

import {
  obterConfiguracaoCompletaTellonym,
  atualizarConfiguracaoTellonym
} from './configuracao.js';

import {
  obterDivisoriaTellonym,
  salvarDivisoriaTellonym,
  removerDivisoriaTellonym
} from './banco.js';

import { construirPainelTellonym } from './componentes.js';

const uploadsPendentes = new Map();
const TAMANHO_MAXIMO_BARRINHA = 8 * 1024 * 1024;

async function criarEmbedAdministracao(guild) {
  const c = await obterConfiguracaoCompletaTellonym(guild.id);
  const divisoria = await obterDivisoriaTellonym(guild.id);

  return new EmbedBuilder()
    .setColor(c.visual.corBorda || '#8F1838')
    .setTitle('🩸 DIABAS — ADMINISTRAÇÃO DO TELLONYM')
    .setDescription(
      `**Sistema:** ${c.ativo ? '🟢 Ativado' : '🔴 Desativado'}\n` +
      `**Painel publicado:** ${c.painel.mensagemId ? '🟢 Sim' : '🔴 Não'}\n\n` +
      '**CANAIS**\n' +
      `Painel de envio: ${c.canalPainelId ? `<#${c.canalPainelId}>` : 'Não configurado'}\n` +
      `Publicações: ${c.canalPublicacoesId ? `<#${c.canalPublicacoesId}>` : 'Não configurado'}\n\n` +
      '**ENVIO DE TELLONYM**\n' +
      `Anônimo: ${c.envio.permitirAnonimo ? '🟢' : '🔴'}\n` +
      `Identificado: ${c.envio.permitirIdentificacao ? '🟢' : '🔴'}\n` +
      `Sem destinatário: ${c.envio.permitirSemDestinatario ? '🟢' : '🔴'}\n` +
      `Máximo de destinatários: ${c.envio.limiteDestinatarios}\n` +
      `Limite de caracteres: ${c.envio.limiteCaracteres}\n\n` +
      '**COMENTÁRIOS**\n' +
      `Sistema: ${c.comentarios.ativados ? '🟢 Ativado' : '🔴 Desativado'}\n` +
      `Botão comentar: ${c.comentarios.textoBotaoComentar}\n` +
      `Botão ver: ${c.comentarios.textoBotaoVer}\n\n` +
      '**BARRINHA ORNAMENTAL**\n' +
      `Exibição: ${c.divisoria.ativada ? '🟢 Ativada' : '🔴 Desativada'}\n` +
      `Imagem: ${divisoria ? '🟢 Imagem salva' : '🔴 Nenhuma imagem enviada'}`
    )
    .setFooter({
      text: 'DEVIL BOT • Configurações do Tellonym'
    });
}

export async function criarPainelAdministracaoTellonym(guild) {
  const c = await obterConfiguracaoCompletaTellonym(guild.id);

  const seletorPainel = new ChannelSelectMenuBuilder()
    .setCustomId('tellonym:admin:canal_painel')
    .setPlaceholder('Selecionar canal do painel de envio')
    .setChannelTypes([ChannelType.GuildText]);

  const seletorPublicacoes = new ChannelSelectMenuBuilder()
    .setCustomId('tellonym:admin:canal_publicacoes')
    .setPlaceholder('Selecionar canal das publicações')
    .setChannelTypes([ChannelType.GuildText]);

  const botoes = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tellonym:admin:publicar')
      .setLabel('Publicar painel')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('tellonym:admin:editar')
      .setLabel('Editar textos')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('tellonym:admin:opcoes')
      .setLabel('Opções de envio')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('tellonym:admin:comentarios')
      .setLabel('Comentários')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('tellonym:admin:alternar')
      .setLabel(c.ativo ? 'Desativar' : 'Ativar')
      .setStyle(ButtonStyle.Danger)
  );

  const botoesComentarios = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tellonym:admin:personalizar_botoes')
      .setLabel('Personalizar botões e emojis')
      .setEmoji('🩸')
      .setStyle(ButtonStyle.Primary)
  );

  const botoesBarrinha = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('tellonym:admin:enviar_barrinha')
      .setLabel('Enviar / trocar barrinha')
      .setEmoji('🩸')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('tellonym:admin:remover_barrinha')
      .setLabel('Remover barrinha')
      .setStyle(ButtonStyle.Danger)
  );

  return {
    embeds: [await criarEmbedAdministracao(guild)],
    components: [
      new ActionRowBuilder().addComponents(seletorPainel),
      new ActionRowBuilder().addComponents(seletorPublicacoes),
      botoes,
      botoesComentarios,
      botoesBarrinha
    ]
  };
}

function criarModalEdicao(c) {
  const modal = new ModalBuilder()
    .setCustomId('tellonym:admin:salvar_textos')
    .setTitle('Personalizar Tellonym');

  const campos = [
    {
      id: 'titulo',
      nome: 'Título do painel',
      valor: c.painel.titulo,
      limite: 100,
      estilo: TextInputStyle.Short
    },
    {
      id: 'descricao',
      nome: 'Descrição do painel',
      valor: c.painel.descricao,
      limite: 400,
      estilo: TextInputStyle.Paragraph
    },
    {
      id: 'botao',
      nome: 'Texto do botão de envio',
      valor: c.painel.textoBotao,
      limite: 80,
      estilo: TextInputStyle.Short
    },
    {
      id: 'comentarios',
      nome: 'Texto do botão de comentários',
      valor: c.comentarios.textoBotao,
      limite: 80,
      estilo: TextInputStyle.Short
    },
    {
      id: 'cor',
      nome: 'Cor principal em hexadecimal',
      valor: c.painel.cor,
      limite: 7,
      estilo: TextInputStyle.Short
    }
  ];

  for (const item of campos) {
    const campo = new TextInputBuilder()
      .setCustomId(item.id)
      .setLabel(item.nome)
      .setStyle(item.estilo)
      .setMaxLength(item.limite)
      .setRequired(true)
      .setValue(String(item.valor || '').slice(0, item.limite));

    modal.addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
  }

  return modal;
}

function criarModalBotoesComentarios(c) {
  const modal = new ModalBuilder()
    .setCustomId('tellonym:admin:salvar_botoes_comentarios')
    .setTitle('Personalizar botões');

  const campos = [
    {
      id: 'texto_comentar',
      nome: 'Texto do botão Comentar',
      valor: c.comentarios.textoBotaoComentar,
      limite: 80
    },
    {
      id: 'emoji_comentar',
      nome: 'Emoji do botão Comentar',
      valor: c.comentarios.emojiBotaoComentar,
      limite: 100
    },
    {
      id: 'texto_ver',
      nome: 'Texto do botão Ver comentários',
      valor: c.comentarios.textoBotaoVer,
      limite: 60
    },
    {
      id: 'emoji_ver',
      nome: 'Emoji do botão Ver comentários',
      valor: c.comentarios.emojiBotaoVer,
      limite: 100
    }
  ];

  for (const item of campos) {
    const campo = new TextInputBuilder()
      .setCustomId(item.id)
      .setLabel(item.nome)
      .setStyle(TextInputStyle.Short)
      .setMaxLength(item.limite)
      .setRequired(true)
      .setValue(String(item.valor || '').slice(0, item.limite));

    modal.addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
  }

  return modal;
}

async function atualizarPainel(interaction) {
  await interaction.update(
    await criarPainelAdministracaoTellonym(interaction.guild)
  );
}

async function atualizarPainelPublico(guild) {
  const c = await obterConfiguracaoCompletaTellonym(guild.id);

  if (!c.canalPainelId || !c.painel.mensagemId) {
    return false;
  }

  const canal = await guild.channels.fetch(c.canalPainelId)
    .catch(() => null);

  if (!canal || canal.type !== ChannelType.GuildText) {
    return false;
  }

  const mensagem = await canal.messages.fetch(c.painel.mensagemId)
    .catch(() => null);

  if (!mensagem) {
    return false;
  }

  await mensagem.edit(construirPainelTellonym(c));
  return true;
}

export async function processarUploadBarrinhaTellonym(message) {
  if (!message.guild || message.author.bot) return false;

  const chave = `${message.guild.id}:${message.author.id}`;
  const pendencia = uploadsPendentes.get(chave);

  if (!pendencia) return false;
  if (message.author.id !== config.ownerId) return false;
  if (message.channel.id !== pendencia.canalId) return false;

  uploadsPendentes.delete(chave);

  const anexo = message.attachments.first();

  if (!anexo) {
    await message.reply(
      'Não encontrei uma imagem anexada. Clique novamente no botão do painel para tentar enviar.'
    );
    return true;
  }

  if (anexo.size > TAMANHO_MAXIMO_BARRINHA) {
    await message.reply(
      'A imagem ultrapassa o limite de 8 MB. Envie uma imagem menor.'
    );
    return true;
  }

  const contentType = anexo.contentType?.split(';')[0]?.toLowerCase();

  if (!['image/png', 'image/jpeg', 'image/webp'].includes(contentType)) {
    await message.reply(
      'Formato não permitido. Envie uma imagem PNG, JPG ou WEBP.'
    );
    return true;
  }

  try {
    const resposta = await fetch(anexo.url);

    if (!resposta.ok) {
      throw new Error('Não foi possível baixar a imagem do Discord.');
    }

    const imagem = Buffer.from(await resposta.arrayBuffer());

    if (!imagem.length || imagem.length > TAMANHO_MAXIMO_BARRINHA) {
      throw new Error('A imagem está vazia ou ultrapassa o limite permitido.');
    }

    await salvarDivisoriaTellonym({
      guildId: message.guild.id,
      imagem,
      contentType,
      nomeArquivo: anexo.name || 'tellonym-barrinha'
    });

    await atualizarConfiguracaoTellonym(
      message.guild.id,
      {
        divisoria: {
          ativada: true
        }
      }
    );

    await message.reply(
      '🩸 Barrinha ornamental salva com sucesso! Ela será enviada automaticamente depois das próximas publicações.'
    );
  } catch (erro) {
    console.error('Erro ao salvar barrinha do Tellonym:', erro);

    await message.reply(
      'Não consegui salvar essa imagem. Tente novamente pelo painel.'
    );
  }

  return true;
}

export async function processarAdministracaoTellonym(interaction) {
  if (!interaction.customId?.startsWith('tellonym:admin:')) {
    return false;
  }

  if (!interaction.guild) return true;

  if (interaction.user.id !== config.ownerId) {
    await interaction.reply({
      content: 'Somente a proprietária pode administrar o Tellonym.',
      ephemeral: true
    });
    return true;
  }

  const id = interaction.customId;
  const c = await obterConfiguracaoCompletaTellonym(
    interaction.guild.id
  );

  if (interaction.isChannelSelectMenu()) {
    const canalId = interaction.values[0];

    if (id === 'tellonym:admin:canal_painel') {
      c.canalPainelId = canalId;
    } else if (id === 'tellonym:admin:canal_publicacoes') {
      c.canalPublicacoesId = canalId;
    } else {
      return true;
    }

    await atualizarConfiguracaoTellonym(
      interaction.guild.id,
      c
    );

    await atualizarPainel(interaction);
    return true;
  }

  if (interaction.isModalSubmit()) {
    if (id === 'tellonym:admin:salvar_textos') {
      const cor = interaction.fields.getTextInputValue('cor').trim();

      if (!/^#[0-9A-Fa-f]{6}$/.test(cor)) {
        await interaction.reply({
          content: 'A cor precisa estar no formato hexadecimal, por exemplo #8F1838.',
          ephemeral: true
        });
        return true;
      }

      await atualizarConfiguracaoTellonym(
        interaction.guild.id,
        {
          painel: {
            titulo: interaction.fields.getTextInputValue('titulo'),
            descricao: interaction.fields.getTextInputValue('descricao'),
            textoBotao: interaction.fields.getTextInputValue('botao'),
            cor
          },
          comentarios: {
            textoBotao: interaction.fields.getTextInputValue('comentarios')
          }
        }
      );

      await atualizarPainelPublico(interaction.guild).catch(erro => {
        console.error('Erro ao atualizar painel público do Tellonym:', erro);
      });

      await interaction.reply({
        content: '🩸 Os textos foram salvos e o painel público foi atualizado.',
        ephemeral: true
      });

      return true;
    }

    if (id === 'tellonym:admin:salvar_botoes_comentarios') {
      const textoComentar = interaction.fields
        .getTextInputValue('texto_comentar')
        .trim();

      const emojiComentar = interaction.fields
        .getTextInputValue('emoji_comentar')
        .trim();

      const textoVer = interaction.fields
        .getTextInputValue('texto_ver')
        .trim();

      const emojiVer = interaction.fields
        .getTextInputValue('emoji_ver')
        .trim();

      if (!textoComentar || !textoVer || !emojiComentar || !emojiVer) {
        await interaction.reply({
          content: 'Preencha os quatro campos para salvar a personalização.',
          ephemeral: true
        });
        return true;
      }

      await atualizarConfiguracaoTellonym(
        interaction.guild.id,
        {
          comentarios: {
            textoBotaoComentar: textoComentar,
            emojiBotaoComentar: emojiComentar,
            textoBotaoVer: textoVer,
            emojiBotaoVer: emojiVer
          }
        }
      );

      await interaction.reply({
        content: '🩸 Os textos e emojis dos botões foram salvos para as próximas publicações.',
        ephemeral: true
      });

      return true;
    }

    return true;
  }

  if (!interaction.isButton()) return true;

  if (id === 'tellonym:admin:enviar_barrinha') {
    uploadsPendentes.set(
      `${interaction.guild.id}:${interaction.user.id}`,
      {
        canalId: interaction.channelId
      }
    );

    await interaction.reply({
      content:
        '🩸 **Envio da barrinha ornamental**\n' +
        'Agora envie aqui no canal a imagem que deseja usar como barrinha, anexada à sua mensagem.\n\n' +
        'Formatos aceitos: PNG, JPG ou WEBP. Limite: 8 MB.\n' +
        'O envio substituirá a barrinha anterior.',
      ephemeral: true
    });

    return true;
  }

  if (id === 'tellonym:admin:remover_barrinha') {
    await removerDivisoriaTellonym(interaction.guild.id);

    await atualizarConfiguracaoTellonym(
      interaction.guild.id,
      {
        divisoria: {
          ativada: false
        }
      }
    );

    await interaction.update(
      await criarPainelAdministracaoTellonym(interaction.guild)
    );

    return true;
  }

  if (id === 'tellonym:admin:editar') {
    await interaction.showModal(criarModalEdicao(c));
    return true;
  }

  if (id === 'tellonym:admin:personalizar_botoes') {
    await interaction.showModal(criarModalBotoesComentarios(c));
    return true;
  }

  if (id === 'tellonym:admin:opcoes') {
    const opcoes = [
      ['anonimo', 'Permitir anonimato', c.envio.permitirAnonimo],
      ['identificado', 'Permitir identificação', c.envio.permitirIdentificacao],
      ['sem_destinatario', 'Permitir envio sem destinatário', c.envio.permitirSemDestinatario]
    ];

    const botoes = opcoes.map(([chave, nome, ativo]) =>
      new ButtonBuilder()
        .setCustomId(`tellonym:admin:toggle_envio:${chave}`)
        .setLabel(`${ativo ? '🟢' : '🔴'} ${nome}`)
        .setStyle(ativo ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    await interaction.update({
      content: '**OPÇÕES DE ENVIO**\nSelecione o que deseja permitir.',
      embeds: [],
      components: [
        new ActionRowBuilder().addComponents(...botoes),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('tellonym:admin:voltar')
            .setLabel('Voltar')
            .setStyle(ButtonStyle.Secondary)
        )
      ]
    });

    return true;
  }

  if (id.startsWith('tellonym:admin:toggle_envio:')) {
    const opcao = id.split(':')[3];

    const propriedades = {
      anonimo: 'permitirAnonimo',
      identificado: 'permitirIdentificacao',
      sem_destinatario: 'permitirSemDestinatario'
    };

    const propriedade = propriedades[opcao];
    if (!propriedade) return true;

    const novoValor = !c.envio[propriedade];

    if (
      propriedade !== 'permitirSemDestinatario' &&
      novoValor === false &&
      (
        (opcao === 'anonimo' && !c.envio.permitirIdentificacao) ||
        (opcao === 'identificado' && !c.envio.permitirAnonimo)
      )
    ) {
      await interaction.reply({
        content: 'Você precisa manter pelo menos uma modalidade de envio ativada.',
        ephemeral: true
      });
      return true;
    }

    c.envio[propriedade] = novoValor;

    await atualizarConfiguracaoTellonym(
      interaction.guild.id,
      { envio: c.envio }
    );

    const opcoes = [
      ['anonimo', 'Permitir anonimato', c.envio.permitirAnonimo],
      ['identificado', 'Permitir identificação', c.envio.permitirIdentificacao],
      ['sem_destinatario', 'Permitir envio sem destinatário', c.envio.permitirSemDestinatario]
    ];

    const botoes = opcoes.map(([chave, nome, ativo]) =>
      new ButtonBuilder()
        .setCustomId(`tellonym:admin:toggle_envio:${chave}`)
        .setLabel(`${ativo ? '🟢' : '🔴'} ${nome}`)
        .setStyle(ativo ? ButtonStyle.Success : ButtonStyle.Secondary)
    );

    await interaction.update({
      content: '**OPÇÕES DE ENVIO**\nSelecione o que deseja permitir.',
      embeds: [],
      components: [
        new ActionRowBuilder().addComponents(...botoes),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('tellonym:admin:voltar')
            .setLabel('Voltar')
            .setStyle(ButtonStyle.Secondary)
        )
      ]
    });

    return true;
  }

  if (id === 'tellonym:admin:comentarios') {
    c.comentarios.ativados = !c.comentarios.ativados;

    await atualizarConfiguracaoTellonym(
      interaction.guild.id,
      { comentarios: c.comentarios }
    );

    await atualizarPainel(interaction);
    return true;
  }

  if (id === 'tellonym:admin:voltar') {
    await atualizarPainel(interaction);
    return true;
  }

  if (id === 'tellonym:admin:publicar') {
    if (!c.canalPainelId) {
      await interaction.reply({
        content: 'Selecione primeiro o canal onde o painel será publicado.',
        ephemeral: true
      });
      return true;
    }

    const canal = await interaction.guild.channels.fetch(
      c.canalPainelId
    ).catch(() => null);

    if (!canal || canal.type !== ChannelType.GuildText) {
      await interaction.reply({
        content: 'O canal do painel não está disponível. Selecione outro canal.',
        ephemeral: true
      });
      return true;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      let mensagem = null;

      if (c.painel.mensagemId) {
        mensagem = await canal.messages.fetch(
          c.painel.mensagemId
        ).catch(() => null);
      }

      const conteudo = construirPainelTellonym(c);

      if (mensagem) {
        await mensagem.edit(conteudo);
      } else {
        mensagem = await canal.send(conteudo);
      }

      await atualizarConfiguracaoTellonym(
        interaction.guild.id,
        {
          painel: {
            mensagemId: mensagem.id
          }
        }
      );

      await interaction.editReply(
        '🩸 O painel do Tellonym foi publicado ou atualizado com sucesso!'
      );

      await interaction.message.edit(
        await criarPainelAdministracaoTellonym(interaction.guild)
      ).catch(() => {});
    } catch (erro) {
      console.error('Erro ao publicar painel do Tellonym:', erro);

      await interaction.editReply(
        'Não foi possível publicar o painel. Verifique as permissões do bot no canal.'
      );
    }

    return true;
  }

  if (id === 'tellonym:admin:alternar') {
    if (!c.ativo) {
      const faltando = [];

      if (!c.canalPainelId) faltando.push('canal do painel');
      if (!c.canalPublicacoesId) faltando.push('canal das publicações');
      if (!c.painel.mensagemId) faltando.push('publicação do painel');

      if (faltando.length) {
        await interaction.reply({
          content: 'Antes de ativar, configure: ' + faltando.join(', ') + '.',
          ephemeral: true
        });
        return true;
  