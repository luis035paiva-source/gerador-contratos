// Monta o texto do contrato a partir dos dados do formulário.
//
// As cláusulas são montadas dinamicamente conforme a modalidade escolhida
// (Casamento Completo, Só Making Of, Só Cerimônia, Festa, Evento Corporativo
// ou Personalizado): o que não se aplica ao caso não entra no documento, e a
// numeração (romana nas cláusulas, decimal nos itens) é recalculada.

import { numeroPorExtenso, moedaComExtenso, formatarMoeda, dataPorExtenso, dataCurta, numComExtenso, formatarHora } from './extenso.js?v=8';
import { situacoes, formatarPct, MODALIDADES, tipoDocumento } from './regras.js?v=8';

const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];

const b = (s) => `**${s}**`;
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (v) => Number(v) || 0;

function listaTextual(itens) {
  const arr = itens.filter(Boolean);
  if (arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  return arr.slice(0, -1).join(', ') + ' e ' + arr[arr.length - 1];
}

// A nacionalidade informada ("brasileira"/"brasileiro") ou o tipo de documento
// define a concordância gramatical.
function generoPessoa(p) {
  if (tipoDocumento(p.cpf) === 'cnpj') return 'f'; // "a pessoa jurídica / a CONTRATANTE"
  if (p.nacionalidade) return /a\s*$/i.test(p.nacionalidade) ? 'f' : 'm';
  return p.genero === 'f' ? 'f' : 'm';
}

function concordancia(pessoas, base) {
  const n = pessoas.length;
  const plural = n > 1;
  const fem = n > 0 && pessoas.every((p) => generoPessoa(p) === 'f');

  const palavra = base === 'CONTRATANTE'
    ? 'CONTRATANTE' + (plural ? 'S' : '')
    : (fem ? (plural ? 'CONTRATADAS' : 'CONTRATADA') : (plural ? 'CONTRATADOS' : 'CONTRATADO'));

  const art = plural ? (fem ? 'as' : 'os') : (fem ? 'a' : 'o');
  const artDe = plural ? (fem ? 'das' : 'dos') : (fem ? 'da' : 'do');
  const artPor = plural ? (fem ? 'pelas' : 'pelos') : (fem ? 'pela' : 'pelo');
  const artA = plural ? (fem ? 'às' : 'aos') : (fem ? 'à' : 'ao');

  return {
    n, plural, fem, W: palavra,
    o: `${art} ${palavra}`,
    O: `${maiuscula(art)} ${palavra}`,
    de: `${artDe} ${palavra}`,
    por: `${artPor} ${palavra}`,
    a: `${artA} ${palavra}`,
    v: (pl, sg) => (plural ? pl : sg),
  };
}

function qualificacaoPessoa(p, comContato) {
  const ehCnpj = tipoDocumento(p.cpf) === 'cnpj';
  const f = generoPessoa(p) === 'f';
  const partes = [];
  let cab = b(p.nome.toUpperCase());

  if (ehCnpj) {
    cab += ', pessoa jurídica de direito privado';
    if (p.cpf) cab += `, inscrita no CNPJ sob o n° ${p.cpf}`;
    if (p.representante) cab += `, neste ato representada por ${p.representante}`;
  } else {
    if (p.nacionalidade) cab += `, ${p.nacionalidade}`;
    if (p.nascimento) cab += `, ${f ? 'nascida' : 'nascido'} em ${dataCurta(p.nascimento)}`;
    if (p.cpf) cab += `, ${f ? 'inscrita' : 'inscrito'} no CPF sob o n° ${p.cpf}`;
  }
  partes.push(cab + ';');

  if (comContato) {
    const end = [];
    if (p.endereco) end.push(p.endereco);
    if (p.numero) end.push(`n° ${p.numero}`);
    if (p.bairro) end.push(p.bairro);
    if (p.cidade) end.push(p.cidade);
    if (end.length) partes.push(`Endereço: ${end.join(', ')};`);
    if (p.telefone) partes.push(`Telefone/WhatsApp: ${p.telefone};`);
    if (p.email) partes.push(`E-mail: ${p.email}.`);
  }
  return partes.join('\n');
}

function complementoModalidade(d) {
  const tipo = d.tipoContrato || 'casamento';
  if (tipo === 'making_of') {
    return d.detalheMakingOf ? `no making of (${d.detalheMakingOf})` : 'no making of';
  }
  if (tipo === 'cerimonia') {
    return d.eventoDescricao || 'na cerimônia de casamento';
  }
  if (tipo === 'festa') {
    return d.detalheFesta ? `na festa (${d.detalheFesta})` : (d.eventoDescricao || 'na festa');
  }
  if (tipo === 'corporativo') {
    return d.detalheCorp ? `no evento corporativo "${d.detalheCorp}"` : (d.eventoDescricao || 'no evento corporativo');
  }
  return d.eventoDescricao || 'no casamento';
}

export function normalizarPreposicaoLocal(texto) {
  const limpo = String(texto || '').trim();
  if (!limpo) return '';
  if (/^(no|na|nos|nas|em|ao|à|às|aos)\s+/i.test(limpo)) return limpo;
  return `em ${limpo}`;
}

function locaisModalidade(d) {
  const tipo = d.tipoContrato || 'casamento';
  const locais = [];
  if (tipo === 'making_of') {
    if (d.localMakingOf) locais.push(`making of ${normalizarPreposicaoLocal(d.localMakingOf)}`);
  } else if (tipo === 'cerimonia') {
    if (d.localCerimonia) locais.push(`cerimônia ${normalizarPreposicaoLocal(d.localCerimonia)}`);
  } else if (tipo === 'festa') {
    if (d.localFesta) locais.push(`recepção/festa ${normalizarPreposicaoLocal(d.localFesta)}`);
  } else if (tipo === 'corporativo') {
    if (d.localEventoCorp) locais.push(`realização ${normalizarPreposicaoLocal(d.localEventoCorp)}`);
  } else {
    if (d.localMakingOf) locais.push(`making of ${normalizarPreposicaoLocal(d.localMakingOf)}`);
    if (d.localCerimonia) locais.push(`cerimônia ${normalizarPreposicaoLocal(d.localCerimonia)}`);
    if (d.localFesta) locais.push(`festa ${normalizarPreposicaoLocal(d.localFesta)}`);
    if (d.localEventoCorp) locais.push(`evento corporativo ${normalizarPreposicaoLocal(d.localEventoCorp)}`);
  }
  return locais;
}

// ---------------------------------------------------------------------------
// Estrutura do contrato: lista de cláusulas com seus itens já redigidos.
// ---------------------------------------------------------------------------
export function estruturaContrato(d) {
  const contratantes = (d.contratantes || []).filter((p) => p.nome);
  const contratados = (d.contratados || []).filter((p) => p.nome);
  const A = concordancia(contratantes, 'CONTRATANTE');
  const C = concordancia(contratados, 'CONTRATADO');
  const S = situacoes(Object.assign({}, d, { contratantes, contratados }));
  const tipo = d.tipoContrato || 'casamento';
  const mod = MODALIDADES[tipo] || MODALIDADES.casamento;

  const clausulas = [];
  const clausula = (slug, nome) => {
    const c = { slug, nome, itens: [] };
    clausulas.push(c);
    return c;
  };

  const telsCdo = contratados.map((p) => p.telefone).filter(Boolean);
  const emailCdo = d.emailPrincipalContratados || (contratados.find((p) => p.email) || {}).email;
  const servico = d.servico || mod.servico || 'Story Maker';
  const descrEvento = complementoModalidade(d);

  // -------------------------------------------------------------- I - objeto
  const cObjeto = clausula('objeto', 'DO OBJETO, EVENTO E ESCOPO');
  cObjeto.itens.push(`${C.O} ${C.v('prestarão', 'prestará')} serviços de ${servico} ${descrEvento} ${A.de}, com captação mobile, seleção, edição ágil e publicação de conteúdos audiovisuais em formato vertical (9:16).`);

  const locais = locaisModalidade(d);
  let evento = `O evento ocorrerá em ${b(dataPorExtenso(d.dataEvento))}`;
  if (locais.length) evento += `, com ${listaTextual(locais)}`;
  evento += '.';
  if (d.horaInicio && d.horaFim) {
    evento += ` A cobertura terá início às ${formatarHora(d.horaInicio)} e encerramento às ${formatarHora(d.horaFim)}${S.viraNoite ? ' do dia seguinte' : ''}`;
    if (d.horasTotais) evento += `, totalizando ${numComExtenso(d.horasTotais, 'hora', 'horas')}`;
    evento += '.';
  }
  cObjeto.itens.push(evento);

  // Delimitação específica de escopo conforme o tipo de contrato escolhido
  if (tipo === 'making_of') {
    cObjeto.itens.push(`A presente contratação abrange exclusivamente a etapa de ${b('making of')} (preparação, bastidores, detalhes e retratos espontâneos no local indicado), não compreendendo deslocamento nem cobertura da cerimônia religiosa/civil ou da festa/recepção posterior, salvo aditivo contratado à parte.`);
  } else if (tipo === 'cerimonia') {
    cObjeto.itens.push(`A presente contratação abrange exclusivamente a cobertura da ${b('cerimônia')} (chegada, protocolo cerimonial, votos e encerramento no local indicado), não compreendendo making of prévio nem recepção ou festa em outro espaço, salvo aditivo contratado à parte.`);
  } else if (tipo === 'festa') {
    cObjeto.itens.push(`A cobertura terá como foco a recepção e comemoração social (${d.detalheFesta || 'festa'}), contemplando ambientação, chegada e interação dos convidados, momentos protocolares (como brinde ou parabéns) e atrações da festa dentro do horário contratado.`);
  } else if (tipo === 'corporativo') {
    cObjeto.itens.push(`A cobertura terá caráter institucional e corporativo, contemplando ambientação, programação oficial, palestras/painéis, bastidores, ativações de marca e interações do público, conforme briefing alinhado previamente com ${A.o}.`);
  }

  const incluidos = [];
  if (d.incluiStories) incluidos.push(`publicação de stories em tempo real no Instagram ${A.de}`);
  if (d.incluiDestaque) incluidos.push('criação e organização de um Destaque exclusivo do evento no perfil ' + A.de);
  if (d.incluiDrive) incluidos.push('disponibilização, por link do Google Drive, de todos os vídeos e registros brutos/editados captados durante a cobertura');
  if (d.inclusosExtras) incluidos.push(d.inclusosExtras);
  if (incluidos.length) cObjeto.itens.push(`Estão incluídos no serviço: ${listaTextual(incluidos)}.`);

  if (d.incluiStories) {
    cObjeto.itens.push('Não há quantidade mínima garantida de stories. O volume e a seleção dos conteúdos dependerão do ritmo do evento, da iluminação, dos momentos disponíveis e das condições técnicas de captação.');
  }
  cObjeto.itens.push(`Referências enviadas ${A.por} serão orientativas. As decisões técnicas, de enquadramento e de narrativa visual caberão ${C.a}, respeitados os alinhamentos feitos previamente.`);
  cObjeto.itens.push(`O serviço não inclui ${d.naoInclusos || mod.naoInclusos}.`);

  // --------------------------------------------------------------- II - valor
  const cValor = clausula('valor', 'DO VALOR E DO PAGAMENTO');
  let valor = `O valor total do contrato é de ${b(moedaComExtenso(d.valorTotal))}`;
  if (d.composicaoValor) valor += `, composto por ${d.composicaoValor}`;
  cValor.itens.push(valor + '.');

  if (S.pagamentoIntegral) {
    cValor.itens.push(`${A.O} ${A.v('pagaram', 'pagou')} integralmente o valor do contrato, por ${d.formaEntrada || 'PIX'}, ficando ${C.o} ${C.v('quitados', 'quitado')} quanto ao preço base, ressalvadas eventuais horas adicionais e despesas previstas neste instrumento.`);
  } else if (!S.semEntrada) {
    if (d.entradaPaga) {
      cValor.itens.push(`${A.O} ${A.v('já pagaram', 'já pagou')} ${b(moedaComExtenso(d.entrada))} por ${d.formaEntrada || 'PIX'}, valor que confirma a reserva da data e será abatido do preço total.`);
    } else {
      cValor.itens.push(`${A.O} ${A.v('pagarão', 'pagará')} a título de entrada ${b(moedaComExtenso(d.entrada))}, por ${d.formaEntrada || 'PIX'}, até ${b(dataPorExtenso(d.dataEntrada || d.dataSaldo))}. A reserva da data somente se confirma com a compensação dessa entrada.`);
    }
    cValor.itens.push(`O saldo de ${b(moedaComExtenso(S.saldo))} deverá ser pago até ${b(dataPorExtenso(d.dataSaldo))}${d.condicaoSaldo ? ', ' + d.condicaoSaldo : ''}.`);
  } else {
    cValor.itens.push(`O valor total deverá ser pago até ${b(dataPorExtenso(d.dataSaldo))}${d.condicaoSaldo ? ', ' + d.condicaoSaldo : ''}, por ${d.formaEntrada || 'PIX'}.`);
  }

  // Caso-limite: entrada acima de 30% do total é tratada como sinal (arras).
  if (S.entradaAlta && !S.pagamentoIntegral) {
    cValor.itens.push(`${d.entradaPaga ? 'O valor pago a título de entrada' : 'O valor da entrada'} corresponde a ${b(formatarPct(S.percentualEntrada))} do preço total e tem natureza de sinal (arras confirmatórias), nos termos dos arts. 417 a 420 do Código Civil. Se a desistência partir ${A.de}, o sinal será retido ${C.por} a título de perdas e danos; se partir ${C.de}, sem motivo de força maior e sem substituição aceita, o sinal será devolvido em dobro.`);
  }
  if (S.pagamentoIntegral) {
    cValor.itens.push(`Em caso de cancelamento, os valores já pagos serão devolvidos na forma da cláusula de cancelamento e da cláusula de força maior deste contrato.`);
  }

  cValor.itens.push(`Enquanto o valor devido não estiver integralmente quitado nos prazos ajustados, ${C.o} ${C.v('poderão', 'poderá')} suspender a preparação e a execução do serviço, sem que isso configure inadimplemento de sua parte.`);
  if (d.aplicarJurosMora) {
    cValor.itens.push(`O pagamento em atraso será acrescido de multa moratória de ${num(d.multaMora) || 2}% sobre o valor em aberto e de juros de mora de ${num(d.jurosMora) || 1}% ao mês, calculados pro rata die.`);
  }

  // --------------------------------------------------------- III - obrigações
  const cObrig = clausula('obrigacoes', 'DAS OBRIGAÇÕES DAS PARTES');
  cObrig.itens.push(`${C.O} ${C.v('deverão', 'deverá')} comparecer com antecedência razoável ao início da cobertura, executar o serviço com diligência e postura profissional, respeitar as normas do local, preservar o sigilo das credenciais recebidas e entregar os conteúdos na forma contratada.`);
  cObrig.itens.push(`${A.O} ${A.v('deverão', 'deverá')} fornecer informações exatas sobre cronograma e endereços, indicar previamente momentos ou pessoas indispensáveis, garantir o livre acesso e credenciamento ${C.de} nos locais do evento, informar restrições impostas pelo espaço ou celebrante e manter os pagamentos em dia.`);
  cObrig.itens.push(`${A.O} ${A.v('deverão', 'deverá')} cientificar o cerimonial, assessoria ou organização do evento, bem como as equipes de fotografia e filmagem, sobre a atuação ${C.de}. ${C.O} ${C.v('manterão', 'manterá')} postura colaborativa e discreta, não respondendo por impedimentos causados exclusivamente por terceiros.`);
  if (d.fornecerAlimentacao) {
    cObrig.itens.push(`${A.O} ${A.v('providenciarão', 'providenciará')} alimentação e água ${C.a} durante a cobertura, conforme praxe do setor de eventos.`);
  }

  // ------------------------------------------------------------ IV - acessos
  if (d.exigeCredenciais) {
    const cCred = clausula('credenciais', 'DO INSTAGRAM, DAS CREDENCIAIS E DOS DADOS');
    cCred.itens.push(`A senha e as demais credenciais do Instagram serão fornecidas até ${b(dataPorExtenso(d.dataCredenciais || d.dataSaldo))} e utilizadas exclusivamente para a publicação dos conteúdos contratados.`);
    cCred.itens.push(`${C.O} não ${C.v('poderão', 'poderá')} alterar senha, e-mail, telefone, autenticação em duas etapas ou outros dados permanentes da conta sem autorização expressa. Encerrado o serviço, ${A.o} ${A.v('deverão', 'deverá')} alterar a senha e revogar os acessos concedidos.`);
    cCred.itens.push(`${C.O} ${C.v('adotarão', 'adotará')} medidas razoáveis de segurança e sigilo. Caso ${C.v('identifiquem', 'identifique')} incidente relevante envolvendo a conta ou os dados ${A.de}, ${C.v('deverão', 'deverá')} ${A.plural ? 'comunicá-los' : (A.fem ? 'comunicá-la' : 'comunicá-lo')} imediatamente e adotar medidas razoáveis para reduzir seus efeitos.`);
    cCred.itens.push(`Oscilações de sinal de internet/dados móveis no local do evento, falta de energia, exigência inesperada de códigos de verificação ou instabilidades da própria plataforma Instagram poderão atrasar publicações em tempo real. Nessa hipótese, desde que não tenham sido causadas ${C.por}, os conteúdos serão preservados para publicação ou envio posterior assim que a conexão for restabelecida.`);
  }

  // ---------------------------------------------------- V - atrasos e despesas
  const cAtrasos = clausula('atrasos', 'DOS ATRASOS, HORAS EXTRAS E DESPESAS');
  cAtrasos.itens.push('Atrasos no cronograma do evento não prorrogam automaticamente o horário contratado.');
  if (d.permiteHoraExtra) {
    cAtrasos.itens.push(`A permanência após ${d.horaFim ? 'as ' + formatarHora(d.horaFim) : 'o horário contratado'} dependerá da disponibilidade ${C.de} e da autorização expressa ${A.de}, sendo cobrado o valor de ${b(moedaComExtenso(d.valorHoraExtra))} por hora adicional iniciada, pago em até ${numComExtenso(d.prazoHoraExtra || 7, 'dia', 'dias')} após o evento.`);
  } else {
    cAtrasos.itens.push(`Não estão previstas horas adicionais. Qualquer permanência além do horário contratado dependerá de novo acordo escrito entre as partes.`);
  }
  if (d.despesasPorContaContratante) {
    cAtrasos.itens.push('Não estão incluídos no valor do contrato: pedágios, passagens, hospedagem, estacionamento pago, taxas cobradas pelo espaço do evento e ingressos ou credenciais especiais.');
    cAtrasos.itens.push(`As despesas previstas no item anterior serão reembolsadas ${A.por} em até ${numComExtenso(d.prazoReembolso || 7, 'dia', 'dias')} após a apresentação dos respectivos comprovantes.`);
  } else {
    cAtrasos.itens.push(`As despesas de deslocamento, alimentação e hospedagem ${C.de} já estão incluídas no valor total deste contrato.`);
  }

  // ------------------------------------------------------------ VI - remarcação
  if (d.permiteRemarcacao) {
    const cRem = clausula('remarcacao', 'DA REMARCAÇÃO');
    cRem.itens.push(`Será permitida uma remarcação sem cobrança de taxa adicional, desde que solicitada por escrito com antecedência mínima de ${numComExtenso(d.antecedenciaRemarcacao || 30, 'dia', 'dias')} do evento, o valor de entrada esteja pago e haja disponibilidade na agenda ${C.de} para a nova data.`);
    cRem.itens.push('Os valores já pagos serão transferidos para a nova data. Poderá haver reajuste tarifário caso haja mudança de ano civil, cidade/local, duração, escopo ou custos de deslocamento.');
    const pct = num(d.percentualRemarcacao) || 30;
    cRem.itens.push(`A segunda remarcação ficará sujeita à taxa adicional de ${pct}% (${numeroPorExtenso(pct)} por cento) do valor total do contrato.`);
  }

  // ---------------------------------------------------------- VII - cancelamento
  if (d.incluiCancelamento) {
    const cCanc = clausula('cancelamento', 'DO CANCELAMENTO');
    const ret = num(d.percentualRetencao);
    const baseRet = S.entradaAlta ? 'o sinal pago' : `${ret}% (${numeroPorExtenso(ret)} por cento) do valor total`;
    cCanc.itens.push(`O cancelamento por qualquer das partes deverá ser comunicado por escrito, pelos canais oficiais indicados neste contrato.`);
    cCanc.itens.push(`Em caso de cancelamento solicitado ${A.por}, ${C.o} ${C.v('reterão', 'reterá')} ${baseRet}, a título de compensação pela reserva da agenda e recusa de outros eventos na mesma data, devolvendo eventual saldo excedente já pago em até ${numComExtenso(d.prazoDevolucao || 30, 'dia', 'dias')}.`);
    cCanc.itens.push(`Em caso de cancelamento ${C.por} sem motivo de força maior e sem substituição aceita, os valores recebidos serão devolvidos integralmente em até ${numComExtenso(d.prazoDevolucao || 30, 'dia', 'dias')}, sem prejuízo das disposições legais aplicáveis.`);
    cCanc.itens.push(`A retenção prevista nesta cláusula não se aplica quando o cancelamento decorrer de caso fortuito, força maior comprovada ou descumprimento contratual ${C.de}.`);
  }

  // ----------------------------------------------------- VIII - arrependimento
  if (d.contratoADistancia) {
    const cArr = clausula('arrependimento', 'DO DIREITO DE ARREPENDIMENTO');
    cArr.itens.push(`Por ter sido este contrato celebrado fora do estabelecimento comercial (por meio eletrônico ou aplicativo de mensagens), ${A.o} ${A.v('poderão', 'poderá')} desistir da contratação no prazo de 7 (sete) dias corridos, contados da assinatura, nos termos do art. 49 do Código de Defesa do Consumidor.`);
    cArr.itens.push(`Exercido o arrependimento dentro desse prazo e por escrito, todos os valores pagos serão devolvidos de forma integral e imediata, sem qualquer retenção.`);
  }

  // ------------------------------------------------- IX - impedimento / força maior
  const cImped = clausula('impedimento', 'DO IMPEDIMENTO, SUBSTITUIÇÃO E FORÇA MAIOR');
  if (d.permiteSubstituicao) {
    cImped.itens.push(`Em caso de doença, acidente, emergência médica ou outro impedimento relevante, ${C.o} ${C.v('comunicarão', 'comunicará')} ${A.o} assim que possível e ${C.v('poderão', 'poderá')} indicar profissional substituto de padrão técnico compatível, sem custo adicional e sujeito à aprovação ${A.de}.`);
  } else {
    cImped.itens.push(`Em caso de doença, acidente, emergência ou outro impedimento relevante, ${C.o} ${C.v('comunicarão', 'comunicará')} ${A.o} assim que possível. As partes não admitem substituição por outro profissional, salvo acordo escrito posterior.`);
  }
  cImped.itens.push(`Se a execução do serviço for inviabilizada ${C.por} sem motivo de força maior e não houver substituição aceita, os valores recebidos serão integralmente restituídos.`);
  cImped.itens.push('Em situação de força maior ou caso fortuito cujos efeitos não possam ser evitados, as partes priorizarão a remarcação sem multa. Se a remarcação for impossível, serão devolvidos os valores relativos às etapas não executadas, descontadas apenas despesas comprovadas e não recuperáveis.');

  // --------------------------------------------------------------- X - entrega
  if (d.incluiDrive || d.incluiStories) {
    const cEnt = clausula('entrega', 'DA ENTREGA E DO ARMAZENAMENTO');
    if (d.incluiStories) {
      cEnt.itens.push(`Os conteúdos de stories serão publicados no Instagram durante a cobertura${d.incluiDestaque ? `, e o Destaque exclusivo do evento será organizado no perfil ${A.de}` : ''}.`);
    }
    if (d.incluiDrive) {
      cEnt.itens.push(`Todo o material gravado será disponibilizado por link do Google Drive em até ${numComExtenso(d.prazoEntrega || 7, 'dia corrido', 'dias corridos')} após a realização do evento.`);
      cEnt.itens.push(`O link e os arquivos permanecerão disponíveis para download por ${numComExtenso(d.prazoArmazenamento || 3, 'mês', 'meses')} contados do envio do acesso. Após esse prazo, ${C.o} não ${C.v('garantem', 'garante')} sua guarda permanente e ${C.v('poderão', 'poderá')} excluí-los da nuvem para liberação de espaço, mediante aviso prévio pelos canais oficiais.`);
      cEnt.itens.push(`${A.O} ${A.v('deverão', 'deverá')} realizar o download completo dos arquivos e manter cópia de segurança própria dentro do prazo de ${numComExtenso(d.prazoArmazenamento || 3, 'mês', 'meses')}.`);
    }
  }

  // ------------------------------------------------------ XI - responsabilidade
  const cResp = clausula('responsabilidade', 'DAS LIMITAÇÕES TÉCNICAS E DA RESPONSABILIDADE');
  cResp.itens.push(`${C.O} ${C.v('adotarão', 'adotará')} todos os cuidados técnicos com dispositivos, baterias e armazenamento, mas não ${C.v('garantem', 'garante')} a captação de todos os convidados simultaneamente ou de momentos ocorridos fora do espaço físico e do horário contratado.`);
  cResp.itens.push(`${C.O} não ${C.v('responderão', 'responderá')} por limitações decorrentes de regras do local, interferência de terceiros ou convidados, falta de energia ou sinal de dados móveis, bloqueios de plataforma ou informações incorretas fornecidas ${A.por}.`);
  cResp.itens.push(`As limitações acima não eximem ${C.o} quando o dano decorrer de culpa comprovada ou descumprimento contratual direto, respondendo nos limites do Código Civil e do Código de Defesa do Consumidor.`);

  // ------------------------------------------------------------ XII - portfólio
  const cPort = clausula('portfolio', 'DO USO DOS CONTEÚDOS E DO PORTFÓLIO');
  cPort.itens.push(`Após a quitação integral, ${A.o} ${A.v('poderão', 'poderá')} utilizar livremente os conteúdos entregues em suas redes sociais${tipo === 'corporativo' ? ', canais institucionais e campanhas da marca' : ' e acervo pessoal'}, vedada a revenda avulsa a terceiros ou atribuição falsa de autoria.`);
  if (d.autorizaPortfolio) {
    cPort.itens.push(`${A.O} ${A.v('autorizam', 'autoriza')} expressamente ${C.o} a utilizar trechos de vídeos e imagens captados no evento em seu portfólio profissional, redes sociais, site e materiais de divulgação próprios, nos termos do art. 20 do Código Civil.`);
    cPort.itens.push('A autorização respeitará a dignidade e a boa imagem das partes e dos presentes, não permitindo uso ofensivo, descontextualizado ou comercialização das imagens a terceiros.');
    cPort.itens.push(`A autorização poderá ser revogada por escrito quanto a conteúdos específicos, hipótese em que ${C.o} ${C.v('deverão', 'deverá')} removê-los de seus canais em até ${numComExtenso(d.prazoRetirada || 15, 'dia', 'dias')}, preservados os usos já realizados de boa-fé.`);
  } else {
    cPort.itens.push(`${A.O} não ${A.v('autorizam', 'autoriza')} o uso das imagens e vídeos do evento em portfólio, redes sociais, site ou qualquer material de divulgação ${C.de}. Todo o material captado será de uso exclusivo ${A.de}.`);
  }

  // ----------------------------------------------------------------- XIII - LGPD
  if (d.incluiLgpd) {
    const cLgpd = clausula('lgpd', 'DA PROTEÇÃO DE DADOS PESSOAIS');
    cLgpd.itens.push(`As partes tratarão os dados pessoais obtidos em razão deste contrato exclusivamente para as finalidades aqui previstas, observada a Lei nº 13.709/2018 (LGPD).`);
    cLgpd.itens.push(`${C.O} ${C.v('adotarão', 'adotará')} medidas técnicas e administrativas razoáveis para proteger os dados e credenciais recebidos, não os ${C.v('compartilharão', 'compartilhará')} com terceiros sem necessidade para a execução do serviço e ${C.v('eliminarão', 'eliminará')} as credenciais de acesso ao término da cobertura.`);
    cLgpd.itens.push(`${A.O} ${A.v('poderão', 'poderá')} solicitar, a qualquer tempo, informação, correção ou eliminação de seus dados pessoais, ressalvada a guarda de registros exigida por lei ou necessária ao exercício regular de direitos.`);
    cLgpd.itens.push(`Havendo incidente de segurança com risco relevante, a parte que o identificar comunicará a outra em até 2 (dois) dias úteis, com as informações disponíveis e as medidas adotadas.`);
  }

  // ------------------------------------------------- XIV - menor de idade
  if (S.temMenor) {
    const cMenor = clausula('menor', 'DA ASSISTÊNCIA AO MENOR DE IDADE');
    const nomes = S.menores.map((p) => p.nome.toUpperCase());
    cMenor.itens.push(`${listaTextual(nomes.map((n) => b(n)))} ${nomes.length > 1 ? 'são menores' : 'é menor'} de 18 anos na data da assinatura e ${nomes.length > 1 ? 'celebram' : 'celebra'} este contrato devidamente ${nomes.length > 1 ? 'assistidos' : 'assistido'} por seu representante legal, nos termos do art. 4º, I, do Código Civil.`);
    cMenor.itens.push(`O representante legal assina o presente instrumento em conjunto, responsabilizando-se pelas obrigações assumidas e declarando ciência integral de seus termos.`);
  }

  // ------------------------------------------------------------- XV - finais
  const cFinais = clausula('finais', 'DAS COMUNICAÇÕES E DISPOSIÇÕES FINAIS');
  const canais = [];
  contratantes.forEach((p) => {
    const quem = A.plural ? `de ${p.nome.split(' ')[0]}` : A.de;
    if (p.telefone) canais.push(`WhatsApp ${quem}, ${p.telefone}`);
    if (p.email) canais.push(`e-mail ${quem}, ${p.email}`);
  });
  if (telsCdo.length) canais.push(`WhatsApp ${C.de}, ${listaTextual(telsCdo)}`);
  if (emailCdo) canais.push(`e-mail ${C.de}, ${emailCdo}`);
  if (canais.length) cFinais.itens.push(`Serão considerados canais oficiais: ${canais.join('; ')}.`);
  cFinais.itens.push('Alterações de data, local, horário, valor ou escopo somente terão validade quando confirmadas por escrito pelos canais oficiais, admitida a troca de mensagens eletrônicas como forma escrita.');
  cFinais.itens.push('Este contrato substitui entendimentos verbais anteriores sobre o mesmo serviço. A eventual tolerância de uma parte não implica renúncia de direito, e a invalidade de uma disposição não prejudica as demais.');
  cFinais.itens.push('Para eventuais controvérsias, será observado o foro legalmente competente, respeitadas as normas de proteção ao consumidor, especialmente o direito de a parte consumidora demandar no foro de seu domicílio.');

  // Observações digitadas pelo usuário, uma por linha, ao final de cada cláusula.
  const obs = d.obs || {};
  clausulas.forEach((c) => {
    const texto = (obs[c.slug] || '').trim();
    if (!texto) return;
    texto.split(/\n+/).forEach((linha) => {
      if (linha.trim()) c.itens.push(linha.trim());
    });
  });

  return { clausulas, contratantes, contratados, A, C, S, telsCdo, emailCdo, mod };
}

// Lista usada pela interface para oferecer um campo de observação por cláusula.
export function listaClausulas(d) {
  return estruturaContrato(d).clausulas.map((c, i) => ({
    slug: c.slug,
    nome: c.nome,
    romano: ROMANOS[i] || String(i + 1),
  }));
}

export function montarContrato(d) {
  const B = [];
  const push = (t, x, extra) => B.push(Object.assign({ t, x }, extra || {}));
  const { clausulas, contratantes, contratados, A, C, S, telsCdo, emailCdo, mod } = estruturaContrato(d);

  const tituloFinal = (d.titulo || mod.titulo || 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS').toUpperCase();
  push('titulo', tituloFinal);
  push('espaco');

  push('secao', 'QUALIFICAÇÃO DAS PARTES');
  push('rotulo', A.W);
  if (contratantes.length) {
    contratantes.forEach((p) => push('p', qualificacaoPessoa(p, true), { compacto: true }));
  } else {
    push('p', '**[NOME DO CONTRATANTE A PREENCHER]**;', { compacto: true });
  }

  push('rotulo', C.W);
  contratados.forEach((p) => push('p', qualificacaoPessoa(p, false), { compacto: true }));
  if (telsCdo.length) {
    push('p', `${telsCdo.length > 1 ? 'Telefones' : 'Telefone'}/WhatsApp: ${listaTextual(telsCdo)};`, { compacto: true });
  }
  if (emailCdo) push('p', `E-mail principal: ${emailCdo}.`, { compacto: true });

  push('espaco');
  push('p', 'As partes acima identificadas celebram o presente contrato de prestação de serviços, conforme as cláusulas e condições abaixo.');

  clausulas.forEach((c, i) => {
    push('secao', `CLÁUSULA ${ROMANOS[i] || i + 1} - ${c.nome}`);
    c.itens.forEach((item, j) => push('p', `${i + 1}.${j + 1}. ${item}`));
  });

  push('secao', 'ASSINATURAS');
  let fecho = 'E, por estarem de acordo, as partes assinam o presente instrumento.';
  if (d.localAssinatura || d.dataAssinatura) {
    fecho += ` ${[d.localAssinatura, dataPorExtenso(d.dataAssinatura)].filter(Boolean).join(', ')}.`;
  }
  push('p', fecho);
  push('espaco');

  if (contratantes.length) {
    contratantes.forEach((p) => push('assinatura', p.nome.toUpperCase(), { sub: 'CONTRATANTE' }));
  } else {
    push('assinatura', 'CONTRATANTE', { sub: 'CONTRATANTE' });
  }
  contratados.forEach((p) => push('assinatura', p.nome.toUpperCase(), {
    sub: generoPessoa(p) === 'f' ? 'CONTRATADA' : 'CONTRATADO',
  }));
  S.menores.forEach((p) => push('assinatura', 'REPRESENTANTE LEGAL', {
    sub: `RESPONSÁVEL POR ${p.nome.toUpperCase()}`,
  }));

  return B;
}

export function cabecalhoPdf(d) {
  const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;
  return (d.titulo || mod.titulo || 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS').toUpperCase();
}

export function nomeArquivo(d) {
  const tipo = d.tipoContrato || 'casamento';
  const primeiro = ((d.contratantes || []).find((p) => p.nome) || {}).nome || 'cliente';
  const slug = primeiro
    .normalize('NFD')
    .replace(new RegExp('[\\u0300-\\u036f]', 'g'), '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  const data = d.dataEvento ? '-' + d.dataEvento : '';
  return `contrato-${tipo.replace('_', '-')}-${slug}${data}.pdf`;
}

export function resumoWhatsApp(d) {
  const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;
  const S = situacoes(d);
  const nomesCte = (d.contratantes || []).filter((p) => p.nome).map((p) => p.nome).join(' e ') || 'A definir';
  const locais = locaisModalidade(d).join(' | ') || 'A definir';
  const linhas = [
    `*RESUMO DO CONTRATO — STORY MAKER*`,
    `• *Modalidade:* ${mod.nome}`,
    `• *Contratante(s):* ${nomesCte}`,
    `• *Data do evento:* ${d.dataEvento ? dataCurta(d.dataEvento) : 'A definir'}`,
    `• *Horário:* ${d.horaInicio ? formatarHora(d.horaInicio) : '--'} às ${d.horaFim ? formatarHora(d.horaFim) : '--'} (${d.horasTotais || 0}h de cobertura)`,
    `• *Local:* ${locais}`,
    `• *Valor Total:* ${formatarMoeda(S.total)}`,
  ];
  if (S.pagamentoIntegral) {
    linhas.push(`• *Pagamento:* Quitado integralmente (${d.formaEntrada || 'PIX'})`);
  } else if (!S.semEntrada) {
    linhas.push(`• *Entrada/Sinal:* ${formatarMoeda(S.entrada)} (${d.entradaPaga ? 'já paga' : 'venc. ' + (d.dataEntrada ? dataCurta(d.dataEntrada) : 'a definir')})`);
    linhas.push(`• *Saldo Restante:* ${formatarMoeda(S.saldo)} (venc. ${d.dataSaldo ? dataCurta(d.dataSaldo) : 'a definir'})`);
  }
  if (d.incluiDrive) {
    linhas.push(`• *Entrega do Drive:* até ${d.prazoEntrega || 7} dias corridos após o evento`);
  }
  return linhas.join('\n');
}

export function montarMensagemWhatsAppLink(d, linkAssinatura, nomeCliente) {
  const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;
  const primeiroNome = String(nomeCliente || ((d.contratantes || []).find((p) => p.nome) || {}).nome || '')
    .trim()
    .split(/\s+/)[0];
  const saudacao = primeiroNome ? `Oi, ${primeiroNome}! Tudo bem?` : 'Oi! Tudo bem?';
  const dataTxt = d.dataEvento ? dataCurta(d.dataEvento) : 'a definir';
  const linhas = [
    saudacao,
    '',
    `Segue o link para assinar o seu contrato da *Essencel* (${mod.nome} — ${dataTxt}):`,
    linkAssinatura || '',
    '',
    'É rapidinho e pode assinar direto pelo celular. Qualquer dúvida, é só chamar por aqui!',
  ];
  return linhas.join('\n');
}

export { formatarMoeda };
