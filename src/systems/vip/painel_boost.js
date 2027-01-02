import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder
} from 'discord.js';

import {
  obterConfiguracaoVIP
} from './consultas.js';

export function criarPainelBeneficiosBoost(boost = {}) {
  const container = new ContainerBuilder()
    .setAccentColor(0x8B1E3F);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${boost.painelTitulo || 'DIABAS — Benefícios exclusivos'}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
      .setDivider(true)
      .setSpacing(SeparatorSpacingSize.Large)
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      boost.painelDescricao ||
      '🩸 **Impulsione o DIABAS e tenha acesso a benefícios exclusivos.**\n\n' +
      'Fortaleça nosso servidor e solicite seu VIP por aqui.\n\n' +
      'Ao enviar sua solicitação, a equipe responsável será avisada. ' +
      'A concessão do VIP é feita manualmente pela proprietária.'
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
      .setDivider(true)
      .setSpacing(SeparatorSpacingSize.Large)
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('boost:solicitar_vip')
        .setLabel(boost.botaoTexto || 'Solicitar meu VIP')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('🩸')
    )
  );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

export async function publicarPainelBeneficiosBoost(guild) {
  const configuracao = await obterConfiguracaoVIP(guild.id);
  const boost = configuracao.boost || {};

  if (!boost.canalBeneficiosId) {
    throw new Error('O canal de benefícios ainda não foi configurado.');
  }

  const canal = await guild.channels.fetch(
    boost.canalBeneficiosId
  );

  if (!canal || !canal.isTextBased()) {
    throw new Error('O canal de benefícios configurado não é válido.');
  }

  const painel = criarPainelBeneficiosBoost(boost);

  const mensagem = await canal.send(painel);

  return mensagem;
}