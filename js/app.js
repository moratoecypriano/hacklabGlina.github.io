// Interface do Conta Aberta: lê os dados, roda o motor e desenha o extrato do mês.

import { carregarDados } from "./dados.js";
import { calcularExtrato } from "./motor.js";
import {
  leituraDaLina, contaArmada, causas, nomeDoMes, dataCurta, reais, reaisComSinal, percentual, saldoEstrangeiro, centavos,
} from "./frases.js";
import { cascata, fundos, panorama, resumoPeriodo, ICONES } from "./graficos.js";

const PADRAO = { perfil: "P1", mes: "2026-07" }; // abre no caso que melhor mostra o problema
const estado = { ...PADRAO };
let extrato = null;

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const datasLegiveis = (s) => String(s).replace(/(\d{4})-(\d{2})-(\d{2})/g, (_, a, m, d) => `${d}/${m}/${a}`);
const primeiroNome = (nome) => nome.replace(/\s*\(.*\)$/, "");
const sentido = (c) => (c > 0 ? "ganho" : c < 0 ? "perda" : "");

// ------------------------------------------------------------------ estado na URL (#P1-2026-07)
function lerEndereco() {
  const m = /^#(P\d+)-(\d{4}-\d{2})$/.exec(location.hash);
  if (m && extrato.perfis[m[1]] && extrato.perfis[m[1]].meses.some((x) => x.mes === m[2])) {
    estado.perfil = m[1];
    estado.mes = m[2];
  }
}

function gravarEndereco() {
  const h = `#${estado.perfil}-${estado.mes}`;
  if (location.hash !== h) history.replaceState(null, "", h);
}

// ------------------------------------------------------------------ controles
function desenharControles() {
  const perfis = Object.values(extrato.perfis);
  $("#perfis").innerHTML = perfis.map((p) => `
    <button type="button" data-perfil="${esc(p.perfil)}" aria-pressed="${p.perfil === estado.perfil}"
      title="${esc(p.descricao)}">${esc(primeiroNome(p.nome))}</button>`).join("");

  const meses = extrato.perfis[estado.perfil].meses;
  $("#mes").innerHTML = meses.map((m) => `
    <option value="${m.mes}" ${m.mes === estado.mes ? "selected" : ""}>${nomeDoMes(m.mes)}${m.status === "ok" ? "" : " (não calculado)"}</option>`).join("");
  const i = meses.findIndex((m) => m.mes === estado.mes);
  $("#mes-anterior").disabled = i <= 0;
  $("#mes-seguinte").disabled = i >= meses.length - 1;
}

function ligarControles() {
  $("#perfis").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-perfil]");
    if (!b) return;
    estado.perfil = b.dataset.perfil;
    if (!extrato.perfis[estado.perfil].meses.some((m) => m.mes === estado.mes)) {
      const ms = extrato.perfis[estado.perfil].meses;
      estado.mes = ms[ms.length - 1].mes;
    }
    atualizar();
  });
  $("#mes").addEventListener("change", (ev) => { estado.mes = ev.target.value; atualizar(); });
  const passo = (d) => {
    const ms = extrato.perfis[estado.perfil].meses;
    const i = ms.findIndex((m) => m.mes === estado.mes) + d;
    if (i >= 0 && i < ms.length) { estado.mes = ms[i].mes; atualizar(); }
  };
  $("#mes-anterior").addEventListener("click", () => passo(-1));
  $("#mes-seguinte").addEventListener("click", () => passo(1));
  window.addEventListener("hashchange", () => { lerEndereco(); atualizar(); });
}

// ------------------------------------------------------------------ extrato do mês
function desenharMes(perfil, mes) {
  if (mes.status !== "ok") return desenharBloqueado(perfil, mes);

  const leitura = leituraDaLina(mes, perfil);
  const conta = contaArmada(mes);
  const itens = causas(mes, perfil);
  const estrangeiro = saldoEstrangeiro(mes);
  const resultado = centavos(mes.exibido.resultado);

  const linhaConta = (l, extra = "") => `
    <div class="conta-linha ${extra}">
      <span class="rotulo">${l.tipo === "entrada" || l.tipo === "saida" ? ICONES[l.tipo] : ""}${esc(l.rotulo)}</span>
      <span class="valor">${reaisComSinal(l.valor)}</span>
      ${l.nota ? `<span class="nota">${esc(l.nota)}</span>` : ""}
    </div>`;

  let retorno = "";
  if (mes.retorno !== null) {
    const sinalRet = Math.sign(mes.retorno.num());
    const opostos = sinalRet !== 0 && resultado !== 0 && sinalRet !== Math.sign(resultado);
    retorno = `<p class="retorno">Rendimento ${perfil.carteira.length > 1 ? "da carteira" : "da cota"} no mês: <strong>${percentual(mes.retorno)}</strong>, sem contar o dinheiro que entrou ou saiu.${
      opostos ? " O sinal é diferente do resultado em reais por causa dos custos ou do momento em que o dinheiro entrou ou saiu." : ""}</p>`;
  }

  const ganhouPerdeu = resultado > 0 ? `<span aria-hidden="true">▲</span> ganhou ${reais(resultado)} no mês`
    : resultado < 0 ? `<span aria-hidden="true">▼</span> perdeu ${reais(resultado)} no mês` : "não ganhou nem perdeu no mês";

  return `
    <section class="bloco" aria-labelledby="t-quanto">
      <h2 id="t-quanto">Quanto você tem</h2>
      <p class="saldo-valor">${reais(centavos(mes.exibido.saldoFinal))}</p>
      <p class="saldo-resultado ${sentido(resultado)}">${ganhouPerdeu}</p>
      <p class="saldo-extra">em ${dataCurta(mes.fechamento)}${estrangeiro ? `, o mesmo que ${esc(estrangeiro)}` : ""}</p>
    </section>

    <section class="bloco" aria-labelledby="t-mudou">
      <h2 id="t-mudou">O que mudou</h2>
      <div class="mudou-grade">
        <div class="conta">
          ${conta.linhas.map((l) => linhaConta(l)).join("")}
          ${linhaConta(conta.total, `conta-total ${sentido(conta.total.valor)}`)}
        </div>
        <aside class="lina" aria-label="O que a Lina diz">
          <img src="assets/lina/lina-rosto.webp" alt="" width="256" height="256">
          <div class="balao">
            <p class="quem">Lina</p>
            ${leitura.map((t) => `<p>${esc(t)}</p>`).join("")}
          </div>
        </aside>
      </div>
    </section>

    <section class="bloco" aria-labelledby="t-porque">
      <h2 id="t-porque">Por quê</h2>
      ${cascata(mes, perfil)}
      ${retorno}
      <details class="recolhivel-pequeno">
        <summary>O que é cada linha</summary>
        <dl class="explicacoes">
          ${itens.map((c) => `<div><dt>${c.soCambio ? ICONES.cambio : ""}${esc(c.rotulo)}${c.soCambio ? ' <span class="so-cambio">só câmbio</span>' : ""}</dt><dd>${esc(c.explica)}</dd></div>`).join("")}
        </dl>
      </details>
    </section>

    <details class="bloco secao-recolhivel">
      <summary><h2>${perfil.carteira.length > 1 ? "Cada fundo no mês" : "O fundo no mês"}</h2><span class="previa">${esc(previaFundos(perfil))}</span></summary>
      ${fundos(mes, perfil)}
    </details>

    ${desenharPanorama(perfil)}`;
}

function previaFundos(perfil) {
  const nomes = { USD: "dólar", EUR: "euro", BRL: "reais" };
  if (perfil.carteira.length === 1) return `${perfil.carteira[0].nome.replace(/\s*\(.*\)$/, "")}, em ${nomes[perfil.carteira[0].moeda]}`;
  const porMoeda = {};
  for (const a of perfil.carteira) porMoeda[a.moeda] = (porMoeda[a.moeda] ?? 0) + 1;
  if (Object.keys(porMoeda).length === 1) return `${perfil.carteira.length} fundos em ${nomes[perfil.carteira[0].moeda]}`;
  const partes = Object.entries(porMoeda).map(([m, n]) => `${n} em ${nomes[m]}`);
  return `${perfil.carteira.length} fundos: ${partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0]}`;
}

function desenharPanorama(perfil) {
  return `
    <details class="bloco secao-recolhivel">
      <summary><h2>Os 12 meses</h2><span class="previa">${esc(previaPeriodo(perfil))}</span></summary>
      <p class="resumo-periodo">${esc(resumoPeriodo(perfil))}</p>
      ${panorama(perfil, estado.mes)}
    </details>`;
}

function previaPeriodo(perfil) {
  const p = perfil.periodo;
  if (p.status !== "ok") return "não dá para somar: há mês não calculado";
  const r = centavos(p.valores.resultado.fixo(2));
  return r > 0 ? `ganhou ${reais(r)} no período` : r < 0 ? `perdeu ${reais(r)} no período` : "não ganhou nem perdeu no período";
}

function desenharBloqueado(perfil, mes) {
  const declarado = mes.saldoFinalDeclarado
    ? `<p class="declarado">Saldo final informado: <strong>${reais(centavos(mes.saldoFinalDeclarado.fixo(2)))}</strong> (declarado, não conferido).</p>`
    : "";
  return `
    <section class="bloqueado" aria-labelledby="t-bloq">
      <img src="assets/lina/lina-alerta.webp" alt="" width="400" height="600">
      <div class="balao">
        <h2 id="t-bloq">Não foi possível calcular ${esc(nomeDoMes(mes.mes))}</h2>
        <p>Os dados deste mês não fecham, então eu não vou inventar um resultado. O que encontrei:</p>
        <ul class="erros">
          ${mes.erros.map((e) => `
            <li>${esc(e.mensagem)}
              <span class="detalhe">${esc(datasLegiveis(e.detalhe))}</span>
              ${e.linhas.length ? `<span class="linhas-envolvidas">Linhas envolvidas: ${e.linhas.map(esc).join(", ")}</span>` : ""}
            </li>`).join("")}
        </ul>
        ${declarado}
      </div>
    </section>
    ${desenharPanorama(perfil)}`;
}

// ------------------------------------------------------------------ ciclo
function atualizar() {
  gravarEndereco();
  desenharControles();
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  $("#extrato").innerHTML = desenharMes(perfil, mes);
}

async function iniciar() {
  try {
    const dados = await carregarDados(async (nome) => {
      const r = await fetch(`data/${nome}`);
      if (!r.ok) throw new Error(`não consegui ler data/${nome} (${r.status})`);
      return r.text();
    });
    extrato = calcularExtrato(dados);
  } catch (e) {
    $("#extrato").innerHTML = `<p class="falha">Não foi possível carregar os dados do extrato: ${esc(e.message)}. Recarregue a página para tentar de novo.</p>`;
    return;
  }
  lerEndereco();
  ligarControles();
  atualizar();
}

iniciar();
