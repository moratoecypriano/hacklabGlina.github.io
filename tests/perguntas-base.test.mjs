// Base de 100 perguntas do "Pergunte ao extrato": interpretação (o quê + período) e respostas sem erro.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calcularExtrato } from "../js/motor.js";
import { interpretar, responder } from "../js/perguntas.js";
import { dadosReais } from "./util.mjs";

const base = JSON.parse(await readFile(new URL("./perguntas-base.json", import.meta.url), "utf8"));

function esperado(spec, sel, meses) {
  if (spec === "recusa") return "recusa";
  const [metrica, esc] = spec.split("@");
  let lista;
  if (esc === "sel") lista = [sel];
  else if (esc === "todos") lista = meses;
  else if (esc.includes("..")) { const [a, b] = esc.split(".."); lista = meses.slice(meses.indexOf(a), meses.indexOf(b) + 1); }
  else lista = [esc];
  return `${metrica}@${lista.join(",")}`;
}

test("base de 100 perguntas: interpretação correta e resposta sem erro", async () => {
  assert.equal(base.perguntas.length, 100);
  const ex = calcularExtrato(await dadosReais());
  const todos = Object.values(ex.perfis);
  const falhas = [];
  for (const [pergunta, spec, ctx] of base.perguntas) {
    const { perfil: pid, mes: sel } = { ...base.padrao, ...ctx };
    const perfil = ex.perfis[pid];
    const meses = perfil.meses.map((m) => m.mes);
    const r = interpretar(pergunta, perfil, todos, sel, meses);
    const obtido = r.recusa ? "recusa" : `${r.metrica}@${r.meses.join(",")}`;
    const quer = esperado(spec, sel, meses);
    if (obtido !== quer) { falhas.push(`"${pergunta}": esperado ${quer}, obtido ${obtido}`); continue; }
    if (!r.recusa) {
      const resp = responder(r, perfil, perfil.meses.find((m) => m.mes === sel));
      if (!resp.texto || resp.texto.includes("undefined") || resp.texto.includes("NaN")) falhas.push(`"${pergunta}": resposta ruim: ${JSON.stringify(resp)}`);
    }
  }
  const acertos = base.perguntas.length - falhas.length;
  console.log(`acertos: ${acertos}/${base.perguntas.length}`);
  assert.deepEqual(falhas, []);
});
