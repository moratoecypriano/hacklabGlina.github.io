// Motor do visuaLina: valida os dados, decompõe cada mês e aponta a origem de cada número.
// Implementa docs/regras-do-calculo.md. Toda conta é exata (js/racional.js); arredonda só na exibição.

import { Q, ZERO, UM } from "./racional.js";
import { noticiasDaCarteira } from "./noticias.js";

export const MENSAGENS = {
  E01: "Há mais de uma linha com o mesmo identificador.",
  E02: "Uma linha tem campo vazio ou em formato inválido.",
  E03: "Uma linha tem tipo, perfil, fundo, moeda ou data que não reconhecemos.",
  E04: "Uma linha tem quantidade, preço, câmbio ou tarifa impossível.",
  E05: "O preço ou o câmbio de uma operação não confere com a tabela do dia.",
  E06: "As cotas ficariam negativas.",
  E07: "As operações do mês não batem com as cotas declaradas no fechamento. Pode faltar ou sobrar uma linha.",
  E08: "As cotas na abertura do mês não batem com o fechamento do mês anterior.",
  E09: "Falta o preço ou o câmbio de uma data necessária.",
  E10: "As parcelas arredondadas não fecham com o saldo.",
  A01: "Há duas operações iguais no mesmo mês. O mês fecha, mas vale confirmar se as duas aconteceram.",
};

const TIPOS = new Set(["aporte", "resgate", "taxa_em_cotas"]);
const CAMPOS_MOV = ["id", "perfil", "ativo", "data", "tipo", "quantidade", "preco_unitario", "moeda",
  "cambio_referencia", "cambio_aplicado", "tarifa_brl"];
const NUMERICOS = ["quantidade", "preco_unitario", "cambio_referencia", "cambio_aplicado", "tarifa_brl"];
const TOLERANCIA_E10 = Q.de("0.06"); // R$ 0,01 por parcela arredondada (6 parcelas)

const txt = (v) => String(v ?? "").trim();
const unicos = (lista) => [...new Set(lista.filter(Boolean))];

function dataValida(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function fimDeSemana(s) {
  const w = new Date(`${s}T00:00:00Z`).getUTCDay();
  return w === 0 || w === 6;
}

function erro(codigo, detalhe, linhas = []) {
  return { codigo, mensagem: MENSAGENS[codigo], detalhe, linhas: unicos(linhas) };
}

const COTAS = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const cotasBR = (q) => COTAS.format(Number(q.fixo(4)));

const porDataEId = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// ----------------------------------------------------------------- índices

function tabela(linhas, grupo, campo) {
  const m = new Map();
  for (const r of linhas) {
    const v = txt(r[campo]);
    const valor = Q.ehNumero(v) && Q.de(v).sinal() > 0 ? Q.de(v) : null;
    m.set(`${txt(r[grupo])}|${txt(r.data)}`, { id: r.id, valor });
  }
  return m;
}

function indexar(dados) {
  const ativos = new Map(dados.ativos.map((a) => [a.ativo, a]));
  const perfis = new Map(dados.perfis.map((p) => [p.perfil, p]));
  const precos = tabela(dados.precos, "ativo", "preco");
  const cambios = tabela(dados.cambios, "moeda", "cambio_referencia");

  // Posições: perfil -> ativo -> lista ordenada por mês (a inicial primeiro).
  const posicoes = new Map();
  for (const p of dados.posicoes) {
    if (!posicoes.has(p.perfil)) posicoes.set(p.perfil, new Map());
    const porAtivo = posicoes.get(p.perfil);
    if (!porAtivo.has(p.ativo)) porAtivo.set(p.ativo, []);
    porAtivo.get(p.ativo).push(p);
  }
  const calendario = new Map(); // perfil -> {inicio, fim, meses: [{mes, abertura, fechamento}]}
  for (const [pid, porAtivo] of posicoes) {
    for (const lista of porAtivo.values()) lista.sort((a, b) => (a.mes < b.mes ? -1 : 1));
    const fech = new Map();
    let inicio = null;
    for (const lista of porAtivo.values()) {
      for (const p of lista) {
        if (p.tipo === "inicial") inicio = inicio && inicio < p.data_fechamento ? inicio : p.data_fechamento;
        else if (!fech.has(p.mes)) fech.set(p.mes, p.data_fechamento);
      }
    }
    const meses = [...fech.keys()].sort();
    const lista = meses.map((mes, i) => ({ mes, abertura: i ? fech.get(meses[i - 1]) : inicio, fechamento: fech.get(mes) }));
    calendario.set(pid, { inicio, fim: lista.length ? lista[lista.length - 1].fechamento : inicio, meses: lista });
  }

  return {
    ativos, perfis, posicoes, calendario,
    preco: (ativo, data) => precos.get(`${ativo}|${data}`) ?? { id: `PRC-${ativo}-${data}`, valor: null },
    // Fundo em reais: câmbio 1 por definição, sem linha na tabela de câmbios e sem efeito cambial.
    cambio: (moeda, data) => (moeda === "BRL" ? { id: null, valor: UM }
      : cambios.get(`${moeda}|${data}`) ?? { id: `CAM-${moeda}-${data}`, valor: null }),
    carteira: (pid) => [...(posicoes.get(pid)?.keys() ?? [])],
  };
}

// ----------------------------------------------------- validação das linhas

function validarMovimentos(ctx, movimentos) {
  const contagem = new Map();
  for (const m of movimentos) contagem.set(txt(m.id), (contagem.get(txt(m.id)) ?? 0) + 1);

  const grupos = new Map(); // "perfil|mes" ou "perfil|*" -> {erros, validos, todos}
  const foraDoPeriodo = new Map(); // perfil -> erros que não pertencem a nenhum mês do extrato
  const errosGerais = [];
  const grupo = (pid, mes) => {
    const k = `${pid}|${mes}`;
    if (!grupos.has(k)) grupos.set(k, { erros: [], validos: [], todos: [] });
    return grupos.get(k);
  };

  for (const m of movimentos) {
    const id = txt(m.id);
    const errs = [];
    const vazios = CAMPOS_MOV.filter((c) => txt(m[c]) === "");
    const malformados = NUMERICOS.filter((c) => txt(m[c]) !== "" && !Q.ehNumero(m[c]));
    const data = txt(m.data);
    const dataOk = dataValida(data);
    if (vazios.length || malformados.length || (data !== "" && !dataOk)) {
      const partes = [];
      if (vazios.length) partes.push(`vazio: ${vazios.join(", ")}`);
      if (malformados.length) partes.push(`não numérico: ${malformados.join(", ")}`);
      if (data !== "" && !dataOk) partes.push(`data inválida: ${data}`);
      errs.push(erro("E02", `Linha ${id || "sem id"} (${partes.join("; ")}).`, [id]));
    }
    if ((contagem.get(id) ?? 0) > 1) errs.push(erro("E01", `O id ${id} aparece ${contagem.get(id)} vezes.`, [id]));

    const pid = txt(m.perfil);
    const perfilOk = ctx.perfis.has(pid);
    const ativo = ctx.ativos.get(txt(m.ativo));
    const cal = ctx.calendario.get(pid);
    if (!perfilOk) errs.push(erro("E03", `Perfil desconhecido: "${pid}" na linha ${id}.`, [id]));
    if (txt(m.tipo) && !TIPOS.has(txt(m.tipo))) errs.push(erro("E03", `Tipo desconhecido: "${m.tipo}" na linha ${id}.`, [id]));
    if (txt(m.ativo) && !ativo) errs.push(erro("E03", `Fundo desconhecido: "${m.ativo}" na linha ${id}.`, [id]));
    if (ativo && txt(m.moeda) && txt(m.moeda) !== ativo.moeda) {
      errs.push(erro("E03", `A linha ${id} diz ${m.moeda}, mas ${ativo.ativo} é cotado em ${ativo.moeda}.`, [id]));
    }
    if (ativo && perfilOk && !ctx.carteira(pid).includes(ativo.ativo)) {
      errs.push(erro("E03", `${ativo.ativo} não faz parte da carteira declarada de ${pid} (linha ${id}).`, [id]));
    }
    let fora = false;
    if (dataOk) {
      if (fimDeSemana(data)) errs.push(erro("E03", `A linha ${id} tem data em fim de semana (${data}).`, [id]));
      if (cal && (data <= cal.inicio || data > cal.fim)) fora = true;
    }

    const numerosOk = !NUMERICOS.some((c) => !Q.ehNumero(m[c]));
    if (numerosOk) {
      const [q, p, r, a, t] = NUMERICOS.map((c) => Q.de(m[c]));
      const problemas = [];
      if (q.sinal() <= 0) problemas.push("quantidade não positiva");
      if (p.sinal() <= 0) problemas.push("preço não positivo");
      if (r.sinal() <= 0 || a.sinal() <= 0) problemas.push("câmbio não positivo");
      if (t.sinal() < 0) problemas.push("tarifa negativa");
      if (m.tipo === "aporte" && a.lt(r)) problemas.push("no aporte, o câmbio aplicado não pode ser menor que o de referência");
      if (m.tipo === "resgate" && a.gt(r)) problemas.push("no resgate, o câmbio aplicado não pode ser maior que o de referência");
      if (problemas.length) errs.push(erro("E04", `Linha ${id}: ${problemas.join("; ")}.`, [id]));

      if (dataOk && ativo) {
        const pt = ctx.preco(ativo.ativo, data);
        const ct = ctx.cambio(ativo.moeda, data);
        if (!pt.valor) errs.push(erro("E09", `Falta o preço de ${ativo.ativo} em ${data} (linha ${id}).`, [id, pt.id]));
        else if (!pt.valor.eq(p)) errs.push(erro("E05", `Linha ${id}: preço ${m.preco_unitario}, tabela ${pt.valor.fixo(4)}.`, [id, pt.id]));
        if (!ct.valor) errs.push(erro("E09", `Falta o câmbio de ${ativo.moeda} em ${data} (linha ${id}).`, [id, ct.id]));
        else if (!ct.valor.eq(r)) errs.push(erro("E05", `Linha ${id}: câmbio ${m.cambio_referencia}, tabela ${ct.valor.fixo(4)}.`, [id, ct.id]));
      }
    }

    if (!perfilOk) { errosGerais.push(...errs); continue; }
    if (fora) {
      if (!foraDoPeriodo.has(pid)) foraDoPeriodo.set(pid, []);
      foraDoPeriodo.get(pid).push(erro("E03", `A linha ${id} tem data fora do período do extrato (${data}).`, [id]), ...errs);
      continue;
    }
    const g = grupo(pid, dataOk ? data.slice(0, 7) : "*");
    g.erros.push(...errs);
    g.todos.push(m);
    if (!errs.length) g.validos.push(m);
  }
  return { grupos, foraDoPeriodo, errosGerais };
}

// ----------------------------------------------------------- cálculo do mês

function dinheiroECusto(m) {
  const [q, p, r, a, t] = NUMERICOS.map((c) => Q.de(m[c]));
  if (m.tipo === "aporte") return { cotas: q, pago: q.mul(p).mul(a).add(t), recebido: ZERO, custo: q.mul(p).mul(a.sub(r)).add(t) };
  if (m.tipo === "resgate") return { cotas: q.neg(), pago: ZERO, recebido: q.mul(p).mul(a).sub(t), custo: q.mul(p).mul(r.sub(a)).add(t) };
  return { cotas: q.neg(), pago: ZERO, recebido: ZERO, custo: q.mul(p).mul(r) };
}

function calcularMes(ctx, pid, periodo, validacao) {
  const { mes, abertura, fechamento } = periodo;
  const g = validacao.grupos.get(`${pid}|${mes}`) ?? { erros: [], validos: [], todos: [] };
  const geral = validacao.grupos.get(`${pid}|*`);
  const erros = [...g.erros, ...(geral?.erros ?? [])];
  const avisos = [];
  const fundos = [];

  for (const at of ctx.carteira(pid)) {
    const moeda = ctx.ativos.get(at)?.moeda;
    const lista = ctx.posicoes.get(pid).get(at);
    const i = lista.findIndex((p) => p.mes === mes && p.tipo === "mensal");
    const pos = lista[i];
    const ant = i > 0 ? lista[i - 1] : null;
    if (!pos) { erros.push(erro("E07", `Falta a posição declarada de ${at} em ${mes}.`)); continue; }
    if (!Q.ehNumero(pos.cotas_abertura) || !Q.ehNumero(pos.cotas_fechamento) || !/^\d+$/.test(txt(pos.qtd_movimentos))) {
      erros.push(erro("E02", `A posição ${pos.id} tem campo vazio ou inválido.`, [pos.id]));
      continue;
    }
    if (!ant || !Q.ehNumero(ant.cotas_fechamento) || !Q.de(ant.cotas_fechamento).eq(pos.cotas_abertura)) {
      erros.push(erro("E08", `${pos.id} abre com ${pos.cotas_abertura} cotas; o fechamento anterior declara ${ant?.cotas_fechamento ?? "nada"}.`, [pos.id, ant?.id]));
    }
    const p0 = ctx.preco(at, abertura), r0 = ctx.cambio(moeda, abertura);
    const p1 = ctx.preco(at, fechamento), r1 = ctx.cambio(moeda, fechamento);
    for (const [t, nome, dt] of [[p0, `o preço de ${at}`, abertura], [r0, `o câmbio de ${moeda}`, abertura],
      [p1, `o preço de ${at}`, fechamento], [r1, `o câmbio de ${moeda}`, fechamento]]) {
      if (!t.valor) erros.push(erro("E09", `Falta ${nome} em ${dt}.`, [t.id]));
    }

    const todos = g.todos.filter((m) => txt(m.ativo) === at).sort(porDataEId);
    let h = Q.de(pos.cotas_abertura);
    let negativo = null;
    for (const m of todos) {
      if (!Q.ehNumero(m.quantidade)) continue;
      h = m.tipo === "aporte" ? h.add(m.quantidade) : h.sub(m.quantidade);
      if (h.sinal() < 0 && !negativo) negativo = m.id;
    }
    if (negativo) erros.push(erro("E06", `As cotas de ${at} ficam negativas depois da linha ${negativo}.`, [negativo, pos.id]));
    const declaradas = Q.de(pos.cotas_fechamento);
    const qtd = Number(pos.qtd_movimentos);
    if (!h.eq(declaradas) || todos.length !== qtd) {
      const partes = [];
      const ops = (n) => `${n} ${n === 1 ? "operação" : "operações"}`;
      if (todos.length !== qtd) partes.push(`os dados têm ${ops(todos.length)}, mas a posição declarada conta ${ops(qtd)}`);
      if (!h.eq(declaradas)) partes.push(`pelas operações ficariam ${cotasBR(h)} cotas, e a posição declara ${cotasBR(declaradas)}`);
      const nomeFundo = String(ctx.ativos.get(at)?.nome ?? at).replace(/\s*\(.*\)$/, "");
      erros.push(erro("E07", `${nomeFundo}: ${partes.join("; ")}.`, [pos.id, ...todos.map((m) => m.id)]));
    }
    fundos.push({ ativo: at, moeda, pos, ant, p0, r0, p1, r1, movs: g.validos.filter((m) => txt(m.ativo) === at).sort(porDataEId) });
  }

  // A01: operações idênticas exceto o id.
  const vistos = new Map();
  for (const m of g.validos) {
    const k = CAMPOS_MOV.filter((c) => c !== "id").map((c) => txt(m[c])).join("|");
    if (vistos.has(k)) avisos.push(erro("A01", `As linhas ${vistos.get(k)} e ${m.id} são iguais, exceto o id.`, [vistos.get(k), m.id]));
    else vistos.set(k, m.id);
  }

  // Datas de corte da carteira (retorno) precisam de preço e câmbio de todos os fundos.
  const cortes = unicos([abertura, ...g.validos.map((m) => m.data), fechamento]).sort();
  if (!erros.length) {
    for (const f of fundos) {
      for (const d of cortes) {
        const pt = ctx.preco(f.ativo, d), ct = ctx.cambio(f.moeda, d);
        if (!pt.valor) erros.push(erro("E09", `Falta o preço de ${f.ativo} em ${d}.`, [pt.id]));
        if (!ct.valor) erros.push(erro("E09", `Falta o câmbio de ${f.moeda} em ${d}.`, [ct.id]));
      }
    }
  }

  const base = { mes, abertura, fechamento, erros: dedup(erros), avisos };
  if (erros.length) return { ...base, status: "bloqueado", saldoFinalDeclarado: saldoDeclarado(fundos) };

  // ------------------------------------------------ decomposição por fundo
  const porAtivo = fundos.map((f) => decomporFundo(f, abertura, fechamento));
  const somar = (k) => porAtivo.reduce((s, a) => s.add(a.valores[k]), ZERO);
  const valores = {};
  for (const k of ["saldoInicial", "saldoFinal", "aportes", "resgates", "efeitoAtivo", "efeitoCambio", "custos"]) valores[k] = somar(k);
  valores.resultado = valores.saldoFinal.sub(valores.saldoInicial).sub(valores.aportes).add(valores.resgates);

  const saldoMoeda = {};
  for (const a of porAtivo) saldoMoeda[a.moeda] = (saldoMoeda[a.moeda] ?? ZERO).add(a.saldoFinalMoeda);
  // Dólar do dia do fechamento, o mesmo para todos: converte o saldo inteiro, de todos os fundos.
  const dolar = ctx.cambio("USD", fechamento).valor;
  const saldoEmDolar = dolar ? valores.saldoFinal.div(dolar) : null;

  // ------------------------------------------------ retorno ponderado pelo tempo
  const valorEm = (d, inclusive) => fundos.reduce((s, f) => {
    let h = Q.de(f.pos.cotas_abertura);
    for (const m of f.movs) if (inclusive ? m.data <= d : m.data < d) h = h.add(dinheiroECusto(m).cotas);
    return s.add(h.mul(ctx.preco(f.ativo, d).valor).mul(ctx.cambio(f.moeda, d).valor));
  }, ZERO);
  let fator = UM;
  const subperiodos = [];
  for (let k = 1; k < cortes.length; k++) {
    const vIni = valorEm(cortes[k - 1], true), vFim = valorEm(cortes[k], false);
    const conta = vIni.sinal() > 0;
    if (conta) fator = fator.mul(vFim.div(vIni));
    subperiodos.push({ inicio: cortes[k - 1], fim: cortes[k], valorInicio: vIni, valorFim: vFim, conta });
  }
  const retorno = subperiodos.some((s) => s.conta) ? fator.sub(UM) : null;

  // ------------------------------------------------ exibição e E10
  const r2 = (v) => v.arred(2);
  const ex = {
    saldoInicial: r2(valores.saldoInicial), saldoFinal: r2(valores.saldoFinal), aportes: r2(valores.aportes),
    resgates: r2(valores.resgates), efeitoAtivo: r2(valores.efeitoAtivo), custos: r2(valores.custos),
  };
  ex.resultado = ex.saldoFinal.sub(ex.saldoInicial).sub(ex.aportes).add(ex.resgates);
  ex.efeitoCambio = ex.resultado.sub(ex.efeitoAtivo).add(ex.custos);
  if (ex.efeitoCambio.sub(valores.efeitoCambio).abs().gt(TOLERANCIA_E10)) {
    base.erros.push(erro("E10", `Câmbio exibido ${ex.efeitoCambio.fixo(2)}, calculado ${valores.efeitoCambio.fixo(2)}.`));
    return { ...base, status: "bloqueado", saldoFinalDeclarado: saldoDeclarado(fundos) };
  }
  const exibido = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, v.fixo(2)]));

  // ------------------------------------------------ provas
  const ids = (k) => unicos(porAtivo.flatMap((a) => a.provas[k]));
  const provas = {};
  for (const k of ["saldoInicial", "saldoFinal", "aportes", "resgates", "efeitoAtivo", "efeitoCambio", "custos"]) provas[k] = ids(k);
  provas.resultado = unicos([...provas.saldoInicial, ...provas.saldoFinal, ...provas.aportes, ...provas.resgates]);
  provas.retorno = unicos([...provas.efeitoAtivo, ...fundos.flatMap((f) => cortes.flatMap((d) => [ctx.preco(f.ativo, d).id, ctx.cambio(f.moeda, d).id]))]);

  return { ...base, status: "ok", valores, exibido, retorno, saldoMoeda, dolar, saldoEmDolar, porAtivo, subperiodos, provas };
}

function dedup(erros) {
  const vistos = new Set();
  return erros.filter((e) => {
    const k = `${e.codigo}|${e.detalhe}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

function saldoDeclarado(fundos) {
  if (!fundos.length) return null;
  let s = ZERO;
  for (const f of fundos) {
    if (!f.p1.valor || !f.r1.valor || !Q.ehNumero(f.pos.cotas_fechamento)) return null;
    s = s.add(Q.de(f.pos.cotas_fechamento).mul(f.p1.valor).mul(f.r1.valor));
  }
  return s;
}

function decomporFundo(f, abertura, fechamento) {
  const cotasAbertura = Q.de(f.pos.cotas_abertura);
  let h = cotasAbertura, P = f.p0.valor, R = f.r0.valor, ini = abertura, fontesIni = [f.p0.id, f.r0.id];
  let A = ZERO, X = ZERO, C = ZERO, N = ZERO, K = ZERO;
  const trechos = [], operacoes = [];
  const fecharTrecho = (fim, P1, R1, fontesFim) => {
    const efeitoAtivo = h.mul(P1.sub(P)).mul(R);
    const efeitoCambio = h.mul(P1).mul(R1.sub(R));
    A = A.add(efeitoAtivo);
    X = X.add(efeitoCambio);
    trechos.push({ inicio: ini, fim, cotas: h, p0: P, r0: R, p1: P1, r1: R1, efeitoAtivo, efeitoCambio, fontes: [...fontesIni, ...fontesFim].filter(Boolean) });
  };
  const datas = unicos(f.movs.map((m) => m.data));
  for (const d of datas) {
    const doDia = f.movs.filter((m) => m.data === d);
    const pd = Q.de(doDia[0].preco_unitario), rd = Q.de(doDia[0].cambio_referencia);
    const fontes = [`PRC-${f.ativo}-${d}`, f.moeda === "BRL" ? null : `CAM-${f.moeda}-${d}`].filter(Boolean);
    fecharTrecho(d, pd, rd, fontes);
    for (const m of doDia) {
      const dc = dinheiroECusto(m);
      h = h.add(dc.cotas);
      C = C.add(dc.pago); N = N.add(dc.recebido); K = K.add(dc.custo);
      operacoes.push({ id: m.id, data: m.data, tipo: m.tipo, descricao: m.descricao, ...dc,
        quantidade: Q.de(m.quantidade), preco: pd, cambioReferencia: rd, cambioAplicado: Q.de(m.cambio_aplicado), tarifa: Q.de(m.tarifa_brl) });
    }
    P = pd; R = rd; ini = d; fontesIni = fontes;
  }
  fecharTrecho(fechamento, f.p1.valor, f.r1.valor, [f.p1.id, f.r1.id]);

  const saldoInicial = cotasAbertura.mul(f.p0.valor).mul(f.r0.valor);
  const saldoFinal = h.mul(f.p1.valor).mul(f.r1.valor);
  const idsOp = (tipo) => operacoes.filter((o) => !tipo || o.tipo === tipo).map((o) => o.id);
  const fontesTrechos = trechos.flatMap((t) => t.fontes);
  return {
    ativo: f.ativo, moeda: f.moeda, cotasAbertura, cotasFechamento: h,
    saldoFinalMoeda: h.mul(f.p1.valor),
    valores: { saldoInicial, saldoFinal, aportes: C, resgates: N, efeitoAtivo: A, efeitoCambio: X, custos: K,
      resultado: saldoFinal.sub(saldoInicial).sub(C).add(N) },
    trechos, operacoes,
    provas: {
      saldoInicial: [f.ant?.id, f.p0.id, f.r0.id].filter(Boolean),
      saldoFinal: [f.pos.id, f.p1.id, f.r1.id].filter(Boolean),
      aportes: idsOp("aporte"),
      resgates: idsOp("resgate"),
      custos: idsOp(),
      efeitoAtivo: [f.ant?.id, ...idsOp(), ...fontesTrechos],
      efeitoCambio: [f.ant?.id, ...idsOp(), ...fontesTrechos],
    },
  };
}

// --------------------------------------------------------------- acumulado

function calcularPeriodo(meses) {
  const ok = meses.filter((m) => m.status === "ok");
  const bloqueados = meses.filter((m) => m.status !== "ok").map((m) => m.mes);
  const pior = ok.length ? ok.reduce((a, b) => (b.valores.resultado.lt(a.valores.resultado) ? b : a)) : null;
  const base = { mesesBloqueados: bloqueados, piorMes: pior ? pior.mes : null, mesesComPerda: ok.filter((m) => m.valores.resultado.sinal() < 0).map((m) => m.mes) };
  if (bloqueados.length || !ok.length) return { ...base, status: "bloqueado" };
  const valores = {};
  for (const k of ["aportes", "resgates", "efeitoAtivo", "efeitoCambio", "custos", "resultado"]) {
    valores[k] = ok.reduce((s, m) => s.add(m.valores[k]), ZERO);
  }
  valores.saldoInicial = ok[0].valores.saldoInicial;
  valores.saldoFinal = ok[ok.length - 1].valores.saldoFinal;
  const comRetorno = ok.filter((m) => m.retorno !== null);
  const retorno = comRetorno.length ? comRetorno.reduce((f, m) => f.mul(UM.add(m.retorno)), UM).sub(UM) : null;
  return { ...base, status: "ok", valores, retorno };
}

// ------------------------------------------------------------- entrada

/** Calcula o extrato de todos os perfis. `dados` vem de carregarDados() (js/dados.js). */
export function calcularExtrato(dados) {
  const ctx = indexar(dados);
  const validacao = validarMovimentos(ctx, dados.movimentos);
  const perfis = {};
  for (const [pid, p] of ctx.perfis) {
    const cal = ctx.calendario.get(pid);
    const meses = cal ? cal.meses.map((per) => calcularMes(ctx, pid, per, validacao)) : [];
    const carteira = ctx.carteira(pid).map((a) => ({ ativo: a, nome: ctx.ativos.get(a)?.nome, moeda: ctx.ativos.get(a)?.moeda }));
    perfis[pid] = {
      perfil: pid, nome: p.nome, descricao: p.descricao, carteira,
      meses, periodo: calcularPeriodo(meses), errosForaDoPeriodo: validacao.foraDoPeriodo.get(pid) ?? [],
      noticias: noticiasDaCarteira(dados.noticias, carteira), // só texto: não entra em nenhuma conta
    };
  }
  return { perfis, errosGerais: validacao.errosGerais };
}
