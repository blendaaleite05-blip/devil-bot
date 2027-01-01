export function obterDiasRestantesVIP(vip) {
  if (!vip) return null;

  if (vip.tipo === 'permanente' || !vip.expira_em) {
    return 'Permanente';
  }

  const agora = Date.now();
  const expiracao = new Date(vip.expira_em).getTime();

  if (Number.isNaN(expiracao)) {
    return 'Data indisponível';
  }

  const diferenca = expiracao - agora;

  if (diferenca <= 0) {
    return 'Expirado';
  }

  const dias = Math.ceil(
    diferenca / (1000 * 60 * 60 * 24)
  );

  if (dias === 1) {
    return '1 dia restante';
  }

  return `${dias} dias restantes`;
}

export function obterDataExpiracaoVIP(vip) {
  if (!vip || vip.tipo === 'permanente' || !vip.expira_em) {
    return 'Sem expiração';
  }

  return new Date(vip.expira_em).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}