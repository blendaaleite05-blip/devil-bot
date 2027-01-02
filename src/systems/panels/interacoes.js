export async function processarInteracaoPainel(
  interaction,
  namespaceForcado = null
) {
  const customId = interaction.customId || '';

  const prefixoAtual = namespaceForcado === 'vip'
    ? 'painel_editor_vip:'
    : 'painel_editor:';

  if (!customId.startsWith(prefixoAtual)) {
    return false;
  }

  const acao = customId.slice(prefixoAtual.length);

  try {
    if (interaction.isButton()) {
      if (acao === 'adicionar_texto') {
        await abrirModalAdicionarTexto(interaction);
        return true;
      }

      if (acao === 'adicionar_imagem') {
        await abrirModalAdicionarImagem(interaction);
        return true;
      }

      if (acao === 'adicionar_galeria') {
        await abrirModalAdicionarGaleria(interaction);
        return true;
      }

      if (acao === 'adicionar_botao') {
        await abrirModalAdicionarBotao(interaction);
        return true;
      }

      if (acao === 'adicionar_acao') {
        await abrirModalAdicionarAcao(interaction);
        return true;
      }

      if (acao === 'adicionar_separador') {
        const configuracao = await obterRascunho(interaction);

        await adicionarElementoPainel(
          configuracao,
          'separador',
          { tamanho: 'grande' }
        );

        await responder(interaction, 'Separador adicionado.');
        return true;
      }

      if (acao === 'aparencia') {
        await abrirModalAparencia(interaction);
        return true;
      }

      if (acao === 'autor') {
        await abrirModalAutor(interaction);
        return true;
      }

      if (acao === 'rodape') {
        await abrirModalRodape(interaction);
        return true;
      }

      if (acao === 'organizacao') {
        await abrirModalOrganizacao(interaction);
        return true;
      }

      if (acao === 'formato') {
        await abrirModalFormato(interaction);
        return true;
      }

      if (acao === 'gerenciar') {
        const configuracao = await obterRascunho(interaction);
        await abrirGerenciador(interaction, configuracao);
        return true;
      }

      if (acao === 'preview') {
        const configuracao = await obterRascunho(interaction);
        const resultado = renderizarPainel(configuracao);

        await interaction.reply({
          ...resultado,
          flags: resultado.flags
            ? resultado.flags | MessageFlags.Ephemeral
            : MessageFlags.Ephemeral
        });

        return true;
      }

      if (acao === 'salvar') {
        await obterRascunho(interaction);
        await responder(interaction, 'Rascunho salvo com sucesso.');
        return true;
      }

      if (acao.startsWith('editar:')) {
        await processarModalEdicao(
          interaction,
          acao.slice('editar:'.length)
        );
        return true;
      }

      if (acao.startsWith('remover:')) {
        const id = acao.slice('remover:'.length);
        const configuracao = await obterRascunho(interaction);

        await removerElementoPainel(configuracao, id);
        await responder(interaction, 'Elemento removido.');
        return true;
      }

      if (acao.startsWith('alternar:')) {
        const id = acao.slice('alternar:'.length);
        const configuracao = await obterRascunho(interaction);

        const elemento = configuracao.elementos.find(
          item => item.id === id
        );

        if (!elemento) {
          await responder(interaction, 'Elemento não encontrado.');
          return true;
        }

        await editarElementoPainel(configuracao, id, {
          ativo: elemento.ativo === false
        });

        await responder(interaction, 'Estado do elemento atualizado.');
        return true;
      }

      if (acao.startsWith('tamanho:')) {
        const [, id, tamanho] = acao.split(':');

        if (!['grande', 'pequeno'].includes(tamanho)) {
          await responder(interaction, 'Tamanho inválido.');
          return true;
        }

        const configuracao = await obterRascunho(interaction);

        await editarElementoPainel(configuracao, id, { tamanho });
        await responder(interaction, 'Separador atualizado.');
        return true;
      }

      if (acao.startsWith('mover:')) {
        const [, id, direcao] = acao.split(':');
        const configuracao = await obterRascunho(interaction);

        const elementos = [...configuracao.elementos];
        const indice = elementos.findIndex(item => item.id === id);

        if (indice === -1) {
          await responder(interaction, 'Elemento não encontrado.');
          return true;
        }

        const destino = direcao === 'cima'
          ? indice - 1
          : indice + 1;

        if (destino < 0 || destino >= elementos.length) {
          await responder(interaction, 'Não é possível mover nessa direção.');
          return true;
        }

        [elementos[indice], elementos[destino]] =
          [elementos[destino], elementos[indice]];

        await reorganizarElementosPainel(
          configuracao,
          elementos.map(item => item.id)
        );

        await responder(interaction, 'Ordem dos elementos atualizada.');
        return true;
      }
    }
    if (interaction.isStringSelectMenu()) {
      if (acao === 'selecionar_elemento') {
        const configuracao = await obterRascunho(interaction);

        await abrirAcoesElemento(
          interaction,
          configuracao,
          interaction.values[0]
        );

        return true;
      }

      if (acao === 'escolher_acao') {
        await abrirModalTextoAcao(
          interaction,
          interaction.values[0]
        );

        return true;
      }

      if (acao === 'escolher_formato') {
        const formato = interaction.values[0];

        if (!['embed', 'container'].includes(formato)) {
          await responder(interaction, 'Formato inválido.');
          return true;
        }

        const configuracao = await obterRascunho(interaction);

        await salvarRascunhoPainel({
          ...configuracao,
          formato
        });

        await responder(
          interaction,
          `Formato alterado para ${formato === 'container' ? 'Container V2' : 'Embed tradicional'}.`
        );

        return true;
      }
    }

    if (interaction.isModalSubmit()) {
      if (acao === 'salvar_texto') {
        await salvarTexto(interaction);
        return true;
      }

      if (acao === 'salvar_imagem') {
        await salvarImagem(interaction);
        return true;
      }

      if (acao === 'salvar_botao') {
        await salvarBotao(interaction);
        return true;
      }

      if (acao === 'salvar_galeria') {
        await salvarGaleria(interaction);
        return true;
      }

      if (acao === 'salvar_aparencia') {
        await salvarAparencia(interaction);
        return true;
      }

      if (acao === 'salvar_autor') {
        await salvarAutor(interaction);
        return true;
      }

      if (acao === 'salvar_rodape') {
        await salvarRodape(interaction);
        return true;
      }

      if (acao === 'salvar_organizacao') {
        await salvarOrganizacao(interaction);
        return true;
      }

      if (acao.startsWith('salvar_acao:')) {
        await salvarAcaoInterna(
          interaction,
          acao.slice('salvar_acao:'.length)
        );

        return true;
      }

      if (acao.startsWith('salvar_edicao:')) {
        await salvarEdicaoElemento(
          interaction,
          acao.slice('salvar_edicao:'.length)
        );

        return true;
      }
    }

    return false;
  } catch (erro) {
    console.error('[PAINEL] Erro ao processar interação:', erro);

    await responder(
      interaction,
      erro.message || 'Não foi possível processar essa ação.'
    );

    return true;
  }
}