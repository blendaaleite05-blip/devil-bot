import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} from 'discord.js';

function converterCor(cor) {
  if (typeof cor === 'number') return cor;

  if (typeof cor === 'string') {
    const hexadecimal = cor.replace('#', '').trim();

    if (/^[0-9A-Fa-f]{6}$/.test(hexadecimal)) {
      return parseInt(hexadecimal, 16);
    }
  }

  return 0x8B1E3F;
}

export function criarInterfacePainel(configuracao) {
  const formato = configuracao.formato === 'container'
    ? 'Container V2'
    : 'Embed tradicional';

  const quantidade = Array.isArray(configuracao.elementos)
    ? configuracao.elementos.length
    : 0;

  const embed = new EmbedBuilder()
    .setColor(converterCor(configuracao.aparencia?.cor))
    .setTitle('DIABAS — Criador universal de painéis')
    .setDescription(
      'Monte painéis para qualquer finalidade do servidor.\n\n' +
      '**CONTEÚDO**\n' +
      'Adicione textos, imagens, galerias, separadores e botões.\n\n' +
      '**APARÊNCIA**\n' +
      'Personalize título, descrição, cor, banner, thumbnail, autor e rodapé.\n\n' +
      '**ORGANIZAÇÃO**\n' +
      'Edite, remova e reorganize os elementos do painel.\n\n' +
      '**PUBLICAÇÃO**\n' +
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
      .setCustomId('painel_editor:adicionar_acao')
      .setLabel('Ação interna')
      .setEmoji('⚙️')
      .setStyle(ButtonStyle.Primary)
  );

  const linha3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('painel_editor:aparencia')
      .setLabel('Aparência')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:autor')
      .setLabel('Autor')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:rodape')
      .setLabel('Rodapé')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:organizacao')
      .setLabel('Organização')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:formato')
      .setLabel('Formato')
      .setStyle(ButtonStyle.Secondary)
  );

  const linha4 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('painel_editor:gerenciar')
      .setLabel('Gerenciar elementos')
      .setStyle(ButtonStyle.Primary),

    new ButtonBuilder()
      .setCustomId('painel_editor:preview')
      .setLabel('Pré-visualizar')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('painel_editor:publicar')
      .setLabel('Publicar / Atualizar')
      .setStyle(ButtonStyle.Success),

    new ButtonBuilder()
      .setCustomId('painel_editor:carregar')
      .setLabel('Carregar painel')
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId('painel_editor:salvar')
      .setLabel('Salvar rascunho')
      .setStyle(ButtonStyle.Secondary)
  );

  return {
    embeds: [embed],
    components: [
      linha1,
      linha2,
      linha3,
      linha4
    ]
  };
}