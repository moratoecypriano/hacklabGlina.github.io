// Interface do visuaLina: lê os dados, roda o motor e desenha o extrato do mês.

import { carregarDados } from "./dados.js";
import { calcularExtrato } from "./motor.js";
import {
  leituraDaLina, composicao, causas, nomeDoMes, dataCurta, reais, reaisComSinal, percentual, saldoEstrangeiro, dolarDoDia, centavos,
} from "./frases.js";
import { cascata, fundos, panorama, resumoPeriodo, somaDoPeriodo, nomeDoPeriodo, ICONES } from "./graficos.js";
import { explicar, indexarLinhas, origem } from "./provas.js";
import { noticiasDoMes } from "./noticias.js";
import { PERGUNTAS, interpretar, responder, poseDaLina, POSES } from "./perguntas.js";

const PADRAO = { perfil: "P1", mes: null }; // abre no mês mais recente
const estado = { ...PADRAO };
let extrato = null;
let dadosOriginais = null;
let dadosAtuais = null;
let indice = null;
let conversa = { perfil: null, mensagens: [] };
// Escolha de período nos 12 meses: ativo = esperando os toques; ini e fim = meses escolhidos.
let periodo = { perfil: null, ativo: false, ini: null, fim: null };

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
  const conta = composicao(mes);
  const itens = causas(mes, perfil);
  const estrangeiro = saldoEstrangeiro(mes);
  const resultado = centavos(mes.exibido.resultado);
  const delta = conta.total.valor;

  // Dinheiro seu (colocou/retirou) fica na cor do texto; rendimento e total ficam verde ou vermelho.
  const linhaConta = (l, extra = "") => `
    <div class="conta-linha ${extra}">
      <span class="rotulo">${l.tipo === "entrada" || l.tipo === "saida" ? ICONES[l.tipo] : ""}${esc(l.rotulo)}</span>
      <button type="button" class="valor num-prova ${l.tipo === "rendimento" ? sentido(l.valor) : ""}" data-prova="${l.prova}" aria-label="${esc(l.rotulo)}: ${reaisComSinal(l.valor)}. Mostrar a conta">${reaisComSinal(l.valor)}</button>
    </div>`;

  let retorno = "";
  if (mes.retorno !== null) {
    const sinalRet = Math.sign(mes.retorno.num());
    const opostos = sinalRet !== 0 && resultado !== 0 && sinalRet !== Math.sign(resultado);
    retorno = `<p class="retorno">Rendimento ${perfil.carteira.length > 1 ? "da carteira" : "da cota"} no mês: <strong>${percentual(mes.retorno)}</strong>, sem contar o dinheiro que entrou ou saiu.${
      opostos ? " O sinal é diferente do resultado em reais por causa dos custos ou do momento em que o dinheiro entrou ou saiu." : ""}</p>`;
  }

  const variacao = delta > 0 ? `<span aria-hidden="true">▲</span> subiu ${reais(delta)} no mês`
    : delta < 0 ? `<span aria-hidden="true">▼</span> caiu ${reais(delta)} no mês` : "não mudou no mês";

  return `
    <section class="bloco" aria-labelledby="t-quanto">
      <h2 id="t-quanto">Quanto você tem</h2>
      <p class="saldo-valor"><button type="button" class="num-prova" data-prova="saldoFinal" aria-label="Saldo: ${reais(centavos(mes.exibido.saldoFinal))}. Mostrar a conta">${reais(centavos(mes.exibido.saldoFinal))}</button></p>
      <p class="saldo-extra">em ${dataCurta(mes.fechamento)}${estrangeiro ? `, o mesmo que ${esc(estrangeiro)} (dólar a ${esc(dolarDoDia(mes))})` : ""}</p>
      <p class="saldo-resultado ${sentido(delta)}">${variacao}</p>
      <p class="dica">Toque em qualquer valor para ver a conta.</p>
    </section>

    <section class="bloco" aria-labelledby="t-mudou">
      <h2 id="t-mudou">O que mudou</h2>
      <div class="mudou-grade">
        <div class="conta">
          ${conta.linhas.map((l) => linhaConta(l)).join("")}
          ${linhaConta(conta.total, `conta-total ${sentido(conta.total.valor)}`)}
        </div>
        <div class="lina" role="group" aria-label="O que a Lina diz">
          <img src="assets/lina/${resultado < 0 ? "lina-alerta-rosto" : "lina-rosto"}.webp" alt="" width="256" height="256">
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
      ${noticiario(perfil, mes)}
      <details class="recolhivel-pequeno">
        <summary>O que é cada linha</summary>
        <dl class="explicacoes">
          ${itens.map((c) => `<div><dt>${c.soCambio ? ICONES.cambio : ""}${esc(c.rotulo)}</dt><dd>${esc(c.explica)}</dd></div>`).join("")}
        </dl>
      </details>
      ${extratoDetalhado(perfil, mes)}
    </section>

    ${desenharPerguntas()}

    <details class="bloco secao-recolhivel">
      <summary><h2>${perfil.carteira.length > 1 ? "Cada fundo no mês" : "O fundo no mês"}</h2><span class="previa">${esc(previaFundos(perfil))}</span></summary>
      ${fundos(mes, perfil)}
      ${retorno}
    </details>

    ${desenharPanorama(perfil)}
`;
}

function desenharPerguntas() {
  return `
    <section class="bloco" id="perguntas" aria-labelledby="t-lina">
      <h2 id="t-lina">Pergunte à Lina</h2>
      <div class="chat" id="chat" aria-live="polite">${desenharConversa()}</div>
      <div class="perguntas-lista" aria-label="Perguntas prontas">
        ${PERGUNTAS.map((q) => `<button type="button" class="pergunta" data-pergunta="${q.id}" aria-pressed="false">${esc(q.texto)}</button>`).join("")}
      </div>
      <form class="pergunta-livre" id="pergunta-livre">
        <label for="pergunta-texto">Ou escreva a sua pergunta</label>
        <div><input id="pergunta-texto" name="pergunta" type="text" autocomplete="off" placeholder="Ex.: quanto paguei de taxa nos últimos 5 meses?"><button type="submit">Perguntar</button></div>
      </form>
    </section>`;
}

function falaDaLina(pose, html) {
  return `<div class="msg msg-lina"><img src="assets/lina/${pose}.webp" alt="" width="400" height="600"><div class="msg-balao">${html}</div></div>`;
}

function desenharConversa() {
  const boasVindas = falaDaLina(POSES.ola, "<p>Oi! Eu respondo com os números do seu extrato. Escolha uma pergunta ou escreva a sua, sobre um mês ou um período.</p>");
  // Só a última pergunta e a resposta; sem pergunta, as boas-vindas.
  if (!conversa.mensagens.length) return boasVindas;
  return conversa.mensagens.slice(-2).map((m) => (m.de === "voce"
    ? `<div class="msg msg-voce"><div class="msg-balao">${esc(m.texto)}</div></div>`
    : falaDaLina(m.pose, m.html))).join("");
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
      <div id="area-periodo">${desenharAreaPeriodo(perfil)}</div>
    </details>`;
}

function desenharAreaPeriodo(perfil) {
  if (periodo.perfil !== perfil.perfil) periodo = { perfil: perfil.perfil, ativo: false, ini: null, fim: null };
  const { ativo, ini, fim } = periodo;
  const selecao = ini ? { ini: fim && fim < ini ? fim : ini, fim: fim && fim > ini ? fim : ini } : null;
  const instrucao = !ativo ? "" : !ini ? "Toque no mês inicial." : "Agora toque no mês final.";
  return `
    <div class="periodo-barra">
      <button type="button" class="botao-periodo" data-periodo="alternar" aria-pressed="${ativo}">${ativo ? "Cancelar" : "Período"}</button>
      <p class="periodo-instrucao" aria-live="polite">${instrucao}</p>
    </div>
    ${panorama(perfil, estado.mes, selecao)}
    ${!ativo && ini && fim ? caixaPeriodo(perfil, ini, fim) : ""}`;
}

function caixaPeriodo(perfil, a, b) {
  const s = somaDoPeriodo(perfil, a, b);
  const titulo = nomeDoPeriodo(s.ini, s.fim);
  if (s.bloqueados) {
    return `<div class="caixa-periodo" role="status"><p class="periodo-titulo">${esc(titulo)}</p>
      <p>Não foi possível calcular: ${esc(s.bloqueados.map(nomeDoMes).join(", "))} tem dados que não fecham.</p></div>`;
  }
  const r = s.resultado;
  const frase = r > 0 ? `<span aria-hidden="true">▲</span> Você ganhou ${reais(r)}` : r < 0 ? `<span aria-hidden="true">▼</span> Você perdeu ${reais(r)}` : "Você não ganhou nem perdeu";
  const fluxo = [s.aportes ? `colocou ${reais(s.aportes)}` : "", s.resgates ? `retirou ${reais(s.resgates)}` : ""].filter(Boolean);
  return `<div class="caixa-periodo" role="status">
    <p class="periodo-titulo">${esc(titulo)}</p>
    <p class="periodo-valor ${sentido(r)}">${frase}</p>
    <p class="periodo-extra">sem contar o dinheiro que você ${fluxo.length ? fluxo.join(" e ") : "colocou ou retirou (não houve)"}. O saldo foi de ${reais(s.saldoInicial)} para ${reais(s.saldoFinal)}.</p>
    <button type="button" class="link" data-periodo="limpar">Limpar período</button>
  </div>`;
}

function redesenharPeriodo() {
  const area = $("#area-periodo");
  if (area) area.innerHTML = desenharAreaPeriodo(extrato.perfis[estado.perfil]);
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
`;
}

function listaOrigem(ids) {
  return `<ul class="origem">${origem(ids, indice).map((l) => `
    <li><code>${esc(l.id)}</code> <span>${esc(l.texto)}</span>${l.arquivo ? ` <a href="data/${esc(l.arquivo)}" target="_blank" rel="noopener">${esc(l.arquivo)}</a>` : ""}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ mostre a conta
/** O que aconteceu no mundo naquele mês, segundo o noticiário dos dados. Meses calmos não mostram nada. */
function noticiario(perfil, mes) {
  const ns = noticiasDoMes(perfil.noticias, mes.mes);
  if (!ns.length) return "";
  return `<div class="noticiario" role="group" aria-label="No noticiário">
    <p class="noticiario-titulo">${ICONES.jornal}No noticiário</p>
    ${ns.map((n) => `<p>${esc(n.texto)}</p>`).join("")}
    <p class="noticiario-fonte">Cenário fictício, como os preços. Com dados reais, este texto viria do noticiário de mercado.</p>
  </div>`;
}

/** Todas as contas do mês abertas de uma vez, para quem quer conferir tudo. */
function extratoDetalhado(perfil, mes) {
  const x = (k) => centavos(mes.exibido[k]);
  const chaves = ["saldoInicial", ...(x("aportes") ? ["aportes"] : []), ...(x("resgates") ? ["resgates"] : []),
    "efeitoAtivo", "efeitoCambio", "custos", "resultado", "variacao", "saldoFinal"];
  const blocos = chaves.map((k) => {
    const ex = explicar(k, mes, perfil, indice);
    return `<section class="detalhe">
      <h3>${esc(ex.titulo)}</h3>
      <p class="prova-resumo">${esc(ex.resumo)}</p>
      <ul class="prova-contas">${ex.contas.map((c) => `<li${c.startsWith("·") ? ' class="sub"' : ""}>${esc(c.replace(/^· /, ""))}</li>`).join("")}</ul>
    </section>`;
  }).join("");
  return `<details class="recolhivel-pequeno extrato-detalhado">
    <summary>Ver todas as contas</summary>
    ${blocos}
  </details>`;
}

function mostrarConta(chave) {
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  if (mes.status !== "ok") return;
  const ex = explicar(chave, mes, perfil, indice);
  const dialogo = $("#prova");
  dialogo.querySelector("#prova-titulo").textContent = ex.titulo;
  dialogo.querySelector("#prova-corpo").innerHTML = `
    <p class="prova-resumo">${esc(ex.resumo)}</p>
    <ul class="prova-contas">${ex.contas.map((c) => `<li${c.startsWith("·") ? ' class="sub"' : ""}>${esc(c.replace(/^· /, ""))}</li>`).join("")}</ul>`;
  dialogo.showModal();
}

// ------------------------------------------------------------------ perguntas
function perguntar(entrada, ehId, rotulo) {
  const perfil = extrato.perfis[estado.perfil];
  const mes = perfil.meses.find((m) => m.mes === estado.mes);
  if (conversa.perfil !== perfil.perfil) conversa = { perfil: perfil.perfil, mensagens: [] };
  const alvo = ehId ? entrada : interpretar(entrada, perfil, Object.values(extrato.perfis), estado.mes, perfil.meses.map((m) => m.mes));
  const r = alvo.recusa ? alvo : responder(alvo, perfil, mes);
  const metrica = ehId ? String(entrada).split("@")[0] : alvo.metrica;
  let html;
  if (r.recusa) {
    html = `<p>${esc(r.recusa)}</p>${r.tipo === "limite" || r.tipo === "bloqueio" ? "" : '<p class="dica">Posso falar de saldo, ganho ou perda, rendimento, câmbio, aportes, resgates, taxas, do pior ou melhor mês e do que aconteceu no mercado, de um mês ou de um período. Por exemplo: "quanto paguei de taxa nos últimos 5 meses?"</p>'}`;
  } else {
    const botoes = (r.provas ?? []).map((k) => `<button type="button" class="link" data-prova="${k}">Ver a conta${r.provas.length > 1 ? ` (${{ efeitoAtivo: "fundo", efeitoCambio: "câmbio", aportes: "colocou", resgates: "retirou" }[k] ?? k})` : ""}</button>`).join(" ");
    const ir = r.irPara ? ` <a href="#${estado.perfil}-${r.irPara}">Abrir ${esc(nomeDoMes(r.irPara))}</a>` : "";
    html = `<p>${esc(r.texto)}</p>${botoes || ir ? `<p>${botoes}${ir}</p>` : ""}`;
  }
  conversa.mensagens.push({ de: "voce", texto: rotulo ?? entrada }, { de: "lina", pose: poseDaLina(r, metrica), html });
  const chat = $("#chat");
  chat.innerHTML = desenharConversa();
  chat.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function recalcular(dados) {
  dadosAtuais = dados;
  extrato = calcularExtrato(dados);
  indice = indexarLinhas(dados);
}




function ligarExtrato() {
  const cliques = (ev) => {
    const botaoPeriodo = ev.target.closest("[data-periodo]");
    if (botaoPeriodo) {
      periodo = botaoPeriodo.dataset.periodo === "limpar" || periodo.ativo
        ? { ...periodo, ativo: false, ini: null, fim: null }
        : { ...periodo, ativo: true, ini: null, fim: null };
      redesenharPeriodo();
      $("#area-periodo .botao-periodo")?.focus();
      return;
    }
    // Escolhendo período: tocar num mês marca o início e depois o fim, em vez de abrir o mês.
    const coluna = ev.target.closest(".coluna");
    if (coluna && periodo.ativo) {
      ev.preventDefault();
      const mes = coluna.getAttribute("href").slice(-7);
      if (!periodo.ini) periodo = { ...periodo, ini: mes };
      else periodo = { ...periodo, fim: mes, ativo: false };
      redesenharPeriodo();
      $(`#area-periodo .coluna[href$="${mes}"]`)?.focus();
      return;
    }
    const prova = ev.target.closest("[data-prova]");
    if (prova) return mostrarConta(prova.dataset.prova);
    // Pergunta pronta: só preenche o campo; a resposta vem ao tocar em "Perguntar".
    const pergunta = ev.target.closest("[data-pergunta]");
    if (pergunta) {
      const campo = $("#pergunta-texto");
      campo.value = pergunta.textContent.trim();
      campo.dataset.atalho = pergunta.dataset.pergunta;
      document.querySelectorAll("[data-pergunta]").forEach((b) => b.setAttribute("aria-pressed", String(b === pergunta)));
      return;
    }
  };
  $("#extrato").addEventListener("click", cliques);
  $("#extrato").addEventListener("submit", (ev) => {
    if (ev.target.id !== "pergunta-livre") return;
    ev.preventDefault();
    const campo = ev.target.pergunta;
    const texto = campo.value;
    const pronta = PERGUNTAS.find((q) => q.id === campo.dataset.atalho && q.texto === texto.trim());
    campo.value = "";
    delete campo.dataset.atalho;
    document.querySelectorAll("[data-pergunta]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    if (pronta) perguntar(pronta.id, true, pronta.texto);
    else perguntar(texto, false);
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
  if (conversa.perfil !== perfil.perfil) conversa = { perfil: perfil.perfil, mensagens: [] };
  // Mantém abertas as seções recolhíveis que a pessoa abriu.
  const abertas = [...document.querySelectorAll("#extrato details[open]")].map((d) => d.id || d.querySelector("h2")?.textContent);
  $("#extrato").innerHTML = desenharMes(perfil, mes);
  for (const d of document.querySelectorAll("#extrato details")) {
    if (abertas.includes(d.id || d.querySelector("h2")?.textContent)) d.open = true;
  }
}

async function iniciar() {
  try {
    const dados = await carregarDados(async (nome) => {
      const r = await fetch(`data/${nome}`, { cache: "no-cache" });
      if (!r.ok) throw new Error(`não consegui ler data/${nome} (${r.status})`);
      return r.text();
    });
    dadosOriginais = dados;
    recalcular(dados);
  } catch (e) {
    $("#extrato").innerHTML = `<p class="falha">Não foi possível carregar os dados do extrato: ${esc(e.message)}. Recarregue a página para tentar de novo.</p>`;
    return;
  }
  if (!estado.mes) { const ms = extrato.perfis[estado.perfil].meses; estado.mes = ms[ms.length - 1].mes; }
  lerEndereco();
  ligarControles();
  ligarExtrato();
  atualizar();
}

iniciar();
