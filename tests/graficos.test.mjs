// Gráficos: a ponte soma a variação do saldo e o panorama marca os meses em que saldo e resultado se opõem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { aplicarCenario } from "../js/dados.js";
import { cascata, panorama, fundos } from "../js/graficos.js";
import { dadosReais } from "./util.mjs";

const achar = (ex, p, m) => ex.perfis[p].meses.find((x) => x.mes === m);

test("ponte: os itens somam a variação do saldo e o câmbio vem listrado", async () => {
  const ex = calcularExtrato(await dadosReais());
  const html = cascata(achar(ex, "P1", "2026-07"), ex.perfis.P1);
  assert.match(html, /barra [^"]*listrada/);
  assert.match(html, /Rendimento do mês/);
  assert.doesNotMatch(html, /Você colocou/, "aportes ficam só em O que mudou");
  assert.match(html, /aria-label="Resultado do mês/);
});

test("panorama: marca julho da Ana e setembro da Carla, e a tabela tem 12 meses", async () => {
  const ex = calcularExtrato(await dadosReais());
  const ana = panorama(ex.perfis.P1, "2026-07");
  assert.match(ana, /julho de 2026: perdeu R\$ 2\.622,75, embora o saldo tenha subido/);
  const carla = panorama(ex.perfis.P3, "2026-09");
  assert.match(carla, /setembro de 2026: ganhou [^"]+, embora o saldo tenha caído/);
  assert.equal((carla.match(/<tr>/g) ?? []).length, 13);
});

test("panorama: mês bloqueado aparece como não calculado", async () => {
  const dados = await dadosReais();
  const ex = calcularExtrato(aplicarCenario(dados, dados.cenarios[0]));
  assert.match(panorama(ex.perfis.P1, "2026-07"), /julho de 2026: não foi possível calcular/);
});

test("fundos: a Dora vê três fundos, cada um com cota, moeda e resultado", async () => {
  const ex = calcularExtrato(await dadosReais());
  const html = fundos(achar(ex, "P4", "2026-07"), ex.perfis.P4);
  assert.equal((html.match(/class="fundo"/g) ?? []).length, 3);
  assert.match(html, /O euro frente ao real/);
});

test("período nos 12 meses: a soma fecha com o saldo e a ordem dos toques não importa", async () => {
  const { somaDoPeriodo, nomeDoPeriodo } = await import("../js/graficos.js");
  const ex = calcularExtrato(await dadosReais());
  for (const p of Object.values(ex.perfis)) {
    const s = somaDoPeriodo(p, "2026-07", "2026-03");
    assert.equal(s.ini, "2026-03");
    assert.equal(s.meses, 5);
    assert.equal(s.saldoFinal - s.saldoInicial - s.aportes + s.resgates, s.resultado, p.perfil);
  }
  const ana = somaDoPeriodo(ex.perfis.P1, "2026-07", "2026-07");
  assert.equal(ana.resultado, -262275);
  assert.equal(nomeDoPeriodo("2026-03", "2026-07"), "De março a julho de 2026");
  assert.equal(nomeDoPeriodo("2025-11", "2026-02"), "De novembro de 2025 a fevereiro de 2026");
  const quebrado = calcularExtrato(aplicarCenario(await dadosReais(), (await dadosReais()).cenarios[0]));
  const bloq = Object.values(quebrado.perfis).find((p) => p.meses.some((m) => m.status !== "ok"));
  const mesB = bloq.meses.find((m) => m.status !== "ok").mes;
  assert.deepEqual(somaDoPeriodo(bloq, "2025-11", "2026-10").bloqueados, [mesB]);
});

test("index.html: todo módulo carregado com a mesma versão, para o navegador não usar arquivo antigo", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const mapa = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
  const modulos = (await readdir(new URL("../js/", import.meta.url))).filter((f) => f.endsWith(".js") && f !== "abertura.js");
  const versoes = new Set([...html.matchAll(/\?v=([\w-]+)/g)].map((m) => m[1]));
  assert.equal(versoes.size, 1, "uma só versão no index.html");
  for (const f of modulos) assert.ok(mapa[`./js/${f}`]?.endsWith(`?v=${[...versoes][0]}`), `${f} fora do mapa de versões`);
});
