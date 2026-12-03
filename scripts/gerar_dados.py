"""Gera os dados fictícios do Extrato com prova.

Determinístico: rodar de novo produz os mesmos arquivos, byte a byte.
Uso: python3 scripts/gerar_dados.py   (a partir da raiz do repositório)

Tudo aqui é FICTÍCIO: fundo, pessoas, preços, câmbio e tarifas.
"""
import csv
import json
import math
from datetime import date, timedelta
from decimal import Decimal as D, ROUND_HALF_UP, ROUND_DOWN
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "data"

Q4 = D("0.0001")
Q2 = D("0.01")


def r4(x):
    return D(x).quantize(Q4, rounding=ROUND_HALF_UP)


def trunca4(x):
    return D(x).quantize(Q4, rounding=ROUND_DOWN)


# ---------------------------------------------------------------- calendário
INICIO = date(2025, 10, 31)  # último dia útil antes do período (abertura)
MESES = [(2025, 11), (2025, 12)] + [(2026, m) for m in range(1, 11)]


# Feriados nacionais brasileiros no período (incluindo carnaval, sem pregão).
FERIADOS = {date.fromisoformat(x) for x in (
    "2025-11-20", "2025-12-25", "2026-01-01", "2026-02-16", "2026-02-17",
    "2026-04-03", "2026-04-21", "2026-05-01", "2026-06-04", "2026-09-07",
    "2026-10-12",
)}


def dias_uteis(ano, mes):
    d = date(ano, mes, 1)
    saida = []
    while d.month == mes:
        if d.weekday() < 5 and d not in FERIADOS:
            saida.append(d)
        d += timedelta(days=1)
    return saida


def ym(ano, mes):
    return f"{ano:04d}-{mes:02d}"


# ------------------------------------------------- mercado (fechamento do mês)
# Preço da cota em US$ e câmbio de referência em R$ por US$ no último dia útil.
# Cada mês foi desenhado para exercitar um caso do desafio.
ANCORAS = {
    "2025-10": ("10.0000", "5.3500"),
    "2025-11": ("10.3000", "5.2200"),  # cota sobe, dólar cai: efeitos opostos
    "2025-12": ("10.6000", "5.4000"),  # os dois sobem
    "2026-01": ("10.6500", "5.3800"),  # mês calmo
    "2026-02": ("9.9000", "5.6500"),   # cota cai, dólar sobe e amortece
    "2026-03": ("9.3000", "5.4500"),   # os dois caem: mês ruim
    "2026-04": ("9.8000", "5.5000"),   # recuperação
    "2026-05": ("10.2000", "5.3000"),  # cota sobe, dólar cai
    "2026-06": ("10.1500", "5.3200"),  # quase parado
    "2026-07": ("9.2000", "5.3000"),   # queda forte da cota
    "2026-08": ("9.7000", "5.2500"),   # cota recupera, dólar cai
    "2026-09": ("9.8000", "5.7000"),   # dólar dispara
    "2026-10": ("10.1000", "5.5500"),  # cota sobe, dólar cai
}


def gerar_cotacoes():
    """Caminho diário entre os fechamentos, com oscilação que zera nas pontas."""
    linhas = [(INICIO, D(ANCORAS["2025-10"][0]), D(ANCORAS["2025-10"][1]))]
    p_ant, r_ant = linhas[0][1], linhas[0][2]
    for i, (ano, mes) in enumerate(MESES):
        p_fim, r_fim = (D(v) for v in ANCORAS[ym(ano, mes)])
        dias = dias_uteis(ano, mes)
        n = len(dias)
        for k, d in enumerate(dias, start=1):
            t = k / n
            onda = math.sin(math.pi * t)
            wp = 0.006 * onda * math.sin(3 * math.pi * t + i)
            wr = 0.004 * onda * math.sin(2 * math.pi * t + 2 * i)
            p = float(p_ant) + (float(p_fim) - float(p_ant)) * t
            r = float(r_ant) + (float(r_fim) - float(r_ant)) * t
            if k == n:
                p, r = p_fim, r_fim
            else:
                p, r = p * (1 + wp), r * (1 + wr)
            linhas.append((d, r4(p), r4(r)))
        p_ant, r_ant = p_fim, r_fim
    return linhas


# ------------------------------------------------------------------ perfis
PERFIS = [
    {
        "perfil": "P1",
        "nome": "Ana (fictícia)",
        "descricao": "Aporta R$ 1.000 todo mês desde novembro de 2025; em julho, aporta também um bônus de R$ 20.000.",
        "cotas_iniciais": D("0"),
    },
    {
        "perfil": "P2",
        "nome": "Bruno (fictício)",
        "descricao": "Já tinha 1.000 cotas e só mantém a posição; paga apenas a taxa de custódia.",
        "cotas_iniciais": D("1000.0000"),
    },
    {
        "perfil": "P3",
        "nome": "Carla (fictícia)",
        "descricao": "Já tinha 2.000 cotas e faz dois resgates parciais: em março e em setembro de 2026.",
        "cotas_iniciais": D("2000.0000"),
    },
]

TARIFA = D("10.00")          # R$ por aporte ou resgate
SPREAD = D("0.01")           # 1% sobre o câmbio de referência
CUSTODIA = D("0.001")        # 0,10% das cotas, em dezembro e junho


def gerar_movimentos(cot):
    por_data = {d: (p, r) for d, p, r in cot}
    planos = []  # (data, perfil, tipo, parametro, descricao)
    for ano, mes in MESES:
        du = dias_uteis(ano, mes)
        d5 = du[4]
        planos.append((d5, "P1", "aporte", D("1000"), "Aporte mensal de R$ 1.000"))
        if (ano, mes) == (2026, 7):
            planos.append((d5, "P1", "aporte", D("20000"), "Aporte extra de R$ 20.000 (bônus)"))
        if mes in (12, 6):
            for perf in ("P1", "P2", "P3"):
                planos.append((du[9], perf, "taxa_em_cotas", CUSTODIA, "Taxa de custódia semestral (0,10% das cotas)"))
        if (ano, mes) == (2026, 3):
            planos.append((du[11], "P3", "resgate", D("400"), "Resgate parcial de 400 cotas"))
        if (ano, mes) == (2026, 9):
            planos.append((du[14], "P3", "resgate", D("600"), "Resgate parcial de 600 cotas"))

    ordem_perfil = {"P1": 0, "P2": 1, "P3": 2}
    planos.sort(key=lambda x: (x[0], ordem_perfil[x[1]]))  # estável: mantém a ordem do mesmo dia

    cotas = {p["perfil"]: p["cotas_iniciais"] for p in PERFIS}
    movs = []
    for n, (d, perf, tipo, param, desc) in enumerate(planos, start=1):
        p, r = por_data[d]
        if tipo == "aporte":
            a = r4(r * (1 + SPREAD))
            q = trunca4((param - TARIFA) / (p * a))
            t = TARIFA
            cotas[perf] += q
        elif tipo == "resgate":
            a = r4(r * (1 - SPREAD))
            q = param.quantize(Q4)
            t = TARIFA
            cotas[perf] -= q
        else:
            a = r
            q = r4(cotas[perf] * param)
            t = D("0.00")
            cotas[perf] -= q
        assert cotas[perf] >= 0
        movs.append({
            "id": f"MOV-{n:04d}",
            "perfil": perf,
            "data": d.isoformat(),
            "tipo": tipo,
            "quantidade": str(q),
            "preco_unitario": str(p),
            "moeda": "USD",
            "cambio_referencia": str(r),
            "cambio_aplicado": str(a),
            "tarifa_brl": str(t),
            "descricao": desc,
        })
    return movs


def gerar_posicoes(movs):
    linhas = []
    for perf in PERFIS:
        pid = perf["perfil"]
        cotas = perf["cotas_iniciais"].quantize(Q4)
        linhas.append({
            "id": f"POS-{pid}-2025-10",
            "perfil": pid,
            "mes": "2025-10",
            "tipo": "inicial",
            "data_fechamento": INICIO.isoformat(),
            "cotas_abertura": "",
            "cotas_fechamento": str(cotas),
            "qtd_movimentos": "",
        })
        for ano, mes in MESES:
            chave = ym(ano, mes)
            doma = [m for m in movs if m["perfil"] == pid and m["data"].startswith(chave)]
            abertura = cotas
            for m in doma:
                q = D(m["quantidade"])
                cotas += q if m["tipo"] == "aporte" else -q
            linhas.append({
                "id": f"POS-{pid}-{chave}",
                "perfil": pid,
                "mes": chave,
                "tipo": "mensal",
                "data_fechamento": dias_uteis(ano, mes)[-1].isoformat(),
                "cotas_abertura": str(abertura),
                "cotas_fechamento": str(cotas),
                "qtd_movimentos": str(len(doma)),
            })
    return linhas


def escrever_csv(nome, linhas, campos):
    with open(DADOS / nome, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos, lineterminator="\n")
        w.writeheader()
        w.writerows(linhas)


def main():
    DADOS.mkdir(exist_ok=True)
    cot = gerar_cotacoes()
    movs = gerar_movimentos(cot)
    pos = gerar_posicoes(movs)

    escrever_csv("perfis.csv",
                 [{k: (str(v) if k == "cotas_iniciais" else v) for k, v in p.items()} for p in PERFIS],
                 ["perfil", "nome", "descricao", "cotas_iniciais"])
    escrever_csv("cotacoes.csv",
                 [{"id": f"COT-{d.isoformat()}", "data": d.isoformat(), "preco_usd": str(p), "cambio_referencia": str(r)}
                  for d, p, r in cot],
                 ["id", "data", "preco_usd", "cambio_referencia"])
    escrever_csv("movimentos.csv", movs,
                 ["id", "perfil", "data", "tipo", "quantidade", "preco_unitario", "moeda",
                  "cambio_referencia", "cambio_aplicado", "tarifa_brl", "descricao"])
    escrever_csv("posicoes.csv", pos,
                 ["id", "perfil", "mes", "tipo", "data_fechamento", "cotas_abertura", "cotas_fechamento", "qtd_movimentos"])

    # Cenários do botão "Quebre o extrato": cada um altera os dados em memória.
    julho_ana = [m for m in movs if m["perfil"] == "P1" and m["data"].startswith("2026-07")]
    mar_carla = [m for m in movs if m["perfil"] == "P3" and m["data"].startswith("2026-03")][0]
    fim_ago = dias_uteis(2026, 8)[-1].isoformat()
    cenarios = [
        {"id": "Q1", "titulo": "Apagar uma linha", "acao": "remover_movimento",
         "alvo": julho_ana[1]["id"], "perfil": "P1", "mes": "2026-07", "erro_esperado": "E07",
         "explicacao": "Some o aporte extra de julho. As cotas declaradas no fechamento deixam de bater com os movimentos."},
        {"id": "Q2", "titulo": "Duplicar uma linha", "acao": "duplicar_movimento",
         "alvo": mar_carla["id"], "perfil": "P3", "mes": "2026-03", "erro_esperado": "E01",
         "explicacao": "O resgate de março aparece duas vezes com o mesmo id."},
        {"id": "Q3", "titulo": "Apagar o câmbio de fechamento", "acao": "apagar_cambio",
         "alvo": f"COT-{fim_ago}", "perfil": "*", "mes": "2026-08", "erro_esperado": "E09",
         "explicacao": "Sem o câmbio do último dia útil de agosto, não há como avaliar o saldo final em reais."},
    ]
    with open(DADOS / "cenarios-quebra.json", "w", encoding="utf-8") as f:
        json.dump(cenarios, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"cotacoes: {len(cot)}  movimentos: {len(movs)}  posicoes: {len(pos)}")


if __name__ == "__main__":
    main()
