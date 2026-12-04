// Noticiário do mês: o que aconteceu no mundo e mexeu com os fundos ou com as moedas.
// As notícias vêm de data/noticias.csv, como os preços: a Lina não inventa causas, só repete a fonte.
// Na demo, o noticiário é fictício. Com dados reais, este arquivo viria do noticiário de mercado da instituição.

/** "USD:sobe;FGL:cai" → [{alvo: "USD", sentido: "sobe"}, {alvo: "FGL", sentido: "cai"}] */
export function lerConfere(texto) {
  return String(texto ?? "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [alvo, sentido] = s.split(":");
    return { alvo, sentido };
  });
}

const MOEDAS = new Set(["USD", "EUR"]);

/**
 * Notícias que dizem respeito a uma carteira: citam um dos fundos dela ou a moeda de um deles.
 * Fundo em reais não tem câmbio, então notícias de moeda só valem para quem tem fundo em dólar ou euro.
 */
export function noticiasDaCarteira(noticias, carteira) {
  const alvos = new Set(carteira.flatMap((a) => [a.ativo, a.moeda]).filter((x) => x && x !== "BRL"));
  return (noticias ?? [])
    .map((n) => ({ id: n.id, mes: n.mes, resumo: n.resumo, texto: n.texto, confere: lerConfere(n.confere) }))
    .filter((n) => n.confere.some((c) => alvos.has(c.alvo)));
}

/**
 * Notícias de um mês. assunto: "moeda" (dólar, euro, câmbio), "fundo" (cota, fundos, bolsa) ou null (todas).
 */
export function noticiasDoMes(noticias, mes, assunto = null) {
  return (noticias ?? []).filter((n) => n.mes === mes && (
    !assunto || n.confere.some((c) => (assunto === "moeda" ? MOEDAS.has(c.alvo) : !MOEDAS.has(c.alvo)))));
}

/**
 * A notícia que a Lina cita no balão do mês: a do assunto que mais pesou no rendimento
 * (câmbio ou fundos, pelo tamanho de cada efeito). Mês sem notícia: null.
 */
export function noticiaPrincipal(noticias, mes) {
  const ns = noticiasDoMes(noticias, mes.mes);
  if (!ns.length) return null;
  const ativo = Math.abs(Number(mes.exibido?.efeitoAtivo ?? 0)), cambio = Math.abs(Number(mes.exibido?.efeitoCambio ?? 0));
  return noticiasDoMes(ns, mes.mes, cambio > ativo ? "moeda" : "fundo")[0] ?? ns[0];
}
