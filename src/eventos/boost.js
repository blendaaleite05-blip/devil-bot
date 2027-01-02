
import { EmbedBuilder } from 'discord.js';

import { obterConfiguracaoVIP } from '../systems/vip/consultas.js';

export const nome = 'guildMemberUpdate';

function substituirVariaveis(texto, dados) {
  return String(texto || '')
    .replaceAll('{membro}', dados.membro)
    .replaceAll('{numero}', String(dados.numero))
    .replaceAll('{canal_boost}', dados.canalBoost);
}

export async function executar(membroAnterior, membroAtual) {
  try {
    if (!membroAtual.guild) return;

    const configuracao = await obterConfiguracaoVIP(
      membroAtual.guild.id
    );

    const boost = configuracao.boost || {};

    if (
      !boost.ativo ||
      !boost.cargoId ||
      !boost.canalGeralId
    ) {
      return;
    }

    const tinhaCargo = membroAnterior.roles.cache.has(
      boost.cargoId
    );

    const temCargo = membroAtual.roles.cache.has(
      boost.cargoId
    );

    if (tinhaCargo || !temCargo) return;

    const canal = await membroAtual.guild.channels.fetch(
      boost.canalGeralId
    ).catch(() => null);

    if (!canal || !canal.isTextBased()) return;

    const canalBoost = boost.canalBeneficiosId
      ? await membroAtual.guild.channels.fetch(
          boost.canalBeneficiosId
        ).catch(() => null)
      : null;

    const mencaoCanal = canalBoost
      ? `<#${canalBoost.id}>`
      : '#boost';

    const numero = membroAtual.guild.premiumSubscriptionCount || 1;

    const dados = {
      membro: `<@${membroAtual.id}>`,
      numero,
      canalBoost: mencaoCanal
    };

    const textos = boost.mensagem || {};

    const primeiraLinha = substituirVariaveis(
      textos.primeiraLinha ||
        '🩸 {membro} acaba de alimentar a nossa maldição.',
      dados
    );

    const segundaLinha = substituirVariaveis(
      textos.segundaLinha ||
        '**Boost nº {numero}** — o DIABAS ficou ainda mais irresistível.',
      dados
    );

    const terceiraLinha = substituirVariaveis(
      textos.terceiraLinha ||
        'Obrigado por fortalecer o nosso inferno. ♡',
      dados
    );

    const quartaLinha = substituirVariaveis(
      textos.quartaLinha ||
        '🖤 Confira seus benefícios exclusivos em {canal_boost} e veja como garantir o seu.',
      dados
    );

    const embed = new EmbedBuilder()
      .setColor(boost.cor || '#8B1E3F')
      .setDescription(
        `${primeiraLinha}\n\n` +
        `${segundaLinha}\n\n` +
        `${terceiraLinha}\n\n` +
        `${quartaLinha}`
      );

    const mensagem = await canal.send({
      embeds: [embed],
      allowedMentions: {
        users: [membroAtual.id],
        parse: []
      }
    });

    setTimeout(() => {
      mensagem.delete().catch(() => null);
    }, 30_000);

  } catch (erro) {
    console.error(
      '[BOOST] Erro ao processar novo impulsionamento:',
      erro
    );
  }
}
