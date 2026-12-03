// Aritmética exata com frações de inteiros (BigInt). Nenhuma conta usa ponto flutuante.
// Regra C7: decimal exata. Regra C8: arredondamento só na exibição, metade para longe do zero.

const abs = (a) => (a < 0n ? -a : a);

function mdc(a, b) {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

const NUMERO = /^-?\d+(\.\d+)?$/;

export class Q {
  constructor(n, d = 1n) {
    if (d === 0n) throw new RangeError("divisão por zero");
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = mdc(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
    Object.freeze(this);
  }

  /** Aceita Q, BigInt, inteiro ou texto decimal ("10.1052"). */
  static de(x) {
    if (x instanceof Q) return x;
    if (typeof x === "bigint") return new Q(x);
    if (typeof x === "number") {
      if (!Number.isInteger(x)) throw new TypeError(`use texto para decimais: ${x}`);
      return new Q(BigInt(x));
    }
    const s = String(x).trim();
    if (!NUMERO.test(s)) throw new TypeError(`número inválido: "${s}"`);
    const neg = s.startsWith("-");
    const [inteira, frac = ""] = (neg ? s.slice(1) : s).split(".");
    const n = BigInt(inteira + frac);
    return new Q(neg ? -n : n, 10n ** BigInt(frac.length));
  }

  static ehNumero(s) {
    return s !== undefined && s !== null && NUMERO.test(String(s).trim());
  }

  add(o) { o = Q.de(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Q.de(o); return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Q.de(o); return new Q(this.n * o.n, this.d * o.d); }
  div(o) { o = Q.de(o); return new Q(this.n * o.d, this.d * o.n); }
  neg() { return new Q(-this.n, this.d); }
  abs() { return new Q(abs(this.n), this.d); }
  sinal() { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; }
  cmp(o) { o = Q.de(o); const x = this.n * o.d - o.n * this.d; return x > 0n ? 1 : x < 0n ? -1 : 0; }
  eq(o) { return this.cmp(o) === 0; }
  lt(o) { return this.cmp(o) < 0; }
  gt(o) { return this.cmp(o) > 0; }
  ehZero() { return this.n === 0n; }

  /** Arredonda para `casas` decimais, metade para longe do zero. */
  arred(casas = 2) {
    const f = 10n ** BigInt(casas);
    const num = this.n * f;
    let q = num / this.d; // trunca em direção a zero
    const r = num % this.d;
    if (abs(r) * 2n >= this.d) q += num < 0n ? -1n : 1n;
    return new Q(q, f);
  }

  /** Texto com casas fixas e ponto decimal, ex.: "-1234.50". */
  fixo(casas = 2) {
    const v = this.arred(casas);
    const f = 10n ** BigInt(casas);
    let n = v.n * (f / v.d);
    const neg = n < 0n;
    if (neg) n = -n;
    const s = n.toString().padStart(casas + 1, "0");
    const inteira = s.slice(0, s.length - casas);
    const frac = s.slice(s.length - casas);
    return (neg ? "-" : "") + inteira + (casas ? "." + frac : "");
  }

  /** Aproximação em ponto flutuante, só para exibir percentuais e comparar em testes. */
  num() { return Number(this.fixo(12)); }

  toString() { return this.fixo(6); }
}

export const ZERO = new Q(0n);
export const UM = new Q(1n);

export function soma(lista) {
  return lista.reduce((a, b) => a.add(b), ZERO);
}
