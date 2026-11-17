// Análise dos dados do contrato, modalidades pré-configuradas, validação de
// CPF/CNPJ, cálculo de horários (incluindo virada de noite) e detecção de
// casos-limite jurídicos. Cada aviso informa também o passo e o campo de origem
// para navegação direta no fluxo passo a passo.

export const NIVEIS = { erro: 'erro', atencao: 'atencao', info: 'info' };

export const MODALIDADES = {
  casamento: {
    id: 'casamento',
    nome: 'Casamento Completo',
    resumo: 'Cobertura de cerimônia e festa (com opção de making of).',
    detalheEscopo: 'Adapta o objeto para cerimônia e recepção, habilitando campos para os locais de cada etapa.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker para Casamento',
    servico: 'Story Maker',
    eventoDescricao: 'no casamento',
    horaInicio: '10:00',
    horaFim: '16:00',
    horasTotais: 6,
    valorTotal: 660,
    entrada: 200,
    naoInclusos: 'fotografia profissional, filmagem cinematográfica tradicional, transmissão ao vivo, drone, fornecimento de internet ou gerenciamento permanente de redes sociais',
  },
  making_of: {
    id: 'making_of',
    nome: 'Só Making Of',
    resumo: 'Bastidores e preparação (noiva, noivo, debutante ou aniversariante).',
    detalheEscopo: 'Restringe o escopo exclusivamente ao making of, ressalvando que cerimônia e festa não fazem parte desta contratação.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker — Making Of',
    servico: 'Story Maker',
    eventoDescricao: 'no making of',
    horaInicio: '11:00',
    horaFim: '14:00',
    horasTotais: 3,
    valorTotal: 380,
    entrada: 120,
    naoInclusos: 'cobertura da cerimônia religiosa ou civil, cobertura da recepção ou festa, fotografia profissional, filmagem cinematográfica tradicional, drone ou gerenciamento permanente de redes sociais',
  },
  cerimonia: {
    id: 'cerimonia',
    nome: 'Só Cerimônia',
    resumo: 'Cobertura exclusiva da cerimônia religiosa, civil ou celebração.',
    detalheEscopo: 'Foca na chegada, entradas, votos, alianças e encerramento da cerimônia, sem incluir making of ou festa em outro local.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker — Cerimônia',
    servico: 'Story Maker',
    eventoDescricao: 'na cerimônia de casamento',
    horaInicio: '15:00',
    horaFim: '18:00',
    horasTotais: 3,
    valorTotal: 400,
    entrada: 150,
    naoInclusos: 'cobertura de making of prévio, cobertura de recepção ou festa posterior, fotografia profissional, filmagem cinematográfica tradicional, transmissão ao vivo ou drone',
  },
  festa: {
    id: 'festa',
    nome: 'Festa / Evento Social',
    resumo: 'Aniversário, 15 anos, formatura, bodas ou recepção.',
    detalheEscopo: 'Direciona o contrato para comemorações sociais, recepção de convidados, decoração, brinde e pista.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker para Festa',
    servico: 'Story Maker',
    eventoDescricao: 'na festa',
    horaInicio: '20:00',
    horaFim: '01:00',
    horasTotais: 5,
    valorTotal: 580,
    entrada: 200,
    naoInclusos: 'fotografia profissional, filmagem cinematográfica tradicional, transmissão ao vivo, drone, fornecimento de internet ou gerenciamento permanente de redes sociais',
  },
  corporativo: {
    id: 'corporativo',
    nome: 'Evento Corporativo',
    resumo: 'Inaugurações, congressos, workshops, lançamentos e marcas.',
    detalheEscopo: 'Habilita suporte a CNPJ/empresa, alinhamento de briefing institucional e cobertura de palestras, bastidores e ativação de marca.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker para Evento Corporativo',
    servico: 'Story Maker Corporativo',
    eventoDescricao: 'no evento corporativo',
    horaInicio: '09:00',
    horaFim: '13:00',
    horasTotais: 4,
    valorTotal: 550,
    entrada: 200,
    naoInclusos: 'gestão mensal de tráfego pago, fotografia corporativa tradicional, filmagem multicâmera de palco, transmissão ao vivo, drone ou fornecimento de link dedicado de internet',
  },
  personalizado: {
    id: 'personalizado',
    nome: 'Personalizado',
    resumo: 'Liberdade total para editar título, tipo de serviço e locais.',
    detalheEscopo: 'Exibe todos os campos de título, descrição do objeto e múltiplos locais para adaptações sob medida.',
    titulo: 'Contrato de Prestação de Serviços de Story Maker',
    servico: 'Story Maker',
    eventoDescricao: 'no evento',
    horaInicio: '14:00',
    horaFim: '18:00',
    horasTotais: 4,
    valorTotal: 500,
    entrada: 150,
    naoInclusos: 'fotografia profissional, filmagem cinematográfica, transmissão ao vivo, drone, fornecimento de internet ou gerenciamento permanente de redes sociais',
  },
};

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

export function cnpjValido(cnpj) {
  const s = String(cnpj || '').replace(/\D/g, '');
  if (s.length !== 14 || /^(\d)\1{13}$/.test(s)) return false;
  const calc = (base, pesos) => {
    let soma = 0;
    for (let i = 0; i < pesos.length; i++) soma += Number(base[i]) * pesos[i];
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const p2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return calc(s, p1) === Number(s[12]) && calc(s, p2) === Number(s[13]);
}

export function tipoDocumento(doc) {
  const s = String(doc || '').replace(/\D/g, '');
  if (s.length > 11) return 'cnpj';
  return 'cpf';
}

export function documentoValido(doc) {
  const s = String(doc || '').replace(/\D/g, '');
  if (s.length === 14) return cnpjValido(s);
  return cpfValido(s);
}

// Calcula a duração entre dois horários "HH:MM", suportando eventos que
// atravessam a meia-noite (ex.: 20:00 às 01:00 = 5 horas).
export function calcularDuracaoHoras(horaInicio, horaFim) {
  if (!horaInicio || !horaFim) return null;
  const [h1, m1] = String(horaInicio).split(':').map(Number);
  const [h2, m2] = String(horaFim).split(':').map(Number);
  if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return null;
  const min1 = h1 * 60 + m1;
  const min2 = h2 * 60 + m2;
  if (min2 === min1) return { horas: 0, viraNoite: false };
  if (min2 > min1) {
    return { horas: Math.round(((min2 - min1) / 60) * 100) / 100, viraNoite: false };
  }
  return { horas: Math.round((((24 * 60 - min1) + min2) / 60) * 100) / 100, viraNoite: true };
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
    .filter((p) => p.nome && tipoDocumento(p.cpf) === 'cpf' && p.nascimento
      && idadeEm(p.nascimento, d.dataAssinatura) !== null
      && idadeEm(p.nascimento, d.dataAssinatura) < 18);

  const duracao = calcularDuracaoHoras(d.horaInicio, d.horaFim);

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
    viraNoite: Boolean(duracao && duracao.viraNoite),
    horasCalculadas: duracao ? duracao.horas : null,
  };
}

export function analisar(d) {
  const avisos = [];
  const add = (nivel, texto, passo = 1, campo = '') => avisos.push({ nivel, texto, passo, campo });
  const s = situacoes(d);
  const tipo = d.tipoContrato || 'casamento';

  const contratantes = (d.contratantes || []).filter((p) => p.nome);
  const contratados = (d.contratados || []).filter((p) => p.nome);

  // --------------------------------------------------- Passo 2: identificação
  if (!contratantes.length) {
    add(NIVEIS.erro, 'Informe o nome de ao menos um contratante na Etapa 2.', 2, 'contratante-nome');
  }
  if (!contratados.length) {
    add(NIVEIS.erro, 'Informe ao menos um profissional contratado na Etapa 6.', 6, 'contratados');
  }

  contratantes.forEach((p) => {
    const ehCnpj = tipoDocumento(p.cpf) === 'cnpj';
    const rotuloDoc = ehCnpj ? 'CNPJ' : 'CPF';
    if (!p.cpf) {
      add(NIVEIS.atencao, `${p.nome}: CPF/CNPJ não informado. Sem documento a parte fica mal identificada no contrato.`, 2, 'contratante-cpf');
    } else if (!documentoValido(p.cpf)) {
      add(NIVEIS.erro, `${p.nome}: o ${rotuloDoc} informado não é válido (dígitos verificadores não conferem).`, 2, 'contratante-cpf');
    }
    if (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
      add(NIVEIS.atencao, `${p.nome}: o e-mail informado parece incompleto.`, 2, 'contratante-email');
    }
    if (!p.endereco) {
      add(NIVEIS.atencao, `${p.nome}: endereço não informado — recomendável para qualificação jurídica e eventual cobrança.`, 2, 'contratante-endereco');
    }
    if (!p.telefone && !p.email) {
      add(NIVEIS.atencao, `${p.nome}: informe telefone/WhatsApp ou e-mail para constar como canal oficial de comunicação.`, 2, 'contratante-telefone');
    }
  });

  contratados.forEach((p) => {
    if (!p.cpf) {
      add(NIVEIS.atencao, `${p.nome} (Contratado): CPF ainda não preenchido nos dados fixos dos profissionais.`, 6, 'contratados');
    } else if (!documentoValido(p.cpf)) {
      add(NIVEIS.erro, `${p.nome} (Contratado): o CPF informado não é válido.`, 6, 'contratados');
    }
  });

  s.menores.forEach((p) => {
    add(NIVEIS.atencao, `${p.nome} é menor de 18 anos na data da assinatura: o contrato exige assistência do responsável legal (art. 4º do Código Civil). A cláusula e a linha de assinatura extra foram incluídas automaticamente.`, 2, 'contratante-nascimento');
  });

  // --------------------------------------------------- Passo 3: evento e locais
  const evento = d.dataEvento;
  const hoje = new Date().toISOString().slice(0, 10);
  if (!evento) {
    add(NIVEIS.erro, 'Informe a data do evento na Etapa 3.', 3, 'dataEvento');
  } else if (evento < hoje) {
    add(NIVEIS.atencao, 'A data do evento informada já passou. Confirme se o ano está correto.', 3, 'dataEvento');
  }

  // Validação de local específico por modalidade
  if (tipo === 'making_of' && !d.localMakingOf) {
    add(NIVEIS.atencao, 'Informe o local do Making Of (salão, hotel, residência ou espaço) na Etapa 3.', 3, 'localMakingOf');
  } else if (tipo === 'cerimonia' && !d.localCerimonia) {
    add(NIVEIS.atencao, 'Informe o local da cerimônia na Etapa 3.', 3, 'localCerimonia');
  } else if (tipo === 'festa' && !d.localFesta) {
    add(NIVEIS.atencao, 'Informe o local da festa/evento na Etapa 3.', 3, 'localFesta');
  } else if (tipo === 'corporativo' && !d.localEventoCorp) {
    add(NIVEIS.atencao, 'Informe o local do evento corporativo na Etapa 3.', 3, 'localEventoCorp');
  } else if (tipo === 'casamento' && !d.localCerimonia && !d.localFesta) {
    add(NIVEIS.atencao, 'Informe o local da cerimônia e/ou da festa na Etapa 3.', 3, 'localCerimonia');
  }

  if (d.horaInicio && d.horaFim) {
    const dur = calcularDuracaoHoras(d.horaInicio, d.horaFim);
    if (dur && dur.horas === 0) {
      add(NIVEIS.erro, 'O horário de término não pode ser exatamente igual ao horário de início.', 3, 'horaFim');
    } else if (dur && dur.horas > 16) {
      add(NIVEIS.atencao, `O intervalo entre início e término soma ${dur.horas.toString().replace('.', ',')} horas. Confira se os horários de início e término estão corretos.`, 3, 'horaFim');
    } else if (dur && dur.viraNoite) {
      add(NIVEIS.info, `Como o término (${d.horaFim}) é após a meia-noite, o contrato registra que o encerramento ocorre na madrugada do dia seguinte.`, 3, 'horaFim');
    }
    if (dur && dur.horas > 0 && d.horasTotais && Math.abs(dur.horas - num(d.horasTotais)) > 0.01) {
      add(NIVEIS.atencao, `O intervalo de ${d.horaInicio} às ${d.horaFim} corresponde a ${dur.horas.toString().replace('.', ',')} h, mas o total contratado está preenchido como ${d.horasTotais} h.`, 3, 'horasTotais');
    }
  }

  if (!d.incluiDrive && !d.incluiStories) {
    add(NIVEIS.atencao, 'Nenhuma forma de entrega está marcada (Stories ou Google Drive). O contrato fica sem entregável principal definido.', 3, 'incluiStories');
  }

  // --------------------------------------------------- Passo 4: valores
  if (!s.total) add(NIVEIS.erro, 'Informe o valor total do contrato na Etapa 4.', 4, 'valorTotal');
  if (d.temEntrada && s.entrada <= 0) add(NIVEIS.atencao, 'Você marcou que há entrada, mas o valor da entrada está zerado.', 4, 'entrada');
  if (s.entrada > s.total && s.total > 0) add(NIVEIS.erro, 'O valor da entrada é maior que o valor total do contrato.', 4, 'entrada');

  if (s.entradaAlta && !s.pagamentoIntegral) {
    add(NIVEIS.info, `A entrada representa ${formatarPct(s.percentualEntrada)} do total (acima de 30%). Foi incluída automaticamente a cláusula de sinal/arras (arts. 417 a 420 do Código Civil).`, 4, 'entrada');
  }
  if (s.pagamentoIntegral) {
    add(NIVEIS.info, 'Pagamento integral antecipado detectado: a cláusula de saldo foi substituída por quitação total.', 4, 'entrada');
  }
  if (d.temEntrada && !d.entradaPaga && !d.dataEntrada) {
    add(NIVEIS.atencao, 'A entrada ainda não foi paga e está sem data limite de vencimento na Etapa 4.', 4, 'dataEntrada');
  }
  if (!s.semEntrada && !d.dataSaldo && !s.pagamentoIntegral) {
    add(NIVEIS.atencao, 'Informe a data limite para o pagamento do saldo restante na Etapa 4.', 4, 'dataSaldo');
  }
  if (evento && d.dataSaldo && d.dataSaldo > evento) {
    add(NIVEIS.atencao, 'A data limite do saldo é posterior à data do evento. O recomendável é receber antes da cobertura.', 4, 'dataSaldo');
  }
  if (d.permiteHoraExtra && num(d.valorHoraExtra) <= 0) {
    add(NIVEIS.atencao, 'Horas extras estão habilitadas, mas o valor da hora adicional está zerado.', 4, 'valorHoraExtra');
  }

  // --------------------------------------------------- Passo 5: cláusulas e prazos
  if (evento && d.exigeCredenciais && d.dataCredenciais && d.dataCredenciais > evento) {
    add(NIVEIS.atencao, 'A data de envio das credenciais do Instagram está posterior ao evento.', 5, 'dataCredenciais');
  }
  if (d.incluiCancelamento) {
    const ret = num(d.percentualRetencao);
    if (ret > 50) {
      add(NIVEIS.atencao, `Retenção de ${ret}% em caso de cancelamento pode ser considerada abusiva pelo CDC (art. 51, IV). Recomenda-se entre 20% e 30%.`, 5, 'percentualRetencao');
    }
    if (ret <= 0) add(NIVEIS.atencao, 'A cláusula de cancelamento está ativa com retenção de 0% (cancelamento sem custo).', 5, 'percentualRetencao');
  } else {
    add(NIVEIS.atencao, 'A cláusula de cancelamento está desmarcada. Sem ela, eventuais desistências geram insegurança sobre devolução de valores.', 5, 'incluiCancelamento');
  }

  if (num(d.percentualRemarcacao) > 50 && d.permiteRemarcacao) {
    add(NIVEIS.atencao, 'A taxa de 2ª remarcação está acima de 50% do contrato, o que pode ser questionado pelo consumidor.', 5, 'percentualRemarcacao');
  }

  if (d.exigeCredenciais && !d.incluiLgpd) {
    add(NIVEIS.info, 'Como haverá acesso à senha do Instagram do cliente, recomenda-se manter a cláusula de LGPD ativada.', 5, 'incluiLgpd');
  }
  if (d.incluiDrive && num(d.prazoArmazenamento) < 1) {
    add(NIVEIS.atencao, 'O prazo de disponibilidade do link do Drive está menor que 1 mês.', 5, 'prazoArmazenamento');
  }
  if (!d.autorizaPortfolio) {
    add(NIVEIS.info, 'Uso em portfólio desmarcado: incluída cláusula garantindo sigilo e vedação de uso publicitário das imagens.', 5, 'autorizaPortfolio');
  }
  if (d.contratoADistancia) {
    add(NIVEIS.info, 'Contrato fechado a distância: incluída cláusula de direito de arrependimento em 7 dias (art. 49 do CDC).', 5, 'contratoADistancia');
  }

  // --------------------------------------------------- Passo 6: assinatura
  if (d.dataAssinatura && evento && d.dataAssinatura > evento) {
    add(NIVEIS.erro, 'A data de assinatura do contrato é posterior à data do evento.', 6, 'dataAssinatura');
  }
  if (!d.localAssinatura) {
    add(NIVEIS.info, 'Informe a cidade de assinatura na Etapa 6 para formalizar o fecho do contrato.', 6, 'localAssinatura');
  }

  const ordem = { erro: 0, atencao: 1, info: 2 };
  return avisos.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}
