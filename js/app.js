// Contratos Essencel — Fluxo mobile-first em 4 passos com:
// - Cola rápida do WhatsApp + Busca automática ViaCEP
// - Atalhos de entrada (Sem entrada, 30%, 50%, 100%) e vencimento automático
// - Integração direta com Autentique API v2 + Planilha "Serviços - Essencel"
// - Link mágico de ativação (#conectar=...) para celular da Raiany

import { montarContrato, cabecalhoPdf, nomeArquivo, listaClausulas, resumoWhatsApp, montarMensagemWhatsAppLink } from './contrato.js?v=8';
import { gerarPdf, gerarPdfBase64, obterPosicoesAssinatura } from './pdf.js?v=8';
import { formatarMoeda, dataCurta, formatarHora } from './extenso.js?v=8';
import { analisar, situacoes, formatarPct, NIVEIS, MODALIDADES, calcularDuracaoHoras, documentoValido, tipoDocumento } from './regras.js?v=8';
import {
  carregarConfigPlanilha,
  salvarConfigPlanilha,
  urlPlanilhaValida,
  enviarParaPlanilha,
  enviarParaAutentiqueEPlanilha,
  testarConexaoPlanilha,
  carregarCodigoAppsScript,
  gerarLinkAtivacaoCelular,
  importarConfiguracaoDoHash,
} from './planilha.js?v=8';

const CHAVE = 'gerador-contratos:v3';
const CHAVE_LEGADA = 'gerador-contratos:v2';

const TITULOS_PASSO = {
  1: 'Tipo de evento',
  2: 'Dados do cliente',
  3: 'Evento e valores',
  4: 'Conferir e enviar',
};

const CONTRATADOS_PADRAO = [
  {
    nome: 'Luis Augusto Paiva',
    nacionalidade: 'brasileiro',
    nascimento: '2008-07-03',
    cpf: '',
    telefone: '(35) 99949-3408',
    email: 'luis035paiva@gmail.com',
    genero: 'm',
  },
  {
    nome: 'Raiany dos Reis Andrade',
    nacionalidade: 'brasileira',
    nascimento: '2006-06-22',
    cpf: '',
    telefone: '+55 (35) 9884-6563',
    email: '',
    genero: 'f',
  },
];

const PESSOA_VAZIA = {
  nome: '', nacionalidade: 'brasileira', nascimento: '', cpf: '', representante: '',
  telefone: '', email: '', cep: '', endereco: '', numero: '', bairro: '', cidade: '', genero: 'm',
};

const EXEMPLOS_POR_MODALIDADE = {
  casamento: {
    tipoContrato: 'casamento',
    titulo: MODALIDADES.casamento.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'no casamento',
    contratantes: [{
      nome: 'Mariana Costa Alencar',
      nacionalidade: 'brasileira',
      cpf: '529.982.247-25',
      cep: '37160-000',
      endereco: 'Rua das Acácias',
      numero: '240',
      bairro: 'Jardim Bela Vista',
      cidade: 'Campos Gerais/MG',
      telefone: '(35) 99812-3456',
      email: 'mariana.alencar@exemplo.com',
    }],
    dataEvento: '2027-02-20',
    localMakingOf: 'Studio Beleza Real',
    localCerimonia: 'Igreja Matriz Nossa Senhora do Carmo',
    localFesta: 'Espaço Villa Imperial',
    horaInicio: '14:00',
    horaFim: '20:00',
    horasTotais: 6,
    valorTotal: 660,
    temEntrada: true,
    entradaPaga: true,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2027-02-19',
    dataCredenciais: '2027-02-19',
    valorHoraExtra: 80,
    localAssinatura: 'Campos Gerais/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: '5 (cinco) horas de cobertura base por R$ 580,00 e 1 (uma) hora adicional por R$ 80,00',
  },
  making_of: {
    tipoContrato: 'making_of',
    titulo: MODALIDADES.making_of.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'no making of',
    contratantes: [{
      nome: 'Beatriz Oliveira Mendes',
      nacionalidade: 'brasileira',
      cpf: '529.982.247-25',
      endereco: 'Avenida Tiradentes',
      numero: '85',
      bairro: 'Centro',
      cidade: 'Campos Gerais/MG',
      telefone: '(35) 99744-1122',
      email: 'beatriz.mendes@exemplo.com',
    }],
    dataEvento: '2027-01-16',
    detalheMakingOf: 'da noiva',
    localMakingOf: 'Salão Maison Glamour',
    localCerimonia: '',
    localFesta: '',
    horaInicio: '11:00',
    horaFim: '14:00',
    horasTotais: 3,
    valorTotal: 380,
    temEntrada: true,
    entradaPaga: true,
    entrada: 120,
    formaEntrada: 'PIX',
    dataSaldo: '2027-01-15',
    dataCredenciais: '2027-01-15',
    valorHoraExtra: 80,
    localAssinatura: 'Campos Gerais/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
  },
  cerimonia: {
    tipoContrato: 'cerimonia',
    titulo: MODALIDADES.cerimonia.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'na cerimônia de casamento',
    contratantes: [{
      nome: 'Lucas Ferreira',
      nacionalidade: 'brasileiro',
      cpf: '529.982.247-25',
      endereco: 'Rua São José',
      numero: '412',
      bairro: 'Centro',
      cidade: 'Alfenas/MG',
      telefone: '(35) 99911-2233',
      email: 'lucas.ferreira@exemplo.com',
    }],
    dataEvento: '2027-01-23',
    localMakingOf: '',
    localCerimonia: 'Capela Santa Helena',
    localFesta: '',
    horaInicio: '16:00',
    horaFim: '19:00',
    horasTotais: 3,
    valorTotal: 400,
    temEntrada: true,
    entradaPaga: true,
    entrada: 150,
    formaEntrada: 'PIX',
    dataSaldo: '2027-01-22',
    dataCredenciais: '2027-01-22',
    valorHoraExtra: 80,
    localAssinatura: 'Alfenas/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
  },
  festa: {
    tipoContrato: 'festa',
    titulo: MODALIDADES.festa.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'na festa',
    contratantes: [{
      nome: 'Fernanda Ribeiro Souza',
      nacionalidade: 'brasileira',
      cpf: '529.982.247-25',
      endereco: 'Rua Sete de Setembro',
      numero: '310',
      bairro: 'Jardim América',
      cidade: 'Pouso Alegre/MG',
      telefone: '(35) 99877-5544',
      email: 'fernanda.souza@exemplo.com',
    }],
    dataEvento: '2027-02-13',
    detalheFesta: 'aniversário de 15 anos de Sofia',
    localFesta: 'Buffet Solar das Palmeiras',
    localCerimonia: '',
    localMakingOf: '',
    horaInicio: '20:00',
    horaFim: '01:00',
    horasTotais: 5,
    valorTotal: 580,
    temEntrada: true,
    entradaPaga: true,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2027-02-12',
    dataCredenciais: '2027-02-12',
    valorHoraExtra: 80,
    localAssinatura: 'Pouso Alegre/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
  },
  corporativo: {
    tipoContrato: 'corporativo',
    titulo: MODALIDADES.corporativo.titulo,
    servico: 'Story Maker Corporativo',
    eventoDescricao: 'no evento corporativo',
    contratantes: [{
      nome: 'Café & Negócios Sul de Minas Ltda',
      nacionalidade: 'brasileira',
      cpf: '11.222.333/0001-81',
      representante: 'Ricardo Almeida, diretor executivo',
      endereco: 'Avenida Brasil',
      numero: '1050',
      bairro: 'Distrito Industrial',
      cidade: 'Varginha/MG',
      telefone: '(35) 99123-9876',
      email: 'contato@cafenegocios.com.br',
    }],
    dataEvento: '2027-02-05',
    detalheCorp: 'Encontro Regional de Liderança',
    localEventoCorp: 'Auditório do Centro Empresarial Sul',
    localCerimonia: '',
    localFesta: '',
    horaInicio: '08:30',
    horaFim: '12:30',
    horasTotais: 4,
    valorTotal: 550,
    temEntrada: true,
    entradaPaga: true,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2027-02-04',
    dataCredenciais: '2027-02-04',
    valorHoraExtra: 90,
    localAssinatura: 'Varginha/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
  },
};

const form = document.getElementById('form');
const previa = document.getElementById('previa');
const painelAvisos = document.getElementById('avisos');
const painelErros = document.getElementById('revisao-erros');
const painelDicas = document.getElementById('revisao-dicas');
const detalhesDicas = document.getElementById('detalhes-dicas');
const painelObs = document.getElementById('observacoes');
const listas = {
  contratantes: document.getElementById('lista-contratantes'),
  contratados: document.getElementById('lista-contratados'),
};

let passoAtual = 1;
let observacoes = {};
let ultimosDados = null;
let dataSaldoEditadaManual = false;
let selecionadosAutentique = { contratados: null }; // null = padrão (Raiany marcada)
let gerandoAutentique = false;

// ------------------------------------------------------------ Helpers Gerais

function escapar(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function comNegrito(s) {
  return escapar(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

let toastTimer = null;

function mostrarToast(texto, tipo = 'info') {
  const toast = document.getElementById('toast-planilha');
  if (!toast) return;
  toast.textContent = texto;
  toast.className = `toast-planilha visivel ${tipo}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visivel');
  }, tipo === 'erro' ? 4500 : 2600);
}

function definirFeedback(elId, texto, tipo) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!texto) {
    el.textContent = '';
    el.className = 'planilha-feedback oculto';
    return;
  }
  el.textContent = texto;
  el.className = `planilha-feedback ${tipo}`;
}

function somarDiasIso(iso, dias) {
  if (!iso) return '';
  const base = new Date(`${iso}T12:00:00`);
  if (isNaN(base)) return '';
  base.setDate(base.getDate() + dias);
  return base.toISOString().slice(0, 10);
}

function limparTelefoneWhatsApp(tel) {
  const d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('55') && d.length >= 12) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d;
}

// ------------------------------------------------------------------ Máscaras

function formatarCpfCnpj(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 14);
  if (digitos.length <= 11) {
    return digitos
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digitos
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function formatarTelefone(valor) {
  const raw = String(valor || '');
  if (raw.trim().startsWith('+')) return raw;
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function formatarCep(valor) {
  const d = String(valor || '').replace(/\D/g, '').slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

// ------------------------------------------------------- Busca CEP (ViaCEP)

async function buscarCep(elPessoa, cepRaw) {
  const d = String(cepRaw || '').replace(/\D/g, '');
  const statusEl = elPessoa.querySelector('[data-status-cep]');
  if (d.length !== 8) {
    if (statusEl) { statusEl.textContent = ''; statusEl.className = 'status-cep'; }
    return;
  }
  if (statusEl) { statusEl.textContent = 'Buscando...'; statusEl.className = 'status-cep'; }
  try {
    const resp = await fetch(`https://viacep.com.br/ws/${d}/json/`);
    if (!resp.ok) throw new Error('Falha na consulta');
    const json = await resp.json();
    if (json.erro) {
      if (statusEl) { statusEl.textContent = 'CEP não encontrado'; statusEl.className = 'status-cep erro'; }
      return;
    }
    const setSeVazio = (campo, valor) => {
      const inp = elPessoa.querySelector(`[data-campo="${campo}"]`);
      if (inp && valor) inp.value = valor;
    };
    setSeVazio('endereco', json.logradouro);
    setSeVazio('bairro', json.bairro);
    setSeVazio('cidade', json.localidade && json.uf ? `${json.localidade}/${json.uf}` : json.localidade);
    if (statusEl) { statusEl.textContent = 'Endereço preenchido'; statusEl.className = 'status-cep ok'; }
    atualizar();
  } catch (err) {
    if (statusEl) { statusEl.textContent = 'Sem internet p/ CEP'; statusEl.className = 'status-cep erro'; }
  }
}

// ------------------------------------------------ Cola rápida do WhatsApp

export function extrairDadosWhatsApp(textoBruto) {
  const texto = String(textoBruto || '').trim();
  const resultado = {};
  if (!texto) return resultado;

  // E-mail
  const mEmail = texto.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (mEmail) resultado.email = mEmail[0].trim();

  // CNPJ (14 dígitos formatados ou contínuos)
  const mCnpj = texto.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/);
  if (mCnpj) {
    resultado.cpf = formatarCpfCnpj(mCnpj[0]);
  } else {
    // CPF (11 dígitos formatados ou isolados)
    const mCpfFmt = texto.match(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
    if (mCpfFmt) {
      resultado.cpf = formatarCpfCnpj(mCpfFmt[0]);
    } else {
      const mCpfLabel = texto.match(/cpf[:\s-]*([\d.\s-]{11,15})/i);
      if (mCpfLabel) {
        const d = mCpfLabel[1].replace(/\D/g, '');
        if (d.length === 11) resultado.cpf = formatarCpfCnpj(d);
      } else {
        const m11 = texto.match(/(?<!\d)(\d{11})(?!\d)/);
        if (m11) resultado.cpf = formatarCpfCnpj(m11[1]);
      }
    }
  }

  // CEP (5-3 ou rotulado)
  const mCep = texto.match(/\b(\d{5}-\d{3})\b/) || texto.match(/cep[:\s-]*(\d{8})\b/i);
  if (mCep) resultado.cep = formatarCep(mCep[1]);

  // Telefone / WhatsApp
  const candidatosTel = [...texto.matchAll(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)(?:9?\d{4}[-\s]?\d{4})/g)];
  for (const m of candidatosTel) {
    const digitos = m[0].replace(/\D/g, '');
    const cpfDig = (resultado.cpf || '').replace(/\D/g, '');
    if (cpfDig && digitos === cpfDig) continue;
    resultado.telefone = formatarTelefone(digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos);
    break;
  }

  // Linhas para Nome e Endereço
  const linhas = texto.split(/\r?\n+/).map((l) => l.trim()).filter(Boolean);

  for (const linha of linhas) {
    const mNomeRotulo = linha.match(/^(?:nome|cliente|contratante|raz[aã]o\s+social)[:\s-]+(.+)$/i);
    if (mNomeRotulo && mNomeRotulo[1].trim().length >= 3) {
      resultado.nome = mNomeRotulo[1].trim();
      break;
    }
  }

  if (!resultado.nome) {
    for (const linha of linhas) {
      if (/^(cpf|cnpj|e-?mail|tel|whats|cel|fone|cep|end|rua|av|data|hora|local|valor|pix)/i.test(linha)) continue;
      if (/@/.test(linha)) continue;
      const semRotulo = linha.replace(/^[-•*]\s*/, '').trim();
      const temLetras = (semRotulo.match(/[A-Za-zÀ-ÿ]/g) || []).length >= 5;
      const poucosNumeros = (semRotulo.match(/\d/g) || []).length <= 1;
      if (temLetras && poucosNumeros && semRotulo.split(/\s+/).length >= 2) {
        resultado.nome = semRotulo;
        break;
      }
    }
  }

  for (const linha of linhas) {
    const mEnd = linha.match(/^(?:end(?:ere[cç]o)?|rua|av\.?|avenida|pra[cç]a)[:\s-]*([^\n]+)$/i);
    if (mEnd) {
      const brutoEnd = linha.replace(/^end(?:ere[cç]o)?[:\s-]*/i, '').trim();
      const mNum = brutoEnd.match(/,\s*(?:n[º°o.]?\s*)?(\d+[A-Za-z]?)\b/i) || brutoEnd.match(/\s+(?:n[º°o.]?\s*)(\d+[A-Za-z]?)\b/i);
      if (mNum) {
        resultado.numero = mNum[1];
        resultado.endereco = brutoEnd.slice(0, mNum.index).replace(/,\s*$/, '').trim();
      } else {
        resultado.endereco = brutoEnd;
      }
      break;
    }
  }

  return resultado;
}

// ------------------------------------------------------------------ Pessoas

function sincronizarBotoesTratamento(el) {
  const sel = el.querySelector('[data-campo="nacionalidade"]');
  if (!sel) return;
  el.querySelectorAll('[data-tratamento]').forEach((btn) => {
    btn.classList.toggle('ativo', btn.dataset.tratamento === sel.value);
  });
}

function atualizarEstadoDocPessoa(el) {
  const inputCpf = el.querySelector('[data-campo="cpf"]');
  const statusEl = el.querySelector('[data-status-cpf]');
  const blocoRep = el.querySelector('[data-bloco-representante]');
  const blocoNasc = el.querySelector('[data-bloco-nascimento]');
  const blocoNac = el.querySelector('[data-bloco-nacionalidade]');
  const blocoExtras = el.querySelector('[data-bloco-extras-pessoa]');
  if (!inputCpf) return;

  const limpo = inputCpf.value.replace(/\D/g, '');
  const ehCnpj = limpo.length > 11;
  const modCorp = form.elements.tipoContrato?.value === 'corporativo';

  if (blocoRep) blocoRep.classList.toggle('oculto', !(ehCnpj || modCorp));
  if (blocoNasc) blocoNasc.classList.toggle('oculto', ehCnpj);
  if (blocoNac) blocoNac.classList.toggle('oculto', ehCnpj);
  if (blocoExtras && (ehCnpj || modCorp)) blocoExtras.open = true;

  if (!statusEl) return;
  if (!limpo) {
    statusEl.textContent = 'Pendente';
    statusEl.className = 'status-doc';
  } else if (limpo.length !== 11 && limpo.length !== 14) {
    statusEl.textContent = ehCnpj ? 'CNPJ incompleto' : 'CPF incompleto';
    statusEl.className = 'status-doc invalido';
  } else if (documentoValido(limpo)) {
    statusEl.textContent = ehCnpj ? 'CNPJ válido' : 'CPF válido';
    statusEl.className = 'status-doc valido';
  } else {
    statusEl.textContent = ehCnpj ? 'CNPJ inválido' : 'CPF inválido';
    statusEl.className = 'status-doc invalido';
  }
}

function criarPessoa(tipo, dados) {
  const tpl = document.getElementById('tpl-pessoa').content.cloneNode(true);
  const el = tpl.querySelector('.pessoa');
  el.dataset.tipo = tipo;

  el.querySelectorAll(tipo === 'contratantes' ? '.so-contratado' : '.so-contratante')
    .forEach((n) => n.remove());

  Object.entries(dados || {}).forEach(([campo, valor]) => {
    const input = el.querySelector(`[data-campo="${campo}"]`);
    if (input) input.value = valor ?? '';
  });

  const inputCpf = el.querySelector('[data-campo="cpf"]');
  if (inputCpf) {
    inputCpf.addEventListener('input', () => {
      const pos = inputCpf.selectionStart;
      const antes = inputCpf.value.length;
      inputCpf.value = formatarCpfCnpj(inputCpf.value);
      const depois = inputCpf.value.length;
      if (pos !== null) {
        const novaPos = Math.max(0, pos + (depois - antes));
        inputCpf.setSelectionRange(novaPos, novaPos);
      }
      atualizarEstadoDocPessoa(el);
    });
  }

  const inputTel = el.querySelector('[data-campo="telefone"]');
  if (inputTel) {
    inputTel.addEventListener('input', () => {
      inputTel.value = formatarTelefone(inputTel.value);
    });
  }

  const inputCep = el.querySelector('[data-campo="cep"]');
  if (inputCep) {
    inputCep.addEventListener('input', () => {
      inputCep.value = formatarCep(inputCep.value);
      if (inputCep.value.replace(/\D/g, '').length === 8) {
        buscarCep(el, inputCep.value);
      }
    });
  }

  el.querySelectorAll('[data-tratamento]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = el.querySelector('[data-campo="nacionalidade"]');
      if (!sel) return;
      sel.value = btn.dataset.tratamento;
      sincronizarBotoesTratamento(el);
      atualizar();
    });
  });

  el.querySelector('[data-remover]').addEventListener('click', () => {
    if (listas[tipo].querySelectorAll('.pessoa').length <= 1) {
      el.querySelectorAll('input, select').forEach((i) => { i.value = ''; });
      const selNac = el.querySelector('[data-campo="nacionalidade"]');
      if (selNac) selNac.value = 'brasileira';
      atualizarEstadoDocPessoa(el);
      sincronizarBotoesTratamento(el);
    } else {
      el.remove();
    }
    renumerar(tipo);
    atualizar();
  });

  el.addEventListener('input', atualizar);
  el.addEventListener('change', atualizar);
  listas[tipo].appendChild(el);
  atualizarEstadoDocPessoa(el);
  sincronizarBotoesTratamento(el);
  renumerar(tipo);
}

function renumerar(tipo) {
  const rotulo = tipo === 'contratantes' ? 'Cliente' : 'Profissional';
  listas[tipo].querySelectorAll('.pessoa').forEach((el, i) => {
    const t = el.querySelector('.pessoa-titulo');
    if (t) t.textContent = tipo === 'contratantes' ? `${rotulo} ${i + 1}` : `${rotulo} ${i + 1}`;
  });
}

function lerPessoas(tipo) {
  return [...listas[tipo].querySelectorAll('.pessoa')].map((el) => {
    const p = {};
    el.querySelectorAll('[data-campo]').forEach((i) => { p[i.dataset.campo] = i.value.trim(); });
    return p;
  });
}

// ------------------------------------------------ Navegação Step-by-Step (4)

function atualizarBarraMobile(avisos) {
  const btnVoltar = document.getElementById('btn-mobile-voltar');
  const btnAvancar = document.getElementById('btn-mobile-avancar');
  const txtAvancar = document.getElementById('txt-mobile-avancar');
  const iconeAvancar = document.getElementById('icone-mobile-avancar');
  const progPasso = document.getElementById('prog-passo-txt');
  const progTitulo = document.getElementById('prog-titulo-txt');
  const txtVerTexto = document.getElementById('txt-ver-texto-mobile');

  const naPrevia = document.body.dataset.aba === 'previa';
  if (txtVerTexto) txtVerTexto.textContent = naPrevia ? 'Voltar' : 'Texto';
  if (progPasso) progPasso.textContent = `Passo ${passoAtual} de 4`;
  if (progTitulo) progTitulo.textContent = TITULOS_PASSO[passoAtual] || '';

  if (btnVoltar && btnAvancar && txtAvancar) {
    if (naPrevia) {
      btnVoltar.classList.remove('oculto');
      document.getElementById('txt-mobile-voltar').textContent = 'Formulário';
      txtAvancar.textContent = 'Baixar PDF';
      if (iconeAvancar) iconeAvancar.classList.add('oculto');
      btnAvancar.disabled = false;
    } else {
      document.getElementById('txt-mobile-voltar').textContent = 'Voltar';
      btnVoltar.classList.toggle('oculto', passoAtual <= 1);
      if (passoAtual < 4) {
        const proximo = TITULOS_PASSO[passoAtual + 1];
        txtAvancar.textContent = `Continuar: ${proximo}`;
        if (iconeAvancar) iconeAvancar.classList.remove('oculto');
        btnAvancar.disabled = false;
      } else {
        const cfg = carregarConfigPlanilha();
        const conectado = urlPlanilhaValida(cfg.urlWebApp);
        txtAvancar.textContent = gerandoAutentique
          ? 'Gerando link...'
          : (conectado ? 'Gerar Link Autentique' : 'Baixar Contrato em PDF');
        if (iconeAvancar) iconeAvancar.classList.add('oculto');
        btnAvancar.disabled = gerandoAutentique;
      }
    }
  }

  document.querySelectorAll('.prog-seg').forEach((seg) => {
    const p = Number(seg.dataset.irPasso);
    const temErro = (avisos || []).some((a) => a.passo === p && a.nivel === NIVEIS.erro);
    seg.classList.toggle('ativo', p === passoAtual);
    seg.classList.toggle('concluido', p < passoAtual && !temErro);
    seg.classList.toggle('com-erro', temErro && (p <= passoAtual || passoAtual === 4));
  });
}

export function irParaPasso(n, opcoes = {}) {
  const numPasso = Math.max(1, Math.min(4, Number(n) || 1));
  passoAtual = numPasso;
  document.body.dataset.passoAtual = String(numPasso);

  document.querySelectorAll('.etapa-card').forEach((card) => {
    card.classList.toggle('ativa', Number(card.dataset.passo) === numPasso);
  });

  document.querySelectorAll('.step-item').forEach((btn) => {
    btn.classList.toggle('ativo', Number(btn.dataset.irPasso) === numPasso);
  });

  if (opcoes.abaForm && document.body.dataset.aba !== 'form') {
    document.body.dataset.aba = 'form';
  }

  const avisos = ultimosDados ? analisar(ultimosDados) : [];
  if (ultimosDados) {
    atualizarResumosEIndicadores(ultimosDados, avisos);
  } else {
    atualizarBarraMobile(avisos);
  }

  if (opcoes.focarCampo) {
    focarCampoEspecifico(opcoes.focarCampo);
  } else if (!opcoes.semScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function focarCampoEspecifico(idCampo) {
  setTimeout(() => {
    let alvo = null;
    if (idCampo === 'contratante-nome') {
      alvo = listas.contratantes.querySelector('[data-campo="nome"]');
    } else if (idCampo === 'contratante-cpf') {
      alvo = listas.contratantes.querySelector('[data-campo="cpf"]');
    } else if (idCampo === 'contratante-endereco') {
      alvo = listas.contratantes.querySelector('[data-campo="endereco"]');
    } else if (idCampo === 'contratante-telefone') {
      alvo = listas.contratantes.querySelector('[data-campo="telefone"]');
    } else if (idCampo === 'contratante-email') {
      alvo = listas.contratantes.querySelector('[data-campo="email"]');
    } else if (idCampo === 'contratante-nascimento') {
      alvo = listas.contratantes.querySelector('[data-campo="nascimento"]');
    } else if (idCampo === 'contratados') {
      const painelAss = document.getElementById('painel-assinatura');
      if (painelAss) painelAss.open = true;
      alvo = listas.contratados.querySelector('[data-campo="cpf"]') || listas.contratados.querySelector('[data-campo="nome"]');
    } else if (form.elements[idCampo]) {
      alvo = form.elements[idCampo];
    }

    if (alvo) {
      // Abre qualquer <details> pai recolhido para que o campo fique visível.
      let pai = alvo.parentElement;
      while (pai && pai !== document.body) {
        if (pai.tagName === 'DETAILS') pai.open = true;
        pai = pai.parentElement;
      }
      if (typeof alvo.focus === 'function') {
        alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
        alvo.focus();
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, 60);
}

// ---------------------------------------------------- Modalidades de Contrato

function aplicarModalidadeNaUI(idModalidade, opcoes = {}) {
  const mod = MODALIDADES[idModalidade] || MODALIDADES.casamento;
  form.elements.tipoContrato.value = mod.id;

  document.querySelectorAll('.card-modalidade').forEach((card) => {
    const sel = card.dataset.modalidade === mod.id;
    card.classList.toggle('selecionada', sel);
    card.setAttribute('aria-checked', sel ? 'true' : 'false');
  });

  const tagTopo = document.getElementById('tag-modalidade-topo');
  if (tagTopo) tagTopo.textContent = mod.nome;
  const infoTit = document.getElementById('info-mod-titulo');
  if (infoTit) infoTit.textContent = `${mod.nome} selecionado`;
  const infoDesc = document.getElementById('info-mod-desc');
  if (infoDesc) infoDesc.textContent = mod.detalheEscopo;

  document.querySelectorAll('[data-visivel-mod]').forEach((el) => {
    const permitidos = el.dataset.visivelMod.split(',');
    el.classList.toggle('oculto', !permitidos.includes(mod.id));
  });

  const tagMakingOpc = document.getElementById('tag-makingof-opc');
  if (tagMakingOpc) {
    tagMakingOpc.textContent = mod.id === 'making_of' ? '(obrigatório)' : '(opcional)';
  }

  const painelTit = document.getElementById('painel-titulo-custom');
  if (painelTit && mod.id === 'personalizado') painelTit.open = true;

  if (opcoes.atualizarTextosModalidade) {
    form.elements.titulo.value = mod.titulo;
    form.elements.servico.value = mod.servico;
    form.elements.eventoDescricao.value = mod.eventoDescricao;
    form.elements.naoInclusos.value = mod.naoInclusos;
  }

  if (opcoes.aplicarSugestaoValores) {
    form.elements.horaInicio.value = mod.horaInicio;
    form.elements.horaFim.value = mod.horaFim;
    form.elements.horasTotais.value = mod.horasTotais;
    form.elements.valorTotal.value = mod.valorTotal;
    form.elements.entrada.value = mod.entrada;
    form.elements.temEntrada.checked = mod.entrada > 0;
  }

  listas.contratantes.querySelectorAll('.pessoa').forEach(atualizarEstadoDocPessoa);
}

// -------------------------------------------------------------------- Dados

function lerDados() {
  const d = {};
  [...form.elements].forEach((el) => {
    if (!el.name) return;
    d[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim();
  });
  d.contratantes = lerPessoas('contratantes');
  d.contratados = lerPessoas('contratados');
  d.obs = Object.assign({}, observacoes);
  return d;
}

function aplicarDados(d) {
  Object.entries(d).forEach(([k, v]) => {
    if (k === 'contratantes' || k === 'contratados' || k === 'obs') return;
    const campo = form.elements[k];
    if (!campo) return;
    if (campo.type === 'checkbox') campo.checked = Boolean(v);
    else campo.value = v ?? '';
  });
  observacoes = Object.assign({}, d.obs || {});

  listas.contratantes.innerHTML = '';
  listas.contratados.innerHTML = '';
  (d.contratantes && d.contratantes.length ? d.contratantes : [PESSOA_VAZIA])
    .forEach((p) => criarPessoa('contratantes', Object.assign({}, PESSOA_VAZIA, p)));
  (d.contratados && d.contratados.length ? d.contratados : CONTRATADOS_PADRAO)
    .forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));

  aplicarModalidadeNaUI(d.tipoContrato || 'casamento', { atualizarTextosModalidade: false });
}

function salvar(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) { /* modo privado */ }
}

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE) || localStorage.getItem(CHAVE_LEGADA);
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) { return null; }
}

function aplicarDependencias(d) {
  form.querySelectorAll('[data-depende]').forEach((el) => {
    const ok = el.dataset.depende.split(':').every((cond) => {
      const negado = cond.startsWith('!');
      const nome = negado ? cond.slice(1) : cond;
      return negado ? !d[nome] : Boolean(d[nome]);
    });
    el.classList.toggle('oculto', !ok);
  });
}

// --------------------------------------------------- Observações por cláusula

let slugsAtuais = '';

function sincronizarObservacoes(d) {
  const clausulas = listaClausulas(d);
  const assinatura = clausulas.map((c) => c.slug).join('|');
  if (assinatura === slugsAtuais) return;
  slugsAtuais = assinatura;

  painelObs.innerHTML = '';
  clausulas.forEach((c) => {
    const wrap = document.createElement('label');
    wrap.className = 'obs-item';
    wrap.innerHTML = `<span>Cláusula ${c.romano} — ${c.nome.toLowerCase()}</span>`;
    const ta = document.createElement('textarea');
    ta.rows = 2;
    ta.placeholder = 'Observação adicional (uma por linha)';
    ta.value = observacoes[c.slug] || '';
    ta.addEventListener('input', () => {
      observacoes[c.slug] = ta.value;
      atualizar();
    });
    wrap.appendChild(ta);
    painelObs.appendChild(wrap);
  });
}

// --------------------------------------------------- Signatários Autentique

function sincronizarListaSignatarios(d) {
  const container = document.getElementById('lista-signatarios-autentique');
  if (!container) return;

  const contratantes = (d.contratantes || []).filter((p) => p && p.nome);
  const contratados = (d.contratados || []).filter((p) => p && p.nome);

  // Padrão: todos os profissionais da equipe (Luis e Raiany) já marcados
  if (!selecionadosAutentique.contratados) {
    const set = new Set();
    contratados.forEach((_, idx) => set.add(idx));
    selecionadosAutentique.contratados = set;
  }

  const html = [];
  if (!contratantes.length) {
    html.push(`<div class="item-revisao nivel-atencao"><span>Preencha o nome do cliente no Passo 2 para incluí-lo na assinatura.</span><button type="button" class="btn-ir-campo" data-pular-passo="2" data-pular-campo="contratante-nome">Passo 2 →</button></div>`);
  } else {
    contratantes.forEach((p) => {
      const sub = p.telefone ? p.telefone : (p.email || 'Receberá link direto');
      html.push(`
        <label class="check">
          <input type="checkbox" checked disabled>
          <span class="conteudo">
            <strong>${escapar(p.nome)}</strong> <span class="rotulo-opcional">(Cliente)</span>
            <span class="dica">${escapar(sub)}</span>
          </span>
        </label>`);
    });
  }

  contratados.forEach((p, idx) => {
    const checked = selecionadosAutentique.contratados.has(idx);
    html.push(`
      <label class="check">
        <input type="checkbox" data-sig-contratado="${idx}" ${checked ? 'checked' : ''}>
        <span class="conteudo">
          <strong>${escapar(p.nome)}</strong> <span class="rotulo-opcional">(Equipe)</span>
          <span class="dica">Gera link "Assinar agora" para assinar direto no celular</span>
        </span>
      </label>`);
  });

  container.innerHTML = html.join('');
  container.querySelectorAll('[data-sig-contratado]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const i = Number(chk.dataset.sigContratado);
      if (chk.checked) selecionadosAutentique.contratados.add(i);
      else selecionadosAutentique.contratados.delete(i);
    });
  });
}

function coletarSignatariosAutentique(d) {
  const lista = [];
  (d.contratantes || []).filter((p) => p && p.nome).forEach((p) => {
    lista.push({
      papel: 'contratante',
      nome: p.nome,
      telefone: p.telefone || '',
      email: p.email || '',
    });
  });

  const contratados = (d.contratados || []).filter((p) => p && p.nome);
  const set = selecionadosAutentique.contratados || new Set([0]);
  contratados.forEach((p, idx) => {
    if (set.has(idx)) {
      lista.push({
        papel: 'contratado',
        nome: p.nome,
        telefone: p.telefone || '',
        email: p.email || '',
      });
    }
  });
  return lista;
}

// ------------------------------------------------------------ Pré-visualização

function renderizarPrevia(blocos) {
  previa.innerHTML = blocos.map((b) => {
    switch (b.t) {
      case 'titulo': return `<div class="pv-titulo">${comNegrito(b.x)}</div>`;
      case 'secao': return `<div class="pv-secao">${comNegrito(b.x)}</div>`;
      case 'rotulo': return `<div class="pv-rotulo">${comNegrito(b.x)}</div>`;
      case 'p': return `<p class="pv-p${b.compacto ? ' compacto' : ''}">${comNegrito(b.x)}</p>`;
      case 'espaco': return '<div class="pv-espaco"></div>';
      case 'assinatura':
        return `<div class="pv-assinatura"><div class="pv-linha"></div><strong>${escapar(b.x)} - ${escapar(b.sub)}</strong></div>`;
      default: return '';
    }
  }).join('');
}

const ROTULO_NIVEL = { erro: 'Falta preencher', atencao: 'Dica', info: 'Automático' };

function renderizarAvisos(avisos) {
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro);
  const dicas = avisos.filter((a) => a.nivel !== NIVEIS.erro);

  // Painel acima da folha A4
  if (!avisos.length) {
    painelAvisos.innerHTML = '<div class="aviso-ok">Tudo conferido. Contrato pronto para gerar link ou PDF.</div>';
  } else {
    const resumo = `${avisos.length} ponto(s)${erros.length ? ` — ${erros.length} obrigatório(s)` : ''}`;
    painelAvisos.innerHTML = `
      <details class="avisos-box${erros.length ? ' com-erro' : ''}" ${erros.length ? 'open' : ''}>
        <summary>${resumo}</summary>
        <ul>${avisos.map((a) => `
          <li class="nivel-${a.nivel}">
            <strong>${ROTULO_NIVEL[a.nivel]} (Passo ${a.passo}):</strong> ${escapar(a.texto)}
            <button type="button" class="btn-link" data-pular-passo="${a.passo}" data-pular-campo="${a.campo || ''}">Corrigir</button>
          </li>`).join('')}
        </ul>
      </details>`;
  }

  // Passo 4: Erros obrigatórios visíveis + Dicas opcionais recolhidas
  if (painelErros) {
    if (!erros.length) {
      painelErros.innerHTML = `
        <div class="item-revisao nivel-ok">
          <span><strong>Tudo certo:</strong> Todos os dados obrigatórios estão preenchidos.</span>
        </div>`;
    } else {
      painelErros.innerHTML = erros.map((a) => `
        <div class="item-revisao nivel-erro">
          <span><strong>${ROTULO_NIVEL[a.nivel]}:</strong> ${escapar(a.texto)}</span>
          <button type="button" class="btn-ir-campo" data-pular-passo="${a.passo}" data-pular-campo="${a.campo || ''}">
            Corrigir →
          </button>
        </div>`).join('');
    }
  }

  if (detalhesDicas && painelDicas) {
    if (!dicas.length) {
      detalhesDicas.classList.add('oculto');
    } else {
      detalhesDicas.classList.remove('oculto');
      const sum = document.getElementById('resumo-dicas-opcional');
      if (sum) sum.textContent = `Ver ${dicas.length} dica(s) opcional(is) e ajustes automáticos`;
      painelDicas.innerHTML = dicas.map((a) => `
        <div class="item-revisao nivel-${a.nivel}">
          <span><strong>${ROTULO_NIVEL[a.nivel]}:</strong> ${escapar(a.texto)}</span>
          <button type="button" class="btn-ir-campo" data-pular-passo="${a.passo}" data-pular-campo="${a.campo || ''}">
            Passo ${a.passo} →
          </button>
        </div>`).join('');
    }
  }
}

function atualizarChipsAtivos(d, S) {
  // Chips de entrada
  const pct = !d.temEntrada || S.entrada <= 0 ? 0 : Math.round(S.percentualEntrada);
  document.querySelectorAll('[data-chip-entrada]').forEach((chip) => {
    const alvo = Number(chip.dataset.chipEntrada);
    const ativo = (alvo === 0 && (!d.temEntrada || S.entrada <= 0))
      || (alvo === 100 && S.pagamentoIntegral)
      || (alvo > 0 && alvo < 100 && d.temEntrada && Math.abs(pct - alvo) <= 1 && !S.pagamentoIntegral);
    chip.classList.toggle('ativo', ativo);
  });

  // Chips de forma de pagamento
  const formaAtual = String(d.formaEntrada || '').toLowerCase();
  document.querySelectorAll('[data-chip-forma]').forEach((chip) => {
    chip.classList.toggle('ativo', chip.dataset.chipForma.toLowerCase() === formaAtual);
  });
}

function atualizarResumosEIndicadores(d, avisos) {
  const S = situacoes(d);
  const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;

  const saldoEl = document.getElementById('saldo');
  if (saldoEl) saldoEl.value = formatarMoeda(S.saldo);

  // Painel financeiro (Passo 3)
  const finEntrada = document.getElementById('fin-entrada-txt');
  const finSaldo = document.getElementById('fin-saldo-txt');
  const finBadge = document.getElementById('fin-regime-badge');
  if (finEntrada && finSaldo && finBadge) {
    if (!d.temEntrada || S.entrada <= 0) {
      finEntrada.textContent = 'R$ 0,00 (sem entrada)';
      finSaldo.textContent = formatarMoeda(S.total);
      finBadge.textContent = 'Pagamento único';
      finBadge.className = 'fin-badge';
    } else if (S.pagamentoIntegral) {
      finEntrada.textContent = `${formatarMoeda(S.entrada)} (100%)`;
      finSaldo.textContent = 'R$ 0,00 (quitado)';
      finBadge.textContent = 'Quitação integral';
      finBadge.className = 'fin-badge arras';
    } else {
      finEntrada.textContent = `${formatarMoeda(S.entrada)} (${formatarPct(S.percentualEntrada)})`;
      finSaldo.textContent = formatarMoeda(S.saldo);
      finBadge.textContent = S.entradaAlta ? 'Sinal / Arras (>30%)' : 'Reserva simples (até 30%)';
      finBadge.className = S.entradaAlta ? 'fin-badge arras' : 'fin-badge';
    }
  }

  atualizarChipsAtivos(d, S);

  // Pílula de duração
  const pilulaDur = document.getElementById('pilula-duracao');
  if (pilulaDur) {
    const h = Number(d.horasTotais || 0);
    pilulaDur.textContent = `${String(h).replace('.', ',')}h${S.viraNoite ? ' • vira noite' : ''}`;
  }

  // Ficha Resumo (Passo 4)
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  const nomesCte = (d.contratantes || []).filter((p) => p.nome).map((p) => p.nome).join(' e ');
  const locaisStr = [d.localMakingOf, d.localCerimonia, d.localFesta, d.localEventoCorp].filter(Boolean).join(' • ');
  const horarioStr = d.horaInicio && d.horaFim
    ? `${formatarHora(d.horaInicio)} às ${formatarHora(d.horaFim)} (${String(d.horasTotais || 0).replace('.', ',')}h)`
    : `${String(d.horasTotais || 0).replace('.', ',')}h`;

  let pagStr = 'A definir';
  if (S.total > 0) {
    if (S.pagamentoIntegral) pagStr = `Quitado (${d.formaEntrada || 'PIX'})`;
    else if (S.semEntrada) pagStr = `À vista até ${d.dataSaldo ? dataCurta(d.dataSaldo) : 'a definir'}`;
    else pagStr = `Entrada ${formatarMoeda(S.entrada)} + ${formatarMoeda(S.saldo)}`;
  }

  setTxt('ficha-cliente', nomesCte || 'Cliente a preencher');
  setTxt('ficha-modalidade', mod.nome);
  setTxt('ficha-data', d.dataEvento ? dataCurta(d.dataEvento) : 'A definir');
  setTxt('ficha-horario', horarioStr);
  setTxt('ficha-local', locaisStr || 'A definir');
  setTxt('ficha-total', formatarMoeda(S.total));
  setTxt('ficha-pagamento', pagStr);
  setTxt('resumo-cidade-assinatura', d.localAssinatura || 'Definir');

  // Resumos no Stepper Desktop
  setTxt('resumo-modalidade', mod.nome);
  setTxt('resumo-contratante', nomesCte || 'Preencher dados');
  setTxt('resumo-evento', d.dataEvento ? `${dataCurta(d.dataEvento)} • ${formatarMoeda(S.total)}` : formatarMoeda(S.total));
  const errosTotal = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
  setTxt('resumo-assinatura', errosTotal ? `${errosTotal} pendência(s)` : 'Pronto p/ link');

  const passoPreenchido = {
    1: true,
    2: Boolean(nomesCte),
    3: Boolean(d.dataEvento && S.total > 0),
    4: !errosTotal,
  };

  document.querySelectorAll('.step-item').forEach((btn) => {
    const p = Number(btn.dataset.irPasso);
    const avisosPasso = avisos.filter((a) => a.passo === p);
    const temErro = avisosPasso.some((a) => a.nivel === NIVEIS.erro);
    const temAtencao = avisosPasso.some((a) => a.nivel === NIVEIS.atencao);
    btn.classList.remove('concluido', 'com-alerta', 'com-erro');
    const ind = btn.querySelector('[data-indicador-passo]');
    if (temErro && (passoAtual >= p || passoPreenchido[p])) {
      btn.classList.add('com-erro');
      if (ind) ind.textContent = '!';
    } else if (passoPreenchido[p] && !temErro && !temAtencao) {
      btn.classList.add('concluido');
      if (ind) ind.textContent = '✓';
    } else if (passoPreenchido[p] && temAtencao) {
      btn.classList.add('com-alerta');
      if (ind) ind.textContent = String(p);
    } else {
      if (ind) ind.textContent = String(p);
    }
  });

  const badgeTopo = document.getElementById('badge-mobile-topo');
  if (badgeTopo) {
    badgeTopo.textContent = errosTotal || '';
    badgeTopo.classList.toggle('visivel', errosTotal > 0);
  }

  atualizarUiIntegracao();
  atualizarBarraMobile(avisos);
}

function atualizar() {
  const d = lerDados();
  ultimosDados = d;
  aplicarDependencias(d);
  sincronizarObservacoes(d);
  sincronizarListaSignatarios(d);
  renderizarPrevia(montarContrato(d));
  const avisos = analisar(d);
  renderizarAvisos(avisos);
  atualizarResumosEIndicadores(d, avisos);
  salvar(d);
}

// -------------------------------------------- Integração Autentique + Planilha

function atualizarUiIntegracao() {
  const cfg = carregarConfigPlanilha();
  const badge = document.getElementById('badge-integracao-cfg');
  const btnAut = document.getElementById('btn-autentique-etapa4');
  const txtAut = document.getElementById('txt-autentique-etapa4');
  const ctaTit = document.getElementById('cta-final-titulo');
  const ctaSub = document.getElementById('cta-final-sub');
  const url = String(cfg.urlWebApp || '').trim();
  const conectada = urlPlanilhaValida(url);

  if (badge) {
    if (conectada) {
      badge.textContent = 'Conectada';
      badge.className = 'planilha-badge ok';
    } else if (url) {
      badge.textContent = 'URL inválida';
      badge.className = 'planilha-badge erro';
    } else {
      badge.textContent = 'Não configurada';
      badge.className = 'planilha-badge';
    }
  }

  const errosCount = ultimosDados ? analisar(ultimosDados).filter((a) => a.nivel === NIVEIS.erro).length : 0;

  if (ctaTit && ctaSub) {
    if (errosCount > 0) {
      ctaTit.textContent = `Falta corrigir ${errosCount} item(ns) obrigatório(s) acima`;
      ctaSub.textContent = 'Toque em "Corrigir →" para ir direto ao campo pendente.';
    } else if (conectada) {
      ctaTit.textContent = 'Pronto para gerar o contrato e o link';
      ctaSub.textContent = cfg.enviarAoGerarPdf
        ? 'Cria no Autentique, devolve os links aqui na tela e salva na planilha Serviços - Essencel.'
        : 'Cria no Autentique e devolve os links prontos para enviar no WhatsApp.';
    } else {
      ctaTit.textContent = 'Falta conectar o Autentique (1 vez)';
      ctaSub.textContent = 'Você já pode baixar o PDF agora ou abrir "Configurar Autentique e Planilha" abaixo.';
    }
  }

  if (btnAut && txtAut) {
    btnAut.disabled = gerandoAutentique;
    if (gerandoAutentique) {
      txtAut.textContent = 'Gerando contrato e link...';
    } else if (conectada) {
      txtAut.textContent = 'Gerar Contrato + Link Autentique';
    } else {
      txtAut.textContent = 'Configurar Autentique (1 vez)';
    }
  }
}

function renderizarResultadoAutentique(d, autentiqueRes, planilhaRes) {
  const card = document.getElementById('card-resultado-autentique');
  const sub = document.getElementById('resultado-sub-planilha');
  const lista = document.getElementById('resultado-links-lista');
  if (!card || !lista) return;

  if (sub) {
    if (planilhaRes && planilhaRes.ok) {
      sub.textContent = planilhaRes.acao === 'atualizado'
        ? `Salvo na planilha Serviços - Essencel (linha ${planilhaRes.linha} atualizada).`
        : `Salvo automaticamente na planilha Serviços - Essencel (linha ${planilhaRes.linha}).`;
    } else if (planilhaRes && !planilhaRes.ok) {
      sub.textContent = `Link criado no Autentique! (Aviso planilha: ${planilhaRes.erro || 'tente salvar depois'})`;
    } else {
      sub.textContent = 'Links prontos! Envie o link abaixo para a cliente assinar.';
    }
  }

  const signatarios = Array.isArray(autentiqueRes.signatarios) ? autentiqueRes.signatarios : [];
  lista.innerHTML = signatarios.map((sig, idx) => {
    const ehCliente = sig.papel === 'contratante';
    const rotulo = ehCliente ? 'Cliente' : 'Equipe';
    const link = sig.shortLink || '';
    const msgZap = montarMensagemWhatsAppLink(d, link, sig.nome);
    const telLimpo = limparTelefoneWhatsApp(sig.telefone);
    const urlZap = telLimpo
      ? `https://wa.me/${telLimpo}?text=${encodeURIComponent(msgZap)}`
      : `https://wa.me/?text=${encodeURIComponent(msgZap)}`;

    return `
      <div class="link-signatario">
        <div class="link-sig-topo">
          <strong>${escapar(sig.nome)}</strong>
          <span class="pill-mini">${rotulo}</span>
        </div>
        ${link ? `<div class="link-sig-url">${escapar(link)}</div>` : '<div class="aviso">Link não retornado pelo Autentique.</div>'}
        ${link ? `
          <div class="link-sig-acoes">
            ${ehCliente
              ? `<a class="btn btn-whatsapp btn-compacto" href="${urlZap}" target="_blank" rel="noopener">Enviar no WhatsApp</a>`
              : `<a class="btn btn-primario btn-compacto" href="${escapar(link)}" target="_blank" rel="noopener">Assinar agora ↗</a>`
            }
            <button type="button" class="btn btn-compacto" data-copiar-link="${escapar(link)}" data-copiar-idx="${idx}">Copiar link</button>
          </div>` : ''}
      </div>`;
  }).join('');

  lista.querySelectorAll('[data-copiar-link]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await copiarTexto(btn.dataset.copiarLink);
      const orig = btn.textContent;
      btn.textContent = 'Link copiado!';
      mostrarToast('Link de assinatura copiado!', 'ok');
      setTimeout(() => { btn.textContent = orig; }, 2200);
    });
  });

  card.classList.remove('oculto');
  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 80);
}

function normalizarNomeBusca(v) {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

async function gerarContratoAutentique() {
  const d = ultimosDados || lerDados();
  const cfg = carregarConfigPlanilha();

  if (!urlPlanilhaValida(cfg.urlWebApp)) {
    const painel = document.getElementById('painel-integracao');
    if (painel) painel.open = true;
    definirFeedback(
      'status-planilha-cfg',
      'Cole aqui a URL /exec do Apps Script (ou abra o Link de Ativação que o Luis enviou no WhatsApp).',
      'warn'
    );
    document.getElementById('input-planilha-url')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const avisos = analisar(d);
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro);
  if (erros.length) {
    const lista = erros.map((a) => `• ${a.texto}`).join('\n');
    if (!confirm(`Ainda há ponto(s) obrigatório(s) pendente(s):\n\n${lista}\n\nDeseja enviar para o Autentique mesmo assim?`)) {
      irParaPasso(erros[0].passo, { abaForm: true, focarCampo: erros[0].campo });
      return;
    }
  }

  const signatarios = coletarSignatariosAutentique(d);
  if (!signatarios.length) {
    mostrarToast('Preencha o nome do cliente antes de gerar o link.', 'erro');
    irParaPasso(2, { abaForm: true, focarCampo: 'contratante-nome' });
    return;
  }

  gerandoAutentique = true;
  atualizarUiIntegracao();
  atualizarBarraMobile(avisos);
  definirFeedback('status-planilha-envio', 'Enviando PDF para o Autentique e gerando links...', 'info');

  try {
    const doc = gerarPdf(montarContrato(d), { cabecalho: cabecalhoPdf(d) });
    const pdfBase64 = gerarPdfBase64(doc);
    const posicoes = obterPosicoesAssinatura(doc);
    const totalPaginas = typeof doc.getNumberOfPages === 'function' ? doc.getNumberOfPages() : 1;
    const usadasPos = new Set();

    const signatariosComPosicao = signatarios.map((sig, idx) => {
      const alvoNome = normalizarNomeBusca(sig.nome);
      let posEncontrada = null;
      for (let j = 0; j < posicoes.length; j++) {
        if (usadasPos.has(j)) continue;
        if (normalizarNomeBusca(posicoes[j].nome) === alvoNome) {
          posEncontrada = posicoes[j];
          usadasPos.add(j);
          break;
        }
      }
      const position = posEncontrada
        ? {
            x: posEncontrada.x,
            y: posEncontrada.y,
            z: posEncontrada.z,
            element: 'SIGNATURE',
          }
        : {
            x: '9.5',
            y: Math.min(86, 62 + idx * 10).toFixed(1),
            z: totalPaginas,
            element: 'SIGNATURE',
          };
      return Object.assign({}, sig, { positions: [position] });
    });

    const arquivo = nomeArquivo(d);
    const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;
    const primeiroNome = ((d.contratantes || []).find((p) => p.nome) || {}).nome || 'Cliente';
    const dataTxt = d.dataEvento ? dataCurta(d.dataEvento) : '';
    const nomeDocumento = `${mod.nome} - ${primeiroNome}${dataTxt ? ` (${dataTxt})` : ''}`;

    const res = await enviarParaAutentiqueEPlanilha(d, {
      pdfBase64,
      nomeArquivo: arquivo,
      nomeDocumento,
      totalPaginas,
      signatarios: signatariosComPosicao,
      registrarPlanilha: cfg.enviarAoGerarPdf !== false,
    }, cfg);

    if (!res.ok) {
      definirFeedback('status-planilha-envio', res.mensagem, 'erro');
      mostrarToast(res.mensagem, 'erro');
      return;
    }

    definirFeedback('status-planilha-envio', '', '');
    renderizarResultadoAutentique(d, res.autentique, res.planilha);
    mostrarToast('Contrato e link do Autentique prontos!', 'ok');
  } catch (err) {
    const msg = `Falha ao gerar no Autentique: ${err?.message || 'verifique sua conexão e o Apps Script v2.0.'}`;
    definirFeedback('status-planilha-envio', msg, 'erro');
    mostrarToast(msg, 'erro');
  } finally {
    gerandoAutentique = false;
    atualizarUiIntegracao();
    atualizarBarraMobile(ultimosDados ? analisar(ultimosDados) : []);
  }
}

async function registrarContratoNaPlanilha(d, { automatico = false } = {}) {
  const cfg = carregarConfigPlanilha();
  if (!urlPlanilhaValida(cfg.urlWebApp)) {
    if (!automatico) {
      const painel = document.getElementById('painel-integracao');
      if (painel) painel.open = true;
      definirFeedback('status-planilha-envio', 'Configure primeiro a URL do Apps Script no painel abaixo.', 'warn');
    }
    return;
  }

  const btn = document.getElementById('btn-planilha-etapa4');
  const txt = document.getElementById('txt-planilha-etapa4');
  if (btn) btn.disabled = true;
  if (txt) txt.textContent = 'Salvando...';
  definirFeedback('status-planilha-envio', 'Salvando na planilha Serviços - Essencel...', 'info');

  try {
    const res = await enviarParaPlanilha(d, cfg);
    definirFeedback('status-planilha-envio', res.mensagem, res.ok ? 'ok' : 'erro');
    mostrarToast(res.mensagem, res.ok ? 'ok' : 'erro');
  } catch (err) {
    const msg = `Falha ao registrar na planilha: ${err?.message || 'verifique sua conexão.'}`;
    definirFeedback('status-planilha-envio', msg, 'erro');
    mostrarToast(msg, 'erro');
  } finally {
    if (btn) btn.disabled = false;
    if (txt) txt.textContent = 'Só planilha';
  }
}

function inicializarConfigIntegracao() {
  const cfg = carregarConfigPlanilha();
  const inputUrl = document.getElementById('input-planilha-url');
  const inputChave = document.getElementById('input-planilha-chave');
  const inputAuto = document.getElementById('input-planilha-auto');
  const inputEmailAut = document.getElementById('input-autentique-email');
  const btnTestar = document.getElementById('btn-testar-planilha');
  const btnCopiar = document.getElementById('btn-copiar-script');
  const btnAtivacao = document.getElementById('btn-link-ativacao');

  if (inputUrl) inputUrl.value = cfg.urlWebApp || '';
  if (inputChave) inputChave.value = cfg.chaveSeguranca || '';
  if (inputAuto) inputAuto.checked = cfg.enviarAoGerarPdf !== false;
  if (inputEmailAut) inputEmailAut.checked = Boolean(cfg.notificarEmailAutentique);

  const persistir = () => {
    salvarConfigPlanilha({
      urlWebApp: inputUrl ? inputUrl.value : '',
      chaveSeguranca: inputChave ? inputChave.value : '',
      enviarAoGerarPdf: inputAuto ? inputAuto.checked : true,
      notificarEmailAutentique: inputEmailAut ? inputEmailAut.checked : false,
    });
    atualizarUiIntegracao();
    atualizarBarraMobile(ultimosDados ? analisar(ultimosDados) : []);
  };

  [inputUrl, inputChave, inputAuto, inputEmailAut].forEach((el) => {
    if (!el) return;
    el.addEventListener('input', persistir);
    el.addEventListener('change', persistir);
  });

  if (btnTestar) {
    btnTestar.addEventListener('click', async () => {
      persistir();
      const atual = carregarConfigPlanilha();
      const orig = btnTestar.textContent;
      btnTestar.disabled = true;
      btnTestar.textContent = 'Testando...';
      definirFeedback('status-planilha-cfg', 'Testando Planilha e Autentique...', 'info');
      try {
        const res = await testarConexaoPlanilha(atual);
        definirFeedback('status-planilha-cfg', res.mensagem, res.ok ? 'ok' : (res.planilhaOk ? 'warn' : 'erro'));
      } catch (err) {
        definirFeedback('status-planilha-cfg', `Erro ao conectar: ${err?.message || 'verifique a implantação como "Qualquer pessoa".'}`, 'erro');
      } finally {
        btnTestar.disabled = false;
        btnTestar.textContent = orig;
      }
    });
  }

  if (btnAtivacao) {
    btnAtivacao.addEventListener('click', async () => {
      persistir();
      try {
        const link = gerarLinkAtivacaoCelular(carregarConfigPlanilha(), lerPessoas('contratados'));
        await copiarTexto(link);
        definirFeedback(
          'status-planilha-cfg',
          'Link de ativação copiado! Mande para a Raiany no WhatsApp — ao tocar uma vez, o celular dela fica pronto.',
          'ok'
        );
        mostrarToast('Link de ativação copiado!', 'ok');
      } catch (err) {
        definirFeedback('status-planilha-cfg', err.message || 'Configure a URL /exec primeiro.', 'erro');
      }
    });
  }

  if (btnCopiar) {
    btnCopiar.addEventListener('click', async () => {
      const orig = btnCopiar.textContent;
      btnCopiar.disabled = true;
      try {
        const codigo = await carregarCodigoAppsScript();
        await copiarTexto(codigo);
        btnCopiar.textContent = 'Código copiado!';
        definirFeedback(
          'status-planilha-cfg',
          'Código v2.0 copiado! Cole em Extensões → Apps Script, configure AUTENTIQUE_API_KEY e implante uma nova versão.',
          'ok'
        );
      } catch (err) {
        definirFeedback('status-planilha-cfg', 'Não foi possível copiar. Abra apps-script/IntegracaoPlanilha.gs no repositório.', 'erro');
      } finally {
        btnCopiar.disabled = false;
        setTimeout(() => { btnCopiar.textContent = orig; }, 2400);
      }
    });
  }
}

// ---------------------------------------------------------------------- PDF

function gerar() {
  const d = ultimosDados || lerDados();
  const avisos = analisar(d);
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro);
  if (erros.length) {
    const lista = erros.map((a) => `• ${a.texto}`).join('\n');
    if (!confirm(`Ainda há ponto(s) obrigatório(s) pendente(s):\n\n${lista}\n\nDeseja baixar o PDF mesmo assim?`)) {
      irParaPasso(erros[0].passo, { abaForm: true, focarCampo: erros[0].campo });
      return;
    }
  }
  const doc = gerarPdf(montarContrato(d), { cabecalho: cabecalhoPdf(d) });
  doc.save(nomeArquivo(d));

  const cfg = carregarConfigPlanilha();
  if (cfg.enviarAoGerarPdf && urlPlanilhaValida(cfg.urlWebApp)) {
    registrarContratoNaPlanilha(d, { automatico: true });
  }
}

async function copiarResumoZap(idTextoBotao) {
  const d = ultimosDados || lerDados();
  await copiarTexto(resumoWhatsApp(d));
  mostrarToast('Resumo copiado para colar no WhatsApp!', 'ok');
  const span = document.getElementById(idTextoBotao);
  if (span) {
    const original = span.textContent;
    span.textContent = 'Copiado!';
    setTimeout(() => { span.textContent = original; }, 2000);
  }
}

// ------------------------------------------------------------------- Eventos

// 1. Modalidades (Passo 1)
document.querySelectorAll('.card-modalidade').forEach((card) => {
  card.addEventListener('click', () => {
    aplicarModalidadeNaUI(card.dataset.modalidade, { atualizarTextosModalidade: true, aplicarSugestaoValores: false });
    atualizar();
  });
});

document.getElementById('btn-aplicar-sugestao').addEventListener('click', () => {
  const id = form.elements.tipoContrato.value || 'casamento';
  aplicarModalidadeNaUI(id, { atualizarTextosModalidade: true, aplicarSugestaoValores: true });
  mostrarToast('Horas e valor base da modalidade aplicados.', 'ok');
  atualizar();
});

document.getElementById('btn-restaurar-nao-inclusos').addEventListener('click', () => {
  const mod = MODALIDADES[form.elements.tipoContrato.value || 'casamento'] || MODALIDADES.casamento;
  form.elements.naoInclusos.value = mod.naoInclusos;
  atualizar();
});

// 2. Cola rápida do WhatsApp (Passo 2)
document.getElementById('btn-preencher-zap')?.addEventListener('click', () => {
  const ta = document.getElementById('input-colar-zap');
  const texto = ta ? ta.value : '';
  const extraido = extrairDadosWhatsApp(texto);
  const campos = Object.keys(extraido);
  if (!campos.length) {
    definirFeedback('feedback-colar-zap', 'Não encontrei nome, CPF, telefone ou e-mail nesse texto. Preencha os campos abaixo.', 'warn');
    return;
  }

  let primeiroCard = listas.contratantes.querySelector('.pessoa');
  if (!primeiroCard) {
    criarPessoa('contratantes', PESSOA_VAZIA);
    primeiroCard = listas.contratantes.querySelector('.pessoa');
  }

  Object.entries(extraido).forEach(([campo, valor]) => {
    const inp = primeiroCard.querySelector(`[data-campo="${campo}"]`);
    if (inp && valor) inp.value = valor;
  });

  atualizarEstadoDocPessoa(primeiroCard);
  sincronizarBotoesTratamento(primeiroCard);
  if (extraido.cep) buscarCep(primeiroCard, extraido.cep);
  atualizar();

  const nomesLegiveis = { nome: 'Nome', cpf: 'CPF/CNPJ', telefone: 'WhatsApp', email: 'E-mail', cep: 'CEP', endereco: 'Endereço', numero: 'Número' };
  const resumo = campos.map((k) => nomesLegiveis[k] || k).join(', ');
  definirFeedback('feedback-colar-zap', `Preenchido: ${resumo}. Confira abaixo se está certinho!`, 'ok');
  mostrarToast(`Preenchido: ${resumo}`, 'ok');
});

document.getElementById('btn-limpar-colar-zap')?.addEventListener('click', () => {
  const ta = document.getElementById('input-colar-zap');
  if (ta) ta.value = '';
  definirFeedback('feedback-colar-zap', '', '');
});

// 3. Navegação entre passos (Stepper, botões, barra fixa mobile e links de erro)
document.querySelectorAll('[data-ir-passo]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.irPasso, { abaForm: true }));
});
document.querySelectorAll('[data-avancar]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.avancar));
});
document.querySelectorAll('[data-voltar]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.voltar));
});

document.getElementById('btn-mobile-voltar')?.addEventListener('click', () => {
  if (document.body.dataset.aba === 'previa') {
    document.body.dataset.aba = 'form';
    atualizarBarraMobile(ultimosDados ? analisar(ultimosDados) : []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    irParaPasso(passoAtual - 1);
  }
});

document.getElementById('btn-mobile-avancar')?.addEventListener('click', () => {
  if (document.body.dataset.aba === 'previa') {
    gerar();
    return;
  }
  if (passoAtual < 4) {
    irParaPasso(passoAtual + 1);
    return;
  }
  const cfg = carregarConfigPlanilha();
  if (urlPlanilhaValida(cfg.urlWebApp)) gerarContratoAutentique();
  else gerar();
});

document.getElementById('btn-ver-texto-mobile')?.addEventListener('click', () => {
  const naPrevia = document.body.dataset.aba === 'previa';
  document.body.dataset.aba = naPrevia ? 'form' : 'previa';
  atualizarBarraMobile(ultimosDados ? analisar(ultimosDados) : []);
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

document.getElementById('btn-ficha-ver-texto')?.addEventListener('click', () => {
  if (window.innerWidth < 1040) {
    document.body.dataset.aba = 'previa';
    atualizarBarraMobile(ultimosDados ? analisar(ultimosDados) : []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    document.getElementById('previa')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

document.addEventListener('click', (e) => {
  const btnPular = e.target.closest('[data-pular-passo]');
  if (!btnPular) return;
  irParaPasso(btnPular.dataset.pularPasso, {
    abaForm: true,
    focarCampo: btnPular.dataset.pularCampo || '',
  });
});

// 4. Alternar modo guiado / completo (desktop)
document.getElementById('btn-modo-visao')?.addEventListener('click', () => {
  const guiado = document.body.dataset.modo === 'guiado';
  document.body.dataset.modo = guiado ? 'completo' : 'guiado';
  document.getElementById('rotulo-modo-visao').textContent = guiado ? 'Passo a passo' : 'Ver tudo';
});

// 5. Data do evento preenche automaticamente saldo e credenciais (1 dia antes)
document.getElementById('input-dataEvento')?.addEventListener('change', () => {
  const isoEvento = form.elements.dataEvento.value;
  if (!isoEvento) return;
  if (!dataSaldoEditadaManual || !form.elements.dataSaldo.value) {
    const sug = somarDiasIso(isoEvento, -1);
    if (sug) {
      form.elements.dataSaldo.value = sug;
      form.elements.dataCredenciais.value = sug;
      atualizar();
    }
  }
});

document.getElementById('input-dataSaldo')?.addEventListener('input', () => {
  dataSaldoEditadaManual = Boolean(form.elements.dataSaldo.value);
});

// 6. Cálculo automático de horas ao alterar início/término
['input-horaInicio', 'input-horaFim'].forEach((id) => {
  document.getElementById(id)?.addEventListener('change', () => {
    const dur = calcularDuracaoHoras(form.elements.horaInicio.value, form.elements.horaFim.value);
    if (dur && dur.horas > 0 && dur.horas <= 16) {
      form.elements.horasTotais.value = dur.horas;
      atualizar();
    }
  });
});

// 7. Chips de entrada rápida e forma de pagamento
document.querySelectorAll('[data-chip-entrada]').forEach((chip) => {
  chip.addEventListener('click', () => {
    const pct = Number(chip.dataset.chipEntrada);
    const total = Number(form.elements.valorTotal.value) || 0;
    if (pct === 0) {
      form.elements.temEntrada.checked = false;
      form.elements.entrada.value = 0;
    } else {
      form.elements.temEntrada.checked = true;
      form.elements.entrada.value = (Math.round(total * pct) / 100).toFixed(2).replace(/\.00$/, '');
      if (pct === 100) form.elements.entradaPaga.checked = true;
    }
    atualizar();
  });
});

document.querySelectorAll('[data-chip-forma]').forEach((chip) => {
  chip.addEventListener('click', () => {
    form.elements.formaEntrada.value = chip.dataset.chipForma;
    atualizar();
  });
});

// 8. Atalhos de datas e cidades
document.querySelectorAll('[data-atalho-saldo]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const diasAntes = Number(btn.dataset.atalhoSaldo || 0);
    const baseIso = form.elements.dataEvento.value;
    const base = baseIso ? new Date(`${baseIso}T12:00:00`) : new Date(Date.now() + 30 * 86400000);
    base.setDate(base.getDate() - diasAntes);
    const iso = base.toISOString().slice(0, 10);
    form.elements.dataSaldo.value = iso;
    dataSaldoEditadaManual = true;
    if (!form.elements.dataCredenciais.value) form.elements.dataCredenciais.value = iso;
    atualizar();
  });
});

document.getElementById('btn-igualar-credenciais')?.addEventListener('click', () => {
  if (form.elements.dataSaldo.value) {
    form.elements.dataCredenciais.value = form.elements.dataSaldo.value;
    atualizar();
  }
});

document.querySelectorAll('[data-cidade]').forEach((btn) => {
  btn.addEventListener('click', () => {
    form.elements.localAssinatura.value = btn.dataset.cidade;
    atualizar();
  });
});

document.getElementById('btn-assinatura-hoje')?.addEventListener('click', () => {
  form.elements.dataAssinatura.value = new Date().toISOString().slice(0, 10);
  atualizar();
});

// 9. Pessoas, ações principais e formulário
document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => {
    criarPessoa(btn.dataset.add, PESSOA_VAZIA);
    atualizar();
  });
});

form.addEventListener('input', atualizar);
form.addEventListener('change', atualizar);
form.addEventListener('submit', (e) => { e.preventDefault(); gerar(); });

['btn-pdf', 'btn-pdf-2', 'btn-pdf-etapa4', 'btn-resultado-baixar-pdf'].forEach((id) => {
  document.getElementById(id)?.addEventListener('click', gerar);
});

document.getElementById('btn-autentique-etapa4')?.addEventListener('click', gerarContratoAutentique);
document.getElementById('btn-zap-topo')?.addEventListener('click', () => copiarResumoZap('txt-zap-topo'));
document.getElementById('btn-zap-etapa4')?.addEventListener('click', () => copiarResumoZap('txt-zap-etapa4'));
document.getElementById('btn-planilha-etapa4')?.addEventListener('click', () => registrarContratoNaPlanilha(ultimosDados || lerDados(), { automatico: false }));

function carregarExemplo() {
  const tipoAtual = form.elements.tipoContrato.value || 'casamento';
  const exemploEscolhido = EXEMPLOS_POR_MODALIDADE[tipoAtual] || EXEMPLOS_POR_MODALIDADE.casamento;
  const atuais = lerPessoas('contratados').filter((p) => p.nome);
  dataSaldoEditadaManual = true;
  aplicarDados(Object.assign({}, lerDados(), exemploEscolhido, {
    contratados: atuais.length ? atuais : CONTRATADOS_PADRAO,
  }));
  atualizar();
  mostrarToast('Exemplo carregado!', 'ok');
}

function limparTudo() {
  if (!confirm('Começar um contrato novo? Os dados da equipe (Luis e Raiany) e a configuração do Autentique serão mantidos.')) return;
  const contratadosSalvos = lerPessoas('contratados').filter((p) => p.nome);
  localStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE_LEGADA);
  dataSaldoEditadaManual = false;
  document.getElementById('card-resultado-autentique')?.classList.add('oculto');
  definirFeedback('status-planilha-envio', '', '');
  definirFeedback('feedback-colar-zap', '', '');
  aplicarDados({
    tipoContrato: 'casamento',
    titulo: MODALIDADES.casamento.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'no casamento',
    localAssinatura: 'Campos Gerais/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    temEntrada: true,
    entradaPaga: true,
    valorTotal: 660,
    entrada: 200,
    contratantes: [PESSOA_VAZIA],
    contratados: contratadosSalvos.length ? contratadosSalvos : CONTRATADOS_PADRAO,
  });
  irParaPasso(1, { abaForm: true });
  atualizar();
}

document.getElementById('btn-exemplo')?.addEventListener('click', carregarExemplo);
document.getElementById('btn-limpar')?.addEventListener('click', limparTudo);
document.getElementById('btn-limpar-mobile')?.addEventListener('click', limparTudo);
document.getElementById('btn-resultado-novo')?.addEventListener('click', limparTudo);
document.querySelectorAll('[data-acao="exemplo"]').forEach((b) => b.addEventListener('click', carregarExemplo));
document.querySelectorAll('[data-acao="limpar"]').forEach((b) => b.addEventListener('click', limparTudo));

// ------------------------------------------------------------------- Início

const importado = importarConfiguracaoDoHash();
const salvo = carregar();

if (salvo) {
  if (importado.importado && importado.contratados) {
    salvo.contratados = importado.contratados;
  }
  if (!salvo.localAssinatura) salvo.localAssinatura = 'Campos Gerais/MG';
  if (!salvo.dataAssinatura) salvo.dataAssinatura = new Date().toISOString().slice(0, 10);
  dataSaldoEditadaManual = Boolean(salvo.dataSaldo);
  aplicarDados(salvo);
} else {
  criarPessoa('contratantes', PESSOA_VAZIA);
  const equipe = (importado.importado && importado.contratados) ? importado.contratados : CONTRATADOS_PADRAO;
  equipe.forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));
  form.elements.localAssinatura.value = 'Campos Gerais/MG';
  form.elements.dataAssinatura.value = new Date().toISOString().slice(0, 10);
  aplicarModalidadeNaUI('casamento', { atualizarTextosModalidade: true });
}

inicializarConfigIntegracao();
atualizar();

if (importado.importado) {
  mostrarToast('Autentique e Planilha conectados neste celular!', 'ok');
} else if (importado.erro) {
  mostrarToast(importado.erro, 'erro');
}
