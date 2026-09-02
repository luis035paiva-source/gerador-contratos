// Análise dos dados do contrato: detecta erros, ambiguidades e situações que
// exigem cláusula específica (casos-limite). O resultado alimenta tanto os
// avisos exibidos na tela quanto o texto do contrato.

export const NIVEIS = { erro: 'erro', atencao: 'atencao', info: 'info' };

function num(v) { return Number(v) || 0; }

// 30 -> "30%", 30.3 -> "30,3%"
export function formatarPct(v) {
  const n = Number(v) || 0;
  const txt = Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1).replace('.', ',');
  return txt + '%';
}

function idadeEm(nascimentoIso, refIso) {
  if (!nascimentoIso) return null;
  const nasc = new Date(nascimentoIso + 'T00:00:00');
  const ref = refIso ? new Date(refIso + 'T00:00:00') : new Date();
  if (isNaN(nasc) || isNaN(ref)) return null;
  let idade = ref.getFullYear() - nasc.getFullYear();
  const m = ref.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < nasc.getDate())) idade -= 1;
  return idade;
}

export function cpfValido(cpf) {
  const s = String(cpf || '').replace(/\D/g, '');
  if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false;
  const digito = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(s.slice(0, 9)) === Number(s[9]) && digito(s.slice(0, 10)) === Number(s[10]);
}

// Percentual da entrada sobre o total — acima de 30% o sinal deixa de ser
// simples reserva e precisa ser tratado como arras no contrato.
export function percentualEntrada(d) {
  const total = num(d.valorTotal);
  if (!total) return 0;
  return (num(d.entrada) / total) * 100;
}

export function situacoes(d) {
  const total = num(d.valorTotal);
  const entrada = d.temEntrada ? num(d.entrada) : 0;
  const pct = total ? (entrada / total) * 100 : 0;
  const menores = [...(d.contratantes || []), ...(d.contratados || [])]
    .filter((p) => p.nome && p.nascimento && idadeEm(p.nascimento, d.dataAssinatura) !== null
      && idadeEm(p.nascimento, d.dataAssinatura) < 18);

  return {
    total,
    entrada,
    saldo: Math.max(total - entrada, 0),
    percentualEntrada: pct,
    entradaAlta: d.temEntrada && pct > 30,          // sinal relevante -> arras
    pagamentoIntegral: d.temEntrada && total > 0 && entrada >= total,
    semEntrada: !d.temEntrada || entrada <= 0,
    menores,
    temMenor: menores.length > 0,
  };
}

export function analisar(d) {
  const avisos = [];
  const add = (nivel, texto) => avisos.push({ nivel, texto });
  const s = situacoes(d);

  const contratantes = (d.contratantes || []).filter((p) => p.nome);
  const contratados = (d.contratados || []).filter((p) => p.nome);

  // ------------------------------------------------------------ identificação
  if (!contratantes.length) add(NIVEIS.erro, 'Informe ao menos um contratante.');
  if (!contratados.length) add(NIVEIS.erro, 'Informe ao menos um contratado.');

  [...contratantes, ...contratados].forEach((p) => {
    if (!p.cpf) {
      add(NIVEIS.atencao, `${p.nome}: CPF não informado. Sem CPF a parte fica mal identificada no contrato.`);
    } else if (!cpfValido(p.cpf)) {
      add(NIVEIS.erro, `${p.nome}: o CPF informado não é válido (dígitos verificadores não conferem).`);
    }
    if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
      add(NIVEIS.atencao, `${p.nome}: o e-mail informado parece incompleto.`);
    }
  });

  contratantes.forEach((p) => {
    if (!p.endereco) add(NIVEIS.atencao, `${p.nome}: endereço não informado — recomendável para identificação e para eventual cobrança.`);
    if (!p.telefone && !p.email) add(NIVEIS.atencao, `${p.nome}: sem telefone nem e-mail, não há canal oficial de comunicação.`);
  });

  s.menores.forEach((p) => {
    add(NIVEIS.atencao, `${p.nome} é menor de 18 anos na data da assinatura: o contrato precisa da assistência do responsável legal (art. 4º do Código Civil). Uma cláusula e uma linha de assinatura para o responsável foram incluídas.`);
  });

  // -------------------------------------------------------------------- valores
  if (!s.total) add(NIVEIS.erro, 'Informe o valor total do contrato.');
  if (d.temEntrada && s.entrada <= 0) add(NIVEIS.atencao, 'Você marcou que há entrada, mas o valor da entrada está zerado.');
  if (s.entrada > s.total && s.total > 0) add(NIVEIS.erro, 'A entrada é maior que o valor total do contrato.');

  if (s.entradaAlta && !s.pagamentoIntegral) {
    add(NIVEIS.info, `A entrada representa ${formatarPct(s.percentualEntrada)} do total (acima de 30%). Foi incluída cláusula tratando o valor como sinal/arras, com as regras de devolução em caso de desistência (arts. 417 a 420 do Código Civil).`);
  }
  if (s.pagamentoIntegral) {
    add(NIVEIS.info, 'O pagamento é integral e antecipado: a cláusula de saldo foi substituída pela quitação total, com previsão de devolução em caso de cancelamento.');
  }
  if (d.temEntrada && !d.entradaPaga && !d.dataEntrada) {
    add(NIVEIS.atencao, 'A entrada ainda não foi paga e não há data limite para o pagamento dela. Informe a data para evitar ambiguidade.');
  }
  if (!s.semEntrada && !d.dataSaldo && !s.pagamentoIntegral) {
    add(NIVEIS.atencao, 'Informe a data limite para o pagamento do saldo.');
  }
  if (d.permiteHoraExtra && num(d.valorHoraExtra) <= 0) {
    add(NIVEIS.atencao, 'Horas extras estão permitidas, mas o valor da hora adicional está zerado.');
  }

  // --------------------------------------------------------------------- datas
  const evento = d.dataEvento;
  const hoje = new Date().toISOString().slice(0, 10);
  if (!evento) {
    add(NIVEIS.erro, 'Informe a data do evento.');
  } else if (evento < hoje) {
    add(NIVEIS.atencao, 'A data do evento já passou. Confirme se está correta.');
  }
  if (evento && d.dataSaldo && d.dataSaldo > evento) {
    add(NIVEIS.atencao, 'A data limite do saldo é posterior ao evento. O usual é receber o saldo antes da prestação do serviço.');
  }
  if (evento && d.dataCredenciais && d.dataCredenciais > evento) {
    add(NIVEIS.atencao, 'As credenciais do Instagram seriam entregues depois do evento. Ajuste a data.');
  }
  if (d.dataAssinatura && evento && d.dataAssinatura > evento) {
    add(NIVEIS.erro, 'A data de assinatura é posterior à data do evento.');
  }
  if (d.horaInicio && d.horaFim && d.horaFim <= d.horaInicio) {
    add(NIVEIS.erro, 'O horário de término é igual ou anterior ao de início.');
  }
  if (d.horaInicio && d.horaFim && d.horasTotais) {
    const [h1, m1] = d.horaInicio.split(':').map(Number);
    const [h2, m2] = d.horaFim.split(':').map(Number);
    const horas = (h2 * 60 + m2 - (h1 * 60 + m1)) / 60;
    if (horas > 0 && Math.abs(horas - num(d.horasTotais)) > 0.01) {
      add(NIVEIS.atencao, `O intervalo informado é de ${horas.toString().replace('.', ',')} h, mas o total contratado está como ${d.horasTotais} h. Um dos dois está errado.`);
    }
  }

  // ----------------------------------------------------------------- cláusulas
  if (d.incluiCancelamento) {
    const ret = num(d.percentualRetencao);
    if (ret > 50) {
      add(NIVEIS.atencao, `Retenção de ${ret}% em caso de cancelamento pelo contratante é alta e pode ser considerada abusiva (art. 51, IV, do CDC). Percentuais entre 10% e 30%, ou a retenção do sinal, são os mais aceitos.`);
    }
    if (ret <= 0) add(NIVEIS.atencao, 'A cláusula de cancelamento está ativa com retenção zerada — na prática, cancelamento sem qualquer custo.');
  } else {
    add(NIVEIS.atencao, 'Não há cláusula de cancelamento pelo contratante. Sem ela, um cancelamento cai na regra geral e tende a gerar discussão sobre devolução dos valores.');
  }

  if (num(d.percentualRemarcacao) > 50 && d.permiteRemarcacao) {
    add(NIVEIS.atencao, 'A cobrança pela segunda remarcação passa de 50% do contrato, o que pode ser questionado como abusivo.');
  }

  if (d.exigeCredenciais && !d.incluiLgpd) {
    add(NIVEIS.info, 'Como o contrato envolve senha e acesso à conta do cliente, é recomendável manter a cláusula de proteção de dados (LGPD) ativada.');
  }
  if (!d.incluiDrive && !d.incluiStories) {
    add(NIVEIS.atencao, 'Nenhuma forma de entrega está marcada (stories ou Drive). O contrato fica sem objeto de entrega definido.');
  }
  if (d.incluiDrive && num(d.prazoArmazenamento) < 1) {
    add(NIVEIS.atencao, 'O prazo de disponibilidade dos arquivos é menor que um mês. Prazos muito curtos costumam gerar reclamação.');
  }
  if (!d.autorizaPortfolio) {
    add(NIVEIS.info, 'O cliente não autorizou o uso das imagens em portfólio: foi incluída cláusula de vedação expressa ao uso publicitário.');
  }
  if (d.contratoADistancia) {
    add(NIVEIS.info, 'Contrato celebrado a distância: incluída a cláusula de arrependimento em 7 dias (art. 49 do CDC).');
  }

  if (!d.localAssinatura) add(NIVEIS.info, 'Informe a cidade da assinatura — ajuda a fixar o foro e dá formalidade ao documento.');

  const ordem = { erro: 0, atencao: 1, info: 2 };
  return avisos.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}
