// Lógica do formulário: pessoas dinâmicas, campos condicionais, observações
// por cláusula, análise de casos-limite, persistência local e geração do PDF.

import { montarContrato, cabecalhoPdf, nomeArquivo, listaClausulas } from './contrato.js?v=3';
import { gerarPdf } from './pdf.js?v=3';
import { formatarMoeda, dataCurta } from './extenso.js?v=3';
import { analisar, NIVEIS } from './regras.js?v=3';

const CHAVE = 'gerador-contratos:v2';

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
const painelAvisos = document.getElementById('avisos');
const painelObs = document.getElementById('observacoes');
const listas = {
  contratantes: document.getElementById('lista-contratantes'),
  contratados: document.getElementById('lista-contratados'),
};

// Observações por cláusula, guardadas por slug para sobreviverem quando uma
// cláusula é desligada e religada.
let observacoes = {};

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
    if (listas[tipo].querySelectorAll('.pessoa').length <= 1) {
      el.querySelectorAll('input, select').forEach((i) => { i.value = ''; });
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

// ------------------------------------------------------- campos condicionais

// data-depende="campoA" ou "campoA:!campoB" — o campo só aparece quando todas
// as condições são satisfeitas.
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

// --------------------------------------------------- observações por cláusula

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
    ta.placeholder = 'Observação adicional para esta cláusula (uma por linha)';
    ta.value = observacoes[c.slug] || '';
    ta.addEventListener('input', () => {
      observacoes[c.slug] = ta.value;
      atualizar();
    });
    wrap.appendChild(ta);
    painelObs.appendChild(wrap);
  });
}

// ------------------------------------------------------------ pré-visualização

function escapar(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function comNegrito(s) {
  return escapar(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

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

const ROTULO_NIVEL = { erro: 'Corrigir', atencao: 'Atenção', info: 'Ajuste automático' };

function renderizarAvisos(avisos) {
  if (!avisos.length) {
    painelAvisos.innerHTML = '<div class="aviso-ok">Nenhum problema encontrado nos dados informados.</div>';
    return;
  }
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
  const resumo = `${avisos.length} ponto(s) verificado(s)${erros ? ` — ${erros} exige(m) correção` : ''}`;
  painelAvisos.innerHTML = `
    <details class="avisos-box${erros ? ' com-erro' : ''}" ${erros ? 'open' : ''}>
      <summary>${resumo}</summary>
      <ul>${avisos.map((a) => `<li class="nivel-${a.nivel}"><strong>${ROTULO_NIVEL[a.nivel]}:</strong> ${escapar(a.texto)}</li>`).join('')}</ul>
    </details>`;
}

// Resumo curto ao lado do título de cada seção, para orientar no celular.
function atualizarResumos(d, avisos) {
  const cte = (d.contratantes || []).find((p) => p.nome);
  const texto = (id, valor) => {
    const el = document.getElementById(id);
    if (el) el.textContent = valor || '';
  };
  texto('resumo-contratante', cte ? cte.nome : 'toque para preencher');
  texto('resumo-evento', d.dataEvento ? dataCurta(d.dataEvento) : 'sem data');
  const total = Number(d.valorTotal || 0);
  texto('resumo-valores', total ? formatarMoeda(total) : 'sem valor');
  texto('resumo-assinatura', d.localAssinatura || 'opcional');

  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
  const badge = document.getElementById('badge');
  if (badge) {
    badge.textContent = erros || '';
    badge.classList.toggle('visivel', erros > 0);
  }
}

let ultimosDados = null;

function atualizar() {
  const d = lerDados();
  ultimosDados = d;
  aplicarDependencias(d);
  sincronizarObservacoes(d);
  const total = Number(d.valorTotal || 0);
  const entrada = d.temEntrada ? Number(d.entrada || 0) : 0;
  document.getElementById('saldo').value = formatarMoeda(Math.max(total - entrada, 0));
  renderizarPrevia(montarContrato(d));
  const avisos = analisar(d);
  renderizarAvisos(avisos);
  atualizarResumos(d, avisos);
  salvar(d);
}

// ---------------------------------------------------------------------- PDF

function gerar() {
  const d = ultimosDados || lerDados();
  const avisos = analisar(d);
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro);
  if (erros.length) {
    const lista = erros.map((a) => '• ' + a.texto).join('\n');
    if (!confirm(`Há pontos que precisam de correção:\n\n${lista}\n\nGerar o PDF mesmo assim?`)) return;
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

['btn-pdf', 'btn-pdf-2', 'btn-pdf-mobile'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', gerar);
});

// Abas do celular (formulário / contrato).
document.querySelectorAll('.aba').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.body.dataset.aba = btn.dataset.aba;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

function carregarExemplo() {
  const atuais = lerPessoas('contratados').filter((p) => p.nome);
  aplicarDados(Object.assign({}, lerDados(), EXEMPLO, {
    contratados: atuais.length ? atuais : CONTRATADOS_PADRAO,
  }));
  atualizar();
}

function limparTudo() {
  if (!confirm('Limpar todos os dados preenchidos? Os contratados padrão são mantidos.')) return;
  localStorage.removeItem(CHAVE);
  location.reload();
}

document.getElementById('btn-exemplo').addEventListener('click', carregarExemplo);
document.getElementById('btn-limpar').addEventListener('click', limparTudo);
document.querySelectorAll('[data-acao="exemplo"]').forEach((b) => b.addEventListener('click', carregarExemplo));
document.querySelectorAll('[data-acao="limpar"]').forEach((b) => b.addEventListener('click', limparTudo));

// ------------------------------------------------------------------- início

const salvo = carregar();
if (salvo) {
  aplicarDados(salvo);
} else {
  criarPessoa('contratantes', PESSOA_VAZIA);
  CONTRATADOS_PADRAO.forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));
}
atualizar();
