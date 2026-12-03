// Validações E01 a E10 e o aviso A01, em casos pequenos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { casoSimples, codigos } from "./util.mjs";

const base = () => casoSimples({
  cotas: "100", abertura: { p: "10", r: "5" }, fechamento: { p: "11", r: "5.2" },
  movimentos: [{ data: "2025-11-14", tipo: "aporte", q: "10", p: "10.5", r: "5.1", a: "5.151", t: "10.00" }],
});
const mes = (d) => calcularExtrato(d).perfis.T.meses[0];

test("caso-base fecha sem erros", () => {
  assert.equal(mes(base()).status, "ok");
});

test("E01: id repetido", () => {
  const d = base();
  d.movimentos.push({ ...d.movimentos[0] });
  d.posicoes[1].qtd_movimentos = "2";
  d.posicoes[1].cotas_fechamento = "120.0000";
  assert.ok(codigos(mes(d)).includes("E01"));
});

test("E02: campo vazio ou número com vírgula", () => {
  const d = base();
  d.movimentos[0].quantidade = "10,0";
  assert.ok(codigos(mes(d)).includes("E02"));
  const d2 = base();
  d2.movimentos[0].tarifa_brl = "";
  assert.ok(codigos(mes(d2)).includes("E02"));
});

test("E02: data ilegível bloqueia todos os meses do perfil", () => {
  const d = base();
  d.movimentos[0].data = "14/11/2025";
  assert.ok(codigos(mes(d)).includes("E02"));
});

test("E03: tipo desconhecido, moeda trocada e fim de semana", () => {
  const d = base(); d.movimentos[0].tipo = "bonus";
  assert.ok(codigos(mes(d)).includes("E03"));
  const d2 = base(); d2.movimentos[0].moeda = "EUR";
  assert.ok(codigos(mes(d2)).includes("E03"));
  const d3 = base(); d3.movimentos[0].data = "2025-11-15";
  d3.precos.push({ id: "PRC-F-2025-11-15", data: "2025-11-15", ativo: "F", preco: "10.5" });
  d3.cambios.push({ id: "CAM-USD-2025-11-15", data: "2025-11-15", moeda: "USD", cambio_referencia: "5.1" });
  assert.ok(codigos(mes(d3)).includes("E03"));
});

test("E03: data fora do período vira aviso do perfil e não entra em mês nenhum", () => {
  const d = base(); d.movimentos[0].data = "2025-12-05";
  const ex = calcularExtrato(d).perfis.T;
  assert.ok(ex.errosForaDoPeriodo.some((e) => e.codigo === "E03"));
  assert.ok(codigos(ex.meses[0]).includes("E07"), "a posição declarada ainda espera a operação");
});

test("E04: spread com sinal errado e quantidade zero", () => {
  const d = base(); d.movimentos[0].cambio_aplicado = "5.0";
  assert.ok(codigos(mes(d)).includes("E04"));
  const d2 = base(); d2.movimentos[0].quantidade = "0";
  assert.ok(codigos(mes(d2)).includes("E04"));
});

test("E05: preço da operação diferente da tabela", () => {
  const d = base(); d.movimentos[0].preco_unitario = "10.6";
  assert.ok(codigos(mes(d)).includes("E05"));
});

test("E06: resgate maior que a posição", () => {
  const d = casoSimples({
    cotas: "10", abertura: { p: "10", r: "5" }, fechamento: { p: "10", r: "5" },
    movimentos: [{ data: "2025-11-14", tipo: "resgate", q: "20", p: "10", r: "5" }],
  });
  assert.ok(codigos(mes(d)).includes("E06"));
});

test("E07: quantidade declarada diferente", () => {
  const d = base(); d.posicoes[1].cotas_fechamento = "111.0000";
  assert.deepEqual(codigos(mes(d)), ["E07"]);
});

test("E08: abertura diferente do fechamento anterior", () => {
  const d = base(); d.posicoes[1].cotas_abertura = "99";
  assert.ok(codigos(mes(d)).includes("E08"));
});

test("E09: falta o preço de fechamento", () => {
  const d = base(); d.precos = d.precos.filter((p) => p.data !== "2025-11-28");
  assert.deepEqual(codigos(mes(d)), ["E09"]);
});

test("A01: duas operações iguais exceto o id calculam e avisam", () => {
  const d = base();
  d.movimentos.push({ ...d.movimentos[0], id: "MOV-0002" });
  d.posicoes[1].qtd_movimentos = "2";
  d.posicoes[1].cotas_fechamento = "120.0000";
  const m = mes(d);
  assert.equal(m.status, "ok");
  assert.deepEqual(m.avisos.map((a) => a.codigo), ["A01"]);
});

test("mês bloqueado não mostra decomposição, só o motivo e as linhas", () => {
  const d = base(); d.posicoes[1].cotas_fechamento = "111.0000";
  const m = mes(d);
  assert.equal(m.status, "bloqueado");
  assert.equal(m.exibido, undefined);
  assert.ok(m.erros[0].mensagem.length > 0 && m.erros[0].linhas.includes("POS-T-F-2025-11"));
});
