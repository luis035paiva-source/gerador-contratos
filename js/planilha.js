// Integração do Gerador de Contratos com a planilha "Serviços - Essencel"
// via Google Apps Script Web App (sem backend nem exposição de credenciais OAuth).

import { MODALIDADES } from './regras.js?v=6';

export const PLANILHA_URL_OFICIAL = 'https://docs.google.com/spreadsheets/d/1GyDgEjisF0C_HRsIbfTwyLWa1eIT5gc5hXEmn9pQffU/edit';
const CHAVE_CONFIG_PLANILHA = 'gerador-contratos:planilha:v1';

const CONFIG_PADRAO = {
  urlWebApp: '',
  chaveSeguranca: '',
  enviarAoGerarPdf: true,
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
    .replace(/^(no|na|nos|nas|em)\s+/i, '');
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
    return { ok: false, mensagem: 'Configure uma URL válida de Web App do Apps Script na Etapa 6.' };
  }

  const dados = montarRegistroPlanilha(d);
  if (!dados.nomeCliente) {
    return { ok: false, mensagem: 'Preencha o nome do cliente antes de registrar na planilha.' };
  }

  const payload = Object.assign({}, dados, {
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

export async function testarConexaoPlanilha(cfg) {
  const config = cfg || carregarConfigPlanilha();
  const urlBase = String(config.urlWebApp || '').trim();
  if (!urlPlanilhaValida(urlBase)) {
    return { ok: false, mensagem: 'Informe uma URL válida terminada em /exec.' };
  }

  const url = new URL(urlBase);
  if (config.chaveSeguranca) {
    url.searchParams.set('chave', String(config.chaveSeguranca).trim());
  }

  const resp = await fetch(url.toString(), { method: 'GET', redirect: 'follow' });
  const json = await resp.json();
  if (!resp.ok || !json.ok) {
    return { ok: false, mensagem: json.erro || `Falha HTTP ${resp.status}` };
  }
  return {
    ok: true,
    mensagem: `Conectado à aba "${json.aba}" de "${json.planilha}" (${json.totalRegistros} registro(s)).`,
  };
}

export async function carregarCodigoAppsScript() {
  const resp = await fetch('./apps-script/IntegracaoPlanilha.gs', { cache: 'no-store' });
  if (!resp.ok) throw new Error('Não foi possível ler apps-script/IntegracaoPlanilha.gs');
  return resp.text();
}
