# Dicionário dos dados

**Todos os dados são FICTÍCIOS.** O fundo, as pessoas, os preços, o câmbio e as tarifas foram inventados para o Hacklab Glina 2026. Nada aqui é recomendação de investimento.

Os arquivos são gerados por `scripts/gerar_dados.py`. O script é determinístico: rodá-lo de novo produz os mesmos arquivos.

Convenções gerais:

- Datas em `AAAA-MM-DD`, só dias úteis: segunda a sexta, excluídos os feriados nacionais brasileiros do período.
- Decimais com ponto, sem separador de milhar.
- Cotas, preço em US$ e câmbio com 4 casas; valores em reais com 2 casas.
- Câmbio sempre em reais por 1 dólar.

## perfis.csv

Os três investidores fictícios. Uma linha por perfil.

| Coluna | Tipo | Descrição |
| --- | --- | --- |
| `perfil` | texto | Identificador: `P1`, `P2` ou `P3` |
| `nome` | texto | Nome fictício exibido na tela |
| `descricao` | texto | Comportamento do perfil no período |
| `cotas_iniciais` | decimal (4) | Cotas em 31/10/2025, antes do período |

| Perfil | Comportamento |
| --- | --- |
| P1 · Ana | Começa sem cotas, aporta R$ 1.000 todo mês e mais R$ 20.000 em julho de 2026 |
| P2 · Bruno | Tem 1.000 cotas e só mantém; paga apenas a custódia |
| P3 · Carla | Tem 2.000 cotas e resgata 400 em março e 600 em setembro de 2026 |

## cotacoes.csv

Preço da cota e câmbio de referência em cada dia útil, de 31/10/2025 a 30/10/2026. É a fonte de todo preço e câmbio usados no extrato.

| Coluna | Tipo | Descrição |
| --- | --- | --- |
| `id` | texto | `COT-AAAA-MM-DD`, citado nas provas |
| `data` | data | Dia útil |
| `preco_usd` | decimal (4) | Valor de 1 cota em dólares, já líquido da taxa de administração |
| `cambio_referencia` | decimal (4) | Câmbio de mercado do dia, usado para avaliar o patrimônio |

O saldo de um mês usa a cotação do último dia útil desse mês.

## movimentos.csv

Toda entrada ou saída de cotas. Uma linha por movimento.

| Coluna | Tipo | Descrição |
| --- | --- | --- |
| `id` | texto | `MOV-0001` em diante, único; citado nas provas |
| `perfil` | texto | Dono do movimento |
| `data` | data | Dia útil da operação |
| `tipo` | texto | `aporte`, `resgate` ou `taxa_em_cotas` |
| `quantidade` | decimal (4) | Cotas que entram (aporte) ou saem (resgate e taxa), sempre positiva |
| `preco_unitario` | decimal (4) | Preço da cota em US$ na data; igual ao de `cotacoes.csv` |
| `moeda` | texto | Moeda do preço; sempre `USD` |
| `cambio_referencia` | decimal (4) | Câmbio de mercado na data; igual ao de `cotacoes.csv` |
| `cambio_aplicado` | decimal (4) | Câmbio efetivamente usado na operação. Aporte: referência + 1%. Resgate: referência − 1%. Taxa: igual à referência |
| `tarifa_brl` | decimal (2) | Tarifa fixa em reais: R$ 10,00 por aporte ou resgate; zero na taxa em cotas |
| `descricao` | texto | Explicação curta, em português |

Como cada movimento vira dinheiro, com q = quantidade, p = preço, r = câmbio de referência, a = câmbio aplicado e t = tarifa:

| Tipo | Dinheiro do investidor | Custo |
| --- | --- | --- |
| `aporte` | paga q × p × a + t | q × p × (a − r) + t |
| `resgate` | recebe q × p × a − t | q × p × (r − a) + t |
| `taxa_em_cotas` | nenhum | q × p × r |

No aporte, a quantidade é o valor enviado menos a tarifa, dividido por p × a, truncado em 4 casas. Por isso um aporte de R$ 1.000 pode aparecer como R$ 999,99: o centavo restante não compra cota.

## posicoes.csv

Posição declarada de cada perfil em cada fechamento de mês. Serve para conferir os movimentos de forma independente: se uma linha de movimento faltar ou sobrar, as contas deixam de bater.

| Coluna | Tipo | Descrição |
| --- | --- | --- |
| `id` | texto | `POS-P1-2026-07`, citado nas provas |
| `perfil` | texto | Dono da posição |
| `mes` | texto | `AAAA-MM` |
| `tipo` | texto | `inicial` (31/10/2025, antes do período) ou `mensal` |
| `data_fechamento` | data | Último dia útil do mês |
| `cotas_abertura` | decimal (4) | Cotas no início do mês; vazio na posição inicial |
| `cotas_fechamento` | decimal (4) | Cotas no último dia útil |
| `qtd_movimentos` | inteiro | Quantos movimentos o mês deve ter; vazio na posição inicial |

## cenarios-quebra.json

Alterações usadas pelo botão "Quebre o extrato". Cada cenário modifica os dados só na memória do navegador e indica o erro que o extrato deve mostrar.

| Campo | Descrição |
| --- | --- |
| `id` | `Q1`, `Q2`, `Q3` |
| `titulo` | Nome do botão |
| `acao` | `remover_movimento`, `duplicar_movimento` ou `apagar_cambio` |
| `alvo` | Id da linha alterada |
| `perfil`, `mes` | Onde o erro deve aparecer (`*` = todos os perfis) |
| `erro_esperado` | Código da regra de validação (ver `docs/regras-do-calculo.md`) |
| `explicacao` | O que muda, em linguagem simples |
