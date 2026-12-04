// Gráficos em HTML puro (sem bibliotecas): o texto continua texto, legível no celular e por leitores de tela.

import { centavos, reais, reaisComSinal, nomeDoMes, nomeDoCambio, percentual } from "./frases.js";

export const ICONES = {
  entrada: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0-4.5-4.5M12 14l4.5-4.5M4 14v5h16v-5"/></svg>',
  saida: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M4 14v5h16v-5"/></svg>',
  cambio: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15m0 0-3.5-3.5M19 8l-3.5 3.5M20 16H5m0 0 3.5-3.5M5 16l3.5 3.5"/></svg>',
  jornal: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h12v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2V5h1Zm12 4h3v9a2 2 0 0 1-2 2M8 9h6M8 13h6M8 16h4"/></svg>',
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BANDEIRA = { USD: "🇺🇸", EUR: "🇪🇺", BRL: "🇧🇷" };
const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const pct = (x) => `${(x * 100).toFixed(4)}%`;

/** Por quê: o que formou o resultado do mês (cota, câmbio e custos). Aportes e resgates ficam só em "O que mudou". */
export function cascata(mes, perfil) {
  const e = Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
  const itens = [];
  itens.push({ rotulo: perfil.carteira.length > 1 ? "Os fundos" : "A cota", valor: e.efeitoAtivo, tipo: "efeito", prova: "efeitoAtivo" });
  itens.push({ rotulo: nomeDoCambio(perfil.carteira).replace(/^o /, "O "), valor: e.efeitoCambio, tipo: "cambio", icone: "cambio", prova: "efeitoCambio" });
  if (e.custos) itens.push({ rotulo: "Custos", valor: -e.custos, tipo: "efeito", prova: "custos" });

  // Cada barra sai da linha do zero: o que ajudou vai para a direita, o que prejudicou vai para a esquerda.
  const barras = itens.map((it) => ({ ...it, de: 0, ate: it.valor }));
  const r = e.resultado;
  barras.push({ rotulo: "Rendimento do mês", valor: r, de: 0, ate: r, tipo: "total", prova: "resultado" });

  const pontos = barras.flatMap((b) => [b.de, b.ate]).concat(0);
  const lo = Math.min(...pontos), hi = Math.max(...pontos);
  const faixa = hi - lo || 1;
  const x = (v) => ((v - lo) / faixa) * 100;

  const linhas = barras.map((b) => {
    const esquerda = x(Math.min(b.de, b.ate));
    const largura = Math.max((Math.abs(b.ate - b.de) / faixa) * 100, 0.6);
    const sentido = b.tipo === "dinheiro" ? "dinheiro" : b.valor > 0 ? "ganho" : b.valor < 0 ? "perda" : "zero";
    return `
      <div class="ponte-linha ${b.tipo === "total" ? "ponte-total" : ""}">
        <span class="ponte-rotulo">${b.icone ? ICONES[b.icone] : ""}${esc(b.rotulo)}</span>
        <span class="ponte-trilho">
          <span class="ponte-zero" style="left:${pct(x(0) / 100)}"></span>
          <span class="barra ${sentido} ${b.tipo === "cambio" ? "listrada" : ""} ${b.tipo === "total" ? "total" : ""}"
            style="left:${pct(esquerda / 100)};width:${pct(largura / 100)}"></span>
        </span>
        <button type="button" class="ponte-valor num-prova ${sentido}" data-prova="${b.prova}" aria-label="${esc(b.rotulo)}: ${reaisComSinal(b.valor)}. Mostrar a conta">${reaisComSinal(b.valor)}</button>
      </div>`;
  }).join("");

  const resumo = `Resultado do mês: ${barras.map((b) => `${b.rotulo.toLowerCase()} ${reaisComSinal(b.valor)}`).join("; ")}.`;

  return `
    <figure class="ponte" role="group" aria-label="${esc(resumo)}">
      ${linhas}

    </figure>`;
}

/** Cada fundo no mês: quanto a cota e a moeda variaram e quanto isso deu em reais. */
export function fundos(mes, perfil) {
  const total = centavos(mes.exibido.saldoFinal) || 1;
  const nomes = Object.fromEntries(perfil.carteira.map((a) => [a.ativo, a.nome]));
  const nomeMoeda = { USD: "dólar", EUR: "euro", BRL: "reais" };
  const itens = mes.porAtivo.map((a) => {
    const t0 = a.trechos[0], t1 = a.trechos[a.trechos.length - 1];
    const cota = t1.p1.div(t0.p0).sub(1);
    const moeda = t1.r1.div(t0.r0).sub(1);
    const resultado = centavos(a.valores.resultado.fixo(2));
    const parte = centavos(a.valores.saldoFinal.fixo(2)) / total;
    const sentido = resultado > 0 ? "ganho" : resultado < 0 ? "perda" : "";
    return `
      <li class="fundo">
        <h3>${esc(nomes[a.ativo] ?? a.ativo)}</h3>
        <dl>
          <div><dt><span class="bandeira" aria-hidden="true">${BANDEIRA[a.moeda]}</span>Cota, em ${nomeMoeda[a.moeda]}</dt><dd>${seta(cota.num())} ${percentual(cota)}</dd></div>
          ${a.moeda === "BRL"
            ? '<div><dt>Câmbio</dt><dd class="sem-cambio">não se aplica: fundo em reais</dd></div>'
            : `<div><dt>${ICONES.cambio}O ${nomeMoeda[a.moeda]} frente ao real</dt><dd>${seta(moeda.num())} ${percentual(moeda)}</dd></div>`}
          <div><dt>Resultado em reais</dt><dd class="${sentido}">${seta(resultado)} ${reaisComSinal(resultado)}</dd></div>
          <div><dt>Parte da carteira</dt><dd>${(parte * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</dd></div>
        </dl>
      </li>`;
  }).join("");
  return `<ul class="fundos">${itens}</ul>`;
}

const seta = (v) => (v > 0 ? '<span aria-hidden="true">▲</span>' : v < 0 ? '<span aria-hidden="true">▼</span>' : "");

/** Os 12 meses: resultado de cada mês, com destaque para os meses em que saldo e resultado andaram em sentidos opostos. */
export function panorama(perfil, mesAtual, selecao = null) {
  const meses = perfil.meses.map((m) => {
    if (m.status !== "ok") return { mes: m.mes, bloqueado: true };
    const e = Object.fromEntries(Object.entries(m.exibido).map(([k, v]) => [k, centavos(v)]));
    const delta = e.saldoFinal - e.saldoInicial;
    return { mes: m.mes, resultado: e.resultado, delta, e, retorno: m.retorno,
      opostos: delta !== 0 && e.resultado !== 0 && Math.sign(delta) !== Math.sign(e.resultado) };
  });
  const maximo = Math.max(1, ...meses.filter((m) => !m.bloqueado).map((m) => Math.abs(m.resultado)));
  const colunas = meses.map((m) => {
    const [ano, mm] = m.mes.split("-");
    const rotulo = MES_CURTO[Number(mm) - 1];
    const atual = (m.mes === mesAtual ? "atual " : "") +
      (selecao && m.mes >= selecao.ini && m.mes <= selecao.fim ? "no-periodo" : selecao && m.mes === selecao.ini ? "no-periodo" : "");
    if (m.bloqueado) {
      return `<a class="coluna bloqueada ${atual}" href="#${perfil.perfil}-${m.mes}" aria-label="${nomeDoMes(m.mes)}: não foi possível calcular">
        <span class="metade cima"></span><span class="metade baixo"><span class="barra-mes nada"></span></span>
        <span class="rotulo-mes">${rotulo}</span></a>`;
    }
    const altura = (Math.abs(m.resultado) / maximo) * 100;
    const sentido = m.resultado > 0 ? "ganho" : m.resultado < 0 ? "perda" : "zero";
    const fala = `${nomeDoMes(m.mes)}: ${m.resultado > 0 ? "ganhou" : m.resultado < 0 ? "perdeu" : "não ganhou nem perdeu"} ${reais(m.resultado)}` +
      (m.opostos ? `, embora o saldo tenha ${m.delta > 0 ? "subido" : "caído"}` : "");
    const barra = `<span class="barra-mes ${sentido}" style="height:${altura.toFixed(2)}%"></span>`;
    return `<a class="coluna ${atual}" href="#${perfil.perfil}-${m.mes}" aria-label="${esc(fala)}" title="${esc(fala)}">
      <span class="metade cima">${m.resultado > 0 ? barra : ""}${m.opostos && m.resultado <= 0 ? '<span class="marca-oposto" aria-hidden="true"></span>' : ""}</span>
      <span class="metade baixo">${m.resultado < 0 ? barra : ""}${m.opostos && m.resultado > 0 ? '<span class="marca-oposto" aria-hidden="true"></span>' : ""}</span>
      <span class="rotulo-mes">${rotulo}${mm === "01" ? `<span class="ano">${ano}</span>` : ""}</span></a>`;
  }).join("");

  const temOpostos = meses.some((m) => m.opostos);
  const tabela = `
    <details class="como-tabela">
      <summary>Ver os 12 meses em tabela</summary>
      <div class="tabela-rolagem" tabindex="0" role="region" aria-label="Tabela dos 12 meses; role para os lados se precisar">
      <table>
        <caption>Resultado mês a mês de ${esc(perfil.nome)}, em reais</caption>
        <thead><tr><th scope="col">Mês</th><th scope="col">Saldo final</th><th scope="col">Colocou</th><th scope="col">Retirou</th><th scope="col">Resultado</th><th scope="col">Rendimento</th></tr></thead>
        <tbody>
          ${meses.map((m) => m.bloqueado
            ? `<tr><th scope="row">${nomeDoMes(m.mes)}</th><td colspan="5">Não foi possível calcular</td></tr>`
            : `<tr><th scope="row">${nomeDoMes(m.mes)}</th><td>${reais(m.e.saldoFinal)}</td><td>${m.e.aportes ? reais(m.e.aportes) : "—"}</td>
               <td>${m.e.resgates ? reais(m.e.resgates) : "—"}</td><td class="${m.resultado > 0 ? "ganho" : m.resultado < 0 ? "perda" : ""}">${reaisComSinal(m.resultado)}</td>
               <td>${m.retorno ? percentual(m.retorno) : "—"}</td></tr>`).join("")}
        </tbody>
      </table>
      </div>
    </details>`;

  return `
    <div class="panorama" role="group" aria-label="Resultado de cada mês. Escolha um mês para abrir o extrato dele.">
      <div class="colunas">${colunas}</div>
    </div>
    <p class="legenda-panorama">
      <span><span class="amostra ganho"></span>ganhou no mês</span>
      <span><span class="amostra perda"></span>perdeu no mês</span>
      ${temOpostos ? '<span><span class="marca-oposto" aria-hidden="true"></span>o saldo andou para um lado e o resultado para o outro</span>' : ""}
    </p>
    ${tabela}`;
}

/**
 * Soma de um período escolhido no gráfico dos 12 meses (mês inicial e final inclusos).
 * Devolve {ini, fim, bloqueados} ou {ini, fim, resultado, saldoInicial, saldoFinal, aportes, resgates, meses}, em centavos.
 */
export function somaDoPeriodo(perfil, a, b) {
  const [ini, fim] = a <= b ? [a, b] : [b, a];
  const meses = perfil.meses.filter((m) => m.mes >= ini && m.mes <= fim);
  const bloqueados = meses.filter((m) => m.status !== "ok").map((m) => m.mes);
  if (bloqueados.length) return { ini, fim, bloqueados };
  const e = meses.map((m) => Object.fromEntries(Object.entries(m.exibido).map(([k, v]) => [k, centavos(v)])));
  const soma = (k) => e.reduce((s, x) => s + x[k], 0);
  return { ini, fim, meses: meses.length, resultado: soma("resultado"), aportes: soma("aportes"), resgates: soma("resgates"),
    saldoInicial: e[0].saldoInicial, saldoFinal: e[e.length - 1].saldoFinal };
}

/** "De março a julho de 2026", "De novembro de 2025 a julho de 2026" ou "Em julho de 2026". */
export function nomeDoPeriodo(ini, fim) {
  if (ini === fim) return `Em ${nomeDoMes(ini)}`;
  const mesmoAno = ini.slice(0, 4) === fim.slice(0, 4);
  return `De ${mesmoAno ? nomeDoMes(ini).replace(/ de \d{4}$/, "") : nomeDoMes(ini)} a ${nomeDoMes(fim)}`;
}

/** Resumo dos 12 meses em uma frase. */
export function resumoPeriodo(perfil) {
  const p = perfil.periodo;
  if (p.status !== "ok") {
    return `Não dá para somar os 12 meses: ${p.mesesBloqueados.length === 1 ? "um mês não pôde ser calculado" : `${p.mesesBloqueados.length} meses não puderam ser calculados`} (${p.mesesBloqueados.map(nomeDoMes).join(", ")}).`;
  }
  const v = Object.fromEntries(Object.entries(p.valores).map(([k, q]) => [k, centavos(q.fixo(2))]));
  const partes = [];
  if (v.aportes) partes.push(`colocou ${reais(v.aportes)}`);
  if (v.resgates) partes.push(`retirou ${reais(v.resgates)}`);
  partes.push(v.resultado > 0 ? `ganhou ${reais(v.resultado)}` : v.resultado < 0 ? `perdeu ${reais(v.resultado)}` : "não ganhou nem perdeu");
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0];
  return `Em 12 meses, você ${lista}. Rendimento acumulado: ${p.retorno ? percentual(p.retorno) : "não se aplica"}, sem contar o dinheiro que entrou ou saiu.`;
}
