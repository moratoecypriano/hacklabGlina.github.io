"""Lê os valores já calculados de gabarito/gabarito.xlsx e escreve os CSVs usados pelos testes.

A planilha precisa ter sido recalculada antes (aberta e salva no Excel ou LibreOffice).
Uso: python3 scripts/exportar_gabarito.py
"""
import csv
from pathlib import Path

from openpyxl import load_workbook

RAIZ = Path(__file__).resolve().parent.parent


def mes_txt(v):
    v = int(v)
    return f"{v // 100:04d}-{v % 100:02d}"


def n(v):
    if isinstance(v, (int, float)):
        return f"{v:.6f}"
    return v


def main():
    wb = load_workbook(RAIZ / "gabarito" / "gabarito.xlsx", data_only=True)

    ws = wb["Mensal"]
    campos = ["perfil", "mes", "saldo_inicial", "saldo_final", "aportes", "resgates", "efeito_ativo",
              "efeito_cambio", "custos", "resultado", "retorno", "saldo_final_usd", "saldo_final_eur"]
    linhas = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        if row[0] is None:
            continue
        if any(v is None for v in row[2:12]):
            raise SystemExit("A planilha não foi recalculada: abra e salve no Excel ou LibreOffice antes.")
        linhas.append(dict(zip(campos, [row[0], mes_txt(row[1])] + [n(v) for v in row[2:10]] + [n(row[11]), n(row[13]), n(row[14])])))
    with open(RAIZ / "data" / "gabarito-mensal.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos, lineterminator="\n")
        w.writeheader(); w.writerows(linhas)

    ws = wb["Por_ativo"]
    campos2 = ["perfil", "ativo", "mes", "saldo_inicial", "saldo_final", "aportes", "resgates", "efeito_ativo",
               "efeito_cambio", "custos", "resultado", "saldo_final_moeda", "cotas_fechamento"]
    linhas2 = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        if row[0] is None:
            continue
        linhas2.append(dict(zip(campos2, [row[0], row[1], mes_txt(row[3])] + [n(v) for v in row[6:14]] + [n(row[15]), n(row[16])])))
    with open(RAIZ / "data" / "gabarito-por-ativo.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=campos2, lineterminator="\n")
        w.writeheader(); w.writerows(linhas2)

    # Conferências internas da própria planilha.
    erros = []
    for row in wb["Mensal"].iter_rows(min_row=2, values_only=True):
        if row[0] and abs(row[10]) > 1e-6:
            erros.append(f"Mensal {row[0]} {row[1]}: conferência {row[10]}")
    for row in wb["Por_ativo"].iter_rows(min_row=2, values_only=True):
        if row[0] and (abs(row[14]) > 1e-6 or abs(row[18]) > 1e-6):
            erros.append(f"Por_ativo {row[0]} {row[1]} {row[3]}: conferência {row[14]}, cotas {row[18]}")
    for row in wb["Movimentos"].iter_rows(min_row=2, values_only=True):
        if row[0] and (row[16] != "ok" or row[17] != "ok"):
            erros.append(f"Movimentos {row[0]}: preço {row[16]}, câmbio {row[17]}")
    print(f"gabarito-mensal.csv: {len(linhas)} linhas; gabarito-por-ativo.csv: {len(linhas2)} linhas")
    print("conferências internas: " + ("todas ok" if not erros else "\n".join(erros)))
    if erros:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
