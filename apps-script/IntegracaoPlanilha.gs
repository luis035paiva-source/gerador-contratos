/**
 * Integração v2.1 — Gerador de Contratos Essencel
 * Conecta o Gerador de Contratos diretamente ao:
 *   1. Autentique API v2 (cria o documento em PDF e devolve links curtos de assinatura)
 *   2. Planilha "Serviços - Essencel" (Google Sheets, aba "Serviços", colunas A:N)
 *
 * SEGURANÇA (recomendado):
 *   Não cole a chave de API do Autentique em código público.
 *   No editor do Apps Script, vá em:
 *     Configurações do projeto (ícone de engrenagem) > Propriedades de script
 *   e adicione:
 *     - Propriedade: AUTENTIQUE_API_KEY   | Valor: <sua chave do Autentique>
 *     - Propriedade: PIN_EQUIPE           | Valor: <opcional: senha curta da equipe>
 *
 * Como implantar/atualizar:
 *   1. Na planilha "Serviços - Essencel", acesse Extensões > Apps Script.
 *   2. Cole este código completo e salve (Ctrl+S).
 *   3. Clique em Implantar > Gerenciar implantações > Editar > Nova versão
 *      (ou Nova implantação > Tipo: App da Web).
 *      - Executar como: Eu
 *      - Quem pode acessar: Qualquer pessoa
 *   4. Copie a URL gerada (/exec) e cole na Etapa 4 do Gerador de Contratos.
 */

const NOME_ABA = 'Serviços';
const AUTENTIQUE_ENDPOINT = 'https://api.autentique.com.br/v2/graphql';

// Fallbacks opcionais (prefira usar Propriedades de script acima!).
const AUTENTIQUE_API_KEY = '';
const CHAVE_SEGURANCA = '';

function getAutentiqueKey() {
  try {
    const prop = PropertiesService.getScriptProperties().getProperty('AUTENTIQUE_API_KEY');
    if (prop && String(prop).trim()) return String(prop).trim();
  } catch (err) { /* ignora */ }
  return String(AUTENTIQUE_API_KEY || '').trim();
}

function getPinEquipe() {
  try {
    const prop = PropertiesService.getScriptProperties().getProperty('PIN_EQUIPE');
    if (prop && String(prop).trim()) return String(prop).trim();
  } catch (err) { /* ignora */ }
  return String(CHAVE_SEGURANCA || '').trim();
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseDataIso(iso) {
  const s = String(iso || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return '';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatarDataChave(valor) {
  if (valor instanceof Date && !isNaN(valor.getTime())) {
    const y = valor.getFullYear();
    const m = String(valor.getMonth() + 1).padStart(2, '0');
    const d = String(valor.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(valor || '').trim();
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return s;
}

function normalizarTexto(v) {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizarDigitos(v) {
  return String(v || '').replace(/\D/g, '');
}

function validarChave(recebida) {
  const pin = getPinEquipe();
  if (!pin) return true;
  return String(recebida || '').trim() === pin;
}

function emailPareceValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

// ============================================================================
// PLANILHA "SERVIÇOS - ESSENCEL"
// ============================================================================

function encontrarPrimeiraLinhaVazia(sheet) {
  const totalLinhas = Math.max(sheet.getLastRow(), 200);
  const valoresColA = sheet.getRange(2, 1, totalLinhas - 1, 1).getValues();
  for (let i = 0; i < valoresColA.length; i++) {
    if (String(valoresColA[i][0] || '').trim() === '') {
      return i + 2;
    }
  }
  return totalLinhas + 1;
}

function buscarLinhaDuplicada(sheet, payload) {
  const ultimaLinha = sheet.getLastRow();
  if (ultimaLinha < 2) return null;

  const alvoNome = normalizarTexto(payload.nomeCliente);
  const alvoDoc = normalizarDigitos(payload.cpfCnpj);
  const alvoEvento = String(payload.dataEvento || '').trim();
  const alvoValor = Number(payload.valor) || 0;

  const linhas = sheet.getRange(2, 1, ultimaLinha - 1, 9).getValues();
  for (let i = 0; i < linhas.length; i++) {
    const nome = linhas[i][0];
    const dataEv = linhas[i][2];
    const doc = linhas[i][6];
    const val = linhas[i][8];
    if (!String(nome || '').trim()) continue;
    const mesmoNome = normalizarTexto(nome) === alvoNome;
    const mesmoDoc = !alvoDoc || !normalizarDigitos(doc) || normalizarDigitos(doc) === alvoDoc;
    const mesmaData = formatarDataChave(dataEv) === alvoEvento;
    const mesmoValor = Math.abs((Number(val) || 0) - alvoValor) < 0.01;
    if (mesmoNome && mesmoDoc && mesmaData && mesmoValor) {
      return i + 2;
    }
  }
  return null;
}

function registrarNaPlanilha(payload) {
  const nomeCliente = String(payload.nomeCliente || '').trim();
  if (!nomeCliente) {
    return { ok: false, erro: 'Nome do cliente é obrigatório.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(NOME_ABA);
  if (!sheet) {
    return { ok: false, erro: `Aba "${NOME_ABA}" não encontrada.` };
  }

  const dataAssinatura = parseDataIso(payload.dataAssinatura) || new Date();
  const dataEvento = parseDataIso(payload.dataEvento);
  const horario = String(payload.horario || '').trim();
  const localEvento = String(payload.localEvento || '').trim();
  const telefone = String(payload.telefone || '').trim();
  const cpfCnpj = String(payload.cpfCnpj || '').trim();
  const formaPagamento = String(payload.formaPagamento || '').trim() || 'PIX';
  const valor = Number(payload.valor) || 0;
  const recebido = Number(payload.recebido) || 0;
  const jaPagou = Boolean(payload.jaPagou) || (valor > 0 && recebido >= valor);
  const observacao = String(payload.observacao || '').trim();

  let linha = !payload.permitirDuplicado ? buscarLinhaDuplicada(sheet, payload) : null;
  const acao = linha ? 'atualizado' : 'criado';
  if (!linha) {
    linha = encontrarPrimeiraLinhaVazia(sheet);
  }

  sheet.getRange(linha, 1, 1, 10).setValues([[
    nomeCliente,
    dataAssinatura,
    dataEvento,
    horario,
    localEvento,
    telefone,
    cpfCnpj,
    formaPagamento,
    valor,
    recebido,
  ]]);

  const cellCheck = sheet.getRange(linha, 12);
  cellCheck.insertCheckboxes();
  cellCheck.setValue(jaPagou);

  if (observacao) {
    sheet.getRange(linha, 14).setValue(observacao);
  }

  sheet.getRange(linha, 2, 1, 2).setNumberFormat('dd/MM/yyyy');
  sheet.getRange(linha, 4).setNumberFormat('@');
  sheet.getRange(linha, 6, 1, 2).setNumberFormat('@');
  sheet.getRange(linha, 9, 1, 2).setNumberFormat('"R$ "#,##0.00');

  // Preserva fórmulas já existentes em K e M; preenche apenas se a linha estiver vazia.
  if (!sheet.getRange(linha, 11).getFormula()) {
    sheet.getRange(linha, 11).setFormula(`=IF(AND(I${linha}="",J${linha}=""),"",IF(L${linha}=TRUE,0,I${linha}-J${linha}))`);
    sheet.getRange(linha, 11).setNumberFormat('"R$ "#,##0.00');
  }
  if (!sheet.getRange(linha, 13).getFormula()) {
    sheet.getRange(linha, 13).setFormula(`=IF(I${linha}="","",IF(OR(L${linha}=TRUE,K${linha}<=0),"Pago",IF(J${linha}>0,"Parcial","Pendente")))`);
  }

  return {
    ok: true,
    acao,
    linha,
    cliente: nomeCliente,
    valor,
    recebido,
    jaPagou,
    aPagar: jaPagou ? 0 : Math.max(0, valor - recebido),
  };
}

/**
 * Sincronização bidirecional na edição manual da planilha:
 * - Marcar "Já Pagou?" (col L) preenche Recebido (col J) com Valor (col I).
 * - Desmarcar "Já Pagou?" quando estava quitado zera Recebido (col J).
 * - Alterar Recebido (col J) ou Valor (col I) atualiza a checkbox (col L).
 */
function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== NOME_ABA) return;
  if (e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();
  if (row < 2) return;

  if (col === 12) {
    const valor = Number(sheet.getRange(row, 9).getValue()) || 0;
    const marcado = e.range.getValue() === true;
    const cellRecebido = sheet.getRange(row, 10);
    const recebidoAtual = Number(cellRecebido.getValue()) || 0;
    if (marcado && valor > 0) {
      cellRecebido.setValue(valor);
    } else if (!marcado && valor > 0 && recebidoAtual >= valor) {
      cellRecebido.setValue(0);
    }
  } else if (col === 9 || col === 10) {
    const valor = Number(sheet.getRange(row, 9).getValue()) || 0;
    const recebido = Number(sheet.getRange(row, 10).getValue()) || 0;
    const cellCheck = sheet.getRange(row, 12);
    if (valor > 0) {
      cellCheck.setValue(recebido >= valor);
    }
  }
}

// ============================================================================
// AUTENTIQUE API v2 (GraphQL)
// ============================================================================

function graphqlAutentiqueJson(apiKey, query, variables) {
  const resp = UrlFetchApp.fetch(AUTENTIQUE_ENDPOINT, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${apiKey}` },
    payload: JSON.stringify({ query, variables: variables || {} }),
    muteHttpExceptions: true,
  });

  const code = resp.getResponseCode();
  const texto = resp.getContentText();
  let json;
  try {
    json = JSON.parse(texto);
  } catch (err) {
    throw new Error(`Autentique retornou resposta inválida (HTTP ${code}).`);
  }

  if (code < 200 || code >= 300) {
    const msgErro = (json.errors && json.errors[0] && json.errors[0].message)
      || json.message
      || `HTTP ${code}`;
    throw new Error(`Erro Autentique: ${msgErro}`);
  }
  if (json.errors && json.errors.length) {
    throw new Error(`Erro Autentique: ${json.errors[0].message || JSON.stringify(json.errors[0])}`);
  }
  return json.data;
}

function testarTokenAutentique(apiKey) {
  try {
    const data = graphqlAutentiqueJson(apiKey, 'query { me { id name email } }');
    return {
      valido: true,
      usuario: data && data.me ? { name: data.me.name, email: data.me.email } : null,
      erro: '',
    };
  } catch (err) {
    return {
      valido: false,
      usuario: null,
      erro: String(err && err.message ? err.message : err),
    };
  }
}

function gerarLinkAssinaturaAutentique(apiKey, publicId) {
  const idLimpo = String(publicId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!idLimpo) return '';
  const query = `mutation { createLinkToSignature(public_id: "${idLimpo}") { short_link } }`;
  const data = graphqlAutentiqueJson(apiKey, query);
  return (data && data.createLinkToSignature && data.createLinkToSignature.short_link) || '';
}

function criarDocumentoAutentique(apiKey, opts) {
  const pdfBase64 = String(opts.pdfBase64 || '')
    .replace(/^data:application\/pdf[^,]*,/, '')
    .replace(/\s+/g, '');
  if (!pdfBase64) {
    throw new Error('O PDF em base64 não foi enviado para o Autentique.');
  }

  const signatariosReq = Array.isArray(opts.signatarios)
    ? opts.signatarios.filter((s) => s && String(s.nome || '').trim())
    : [];
  if (!signatariosReq.length) {
    throw new Error('Informe ao menos um signatário para criar o link no Autentique.');
  }

  const enviarEmail = opts.enviarEmail === true;
  const nomeArquivo = String(opts.nomeArquivo || 'contrato.pdf').trim() || 'contrato.pdf';
  const nomeDocumento = String(opts.nomeDocumento || nomeArquivo.replace(/\.pdf$/i, '')).trim();

  const bytes = Utilities.base64Decode(pdfBase64);
  const pdfBlob = Utilities.newBlob(bytes, 'application/pdf', nomeArquivo);

  // Por padrão enviamos apenas `name` + `action: 'SIGN'` para que o Autentique
  // gere links diretos (`short_link`) na hora sem depender de e-mail válido.
  const signersInput = signatariosReq.map((s, idx) => {
    const item = {
      name: String(s.nome).trim(),
      action: 'SIGN',
    };
    if (enviarEmail && emailPareceValido(s.email)) {
      item.email = String(s.email).trim();
    }
    if (Array.isArray(s.positions) && s.positions.length) {
      item.positions = s.positions.map((pos) => ({
        x: String(pos.x),
        y: String(pos.y),
        z: Math.max(1, parseInt(pos.z, 10) || 1),
        element: String(pos.element || 'SIGNATURE'),
      }));
    } else {
      item.positions = [{
        x: '9.5',
        y: String(Math.min(86, 60 + idx * 10).toFixed(1)),
        z: Math.max(1, parseInt(opts.totalPaginas, 10) || 1),
        element: 'SIGNATURE',
      }];
    }
    return item;
  });

  const operations = {
    query: `mutation CreateDocumentMutation($document: DocumentInput!, $signers: [SignerInput!]!, $file: Upload!) {
      createDocument(document: $document, signers: $signers, file: $file) {
        id
        name
        created_at
        signatures {
          public_id
          name
          email
          action {
            name
          }
          link {
            short_link
          }
        }
      }
    }`,
    variables: {
      document: {
        name: nomeDocumento,
        refusable: true,
        sortable: false,
      },
      signers: signersInput,
      file: null,
    },
  };

  // IMPORTANTE: NÃO defina Content-Type manualmente nos headers para que o
  // UrlFetchApp gere automaticamente o boundary correto do multipart/form-data.
  const resp = UrlFetchApp.fetch(AUTENTIQUE_ENDPOINT, {
    method: 'post',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    payload: {
      operations: JSON.stringify(operations),
      map: JSON.stringify({ '0': ['variables.file'] }),
      '0': pdfBlob,
    },
    muteHttpExceptions: true,
  });

  const code = resp.getResponseCode();
  const texto = resp.getContentText();
  let json;
  try {
    json = JSON.parse(texto);
  } catch (err) {
    throw new Error(`Autentique retornou resposta inválida ao criar documento (HTTP ${code}).`);
  }

  if (code < 200 || code >= 300) {
    const msgErro = (json.errors && json.errors[0] && json.errors[0].message)
      || json.message
      || `HTTP ${code}`;
    throw new Error(`Erro ao criar contrato no Autentique: ${msgErro}`);
  }
  if (json.errors && json.errors.length) {
    throw new Error(`Erro ao criar contrato no Autentique: ${json.errors[0].message || JSON.stringify(json.errors[0])}`);
  }

  const doc = json.data && json.data.createDocument;
  if (!doc || !doc.id) {
    throw new Error('O Autentique não retornou o ID do documento criado.');
  }

  // Autentique sempre inclui o dono do documento no índice 0 com `name: null`
  // e sem `action` — filtramos apenas signatários reais (com ação/nome).
  const assinaturasBrutas = Array.isArray(doc.signatures) ? doc.signatures : [];
  const assinaturasElegiveis = assinaturasBrutas.filter((s) => {
    if (!s) return false;
    const temAcao = Boolean(s.action && s.action.name);
    const temNome = Boolean(s.name && String(s.name).trim());
    return temAcao || temNome;
  });
  const pool = assinaturasElegiveis.length ? assinaturasElegiveis : assinaturasBrutas;
  const usadas = {};

  const signatariosRetorno = signatariosReq.map((req) => {
    const nomeReq = normalizarTexto(req.nome);
    const emailReq = normalizarTexto(req.email);
    let sig = null;

    // 1. Correspondência exata por nome
    if (nomeReq) {
      for (let j = 0; j < pool.length; j++) {
        if (usadas[j]) continue;
        if (normalizarTexto(pool[j].name) === nomeReq) {
          sig = pool[j];
          usadas[j] = true;
          break;
        }
      }
    }
    // 2. Correspondência por e-mail
    if (!sig && emailReq) {
      for (let j = 0; j < pool.length; j++) {
        if (usadas[j]) continue;
        if (normalizarTexto(pool[j].email) === emailReq) {
          sig = pool[j];
          usadas[j] = true;
          break;
        }
      }
    }
    // 3. Fallback: primeira assinatura elegível ainda não usada
    if (!sig) {
      for (let j = 0; j < pool.length; j++) {
        if (!usadas[j]) {
          sig = pool[j];
          usadas[j] = true;
          break;
        }
      }
    }

    const publicId = sig && sig.public_id ? String(sig.public_id) : '';
    let shortLink = (sig && sig.link && sig.link.short_link) ? String(sig.link.short_link) : '';

    // Garante short_link para 100% dos signatários (inclusive quando enviado por e-mail).
    if (!shortLink && publicId) {
      try {
        shortLink = gerarLinkAssinaturaAutentique(apiKey, publicId);
      } catch (err) {
        shortLink = '';
      }
    }

    return {
      papel: req.papel || 'contratante',
      nome: req.nome,
      telefone: req.telefone || '',
      email: req.email || '',
      publicId,
      shortLink,
    };
  });

  return {
    ok: true,
    documentId: String(doc.id),
    nomeDocumento: doc.name || nomeDocumento,
    signatarios: signatariosRetorno,
  };
}

// ============================================================================
// ENDPOINTS WEB APP (doGet / doPost)
// ============================================================================

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!validarChave(params.chave)) {
      return jsonResponse({ ok: false, erro: 'PIN de segurança inválido.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(NOME_ABA);
    if (!sheet) {
      return jsonResponse({ ok: false, erro: `Aba "${NOME_ABA}" não encontrada.` });
    }

    const ultimaLinha = Math.max(sheet.getLastRow(), 2);
    const colA = sheet.getRange(2, 1, ultimaLinha - 1, 1).getValues();
    const totalRegistros = colA.filter((r) => String(r[0] || '').trim() !== '').length;

    const apiKey = getAutentiqueKey();
    const resposta = {
      ok: true,
      versao: '2.1',
      planilha: ss.getName(),
      aba: NOME_ABA,
      totalRegistros,
      autentiqueConfigurado: Boolean(apiKey),
    };

    if (params.acao === 'testar_autentique' && apiKey) {
      const teste = testarTokenAutentique(apiKey);
      resposta.autentiqueValido = teste.valido;
      resposta.autentiqueUsuario = teste.usuario;
      if (!teste.valido) resposta.autentiqueErro = teste.erro;
    }

    return jsonResponse(resposta);
  } catch (err) {
    return jsonResponse({ ok: false, erro: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    const bruto = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(bruto);

    if (!validarChave(payload.chave)) {
      return jsonResponse({ ok: false, erro: 'PIN de segurança inválido.' });
    }

    const acao = String(payload.acao || 'planilha').trim();

    if (acao === 'autentique' || acao === 'completo') {
      const apiKey = getAutentiqueKey();
      if (!apiKey) {
        return jsonResponse({
          ok: false,
          erro: 'Chave do Autentique não configurada. No Apps Script, abra Configurações do projeto → Propriedades de script e adicione AUTENTIQUE_API_KEY.',
        });
      }

      const autentiqueRes = criarDocumentoAutentique(apiKey, payload);
      let planilhaRes = null;

      if (acao === 'completo' && payload.registroPlanilha) {
        try {
          const reg = Object.assign({}, payload.registroPlanilha);
          const obsAtual = String(reg.observacao || '').trim();
          const tag = `Autentique: ${autentiqueRes.documentId}`;
          if (obsAtual.indexOf(autentiqueRes.documentId) === -1) {
            reg.observacao = obsAtual ? `${obsAtual} | ${tag}` : tag;
          }
          planilhaRes = registrarNaPlanilha(reg);
        } catch (errPlan) {
          planilhaRes = {
            ok: false,
            erro: String(errPlan && errPlan.message ? errPlan.message : errPlan),
          };
        }
      }

      return jsonResponse({
        ok: true,
        autentique: autentiqueRes,
        planilha: planilhaRes,
      });
    }

    // Padrão v1: apenas registrar na planilha
    return jsonResponse(registrarNaPlanilha(payload));
  } catch (err) {
    return jsonResponse({ ok: false, erro: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
