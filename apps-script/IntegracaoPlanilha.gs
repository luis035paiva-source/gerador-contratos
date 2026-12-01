/**
 * Integração direta entre o Gerador de Contratos (Essencel) e a planilha
 * "Serviços - Essencel" (Google Sheets).
 *
 * Colunas da aba "Serviços" (A:N):
 * A: Nome do Cliente | B: Data da Assinatura | C: Data do Evento | D: Horário |
 * E: Local do Evento | F: Telefone | G: CPF/CNPJ | H: Forma de Pagamento |
 * I: Valor (R$) | J: Recebido (R$) | K: A Pagar (R$) | L: Já Pagou? (checkbox) |
 * M: Status Pagamento | N: Observação/Preferências
 *
 * Como implantar:
 * 1. Na planilha, acesse Extensões > Apps Script.
 * 2. Cole este código e salve (Ctrl+S).
 * 3. Clique em Implantar > Nova implantação > Tipo: App da Web.
 *    - Executar como: Eu
 *    - Quem pode acessar: Qualquer pessoa
 * 4. Copie a URL gerada (/exec) e cole na Etapa 6 do Gerador de Contratos.
 */

const NOME_ABA = 'Serviços';
const CHAVE_SEGURANCA = ''; // Opcional: defina uma senha curta se quiser restringir envios.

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
  if (!CHAVE_SEGURANCA) return true;
  return String(recebida || '') === CHAVE_SEGURANCA;
}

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

function doGet(e) {
  try {
    const chave = e && e.parameter ? e.parameter.chave : '';
    if (!validarChave(chave)) {
      return jsonResponse({ ok: false, erro: 'Chave de segurança inválida.' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(NOME_ABA);
    if (!sheet) {
      return jsonResponse({ ok: false, erro: `Aba "${NOME_ABA}" não encontrada.` });
    }
    const ultimaLinha = Math.max(sheet.getLastRow(), 2);
    const colA = sheet.getRange(2, 1, ultimaLinha - 1, 1).getValues();
    const totalRegistros = colA.filter((r) => String(r[0] || '').trim() !== '').length;
    return jsonResponse({
      ok: true,
      planilha: ss.getName(),
      aba: NOME_ABA,
      totalRegistros,
    });
  } catch (err) {
    return jsonResponse({ ok: false, erro: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    const bruto = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(bruto);

    if (!validarChave(payload.chave)) {
      return jsonResponse({ ok: false, erro: 'Chave de segurança inválida.' });
    }

    const nomeCliente = String(payload.nomeCliente || '').trim();
    if (!nomeCliente) {
      return jsonResponse({ ok: false, erro: 'Nome do cliente é obrigatório.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(NOME_ABA);
    if (!sheet) {
      return jsonResponse({ ok: false, erro: `Aba "${NOME_ABA}" não encontrada.` });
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

    // Preserva fórmulas já existentes em K e M; preenche apenas se a linha estiver além do modelo (linha > 200).
    if (!sheet.getRange(linha, 11).getFormula()) {
      sheet.getRange(linha, 11).setFormula(`=IF(AND(I${linha}="",J${linha}=""),"",IF(L${linha}=TRUE,0,I${linha}-J${linha}))`);
      sheet.getRange(linha, 11).setNumberFormat('"R$ "#,##0.00');
    }
    if (!sheet.getRange(linha, 13).getFormula()) {
      sheet.getRange(linha, 13).setFormula(`=IF(I${linha}="","",IF(OR(L${linha}=TRUE,K${linha}<=0),"Pago",IF(J${linha}>0,"Parcial","Pendente")))`);
    }

    return jsonResponse({
      ok: true,
      acao,
      linha,
      cliente: nomeCliente,
      valor,
      recebido,
      jaPagou,
      aPagar: jaPagou ? 0 : Math.max(0, valor - recebido),
    });
  } catch (err) {
    return jsonResponse({ ok: false, erro: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}
