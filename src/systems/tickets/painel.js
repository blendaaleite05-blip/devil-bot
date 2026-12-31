import {
  ActionRowBuilder,
  EmbedBuilder,
  StringSelectMenuBuilder
} from 'discord.js';

function converterCor(cor) {
  if (typeof cor !== 'string') return 0x8B1E3F;

  const hexadecimal = cor.replace('#', '');

  if (!/^[0-9A-Fa-f]{6}$/.test(hexadecimal)) {
    return 0x8B1E3F;
  }

  return parseInt(hexadecimal, 16);
}

export function criarPainelTickets(configuracao) {
  const assuntos = configuracao.assuntos
    .filter(assunto => assunto.ativo)
    .slice(0, 25);

  if (assuntos.length === 0) {
    throw new Error(
      'Ative pelo menos um assunto para abrir tickets.'
    );
  }

  const embed = new EmbedBuilder()
    .setColor(converterCor(configuracao.painel.cor))
    .setTitle(configuracao.painel.titulo)
    .setDescription(
      [
        configuracao.painel.descricao,
        '',
        configuracao.painel.mensagemFinal
      ].filter(Boolean).join('\n')
    )
    .setFooter({
      text: 'DIABAS • Central de Atendimento'
    });

  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket:abrir')
    .setPlaceholder('Selecione o assunto do atendimento...')
    .setMinValues(1)
    .setMaxValues(1)
    .addOptions(
      assuntos.map(assunto => ({
        label: assunto.nome.slice(0, 100),
        description: assunto.descricao.slice(0, 100),
        value: assunto.id,
        ...(assunto.emoji
          ? { emoji: assunto.emoji }
          : {})
      }))
    );

  const linha = new ActionRowBuilder()
    .addComponents(menu);

  return {
    embeds: [embed],
    components: [linha]
  };
}

export async function publicarPainelTickets({
  guild,
  configuracao
}) {
  const canalId = configuracao.canais.ticketsId;

  if (!canalId) {
    throw new Error(
      'O canal de abertura dos tickets ainda não foi configurado.'
    );
  }

  const canal = await guild.channels.fetch(canalId)
    .catch(() => null);

  if (!canal || !canal.isTextBased() || !canal.isSendable()) {
    throw new Error(
      'O canal configurado não pode receber mensagens.'
    );
  }

  const payload = criarPainelTickets(configuracao);

  let mensagem = null;

  if (configuracao.painel.mensagemId) {
    mensagem = await canal.messages.fetch(
      configuracao.painel.mensagemId
    ).catch(() => null);
  }

  if (mensagem) {
    await mensagem.edit(payload);
  } else {
    mensagem = await canal.send(payload);
  }

  configuracao.painel.mensagemId = mensagem.id;

  return {
    mensagem,
    configuracao
  };
}