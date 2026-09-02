// Lógica do formulário: pessoas dinâmicas, persistência local,
// pré-visualização e geração do PDF.

import { montarContrato, cabecalhoPdf, nomeArquivo } from './contrato.js';
import { gerarPdf } from './pdf.js';
import { formatarMoeda } from './extenso.js';

const CHAVE = 'gerador-contratos:v1';

// Dados que praticamente nunca mudam: os prestadores do serviço.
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
  nome: '', nacionalidade: 'brasileira', nascimento: '', cpf: '',
  telefone: '', email: '', endereco: '', numero: '', bairro: '', cidade: '', genero: 'm',
};

const EXEMPLO = {
  titulo: 'Contrato de Prestação de Serviços de Story Maker para Casamento',
  servico: 'Story Maker',
  eventoDescricao: 'no casamento',
  contratantes: [{
    nome: 'Maria Exemplo da Silva',
    nacionalidade: 'brasileira',
    cpf: '000.000.000-00',
    endereco: 'Rua das Flores',
    numero: '100',
    bairro: 'Centro',
    telefone: '(35) 90000-0000',
    email: 'cliente@exemplo.com',
  }],
  dataEvento: '2026-10-10',
  localCerimonia: 'na Igreja Jardim Botânico',
  localFesta: 'na Chácara Paraíso',
  horaInicio: '10:00',
  horaFim: '16:00',
  horasTotais: 6,
  valorTotal: 660,
  entrada: 200,
  formaEntrada: 'PIX',
  dataSaldo: '2026-10-09',
  dataCredenciais: '2026-10-09',
  valorHoraExtra: 80,
  composicaoValor: '5 (cinco) horas de cobertura no valor de R$ 580,00 e 1 (uma) hora adicional previamente contratada por R$ 80,00, destinada especificamente a ampliar a cobertura do making of da noiva',
};

const form = document.getElementById('form');
const previa = document.getElementById('previa');
const listas = {
  contratantes: document.getElementById('lista-contratantes'),
  contratados: document.getElementById('lista-contratados'),
};

// ------------------------------------------------------------------ pessoas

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

  el.querySelector('[data-remover]').addEventListener('click', () => {
    const lista = listas[tipo];
    if (lista.querySelectorAll('.pessoa').length <= 1) {
      el.querySelectorAll('input, select').forEach((i) => { if (i.type !== 'hidden') i.value = ''; });
    } else {
      el.remove();
    }
    renumerar(tipo);
    atualizar();
  });

  el.addEventListener('input', atualizar);
  el.addEventListener('change', atualizar);
  listas[tipo].appendChild(el);
  renumerar(tipo);
}

function renumerar(tipo) {
  const rotulo = tipo === 'contratantes' ? 'Contratante' : 'Contratado(a)';
  listas[tipo].querySelectorAll('.pessoa').forEach((el, i) => {
    el.querySelector('.pessoa-titulo').textContent = `${rotulo} ${i + 1}`;
  });
}

function lerPessoas(tipo) {
  return [...listas[tipo].querySelectorAll('.pessoa')].map((el) => {
    const p = {};
    el.querySelectorAll('[data-campo]').forEach((i) => { p[i.dataset.campo] = i.value.trim(); });
    return p;
  });
}

// -------------------------------------------------------------------- dados

function lerDados() {
  const d = {};
  new FormData(form).forEach((v, k) => { d[k] = typeof v === 'string' ? v.trim() : v; });
  d.contratantes = lerPessoas('contratantes');
  d.contratados = lerPessoas('contratados');
  return d;
}

function aplicarDados(d) {
  Object.entries(d).forEach(([k, v]) => {
    if (k === 'contratantes' || k === 'contratados') return;
    const campo = form.elements[k];
    if (campo) campo.value = v ?? '';
  });
  listas.contratantes.innerHTML = '';
  listas.contratados.innerHTML = '';
  (d.contratantes && d.contratantes.length ? d.contratantes : [PESSOA_VAZIA])
    .forEach((p) => criarPessoa('contratantes', Object.assign({}, PESSOA_VAZIA, p)));
  (d.contratados && d.contratados.length ? d.contratados : CONTRATADOS_PADRAO)
    .forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));
}

function salvar(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) { /* modo privado */ }
}

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) { return null; }
}

// ------------------------------------------------------------ pré-visualização

function escapar(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function comNegrito(s) {
  return escapar(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function renderizarPrevia(blocos) {
  const html = blocos.map((b) => {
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
  previa.innerHTML = html;
}

let ultimosDados = null;

function atualizar() {
  const d = lerDados();
  ultimosDados = d;
  const saldo = Number(d.valorTotal || 0) - Number(d.entrada || 0);
  document.getElementById('saldo').value = formatarMoeda(saldo);
  renderizarPrevia(montarContrato(d));
  salvar(d);
}

// ---------------------------------------------------------------------- PDF

function gerar() {
  const d = ultimosDados || lerDados();
  const contratantes = (d.contratantes || []).filter((p) => p.nome);
  if (!contratantes.length) {
    alert('Preencha ao menos o nome de um contratante antes de gerar o PDF.');
    return;
  }
  const doc = gerarPdf(montarContrato(d), { cabecalho: cabecalhoPdf(d) });
  doc.save(nomeArquivo(d));
}

// ------------------------------------------------------------------- eventos

document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => {
    criarPessoa(btn.dataset.add, PESSOA_VAZIA);
    atualizar();
  });
});

form.addEventListener('input', atualizar);
form.addEventListener('change', atualizar);
form.addEventListener('submit', (e) => { e.preventDefault(); gerar(); });

document.getElementById('btn-pdf').addEventListener('click', gerar);
document.getElementById('btn-pdf-2').addEventListener('click', gerar);

document.getElementById('btn-exemplo').addEventListener('click', () => {
  const atuais = lerPessoas('contratados').filter((p) => p.nome);
  aplicarDados(Object.assign({}, lerDados(), EXEMPLO, { contratados: atuais.length ? atuais : CONTRATADOS_PADRAO }));
  atualizar();
});

document.getElementById('btn-limpar').addEventListener('click', () => {
  if (!confirm('Limpar todos os dados preenchidos? Os contratados padrão são mantidos.')) return;
  const padroes = {};
  new FormData(form).forEach((v, k) => { padroes[k] = ''; });
  localStorage.removeItem(CHAVE);
  location.reload();
});

// ------------------------------------------------------------------- início

const salvo = carregar();
if (salvo) {
  aplicarDados(salvo);
} else {
  criarPessoa('contratantes', PESSOA_VAZIA);
  CONTRATADOS_PADRAO.forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));
}
atualizar();
