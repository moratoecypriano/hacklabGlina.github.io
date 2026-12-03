// Utilidades dos testes: dados reais de data/ e um construtor de casos pequenos.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { carregarDados, lerCSV } from "../js/dados.js";

const DATA = new URL("../data/", import.meta.url);

export const lerArquivo = (nome) => readFile(fileURLToPath(new URL(nome, DATA)), "utf8");
export const dadosReais = () => carregarDados(lerArquivo);
export const gabarito = async (nome) => lerCSV(await lerArquivo(nome));

/**
 * Caso de um perfil, um fundo e um mês (31/10/2025 a 28/11/2025).
 * movimentos: [{data, tipo, q, p, r, a = r, t = "0.00"}]
 */
export function casoSimples({ cotas, abertura, fechamento, movimentos = [], moeda = "USD" }) {
  const A = "2025-10-31", F = "2025-11-28";
  const precos = new Map([[A, abertura.p], [F, fechamento.p]]);
  const cambios = new Map([[A, abertura.r], [F, fechamento.r]]);
  let fim = Number(cotas);
  const movs = movimentos.map((m, i) => {
    precos.set(m.data, m.p);
    cambios.set(m.data, m.r);
    fim += m.tipo === "aporte" ? Number(m.q) : -Number(m.q);
    return {
      id: `MOV-${String(i + 1).padStart(4, "0")}`, perfil: "T", ativo: "F", data: m.data, tipo: m.tipo,
      quantidade: m.q, preco_unitario: m.p, moeda, cambio_referencia: m.r, cambio_aplicado: m.a ?? m.r,
      tarifa_brl: m.t ?? "0.00", descricao: "teste",
    };
  });
  return {
    perfis: [{ perfil: "T", nome: "Teste", descricao: "" }],
    ativos: [{ ativo: "F", nome: "Fundo de teste", moeda, descricao: "" }],
    precos: [...precos].map(([data, preco]) => ({ id: `PRC-F-${data}`, data, ativo: "F", preco })),
    cambios: [...cambios].map(([data, c]) => ({ id: `CAM-${moeda}-${data}`, data, moeda, cambio_referencia: c })),
    movimentos: movs,
    posicoes: [
      { id: "POS-T-F-2025-10", perfil: "T", ativo: "F", mes: "2025-10", tipo: "inicial", data_fechamento: A,
        cotas_abertura: "", cotas_fechamento: cotas, qtd_movimentos: "" },
      { id: "POS-T-F-2025-11", perfil: "T", ativo: "F", mes: "2025-11", tipo: "mensal", data_fechamento: F,
        cotas_abertura: cotas, cotas_fechamento: fim.toFixed(4), qtd_movimentos: String(movs.length) },
    ],
    cenarios: [],
  };
}

export const codigos = (mes) => [...new Set(mes.erros.map((e) => e.codigo))].sort();
