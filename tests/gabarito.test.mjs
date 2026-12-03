// T9: o motor do site contra a planilha-gabarito (gabarito/gabarito.xlsx), calculada por fórmulas de planilha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { dadosReais, gabarito } from "./util.mjs";

const CENTAVO = 0.01;
const CAMPOS = {
  saldo_inicial: "saldoInicial", saldo_final: "saldoFinal", aportes: "aportes", resgates: "resgates",
  efeito_ativo: "efeitoAtivo", efeito_cambio: "efeitoCambio", custos: "custos", resultado: "resultado",
};

test("T9: carteira de cada perfil, mês a mês, bate com o gabarito", async () => {
  const ex = calcularExtrato(await dadosReais());
  const linhas = await gabarito("gabarito-mensal.csv");
  assert.equal(linhas.length, 60);
  for (const g of linhas) {
    const m = ex.perfis[g.perfil].meses.find((x) => x.mes === g.mes);
    const onde = `${g.perfil} ${g.mes}`;
    assert.equal(m.status, "ok", onde);
    for (const [col, k] of Object.entries(CAMPOS)) {
      assert.ok(Math.abs(m.valores[k].num() - Number(g[col])) <= CENTAVO, `${onde} ${col}: motor ${m.valores[k].fixo(6)}, gabarito ${g[col]}`);
    }
    assert.ok(Math.abs(m.retorno.num() - Number(g.retorno)) <= 1e-4, `${onde} retorno`);
    assert.ok(Math.abs((m.saldoMoeda.USD?.num() ?? 0) - Number(g.saldo_final_usd)) <= CENTAVO, `${onde} US$`);
    assert.ok(Math.abs((m.saldoMoeda.EUR?.num() ?? 0) - Number(g.saldo_final_eur)) <= CENTAVO, `${onde} €`);
  }
});

test("T9: cada fundo de cada perfil, mês a mês, bate com o gabarito", async () => {
  const ex = calcularExtrato(await dadosReais());
  const linhas = await gabarito("gabarito-por-ativo.csv");
  assert.equal(linhas.length, 132);
  for (const g of linhas) {
    const m = ex.perfis[g.perfil].meses.find((x) => x.mes === g.mes);
    const a = m.porAtivo.find((x) => x.ativo === g.ativo);
    const onde = `${g.perfil} ${g.ativo} ${g.mes}`;
    for (const [col, k] of Object.entries(CAMPOS)) {
      assert.ok(Math.abs(a.valores[k].num() - Number(g[col])) <= CENTAVO, `${onde} ${col}`);
    }
    assert.ok(Math.abs(a.cotasFechamento.num() - Number(g.cotas_fechamento)) <= 1e-6, `${onde} cotas`);
    assert.ok(Math.abs(a.saldoFinalMoeda.num() - Number(g.saldo_final_moeda)) <= CENTAVO, `${onde} saldo na moeda`);
  }
});

test("casos-história: os números citados no README", async () => {
  const ex = calcularExtrato(await dadosReais());
  const mes = (p, m) => ex.perfis[p].meses.find((x) => x.mes === m).exibido;
  const anaJul = mes("P1", "2026-07");
  assert.equal((Number(anaJul.saldoFinal) - Number(anaJul.saldoInicial)).toFixed(2), "18377.25");
  assert.equal(anaJul.resultado, "-2622.75");
  const carlaSet = mes("P3", "2026-09");
  assert.equal((Number(carlaSet.saldoInicial) - Number(carlaSet.saldoFinal)).toFixed(2), "7642.30");
  assert.equal(carlaSet.resultado, "24853.91");
  const doraJul = ex.perfis.P4.meses.find((x) => x.mes === "2026-07");
  const brunoJul = ex.perfis.P2.meses.find((x) => x.mes === "2026-07");
  assert.equal((doraJul.retorno.num() * 100).toFixed(2), "-1.94");
  assert.equal((brunoJul.retorno.num() * 100).toFixed(2), "-9.70");
});
