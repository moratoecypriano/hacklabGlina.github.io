"""Monta a planilha-gabarito (gabarito/gabarito.xlsx) a partir dos CSVs de data/.

A planilha é o caminho de conferência independente do motor do site: todo resultado
é calculado por fórmulas de planilha (SUMIFS, INDEX/MATCH, EXP/LN), não por este script.
O script só copia os dados de entrada e escreve a estrutura de linhas (quais trechos e
quais datas existem). Nenhum número de resultado é escrito como valor.

Uso:
  python3 scripts/gerar_gabarito.py           # escreve gabarito/gabarito.xlsx (fórmulas sem valores)
  # abrir no Excel/LibreOffice para calcular, ou recalcular via LibreOffice
  python3 scripts/exportar_gabarito.py        # lê os valores calculados e escreve os CSVs do gabarito

Dependência só de desenvolvimento: openpyxl (licença MIT).
"""
import csv
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

RAIZ = Path(__file__).resolve().parent.parent
DADOS = RAIZ / "data"
SAIDA = RAIZ / "gabarito" / "gabarito.xlsx"

FONTE = "Arial"
F_TXT = Font(name=FONTE, size=10)
F_IN = Font(name=FONTE, size=10, color="0000FF")      # entrada copiada dos CSVs
F_CAB = Font(name=FONTE, size=10, bold=True)
F_TIT = Font(name=FONTE, size=14, bold=True)
CAB_FILL = PatternFill("solid", start_color="E8EEF0")
CHAVE_FILL = PatternFill("solid", start_color="FFF2CC")

FMT_DATA = "dd/mm/yyyy"
FMT_BRL = '#,##0.00;(#,##0.00);"-"'
FMT_Q = "#,##0.0000"
FMT_PCT = '0.00%;(0.00%);"-"'
FMT_RAZAO = "0.0000000000"


def ler(nome):
    with open(DADOS / nome, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def d(s):
    return date.fromisoformat(s)


def num(s):
    return float(s) if "." in s else int(s)


def mes_num(s):  # "2026-07" -> 202607
    return int(s.replace("-", ""))


def aba(wb, titulo, cabecalho, larguras, nota=None):
    ws = wb.create_sheet(titulo)
    for j, (h, w) in enumerate(zip(cabecalho, larguras), start=1):
        c = ws.cell(row=1, column=j, value=h)
        c.font, c.fill = F_CAB, CAB_FILL
        c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.column_dimensions[get_column_letter(j)].width = w
    ws.freeze_panes = "A2"
    if nota:
        ws.cell(row=1, column=1).comment = Comment(nota, "gabarito")
    return ws


def put(ws, r, c, v, fonte=F_TXT, fmt=None):
    cell = ws.cell(row=r, column=c, value=v)
    cell.font = fonte
    if fmt:
        cell.number_format = fmt
    return cell


def main():
    ativos = ler("ativos.csv")
    precos = ler("precos.csv")
    cambios = ler("cambios.csv")
    movs = ler("movimentos.csv")
    pos = ler("posicoes.csv")
    perfis = ler("perfis.csv")

    iniciais = [p for p in pos if p["tipo"] == "inicial"]
    mensais = [p for p in pos if p["tipo"] == "mensal"]
    fech = {}
    for p in mensais:
        fech[p["mes"]] = p["data_fechamento"]
    meses = sorted(fech)
    inicio_mes = {m: (fech[meses[i - 1]] if i else iniciais[0]["data_fechamento"]) for i, m in enumerate(meses)}
    carteira = {}
    for p in iniciais:
        carteira.setdefault(p["perfil"], []).append(p["ativo"])
    moeda = {a["ativo"]: a["moeda"] for a in ativos}

    wb = Workbook()
    wb.remove(wb.active)

    # ------------------------------------------------------------- Leia-me
    ws = wb.create_sheet("Leia-me")
    ws.column_dimensions["A"].width = 110
    linhas = [
        ("Gabarito independente · Extrato com prova · Hacklab Glina 2026", F_TIT),
        ("Todos os dados são FICTÍCIOS. Nada aqui é recomendação de investimento.", F_CAB),
        ("", F_TXT),
        ("Para que serve: conferir o motor de cálculo do site por um caminho separado. Aqui, todo resultado sai de fórmulas de planilha.", F_TXT),
        ("O motor do site é escrito em JavaScript e não lê esta planilha; os testes comparam os dois, com tolerância de R$ 0,01 por parcela.", F_TXT),
        ("", F_TXT),
        ("Como ler as cores", F_CAB),
        ("Texto azul: dado de entrada copiado de data/*.csv (não editar; para mudar, altere o CSV e gere de novo).", F_IN),
        ("Texto preto: fórmula.", F_TXT),
        ("Fundo amarelo: resultado principal, usado pelos testes.", F_TXT),
        ("", F_TXT),
        ("Abas, na ordem do cálculo", F_CAB),
        ("Ativos, Precos, Cambios, Iniciais, Movimentos, Posicoes, Meses: entradas. Movimentos também calcula dinheiro pago, recebido e custo de cada linha.", F_TXT),
        ("Trechos: efeito do ativo e do câmbio. Cada fundo de cada perfil é cortado nas datas em que ele teve movimento.", F_TXT),
        ("Avaliacoes: valor de cada fundo, em reais, antes e depois dos movimentos de cada data de corte.", F_TXT),
        ("Subperiodos: fatores do retorno ponderado pelo tempo da carteira, cortados em toda data com movimento do perfil.", F_TXT),
        ("Por_ativo: reconciliação mensal de cada fundo e conferência das cotas declaradas em posicoes.csv.", F_TXT),
        ("Mensal: reconciliação mensal da carteira de cada perfil. É o gabarito principal.", F_TXT),
        ("Periodo: totais dos 12 meses; percentuais compostos, nunca somados.", F_TXT),
        ("", F_TXT),
        ("Fórmulas (ver docs/regras-do-calculo.md)", F_CAB),
        ("Saldo final = Saldo inicial + Aportes − Resgates + Efeito do ativo + Efeito do câmbio − Custos", F_TXT),
        ("Efeito do ativo no trecho = cotas × (preço final − preço inicial) × câmbio inicial", F_TXT),
        ("Efeito do câmbio no trecho = cotas × preço final × (câmbio final − câmbio inicial)", F_TXT),
        ("Retorno do mês = produto dos fatores (valor no fim do subperíodo ÷ valor no início) − 1, ignorando subperíodos que começam com carteira vazia", F_TXT),
        ("", F_TXT),
        ("Gerado por scripts/gerar_gabarito.py; valores lidos por scripts/exportar_gabarito.py para data/gabarito-*.csv.", F_TXT),
    ]
    for i, (t, f) in enumerate(linhas, start=1):
        put(ws, i, 1, t, f)

    # ------------------------------------------------------------- entradas
    ws = aba(wb, "Ativos", ["ativo", "nome", "moeda"], [8, 40, 8])
    for i, a in enumerate(ativos, start=2):
        for j, k in enumerate(("ativo", "nome", "moeda"), start=1):
            put(ws, i, j, a[k], F_IN)
    n_at = len(ativos) + 1

    ws = aba(wb, "Precos", ["id", "data", "ativo", "preco (moeda do fundo)"], [22, 12, 8, 14])
    for i, p in enumerate(precos, start=2):
        put(ws, i, 1, p["id"], F_IN); put(ws, i, 2, d(p["data"]), F_IN, FMT_DATA)
        put(ws, i, 3, p["ativo"], F_IN); put(ws, i, 4, num(p["preco"]), F_IN, FMT_Q)
    n_pr = len(precos) + 1

    # Real: câmbio 1 por definição. As linhas BRL existem só na planilha, para as fórmulas tratarem todos os fundos igual.
    if any(a["moeda"] == "BRL" for a in ativos):
        datas = sorted({p["data"] for p in precos})
        cambios = cambios + [{"id": f"(real) {dt}", "data": dt, "moeda": "BRL", "cambio_referencia": "1"} for dt in datas]
    ws = aba(wb, "Cambios", ["id", "data", "moeda", "cambio de referência (R$ por 1)"], [22, 12, 8, 16],
             "Linhas BRL: câmbio 1 por definição (fundo em reais); não existem em cambios.csv.")
    for i, c in enumerate(cambios, start=2):
        put(ws, i, 1, c["id"], F_IN); put(ws, i, 2, d(c["data"]), F_IN, FMT_DATA)
        put(ws, i, 3, c["moeda"], F_IN); put(ws, i, 4, num(c["cambio_referencia"]), F_IN, FMT_Q)
    n_cb = len(cambios) + 1

    ws = aba(wb, "Iniciais", ["perfil", "ativo", "cotas em 31/10/2025"], [8, 8, 16])
    for i, p in enumerate(iniciais, start=2):
        put(ws, i, 1, p["perfil"], F_IN); put(ws, i, 2, p["ativo"], F_IN)
        put(ws, i, 3, num(p["cotas_fechamento"]), F_IN, FMT_Q)
    n_in = len(iniciais) + 1

    cab = ["id", "perfil", "ativo", "data", "tipo", "quantidade", "preco_unitario", "moeda",
           "cambio_referencia", "cambio_aplicado", "tarifa_brl",
           "mês (AAAAMM)", "cotas com sinal", "dinheiro pago (R$)", "dinheiro recebido (R$)", "custo (R$)",
           "preço confere?", "câmbio confere?"]
    ws = aba(wb, "Movimentos", cab, [10, 7, 7, 12, 13, 12, 12, 7, 12, 12, 10, 10, 13, 14, 14, 12, 10, 10])
    for i, m in enumerate(movs, start=2):
        vals = [m["id"], m["perfil"], m["ativo"], d(m["data"]), m["tipo"], num(m["quantidade"]),
                num(m["preco_unitario"]), m["moeda"], num(m["cambio_referencia"]), num(m["cambio_aplicado"]),
                num(m["tarifa_brl"])]
        fmts = [None, None, None, FMT_DATA, None, FMT_Q, FMT_Q, None, FMT_Q, FMT_Q, FMT_BRL]
        for j, (v, f) in enumerate(zip(vals, fmts), start=1):
            put(ws, i, j, v, F_IN, f)
        put(ws, i, 12, f"=YEAR(D{i})*100+MONTH(D{i})", fmt="0")
        put(ws, i, 13, f'=IF(E{i}="aporte",F{i},-F{i})', fmt=FMT_Q)
        put(ws, i, 14, f'=IF(E{i}="aporte",F{i}*G{i}*J{i}+K{i},0)', fmt=FMT_BRL)
        put(ws, i, 15, f'=IF(E{i}="resgate",F{i}*G{i}*J{i}-K{i},0)', fmt=FMT_BRL)
        put(ws, i, 16, f'=IF(E{i}="aporte",F{i}*G{i}*(J{i}-I{i})+K{i},IF(E{i}="resgate",F{i}*G{i}*(I{i}-J{i})+K{i},F{i}*G{i}*I{i}))', fmt=FMT_BRL)
        put(ws, i, 17, f'=IF(ABS(SUMIFS(Precos!$D$2:$D${n_pr},Precos!$C$2:$C${n_pr},C{i},Precos!$B$2:$B${n_pr},D{i})-G{i})<0.00005,"ok","DIVERGE")')
        put(ws, i, 18, f'=IF(ABS(SUMIFS(Cambios!$D$2:$D${n_cb},Cambios!$C$2:$C${n_cb},H{i},Cambios!$B$2:$B${n_cb},D{i})-I{i})<0.00005,"ok","DIVERGE")')
    n_mv = len(movs) + 1
    MV = lambda col: f"Movimentos!${col}$2:${col}${n_mv}"

    ws = aba(wb, "Posicoes", ["id", "perfil", "ativo", "mês (AAAAMM)", "cotas declaradas no fechamento"], [22, 7, 7, 12, 16],
             "Cópia de posicoes.csv (linhas mensais). Usada só para conferir as cotas calculadas na aba Por_ativo.")
    for i, p in enumerate(mensais, start=2):
        put(ws, i, 1, p["id"], F_IN); put(ws, i, 2, p["perfil"], F_IN); put(ws, i, 3, p["ativo"], F_IN)
        put(ws, i, 4, mes_num(p["mes"]), F_IN, "0"); put(ws, i, 5, num(p["cotas_fechamento"]), F_IN, FMT_Q)
    n_po = len(mensais) + 1

    ws = aba(wb, "Meses", ["mês (AAAAMM)", "data de abertura", "data de fechamento"], [12, 14, 14],
             "Abertura = último dia útil do mês anterior; fechamento = último dia útil do mês.")
    for i, m in enumerate(meses, start=2):
        put(ws, i, 1, mes_num(m), F_IN, "0"); put(ws, i, 2, d(inicio_mes[m]), F_IN, FMT_DATA)
        put(ws, i, 3, d(fech[m]), F_IN, FMT_DATA)
    n_me = len(meses) + 1

    def h_formula(r, perfil_c, ativo_c, data_c, op):
        return (f"SUMIFS(Iniciais!$C$2:$C${n_in},Iniciais!$A$2:$A${n_in},{perfil_c}{r},Iniciais!$B$2:$B${n_in},{ativo_c}{r})"
                f'+SUMIFS({MV("M")},{MV("B")},{perfil_c}{r},{MV("C")},{ativo_c}{r},{MV("D")},"{op}"&{data_c}{r})')

    def preco_f(ativo_ref, data_ref):
        return f"SUMIFS(Precos!$D$2:$D${n_pr},Precos!$C$2:$C${n_pr},{ativo_ref},Precos!$B$2:$B${n_pr},{data_ref})"

    def cambio_f(moeda_ref, data_ref):
        return f"SUMIFS(Cambios!$D$2:$D${n_cb},Cambios!$C$2:$C${n_cb},{moeda_ref},Cambios!$B$2:$B${n_cb},{data_ref})"

    def moeda_f(ativo_ref):
        return f"INDEX(Ativos!$C$2:$C${n_at},MATCH({ativo_ref},Ativos!$A$2:$A${n_at},0))"

    # ------------------------------------------------------------- Trechos
    cab = ["perfil", "ativo", "mês (AAAAMM)", "início", "fim", "moeda", "cotas no trecho",
           "preço inicial", "câmbio inicial", "preço final", "câmbio final", "efeito do ativo (R$)", "efeito do câmbio (R$)"]
    ws = aba(wb, "Trechos", cab, [7, 7, 11, 12, 12, 7, 13, 12, 12, 12, 12, 15, 15],
             "Estrutura (perfil, ativo, mês, início, fim) escrita pelo script: um trecho entre cada par de datas de corte. "
             "Cotas, preços, câmbios e efeitos são fórmulas.")
    r = 2
    for perf in sorted(carteira):
        for at in carteira[perf]:
            for m in meses:
                cortes = sorted({inicio_mes[m], fech[m]} | {x["data"] for x in movs
                                 if x["perfil"] == perf and x["ativo"] == at and x["data"][:7] == m})
                for s, e in zip(cortes, cortes[1:]):
                    put(ws, r, 1, perf, F_IN); put(ws, r, 2, at, F_IN); put(ws, r, 3, mes_num(m), F_IN, "0")
                    put(ws, r, 4, d(s), F_IN, FMT_DATA); put(ws, r, 5, d(e), F_IN, FMT_DATA)
                    put(ws, r, 6, f"={moeda_f(f'B{r}')}")
                    put(ws, r, 7, "=" + h_formula(r, "A", "B", "D", "<="), fmt=FMT_Q)
                    put(ws, r, 8, f"={preco_f(f'B{r}', f'D{r}')}", fmt=FMT_Q)
                    put(ws, r, 9, f"={cambio_f(f'F{r}', f'D{r}')}", fmt=FMT_Q)
                    put(ws, r, 10, f"={preco_f(f'B{r}', f'E{r}')}", fmt=FMT_Q)
                    put(ws, r, 11, f"={cambio_f(f'F{r}', f'E{r}')}", fmt=FMT_Q)
                    put(ws, r, 12, f"=G{r}*(J{r}-H{r})*I{r}", fmt=FMT_BRL)
                    put(ws, r, 13, f"=G{r}*J{r}*(K{r}-I{r})", fmt=FMT_BRL)
                    r += 1
    n_tr = r - 1
    TR = lambda col: f"Trechos!${col}$2:${col}${n_tr}"

    # ------------------------------------------------------------- Avaliacoes
    cab = ["perfil", "ativo", "data", "moeda", "cotas antes dos movimentos do dia", "cotas depois",
           "preço", "câmbio", "valor antes (R$)", "valor depois (R$)", "valor depois (moeda do fundo)"]
    ws = aba(wb, "Avaliacoes", cab, [7, 7, 12, 7, 15, 13, 12, 12, 15, 15, 15],
             "Uma linha por fundo do perfil em cada data de corte da carteira (abertura, fechamento e datas com movimento).")
    datas_perfil = {}
    r = 2
    for perf in sorted(carteira):
        ds = set()
        for m in meses:
            ds |= {inicio_mes[m], fech[m]} | {x["data"] for x in movs if x["perfil"] == perf and x["data"][:7] == m}
        datas_perfil[perf] = sorted(ds)
        for dt in datas_perfil[perf]:
            for at in carteira[perf]:
                put(ws, r, 1, perf, F_IN); put(ws, r, 2, at, F_IN); put(ws, r, 3, d(dt), F_IN, FMT_DATA)
                put(ws, r, 4, f"={moeda_f(f'B{r}')}")
                put(ws, r, 5, "=" + h_formula(r, "A", "B", "C", "<"), fmt=FMT_Q)
                put(ws, r, 6, "=" + h_formula(r, "A", "B", "C", "<="), fmt=FMT_Q)
                put(ws, r, 7, f"={preco_f(f'B{r}', f'C{r}')}", fmt=FMT_Q)
                put(ws, r, 8, f"={cambio_f(f'D{r}', f'C{r}')}", fmt=FMT_Q)
                put(ws, r, 9, f"=E{r}*G{r}*H{r}", fmt=FMT_BRL)
                put(ws, r, 10, f"=F{r}*G{r}*H{r}", fmt=FMT_BRL)
                put(ws, r, 11, f"=F{r}*G{r}", fmt=FMT_BRL)
                r += 1
    n_av = r - 1
    AV = lambda col: f"Avaliacoes!${col}$2:${col}${n_av}"

    # ------------------------------------------------------------- Subperiodos
    cab = ["perfil", "mês (AAAAMM)", "início", "fim", "valor no início, após movimentos (R$)",
           "valor no fim, antes dos movimentos (R$)", "fator", "ln(fator)"]
    ws = aba(wb, "Subperiodos", cab, [7, 11, 12, 12, 18, 18, 14, 14],
             "Retorno ponderado pelo tempo: a carteira é cortada em toda data com movimento do perfil. "
             "Subperíodo que começa com carteira vazia não entra (fator 1).")
    r = 2
    for perf in sorted(carteira):
        for m in meses:
            cortes = sorted({inicio_mes[m], fech[m]} | {x["data"] for x in movs if x["perfil"] == perf and x["data"][:7] == m})
            for s, e in zip(cortes, cortes[1:]):
                put(ws, r, 1, perf, F_IN); put(ws, r, 2, mes_num(m), F_IN, "0")
                put(ws, r, 3, d(s), F_IN, FMT_DATA); put(ws, r, 4, d(e), F_IN, FMT_DATA)
                put(ws, r, 5, f'=SUMIFS({AV("J")},{AV("A")},A{r},{AV("C")},C{r})', fmt=FMT_BRL)
                put(ws, r, 6, f'=SUMIFS({AV("I")},{AV("A")},A{r},{AV("C")},D{r})', fmt=FMT_BRL)
                put(ws, r, 7, f"=IF(E{r}>0,F{r}/E{r},1)", fmt=FMT_RAZAO)
                put(ws, r, 8, f"=LN(G{r})", fmt=FMT_RAZAO)
                r += 1
    n_sp = r - 1
    SP = lambda col: f"Subperiodos!${col}$2:${col}${n_sp}"

    # ------------------------------------------------------------- Por_ativo
    cab = ["perfil", "ativo", "moeda", "mês (AAAAMM)", "abertura", "fechamento",
           "saldo inicial (R$)", "saldo final (R$)", "aportes (R$)", "resgates (R$)", "efeito do ativo (R$)",
           "efeito do câmbio (R$)", "custos (R$)", "resultado (R$)", "conferência (deve ser 0)",
           "saldo final (moeda do fundo)", "cotas calculadas", "cotas declaradas", "diferença de cotas"]
    ws = aba(wb, "Por_ativo", cab, [7, 7, 7, 11, 12, 12, 15, 15, 13, 13, 14, 14, 12, 14, 13, 15, 13, 13, 12])
    r = 2
    for perf in sorted(carteira):
        for at in carteira[perf]:
            for m in meses:
                put(ws, r, 1, perf, F_IN); put(ws, r, 2, at, F_IN); put(ws, r, 4, mes_num(m), F_IN, "0")
                put(ws, r, 3, f"={moeda_f(f'B{r}')}")
                put(ws, r, 5, f"=INDEX(Meses!$B$2:$B${n_me},MATCH(D{r},Meses!$A$2:$A${n_me},0))", fmt=FMT_DATA)
                put(ws, r, 6, f"=INDEX(Meses!$C$2:$C${n_me},MATCH(D{r},Meses!$A$2:$A${n_me},0))", fmt=FMT_DATA)
                put(ws, r, 7, f'=SUMIFS({AV("J")},{AV("A")},A{r},{AV("B")},B{r},{AV("C")},E{r})', fmt=FMT_BRL)
                put(ws, r, 8, f'=SUMIFS({AV("J")},{AV("A")},A{r},{AV("B")},B{r},{AV("C")},F{r})', fmt=FMT_BRL)
                put(ws, r, 9, f'=SUMIFS({MV("N")},{MV("B")},A{r},{MV("C")},B{r},{MV("L")},D{r})', fmt=FMT_BRL)
                put(ws, r, 10, f'=SUMIFS({MV("O")},{MV("B")},A{r},{MV("C")},B{r},{MV("L")},D{r})', fmt=FMT_BRL)
                put(ws, r, 11, f'=SUMIFS({TR("L")},{TR("A")},A{r},{TR("B")},B{r},{TR("C")},D{r})', fmt=FMT_BRL)
                put(ws, r, 12, f'=SUMIFS({TR("M")},{TR("A")},A{r},{TR("B")},B{r},{TR("C")},D{r})', fmt=FMT_BRL)
                put(ws, r, 13, f'=SUMIFS({MV("P")},{MV("B")},A{r},{MV("C")},B{r},{MV("L")},D{r})', fmt=FMT_BRL)
                put(ws, r, 14, f"=H{r}-G{r}-I{r}+J{r}", fmt=FMT_BRL)
                put(ws, r, 15, f"=ROUND(N{r}-(K{r}+L{r}-M{r}),6)", fmt="0.000000")
                put(ws, r, 16, f'=SUMIFS({AV("K")},{AV("A")},A{r},{AV("B")},B{r},{AV("C")},F{r})', fmt=FMT_BRL)
                put(ws, r, 17, "=" + h_formula(r, "A", "B", "F", "<="), fmt=FMT_Q)
                put(ws, r, 18, f"=SUMIFS(Posicoes!$E$2:$E${n_po},Posicoes!$B$2:$B${n_po},A{r},Posicoes!$C$2:$C${n_po},B{r},Posicoes!$D$2:$D${n_po},D{r})", fmt=FMT_Q)
                put(ws, r, 19, f"=ROUND(Q{r}-R{r},6)", fmt=FMT_Q)
                r += 1
    n_pa = r - 1
    PA = lambda col: f"Por_ativo!${col}$2:${col}${n_pa}"

    # ------------------------------------------------------------- Mensal
    cab = ["perfil", "mês (AAAAMM)", "saldo inicial (R$)", "saldo final (R$)", "aportes (R$)", "resgates (R$)",
           "efeito do ativo (R$)", "efeito do câmbio (R$)", "custos (R$)", "resultado (R$)",
           "conferência (deve ser 0)", "retorno do mês", "ln(1 + retorno)", "saldo final em US$", "saldo final em €"]
    ws = aba(wb, "Mensal", cab, [7, 11, 15, 15, 13, 13, 14, 14, 12, 14, 13, 11, 13, 15, 15])
    r = 2
    for perf in sorted(carteira):
        for m in meses:
            put(ws, r, 1, perf, F_IN); put(ws, r, 2, mes_num(m), F_IN, "0")
            for j, col in zip(range(3, 10), "GHIJKLM"):
                put(ws, r, j, f'=SUMIFS({PA(col)},{PA("A")},A{r},{PA("D")},B{r})', fmt=FMT_BRL).fill = CHAVE_FILL
            put(ws, r, 10, f"=D{r}-C{r}-E{r}+F{r}", fmt=FMT_BRL).fill = CHAVE_FILL
            put(ws, r, 11, f"=ROUND(J{r}-(G{r}+H{r}-I{r}),6)", fmt="0.000000")
            put(ws, r, 12, f'=IF(COUNTIFS({SP("A")},A{r},{SP("B")},B{r},{SP("E")},">0")=0,"não se aplica",'
                           f'EXP(SUMIFS({SP("H")},{SP("A")},A{r},{SP("B")},B{r}))-1)', fmt=FMT_PCT).fill = CHAVE_FILL
            put(ws, r, 13, f'=IF(ISNUMBER(L{r}),LN(1+L{r}),0)', fmt=FMT_RAZAO)
            put(ws, r, 14, f'=SUMIFS({PA("P")},{PA("A")},A{r},{PA("D")},B{r},{PA("C")},"USD")', fmt=FMT_BRL)
            put(ws, r, 15, f'=SUMIFS({PA("P")},{PA("A")},A{r},{PA("D")},B{r},{PA("C")},"EUR")', fmt=FMT_BRL)
            r += 1
    n_ms = r - 1
    MS = lambda col: f"Mensal!${col}${2}:${col}${n_ms}"

    # ------------------------------------------------------------- Periodo
    cab = ["perfil", "nome", "saldo em 31/10/2025 (R$)", "saldo em 30/10/2026 (R$)", "aportes (R$)", "resgates (R$)",
           "efeito do ativo (R$)", "efeito do câmbio (R$)", "custos (R$)", "resultado (R$)",
           "conferência (deve ser 0)", "retorno composto no período", "meses com perda"]
    ws = aba(wb, "Periodo", cab, [7, 18, 18, 18, 13, 13, 14, 14, 12, 14, 13, 14, 11],
             "Valores em reais somam; percentuais se multiplicam: (1 + r1) × (1 + r2) × … − 1.")
    primeiro, ultimo = mes_num(meses[0]), mes_num(meses[-1])
    for i, p in enumerate(perfis, start=2):
        put(ws, i, 1, p["perfil"], F_IN); put(ws, i, 2, p["nome"], F_IN)
        put(ws, i, 3, f'=SUMIFS({MS("C")},{MS("A")},A{i},{MS("B")},{primeiro})', fmt=FMT_BRL)
        put(ws, i, 4, f'=SUMIFS({MS("D")},{MS("A")},A{i},{MS("B")},{ultimo})', fmt=FMT_BRL)
        for j, col in zip(range(5, 10), "EFGHI"):
            put(ws, i, j, f'=SUMIFS({MS(col)},{MS("A")},A{i})', fmt=FMT_BRL)
        put(ws, i, 10, f"=D{i}-C{i}-E{i}+F{i}", fmt=FMT_BRL).fill = CHAVE_FILL
        put(ws, i, 11, f"=ROUND(J{i}-(G{i}+H{i}-I{i}),6)", fmt="0.000000")
        put(ws, i, 12, f'=EXP(SUMIFS({MS("M")},{MS("A")},A{i}))-1', fmt=FMT_PCT).fill = CHAVE_FILL
        put(ws, i, 13, f'=COUNTIFS({MS("A")},A{i},{MS("J")},"<0")', fmt="0")

    SAIDA.parent.mkdir(exist_ok=True)
    wb.save(SAIDA)
    print(f"{SAIDA.relative_to(RAIZ)}: trechos {n_tr - 1}, avaliações {n_av - 1}, subperíodos {n_sp - 1}")


if __name__ == "__main__":
    main()
