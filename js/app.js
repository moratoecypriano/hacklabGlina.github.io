// Interface do Conta Aberta: lê os dados, roda o motor e desenha o extrato do mês.

import { carregarDados, aplicarCenario } from "./dados.js";
import { calcularExtrato } from "./motor.js";
import {
  leituraDaLina, contaArmada, causas, nomeDoMes, dataCurta, reais, reaisComSinal, percentual, saldoEstrangeiro, centavos,
} from "./frases.js";
import { cascata, fundos, panorama, resumoPeriodo, ICONES } from "./graficos.js";
import { explicar, indexarLinhas, origem } from "./provas.js";
import { PERGUNTAS, interpretar, responder } from "./perguntas.js";

const PADRAO = { perfil: "P1", mes: "2026-07" }; // abre no caso que melhor mostra o problema
const estado = { ...PADRAO };
let extrato = null;
let dadosOriginais = null;
let dadosAtuais = null;
let indice = null;
let cenarioAtivo = null;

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

  const provaDaLinha = { saldo: "variacao", entrada: "aportes", saida: "resgates" };
  const linhaConta = (l, extra = "") => `
    <div class="conta-linha ${extra}">
      <span class="rotulo">${l.tipo === "entrada" || l.tipo === "saida" ? ICONES[l.tipo] : ""}${esc(l.rotulo)}</span>
      <button type="button" class="valor num-prova" data-prova="${l.prova}" aria-label="${esc(l.rotulo)}: ${reaisComSinal(l.valor)}. Mostrar a conta">${reaisComSinal(l.valor)}</button>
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
      <p class="saldo-valor"><button type="button" class="num-prova" data-prova="saldoFinal" aria-label="Saldo: ${reais(centavos(mes.exibido.saldoFinal))}. Mostrar a conta">${reais(centavos(mes.exibido.saldoFinal))}</button></p>
      <p class="saldo-resultado ${sentido(resultado)}">${ganhouPerdeu}</p>
      <p class="saldo-extra">em ${dataCurta(mes.fechamento)}${estrangeiro ? `, o mesmo que ${esc(estrangeiro)}` : ""}</p>
      <p class="dica">Toque em qualquer valor para ver a conta e de onde ele veio.</p>
    </section>

    <section class="bloco" aria-labelledby="t-mudou">
      <h2 id="t-mudou">O que mudou</h2>
      <div class="mudou-grade">
        <div class="conta">
          ${conta.linhas.map((l) => linhaConta({ ...l, prova: provaDaLinha[l.tipo] })).join("")}
          ${linhaConta({ ...conta.total, prova: "resultado" }, `conta-total ${sentido(conta.total.valor)}`)}
        </div>
        <div class="lina" role="group" aria-label="O que a Lina diz">
          <img src="assets/lina/lina-rosto.webp" alt="" width="256" height="256">
          <div class="balao">
            <p class="quem">Lina</p>
            ${leitura.map((t) => `<p>${esc(t)}</p>`).join("")}
          </div>
        </div>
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

    ${desenharPerguntas()}

    <details class="bloco secao-recolhivel">
      <summary><h2>${perfil.carteira.length > 1 ? "Cada fundo no mês" : "O fundo no mês"}</h2><span class="previa">${esc(previaFundos(perfil))}</span></summary>
      ${fundos(mes, perfil)}
    </details>

    ${desenharPanorama(perfil)}
    ${desenharQuebra()}`;
}

function desenharPerguntas() {
  return `
    <details class="bloco secao-recolhivel" id="perguntas">
      <summary><h2>Pergunte ao extrato</h2><span class="previa">respostas só com os seus dados, e a origem de cada uma</span></summary>
      <div class="perguntas-lista">
        ${PERGUNTAS.map((q) => `<button type="button" class="pergunta" data-pergunta="${q.id}">${esc(q.texto)}</button>`).join("")}
      </div>
      <form class="pergunta-livre" id="pergunta-livre">
        <label for="pergunta-texto">Ou escreva a sua pergunta</label>
        <div><input id="pergunta-texto" name="pergunta" type="text" autocomplete="off" placeholder="Ex.: quanto paguei de taxa este mês?"><button type="submit">Perguntar</button></div>
      </form>
      <div class="resposta" id="resposta" aria-live="polite"></div>
    </details>`;
}

function desenharQuebra() {
  const botoes = dadosOriginais.cenarios.map((c) => `
    <button type="button" class="quebra" data-quebra="${esc(c.id)}" aria-pressed="${cenarioAtivo?.id === c.id}">${esc(c.titulo)}</button>`).join("");
  return `
    <details class="bloco secao-recolhivel" id="teste">
      <summary><h2>Teste a prova</h2><span class="previa">estrague os dados e veja o extrato recusar</span></summary>
      <p>Cada botão altera os dados só nesta página, sem mexer nos arquivos. O extrato deve parar de calcular o mês afetado e dizer por quê, em vez de mostrar um número errado.</p>
      <ul class="quebra-lista">${dadosOriginais.cenarios.map((c) => `<li><strong>${esc(c.titulo)}:</strong> ${esc(c.explicacao)}</li>`).join("")}</ul>
      <div class="quebra-botoes">${botoes}${cenarioAtivo ? '<button type="button" class="restaurar" data-restaurar>Restaurar os dados</button>' : ""}</div>
    </details>`;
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
              ${e.linhas.length ? `<span class="linhas-envolvidas">Linhas envolvidas:</span>${listaOrigem(e.linhas)}` : ""}
            </li>`).join("")}
        </ul>
        ${declarado}
      </div>
    </section>
    ${desenharPanorama(perfil)}
    ${desenharQuebra()}`;
}

function listaOrigem(ids) {
  return `<ul class="origem">${origem(ids, indice).map((l) => `
    <li><code>${esc(l.id)}</code> <span>${esc(l.texto)}</span>${l.arquivo ? ` <a href="data/${esc(l.arquivo)}" target="_blank" rel="noopener">${esc(l.arquivo)}</a>` : ""}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ mostre a conta
function mostrarConta(chave) {
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  if (mes.status !== "ok") return;
  const ex = explicar(chave, mes, perfil, indice);
  const dialogo = $("#prova");
  dialogo.querySelector("#prova-titulo").textContent = ex.titulo;
  dialogo.querySelector("#prova-corpo").innerHTML = `
    <p class="prova-resumo">${esc(ex.resumo)}</p>
    <ul class="prova-contas">${ex.contas.map((c) => `<li${c.startsWith("·") ? ' class="sub"' : ""}>${esc(c.replace(/^· /, ""))}</li>`).join("")}</ul>
    <h3>De onde vêm os números</h3>
    ${listaOrigem(ex.ids)}`;
  dialogo.showModal();
}

// ------------------------------------------------------------------ perguntas
function perguntar(entrada, ehId) {
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  const alvo = ehId ? entrada : interpretar(entrada, perfil, Object.values(extrato.perfis), estado.mes, perfil.meses.map((m) => m.mes));
  const r = alvo.recusa ? alvo : responder(alvo, perfil, mes);
  const caixa = $("#resposta");
  if (r.recusa) {
    caixa.innerHTML = `<div class="resposta-recusa"><p><strong>Não sei responder.</strong> ${esc(r.recusa)}</p>
      <p class="dica">Pergunte sobre saldo, ganho ou perda, rendimento, câmbio, aportes, resgates, taxas, pior ou melhor mês, para um mês ou um período. Por exemplo: "quanto paguei de taxa nos últimos 5 meses?" ou "quanto ganhei entre março e junho?".</p></div>`;
    return;
  }
  const botoes = (r.provas ?? []).map((k) => `<button type="button" class="link" data-prova="${k}">Ver a conta${r.provas.length > 1 ? ` (${{ efeitoAtivo: "fundo", efeitoCambio: "câmbio", aportes: "colocou", resgates: "retirou" }[k] ?? k})` : ""}</button>`).join(" ");
  const ir = r.irPara ? ` <a href="#${estado.perfil}-${r.irPara}">Abrir ${esc(nomeDoMes(r.irPara))}</a>` : "";
  caixa.innerHTML = `<p>${esc(r.texto)}</p><p>${botoes}${ir}</p>
    ${r.ids?.length ? `<details class="recolhivel-pequeno"><summary>Origem da resposta (${r.ids.length} linha${r.ids.length > 1 ? "s" : ""})</summary>${listaOrigem(r.ids)}</details>` : ""}`;
}

// ------------------------------------------------------------------ quebre o extrato
function recalcular(dados) {
  dadosAtuais = dados;
  extrato = calcularExtrato(dados);
  indice = indexarLinhas(dados);
}

function quebrar(id) {
  const c = dadosOriginais.cenarios.find((x) => x.id === id);
  recalcular(aplicarCenario(dadosOriginais, c));
  cenarioAtivo = c;
  if (c.perfil !== "*") estado.perfil = c.perfil;
  estado.mes = c.mes;
  atualizar();
  $("#aviso-teste").scrollIntoView({ behavior: "smooth", block: "start" });
}

function restaurar() {
  recalcular(dadosOriginais);
  cenarioAtivo = null;
  atualizar();
}

function desenharAviso() {
  const aviso = $("#aviso-teste");
  if (!cenarioAtivo) { aviso.hidden = true; aviso.innerHTML = ""; return; }
  aviso.hidden = false;
  aviso.innerHTML = `<p><strong>Modo de teste: ${esc(cenarioAtivo.titulo.toLowerCase())}.</strong> ${esc(cenarioAtivo.explicacao)} Os arquivos de dados não foram alterados.</p>
    <button type="button" class="restaurar" data-restaurar>Restaurar os dados</button>`;
}

function ligarExtrato() {
  const cliques = (ev) => {
    const prova = ev.target.closest("[data-prova]");
    if (prova) return mostrarConta(prova.dataset.prova);
    const pergunta = ev.target.closest("[data-pergunta]");
    if (pergunta) return perguntar(pergunta.dataset.pergunta, true);
    const q = ev.target.closest("[data-quebra]");
    if (q) return quebrar(q.dataset.quebra);
    if (ev.target.closest("[data-restaurar]")) return restaurar();
  };
  $("#extrato").addEventListener("click", cliques);
  $("#aviso-teste").addEventListener("click", cliques);
  $("#extrato").addEventListener("submit", (ev) => {
    if (ev.target.id !== "pergunta-livre") return;
    ev.preventDefault();
    perguntar(ev.target.pergunta.value, false);
  });
  const dialogo = $("#prova");
  dialogo.querySelector("[data-fechar]").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (ev) => { if (ev.target === dialogo) dialogo.close(); });
}

// ------------------------------------------------------------------ ciclo
function atualizar() {
  gravarEndereco();
  desenharControles();
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  // Mantém abertas as seções recolhíveis que a pessoa abriu.
  const abertas = [...document.querySelectorAll("#extrato details[open]")].map((d) => d.id || d.querySelector("h2")?.textContent);
  $("#extrato").innerHTML = desenharMes(perfil, mes);
  for (const d of document.querySelectorAll("#extrato details")) {
    if (abertas.includes(d.id || d.querySelector("h2")?.textContent)) d.open = true;
  }
  desenharAviso();
}

async function iniciar() {
  try {
    const dados = await carregarDados(async (nome) => {
      const r = await fetch(`data/${nome}`);
      if (!r.ok) throw new Error(`não consegui ler data/${nome} (${r.status})`);
      return r.text();
    });
    dadosOriginais = dados;
    recalcular(dados);
  } catch (e) {
    $("#extrato").innerHTML = `<p class="falha">Não foi possível carregar os dados do extrato: ${esc(e.message)}. Recarregue a página para tentar de novo.</p>`;
    return;
  }
  lerEndereco();
  ligarControles();
  ligarExtrato();
  atualizar();
}

iniciar();
