// Integração do Gerador de Contratos com:
//   1. Autentique API v2 (geração automática de links curtos de assinatura)
//   2. Planilha "Serviços - Essencel" (Google Sheets)
// Tudo trafega via Google Apps Script Web App para manter a chave do Autentique
// fora do repositório público no GitHub Pages.

import { MODALIDADES } from './regras.js?v=8';

export const PLANILHA_URL_OFICIAL = 'https://docs.google.com/spreadsheets/d/1GyDgEjisF0C_HRsIbfTwyLWa1eIT5gc5hXEmn9pQffU/edit';
const CHAVE_CONFIG_PLANILHA = 'gerador-contratos:planilha:v1';

const CONFIG_PADRAO = {
  urlWebApp: '',
  chaveSeguranca: '',
  enviarAoGerarPdf: true,
  notificarEmailAutentique: false,
};

export function carregarConfigPlanilha() {
  try {
    const bruto = localStorage.getItem(CHAVE_CONFIG_PLANILHA);
    if (!bruto) return Object.assign({}, CONFIG_PADRAO);
    return Object.assign({}, CONFIG_PADRAO, JSON.parse(bruto));
  } catch (e) {
    return Object.assign({}, CONFIG_PADRAO);
  }
}

export function salvarConfigPlanilha(cfg) {
  const limpo = {
    urlWebApp: String(cfg?.urlWebApp || '').trim(),
    chaveSeguranca: String(cfg?.chaveSeguranca || '').trim(),
    enviarAoGerarPdf: cfg?.enviarAoGerarPdf !== false,
    notificarEmailAutentique: Boolean(cfg?.notificarEmailAutentique),
  };
  try {
    localStorage.setItem(CHAVE_CONFIG_PLANILHA, JSON.stringify(limpo));
  } catch (e) {
    /* modo privado */
  }
  return limpo;
}

export function urlPlanilhaValida(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(\?.*)?$/i.test(String(url || '').trim());
}

function formatarHoraPlanilha(hora) {
  const s = String(hora || '').trim();
  if (!s) return '';
  return s.replace(':', 'h');
}

function formatarHorario(d) {
  const ini = formatarHoraPlanilha(d?.horaInicio);
  const fim = formatarHoraPlanilha(d?.horaFim);
  const horas = Number(d?.horasTotais) || 0;
  const dur = horas ? ` (${String(horas).replace('.', ',')}h)` : '';
  if (ini && fim) return `${ini} às ${fim}${dur}`;
  if (ini) return `${ini}${dur}`;
  return horas ? `A definir${dur}` : '';
}

function limparPrefixoLocal(v) {
  return String(v || '')
    .trim()
    .replace(/^(no|na|nos|nas|em|ao|à|às|aos)\s+/i, '');
}

export function montarRegistroPlanilha(d) {
  const contratantes = (d?.contratantes || []).filter((p) => p && (p.nome || p.cpf || p.telefone));
  const nomeCliente = contratantes.map((p) => String(p.nome || '').trim()).filter(Boolean).join(' e ');
  const telefone = contratantes.map((p) => String(p.telefone || '').trim()).filter(Boolean).join(' / ');
  const cpfCnpj = contratantes.map((p) => String(p.cpf || '').trim()).filter(Boolean).join(' / ');

  const mod = MODALIDADES[d?.tipoContrato || 'casamento'] || MODALIDADES.casamento;
  const detalhe = [d?.detalheFesta, d?.detalheCorp, d?.detalheMakingOf].find((v) => String(v || '').trim());

  const localEvento = [d?.localMakingOf, d?.localCerimonia, d?.localFesta, d?.localEventoCorp]
    .map(limparPrefixoLocal)
    .filter(Boolean)
    .join(' / ');

  const notasObs = Object.values(d?.obs || {})
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .join(' | ');

  const partesObs = [`Gerador | ${mod.nome}`];
  if (detalhe) partesObs.push(String(detalhe).trim());
  if (String(d?.inclusosExtras || '').trim()) partesObs.push(`Extras: ${String(d.inclusosExtras).trim()}`);
  if (notasObs) partesObs.push(`Obs.: ${notasObs}`);

  const valor = Number(d?.valorTotal) || 0;
  const recebido = d?.temEntrada && d?.entradaPaga ? (Number(d?.entrada) || 0) : 0;
  const jaPagou = valor > 0 && recebido >= valor;

  return {
    nomeCliente,
    dataAssinatura: String(d?.dataAssinatura || '').trim() || new Date().toISOString().slice(0, 10),
    dataEvento: String(d?.dataEvento || '').trim(),
    horario: formatarHorario(d),
    localEvento,
    telefone,
    cpfCnpj,
    formaPagamento: String(d?.formaEntrada || '').trim() || 'PIX',
    valor,
    recebido,
    jaPagou,
    observacao: partesObs.join(' — '),
  };
}

export async function enviarParaPlanilha(d, cfg, opcoes = {}) {
  const config = cfg || carregarConfigPlanilha();
  const url = String(config.urlWebApp || '').trim();
  if (!urlPlanilhaValida(url)) {
    return { ok: false, mensagem: 'Configure uma URL válida do Apps Script na Etapa 4.' };
  }

  const dados = montarRegistroPlanilha(d);
  if (!dados.nomeCliente) {
    return { ok: false, mensagem: 'Preencha o nome do cliente antes de registrar na planilha.' };
  }

  const payload = Object.assign({ acao: 'planilha' }, dados, {
    chave: String(config.chaveSeguranca || '').trim(),
    permitirDuplicado: Boolean(opcoes.permitirDuplicado),
  });

  // text/plain evita preflight CORS OPTIONS no Google Apps Script Web App.
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  const texto = await resp.text();
  let json;
  try {
    json = JSON.parse(texto);
  } catch (e) {
    throw new Error(`Resposta inesperada da planilha (HTTP ${resp.status}).`);
  }

  if (!resp.ok || !json.ok) {
    return { ok: false, mensagem: json.erro || `Erro HTTP ${resp.status}`, dados };
  }

  return {
    ok: true,
    acao: json.acao,
    linha: json.linha,
    mensagem: json.acao === 'atualizado'
      ? `Linha ${json.linha} atualizada na planilha Serviços - Essencel.`
      : `Registrado na linha ${json.linha} da planilha Serviços - Essencel.`,
    dados,
  };
}

export async function enviarParaAutentiqueEPlanilha(d, opcoes, cfg) {
  const config = cfg || carregarConfigPlanilha();
  const url = String(config.urlWebApp || '').trim();
  if (!urlPlanilhaValida(url)) {
    return {
      ok: false,
      mensagem: 'Configure a URL do Apps Script no painel "Configurar Autentique e Planilha" na Etapa 4.',
    };
  }

  const registrarPlanilha = opcoes?.registrarPlanilha !== false;
  const payload = {
    acao: registrarPlanilha ? 'completo' : 'autentique',
    chave: String(config.chaveSeguranca || '').trim(),
    pdfBase64: opcoes.pdfBase64,
    nomeArquivo: opcoes.nomeArquivo || 'contrato.pdf',
    nomeDocumento: opcoes.nomeDocumento || 'Contrato Story Maker',
    signatarios: opcoes.signatarios || [],
    totalPaginas: opcoes.totalPaginas || 1,
    enviarEmail: Boolean(config.notificarEmailAutentique),
    registroPlanilha: registrarPlanilha ? montarRegistroPlanilha(d) : null,
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  const texto = await resp.text();
  let json;
  try {
    json = JSON.parse(texto);
  } catch (e) {
    throw new Error(`Resposta inesperada do servidor (HTTP ${resp.status}). Verifique se o Apps Script foi atualizado para a versão 2.0.`);
  }

  if (!resp.ok || !json.ok) {
    return {
      ok: false,
      mensagem: json.erro || `Erro HTTP ${resp.status} ao criar contrato no Autentique.`,
    };
  }

  // Compatibilidade caso o Apps Script ainda seja v1 (responde só com linha/acao).
  if (!json.autentique) {
    return {
      ok: false,
      mensagem: 'O seu Apps Script ainda está na versão antiga (só Planilha). Copie o código novo (v2.0) no painel abaixo e atualize a implantação.',
    };
  }

  return {
    ok: true,
    autentique: json.autentique,
    planilha: json.planilha || null,
  };
}

export async function testarConexaoPlanilha(cfg) {
  const config = cfg || carregarConfigPlanilha();
  const urlBase = String(config.urlWebApp || '').trim();
  if (!urlPlanilhaValida(urlBase)) {
    return {
      ok: false,
      planilhaOk: false,
      autentiqueConfigurado: false,
      autentiqueValido: false,
      mensagem: 'Informe uma URL válida terminada em /exec.',
    };
  }

  const url = new URL(urlBase);
  url.searchParams.set('acao', 'testar_autentique');
  if (config.chaveSeguranca) {
    url.searchParams.set('chave', String(config.chaveSeguranca).trim());
  }

  const resp = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
  const json = await resp.json();
  if (!resp.ok || !json.ok) {
    return {
      ok: false,
      planilhaOk: false,
      autentiqueConfigurado: false,
      autentiqueValido: false,
      mensagem: json.erro || `Falha HTTP ${resp.status}`,
    };
  }

  const versao = json.versao || '1.0';
  if (versao === '1.0') {
    return {
      ok: true,
      planilhaOk: true,
      versao,
      autentiqueConfigurado: false,
      autentiqueValido: false,
      mensagem: `Planilha conectada ("${json.aba}", ${json.totalRegistros} registro(s)), mas o Apps Script está na v1.0. Atualize com o código v2.0 para ativar o Autentique.`,
    };
  }

  if (!json.autentiqueConfigurado) {
    return {
      ok: false,
      planilhaOk: true,
      versao,
      autentiqueConfigurado: false,
      autentiqueValido: false,
      mensagem: `Planilha conectada (${json.totalRegistros} registro(s)), porém falta cadastrar AUTENTIQUE_API_KEY nas Propriedades de script do Apps Script.`,
    };
  }

  if (!json.autentiqueValido) {
    return {
      ok: false,
      planilhaOk: true,
      versao,
      autentiqueConfigurado: true,
      autentiqueValido: false,
      mensagem: `Planilha conectada, mas a chave do Autentique falhou: ${json.autentiqueErro || 'verifique o token'}.`,
    };
  }

  const usuario = json.autentiqueUsuario?.name || json.autentiqueUsuario?.email || 'OK';
  return {
    ok: true,
    planilhaOk: true,
    versao,
    autentiqueConfigurado: true,
    autentiqueValido: true,
    mensagem: `Tudo conectado! Planilha "${json.aba}" (${json.totalRegistros} registro(s)) + Autentique (${usuario}).`,
  };
}

export async function carregarCodigoAppsScript() {
  const resp = await fetch('./apps-script/IntegracaoPlanilha.gs', { cache: 'no-store' });
  if (!resp.ok) throw new Error('Não foi possível ler apps-script/IntegracaoPlanilha.gs');
  return resp.text();
}

// ------------------------------------------------ Link Mágico de Ativação (1 toque)

function paraBase64Url(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(b64) {
  const norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function gerarLinkAtivacaoCelular(cfg, contratados) {
  const config = cfg || carregarConfigPlanilha();
  if (!urlPlanilhaValida(config.urlWebApp)) {
    throw new Error('Preencha e salve uma URL válida do Apps Script antes de gerar o link.');
  }

  const payload = {
    u: config.urlWebApp,
    k: config.chaveSeguranca || '',
    e: Boolean(config.notificarEmailAutentique),
    p: config.enviarAoGerarPdf !== false,
  };

  if (Array.isArray(contratados) && contratados.length) {
    payload.c = contratados.map((p) => ({
      nome: p.nome || '',
      nacionalidade: p.nacionalidade || '',
      nascimento: p.nascimento || '',
      cpf: p.cpf || '',
      telefone: p.telefone || '',
      email: p.email || '',
      genero: p.genero || 'm',
    }));
  }

  const encoded = paraBase64Url(JSON.stringify(payload));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#conectar=${encoded}`;
}

export function importarConfiguracaoDoHash() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#conectar=')) return { importado: false };
  try {
    const encoded = hash.slice('#conectar='.length);
    const decoded = JSON.parse(deBase64Url(encoded));
    if (!decoded || !urlPlanilhaValida(decoded.u)) {
      return { importado: false, erro: 'Link de ativação inválido.' };
    }
    const cfg = salvarConfigPlanilha({
      urlWebApp: decoded.u,
      chaveSeguranca: decoded.k || '',
      notificarEmailAutentique: Boolean(decoded.e),
      enviarAoGerarPdf: decoded.p !== false,
    });
    const contratados = Array.isArray(decoded.c) && decoded.c.length ? decoded.c : null;
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    } catch (err) { /* ignora */ }
    return { importado: true, cfg, contratados };
  } catch (err) {
    return { importado: false, erro: 'Não foi possível ler o link de ativação.' };
  }
}
