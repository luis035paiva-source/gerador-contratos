// Renderização do contrato em PDF com jsPDF.
// Suporta texto justificado, negrito inline via **texto** e quebra de página
// automática com cabeçalho e numeração.

const MARGEM_ESQ = 20;
const MARGEM_DIR = 20;
const MARGEM_TOPO = 18;
const MARGEM_BASE = 18;
const FONTE = 'helvetica';

function parseRuns(texto) {
  const runs = [];
  const partes = String(texto).split('**');
  partes.forEach((parte, i) => {
    if (parte) runs.push({ texto: parte, negrito: i % 2 === 1 });
  });
  return runs;
}

// Quebra os runs em palavras mantendo o estilo de cada uma.
function tokenizar(runs) {
  const tokens = [];
  runs.forEach((r) => {
    r.texto.split(/(\s+)/).forEach((pedaco) => {
      if (!pedaco) return;
      if (/^\s+$/.test(pedaco)) {
        tokens.push({ espaco: true });
      } else {
        tokens.push({ texto: pedaco, negrito: r.negrito });
      }
    });
  });
  return tokens;
}

function larguraToken(doc, tok, tamanho) {
  doc.setFont(FONTE, tok.negrito ? 'bold' : 'normal');
  doc.setFontSize(tamanho);
  // jsPDF.getTextWidth() desconta kerning que doc.text() não aplica ao renderizar
  // fontes padrão (Helvetica), fazendo palavras com A/V/Y/T encostarem na seguinte.
  const widths = doc.getCharWidthsArray(tok.texto, { doKerning: false });
  let sum = 0;
  for (let i = 0; i < widths.length; i++) sum += widths[i];
  return (sum * tamanho) / doc.internal.scaleFactor;
}

function larguraEspaco(doc, tamanho) {
  doc.setFont(FONTE, 'normal');
  doc.setFontSize(tamanho);
  return doc.getTextWidth(' ');
}

function quebrarLinhas(doc, tokens, largura, tamanho) {
  const espacoW = larguraEspaco(doc, tamanho);
  const linhas = [];
  let atual = [];
  let larg = 0;
  let espacoPendente = false;

  tokens.forEach((tok) => {
    if (tok.espaco) {
      if (atual.length) espacoPendente = true;
      return;
    }
    const w = larguraToken(doc, tok, tamanho);
    const acrescimo = (espacoPendente ? espacoW : 0) + w;
    if (atual.length && larg + acrescimo > largura) {
      linhas.push({ tokens: atual });
      atual = [Object.assign({}, tok, { w })];
      larg = w;
      espacoPendente = false;
      return;
    }
    if (espacoPendente) {
      atual.push({ espaco: true, w: espacoW });
      larg += espacoW;
      espacoPendente = false;
    }
    atual.push(Object.assign({}, tok, { w }));
    larg += w;
  });

  if (atual.length) linhas.push({ tokens: atual });
  return linhas;
}

// Recalcula largura considerando espaços (o loop acima soma apenas palavras).
function medirLinha(linha) {
  return linha.tokens.reduce((s, t) => s + t.w, 0);
}

export function gerarPdf(blocos, opcoes) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const larguraPagina = doc.internal.pageSize.getWidth();
  const alturaPagina = doc.internal.pageSize.getHeight();
  const larguraUtil = larguraPagina - MARGEM_ESQ - MARGEM_DIR;

  const cabecalho = opcoes.cabecalho || '';
  const tamanhoBase = opcoes.tamanho || 10;
  const entrelinha = tamanhoBase * 0.52; // mm por linha

  let pagina = 1;
  let y = 0;
  const assinaturasPosicoes = [];

  function desenharCabecalho() {
    doc.setFont(FONTE, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(90);
    // Reduz o cabeçalho quando o título é longo, para não invadir a numeração.
    const espacoCabecalho = larguraUtil - 22;
    let tamanhoCabecalho = 8.5;
    while (doc.getTextWidth(cabecalho) > espacoCabecalho && tamanhoCabecalho > 6) {
      tamanhoCabecalho -= 0.5;
      doc.setFontSize(tamanhoCabecalho);
    }
    doc.text(cabecalho, MARGEM_ESQ, 12);
    doc.setFont(FONTE, 'normal');
    doc.setFontSize(8.5);
    doc.text(`Página ${pagina}`, larguraPagina - MARGEM_DIR, 12, { align: 'right' });
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(MARGEM_ESQ, 14, larguraPagina - MARGEM_DIR, 14);
    doc.setTextColor(0);
    y = MARGEM_TOPO + 4;
  }

  function novaPagina() {
    doc.addPage();
    pagina += 1;
    desenharCabecalho();
  }

  function garantirEspaco(altura) {
    if (y + altura > alturaPagina - MARGEM_BASE) novaPagina();
  }

  function escreverLinha(linha, x, tamanho, justificar, larguraAlvo) {
    let cursor = x;
    let espacoExtra = 0;
    if (justificar) {
      const nEspacos = linha.tokens.filter((t) => t.espaco).length;
      const largAtual = medirLinha(linha);
      if (nEspacos > 0 && largAtual < larguraAlvo) {
        espacoExtra = (larguraAlvo - largAtual) / nEspacos;
      }
    }
    linha.tokens.forEach((tok) => {
      if (tok.espaco) {
        cursor += tok.w + espacoExtra;
        return;
      }
      doc.setFont(FONTE, tok.negrito ? 'bold' : 'normal');
      doc.setFontSize(tamanho);
      doc.text(tok.texto, cursor, y);
      cursor += tok.w;
    });
  }

  function paragrafo(texto, opts) {
    const o = Object.assign({ tamanho: tamanhoBase, justificar: true, alinhamento: 'left', negrito: false, espacoDepois: 1.8 }, opts);
    const partes = String(texto).split('\n');
    partes.forEach((parte) => {
      const runs = parseRuns(o.negrito ? `**${parte}**` : parte);
      const tokens = tokenizar(runs);
      const linhas = quebrarLinhas(doc, tokens, larguraUtil, o.tamanho);
      linhas.forEach((linha, i) => {
        garantirEspaco(entrelinha);
        const ultima = i === linhas.length - 1;
        let x = MARGEM_ESQ;
        if (o.alinhamento === 'center') {
          x = MARGEM_ESQ + (larguraUtil - medirLinha(linha)) / 2;
        }
        escreverLinha(linha, x, o.tamanho, o.justificar && !ultima && o.alinhamento === 'left', larguraUtil);
        y += entrelinha;
      });
    });
    y += o.espacoDepois;
  }

  desenharCabecalho();

  blocos.forEach((bloco) => {
    switch (bloco.t) {
      case 'titulo':
        garantirEspaco(20);
        paragrafo(bloco.x, { tamanho: 13, negrito: true, justificar: false, alinhamento: 'center', espacoDepois: 4 });
        break;
      case 'secao':
        garantirEspaco(entrelinha * 3);
        y += 2.5;
        paragrafo(bloco.x, { tamanho: 10.5, negrito: true, justificar: false, espacoDepois: 2.2 });
        break;
      case 'rotulo':
        garantirEspaco(entrelinha * 2);
        y += 1;
        paragrafo(bloco.x, { tamanho: 9.5, negrito: true, justificar: false, espacoDepois: 1.2 });
        break;
      case 'p':
        paragrafo(bloco.x, { espacoDepois: bloco.compacto ? 0.8 : 2.2 });
        break;
      case 'espaco':
        y += 3;
        break;
      case 'assinatura': {
        garantirEspaco(28);
        y += 16;
        const xPct = Math.max(5, Math.min(70, (MARGEM_ESQ / larguraPagina) * 100));
        const yPct = Math.max(4, Math.min(90, ((y - 13) / alturaPagina) * 100));
        assinaturasPosicoes.push({
          nome: String(bloco.x || ''),
          sub: String(bloco.sub || ''),
          x: xPct.toFixed(1),
          y: yPct.toFixed(1),
          z: pagina,
        });
        doc.setDrawColor(0);
        doc.setLineWidth(0.3);
        const larguraLinha = Math.min(110, larguraUtil);
        doc.line(MARGEM_ESQ, y, MARGEM_ESQ + larguraLinha, y);
        y += 4.5;
        paragrafo(`${bloco.x} - ${bloco.sub}`, { tamanho: 9.5, negrito: true, justificar: false, espacoDepois: 3.5 });
        break;
      }
    }
  });

  doc.__assinaturasPosicoes = assinaturasPosicoes;
  return doc;
}

// Retorna as posições exatas (em %) das linhas de assinatura para o Autentique.
export function obterPosicoesAssinatura(doc) {
  return Array.isArray(doc?.__assinaturasPosicoes) ? doc.__assinaturasPosicoes : [];
}

// Extrai o PDF em base64 puro (sem prefixo data:...) para envio ao Autentique.
export function gerarPdfBase64(doc) {
  const dataUri = doc.output('datauristring');
  const idx = dataUri.indexOf(',');
  return idx >= 0 ? dataUri.slice(idx + 1) : dataUri;
}
