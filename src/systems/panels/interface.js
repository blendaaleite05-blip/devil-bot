
import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

export function criarInterfacePainel(configuracao) {
  const formato = configuracao.formato === 'container'
    ? 'Container V2'
    : 'Embed tradicional';

  const quantidade = configuracao.elementos.length;

  const embed = new EmbedBuilder()
    .setColor(configuracao.aparencia.cor || '#8B1E3F')
    .setTitle('DIABAS — Criador universal de painéis')
    .setDescription(
      'Monte painéis para qualquer finalidade do servidor.\n\n' +
      '**Conteúdo**\n' +
      'Adicione textos, imagens, galerias, separadores e botões.\n\n' +
      '**Aparência**\n' +
      'Personalize título, descrição, cor, banner, thumbnail e rodapé.\n\n' +
      '**Organização**\n' +
      'Edite, remova e reorganize os elementos do painel.\n\n' +
      '**Publicação**\n' +
      'Visualize o resultado, escolha o canal e publique. Também é possível carregar um painel já publicado para atualizá-lo.'
    )
    .addFields(
      {
        name: 'Formato',
        value: formato,
        inline: true
      },
      {
        name: 'Elementos',
        value: String(quantidade),
        inline: true
      },
      {
        name: 'Estado',
        value: configuracao.publicacao?.publicado
          ? 'Painel publicado'
          : 'Rascunho',
        inline: true
      }
    )
    .setFooter({
      text: 'DEVIL BOT • Editor universal'
    });

  const linha1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('painel_editor:adicionar_texto')
      .setLabel('Adicionar texto')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('painel_editor:adicionar_imagem')
      .setLabel('Adicionar imagem')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:adicionar_galeria')
      .setLabel('Galeria')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:adicionar_separador')
      .setLabel('Separador')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:adicionar_botao')
      .setLabel('Adicionar botão')
      .setStyle(ButtonStyle.Secondary)
  );

  const linha2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('painel_editor:aparencia')
      .setLabel('Aparência')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('painel_editor:organizacao')
      .setLabel('Organização')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:elementos')
      .setLabel('Gerenciar elementos')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:formato')
      .setLabel('Formato')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:preview')
      .setLabel('Pré-visualizar')
      .setStyle(ButtonStyle.Success)
  );

  const linha3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('painel_editor:publicar')
      .setLabel('Publicar / atualizar')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('painel_editor:editar_link')
      .setLabel('Carregar painel existente')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('painel_editor:salvar')
      .setLabel('Salvar rascunho')
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    embeds: [embed],
    components: [linha1, linha2, linha3]
  };
}
