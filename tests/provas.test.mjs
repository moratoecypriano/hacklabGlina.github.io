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
  assert.equal(r[0], "R$ 26.123,99 − R$ 7.746,74 − R$ 21.000,00 + R$ 0,00 = − R$ 2.622,75");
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

test("perguntas: reconhece as perguntas comuns", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = ex.perfis.P1, todos = Object.values(ex.perfis);
  const casos = {
    "Quanto paguei de taxa?": "custos", "quanto o dolar influenciou": "cambio", "Quanto eu aportei": "fluxos",
    "qual foi meu pior mes": "pior", "quanto rendi no ano?": "periodo", "ganhei dinheiro este mês?": "resultado", "quanto tenho hoje": "saldo",
  };
  for (const [t, id] of Object.entries(casos)) assert.equal(interpretar(t, ana, todos).id, id, t);
  for (const q of PERGUNTAS) assert.equal(interpretar(q.texto, ana, todos).id, q.id, q.texto);
});

test("perguntas: recusa previsão, recomendação, imposto, outro investidor, outro ano e o que não sabe", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = ex.perfis.P1, todos = Object.values(ex.perfis);
  for (const t of ["O dólar vai subir?", "devo resgatar agora?", "Quanto vou pagar de imposto?", "e a Carla, quanto ganhou?",
    "quanto rendi em 2024?", "qual a cor do céu?", "vale a pena aportar mais?"]) {
    assert.ok(interpretar(t, ana, todos).recusa, t);
  }
});

test("perguntas: respostas usam os números do motor e citam a origem", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = ex.perfis.P1;
  const jul = ana.meses.find((m) => m.mes === "2026-07");
  const r = responder("resultado", ana, jul);
  assert.match(limpa(r.texto), /perdeu R\$ 2\.622,75/);
  assert.ok(r.ids.length > 0 && r.provas.includes("resultado"));
  const pior = responder("pior", ana, jul);
  assert.equal(pior.irPara, "2026-07");
});

test("perguntas: com um mês quebrado, recusa o acumulado e avisa no pior mês", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios[0]));
  const ana = ex.perfis.P1;
  const jul = ana.meses.find((m) => m.mes === "2026-07");
  assert.ok(responder("periodo", ana, jul).recusa);
  assert.ok(responder("resultado", ana, jul).recusa);
  assert.match(responder("pior", ana, ana.meses[0]).texto, /Atenção: julho de 2026 não pôde ser calculado/);
});
