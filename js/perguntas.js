// "Pergunte ao extrato": entende a pergunta (o quê + qual período), responde só com números do motor,
// cita a origem e recusa o que os dados não sustentam. Não usa IA: regras fixas, testadas em tests/perguntas-base.json.

import { ZERO, UM } from "./racional.js";
import { noticiasDoMes } from "./noticias.js";
import { centavos, reais, reaisComSinal, percentual, nomeDoMes, nomeDoCambio, saldoEstrangeiro } from "./frases.js";

export const PERGUNTAS = [
  { id: "saldo", texto: "Quanto eu tenho?" },
  { id: "resultado", texto: "Ganhei ou perdi este mês?" },
  { id: "efeitos", texto: "Quanto foi o câmbio e quanto foi o fundo?" },
  { id: "fluxos", texto: "Quanto coloquei e retirei?" },
  { id: "custos", texto: "Quanto paguei de taxa?" },
  { id: "resultado@todos", texto: "Quanto rendi no período todo?" },
  { id: "pior", texto: "Qual foi o meu pior mês?" },
  { id: "noticia", texto: "O que aconteceu no mercado?" },
];

const NOMES_MES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 };

export const normalizar = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[?!.,;:()"]/g, " ").replace(/\s+/g, " ").trim();

const RECUSAS = [
  { padrao: /\b(vai|vao|ira|irao|vou|vamos) (subir|cair|render|valorizar|desvalorizar|ganhar|perder|ter)\b|\bprevis|\bfuturo\b|\bproxim[oa]s? (mes|meses|ano|semana)\b|\bamanha\b|\bterei\b|\bdaqui a\b/,
    texto: "Eu só descrevo o que já aconteceu. Não faço previsões sobre a cota, o câmbio ou o resultado." },
  { padrao: /\bdevo\b|\bdeveria\b|\brecomend|\bcompensa\b|\bvale a pena\b|\bcompro\b|\bcomprar\b|\bvender\b|\bvendo\b|\bmelhor (fundo|investimento|opcao)\b|\bonde investir\b|\bé bom investir\b|\be bom investir\b|\bposso (resgatar|aportar|investir)\b/,
    texto: "Não faço recomendações de investimento. Para decidir, converse com o seu assessor ou com um profissional certificado." },
  { padrao: /\bimposto|\bir\b|\birpf\b|\bdeclar|\breceita federal\b|\bdarf\b|\bcome cotas\b/,
    texto: "Os dados do extrato não têm informação sobre imposto, então não consigo responder. Procure um contador ou o seu assessor." },
  { padrao: /\bcdi\b|\bpoupanca\b|\bibovespa\b|\bs&p\b|\bsp500\b|\binflacao\b|\bipca\b|\bselic\b|\bbitcoin\b|\boutros? (investidores|clientes)\b/,
    texto: "O extrato só tem os seus dados. Não tenho índices de mercado nem dados de outras pessoas para comparar." },
];

// Ordem importa: a primeira métrica reconhecida vence.
const METRICAS = [
  { id: "noticia", padrao: /\bpor ?que\b|\bpq\b|\bmotivo\b|\brazao\b|\bo que aconteceu\b|\bo que houve\b|\bnoticia|\bnoticiario\b|\bexplica (a|o) (queda|alta|subida)\b/ },
  { id: "mesesPerda", padrao: /\bquantos meses\b.*\b(perdi|perda|negativ|vermelho|caiu)|\bmeses (no vermelho|negativos|com perda)\b/ },
  { id: "pior", padrao: /\bpior(es)?\b|\bmaior perda\b|\bperdi mais\b/ },
  { id: "melhor", padrao: /\bmelhor(es)? mes\b|\bmelhor resultado\b|\bmaior ganho\b|\bganhei mais\b/ },
  { id: "custos", padrao: /\btaxa|\btarifa|\bcusto|\bpaguei\b|\bpago\b|\bpagar\b|\bcobr|\bcustodia\b|\bspread\b|\bdescontad/ },
  { id: "fluxos", padrao: /\b(coloquei|aportei|aporte|aportes|depositei|investi|apliquei|colocado|aplicado)\b.*\b(retirei|resgatei|resgate|resgates|saquei|tirei|retirado)\b|\b(retirei|resgatei|saquei|tirei)\b.*\b(coloquei|aportei|depositei|investi)\b|\bentrou e saiu\b|\bentradas e saidas\b/ },
  { id: "aportes", padrao: /\bcoloquei\b|\baportei\b|\baportes?\b|\bdepositei\b|\binvesti\b|\bapliquei\b|\bdinheiro que entrou\b|\bcolocado\b|\baplicado\b|\bcolocar\b/ },
  { id: "resgates", padrao: /\bretirei\b|\bresgatei\b|\bresgates?\b|\bsaquei\b|\btirei\b|\bretirada|\bdinheiro que saiu\b|\bretirado\b|\bsaques?\b/ },
  { id: "rendimento", padrao: /\brendimento\b|\brentabilidade\b|\bpor cento\b|\bpercent|%/ },
  { id: "efeitos", padrao: /\bdolar\b|\beuro\b|\bcambio\b|\bmoeda\b|\b(fundo|fundos|cota|cotas)\b.*\b(subiu|caiu|variou|influenciou|contribuiu|ajudou|atrapalhou|rendeu|pesou|mexeu|mudou)\b|\b(quanto foi|culpa) d[oa]s? (fundo|fundos|cota)\b/ },
  { id: "resultado", padrao: /\bganhei\b|\bperdi\b|\bganho\b|\bperda\b|\bresultado\b|\blucr|\bprejuizo\b|\brendi\b|\brendeu\b|\brende\b|\bganhou\b|\bperdeu\b|\bfui bem\b|\bfui mal\b|\bno positivo\b|\bno negativo\b|\bno azul\b|\bno vermelho\b/ },
  { id: "saldo", padrao: /\btenho\b|\btinha\b|\bsaldo\b|\bpatrimonio\b|\bvale\b|\bvalia\b|\bquanto ha\b|\bminha carteira\b|\bdinheiro investido\b|\bacumulei\b|\btotal investido\b/ },
];

const POR_PADRAO_TODOS = new Set(["pior", "melhor", "mesesPerda"]);

/** Meses citados no texto, na ordem em que aparecem: [{mes: "2026-02"} ou {fora: "dezembro de 2026"}]. */
function mesesCitados(t, meses) {
  const achados = [];
  const re = new RegExp(`\\b(${[...NOMES_MES, ...ABREV].join("|")})\\b(?:\\s+(?:de\\s+)?(\\d{4}))?`, "g");
  for (const m of t.matchAll(re)) {
    let i = NOMES_MES.indexOf(m[1]);
    if (i < 0) i = ABREV.indexOf(m[1]);
    const mm = String(i + 1).padStart(2, "0");
    if (m[2]) {
      const chave = `${m[2]}-${mm}`;
      achados.push(meses.includes(chave) ? { mes: chave } : { fora: `${NOMES_MES[i].replace("marco", "março")} de ${m[2]}` });
    } else {
      const chave = meses.find((x) => x.endsWith(`-${mm}`));
      achados.push(chave ? { mes: chave } : { fora: NOMES_MES[i] });
    }
  }
  return achados;
}

/**
 * Entende a pergunta.
 * Devolve {metrica, meses: [...], escopo} ou {recusa}.
 * `selecionado` é o mês aberto na página; `meses` é a lista de meses do extrato.
 */
export function interpretar(texto, perfil, outrosPerfis, selecionado, meses) {
  const t = normalizar(texto);
  if (!t) return { recusa: "Escreva uma pergunta ou escolha uma das opções." };
  for (const r of RECUSAS) if (r.padrao.test(t)) return { recusa: r.texto, tipo: "limite" };
  const outro = (outrosPerfis ?? []).find((p) => p.perfil !== perfil.perfil && new RegExp(`\\b${normalizar(p.nome.replace(/\s*\(.*\)$/, ""))}\\b`).test(t));
  if (outro) return { recusa: "Só respondo sobre o extrato que está aberto. Para ver outro investidor, escolha o nome dele no topo da página." };

  const metrica = METRICAS.find((m) => m.padrao.test(t))?.id;
  if (!metrica) return { recusa: "Não sei responder isso com os dados do extrato." };

  const ultimo = meses.length - 1;
  const iSel = Math.max(0, meses.indexOf(selecionado));
  const todos = { meses: [...meses], escopo: "todos" };

  // Anos citados sem mês
  const anos = [...t.matchAll(/\b((?:19|20)\d{2})\b/g)].map((m) => m[1]);
  const citados = mesesCitados(t, meses);
  const fora = citados.find((c) => c.fora);
  if (fora) return { recusa: `O extrato cobre de novembro de 2025 a outubro de 2026. Não tenho dados de ${fora.fora}.` };
  const anoSolto = anos.find((a) => !citados.length && !meses.some((m) => m.startsWith(a)));
  if (anoSolto) return { recusa: `O extrato cobre de novembro de 2025 a outubro de 2026. Não tenho dados de ${anoSolto}.` };

  let escopo;
  const ultimos = t.match(/\bultim[oa]s? (\d{1,2}|[a-z]+) mes(es)?\b|\b(\d{1,2}|[a-z]+) ultimos meses\b/);
  const nUltimos = ultimos ? (Number(ultimos[1] ?? ultimos[3]) || NUMEROS[ultimos[1] ?? ultimos[3]]) : null;
  if (nUltimos) {
    if (nUltimos > meses.length) return { recusa: `O extrato tem só ${meses.length} meses.` };
    const ini = Math.max(0, iSel - nUltimos + 1);
    escopo = { meses: meses.slice(ini, iSel + 1), escopo: "ultimos", pedido: nUltimos };
  } else if (/\bultimo trimestre\b|\bultimos tres meses\b/.test(t)) {
    escopo = { meses: meses.slice(Math.max(0, iSel - 2), iSel + 1), escopo: "ultimos", pedido: 3 };
  } else if (/\bultimo semestre\b/.test(t)) {
    escopo = { meses: meses.slice(Math.max(0, iSel - 5), iSel + 1), escopo: "ultimos", pedido: 6 };
  } else if (citados.length >= 2) {
    const [a, b] = [meses.indexOf(citados[0].mes), meses.indexOf(citados[citados.length - 1].mes)].sort((x, y) => x - y);
    escopo = { meses: meses.slice(a, b + 1), escopo: "intervalo" };
  } else if (citados.length === 1 && /\b(desde|a partir de)\b/.test(t)) {
    const i0 = meses.indexOf(citados[0].mes);
    escopo = { meses: meses.slice(i0, (iSel >= i0 ? iSel : ultimo) + 1), escopo: "intervalo" };
  } else if (citados.length === 1) {
    escopo = { meses: [citados[0].mes], escopo: "mes" };
  } else if (/\bmes (passado|anterior)\b/.test(t)) {
    if (iSel === 0) return { recusa: `${nomeDoMes(selecionado)} é o primeiro mês do extrato; não há mês anterior.` };
    escopo = { meses: [meses[iSel - 1]], escopo: "mes" };
  } else if (/\b(este|esse|neste|nesse|deste|desse) ano\b|\bano atual\b/.test(t)) {
    const ano = selecionado.slice(0, 4);
    escopo = { meses: meses.filter((m) => m.startsWith(ano)), escopo: "ano", ano };
  } else if (anos.length) {
    escopo = { meses: meses.filter((m) => m.startsWith(anos[0])), escopo: "ano", ano: anos[0] };
  } else if (/\b(no|em todo o|o) ano\b|\bano todo\b|\b12 meses\b|\bdoze meses\b|\bperiodo\b|\bdesde o (inicio|comeco)\b|\bate (hoje|agora)\b|\bacumulad|\bno total\b|\bno geral\b|\bao todo\b|\btudo\b|\bsempre\b|\bextrato (inteiro|todo)\b/.test(t)) {
    escopo = todos;
  } else if (/\b(este|esse|neste|nesse|deste|desse|no|do|nesse ultimo|no ultimo) mes\b|\bhoje\b|\bagora\b|\batualmente\b/.test(t)) {
    escopo = { meses: [selecionado], escopo: "mes" };
  } else {
    escopo = POR_PADRAO_TODOS.has(metrica) ? todos : { meses: [selecionado], escopo: "mes" };
  }
  if (metrica === "noticia") {
    const assunto = /\bdolar\b|\beuro\b|\bcambio\b|\bmoeda\b/.test(t) ? "moeda"
      : /\bcotas?\b|\bfundos?\b|\bbolsas?\b|\bacoes\b/.test(t) ? "fundo" : null;
    return { metrica, ...escopo, assunto };
  }
  return { metrica, ...escopo };
}

// ----------------------------------------------------------------- respostas

const ex = (m) => Object.fromEntries(Object.entries(m.exibido).map(([k, v]) => [k, centavos(v)]));
const somaC = (ms, k) => ms.reduce((s, m) => s + ex(m)[k], 0);
const ganhouPerdeu = (c) => (c > 0 ? `ganhou ${reais(c)}` : c < 0 ? `perdeu ${reais(c)}` : "não ganhou nem perdeu");

function rotuloEscopo(meses, escopo) {
  if (meses.length === 1) return `Em ${nomeDoMes(meses[0])}`;
  const ini = nomeDoMes(meses[0]), fim = nomeDoMes(meses[meses.length - 1]);
  const mesmoAno = meses[0].slice(0, 4) === meses[meses.length - 1].slice(0, 4);
  const faixa = mesmoAno ? `de ${ini.replace(/ de \d{4}$/, "")} a ${fim}` : `de ${ini} a ${fim}`;
  if (escopo.escopo === "ultimos") {
    const aviso = escopo.pedido > meses.length ? `; o extrato só tem ${meses.length} meses até aqui` : "";
    return `Nos últimos ${meses.length} meses (${faixa}${aviso})`;
  }
  if (escopo.escopo === "ano") return `Em ${escopo.ano} (${faixa})`;
  return `${faixa.charAt(0).toUpperCase()}${faixa.slice(1)}`;
}

function custosDetalhados(meses) {
  let tarifas = ZERO, cambio = ZERO, custodia = ZERO;
  for (const m of meses) {
    for (const a of m.porAtivo) {
      for (const o of a.operacoes) {
        if (o.tipo === "taxa_em_cotas") custodia = custodia.add(o.custo);
        else { tarifas = tarifas.add(o.tarifa); cambio = cambio.add(o.custo.sub(o.tarifa)); }
      }
    }
  }
  const c = (q) => centavos(q.fixo(2));
  return { tarifas: c(tarifas), cambio: c(cambio), custodia: c(custodia) };
}

const listar = (partes) => (partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0] ?? "");

/**
 * Responde a uma pergunta interpretada (ou a um atalho "metrica" / "metrica@todos").
 * Devolve {texto, provas, ids, irPara?} ou {recusa}.
 */
export function responder(pedido, perfil, mesSelecionado) {
  const lista = perfil.meses.map((m) => m.mes);
  let alvo = pedido;
  if (typeof pedido === "string") {
    const [metrica, esc] = pedido.split("@");
    alvo = esc === "todos" ? { metrica, meses: lista, escopo: "todos" }
      : POR_PADRAO_TODOS.has(metrica) ? { metrica, meses: lista, escopo: "todos" }
      : { metrica, meses: [mesSelecionado.mes], escopo: "mes" };
  }
  const meses = alvo.meses.map((k) => perfil.meses.find((m) => m.mes === k));
  const bloqueados = meses.filter((m) => m.status !== "ok");
  const ok = meses.filter((m) => m.status === "ok");
  const r = rotuloEscopo(alvo.meses, alvo);
  const unico = meses.length === 1;
  const noSelecionado = unico && meses[0].mes === mesSelecionado.mes;
  const irPara = unico && !noSelecionado ? meses[0].mes : undefined;
  const ids = (k) => [...new Set(ok.flatMap((m) => m.provas[k] ?? []))];

  // O noticiário é texto da fonte, não conta: responde mesmo em mês bloqueado.
  if (alvo.metrica === "noticia") return responderNoticia(alvo, perfil, r, irPara);

  const ranking = ["pior", "melhor", "mesesPerda"].includes(alvo.metrica);
  if (bloqueados.length && !ranking) {
    return { tipo: "bloqueio", recusa: `Não consigo responder: ${listar(bloqueados.map((m) => nomeDoMes(m.mes)))} não ${bloqueados.length > 1 ? "puderam" : "pôde"} ser calculado${bloqueados.length > 1 ? "s" : ""}, porque os dados não fecham. Veja o motivo no extrato desse mês.` };
  }
  const avisoBloq = bloqueados.length ? ` Atenção: ${listar(bloqueados.map((m) => nomeDoMes(m.mes)))} não pôde ser calculado e ficou de fora.` : "";

  switch (alvo.metrica) {
    case "saldo": {
      const fim = ok[ok.length - 1], e = ex(fim);
      const estrangeiro = saldoEstrangeiro(fim);
      const quando = unico ? r : `No fim de ${nomeDoMes(fim.mes)}`;
      return { texto: `${quando}, você tinha ${reais(e.saldoFinal)}${estrangeiro ? ` (${estrangeiro})` : ""}.`,
        provas: noSelecionado ? ["saldoFinal"] : [], ids: fim.provas.saldoFinal, irPara: unico ? irPara : undefined };
    }
    case "resultado":
    case "rendimento": {
      const res = somaC(ok, "resultado");
      const ret = ok.filter((m) => m.retorno).reduce((f, m) => f.mul(UM.add(m.retorno)), UM).sub(UM);
      const pct = ok.some((m) => m.retorno) ? percentual(ret) : null;
      const texto = alvo.metrica === "rendimento" && pct
        ? `${r}, o rendimento foi de ${pct}, sem contar o dinheiro que entrou ou saiu. Em reais, você ${ganhouPerdeu(res)}.`
        : `${r}, você ${ganhouPerdeu(res)}, sem contar o dinheiro que colocou ou retirou.${pct ? ` Rendimento: ${pct}${unico ? "" : ", com os meses multiplicados, não somados"}.` : ""}`;
      return { texto, provas: noSelecionado ? ["resultado"] : [], ids: ids("resultado"), irPara, negativo: res < 0 };
    }
    case "efeitos": {
      const fundo = perfil.carteira.length > 1 ? "os fundos" : "a cota";
      return { texto: `${r}: ${fundo} ${reaisComSinal(somaC(ok, "efeitoAtivo"))} e ${nomeDoCambio(perfil.carteira)} ${reaisComSinal(somaC(ok, "efeitoCambio"))}.`,
        provas: noSelecionado ? ["efeitoAtivo", "efeitoCambio"] : [], ids: ids("efeitoAtivo"), irPara };
    }
    case "aportes":
    case "resgates":
    case "fluxos": {
      const a = somaC(ok, "aportes"), s = somaC(ok, "resgates");
      const partes = [];
      if (alvo.metrica !== "resgates") partes.push(a ? `colocou ${reais(a)}` : "não colocou dinheiro");
      if (alvo.metrica !== "aportes") partes.push(s ? `retirou ${reais(s)}` : "não retirou dinheiro");
      return { texto: `${r}, você ${partes.join(" e ")}.`,
        provas: noSelecionado ? [a && alvo.metrica !== "resgates" ? "aportes" : null, s && alvo.metrica !== "aportes" ? "resgates" : null].filter(Boolean) : [],
        ids: [...ids("aportes"), ...ids("resgates")].filter((x) => x.startsWith("MOV-")), irPara };
    }
    case "custos": {
      const total = somaC(ok, "custos");
      if (!total) return { texto: `${r}, você não pagou tarifas nem taxas.`, provas: [], ids: [], irPara };
      const d = custosDetalhados(ok);
      const partes = [[d.tarifas, "tarifas"], [d.cambio, "diferença de câmbio nas operações"], [d.custodia, "taxa de custódia"]].filter(([v]) => v);
      const detalhe = partes.length > 1 ? `: ${listar(partes.map(([v, n]) => `${reais(v)} de ${n}`))}` : partes.length ? ` de ${partes[0][1]}` : "";
      return { texto: `${r}, você pagou ${reais(total)}${detalhe}.`,
        provas: noSelecionado ? ["custos"] : [], ids: ids("custos"), irPara };
    }
    case "pior":
    case "melhor": {
      if (!ok.length) return { recusa: "Nenhum mês desse período pôde ser calculado." };
      const escolhido = ok.reduce((a, b) => {
        const ra = ex(a).resultado, rb = ex(b).resultado;
        return alvo.metrica === "pior" ? (rb < ra ? b : a) : (rb > ra ? b : a);
      });
      const qual = alvo.metrica === "pior" ? "pior" : "melhor";
      const onde = alvo.escopo === "todos" ? "" : ` (${r.charAt(0).toLowerCase()}${r.slice(1)})`;
      return { texto: `Seu ${qual} mês${onde} foi ${nomeDoMes(escolhido.mes)}: você ${ganhouPerdeu(ex(escolhido).resultado)}.${avisoBloq}`,
        provas: [], ids: escolhido.provas.resultado, irPara: escolhido.mes };
    }
    case "mesesPerda": {
      const perdas = ok.filter((m) => ex(m).resultado < 0);
      const onde = alvo.escopo === "todos" ? "Em 12 meses" : r;
      return { texto: perdas.length
        ? `${onde}, você perdeu dinheiro em ${perdas.length} ${perdas.length === 1 ? "mês" : "meses"}: ${listar(perdas.map((m) => nomeDoMes(m.mes).replace(/ de \d{4}$/, "")))}.${avisoBloq}`
        : `${onde}, você não teve nenhum mês com perda.${avisoBloq}`,
      provas: [], ids: perdas.flatMap((m) => m.provas.resultado.filter((x) => x.startsWith("POS-"))) };
    }
    default:
      return { recusa: "Não sei responder isso com os dados do extrato." };
  }
}

const DO_ASSUNTO = { moeda: "o câmbio", fundo: "a cota", null: "o mercado" };

function responderNoticia(alvo, perfil, r, irPara) {
  const fonte = "segundo o noticiário do cenário fictício";
  const comNoticia = alvo.meses.map((k) => ({ mes: k, ns: noticiasDoMes(perfil.noticias, k, alvo.assunto ?? null) })).filter((x) => x.ns.length);
  if (!comNoticia.length) {
    return { texto: `${r}, o noticiário do cenário não registra nenhum acontecimento que explique ${DO_ASSUNTO[alvo.assunto ?? null]}. Quanto veio da cota, do câmbio e dos custos está no Por quê.`, provas: [], ids: [], irPara };
  }
  if (alvo.meses.length === 1) {
    return { texto: `${r}, ${fonte}: ${comNoticia[0].ns.map((n) => n.texto).join(" ")}`, provas: [], ids: comNoticia[0].ns.map((n) => n.id), irPara };
  }
  const partes = comNoticia.map((x) => `${nomeDoMes(x.mes).replace(/^./, (c) => c.toUpperCase())}: ${x.ns.map((n) => n.texto).join(" ")}`);
  return { texto: `${r}, ${fonte}. ${partes.join(" ")}`, provas: [], ids: comNoticia.flatMap((x) => x.ns.map((n) => n.id)) };
}

// ----------------------------------------------------------------- a Lina no chat

/** Pose da Lina para cada tipo de resposta (arquivos em assets/lina/). */
export const POSES = {
  ola: "lina-ola",            // boas-vindas
  saldo: "lina-cofrinho",     // quanto tem, quanto colocou ou retirou
  aportes: "lina-cofrinho",
  resgates: "lina-cofrinho",
  fluxos: "lina-cofrinho",
  resultado: "lina-explicando", // ganho, perda e rendimento
  rendimento: "lina-explicando",
  efeitos: "lina-comparando",   // fundo de um lado, câmbio do outro
  noticia: "lina-explicando",   // o que aconteceu no mundo, segundo o noticiário
  custos: "lina-prancheta",     // contas e listas
  pior: "lina-prancheta",
  melhor: "lina-prancheta",
  mesesPerda: "lina-prancheta",
  perda: "lina-alerta",         // resultado negativo: preocupada, sem alarme
  limite: "lina-alerta",        // previsão, recomendação, imposto, comparações
  bloqueio: "lina-alerta",      // mês cujos dados não fecham
  naoSei: "lina-pensando",      // não entendeu ou fora do período
};

export function poseDaLina(resposta, metrica) {
  if (resposta.recusa) return POSES[resposta.tipo] ?? POSES.naoSei;
  if (resposta.negativo) return POSES.perda;
  return POSES[metrica] ?? "lina-explicando";
}
