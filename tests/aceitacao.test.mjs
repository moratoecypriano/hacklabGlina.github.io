// Testes de aceitação T1 a T5 e T10 (docs/regras-do-calculo.md, seção 8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { casoSimples, dadosReais } from "./util.mjs";

const mesUnico = (dados) => calcularExtrato(dados).perfis.T.meses[0];

test("T1: cota e câmbio em sentidos opostos", () => {
  const m = mesUnico(casoSimples({ cotas: "100", abertura: { p: "10", r: "5" }, fechamento: { p: "10.5", r: "4.8" } }));
  assert.equal(m.status, "ok");
  assert.deepEqual([m.exibido.efeitoAtivo, m.exibido.efeitoCambio, m.exibido.resultado], ["250.00", "-210.00", "40.00"]);
  assert.equal(m.exibido.saldoFinal, "5040.00");
});

test("T2: aporte grande com a cota em queda continua sendo aporte, não ganho", () => {
  const m = mesUnico(casoSimples({
    cotas: "100", abertura: { p: "10", r: "5" }, fechamento: { p: "9", r: "5" },
    movimentos: [{ data: "2025-11-03", tipo: "aporte", q: "200", p: "10", r: "5" }],
  }));
  assert.deepEqual([m.exibido.saldoInicial, m.exibido.saldoFinal, m.exibido.aportes, m.exibido.resultado],
    ["5000.00", "13500.00", "10000.00", "-1500.00"]);
  assert.equal(m.retorno.fixo(4), "-0.1000");
});

test("T3: aporte com spread e tarifa", () => {
  const m = mesUnico(casoSimples({
    cotas: "100", abertura: { p: "10", r: "5" }, fechamento: { p: "9.5", r: "5.1" },
    movimentos: [{ data: "2025-11-14", tipo: "aporte", q: "50", p: "9", r: "5.2", a: "5.25", t: "10.00" }],
  }));
  assert.deepEqual(
    [m.exibido.aportes, m.exibido.efeitoAtivo, m.exibido.efeitoCambio, m.exibido.custos, m.exibido.resultado, m.exibido.saldoFinal],
    ["2372.50", "-110.00", "37.50", "32.50", "-105.00", "7267.50"]);
  assert.equal(m.retorno.fixo(4), "-0.0310");
});

test("T4: resgate total", () => {
  const m = mesUnico(casoSimples({
    cotas: "100", abertura: { p: "10", r: "5" }, fechamento: { p: "12", r: "6" },
    movimentos: [{ data: "2025-11-14", tipo: "resgate", q: "100", p: "11", r: "5.1", a: "5.05", t: "10.00" }],
  }));
  assert.deepEqual([m.exibido.saldoFinal, m.exibido.resgates, m.exibido.custos, m.exibido.resultado],
    ["0.00", "5545.00", "65.00", "545.00"]);
  assert.equal(m.retorno.fixo(4), "0.1220");
});

test("T5: mês sem movimentos tem um único trecho e fecha", async () => {
  const bruno = calcularExtrato(await dadosReais()).perfis.P2.meses.find((m) => m.mes === "2026-01");
  assert.equal(bruno.status, "ok");
  assert.equal(bruno.porAtivo[0].trechos.length, 1);
  const v = bruno.valores;
  assert.ok(v.saldoFinal.eq(v.saldoInicial.add(v.aportes).sub(v.resgates).add(v.efeitoAtivo).add(v.efeitoCambio).sub(v.custos)));
});

test("sem cotas no início do mês, o primeiro subperíodo não entra no retorno", async () => {
  const ana = calcularExtrato(await dadosReais()).perfis.P1.meses[0];
  assert.equal(ana.subperiodos[0].conta, false);
  assert.notEqual(ana.retorno, null);
});

test("T10: carteira diversificada soma os fundos e fecha em todos os meses", async () => {
  const dora = calcularExtrato(await dadosReais()).perfis.P4;
  assert.equal(dora.carteira.length, 3);
  for (const m of dora.meses) {
    assert.equal(m.status, "ok", m.mes);
    for (const k of Object.keys(m.valores)) {
      const soma = m.porAtivo.reduce((s, a) => s.add(a.valores[k]), m.valores[k].sub(m.valores[k]));
      assert.ok(soma.eq(m.valores[k]), `${m.mes} ${k}`);
    }
    assert.ok(m.saldoMoeda.USD.sinal() > 0 && m.saldoMoeda.EUR.sinal() > 0);
  }
});

test("todos os meses reais fecham e o valor exibido fecha ao centavo", async () => {
  const ex = calcularExtrato(await dadosReais());
  for (const p of Object.values(ex.perfis)) {
    assert.equal(p.periodo.status, "ok", p.perfil);
    for (const m of p.meses) {
      assert.equal(m.status, "ok", `${p.perfil} ${m.mes}`);
      const e = Object.fromEntries(Object.entries(m.exibido).map(([k, v]) => [k, Math.round(Number(v) * 100)]));
      assert.equal(e.saldoFinal, e.saldoInicial + e.aportes - e.resgates + e.efeitoAtivo + e.efeitoCambio - e.custos);
      assert.equal(e.resultado, e.efeitoAtivo + e.efeitoCambio - e.custos);
      for (const [k, ids] of Object.entries(m.provas)) {
        const valor = k === "retorno" ? m.retorno : m.valores[k];
        assert.ok(ids.length > 0 || valor.ehZero(), `${p.perfil} ${m.mes} ${k} sem prova`);
      }
    }
  }
});

test("acumulado soma reais e compõe percentuais", async () => {
  const ana = calcularExtrato(await dadosReais()).perfis.P1;
  const soma = ana.meses.reduce((s, m) => s.add(m.valores.resultado), ana.meses[0].valores.resultado.sub(ana.meses[0].valores.resultado));
  assert.ok(soma.eq(ana.periodo.valores.resultado));
  const composto = ana.meses.reduce((f, m) => f * (1 + m.retorno.num()), 1) - 1;
  assert.ok(Math.abs(composto - ana.periodo.retorno.num()) < 1e-9);
  assert.equal(ana.periodo.piorMes, "2026-07");
});

test("T11: fundo em reais não tem efeito de câmbio nem aparece como moeda estrangeira", async () => {
  const { nomeDoCambio, saldoEstrangeiro } = await import("../js/frases.js");
  const elias = calcularExtrato(await dadosReais()).perfis.P5;
  assert.equal(elias.carteira.length, 4);
  for (const m of elias.meses) {
    assert.equal(m.status, "ok", m.mes);
    const fbr = m.porAtivo.find((a) => a.ativo === "FBR");
    assert.ok(fbr.valores.efeitoCambio.ehZero(), m.mes);
    assert.doesNotMatch(saldoEstrangeiro(m), /R\$/);
    assert.ok(!m.provas.saldoFinal.includes(null));
  }
  assert.equal(nomeDoCambio(elias.carteira), "o câmbio");
  assert.equal(nomeDoCambio([{ moeda: "USD" }, { moeda: "BRL" }]), "o dólar");
  const fev = elias.meses.find((m) => m.mes === "2026-02");
  assert.equal(fev.exibido.aportes, "10000.00", "aporte em reais não tem spread");
});

test("escada de complexidade: 1, 1, 2, 3 e 4 fundos", async () => {
  const ex = calcularExtrato(await dadosReais());
  assert.deepEqual(Object.values(ex.perfis).map((p) => p.carteira.length), [1, 1, 2, 3, 4]);
});

test("conversão do saldo: o saldo inteiro pelo dólar do dia, o mesmo para todas as pessoas", async () => {
  const { saldoEstrangeiro, dolarDoDia } = await import("../js/frases.js");
  const ex = calcularExtrato(await dadosReais());
  const porMes = new Map();
  for (const p of Object.values(ex.perfis)) {
    for (const m of p.meses) {
      const d = m.dolar.num();
      assert.ok(d > 4.5 && d < 6.5, `${p.perfil} ${m.mes}: dólar a ${d}`);
      if (porMes.has(m.mes)) assert.equal(porMes.get(m.mes), d, `${m.mes}: mesmo dólar para todos`);
      porMes.set(m.mes, d);
      // saldo em reais ÷ saldo em dólar = o dólar do dia, inclusive para quem tem euro e real
      assert.ok(Math.abs(m.valores.saldoFinal.num() / m.saldoEmDolar.num() - d) < 1e-9, `${p.perfil} ${m.mes}`);
    }
  }
  const elias = ex.perfis.P5.meses.find((m) => m.mes === "2026-07");
  assert.doesNotMatch(saldoEstrangeiro(elias), /€| e /, "uma só conversão, em dólar");
  assert.match(dolarDoDia(elias), /^R\$\s5,\d{2}$/);
});
