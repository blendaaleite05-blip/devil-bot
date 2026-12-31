import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

export function criarInterfaceVerificacao(configuracao) {
  const embed = new EmbedBuilder()
    .setColor(configuracao.aparencia.cor)
    .setTitle('DIABAS — Editor de verificação')
    .setDescription(
      'Personalize o painel de entrada do servidor pelos controles abaixo.\n\n' +
      '**Aparência**\n' +
      'Título, descrição, cor, autor e imagens.\n\n' +
      '**Organização**\n' +
      'Separadores, textos e estrutura.\n\n' +
      '**Botões e recursos**\n' +
      'Personalização dos botões e ativação dos métodos de entrada.\n\n' +
      '**Cargo de verificado**\n' +
      'Escolha o cargo que será entregue aos membros aprovados.\n\n' +
      '**Publicação**\n' +
      'Pré-visualização, publicação e atualização de painéis existentes.'
    )
    .addFields(
      {
        name: 'Formato atual',
        value: configuracao.formato === 'container'
          ? 'Container V2'
          : 'Embed tradicional',
        inline: true
      },
      {
        name: 'Cor atual',
        value: configuracao.aparencia.cor,
        inline: true
      },
      {
        name: 'Métodos de entrada',
        value:
          `Indicação: ${configuracao.recursos.permitirIndicacao ? 'Ativada' : 'Desativada'}\n` +
          `Código: ${configuracao.recursos.permitirCodigo ? 'Ativado' : 'Desativado'}`,
        inline: false
      }
    )
    .setFooter({
      text: 'DEVIL BOT • Editor exclusivo da proprietária'
    });

  const linha1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('verificacao_editor:aparencia')
      .setLabel('Aparência')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:organizacao')
      .setLabel('Organização')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:textos')
      .setLabel('Textos')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:botoes')
      .setLabel('Botões')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:recursos')
      .setLabel('Recursos')
      .setStyle(ButtonStyle.Secondary)
  );

  const linha2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('verificacao_editor:formato')
      .setLabel('Formato')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:preview')
      .setLabel('Pré-visualizar')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:publicacao')
      .setLabel('Publicação')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:editar_link')
      .setLabel('Editar painel publicado')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('verificacao_editor:salvar')
      .setLabel('Salvar rascunho')
      .setStyle(ButtonStyle.Success)
  );

  const linha3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('verificacao_editor:cargo')
      .setLabel('Configurar cargo de verificado')
      .setStyle(ButtonStyle.Primary)
  );

  return {
    embeds: [embed],
    components: [linha1, linha2, linha3]
  };
}