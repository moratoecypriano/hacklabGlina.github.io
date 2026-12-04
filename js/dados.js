// Leitura dos arquivos de data/. Funciona no navegador (fetch) e no Node (fs), conforme a função de leitura recebida.

export const ARQUIVOS = {
  perfis: "perfis.csv",
  ativos: "ativos.csv",
  precos: "precos.csv",
  cambios: "cambios.csv",
  movimentos: "movimentos.csv",
  posicoes: "posicoes.csv",
  noticias: "mercado.csv", // notícias do mês (nome neutro: bloqueadores de anúncio barram endereços com "noticias")
};

/** CSV simples (RFC 4180): vírgula, aspas duplas e "" como aspa escapada. */
export function lerCSV(texto) {
  const linhas = [];
  let campo = "";
  let linha = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); campo = "";
      if (linha.length > 1 || linha[0] !== "") linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if (campo !== "" || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...corpo] = linhas;
  return corpo.map((l) => Object.fromEntries(cab.map((k, j) => [k, l[j] ?? ""])));
}

/**
 * Carrega todos os arquivos.
 * @param {(nome: string) => Promise<string>} lerTexto devolve o conteúdo de data/<nome>
 */
export async function carregarDados(lerTexto) {
  const entradas = await Promise.all(
    Object.entries(ARQUIVOS).map(async ([chave, nome]) => [chave, lerCSV(await lerTexto(nome))]),
  );
  const dados = Object.fromEntries(entradas);
  dados.cenarios = JSON.parse(await lerTexto("cenarios-quebra.json"));
  return dados;
}

/** Cópia independente dos dados, para alterar sem afetar o original. */
export function copiarDados(dados) {
  const c = {};
  for (const [k, v] of Object.entries(dados)) c[k] = Array.isArray(v) ? v.map((r) => ({ ...r })) : v;
  return c;
}

/** Aplica um cenário do botão "Quebre o extrato" numa cópia dos dados. */
export function aplicarCenario(dados, cenario) {
  const c = copiarDados(dados);
  if (cenario.acao === "remover_movimento") {
    c.movimentos = c.movimentos.filter((m) => m.id !== cenario.alvo);
  } else if (cenario.acao === "duplicar_movimento") {
    const i = c.movimentos.findIndex((m) => m.id === cenario.alvo);
    if (i >= 0) c.movimentos.splice(i + 1, 0, { ...c.movimentos[i] });
  } else if (cenario.acao === "apagar_cambio") {
    c.cambios = c.cambios.map((x) => (x.id === cenario.alvo ? { ...x, cambio_referencia: "" } : x));
  } else {
    throw new Error(`ação desconhecida: ${cenario.acao}`);
  }
  return c;
}
