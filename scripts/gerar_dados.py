"""Gera os dados fictícios do Extrato com prova.

Determinístico: rodar de novo produz os mesmos arquivos, byte a byte.
Uso: python3 scripts/gerar_dados.py   (a partir da raiz do repositório)

Tudo aqui é FICTÍCIO: fundos, pessoas, preços, câmbio e tarifas.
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


# ------------------------------------------------------------------ mercado
ATIVOS = [
    {"ativo": "FGL", "nome": "Fundo Global de Ações (fictício)", "moeda": "USD",
     "descricao": "Ações de vários países, cotado em dólar; oscila bastante."},
    {"ativo": "FRF", "nome": "Fundo Global de Renda Fixa (fictício)", "moeda": "USD",
     "descricao": "Títulos de renda fixa, cotado em dólar; oscila pouco."},
    {"ativo": "FEU", "nome": "Fundo Europa de Ações (fictício)", "moeda": "EUR",
     "descricao": "Ações europeias, cotado em euro."},
    {"ativo": "FBR", "nome": "Fundo Brasil de Ações (fictício)", "moeda": "BRL",
     "descricao": "Ações brasileiras, cotado em reais; não tem efeito de câmbio."},
]

# Fechamento de cada mês (último dia útil). Primeira posição: 31/10/2025.
# Cada mês foi desenhado para exercitar um caso do desafio.
PRECOS_FIM = {
    #        out/25     nov      dez      jan      fev      mar      abr      mai      jun      jul      ago      set      out/26
    "FGL": ["10.0000", "10.3000", "10.6000", "10.6500", "9.9000", "9.3000", "9.8000", "10.2000", "10.1500", "9.2000", "9.7000", "9.8000", "10.1000"],
    "FRF": ["25.0000", "25.1000", "25.2100", "25.3000", "25.3800", "25.0500", "25.2000", "25.3300", "25.4400", "25.6000", "25.7000", "25.7800", "25.8800"],
    "FEU": ["15.0000", "15.3000", "15.5500", "15.4000", "14.9000", "14.2000", "14.8000", "15.2000", "15.2500", "14.6000", "15.0000", "15.1000", "15.4500"],
    "FBR": ["20.0000", "20.6000", "21.0000", "21.8000", "21.2000", "20.1000", "20.9000", "21.5000", "21.3000", "20.4000", "21.0000", "20.6000", "21.4000"],
}
CAMBIOS_FIM = {
    "USD": ["5.3500", "5.2200", "5.4000", "5.3800", "5.6500", "5.4500", "5.5000", "5.3000", "5.3200", "5.3000", "5.2500", "5.7000", "5.5500"],
    "EUR": ["6.2000", "6.0500", "6.3000", "6.3500", "6.5500", "6.4000", "6.3000", "6.1500", "6.2000", "6.2500", "6.1000", "6.6000", "6.4500"],
}
# Amplitude da oscilação dentro do mês (fração do valor).
OSCILACAO = {"FGL": 0.006, "FRF": 0.0008, "FEU": 0.005, "FBR": 0.005, "USD": 0.004, "EUR": 0.0035}
# Real: câmbio 1 por definição, sem tabela e sem spread.
UM_REAL = D("1.0000")


def serie_diaria(ancoras, amplitude, semente):
    """Caminho diário entre os fechamentos, com oscilação que zera nas pontas."""
    linhas = [(INICIO, D(ancoras[0]))]
    ant = D(ancoras[0])
    for i, (ano, mes) in enumerate(MESES):
        fim = D(ancoras[i + 1])
        dias = dias_uteis(ano, mes)
        n = len(dias)
        for k, d in enumerate(dias, start=1):
            if k == n:
                v = fim
            else:
                t = k / n
                onda = math.sin(math.pi * t) * math.sin((2 + semente % 2) * math.pi * t + i + semente)
                v = r4((float(ant) + (float(fim) - float(ant)) * t) * (1 + amplitude * onda))
            linhas.append((d, v))
        ant = fim
    return linhas


# ------------------------------------------------------------------ perfis
PERFIS = [
    {"perfil": "P1", "nome": "Ana (fictícia)",
     "descricao": "Começa sem cotas, aporta R$ 1.000 todo mês no fundo de ações e R$ 20.000 extras em julho de 2026."},
    {"perfil": "P2", "nome": "Bruno (fictício)",
     "descricao": "Tem 1.000 cotas do fundo de ações e só mantém a posição; paga apenas a taxa de custódia."},
    {"perfil": "P3", "nome": "Carla (fictícia)",
     "descricao": "Tem dois fundos em dólar, de ações e de renda fixa, e faz dois resgates parciais do fundo de ações, em março e em setembro de 2026."},
    {"perfil": "P4", "nome": "Dora (fictícia)",
     "descricao": "Carteira maior, com dois fundos em dólar e um em euro. Aporta R$ 50.000 por trimestre na renda fixa e resgata parte do fundo europeu em maio de 2026."},
    {"perfil": "P5", "nome": "Elias (fictício)",
     "descricao": "Carteira mais completa: dois fundos em dólar, um em euro e um em reais. Aporta R$ 10.000 no fundo em reais em fevereiro de 2026."},
]
INICIAIS = {  # (perfil, ativo): cotas em 31/10/2025
    ("P1", "FGL"): D("0"),
    ("P2", "FGL"): D("1000"),
    ("P3", "FGL"): D("2000"),
    ("P3", "FRF"): D("1500"),
    ("P4", "FGL"): D("3000"),
    ("P4", "FRF"): D("4000"),
    ("P4", "FEU"): D("2000"),
    ("P5", "FGL"): D("1000"),
    ("P5", "FRF"): D("1000"),
    ("P5", "FEU"): D("800"),
    ("P5", "FBR"): D("3000"),
}

TARIFA = D("10.00")          # R$ por aporte ou resgate
SPREAD = D("0.01")           # 1% sobre o câmbio de referência
CUSTODIA = D("0.001")        # 0,10% das cotas de cada fundo, em dezembro e junho


def gerar_movimentos(preco, cambio):
    moeda = {a["ativo"]: a["moeda"] for a in ATIVOS}
    planos = []  # (data, perfil, ativo, tipo, parametro, descricao)
    for ano, mes in MESES:
        du = dias_uteis(ano, mes)
        planos.append((du[4], "P1", "FGL", "aporte", D("1000"), "Aporte mensal de R$ 1.000"))
        if (ano, mes) == (2026, 7):
            planos.append((du[4], "P1", "FGL", "aporte", D("20000"), "Aporte extra de R$ 20.000 (bônus)"))
        if mes in (1, 4, 7, 10):
            planos.append((du[5], "P4", "FRF", "aporte", D("50000"), "Aporte trimestral de R$ 50.000 na renda fixa"))
        if (ano, mes) == (2026, 2):
            planos.append((du[5], "P5", "FBR", "aporte", D("10000"), "Aporte de R$ 10.000 no fundo em reais"))
        if mes in (12, 6):
            for perf, at in INICIAIS:
                planos.append((du[9], perf, at, "taxa_em_cotas", CUSTODIA, "Taxa de custódia semestral (0,10% das cotas)"))
        if (ano, mes) == (2026, 3):
            planos.append((du[11], "P3", "FGL", "resgate", D("400"), "Resgate parcial de 400 cotas"))
        if (ano, mes) == (2026, 5):
            planos.append((du[11], "P4", "FEU", "resgate", D("500"), "Resgate parcial de 500 cotas do fundo europeu"))
        if (ano, mes) == (2026, 9):
            planos.append((du[14], "P3", "FGL", "resgate", D("600"), "Resgate parcial de 600 cotas"))

    ordem = {"P1": 0, "P2": 1, "P3": 2, "P4": 3, "P5": 4}
    ordem_at = {"FGL": 0, "FRF": 1, "FEU": 2, "FBR": 3}
    planos.sort(key=lambda x: (x[0], ordem[x[1]], ordem_at[x[2]]))  # estável no mesmo dia

    cotas = dict(INICIAIS)
    movs = []
    for n, (d, perf, at, tipo, param, desc) in enumerate(planos, start=1):
        p = preco[at][d]
        real = moeda[at] == "BRL"
        r = UM_REAL if real else cambio[moeda[at]][d]
        if tipo == "aporte":
            a = r if real else r4(r * (1 + SPREAD))
            q = trunca4((param - TARIFA) / (p * a))
            t = TARIFA
            cotas[(perf, at)] += q
        elif tipo == "resgate":
            a = r if real else r4(r * (1 - SPREAD))
            q = param.quantize(Q4)
            t = TARIFA
            cotas[(perf, at)] -= q
        else:
            a = r
            q = r4(cotas[(perf, at)] * param)
            t = D("0.00")
            cotas[(perf, at)] -= q
        assert cotas[(perf, at)] >= 0
        movs.append({
            "id": f"MOV-{n:04d}", "perfil": perf, "ativo": at, "data": d.isoformat(), "tipo": tipo,
            "quantidade": str(q), "preco_unitario": str(p), "moeda": moeda[at],
            "cambio_referencia": str(r), "cambio_aplicado": str(a), "tarifa_brl": str(t),
            "descricao": desc,
        })
    return movs


def gerar_posicoes(movs):
    linhas = []
    for (pid, at), inicial in INICIAIS.items():
        cotas = inicial.quantize(Q4)
        linhas.append({
            "id": f"POS-{pid}-{at}-2025-10", "perfil": pid, "ativo": at, "mes": "2025-10", "tipo": "inicial",
            "data_fechamento": INICIO.isoformat(), "cotas_abertura": "", "cotas_fechamento": str(cotas),
            "qtd_movimentos": "",
        })
        for ano, mes in MESES:
            chave = ym(ano, mes)
            doma = [m for m in movs if m["perfil"] == pid and m["ativo"] == at and m["data"].startswith(chave)]
            abertura = cotas
            for m in doma:
                q = D(m["quantidade"])
                cotas += q if m["tipo"] == "aporte" else -q
            linhas.append({
                "id": f"POS-{pid}-{at}-{chave}", "perfil": pid, "ativo": at, "mes": chave, "tipo": "mensal",
                "data_fechamento": dias_uteis(ano, mes)[-1].isoformat(), "cotas_abertura": str(abertura),
                "cotas_fechamento": str(cotas), "qtd_movimentos": str(len(doma)),
            })
    return linhas


def escrever_csv(nome, linhas, campos):
    with open(DADOS / nome, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos, lineterminator="\n")
        w.writeheader()
        w.writerows(linhas)


def main():
    DADOS.mkdir(exist_ok=True)
    precos = {a: serie_diaria(PRECOS_FIM[a], OSCILACAO[a], i) for i, a in enumerate(PRECOS_FIM)}
    cambios = {m: serie_diaria(CAMBIOS_FIM[m], OSCILACAO[m], i + 5) for i, m in enumerate(CAMBIOS_FIM)}
    preco = {a: dict(s) for a, s in precos.items()}
    cambio = {m: dict(s) for m, s in cambios.items()}
    movs = gerar_movimentos(preco, cambio)
    pos = gerar_posicoes(movs)

    escrever_csv("perfis.csv", PERFIS, ["perfil", "nome", "descricao"])
    escrever_csv("ativos.csv", ATIVOS, ["ativo", "nome", "moeda", "descricao"])
    escrever_csv("precos.csv",
                 [{"id": f"PRC-{a}-{d.isoformat()}", "data": d.isoformat(), "ativo": a, "preco": str(v)}
                  for a, s in precos.items() for d, v in s],
                 ["id", "data", "ativo", "preco"])
    escrever_csv("cambios.csv",
                 [{"id": f"CAM-{m}-{d.isoformat()}", "data": d.isoformat(), "moeda": m, "cambio_referencia": str(v)}
                  for m, s in cambios.items() for d, v in s],
                 ["id", "data", "moeda", "cambio_referencia"])
    escrever_csv("movimentos.csv", movs,
                 ["id", "perfil", "ativo", "data", "tipo", "quantidade", "preco_unitario", "moeda",
                  "cambio_referencia", "cambio_aplicado", "tarifa_brl", "descricao"])
    escrever_csv("posicoes.csv", pos,
                 ["id", "perfil", "ativo", "mes", "tipo", "data_fechamento", "cotas_abertura",
                  "cotas_fechamento", "qtd_movimentos"])

    # Cenários do botão "Quebre o extrato": cada um altera os dados só na memória do navegador.
    extra_ana = [m for m in movs if m["perfil"] == "P1" and m["data"].startswith("2026-07")][1]
    resg_carla = [m for m in movs if m["perfil"] == "P3" and m["tipo"] == "resgate"][0]
    fim_ago = dias_uteis(2026, 8)[-1].isoformat()
    cenarios = [
        {"id": "Q1", "titulo": "Apagar uma linha", "acao": "remover_movimento",
         "alvo": extra_ana["id"], "perfil": "P1", "mes": "2026-07", "erro_esperado": "E07",
         "explicacao": "Some o aporte extra de julho. As cotas declaradas no fechamento deixam de bater com os movimentos."},
        {"id": "Q2", "titulo": "Duplicar uma linha", "acao": "duplicar_movimento",
         "alvo": resg_carla["id"], "perfil": "P3", "mes": "2026-03", "erro_esperado": "E01",
         "explicacao": "O resgate de março aparece duas vezes com o mesmo id."},
        {"id": "Q3", "titulo": "Apagar o câmbio de fechamento", "acao": "apagar_cambio",
         "alvo": f"CAM-USD-{fim_ago}", "perfil": "*", "mes": "2026-08", "erro_esperado": "E09",
         "explicacao": "Sem o câmbio do dólar no último dia útil de agosto, não há como avaliar em reais os fundos em dólar."},
    ]
    with open(DADOS / "cenarios-quebra.json", "w", encoding="utf-8") as f:
        json.dump(cenarios, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"precos: {sum(len(s) for s in precos.values())}  cambios: {sum(len(s) for s in cambios.values())}  "
          f"movimentos: {len(movs)}  posicoes: {len(pos)}")


if __name__ == "__main__":
    main()
