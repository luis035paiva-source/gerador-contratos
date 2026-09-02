// Conversão de números para extenso (pt-BR) e utilidades de formatação.

const UNIDADES = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove'];
const DEZ_A_DEZENOVE = ['dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

function trioPorExtenso(n) {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const d = Math.floor((n % 100) / 10);
  const u = n % 10;
  const partes = [];
  if (c) partes.push(CENTENAS[c]);
  if (d === 1) {
    partes.push(DEZ_A_DEZENOVE[u]);
  } else {
    if (d) partes.push(DEZENAS[d]);
    if (u) partes.push(UNIDADES[u]);
  }
  return partes.join(' e ');
}

export function numeroPorExtenso(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'zero';

  const escalas = [
    { div: 1e9, sing: 'bilhão', plur: 'bilhões' },
    { div: 1e6, sing: 'milhão', plur: 'milhões' },
    { div: 1e3, sing: 'mil', plur: 'mil' },
    { div: 1, sing: '', plur: '' },
  ];

  const partes = [];
  let resto = n;
  for (const esc of escalas) {
    const q = Math.floor(resto / esc.div);
    resto = resto % esc.div;
    if (!q) continue;
    if (esc.div === 1) {
      partes.push(trioPorExtenso(q));
    } else if (esc.div === 1e3) {
      partes.push((q === 1 ? '' : trioPorExtenso(q) + ' ') + 'mil');
    } else {
      partes.push(trioPorExtenso(q) + ' ' + (q === 1 ? esc.sing : esc.plur));
    }
  }

  if (partes.length === 1) return partes[0];
  const ultimo = partes.pop();
  const ligacao = (resto > 0 && resto < 100) || (n % 1000 === 0 && n % 1e6 !== 0) ? ' e ' : ', ';
  return partes.join(', ') + ligacao + ultimo;
}

export function valorPorExtenso(valor) {
  const v = Math.round((Number(valor) || 0) * 100) / 100;
  const inteiro = Math.floor(v);
  const centavos = Math.round((v - inteiro) * 100);
  let txt = '';
  if (inteiro > 0 || centavos === 0) {
    txt = numeroPorExtenso(inteiro) + (inteiro === 1 ? ' real' : ' reais');
  }
  if (centavos > 0) {
    const c = numeroPorExtenso(centavos) + (centavos === 1 ? ' centavo' : ' centavos');
    txt = txt ? txt + ' e ' + c : c;
  }
  return txt;
}

export function formatarMoeda(valor) {
  return (Number(valor) || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

export function moedaComExtenso(valor) {
  return `${formatarMoeda(valor)} (${valorPorExtenso(valor)})`;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// Recebe "2026-10-10" e devolve "10 de outubro de 2026".
export function dataPorExtenso(iso) {
  if (!iso) return '';
  const [a, m, d] = String(iso).split('-').map(Number);
  if (!a || !m || !d) return String(iso);
  return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`;
}

export function dataCurta(iso) {
  if (!iso) return '';
  const [a, m, d] = String(iso).split('-');
  if (!a || !m || !d) return String(iso);
  return `${d}/${m}/${a}`;
}

// 6 -> "6 (seis)"
export function numComExtenso(n, sufSingular, sufPlural) {
  const v = Number(n) || 0;
  const base = `${v} (${numeroPorExtenso(v)})`;
  if (!sufSingular) return base;
  return `${base} ${v === 1 ? sufSingular : (sufPlural || sufSingular)}`;
}

// "10:00" -> "10h00"
export function formatarHora(h) {
  if (!h) return '';
  return String(h).replace(':', 'h');
}
