// Monta o texto do contrato a partir dos dados do formulário.
// O resultado é uma lista de blocos consumida tanto pela pré-visualização
// (HTML) quanto pelo gerador de PDF.
//
// Tipos de bloco:
//   { t: 'titulo',   x }  -> título principal (centralizado)
//   { t: 'secao',    x }  -> "QUALIFICAÇÃO DAS PARTES" / "CLÁUSULA I - ..."
//   { t: 'rotulo',   x }  -> "CONTRATANTE" / "CONTRATADOS"
//   { t: 'p',        x }  -> parágrafo justificado
//   { t: 'espaco'      }  -> espaçamento vertical
//   { t: 'assinatura', x, sub } -> linha de assinatura

import { numeroPorExtenso, moedaComExtenso, formatarMoeda, dataPorExtenso, dataCurta, numComExtenso, formatarHora } from './extenso.js';

const b = (s) => `**${s}**`;
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function listaTextual(itens) {
  const arr = itens.filter(Boolean);
  if (arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  return arr.slice(0, -1).join(', ') + ' e ' + arr[arr.length - 1];
}

// A nacionalidade informada ("brasileira"/"brasileiro") define a concordância.
function generoPessoa(p) {
  if (p.nacionalidade) return /a\s*$/i.test(p.nacionalidade) ? 'f' : 'm';
  return p.genero === 'f' ? 'f' : 'm';
}

// Concordância de um grupo de partes: artigos, plural e verbos.
function concordancia(pessoas, base) {
  const n = pessoas.length;
  const plural = n > 1;
  const fem = n > 0 && pessoas.every((p) => generoPessoa(p) === 'f');

  let palavra;
  if (base === 'CONTRATANTE') {
    palavra = 'CONTRATANTE' + (plural ? 'S' : '');
  } else {
    palavra = fem ? (plural ? 'CONTRATADAS' : 'CONTRATADA') : (plural ? 'CONTRATADOS' : 'CONTRATADO');
  }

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
  const f = generoPessoa(p) === 'f';
  const partes = [];
  let cab = b(p.nome.toUpperCase());
  if (p.nacionalidade) cab += `, ${p.nacionalidade}`;
  if (p.nascimento) cab += `, ${f ? 'nascida' : 'nascido'} em ${dataCurta(p.nascimento)}`;
  if (p.cpf) cab += `, ${f ? 'inscrita' : 'inscrito'} no CPF sob o n° ${p.cpf}`;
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

export function montarContrato(d) {
  const B = [];
  const push = (t, x, extra) => B.push(Object.assign({ t, x }, extra || {}));

  const contratantes = (d.contratantes || []).filter((p) => p.nome);
  const contratados = (d.contratados || []).filter((p) => p.nome);

  const A = concordancia(contratantes, 'CONTRATANTE'); // parte contratante
  const C = concordancia(contratados, 'CONTRATADO');   // parte contratada

  const titulo = d.titulo || 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS';
  push('titulo', titulo.toUpperCase());
  push('espaco');

  // ---------------------------------------------------------------- partes
  push('secao', 'QUALIFICAÇÃO DAS PARTES');
  push('rotulo', A.W);
  contratantes.forEach((p) => push('p', qualificacaoPessoa(p, true), { compacto: true }));

  push('rotulo', C.W);
  contratados.forEach((p) => push('p', qualificacaoPessoa(p, false), { compacto: true }));
  const telsCdo = contratados.map((p) => p.telefone).filter(Boolean);
  if (telsCdo.length) {
    push('p', `${telsCdo.length > 1 ? 'Telefones' : 'Telefone'}/WhatsApp: ${listaTextual(telsCdo)};`, { compacto: true });
  }
  const emailCdo = d.emailPrincipalContratados || (contratados.find((p) => p.email) || {}).email;
  if (emailCdo) push('p', `E-mail principal: ${emailCdo}.`, { compacto: true });

  push('espaco');
  push('p', 'As partes acima identificadas celebram o presente contrato de prestação de serviços, conforme as condições abaixo.');

  // ------------------------------------------------------------- cláusula I
  push('secao', 'CLÁUSULA I - DO OBJETO, EVENTO E ESCOPO');
  push('p', `1.1. ${C.O} ${C.v('prestarão', 'prestará')} serviços de ${d.servico || 'Story Maker'} ${d.eventoDescricao || 'no evento'} ${A.de}, com captação, seleção, edição e publicação de conteúdos audiovisuais em formato vertical.`);

  const locais = [];
  if (d.localCerimonia) locais.push(`cerimônia ${d.localCerimonia}`);
  if (d.localFesta) locais.push(`festa ${d.localFesta}`);
  let p12 = `1.2. O evento ocorrerá em ${b(dataPorExtenso(d.dataEvento))}`;
  if (locais.length) p12 += `, com ${listaTextual(locais)}`;
  p12 += '.';
  if (d.horaInicio && d.horaFim) {
    p12 += ` A cobertura terá início às ${formatarHora(d.horaInicio)} e encerramento às ${formatarHora(d.horaFim)}`;
    if (d.horasTotais) p12 += `, totalizando ${numComExtenso(d.horasTotais, 'hora', 'horas')}`;
    p12 += '.';
  }
  push('p', p12);

  push('p', `1.3. Estão incluídos: ${d.inclusos || `stories em tempo real no Instagram ${A.de}; criação de um Destaque exclusivo do evento; e disponibilização, por Google Drive, de todo o conteúdo gravado durante a cobertura`}.`);
  push('p', '1.4. Não há quantidade mínima garantida de stories. A quantidade e a seleção dos conteúdos dependerão da dinâmica do evento, dos momentos disponíveis e das condições de captação.');
  push('p', `1.5. Referências fornecidas ${A.por} serão orientativas. As decisões técnicas e estéticas caberão ${C.a}, respeitados os alinhamentos feitos previamente.`);
  push('p', `1.6. O serviço não inclui ${d.naoInclusos || 'fotografia profissional, filmagem cinematográfica, transmissão ao vivo, drone, fornecimento de internet ou gerenciamento permanente de redes sociais'}.`);

  // ------------------------------------------------------------ cláusula II
  push('secao', 'CLÁUSULA II - DO VALOR E DO PAGAMENTO');
  let p21 = `2.1. O valor total do contrato é de ${b(moedaComExtenso(d.valorTotal))}`;
  if (d.composicaoValor) p21 += `, composto por ${d.composicaoValor}`;
  push('p', p21 + '.');

  const temEntrada = Number(d.entrada) > 0;
  if (temEntrada) {
    push('p', `2.2. ${A.O} ${A.v('já pagaram', 'já pagou')} ${b(moedaComExtenso(d.entrada))} por ${d.formaEntrada || 'PIX'}, valor que confirma a reserva da data e será abatido do preço total.`);
    push('p', `2.3. O saldo de ${b(moedaComExtenso(Number(d.valorTotal || 0) - Number(d.entrada || 0)))} deverá ser pago até ${b(dataPorExtenso(d.dataSaldo))}${d.condicaoSaldo ? ', ' + d.condicaoSaldo : ''}.`);
  } else {
    push('p', `2.2. O valor deverá ser pago até ${b(dataPorExtenso(d.dataSaldo))}${d.condicaoSaldo ? ', ' + d.condicaoSaldo : ''}, por ${d.formaEntrada || 'PIX'}.`);
  }
  push('p', `${temEntrada ? '2.4.' : '2.3.'} Enquanto o valor não estiver integralmente quitado, ${C.o} ${C.v('poderão', 'poderá')} suspender a preparação e a execução do serviço.`);

  // ----------------------------------------------------------- cláusula III
  push('secao', 'CLÁUSULA III - DAS OBRIGAÇÕES DAS PARTES');
  push('p', `3.1. ${C.O} ${C.v('deverão', 'deverá')} comparecer pontualmente, executar o serviço com diligência e profissionalismo, respeitar as restrições informadas, preservar o sigilo das credenciais recebidas e entregar os conteúdos na forma contratada.`);
  push('p', `3.2. ${A.O} ${A.v('deverão', 'deverá')} fornecer informações corretas sobre o evento, indicar previamente os momentos indispensáveis, garantir o acesso ${C.de} aos locais, informar regras ou restrições impostas pelo espaço, celebrante ou demais fornecedores e manter os pagamentos em dia.`);
  push('p', `3.3. ${A.O} ${A.v('deverão', 'deverá')} informar ao cerimonial e aos demais fornecedores sobre a atuação ${C.de}. ${C.O} ${C.v('manterão', 'manterá')} postura colaborativa, mas não ${C.v('responderão', 'responderá')} por impedimentos causados exclusivamente por terceiros.`);

  // ------------------------------------------------------------ cláusula IV
  push('secao', 'CLÁUSULA IV - DO INSTAGRAM, DAS CREDENCIAIS E DOS DADOS');
  push('p', `4.1. A senha e as demais credenciais do Instagram serão fornecidas até ${b(dataPorExtenso(d.dataCredenciais || d.dataSaldo))} e utilizadas exclusivamente para a execução do serviço.`);
  push('p', `4.2. ${C.O} não ${C.v('poderão', 'poderá')} alterar senha, e-mail, telefone, autenticação em duas etapas ou outros dados permanentes da conta sem autorização expressa. Encerrado o serviço, ${A.o} ${A.v('deverão', 'deverá')} alterar a senha e revogar os acessos concedidos.`);
  push('p', `4.3. ${C.O} ${C.v('adotarão', 'adotará')} medidas razoáveis de segurança e sigilo. Caso ${C.v('identifiquem', 'identifique')} incidente relevante envolvendo a conta ou os dados ${A.de}, ${C.v('deverão', 'deverá')} ${A.plural ? 'comunicá-los' : (A.fem ? 'comunicá-la' : 'comunicá-lo')} e adotar medidas razoáveis para reduzir seus efeitos.`);
  push('p', `4.4. Falhas de internet, energia, autenticação ou da própria plataforma poderão impedir ou atrasar publicações em tempo real. Nessa hipótese, desde que não tenham sido causadas ${C.por}, os conteúdos serão preservados para posterior disponibilização no Drive, quando tecnicamente possível.`);

  // ------------------------------------------------------------- cláusula V
  push('secao', 'CLÁUSULA V - DOS ATRASOS, HORAS EXTRAS E DESPESAS');
  push('p', '5.1. Atrasos no cronograma do evento não prorrogam automaticamente o horário contratado.');
  push('p', `5.2. A permanência após ${d.horaFim ? 'as ' + formatarHora(d.horaFim) : 'o horário contratado'} dependerá da disponibilidade ${C.de} e da autorização ${A.de}, sendo cobrado o valor de ${b(moedaComExtenso(d.valorHoraExtra))} por hora adicional iniciada.`);
  push('p', '5.3. Não estão incluídos no valor do contrato: pedágios, passagens, hospedagem, taxas cobradas pelo espaço do evento e ingressos ou autorizações especiais.');
  push('p', `5.4. As despesas previstas no item anterior serão reembolsadas ${A.por} em até ${numComExtenso(d.prazoReembolso || 7, 'dia', 'dias')} após a apresentação dos respectivos comprovantes.`);

  // ------------------------------------------------------------ cláusula VI
  push('secao', 'CLÁUSULA VI - DA REMARCAÇÃO');
  push('p', `6.1. Será permitida uma remarcação sem cobrança adicional, desde que solicitada por escrito, o valor de entrada esteja pago e haja disponibilidade ${C.de} para a nova data.`);
  push('p', '6.2. Os valores já pagos serão transferidos para a nova data. Poderá haver ajuste de preço se houver mudança de ano, local, duração, pacote ou despesas de deslocamento e hospedagem.');
  const pct = Number(d.percentualRemarcacao || 30);
  push('p', `6.3. A segunda remarcação ficará sujeita ao pagamento de ${pct}% (${numeroPorExtenso(pct)} por cento) do valor total do contrato.`);

  // ----------------------------------------------------------- cláusula VII
  push('secao', 'CLÁUSULA VII - DO IMPEDIMENTO, SUBSTITUIÇÃO E FORÇA MAIOR');
  push('p', `7.1. Em caso de doença, acidente, emergência ou outro impedimento relevante, ${C.o} ${C.v('comunicarão', 'comunicará')} ${A.o} assim que possível e ${C.v('poderão', 'poderá')} indicar profissional substituto com experiência compatível, sem custo adicional e sujeito à aprovação ${A.de}.`);
  push('p', `7.2. Se a execução do serviço for cancelada ${C.por} sem motivo de força maior e não houver substituição aceita, os valores recebidos serão integralmente restituídos.`);
  push('p', '7.3. Em situação inevitável ou cujos efeitos não possam ser razoavelmente impedidos, as partes priorizarão a remarcação. Se ela não for possível, serão devolvidos os valores relativos às etapas não executadas, descontadas apenas despesas comprovadas, já assumidas e não recuperáveis.');

  // ---------------------------------------------------------- cláusula VIII
  push('secao', 'CLÁUSULA VIII - DA ENTREGA E DO ARMAZENAMENTO');
  push('p', `8.1. Os conteúdos serão publicados no Instagram durante a cobertura. O Destaque exclusivo do evento será criado no perfil ${A.de}.`);
  push('p', `8.2. Todo o conteúdo gravado será disponibilizado por link do Google Drive em até ${numComExtenso(d.prazoEntrega || 7, 'dia corrido', 'dias corridos')} após o evento.`);
  push('p', `8.3. O link e as mídias permanecerão disponíveis por ${numComExtenso(d.prazoArmazenamento || 3, 'mês', 'meses')} contados do envio do acesso. Após esse prazo, ${C.o} não ${C.v('garantem', 'garante')} sua permanência ou integridade e ${C.v('poderão', 'poderá')} apagá-los para liberação de espaço, sem nova comunicação.`);
  push('p', `8.4. ${A.O} ${A.v('deverão', 'deverá')} baixar os arquivos e manter sua própria cópia de segurança dentro do prazo de ${numComExtenso(d.prazoArmazenamento || 3, 'mês', 'meses')}.`);

  // ------------------------------------------------------------ cláusula IX
  push('secao', 'CLÁUSULA IX - DAS LIMITAÇÕES TÉCNICAS E DA RESPONSABILIDADE');
  push('p', `9.1. ${C.O} ${C.v('adotarão', 'adotará')} cuidados razoáveis com equipamentos e arquivos, mas não ${C.v('garantem', 'garante')} a captação de todos os convidados, de acontecimentos simultâneos ou de momentos ocorridos fora do local e do horário da cobertura.`);
  push('p', `9.2. ${C.O} não ${C.v('responderão', 'responderá')} por falhas causadas exclusivamente por outros fornecedores, convidados, regras do espaço, ausência de autorização, falta de energia ou internet, bloqueios de plataforma ou informações incorretas fornecidas ${A.por}.`);
  push('p', `9.3. As limitações acima não se aplicam quando o dano decorrer de conduta, culpa comprovada ou descumprimento contratual ${C.de}.`);

  // ------------------------------------------------------------- cláusula X
  push('secao', 'CLÁUSULA X - DO USO DOS CONTEÚDOS E DO PORTFÓLIO');
  push('p', `10.1. Após a quitação integral, ${A.o} ${A.v('poderão', 'poderá')} utilizar os conteúdos entregues em suas redes sociais e arquivos pessoais, sem direito de vendê-los, sublicenciá-los ou atribuir falsamente sua autoria a terceiros.`);
  push('p', `10.2. ${A.O} ${A.v('autorizam', 'autoriza')} expressamente ${C.o} a utilizar imagens e vídeos do evento em portfólio, redes sociais, site e materiais institucionais próprios.`);
  push('p', '10.3. A autorização não permite venda das imagens a terceiros, uso ofensivo, íntimo ou descontextualizado, nem utilização de convidados identificáveis como foco principal de publicidade sem autorização adequada.');

  // ------------------------------------------------------------ cláusula XI
  push('secao', 'CLÁUSULA XI - DAS COMUNICAÇÕES E DISPOSIÇÕES FINAIS');
  const canais = [];
  contratantes.forEach((p) => {
    const quem = A.plural ? `de ${p.nome.split(' ')[0]}` : A.de;
    if (p.telefone) canais.push(`WhatsApp ${quem}, ${p.telefone}`);
    if (p.email) canais.push(`e-mail ${quem}, ${p.email}`);
  });
  if (telsCdo.length) canais.push(`WhatsApp ${C.de}, ${listaTextual(telsCdo)}`);
  if (emailCdo) canais.push(`e-mail ${C.de}, ${emailCdo}`);
  push('p', `11.1. Serão considerados canais oficiais: ${canais.join('; ')}.`);
  push('p', '11.2. Alterações de data, local, horário, valor ou escopo somente terão validade quando confirmadas por escrito.');
  push('p', '11.3. Este contrato substitui entendimentos anteriores sobre o mesmo serviço. A eventual tolerância de uma parte não implica renúncia de direito, e a invalidade de uma disposição não prejudica as demais.');
  push('p', '11.4. Para eventuais controvérsias, será observado o foro legalmente competente, respeitadas as normas de proteção ao consumidor.');

  if (d.observacoes && d.observacoes.trim()) {
    push('secao', 'CLÁUSULA XII - DAS DISPOSIÇÕES ESPECÍFICAS');
    d.observacoes.split(/\n+/).filter((l) => l.trim()).forEach((linha, i) => {
      push('p', `12.${i + 1}. ${linha.trim()}`);
    });
  }

  // ----------------------------------------------------------- assinaturas
  push('secao', 'ASSINATURAS');
  let fecho = 'E, por estarem de acordo, as partes assinam o presente instrumento.';
  if (d.localAssinatura || d.dataAssinatura) {
    const partes = [d.localAssinatura, dataPorExtenso(d.dataAssinatura)].filter(Boolean);
    fecho += ` ${partes.join(', ')}.`;
  }
  push('p', fecho);
  push('espaco');
  contratantes.forEach((p) => push('assinatura', p.nome.toUpperCase(), { sub: 'CONTRATANTE' }));
  contratados.forEach((p) => push('assinatura', p.nome.toUpperCase(), {
    sub: generoPessoa(p) === 'f' ? 'CONTRATADA' : 'CONTRATADO',
  }));

  return B;
}

export function cabecalhoPdf(d) {
  return (d.titulo || 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS').toUpperCase();
}

export function nomeArquivo(d) {
  const primeiro = ((d.contratantes || []).find((p) => p.nome) || {}).nome || 'contrato';
  const slug = primeiro
    .normalize('NFD')
    .replace(new RegExp('[\\u0300-\\u036f]', 'g'), '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  const data = d.dataEvento ? '-' + d.dataEvento : '';
  return `contrato-${slug}${data}.pdf`;
}

export { formatarMoeda };
