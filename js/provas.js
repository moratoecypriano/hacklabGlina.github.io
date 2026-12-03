// "Mostre a conta": para cada número da tela, a fórmula com os valores substituídos e as linhas de dados de origem.

import { ZERO } from "./racional.js";
import { centavos, reais, reaisComSinal, dataCurta } from "./frases.js";

const NUM4 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const SIMBOLO = { USD: "US$", EUR: "€", BRL: "R$" };
const NBSP = " ";

const q4 = (q) => NUM4.format(Number(q.fixo(4)));
const emReais = (q) => reais(centavos(q.fixo(2)));
const emReaisSinal = (q) => reaisComSinal(centavos(q.fixo(2)));
const preco = (q, moeda) => `${SIMBOLO[moeda]}${NBSP}${q4(q)}`;
const cambio = (q) => `R$${NBSP}${q4(q)}`;
const curto = (nome) => String(nome ?? "").replace(/\s*\(.*\)$/, "");

/** Índice das linhas de dados por id, para mostrar a origem de cada número. */
export function indexarLinhas(dados) {
  const ativos = Object.fromEntries(dados.ativos.map((a) => [a.ativo, a]));
  const linhas = new Map();
  const nomeFundo = (at) => curto(ativos[at]?.nome ?? at);
  for (const m of dados.movimentos) {
    const tipo = { aporte: "Aporte", resgate: "Resgate", taxa_em_cotas: "Taxa de custódia em cotas" }[m.tipo] ?? m.tipo;
    linhas.set(m.id, { arquivo: "movimentos.csv",
      texto: `${dataCurta(m.data)} · ${tipo} em ${nomeFundo(m.ativo)}: ${NUM4.format(Number(m.quantidade))} cotas a ${SIMBOLO[m.moeda] ?? m.moeda}${NBSP}${NUM4.format(Number(m.preco_unitario))}, câmbio aplicado ${NUM4.format(Number(m.cambio_aplicado))}, tarifa R$${NBSP}${Number(m.tarifa_brl).toFixed(2).replace(".", ",")}` });
  }
  for (const p of dados.posicoes) {
    linhas.set(p.id, { arquivo: "posicoes.csv",
      texto: `${dataCurta(p.data_fechamento)} · ${nomeFundo(p.ativo)}: ${NUM4.format(Number(p.cotas_fechamento))} cotas declaradas no fechamento` });
  }
  for (const p of dados.precos) {
    linhas.set(p.id, { arquivo: "precos.csv",
      texto: `${dataCurta(p.data)} · Preço de uma cota de ${nomeFundo(p.ativo)}: ${SIMBOLO[ativos[p.ativo]?.moeda] ?? ""}${NBSP}${NUM4.format(Number(p.preco))}` });
  }
  for (const c of dados.cambios) {
    const v = c.cambio_referencia === "" ? "sem valor" : `R$${NBSP}${NUM4.format(Number(c.cambio_referencia))}`;
    linhas.set(c.id, { arquivo: "cambios.csv", texto: `${dataCurta(c.data)} · Câmbio de referência de 1 ${c.moeda}: ${v}` });
  }
  return { linhas, nomeFundo };
}

/** Lista de linhas de origem para um conjunto de ids. */
export function origem(ids, indice) {
  return ids.filter(Boolean).map((id) => ({ id, ...(indice.linhas.get(id) ?? { arquivo: "", texto: "linha não encontrada nos dados" }) }));
}

const soma = (lista) => lista.reduce((s, x) => s.add(x), ZERO);

/**
 * Explicação de um número do mês.
 * chave: saldoFinal | saldoInicial | variacao | aportes | resgates | resultado | efeitoAtivo | efeitoCambio | custos
 */
export function explicar(chave, mes, perfil, indice) {
  const fundos = mes.porAtivo;
  const nome = (a) => indice.nomeFundo(a.ativo);
  const varios = fundos.length > 1;
  const pre = (a) => (varios ? `${nome(a)}: ` : "");
  const ops = (tipo) => fundos.flatMap((a) => a.operacoes.filter((o) => !tipo || o.tipo === tipo).map((o) => ({ ...o, fundo: a })));
  const v = mes.valores;
  // Totais exibidos: os mesmos centavos da tela, que fecham a conta.
  const x = Object.fromEntries(Object.entries(mes.exibido).map(([k, val]) => [k, centavos(val)]));
  const xr = (k) => reais(x[k]);
  const xs = (k) => reaisComSinal(x[k]);

  const saldo = (inicio) => fundos.map((a) => {
    const t = inicio ? a.trechos[0] : a.trechos[a.trechos.length - 1];
    const cotas = inicio ? a.cotasAbertura : a.cotasFechamento;
    const p = inicio ? t.p0 : t.p1, r = inicio ? t.r0 : t.r1;
    const valor = cotas.mul(p).mul(r);
    return a.moeda === "BRL"
      ? `${pre(a)}${q4(cotas)} cotas × ${preco(p, a.moeda)} = ${emReais(valor)}`
      : `${pre(a)}${q4(cotas)} cotas × ${preco(p, a.moeda)} × câmbio ${cambio(r)} = ${emReais(valor)}`;
  });

  switch (chave) {
    case "saldoFinal":
    case "saldoInicial": {
      const inicio = chave === "saldoInicial";
      const contas = saldo(inicio);
      if (varios) contas.push(`Soma dos fundos = ${xr(inicio ? "saldoInicial" : "saldoFinal")}`);
      return {
        titulo: inicio ? `Saldo em ${dataCurta(mes.abertura)}` : `Saldo em ${dataCurta(mes.fechamento)}`,
        resumo: "Saldo = cotas × preço da cota × câmbio do dia, para cada fundo.",
        contas, ids: mes.provas[chave],
      };
    }
    case "variacao":
      return {
        titulo: "Quanto o saldo mudou",
        resumo: "Saldo final menos saldo inicial. Inclui o dinheiro que você colocou ou retirou, por isso não é o seu ganho.",
        contas: [`${xr("saldoFinal")} − ${xr("saldoInicial")} = ${reaisComSinal(x.saldoFinal - x.saldoInicial)}`,
          ...saldo(true).map((t) => `Início: ${t}`), ...saldo(false).map((t) => `Fim: ${t}`)],
        ids: [...mes.provas.saldoInicial, ...mes.provas.saldoFinal],
      };
    case "aportes":
      return {
        titulo: "O que você colocou",
        resumo: "Cada aporte: cotas compradas × preço × câmbio aplicado na operação, mais a tarifa.",
        contas: ops("aporte").map((o) => o.fundo.moeda === "BRL"
          ? `${dataCurta(o.data)}, ${pre(o.fundo)}${q4(o.quantidade)} cotas × ${preco(o.preco, o.fundo.moeda)} + tarifa ${emReais(o.tarifa)} = ${emReais(o.pago)}`
          : `${dataCurta(o.data)}, ${pre(o.fundo)}${q4(o.quantidade)} cotas × ${preco(o.preco, o.fundo.moeda)} × ${cambio(o.cambioAplicado)} + tarifa ${emReais(o.tarifa)} = ${emReais(o.pago)}`)
          .concat(ops("aporte").length > 1 ? [`Total = ${xr("aportes")}`] : []),
        ids: mes.provas.aportes,
      };
    case "resgates":
      return {
        titulo: "O que você retirou",
        resumo: "Cada resgate: cotas vendidas × preço × câmbio aplicado na operação, menos a tarifa.",
        contas: ops("resgate").map((o) => `${dataCurta(o.data)}, ${pre(o.fundo)}${q4(o.quantidade)} cotas × ${preco(o.preco, o.fundo.moeda)}${o.fundo.moeda === "BRL" ? "" : ` × ${cambio(o.cambioAplicado)}`} − tarifa ${emReais(o.tarifa)} = ${emReais(o.recebido)}`)
          .concat(ops("resgate").length > 1 ? [`Total = ${xr("resgates")}`] : []),
        ids: mes.provas.resgates,
      };
    case "resultado":
      return {
        titulo: v.resultado.sinal() < 0 ? "O que você perdeu" : "O que você ganhou",
        resumo: "Resultado = saldo final − saldo inicial − o que você colocou + o que você retirou. Assim, o seu próprio dinheiro não conta como ganho nem como perda.",
        contas: [
          `${xr("saldoFinal")} − ${xr("saldoInicial")} − ${xr("aportes")} + ${xr("resgates")} = ${xs("resultado")}`,
          `O mesmo valor pelo outro caminho: cota ${xs("efeitoAtivo")} + câmbio ${xs("efeitoCambio")} − custos ${xr("custos")} = ${xs("resultado")}`,
        ],
        ids: mes.provas.resultado,
      };
    case "efeitoAtivo":
      return {
        titulo: varios ? "Efeito dos fundos" : "Efeito da cota",
        resumo: "Entre uma operação e outra: cotas × quanto o preço mudou × câmbio do início do período. Usar o câmbio do início separa o que é da cota do que é do câmbio.",
        contas: fundos.flatMap((a) => a.trechos.map((t) =>
          `${dataCurta(t.inicio)} a ${dataCurta(t.fim)}, ${pre(a)}${q4(t.cotas)} cotas × (${preco(t.p1, a.moeda)} − ${preco(t.p0, a.moeda)})${a.moeda === "BRL" ? "" : ` × ${cambio(t.r0)}`} = ${emReaisSinal(t.efeitoAtivo)}`))
          .concat([`Total = ${xs("efeitoAtivo")}`]),
        ids: mes.provas.efeitoAtivo,
      };
    case "efeitoCambio": {
      const estrangeiros = fundos.filter((a) => a.moeda !== "BRL");
      return {
        titulo: "Efeito do câmbio",
        resumo: "Entre uma operação e outra: cotas × preço no fim do período × quanto o câmbio mudou. É a parte do resultado que vem só da moeda estrangeira.",
        contas: estrangeiros.flatMap((a) => a.trechos.map((t) =>
          `${dataCurta(t.inicio)} a ${dataCurta(t.fim)}, ${pre(a)}${q4(t.cotas)} cotas × ${preco(t.p1, a.moeda)} × (${cambio(t.r1)} − ${cambio(t.r0)}) = ${emReaisSinal(t.efeitoCambio)}`))
          .concat(fundos.length !== estrangeiros.length ? ["Fundo em reais: sem efeito de câmbio."] : [])
          .concat([`Total = ${xs("efeitoCambio")}`])
          .concat(centavos(v.efeitoCambio.fixo(2)) !== x.efeitoCambio
            ? [`A soma exata dá ${emReaisSinal(v.efeitoCambio)}; no extrato aparece ${xs("efeitoCambio")} para que as parcelas arredondadas fechem com o saldo.`] : []),
        ids: mes.provas.efeitoCambio,
      };
    }
    case "custos": {
      const compra = ops().filter((o) => o.tipo !== "taxa_em_cotas");
      const tarifas = soma(compra.map((o) => o.tarifa));
      const spread = soma(compra.map((o) => o.custo.sub(o.tarifa)));
      const custodia = soma(ops("taxa_em_cotas").map((o) => o.custo));
      const contas = [];
      if (!tarifas.ehZero()) contas.push(`Tarifas das operações (${compra.filter((o) => !o.tarifa.ehZero()).length}): ${emReais(tarifas)}`);
      if (!spread.ehZero()) contas.push(`Diferença entre o câmbio do dia e o câmbio da operação: ${emReais(spread)}`);
      for (const o of compra) {
        if (o.fundo.moeda !== "BRL") contas.push(`· ${dataCurta(o.data)}, ${pre(o.fundo)}${q4(o.quantidade)} cotas × ${preco(o.preco, o.fundo.moeda)} × diferença de ${cambio(o.cambioAplicado.sub(o.cambioReferencia).abs())} = ${emReais(o.custo.sub(o.tarifa))}`);
      }
      if (!custodia.ehZero()) {
        contas.push(`Taxa de custódia, paga em cotas: ${emReais(custodia)}`);
        for (const o of ops("taxa_em_cotas")) contas.push(`· ${pre(o.fundo)}${q4(o.quantidade)} cotas × ${preco(o.preco, o.fundo.moeda)}${o.fundo.moeda === "BRL" ? "" : ` × ${cambio(o.cambioReferencia)}`} = ${emReais(o.custo)}`);
      }
      if (!contas.length) contas.push("Não houve custos neste mês.");
      else contas.push(`Total = ${xr("custos")}`);
      return {
        titulo: "Custos",
        resumo: "Tudo o que você pagou no mês para investir, cada cobrança contada uma vez. A taxa de administração do fundo já está dentro do preço da cota e não é descontada de novo.",
        contas, ids: mes.provas.custos,
      };
    }
    default:
      throw new Error(`número sem explicação: ${chave}`);
  }
}

