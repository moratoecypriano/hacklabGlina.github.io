# Dicionário dos dados

**Todos os dados são FICTÍCIOS.** Os fundos, as pessoas, os preços, o câmbio e as tarifas foram inventados para o Hacklab Glina 2026. Nada aqui é recomendação de investimento.

Os arquivos de entrada são gerados por `scripts/gerar_dados.py`, que é determinístico: rodá-lo de novo produz os mesmos arquivos. Os arquivos `gabarito-*.csv` vêm da planilha `gabarito/gabarito.xlsx`. O `noticias.csv` foi escrito à mão pela equipe.

Convenções gerais:

- Datas em `AAAA-MM-DD`, só dias úteis: segunda a sexta, excluídos os feriados nacionais brasileiros do período.
- Decimais com ponto, sem separador de milhar.
- Cotas, preços e câmbio com 4 casas; valores em reais com 2 casas.
- Câmbio sempre em reais por 1 unidade da moeda estrangeira.

## perfis.csv

| Coluna | Descrição |
| --- | --- |
| `perfil` | `P1` a `P5` |
| `nome` | Nome fictício exibido na tela |
| `descricao` | Comportamento do perfil no período |

| Perfil | Carteira | Comportamento | Casos que exercita |
| --- | --- | --- | --- |
| P1 · Ana | FGL | Começa sem cotas, aporta R$ 1.000 por mês e R$ 20.000 extras em julho | Aporte grande com a cota em queda; primeiro mês sem posição |
| P2 · Bruno | FGL | Tem 1.000 cotas e só mantém | Meses sem movimento; efeito puro da cota e do dólar |
| P3 · Carla | FGL, FRF | Tem dois fundos em dólar e resgata parte do fundo de ações duas vezes | Resgate que derruba o saldo sem ser perda |
| P4 · Dora | FGL, FRF, FEU | Carteira maior em dólar e euro; aporta R$ 50.000 por trimestre na renda fixa e resgata parte do fundo europeu | Diversificação; duas moedas; movimentos em fundos diferentes no mesmo mês |
| P5 · Elias | FGL, FRF, FEU, FBR | Dois fundos em dólar, um em euro e um em reais; aporta R$ 10.000 no fundo em reais | Fundo sem efeito de câmbio ao lado de fundos estrangeiros |

Os três primeiros perfis são os pedidos pelo desafio. A complexidade das carteiras cresce de um perfil para o outro: 1, 1, 2, 3 e 4 fundos.

## ativos.csv

| Coluna | Descrição |
| --- | --- |
| `ativo` | Código: `FGL`, `FRF`, `FEU` ou `FBR` |
| `nome` | Nome fictício do fundo |
| `moeda` | Moeda em que a cota é cotada: `USD`, `EUR` ou `BRL` |
| `descricao` | Comportamento esperado, em uma frase |

## precos.csv

Preço de uma cota de cada fundo em cada dia útil, de 31/10/2025 a 30/10/2026, na moeda do fundo e já líquido da taxa de administração.

| Coluna | Descrição |
| --- | --- |
| `id` | `PRC-FGL-2026-07-07`, citado nas provas |
| `data` | Dia útil |
| `ativo` | Fundo |
| `preco` | Valor de 1 cota, 4 casas |

## cambios.csv

Câmbio de referência de cada moeda em cada dia útil. É o câmbio usado para avaliar o patrimônio em reais.

| Coluna | Descrição |
| --- | --- |
| `id` | `CAM-USD-2026-07-07`, citado nas provas |
| `data` | Dia útil |
| `moeda` | `USD` ou `EUR`. Não há linhas para o real: o câmbio do real é 1 por definição |
| `cambio_referencia` | Reais por 1 unidade da moeda, 4 casas |

O saldo de um mês usa preço e câmbio do último dia útil desse mês.

## movimentos.csv

Toda entrada ou saída de cotas. Uma linha por movimento.

| Coluna | Descrição |
| --- | --- |
| `id` | `MOV-0001` em diante, único; citado nas provas |
| `perfil` | Dono do movimento |
| `ativo` | Fundo movimentado |
| `data` | Dia útil da operação |
| `tipo` | `aporte`, `resgate` ou `taxa_em_cotas` |
| `quantidade` | Cotas que entram (aporte) ou saem (resgate e taxa), sempre positiva |
| `preco_unitario` | Preço da cota na data; igual ao de `precos.csv` |
| `moeda` | Moeda do fundo; igual à de `ativos.csv` |
| `cambio_referencia` | Câmbio de mercado na data; igual ao de `cambios.csv` |
| `cambio_aplicado` | Câmbio usado na operação. Aporte: referência + 1%. Resgate: referência − 1%. Taxa: igual à referência |
| `tarifa_brl` | R$ 10,00 por aporte ou resgate; zero na taxa em cotas |
| `descricao` | Explicação curta, em português |

Como cada movimento vira dinheiro (q = quantidade, p = preço, r = câmbio de referência, a = câmbio aplicado, t = tarifa):

| Tipo | Dinheiro do investidor | Custo |
| --- | --- | --- |
| `aporte` | paga q × p × a + t | q × p × (a − r) + t |
| `resgate` | recebe q × p × a − t | q × p × (r − a) + t |
| `taxa_em_cotas` | nenhum | q × p × r |

No aporte, a quantidade é o valor enviado menos a tarifa, dividido por p × a, truncado em 4 casas. Por isso um aporte de R$ 1.000 pode aparecer como R$ 999,99: a fração de centavo que sobra não compra cota.

## posicoes.csv

Cotas declaradas de cada fundo de cada perfil em cada fechamento de mês. Servem para conferir os movimentos de forma independente: se uma linha faltar ou sobrar, as contas deixam de bater.

| Coluna | Descrição |
| --- | --- |
| `id` | `POS-P4-FEU-2026-05`, citado nas provas |
| `perfil`, `ativo` | Dono e fundo |
| `mes` | `AAAA-MM` |
| `tipo` | `inicial` (31/10/2025) ou `mensal` |
| `data_fechamento` | Último dia útil do mês |
| `cotas_abertura` | Cotas no início do mês; vazio na posição inicial |
| `cotas_fechamento` | Cotas no último dia útil |
| `qtd_movimentos` | Quantos movimentos o fundo teve no mês; vazio na posição inicial |

## noticias.csv

O que aconteceu no mercado em cada mês, num cenário fictício coerente com os preços e o câmbio inventados. É a fonte da linha "No noticiário", da frase da Lina no balão do mês e das respostas da Lina a "por que o dólar subiu?". Com dados reais, viria do serviço de notícias de mercado da instituição.

| Coluna | Descrição |
| --- | --- |
| `id` | `NOT-01`, `NOT-02`, … |
| `mes` | Mês da notícia, `AAAA-MM` |
| `resumo` | A mesma notícia em uma frase curta (até 90 caracteres), que a Lina cita no balão do mês |
| `texto` | O que aconteceu, em uma ou duas frases, sem números |
| `confere` | O que a notícia afirma sobre os dados, para o teste conferir: `ALVO:sentido` separados por `;`. Alvo é um fundo (`FGL`, `FRF`, `FEU`, `FBR`) ou uma moeda (`USD`, `EUR`); sentido é `sobe` ou `cai`, comparando o último dia útil do mês com o do mês anterior. Também decide quem vê a notícia: só quem tem o fundo ou a moeda citados. |

Meses calmos não têm notícia. Nenhuma notícia entra em conta: o noticiário é texto, separado do cálculo.

## cenarios-quebra.json

Dados quebrados de propósito, usados pelos testes automáticos T6 a T8. Cada cenário altera uma cópia dos dados em memória e indica o erro que o extrato deve mostrar.

| Campo | Descrição |
| --- | --- |
| `id` | `Q1`, `Q2`, `Q3` |
| `titulo` | Nome do cenário |
| `acao` | `remover_movimento`, `duplicar_movimento` ou `apagar_cambio` |
| `alvo` | Id da linha alterada |
| `perfil`, `mes` | Onde o erro deve aparecer (`*` = todos os perfis afetados) |
| `erro_esperado` | Código da validação (ver `docs/regras-do-calculo.md`) |
| `explicacao` | O que muda, em linguagem simples |

## gabarito-mensal.csv e gabarito-por-ativo.csv

Valores calculados pela planilha `gabarito/gabarito.xlsx`, com 6 casas, para os testes automáticos compararem com o motor do site. Uma linha por perfil e mês (carteira inteira) e por perfil, fundo e mês.

| Coluna | Descrição |
| --- | --- |
| `saldo_inicial`, `saldo_final` | Patrimônio em reais na abertura e no fechamento |
| `aportes` | Dinheiro pago nos aportes, com custos |
| `resgates` | Dinheiro recebido nos resgates, líquido de custos |
| `efeito_ativo`, `efeito_cambio` | Contribuição da cota e do câmbio, em reais |
| `custos` | Tarifas, spread de câmbio e taxas em cotas |
| `resultado` | Saldo final − saldo inicial − aportes + resgates |
| `retorno` | Retorno do mês ponderado pelo tempo, como fração (só na carteira) |
| `saldo_final_usd`, `saldo_final_eur` | Parte da carteira em cada moeda, na moeda (só na carteira) |
| `saldo_final_moeda`, `cotas_fechamento` | Saldo na moeda do fundo e cotas calculadas (só por fundo) |
