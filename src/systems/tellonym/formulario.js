
import {
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

export function construirFormularioTellonym(configuracao) {
  const limite = Math.min(
    4000,
    Math.max(1, configuracao.envio.limiteCaracteres || 1000)
  );

  const campo = new TextInputBuilder()
    .setCustomId('tellonym_conteudo')
    .setLabel('Escreva sua mensagem')
    .setPlaceholder('Digite aqui o que deseja dizer...')
    .setStyle(TextInputStyle.Paragraph)
    .setMinLength(1)
    .setMaxLength(limite)
    .setRequired(true);

  return new ModalBuilder()
    .setCustomId('tellonym:formulario')
    .setTitle('Enviar Tellonym')
    .addComponents(
      new ActionRowBuilder().addComponents(campo)
    );
}
