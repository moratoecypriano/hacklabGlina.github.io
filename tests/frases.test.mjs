// As frases da Lina: perdas ditas como perdas, partes zeradas omitidas, aporte nunca tratado como ganho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularExtrato } from "../js/motor.js";
import { frasesDoMes, contaArmada, composicao, causas } from "../js/frases.js";
import { dadosReais } from "./util.mjs";

const extrato = async () => calcularExtrato(await dadosReais());
const achar = (ex, p, m) => ex.perfis[p].meses.find((x) => x.mes === m);
const limpo = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.replace(/\u00a0/g, " ")]));

test("Ana em julho: o saldo sobe, mas a frase diz que ela perdeu", async () => {
  const ex = await extrato();
  const f = limpo(frasesDoMes(achar(ex, "P1", "2026-07"), ex.perfis.P1));
  assert.match(f.quanto, /^Você terminou julho de 2026 com R\$ 26\.123,99 \(US\$ [\d.]+,\d{2}\)\.$/);
  assert.equal(f.mudou, "O saldo subiu R$ 18.377,25. Você colocou R$ 21.000,00 e perdeu R$ 2.622,75.");
  assert.equal(f.porque, "A cota atrapalhou em R$ 2.282,94, o dólar atrapalhou em R$ 112,24 e os custos foram R$ 227,57.");
});

test("conta armada fecha: variação do saldo − aportes + resgates = resultado", async () => {
  const ex = await extrato();
  for (const p of Object.values(ex.perfis)) {
    for (const m of p.meses) {
      const c = contaArmada(m);
      assert.equal(c.linhas.reduce((s, l) => s + l.valor, 0), c.total.valor, `${p.perfil} ${m.mes}`);
      const porque = causas(m, p).reduce((s, x) => s + x.valor, 0);
      assert.equal(porque, c.total.valor, `${p.perfil} ${m.mes}: por quê`);
    }
  }
});

test("Bruno sem custos e sem movimento: nada de partes zeradas na frase", async () => {
  const ex = await extrato();
  const f = limpo(frasesDoMes(achar(ex, "P2", "2026-01"), ex.perfis.P2));
  assert.doesNotMatch(f.mudou, /colocou|retirou/);
  assert.doesNotMatch(f.porque, /custos/);
  assert.equal(contaArmada(achar(ex, "P2", "2026-01")).temMovimento, false);
});

test("Carla em março: resgate aparece como retirada, não como perda", async () => {
  const ex = await extrato();
  const f = limpo(frasesDoMes(achar(ex, "P3", "2026-03"), ex.perfis.P3));
  assert.equal(f.mudou, "O saldo caiu R$ 41.064,93. Você retirou R$ 21.191,62 e perdeu R$ 19.873,31.");
});

test("Dora: carteira com duas moedas fala em fundos e câmbio, no plural", async () => {
  const ex = await extrato();
  const f = limpo(frasesDoMes(achar(ex, "P4", "2026-07"), ex.perfis.P4));
  assert.match(f.quanto, /\(US\$ [\d.]+,\d{2}\)\.$/, "o saldo inteiro em dólar, sem separar a parte em euro");
  assert.match(f.porque, /^Os fundos (ajudaram|atrapalharam) .+o câmbio/);
});

test("leitura da Lina: interpreta sem repetir valores", async () => {
  const { leituraDaLina } = await import("../js/frases.js");
  const ex = await extrato();
  const ler = (p, m) => leituraDaLina(achar(ex, p, m), ex.perfis[p]);
  assert.deepEqual(ler("P1", "2026-07"), [
    "O saldo subiu porque você colocou dinheiro, não porque o investimento rendeu.",
    "A queda da cota foi o que mais prejudicou o rendimento.",
  ]);
  assert.equal(ler("P3", "2026-09")[0], "O saldo caiu porque você retirou dinheiro, não porque o investimento perdeu.");
  assert.equal(ler("P3", "2026-09")[1], "A alta do dólar foi o que mais ajudou o rendimento.");
  assert.match(ler("P2", "2026-01")[0], /^Você não colocou nem retirou dinheiro/);
  assert.match(ler("P3", "2026-03")[0], /^Parte da queda do saldo é o dinheiro que você retirou; o resto foi perda/);
  for (const p of Object.values(ex.perfis)) {
    for (const m of p.meses) {
      for (const frase of leituraDaLina(m, p)) assert.doesNotMatch(frase, /R\$/, `${p.perfil} ${m.mes}`);
    }
  }
});

test("O que mudou é uma soma: colocou + retirou + rendimento = variação do saldo, sem aporte negativo", async () => {
  const ex = await extrato();
  for (const p of Object.values(ex.perfis)) {
    for (const m of p.meses) {
      if (m.status !== "ok") continue;
      const c = composicao(m);
      assert.equal(c.linhas.reduce((s, l) => s + l.valor, 0), c.total.valor, `${p.perfil} ${m.mes}`);
      const aporte = c.linhas.find((l) => l.tipo === "entrada");
      if (aporte) assert.ok(aporte.valor > 0, `${p.perfil} ${m.mes}: aporte aparece positivo`);
      const rend = c.linhas.find((l) => l.tipo === "rendimento");
      assert.equal(rend.valor, causas(m, p).reduce((s, x) => s + x.valor, 0), `${p.perfil} ${m.mes}: rendimento = por quê`);
    }
  }
  const ana = composicao(achar(ex, "P1", "2026-07"));
  assert.deepEqual(ana.linhas.map((l) => [l.rotulo, l.valor]), [["Você colocou", 2100000], ["Rendimento do mês", -262275]]);
  assert.deepEqual([ana.total.rotulo, ana.total.valor], ["O saldo subiu", 1837725]);
});
