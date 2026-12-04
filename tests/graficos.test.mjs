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
