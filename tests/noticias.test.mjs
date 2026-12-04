// Noticiário: cada notícia combina com os números do mês, só aparece para quem tem o fundo ou a moeda citados,
// e a Lina responde "por que" repetindo a fonte, sem inventar causa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { lerConfere, noticiasDoMes, noticiaPrincipal } from "../js/noticias.js";
import { interpretar, responder } from "../js/perguntas.js";
import { dadosReais } from "./util.mjs";

/** Último valor de cada mês, direto dos CSVs (caminho independente do motor). */
function fechamentos(linhas, chave, campo) {
  const f = new Map();
  for (const l of [...linhas].sort((a, b) => a.data.localeCompare(b.data))) {
    if (!f.has(l[chave])) f.set(l[chave], new Map());
    f.get(l[chave]).set(l.data.slice(0, 7), Number(l[campo]));
  }
  return f;
}
const anterior = (mes) => {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
};

test("cada notícia diz o que os números mostram: se a frase diz que subiu, subiu", async () => {
  const dados = await dadosReais();
  const serie = new Map([...fechamentos(dados.precos, "ativo", "preco"), ...fechamentos(dados.cambios, "moeda", "cambio_referencia")]);
  assert.ok(dados.noticias.length >= 8);
  for (const n of dados.noticias) {
    const itens = lerConfere(n.confere);
    assert.ok(itens.length, `${n.id} sem conferência`);
    for (const { alvo, sentido } of itens) {
      const s = serie.get(alvo);
      assert.ok(s, `${n.id}: ${alvo} não existe nos dados`);
      const ini = s.get(anterior(n.mes)), fim = s.get(n.mes);
      assert.ok(ini && fim, `${n.id}: sem preço de ${alvo} em ${n.mes}`);
      assert.ok(["sobe", "cai"].includes(sentido), `${n.id}: sentido ${sentido}`);
      assert.equal(fim > ini ? "sobe" : "cai", sentido, `${n.id}: ${alvo} em ${n.mes}`);
    }
    assert.doesNotMatch(n.texto, /R\$|US\$|\d+,\d|%/, `${n.id}: notícia não traz números`);
    assert.ok(n.resumo && n.resumo.length <= 90, `${n.id}: resumo curto para o balão da Lina`);
    assert.doesNotMatch(n.resumo, /R\$|US\$|\d+,\d|%/, `${n.id}: resumo sem números`);
  }
});

test("cada pessoa só vê notícias dos seus fundos e das suas moedas", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ids = (p, m) => noticiasDoMes(ex.perfis[p].noticias, m).map((n) => n.id);
  assert.deepEqual(ids("P2", "2026-07"), ["NOT-07"]);
  assert.deepEqual(ids("P1", "2026-09"), ["NOT-09"], "Ana tem dólar: vê a véspera da eleição");
  assert.deepEqual(ids("P3", "2026-03"), ["NOT-03", "NOT-04"]);
  assert.deepEqual(ids("P1", "2026-06"), [], "mês calmo, sem notícia");
  assert.equal(ex.perfis.P5.noticias.length, 10, "Elias tem todos os fundos e moedas");
});

test("Lina: \"por que\" responde com a notícia do mês e cita a fonte fictícia", async () => {
  const ex = calcularExtrato(await dadosReais());
  const meses = (p) => ex.perfis[p].meses.map((m) => m.mes);
  const pergunta = (p, sel, texto) => {
    const perfil = ex.perfis[p];
    const alvo = interpretar(texto, perfil, Object.values(ex.perfis), sel, meses(p));
    return { alvo, r: alvo.recusa ? alvo : responder(alvo, perfil, perfil.meses.find((m) => m.mes === sel)) };
  };

  const carla = pergunta("P3", "2026-09", "Por que o dólar subiu?");
  assert.equal(carla.alvo.metrica, "noticia");
  assert.equal(carla.alvo.assunto, "moeda");
  assert.match(carla.r.texto, /cenário fictício/);
  assert.match(carla.r.texto, /eleições no Brasil/);

  const ana = pergunta("P1", "2026-10", "por que a cota caiu em julho?");
  assert.deepEqual(ana.alvo.meses, ["2026-07"]);
  assert.match(ana.r.texto, /empresas de tecnologia/);

  const calmo = pergunta("P1", "2026-06", "por que o dólar mudou?");
  assert.match(calmo.r.texto, /não registra nenhum acontecimento que explique o câmbio/);

  assert.equal(responder("noticia", ex.perfis.P1, ex.perfis.P1.meses.find((m) => m.mes === "2026-10")).texto.includes("primeiro turno"), true);
  assert.equal(pergunta("P1", "2026-10", "o dólar vai subir?").r.tipo, "limite", "previsão continua recusada");
});

test("balão da Lina: cita a notícia do assunto que mais pesou no mês", async () => {
  const ex = calcularExtrato(await dadosReais());
  const principal = (p, m) => noticiaPrincipal(ex.perfis[p].noticias, ex.perfis[p].meses.find((x) => x.mes === m))?.id ?? null;
  assert.equal(principal("P3", "2026-09"), "NOT-09", "Carla: o dólar pesou mais que os fundos");
  assert.equal(principal("P1", "2026-07"), "NOT-07", "Ana: a queda da cota pesou mais");
  assert.equal(principal("P1", "2026-06"), null, "mês calmo, sem notícia no balão");
});
