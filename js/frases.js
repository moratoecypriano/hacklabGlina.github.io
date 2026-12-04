// Frases do extrato, a partir de modelos fixos (regra 7). Nada é gerado por IA em tempo de execução.

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
  "outubro", "novembro", "dezembro"];

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const MOEDA = {
  USD: new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" }),
  EUR: new Intl.NumberFormat("pt-BR", { style: "currency", currency: "EUR" }),
};
const PCT = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MENOS = "−";

/** Valores exibidos chegam como texto com 2 casas ("-2622.75"); contas em centavos inteiros. */
export const centavos = (s) => Math.round(Number(s) * 100);

/** "R$ 2.622,75", sempre sem sinal: o sentido vai na palavra (subiu, perdeu…). */
const junto = (s) => s.replace(/\s/g, "\u00a0"); // espaço inseparável: "R$" nunca fica longe do número
export const reais = (c) => junto(BRL.format(Math.abs(c) / 100));

/** "+ R$ 18.377,25" ou "− R$ 21.000,00". */
export const reaisComSinal = (c) => `${c < 0 ? MENOS : "+"}\u00a0${reais(c)}`;

export const emMoeda = (valor, moeda) => junto(MOEDA[moeda].format(valor));

export const percentual = (q) => {
  const v = q.num() * 100;
  return `${v < 0 ? MENOS : v > 0 ? "+" : ""}${PCT.format(Math.abs(v))}%`;
};

export const nomeDoMes = (mes) => {
  const [a, m] = mes.split("-");
  return `${MESES[Number(m) - 1]} de ${a}`;
};

export const dataCurta = (iso) => {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
};

/** Como chamar o câmbio para quem lê: "o dólar", "o euro" ou "o câmbio" (carteira com as duas moedas). */
export function nomeDoCambio(carteira) {
  const moedas = new Set(carteira.map((a) => a.moeda).filter((m) => m !== "BRL"));
  if (moedas.size > 1) return "o câmbio";
  return moedas.has("EUR") ? "o euro" : "o dólar";
}

const nomeDosFundos = (carteira) => (carteira.length > 1 ? "os fundos" : "a cota");

function listar(partes) {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}

/** Saldo em moeda estrangeira: "US$ 4.926,57" ou "US$ 120.000,00 e € 25.000,00". */
/** O saldo inteiro em dólar, convertido pelo dólar do dia do fechamento (o mesmo para todas as pessoas). */
export function saldoEstrangeiro(mes) {
  return mes.saldoEmDolar ? emMoeda(mes.saldoEmDolar.num(), "USD") : "";
}

/** O dólar do dia do fechamento, para mostrar ao lado da conversão: "R$ 5,30". */
export function dolarDoDia(mes) {
  return mes.dolar ? reais(Math.round(mes.dolar.num() * 100)) : "";
}

/** As três frases da Lina para um mês calculado. */
export function frasesDoMes(mes, perfil) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  const nome = nomeDoMes(mes.mes);
  const estrangeiro = saldoEstrangeiro(mes);

  const quanto = `Você terminou ${nome} com ${reais(e.saldoFinal)}${estrangeiro ? ` (${estrangeiro})` : ""}.`;

  const delta = e.saldoFinal - e.saldoInicial;
  const variacao = delta === 0 ? "O saldo não mudou." : `O saldo ${delta > 0 ? "subiu" : "caiu"} ${reais(delta)}.`;
  const acoes = [];
  if (e.aportes) acoes.push(`colocou ${reais(e.aportes)}`);
  if (e.resgates) acoes.push(`retirou ${reais(e.resgates)}`);
  const resultado = e.resultado === 0 ? "não ganhou nem perdeu"
    : `${e.resultado > 0 ? "ganhou" : "perdeu"} ${reais(e.resultado)}`;
  const mudou = `${variacao} Você ${listar([...acoes, resultado])}.`;

  const causas = [];
  if (e.efeitoAtivo) causas.push(`${nomeDosFundos(perfil.carteira)} ${e.efeitoAtivo > 0 ? "ajudou" : "atrapalhou"} em ${reais(e.efeitoAtivo)}`);
  if (e.efeitoCambio) causas.push(`${nomeDoCambio(perfil.carteira)} ${e.efeitoCambio > 0 ? "ajudou" : "atrapalhou"} em ${reais(e.efeitoCambio)}`);
  if (e.custos) causas.push(`os custos foram ${reais(e.custos)}`);
  const porque = causas.length ? `${maiuscula(listar(causas))}.` : "Nada mudou no valor dos fundos nem houve custos.";
  // "os fundos ajudou" -> concordância no plural
  return { quanto, mudou, porque: porque.replace(/^Os fundos (ajudou|atrapalhou)/, (_, v) => `Os fundos ${v === "ajudou" ? "ajudaram" : "atrapalharam"}`) };
}

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Linhas da conta armada: variação do saldo − aportes + resgates = resultado. */
export function contaArmada(mes) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  const delta = e.saldoFinal - e.saldoInicial;
  const linhas = [{ tipo: "saldo", rotulo: delta >= 0 ? "O saldo subiu" : "O saldo caiu", valor: delta }];
  if (e.aportes) linhas.push({ tipo: "entrada", rotulo: "Você colocou", valor: -e.aportes, nota: "dinheiro seu, não é ganho" });
  if (e.resgates) linhas.push({ tipo: "saida", rotulo: "Você retirou", valor: e.resgates, nota: "dinheiro seu, não é perda" });
  const total = {
    rotulo: e.resultado > 0 ? "Você ganhou" : e.resultado < 0 ? "Você perdeu" : "Você não ganhou nem perdeu",
    valor: e.resultado,
  };
  return { linhas, total, temMovimento: Boolean(e.aportes || e.resgates) };
}

/**
 * "O que mudou" como soma: o que você colocou (+), o que retirou (−) e o rendimento do mês
 * somam exatamente quanto o saldo subiu ou caiu. Nada aparece com sinal trocado.
 */
export function composicao(mes) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  const delta = e.saldoFinal - e.saldoInicial;
  const linhas = [];
  if (e.aportes) linhas.push({ tipo: "entrada", rotulo: "Você colocou", valor: e.aportes, prova: "aportes" });
  if (e.resgates) linhas.push({ tipo: "saida", rotulo: "Você retirou", valor: -e.resgates, prova: "resgates" });
  linhas.push({ tipo: "rendimento", rotulo: "Rendimento do mês", valor: e.resultado, prova: "resultado" });
  const total = { rotulo: delta > 0 ? "O saldo subiu" : delta < 0 ? "O saldo caiu" : "O saldo não mudou", valor: delta, prova: "variacao" };
  return { linhas, total };
}

/** Itens do "por quê", na ordem da identidade: fundos, câmbio, custos. */
export function causas(mes, perfil) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  return [
    { chave: "efeitoAtivo", rotulo: perfil.carteira.length > 1 ? "Variação dos fundos" : "Variação da cota", valor: e.efeitoAtivo,
      explica: perfil.carteira.length > 1 ? "Quanto os fundos subiram ou caíram na moeda de cada um." : "Quanto o fundo subiu ou caiu na moeda dele." },
    { chave: "efeitoCambio", rotulo: `Variação ${nomeDoCambio(perfil.carteira).replace(/^o /, "do ")}`, valor: e.efeitoCambio, soCambio: true,
      explica: "A parte que vem só da moeda estrangeira subir ou cair frente ao real, e não do fundo." },
    { chave: "custos", rotulo: "Custos", valor: -e.custos, semEfeito: true,
      explica: "Tudo o que foi cobrado de você no mês: a tarifa de R$ 10 por aporte ou resgate, a diferença entre o câmbio do dia e o câmbio usado na sua operação, e a taxa de custódia de 0,10% das cotas, cobrada em dezembro e junho." },
  ];
}

/**
 * A leitura da Lina: duas frases que interpretam o mês sem repetir os números da tela.
 * 1) o saldo mudou por causa do dinheiro que entrou ou saiu, ou do mercado;
 * 2) o que mais pesou no resultado.
 */
export function leituraDaLina(mes, perfil) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  const delta = e.saldoFinal - e.saldoInicial;
  const r = e.resultado;
  const frases = [];

  if (!e.aportes && !e.resgates) {
    frases.push("Você não colocou nem retirou dinheiro: tudo o que mudou veio do mercado e dos custos.");
  } else if (e.aportes && e.resgates) {
    frases.push(`Parte da variação do saldo é dinheiro que entrou e saiu; sem ele, você ${r > 0 ? "ganhou" : r < 0 ? "perdeu" : "ficou no zero a zero"}.`);
  } else {
    const colocou = Boolean(e.aportes);
    const acao = colocou ? "colocou" : "retirou";
    if (delta !== 0 && r !== 0 && Math.sign(delta) !== Math.sign(r)) {
      frases.push(`O saldo ${delta > 0 ? "subiu" : "caiu"} porque você ${acao} dinheiro, não porque o investimento ${delta > 0 ? "rendeu" : "perdeu"}.`);
    } else if (r === 0) {
      frases.push(`A mudança do saldo é só o dinheiro que você ${acao}: o investimento ficou no zero a zero.`);
    } else {
      frases.push(`Parte da ${delta > 0 ? "alta" : "queda"} do saldo é o dinheiro que você ${acao}; o resto foi ${r > 0 ? "ganho" : "perda"} do investimento.`);
    }
  }

  const varios = perfil.carteira.length > 1;
  const cambio = nomeDoCambio(perfil.carteira);
  const candidatos = [
    { valor: e.efeitoAtivo, texto: e.efeitoAtivo > 0 ? (varios ? "a alta dos fundos" : "a alta da cota") : (varios ? "a queda dos fundos" : "a queda da cota") },
    { valor: e.efeitoCambio, texto: cambio === "o câmbio"
      ? "o câmbio"
      : `${e.efeitoCambio > 0 ? "a alta" : "a queda"} ${cambio.replace(/^o /, "do ")}` },
    { valor: -e.custos, texto: "os custos" },
  ].filter((c) => c.valor !== 0);
  if (candidatos.length) {
    const maior = candidatos.reduce((a, b) => (Math.abs(b.valor) > Math.abs(a.valor) ? b : a));
    const verbo = maior.texto === "os custos" ? "foram" : "foi";
    frases.push(`${maiuscula(maior.texto)} ${verbo} o que mais ${maior.valor > 0 ? "ajudou" : "prejudicou"} o rendimento.`);
  }
  return frases;
}
