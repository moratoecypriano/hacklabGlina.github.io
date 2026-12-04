// "Mostre a conta" e "Pergunte ao extrato": toda resposta tem conta e origem; perguntas fora do escopo são recusadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { explicar, indexarLinhas, origem } from "../js/provas.js";
import { interpretar, responder, PERGUNTAS } from "../js/perguntas.js";
import { aplicarCenario } from "../js/dados.js";
import { dadosReais } from "./util.mjs";

const CHAVES = ["saldoFinal", "saldoInicial", "variacao", "aportes", "resgates", "resultado", "efeitoAtivo", "efeitoCambio", "custos"];
const limpa = (s) => s.replace(/ /g, " ");

test("mostre a conta: todo número de todo mês tem fórmula e linhas de origem que existem nos dados", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(dados);
  const indice = indexarLinhas(dados);
  for (const p of Object.values(ex.perfis)) {
    for (const m of p.meses) {
      for (const k of CHAVES) {
        if ((k === "aportes" || k === "resgates") && m.exibido[k] === "0.00") continue;
        const e = explicar(k, m, p, indice);
        assert.ok(e.titulo && e.resumo && e.contas.length, `${p.perfil} ${m.mes} ${k}`);
        for (const l of origem(e.ids, indice)) assert.notEqual(l.texto, "linha não encontrada nos dados", `${p.perfil} ${m.mes} ${k}: ${l.id}`);
      }
    }
  }
});

test("mostre a conta: os totais da janela são os mesmos centavos da tela", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(dados);
  const indice = indexarLinhas(dados);
  const ana = ex.perfis.P1.meses.find((m) => m.mes === "2026-07");
  const r = explicar("resultado", ana, ex.perfis.P1, indice).contas.map(limpa);
  assert.equal(r[0], "Cota − R$ 2.282,94 + câmbio − R$ 112,24 − custos R$ 227,57 = − R$ 2.622,75");
  assert.equal(r[1], "Conferência pelo saldo: R$ 26.123,99 − R$ 7.746,74 − R$ 21.000,00 + R$ 0,00 = − R$ 2.622,75");
  assert.match(r[1], /= − R\$ 2\.622,75$/);
  const ap = explicar("aportes", ana, ex.perfis.P1, indice).contas.map(limpa);
  assert.equal(ap.length, 3);
  assert.equal(ap[2], "Total = R$ 21.000,00");
  const c = explicar("custos", ana, ex.perfis.P1, indice).contas.map(limpa);
  assert.ok(c.some((l) => l.startsWith("Tarifas das operações (2): R$ 20,00")));
  assert.equal(c[c.length - 1], "Total = R$ 227,57");
});

test("mostre a conta: fundo em reais não mostra câmbio", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(dados);
  const fev = ex.perfis.P5.meses.find((m) => m.mes === "2026-02");
  const e = explicar("efeitoCambio", fev, ex.perfis.P5, indexarLinhas(dados));
  assert.ok(e.contas.includes("Fundo em reais: sem efeito de câmbio."));
  assert.ok(!e.contas.some((l) => l.includes("Fundo Brasil")));
});

test("perguntas: os atalhos da página e algumas formas livres", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = ex.perfis.P1, todos = Object.values(ex.perfis), meses = ana.meses.map((m) => m.mes);
  const jul = ana.meses.find((m) => m.mes === "2026-07");
  for (const q of PERGUNTAS) {
    const r = responder(q.id, ana, jul);
    assert.ok(r.texto && !r.recusa, q.texto);
  }
  assert.equal(interpretar("quanto o dolar influenciou", ana, todos, "2026-07", meses).metrica, "efeitos");
  assert.deepEqual(interpretar("quanto paguei de taxa nos últimos 5 meses?", ana, todos, "2026-07", meses).meses,
    ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07"]);
});

test("perguntas: respostas usam os números do motor e citam a origem", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = ex.perfis.P1;
  const jul = ana.meses.find((m) => m.mes === "2026-07");
  const r = responder("resultado", ana, jul);
  assert.match(limpa(r.texto), /perdeu R\$ 2\.622,75/);
  assert.ok(r.ids.length > 0 && r.provas.includes("resultado"));
  assert.equal(responder("pior", ana, jul).irPara, "2026-07");
  const c = responder("custos", ana, jul);
  assert.equal(limpa(c.texto), "Em julho de 2026, você pagou R$ 227,57: R$ 20,00 de tarifas e R$ 207,57 de diferença de câmbio nas operações.");
});

test("perguntas: com um mês quebrado, recusa o acumulado e avisa no pior mês", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios[0]));
  const ana = ex.perfis.P1;
  const jul = ana.meses.find((m) => m.mes === "2026-07");
  assert.ok(responder("resultado@todos", ana, jul).recusa);
  assert.ok(responder("resultado", ana, jul).recusa);
  assert.match(responder("pior", ana, ana.meses[0]).texto, /Atenção: julho de 2026 não pôde ser calculado/);
});

test("Lina no chat: cada tipo de resposta tem uma pose que existe", async () => {
  const { poseDaLina, POSES } = await import("../js/perguntas.js");
  const { existsSync } = await import("node:fs");
  for (const pose of Object.values(POSES)) assert.ok(existsSync(new URL(`../assets/lina/${pose}.webp`, import.meta.url)), pose);
  assert.equal(poseDaLina({ recusa: "x", tipo: "limite" }), "lina-alerta");
  assert.equal(poseDaLina({ recusa: "x" }), "lina-pensando");
  assert.equal(poseDaLina({ texto: "x" }, "efeitos"), "lina-comparando");
  assert.equal(poseDaLina({ texto: "x", negativo: true }, "resultado"), "lina-alerta");
  assert.equal(poseDaLina({ texto: "x", negativo: false }, "resultado"), "lina-explicando");
});
