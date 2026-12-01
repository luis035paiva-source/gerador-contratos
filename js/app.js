// Lógica do Gerador de Contratos: fluxo guiado passo a passo, modalidades de
// contrato, pessoas dinâmicas com máscara de CPF/CNPJ e telefone, cálculo de
// duração de evento (incluindo virada de meia-noite), auditoria jurídica com
// navegação direta ao campo e exportação em PDF A4 / resumo WhatsApp.

import { montarContrato, cabecalhoPdf, nomeArquivo, listaClausulas, resumoWhatsApp } from './contrato.js?v=6';
import { gerarPdf } from './pdf.js?v=6';
import { formatarMoeda, dataCurta } from './extenso.js?v=6';
import { analisar, situacoes, formatarPct, NIVEIS, MODALIDADES, calcularDuracaoHoras, documentoValido, tipoDocumento } from './regras.js?v=6';
import {
  carregarConfigPlanilha,
  salvarConfigPlanilha,
  urlPlanilhaValida,
  enviarParaPlanilha,
  testarConexaoPlanilha,
  carregarCodigoAppsScript,
} from './planilha.js?v=6';

const CHAVE = 'gerador-contratos:v3';
const CHAVE_LEGADA = 'gerador-contratos:v2';

// Dados fixos dos profissionais contratados.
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
  telefone: '', email: '', endereco: '', numero: '', bairro: '', cidade: '', genero: 'm',
};

// Exemplos realistas para cada modalidade de contrato (com CPF/CNPJ válidos no dígito verificador)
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
      endereco: 'Rua das Acácias',
      numero: '240',
      bairro: 'Jardim Bela Vista',
      cidade: 'Campos Gerais/MG',
      telefone: '(35) 99812-3456',
      email: 'mariana.alencar@exemplo.com',
    }],
    dataEvento: '2026-12-12',
    localMakingOf: 'no Studio Beleza Real',
    localCerimonia: 'na Igreja Matriz Nossa Senhora do Carmo',
    localFesta: 'no Espaço Villa Imperial',
    horaInicio: '14:00',
    horaFim: '20:00',
    horasTotais: 6,
    valorTotal: 660,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2026-12-11',
    dataCredenciais: '2026-12-11',
    valorHoraExtra: 80,
    localAssinatura: 'Campos Gerais/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: '5 (cinco) horas de cobertura base por R$ 580,00 e 1 (uma) hora adicional contratada por R$ 80,00 para cobrir o making of da noiva',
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
    dataEvento: '2026-12-05',
    detalheMakingOf: 'da noiva',
    localMakingOf: 'no Salão Maison Glamour (Centro)',
    localCerimonia: '',
    localFesta: '',
    horaInicio: '11:00',
    horaFim: '14:00',
    horasTotais: 3,
    valorTotal: 380,
    entrada: 120,
    formaEntrada: 'PIX',
    dataSaldo: '2026-12-04',
    dataCredenciais: '2026-12-04',
    valorHoraExtra: 80,
    localAssinatura: 'Campos Gerais/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: 'pacote exclusivo de 3 (três) horas para cobertura de making of e bastidores da preparação',
  },
  cerimonia: {
    tipoContrato: 'cerimonia',
    titulo: MODALIDADES.cerimonia.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'na cerimônia de casamento',
    contratantes: [{
      nome: 'Lucas Ferreira e Camila Rocha',
      nacionalidade: 'brasileiro',
      cpf: '529.982.247-25',
      endereco: 'Rua São José',
      numero: '412',
      bairro: 'Centro',
      cidade: 'Alfenas/MG',
      telefone: '(35) 99911-2233',
      email: 'lucas.camila@exemplo.com',
    }],
    dataEvento: '2026-11-28',
    localMakingOf: '',
    localCerimonia: 'na Capela Santa Helena',
    localFesta: '',
    horaInicio: '16:00',
    horaFim: '19:00',
    horasTotais: 3,
    valorTotal: 400,
    entrada: 150,
    formaEntrada: 'PIX',
    dataSaldo: '2026-11-27',
    dataCredenciais: '2026-11-27',
    valorHoraExtra: 80,
    localAssinatura: 'Alfenas/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: 'cobertura dedicada de 3 (três) horas para a cerimônia religiosa e cumprimentos no local',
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
    dataEvento: '2026-12-19',
    detalheFesta: 'aniversário de 15 anos de Sofia',
    localFesta: 'no Buffet Solar das Palmeiras',
    localCerimonia: '',
    localMakingOf: '',
    horaInicio: '20:00',
    horaFim: '01:00',
    horasTotais: 5,
    valorTotal: 580,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2026-12-18',
    dataCredenciais: '2026-12-18',
    valorHoraExtra: 80,
    localAssinatura: 'Pouso Alegre/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: '5 (cinco) horas de cobertura social durante a recepção, valsa, brinde e pista de dança',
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
    dataEvento: '2026-12-03',
    detalheCorp: 'Encontro Regional de Inovação e Liderança 2026',
    localEventoCorp: 'no Auditório do Centro Empresarial Sul',
    localCerimonia: '',
    localFesta: '',
    horaInicio: '08:30',
    horaFim: '12:30',
    horasTotais: 4,
    valorTotal: 550,
    entrada: 200,
    formaEntrada: 'PIX',
    dataSaldo: '2026-12-02',
    dataCredenciais: '2026-12-02',
    valorHoraExtra: 90,
    localAssinatura: 'Varginha/MG',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    composicaoValor: '4 (quatro) horas de cobertura mobile institucional para stories em tempo real e banco de imagens verticais',
  },
};

const form = document.getElementById('form');
const previa = document.getElementById('previa');
const painelAvisos = document.getElementById('avisos');
const painelRevisao = document.getElementById('revisao-checklist');
const painelObs = document.getElementById('observacoes');
const listas = {
  contratantes: document.getElementById('lista-contratantes'),
  contratados: document.getElementById('lista-contratados'),
};

let passoAtual = 1;
let observacoes = {};
let ultimosDados = null;

// ---------------------------------------------------- Máscaras de formatação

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

// ------------------------------------------------------------------ Pessoas

function atualizarEstadoDocPessoa(el) {
  const inputCpf = el.querySelector('[data-campo="cpf"]');
  const statusEl = el.querySelector('[data-status-cpf]');
  const blocoRep = el.querySelector('[data-bloco-representante]');
  const blocoNasc = el.querySelector('[data-bloco-nascimento]');
  const blocoNac = el.querySelector('[data-bloco-nacionalidade]');
  if (!inputCpf) return;

  const limpo = inputCpf.value.replace(/\D/g, '');
  const ehCnpj = limpo.length > 11;
  const modCorp = form.elements.tipoContrato?.value === 'corporativo';

  if (blocoRep) {
    blocoRep.classList.toggle('oculto', !(ehCnpj || modCorp));
  }
  if (blocoNasc) {
    blocoNasc.classList.toggle('oculto', ehCnpj);
  }
  if (blocoNac) {
    blocoNac.classList.toggle('oculto', ehCnpj);
  }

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

  el.querySelector('[data-remover]').addEventListener('click', () => {
    if (listas[tipo].querySelectorAll('.pessoa').length <= 1) {
      el.querySelectorAll('input, select').forEach((i) => { i.value = ''; });
      atualizarEstadoDocPessoa(el);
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
  renumerar(tipo);
}

function renumerar(tipo) {
  const rotulo = tipo === 'contratantes' ? 'Contratante' : 'Profissional Contratado(a)';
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

// ---------------------------------------------------- Navegação Step-by-Step

export function irParaPasso(n, opcoes = {}) {
  const numPasso = Math.max(1, Math.min(6, Number(n) || 1));
  passoAtual = numPasso;

  document.querySelectorAll('.etapa-card').forEach((card) => {
    const ativo = Number(card.dataset.passo) === numPasso;
    card.classList.toggle('ativa', ativo);
  });

  document.querySelectorAll('.step-item').forEach((btn) => {
    const ativo = Number(btn.dataset.irPasso) === numPasso;
    btn.classList.toggle('ativo', ativo);
    if (ativo && btn.scrollIntoView) {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  });

  if (opcoes.abaForm && document.body.dataset.aba !== 'form') {
    document.body.dataset.aba = 'form';
  }

  if (ultimosDados) {
    atualizarPainelFinanceiroEResumos(ultimosDados, analisar(ultimosDados));
  }

  if (opcoes.focarCampo) {
    focarCampoEspecifico(numPasso, opcoes.focarCampo);
  } else if (!opcoes.semScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function focarCampoEspecifico(passo, idCampo) {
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
      const painelCdo = document.getElementById('painel-contratados');
      if (painelCdo) painelCdo.open = true;
      alvo = listas.contratados.querySelector('[data-campo="cpf"]') || listas.contratados.querySelector('[data-campo="nome"]');
    } else if (form.elements[idCampo]) {
      alvo = form.elements[idCampo];
    }

    if (alvo && typeof alvo.focus === 'function') {
      alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      alvo.focus();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, 60);
}

// ---------------------------------------------------- Modalidades de Contrato

function aplicarModalidadeNaUI(idModalidade, opcoes = {}) {
  const mod = MODALIDADES[idModalidade] || MODALIDADES.casamento;
  form.elements.tipoContrato.value = mod.id;

  // Atualiza os cartões de seleção da Etapa 1
  document.querySelectorAll('.card-modalidade').forEach((card) => {
    const sel = card.dataset.modalidade === mod.id;
    card.classList.toggle('selecionada', sel);
    card.setAttribute('aria-checked', sel ? 'true' : 'false');
  });

  // Atualiza textos de orientação e tag do topo
  const tagTopo = document.getElementById('tag-modalidade-topo');
  if (tagTopo) tagTopo.textContent = mod.nome;
  const infoTit = document.getElementById('info-mod-titulo');
  if (infoTit) infoTit.textContent = `${mod.nome} selecionado`;
  const infoDesc = document.getElementById('info-mod-desc');
  if (infoDesc) infoDesc.textContent = mod.detalheEscopo;

  // Mostra/esconde campos de local na Etapa 3 conforme a modalidade
  document.querySelectorAll('[data-visivel-mod]').forEach((el) => {
    const permitidos = el.dataset.visivelMod.split(',');
    const visivel = permitidos.includes(mod.id);
    el.classList.toggle('oculto', !visivel);
  });

  const tagMakingOpc = document.getElementById('tag-makingof-opc');
  if (tagMakingOpc) {
    tagMakingOpc.textContent = mod.id === 'making_of' ? '(obrigatório nesta modalidade)' : '(opcional)';
  }

  // Se for personalizado, abre o painel de ajuste de título
  const painelTit = document.getElementById('painel-titulo-custom');
  if (painelTit && mod.id === 'personalizado') {
    painelTit.open = true;
  }

  // Se foi troca manual de modalidade pelo usuário, atualiza título, serviço,
  // complemento do objeto e itens não inclusos padrão.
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
  }

  // Atualiza visibilidade do campo de representante nos contratantes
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

// ------------------------------------------------------- Campos condicionais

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

// ------------------------------------------------------------ Pré-visualização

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
  // 1. Painel compacto acima da folha de pré-visualização
  if (!avisos.length) {
    painelAvisos.innerHTML = '<div class="aviso-ok">Todos os dados verificados. Contrato pronto para gerar PDF.</div>';
  } else {
    const erros = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
    const resumo = `${avisos.length} ponto(s) verificado(s)${erros ? ` — ${erros} exige(m) correção` : ''}`;
    painelAvisos.innerHTML = `
      <details class="avisos-box${erros ? ' com-erro' : ''}" ${erros ? 'open' : ''}>
        <summary>${resumo}</summary>
        <ul>${avisos.map((a) => `
          <li class="nivel-${a.nivel}">
            <strong>${ROTULO_NIVEL[a.nivel]} (Etapa ${a.passo}):</strong> ${escapar(a.texto)}
            <button type="button" class="btn-link" data-pular-passo="${a.passo}" data-pular-campo="${a.campo || ''}">Ir p/ Etapa ${a.passo}</button>
          </li>`).join('')}
        </ul>
      </details>`;
  }

  // 2. Checklist completo na Etapa 6 (Revisão Final)
  if (painelRevisao) {
    if (!avisos.length) {
      painelRevisao.innerHTML = `
        <div class="item-revisao nivel-ok">
          <span><strong>Tudo certo:</strong> Nenhuma pendência ou inconsistência encontrada nos dados do contrato.</span>
        </div>`;
    } else {
      painelRevisao.innerHTML = avisos.map((a) => `
        <div class="item-revisao nivel-${a.nivel}">
          <span><strong>${ROTULO_NIVEL[a.nivel]}:</strong> ${escapar(a.texto)}</span>
          <button type="button" class="btn-ir-campo" data-pular-passo="${a.passo}" data-pular-campo="${a.campo || ''}">
            Etapa ${a.passo} →
          </button>
        </div>`).join('');
    }
  }

  // Status da caixa final de download na Etapa 6
  const errosCount = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
  const ctaTit = document.getElementById('cta-final-titulo');
  const ctaSub = document.getElementById('cta-final-sub');
  if (ctaTit && ctaSub) {
    if (errosCount > 0) {
      ctaTit.textContent = `Atenção: há ${errosCount} ponto(s) que precisa(m) de correção antes de gerar`;
      ctaSub.textContent = 'Clique nos botões "Etapa →" acima para preencher os dados obrigatórios pendentes.';
    } else {
      ctaTit.textContent = 'Contrato revisado e pronto para download';
      ctaSub.textContent = 'O arquivo PDF será gerado em formato A4 paginado, com texto justificado e linhas de assinatura.';
    }
  }
}

// Atualiza o painel financeiro da Etapa 4 e os indicadores do Stepper
function atualizarPainelFinanceiroEResumos(d, avisos) {
  const S = situacoes(d);
  const mod = MODALIDADES[d.tipoContrato || 'casamento'] || MODALIDADES.casamento;

  // Saldo calculado
  document.getElementById('saldo').value = formatarMoeda(S.saldo);

  // Painel financeiro (Etapa 4)
  const finEntrada = document.getElementById('fin-entrada-txt');
  const finSaldo = document.getElementById('fin-saldo-txt');
  const finBadge = document.getElementById('fin-regime-badge');
  if (finEntrada && finSaldo && finBadge) {
    if (!d.temEntrada || S.entrada <= 0) {
      finEntrada.textContent = 'R$ 0,00 (sem entrada)';
      finSaldo.textContent = formatarMoeda(S.total);
      finBadge.textContent = 'Pagamento único até o vencimento';
      finBadge.className = 'fin-badge';
    } else if (S.pagamentoIntegral) {
      finEntrada.textContent = `${formatarMoeda(S.entrada)} (100%)`;
      finSaldo.textContent = 'R$ 0,00 (quitado)';
      finBadge.textContent = 'Quitação integral antecipada';
      finBadge.className = 'fin-badge arras';
    } else {
      finEntrada.textContent = `${formatarMoeda(S.entrada)} (${formatarPct(S.percentualEntrada)})`;
      finSaldo.textContent = formatarMoeda(S.saldo);
      if (S.entradaAlta) {
        finBadge.textContent = 'Sinal / Arras (arts. 417–420 CC)';
        finBadge.className = 'fin-badge arras';
      } else {
        finBadge.textContent = 'Reserva de data (até 30%)';
        finBadge.className = 'fin-badge';
      }
    }
  }

  // Pílula de duração na Etapa 3
  const pilulaDur = document.getElementById('pilula-duracao');
  if (pilulaDur) {
    const h = Number(d.horasTotais || 0);
    pilulaDur.textContent = `${h.toString().replace('.', ',')}h${S.viraNoite ? ' (vira noite)' : ''}`;
  }

  // Resumos no Stepper superior
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  const cte = (d.contratantes || []).find((p) => p.nome);
  setTxt('resumo-modalidade', mod.nome);
  setTxt('resumo-contratante', cte ? cte.nome : 'Preencher cliente');
  setTxt('resumo-evento', d.dataEvento ? `${dataCurta(d.dataEvento)} • ${d.horasTotais || 0}h` : 'Definir data');
  setTxt('resumo-valores', S.total ? formatarMoeda(S.total) : 'Sem valor');

  const qtdRegras = ['permiteRemarcacao', 'incluiCancelamento', 'permiteSubstituicao', 'autorizaPortfolio', 'incluiLgpd', 'contratoADistancia']
    .filter((k) => d[k]).length;
  setTxt('resumo-regras', `${qtdRegras} proteções ativas`);

  const errosTotal = avisos.filter((a) => a.nivel === NIVEIS.erro).length;
  setTxt('resumo-assinatura', errosTotal ? `${errosTotal} pendência(s)` : (d.localAssinatura || 'Pronto p/ PDF'));

  // Atualiza estado visual de cada passo no Stepper
  const temCliente = Boolean(cte && cte.nome);
  const temData = Boolean(d.dataEvento);
  const passoPreenchido = {
    1: true,
    2: temCliente,
    3: temData,
    4: S.total > 0,
    5: true,
    6: Boolean(d.localAssinatura && d.dataAssinatura && !errosTotal),
  };

  document.querySelectorAll('.step-item').forEach((btn) => {
    const p = Number(btn.dataset.irPasso);
    const avisosPasso = avisos.filter((a) => a.passo === p);
    const temErro = avisosPasso.some((a) => a.nivel === NIVEIS.erro);
    const temAtencao = avisosPasso.some((a) => a.nivel === NIVEIS.atencao);

    btn.classList.remove('concluido', 'com-alerta', 'com-erro');
    const ind = btn.querySelector('[data-indicador-passo]');

    // Só marca erro em etapas futuras se o usuário já estiver na revisão (Etapa 6)
    // ou se já tiver começado a preencher aquela etapa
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

  const badge = document.getElementById('badge');
  if (badge) {
    badge.textContent = errosTotal || '';
    badge.classList.toggle('visivel', errosTotal > 0);
  }
}

function atualizar() {
  const d = lerDados();
  ultimosDados = d;
  aplicarDependencias(d);
  sincronizarObservacoes(d);
  renderizarPrevia(montarContrato(d));
  const avisos = analisar(d);
  renderizarAvisos(avisos);
  atualizarPainelFinanceiroEResumos(d, avisos);
  salvar(d);
}

// -------------------------------------------------------- Planilha Essencel

let toastTimer = null;

function mostrarToastPlanilha(texto, tipo = 'info') {
  const toast = document.getElementById('toast-planilha');
  if (!toast) return;
  toast.textContent = texto;
  toast.className = `toast-planilha visivel ${tipo}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('visivel');
  }, 4500);
}

function definirFeedbackPlanilha(elId, texto, tipo) {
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

function atualizarUiPlanilha() {
  const cfg = carregarConfigPlanilha();
  const badge = document.getElementById('badge-planilha-cfg');
  const btnEnvio = document.getElementById('btn-planilha-etapa6');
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

  if (btnEnvio) {
    btnEnvio.title = conectada
      ? 'Enviar ou atualizar este contrato na planilha Serviços - Essencel'
      : 'Configure a URL do Apps Script abaixo para enviar à planilha';
  }
}

function inicializarConfigPlanilha() {
  const cfg = carregarConfigPlanilha();
  const inputUrl = document.getElementById('input-planilha-url');
  const inputChave = document.getElementById('input-planilha-chave');
  const inputAuto = document.getElementById('input-planilha-auto');
  const btnTestar = document.getElementById('btn-testar-planilha');
  const btnCopiar = document.getElementById('btn-copiar-script');

  if (inputUrl) inputUrl.value = cfg.urlWebApp || '';
  if (inputChave) inputChave.value = cfg.chaveSeguranca || '';
  if (inputAuto) inputAuto.checked = cfg.enviarAoGerarPdf !== false;

  const persistir = () => {
    salvarConfigPlanilha({
      urlWebApp: inputUrl ? inputUrl.value : '',
      chaveSeguranca: inputChave ? inputChave.value : '',
      enviarAoGerarPdf: inputAuto ? inputAuto.checked : true,
    });
    atualizarUiPlanilha();
  };

  [inputUrl, inputChave, inputAuto].forEach((el) => {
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
      definirFeedbackPlanilha('status-planilha-cfg', 'Testando conexão com a planilha...', 'info');
      try {
        const res = await testarConexaoPlanilha(atual);
        definirFeedbackPlanilha('status-planilha-cfg', res.mensagem, res.ok ? 'ok' : 'erro');
      } catch (err) {
        definirFeedbackPlanilha(
          'status-planilha-cfg',
          `Erro ao conectar: ${err?.message || 'verifique a implantação como "Qualquer pessoa".'}`,
          'erro'
        );
      } finally {
        btnTestar.disabled = false;
        btnTestar.textContent = orig;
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
        definirFeedbackPlanilha(
          'status-planilha-cfg',
          'Código copiado! Cole em Extensões → Apps Script na planilha e implante como App da Web.',
          'ok'
        );
      } catch (err) {
        definirFeedbackPlanilha(
          'status-planilha-cfg',
          'Não foi possível copiar automaticamente. Abra apps-script/IntegracaoPlanilha.gs no repositório.',
          'erro'
        );
      } finally {
        btnCopiar.disabled = false;
        setTimeout(() => { btnCopiar.textContent = orig; }, 2400);
      }
    });
  }

  atualizarUiPlanilha();
}

async function registrarContratoNaPlanilha(d, { automatico = false } = {}) {
  const cfg = carregarConfigPlanilha();
  if (!urlPlanilhaValida(cfg.urlWebApp)) {
    if (!automatico) {
      const painel = document.getElementById('painel-planilha');
      if (painel) painel.open = true;
      definirFeedbackPlanilha(
        'status-planilha-envio',
        'Configure primeiro a URL do Apps Script no painel "Integração com Planilha Essencel" abaixo.',
        'warn'
      );
      document.getElementById('input-planilha-url')?.focus();
    }
    return;
  }

  const btn = document.getElementById('btn-planilha-etapa6');
  const txt = document.getElementById('txt-planilha-etapa6');
  const origTxt = txt ? txt.textContent : '';
  if (btn) btn.disabled = true;
  if (txt) txt.textContent = 'Registrando...';
  definirFeedbackPlanilha('status-planilha-envio', 'Enviando dados para a planilha Serviços - Essencel...', 'info');

  try {
    const res = await enviarParaPlanilha(d, cfg);
    if (res.ok) {
      definirFeedbackPlanilha('status-planilha-envio', res.mensagem, 'ok');
      mostrarToastPlanilha(res.mensagem, 'ok');
    } else {
      definirFeedbackPlanilha('status-planilha-envio', res.mensagem, 'erro');
      mostrarToastPlanilha(res.mensagem, 'erro');
    }
  } catch (err) {
    const msg = `Falha ao registrar na planilha: ${err?.message || 'verifique sua conexão ou URL do Web App.'}`;
    definirFeedbackPlanilha('status-planilha-envio', msg, 'erro');
    mostrarToastPlanilha(msg, 'erro');
  } finally {
    if (btn) btn.disabled = false;
    if (txt) txt.textContent = origTxt || 'Registrar na Planilha';
  }
}

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = texto;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

// ---------------------------------------------------------------------- PDF

function gerar() {
  const d = ultimosDados || lerDados();
  const avisos = analisar(d);
  const erros = avisos.filter((a) => a.nivel === NIVEIS.erro);
  if (erros.length) {
    const lista = erros.map((a) => `• [Etapa ${a.passo}] ${a.texto}`).join('\n');
    if (!confirm(`Ainda há pontos obrigatórios pendentes:\n\n${lista}\n\nDeseja gerar o PDF mesmo assim?`)) {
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
  const span = document.getElementById(idTextoBotao);
  if (span) {
    const original = span.textContent;
    span.textContent = 'Resumo copiado!';
    setTimeout(() => { span.textContent = original; }, 2200);
  }
}

// ------------------------------------------------------------------- Eventos

// 1. Seleção de modalidade (Etapa 1)
document.querySelectorAll('.card-modalidade').forEach((card) => {
  card.addEventListener('click', () => {
    const id = card.dataset.modalidade;
    aplicarModalidadeNaUI(id, { atualizarTextosModalidade: true, aplicarSugestaoValores: false });
    atualizar();
  });
});

document.getElementById('btn-aplicar-sugestao').addEventListener('click', () => {
  const id = form.elements.tipoContrato.value || 'casamento';
  aplicarModalidadeNaUI(id, { atualizarTextosModalidade: true, aplicarSugestaoValores: true });
  atualizar();
});

document.getElementById('btn-restaurar-nao-inclusos').addEventListener('click', () => {
  const mod = MODALIDADES[form.elements.tipoContrato.value || 'casamento'] || MODALIDADES.casamento;
  form.elements.naoInclusos.value = mod.naoInclusos;
  atualizar();
});

// 2. Navegação entre etapas (Stepper + botões Avançar/Voltar + links de erro)
document.querySelectorAll('[data-ir-passo]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.irPasso, { abaForm: true }));
});

document.querySelectorAll('[data-avancar]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.avancar));
});

document.querySelectorAll('[data-voltar]').forEach((btn) => {
  btn.addEventListener('click', () => irParaPasso(btn.dataset.voltar));
});

document.addEventListener('click', (e) => {
  const btnPular = e.target.closest('[data-pular-passo]');
  if (!btnPular) return;
  irParaPasso(btnPular.dataset.pularPasso, {
    abaForm: true,
    focarCampo: btnPular.dataset.pularCampo || '',
  });
});

// 3. Alternar entre Modo Guiado (Step-by-Step) e Visão Completa
document.getElementById('btn-modo-visao').addEventListener('click', () => {
  const guiado = document.body.dataset.modo === 'guiado';
  document.body.dataset.modo = guiado ? 'completo' : 'guiado';
  document.getElementById('rotulo-modo-visao').textContent = guiado
    ? 'Voltar ao passo a passo'
    : 'Ver todas as etapas';
});

// 4. Cálculo automático de horas ao alterar início ou término
['input-horaInicio', 'input-horaFim'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('change', () => {
    const dur = calcularDuracaoHoras(form.elements.horaInicio.value, form.elements.horaFim.value);
    if (dur && dur.horas > 0 && dur.horas <= 16) {
      form.elements.horasTotais.value = dur.horas;
      atualizar();
    }
  });
});

// 5. Atalhos de data do saldo, credenciais e assinatura
document.querySelectorAll('[data-atalho-saldo]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const diasAntes = Number(btn.dataset.atalhoSaldo || 0);
    const baseIso = form.elements.dataEvento.value;
    const base = baseIso ? new Date(baseIso + 'T12:00:00') : new Date(Date.now() + 30 * 86400000);
    base.setDate(base.getDate() - diasAntes);
    const iso = base.toISOString().slice(0, 10);
    form.elements.dataSaldo.value = iso;
    if (!form.elements.dataCredenciais.value) {
      form.elements.dataCredenciais.value = iso;
    }
    atualizar();
  });
});

document.getElementById('btn-igualar-credenciais').addEventListener('click', () => {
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

document.getElementById('btn-assinatura-hoje').addEventListener('click', () => {
  form.elements.dataAssinatura.value = new Date().toISOString().slice(0, 10);
  atualizar();
});

// 6. Adicionar pessoas, salvar, PDF e WhatsApp
document.querySelectorAll('[data-add]').forEach((btn) => {
  btn.addEventListener('click', () => {
    criarPessoa(btn.dataset.add, PESSOA_VAZIA);
    atualizar();
  });
});

form.addEventListener('input', atualizar);
form.addEventListener('change', atualizar);
form.addEventListener('submit', (e) => { e.preventDefault(); gerar(); });

['btn-pdf', 'btn-pdf-2', 'btn-pdf-mobile', 'btn-pdf-etapa6'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', gerar);
});

document.getElementById('btn-zap-topo').addEventListener('click', () => copiarResumoZap('txt-zap-topo'));
document.getElementById('btn-zap-etapa6').addEventListener('click', () => copiarResumoZap('txt-zap-etapa6'));
const btnPlanilhaEtapa6 = document.getElementById('btn-planilha-etapa6');
if (btnPlanilhaEtapa6) {
  btnPlanilhaEtapa6.addEventListener('click', () => registrarContratoNaPlanilha(ultimosDados || lerDados(), { automatico: false }));
}

// Abas do celular (Passos / Contrato).
document.querySelectorAll('.aba').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.body.dataset.aba = btn.dataset.aba;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

function carregarExemplo() {
  const tipoAtual = form.elements.tipoContrato.value || 'casamento';
  const exemploEscolhido = EXEMPLOS_POR_MODALIDADE[tipoAtual] || EXEMPLOS_POR_MODALIDADE.casamento;
  const atuais = lerPessoas('contratados').filter((p) => p.nome);
  aplicarDados(Object.assign({}, lerDados(), exemploEscolhido, {
    contratados: atuais.length ? atuais : CONTRATADOS_PADRAO,
  }));
  atualizar();
}

function limparTudo() {
  if (!confirm('Limpar todos os dados preenchidos? Os dados fixos dos contratados (Luis e Raiany) serão mantidos.')) return;
  const contratadosSalvos = lerPessoas('contratados').filter((p) => p.nome);
  localStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE_LEGADA);
  aplicarDados({
    tipoContrato: 'casamento',
    titulo: MODALIDADES.casamento.titulo,
    servico: 'Story Maker',
    eventoDescricao: 'no casamento',
    dataAssinatura: new Date().toISOString().slice(0, 10),
    contratantes: [PESSOA_VAZIA],
    contratados: contratadosSalvos.length ? contratadosSalvos : CONTRATADOS_PADRAO,
  });
  irParaPasso(1);
  atualizar();
}

document.getElementById('btn-exemplo').addEventListener('click', carregarExemplo);
document.getElementById('btn-limpar').addEventListener('click', limparTudo);
document.querySelectorAll('[data-acao="exemplo"]').forEach((b) => b.addEventListener('click', carregarExemplo));
document.querySelectorAll('[data-acao="limpar"]').forEach((b) => b.addEventListener('click', limparTudo));

// ------------------------------------------------------------------- Início

const salvo = carregar();
if (salvo) {
  aplicarDados(salvo);
} else {
  criarPessoa('contratantes', PESSOA_VAZIA);
  CONTRATADOS_PADRAO.forEach((p) => criarPessoa('contratados', Object.assign({}, PESSOA_VAZIA, p)));
  form.elements.dataAssinatura.value = new Date().toISOString().slice(0, 10);
  aplicarModalidadeNaUI('casamento', { atualizarTextosModalidade: true });
}
inicializarConfigPlanilha();
atualizar();
