// "Pergunte ao extrato": respostas a partir de modelos fixos, sempre com a origem; recusa quando os dados não bastam.
// Não usa IA: reconhece a pergunta por palavras-chave e responde só com números do motor.

import { centavos, reais, reaisComSinal, percentual, nomeDoMes, nomeDoCambio } from "./frases.js";

export const PERGUNTAS = [
  { id: "saldo", texto: "Quanto eu tenho?" },
  { id: "resultado", texto: "Ganhei ou perdi este mês?" },
  { id: "cambio", texto: "Quanto foi o câmbio e quanto foi o fundo?" },
  { id: "fluxos", texto: "Quanto coloquei e retirei?" },
  { id: "custos", texto: "Quanto paguei de taxa?" },
  { id: "periodo", texto: "Quanto rendi no ano?" },
  { id: "pior", texto: "Qual foi o meu pior mês?" },
];

const tirarAcentos = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const RECUSAS = [
  { padrao: /\b(vai|vao|ira|irao) (subir|cair|render|valorizar)|\bprevis|\bfuturo|\bproximo (mes|ano)|\bamanha\b|\bvai dar\b/,
    texto: "Eu só descrevo o que já aconteceu. Não faço previsões sobre a cota, o câmbio ou o resultado." },
  { padrao: /\bdevo\b|\bdeveria\b|\brecomend|\bcompensa\b|\bvale a pena\b|\bcompro\b|\bvendo\b|\bcomprar\b|\bvender\b|\bresgato\b|\bmelhor (fundo|investimento)/,
    texto: "Não faço recomendações de investimento. Para decidir, converse com o seu assessor ou com um profissional certificado." },
  { padrao: /\bimposto|\bir\b|\bdeclar|\breceita federal|\bdarf\b/,
    texto: "Os dados do extrato não têm informação sobre imposto, então não consigo responder. Procure um contador ou o seu assessor." },
];

const INTENCOES = [
  { id: "custos", padrao: /\btaxa|\btarifa|\bcusto|\bpaguei|\bcobra/ },
  { id: "cambio", padrao: /\bdolar|\beuro|\bcambio|\bmoeda/ },
  { id: "fluxos", padrao: /\bcoloquei|\baportei|\baporte|\bdepositei|\bretirei|\bresgatei|\bresgate|\bsaquei|\btirei/ },
  { id: "pior", padrao: /\bpior\b/ },
  { id: "periodo", padrao: /\bano\b|\bperiodo|\b12 meses|\bacumulad|\btotal\b|\bdesde\b/ },
  { id: "resultado", padrao: /\bganhei|\bperdi|\bresultado|\brendi|\brendeu|\blucro|\bprejuizo/ },
  { id: "saldo", padrao: /\btenho\b|\bsaldo|\bpatrimonio|\bquanto vale/ },
];

/** Descobre a pergunta. Devolve {id} ou {recusa}. */
export function interpretar(texto, perfil, outrosPerfis) {
  const t = tirarAcentos(String(texto ?? "")).trim();
  if (!t) return { recusa: "Escreva uma pergunta ou escolha uma das opções." };
  for (const r of RECUSAS) if (r.padrao.test(t)) return { recusa: r.texto };
  const outro = outrosPerfis.find((p) => p.perfil !== perfil.perfil && t.includes(tirarAcentos(p.nome.replace(/\s*\(.*\)$/, ""))));
  if (outro) return { recusa: "Só respondo sobre o extrato que está aberto. Para ver outro investidor, escolha o nome dele no topo da página." };
  const ano = t.match(/\b(19|20)\d{2}\b/g)?.find((a) => a !== "2025" && a !== "2026");
  if (ano) return { recusa: `O extrato cobre de novembro de 2025 a outubro de 2026. Não tenho dados de ${ano}.` };
  const achada = INTENCOES.find((i) => i.padrao.test(t));
  if (achada) return { id: achada.id };
  return { recusa: "Não sei responder isso com os dados do extrato." };
}

const e2 = (mes) => Object.fromEntries(Object.entries(mes.exibido).map(([k, v]) => [k, centavos(v)]));
const ganhouPerdeu = (c) => (c > 0 ? `ganhou ${reais(c)}` : c < 0 ? `perdeu ${reais(c)}` : "não ganhou nem perdeu");

/**
 * Responde a uma pergunta já interpretada.
 * Devolve {texto, provas: [chaves de "mostre a conta"], ids: [linhas de origem]} ou {recusa}.
 */
export function responder(id, perfil, mes) {
  const p = perfil.periodo;
  if (["saldo", "resultado", "cambio", "fluxos", "custos"].includes(id) && mes.status !== "ok") {
    return { recusa: `Não foi possível calcular ${nomeDoMes(mes.mes)}: os dados deste mês não fecham. Veja o motivo no extrato.` };
  }
  const e = mes.status === "ok" ? e2(mes) : null;
  const nome = nomeDoMes(mes.mes);
  switch (id) {
    case "saldo":
      return { texto: `Em ${nome}, você terminou com ${reais(e.saldoFinal)}.`, provas: ["saldoFinal"], ids: mes.provas.saldoFinal };
    case "resultado":
      return { texto: `Em ${nome}, você ${ganhouPerdeu(e.resultado)}, sem contar o dinheiro que colocou ou retirou.${mes.retorno ? ` O rendimento foi de ${percentual(mes.retorno)}.` : ""}`,
        provas: ["resultado"], ids: mes.provas.resultado };
    case "cambio": {
      const fundo = perfil.carteira.length > 1 ? "Os fundos" : "A cota";
      return { texto: `Em ${nome}: ${fundo.toLowerCase()} ${reaisComSinal(e.efeitoAtivo)} e ${nomeDoCambio(perfil.carteira)} ${reaisComSinal(e.efeitoCambio)}.`,
        provas: ["efeitoAtivo", "efeitoCambio"], ids: [...mes.provas.efeitoAtivo] };
    }
    case "fluxos": {
      const partes = [];
      partes.push(e.aportes ? `colocou ${reais(e.aportes)}` : "não colocou dinheiro");
      partes.push(e.resgates ? `retirou ${reais(e.resgates)}` : "não retirou");
      let periodo = "";
      if (p.status === "ok") {
        const a = centavos(p.valores.aportes.fixo(2)), r = centavos(p.valores.resgates.fixo(2));
        periodo = ` Nos 12 meses: colocou ${reais(a)} e retirou ${reais(r)}.`;
      }
      return { texto: `Em ${nome}, você ${partes.join(" e ")}.${periodo}`, provas: [e.aportes ? "aportes" : null, e.resgates ? "resgates" : null].filter(Boolean),
        ids: [...mes.provas.aportes, ...mes.provas.resgates] };
    }
    case "custos": {
      let periodo = "";
      if (p.status === "ok") periodo = ` Nos 12 meses: ${reais(centavos(p.valores.custos.fixo(2)))}.`;
      return { texto: `Em ${nome}, você pagou ${reais(e.custos)} em tarifas e taxas.${periodo}`, provas: ["custos"], ids: mes.provas.custos };
    }
    case "periodo": {
      if (p.status !== "ok") {
        return { recusa: `Não dá para somar o período: ${p.mesesBloqueados.map(nomeDoMes).join(", ")} não ${p.mesesBloqueados.length > 1 ? "puderam" : "pôde"} ser calculado${p.mesesBloqueados.length > 1 ? "s" : ""}.` };
      }
      const r = centavos(p.valores.resultado.fixo(2));
      return { texto: `De novembro de 2025 a outubro de 2026, você ${ganhouPerdeu(r)}, sem contar o dinheiro que colocou ou retirou. O rendimento acumulado foi de ${p.retorno ? percentual(p.retorno) : "não se aplica"}: os meses se multiplicam, não se somam.`,
        provas: [], ids: perfil.meses.map((m) => m.provas?.resultado ?? []).flat().filter((x) => x.startsWith("POS-")) };
    }
    case "pior": {
      if (!p.piorMes) return { recusa: "Nenhum mês pôde ser calculado." };
      const pior = perfil.meses.find((m) => m.mes === p.piorMes);
      const aviso = p.mesesBloqueados.length ? ` Atenção: ${p.mesesBloqueados.map(nomeDoMes).join(", ")} não pôde ser calculado e ficou de fora.` : "";
      return { texto: `Seu pior mês foi ${nomeDoMes(p.piorMes)}: você ${ganhouPerdeu(centavos(pior.exibido.resultado))}.${aviso}`,
        provas: [], ids: pior.provas.resultado, irPara: p.piorMes };
    }
    default:
      return { recusa: "Não sei responder isso com os dados do extrato." };
  }
}
