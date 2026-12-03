// T6 a T8: o botão "Quebre o extrato". O extrato precisa recusar o cálculo, apontar as linhas e não contaminar os outros meses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { aplicarCenario } from "../js/dados.js";
import { dadosReais, codigos } from "./util.mjs";

const bloqueados = (perfil) => perfil.meses.filter((m) => m.status !== "ok").map((m) => m.mes);

test("cada cenário de cenarios-quebra.json produz o erro esperado no mês esperado", async () => {
  const dados = await dadosReais();
  assert.equal(dados.cenarios.length, 3);
  for (const c of dados.cenarios) {
    const ex = calcularExtrato(aplicarCenario(dados, c));
    const perfis = c.perfil === "*" ? Object.keys(ex.perfis) : [c.perfil];
    for (const pid of perfis) {
      const m = ex.perfis[pid].meses.find((x) => x.mes === c.mes);
      assert.equal(m.status, "bloqueado", `${c.id} ${pid}`);
      assert.ok(codigos(m).includes(c.erro_esperado), `${c.id} ${pid}: ${codigos(m)}`);
      // Uma linha apagada não pode ser citada; o erro aponta a posição declarada que deixou de bater.
      const citada = c.acao === "remover_movimento" ? m.erros.flatMap((e) => e.linhas).find((id) => id.startsWith(`POS-${pid}-`)) : c.alvo;
      assert.ok(citada && m.erros.some((e) => e.linhas.includes(citada)), `${c.id} ${pid} não cita ${citada}`);
      assert.equal(m.valores, undefined);
      assert.equal(ex.perfis[pid].periodo.status, "bloqueado");
    }
  }
  // Os dados originais continuam intactos.
  assert.equal(calcularExtrato(dados).perfis.P1.meses.every((m) => m.status === "ok"), true);
});

test("T6: linha ausente bloqueia só julho da Ana", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios.find((c) => c.id === "Q1")));
  assert.deepEqual(bloqueados(ex.perfis.P1), ["2026-07"]);
  for (const p of ["P2", "P3", "P4", "P5"]) assert.deepEqual(bloqueados(ex.perfis[p]), []);
  const jul = ex.perfis.P1.meses.find((m) => m.mes === "2026-07");
  assert.deepEqual(codigos(jul), ["E07"]);
  assert.ok(jul.saldoFinalDeclarado.sinal() > 0, "o saldo declarado continua visível, marcado como não conferido");
});

test("T7: linha duplicada bloqueia só março da Carla", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios.find((c) => c.id === "Q2")));
  assert.deepEqual(bloqueados(ex.perfis.P3), ["2026-03"]);
  assert.ok(codigos(ex.perfis.P3.meses.find((m) => m.mes === "2026-03")).includes("E01"));
});

test("T8: câmbio ausente bloqueia agosto e setembro de quem tem fundo em dólar", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios.find((c) => c.id === "Q3")));
  for (const p of ["P1", "P2", "P3", "P4", "P5"]) {
    assert.deepEqual(bloqueados(ex.perfis[p]), ["2026-08", "2026-09"], p);
    const ago = ex.perfis[p].meses.find((m) => m.mes === "2026-08");
    assert.deepEqual(codigos(ago), ["E09"]);
    assert.equal(ago.saldoFinalDeclarado, null, "sem câmbio não há saldo em reais para mostrar");
  }
});
