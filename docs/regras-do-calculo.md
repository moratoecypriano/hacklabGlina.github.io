# Regras do cálculo

Estas regras definem como cada número do extrato é calculado, comprovado ou recusado. Valem para cinco investidores fictícios, 12 meses (novembro de 2025 a outubro de 2026) e quatro fundos fictícios, cotados em dólar, euro e real.

## 1. Princípios

| Id | Princípio |
| --- | --- |
| P1 | Todo valor exibido aponta para as linhas de dados que o produziram. |
| P2 | Sem dado suficiente ou consistente, o extrato mostra "não foi possível calcular" e o motivo. |
| P3 | Aporte nunca é ganho. Resgate nunca é perda. |
| P4 | Cada custo é contado uma única vez. |
| P5 | A soma das partes fecha com o saldo final, ao centavo. |
| P6 | O extrato descreve o passado. Não prevê, não recomenda e não promete retorno. |

Fora do escopo: impostos (inclusive IOF), saldo em dinheiro parado, trocas diretas entre fundos e painel do assessor.

## 2. Convenções

| Id | Item | Regra |
| --- | --- | --- |
| C1 | Período | Novembro de 2025 a outubro de 2026; abertura em 31/10/2025. |
| C2 | Datas | `AAAA-MM-DD` nos dados, `DD/MM/AAAA` na tela. Segunda a sexta, excluídos os feriados nacionais brasileiros. |
| C3 | Abertura e fechamento | A abertura do mês é igual ao fechamento anterior. O fechamento usa preço e câmbio do último dia útil. |
| C4 | Ordem no mês | Por data e depois por id. Movimentos do mesmo dia usam o mesmo preço e o mesmo câmbio de referência. |
| C5 | Câmbio | Reais por 1 unidade de cada moeda (USD, EUR). O de referência mede o patrimônio; o aplicado é o usado na operação. Fundo em reais: câmbio 1 por definição, sem spread e sem efeito cambial. |
| C6 | Precisão | Cotas, preços e câmbio: 4 casas. Dinheiro: 2 casas. |
| C7 | Aritmética | Decimal exata, sem ponto flutuante binário. |
| C8 | Arredondamento | Metade para longe do zero, só nas parcelas exibidas. Nunca no meio de uma conta. |
| C9 | Saldo em moeda estrangeira | Cotas × preço, somado por moeda (US$ e €). Na moeda estrangeira não há efeito cambial. |
| C10 | Carteira | Cada fundo é calculado separadamente; a carteira é a soma dos fundos. |

## 3. Movimentações e custos

Em cada movimento: q = cotas, p = preço na moeda do fundo, r = câmbio de referência, a = câmbio aplicado, t = tarifa em reais.

| Tipo | Cotas | Custo | Dinheiro do investidor |
| --- | --- | --- | --- |
| aporte | entram | q × p × (a − r) + t | paga q × p × a + t |
| resgate | saem | q × p × (r − a) + t | recebe q × p × a − t |
| taxa_em_cotas | saem | q × p × r | nenhum |

- "Quanto coloquei" é o dinheiro pago nos aportes, já com custos.
- "Quanto retirei" é o dinheiro recebido nos resgates, já líquido de custos.
- "Quanto custou" soma tarifas, spread de câmbio e taxas em cotas, cada um em sua linha.
- A taxa de administração já está dentro do preço da cota. O extrato informa isso em texto e não a desconta de novo.

Parâmetros fictícios do cenário: tarifa de R$ 10,00 por aporte ou resgate; spread de 1% sobre o câmbio de referência; taxa de custódia de 0,10% das cotas em dezembro e junho.

## 4. Reconciliação mensal

```
Saldo final = Saldo inicial + Aportes − Resgates + Ativo + Câmbio − Custos
Resultado   = Saldo final − Saldo inicial − Aportes + Resgates = Ativo + Câmbio − Custos
```

Cada fundo é calculado separadamente e cortado nas datas em que **ele** teve movimento; a carteira soma os fundos. Em cada trecho, que começa com h cotas, preço P0 e câmbio R0 e termina em P1 e R1:

```
Ativo  = h × (P1 − P0) × R0
Câmbio = h × P1 × (R1 − R0)
```

Primeiro mede-se o ativo ao câmbio inicial, depois o câmbio sobre o valor final na moeda estrangeira. Outra ordem daria outra divisão com o mesmo total; a tela explica essa escolha.

Exemplo (sem movimentos): 100 cotas, US$ 10,00 → 10,50, câmbio 5,00 → 4,80. Ativo +R$ 250,00; câmbio −R$ 210,00; resultado +R$ 40,00.

**Fechamento ao centavo.** Saldos, aportes, resgates, custos e ativo são arredondados linha a linha. O câmbio exibido é o valor que fecha a identidade e é comparado ao câmbio calculado pela fórmula; diferença acima de R$ 0,01 por parcela arredondada bloqueia o mês.

## 5. Rentabilidade e acumulado

O destaque é o resultado em reais. O percentual é secundário e usa retorno ponderado pelo tempo da carteira, que não é distorcido por aportes e resgates. A carteira é cortada em toda data com movimento de qualquer fundo do perfil:

```
Retorno do mês = produto, nos subperíodos, de (valor no fim, antes dos movimentos) ÷ (valor no início, depois dos movimentos), menos 1
```

Os valores usam preço e câmbio de referência. Com um único fundo, a fórmula equivale a (P1 × R1) ÷ (P0 × R0) por trecho.

- Subperíodos que começam com a carteira vazia não entram. Sem nenhum subperíodo válido, o retorno é "não se aplica".
- Rótulo na tela: "rendimento da cota em reais, antes de tarifas, spread e taxas em cotas".
- Retorno e resultado podem ter sinais opostos; a tela explica o motivo quando isso ocorre.
- No acumulado, reais se somam e retornos se multiplicam. Percentuais nunca se somam.
- Um mês bloqueado bloqueia o acumulado que o inclui.
- A diferença percentual entre saldos nunca é apresentada como rentabilidade.

## 6. Validações: quando não calcular

| Código | Verificação que falha | Efeito |
| --- | --- | --- |
| E01 | Id repetido | Bloqueia o mês |
| E02 | Campo obrigatório vazio ou em formato inválido | Bloqueia o mês; com a data ilegível, bloqueia todos os meses do perfil |
| E03 | Tipo, perfil, fundo ou moeda desconhecidos; moeda diferente da do fundo; fundo fora da carteira declarada; data em fim de semana | Bloqueia o mês |
| E03 | Data fora do período do extrato | Aparece como aviso do perfil; a linha não entra em nenhum mês |
| E04 | Cotas, preço ou câmbio não positivos; tarifa negativa; spread com sinal contrário à seção 3 | Bloqueia o mês |
| E05 | Preço ou câmbio do movimento diferente de `precos.csv` ou `cambios.csv` na mesma data | Bloqueia o mês |
| E06 | Posição fica negativa | Bloqueia o mês |
| E07 | Cotas ou quantidade de movimentos de um fundo não batem com a posição declarada | Bloqueia o mês |
| E08 | Abertura diferente do fechamento anterior | Bloqueia o mês |
| E09 | Falta preço ou câmbio de abertura ou fechamento | Bloqueia o mês |
| E10 | Fechamento ao centavo fora da tolerância | Bloqueia o mês |
| A01 | Duas linhas iguais em tudo menos o id, com o mês fechando | Calcula e avisa |

Em um mês bloqueado, decomposição, resultado, retorno e frases mostram "não foi possível calcular", o código, o motivo em linguagem simples e as linhas envolvidas. O saldo final declarado só aparece se houver cotas, preço e câmbio de fechamento, com o selo "declarado, não conferido".

Cada mês é calculado a partir das cotas declaradas na sua abertura (conferidas pela E08). Assim, um erro bloqueia só o mês em que está, e não os meses seguintes.

## 7. Frases e perguntas

As frases saem de modelos fixos preenchidos pelo motor de cálculo, sem IA em tempo de execução.

| Frase | Modelo |
| --- | --- |
| Quanto tenho | "Você terminou {mês} com R$ {saldo} (US$ {saldo} e € {saldo}, quando houver)." |
| O que mudou | "O saldo {subiu/caiu} R$ {x}. Você colocou R$ {a}, retirou R$ {b} e {ganhou/perdeu} R$ {y}." |
| Por quê | "A cota {ajudou/atrapalhou} em R$ {x}, o câmbio {ajudou/atrapalhou} em R$ {y} e os custos foram R$ {z}." |

Partes iguais a zero saem da frase. Perdas usam "perdeu", sem eufemismo; ganhos não recebem adjetivos.

Perguntas guiadas: quanto tenho; ganhei ou perdi; quanto foi o câmbio e quanto foram os fundos; quanto coloquei e retirei; quanto paguei de taxa; quanto rendi no período; qual foi o pior mês. Pedidos de previsão, recomendação, imposto, outro investidor ou data fora do período são recusados com o motivo.

## 8. Testes de aceitação

| Caso | Entrada | Esperado |
| --- | --- | --- |
| T1 Efeitos opostos | 100 cotas; US$ 10,00 → 10,50; câmbio 5,00 → 4,80 | Ativo +250,00; câmbio −210,00; resultado +40,00 |
| T2 Aporte em queda | 100 cotas; aporte de 200 a US$ 10,00, sem custos; fim a US$ 9,00; câmbio 5,00 | Saldo 5.000,00 → 13.500,00; resultado −1.500,00; retorno −10,00% |
| T3 Aporte com spread e tarifa | 100 cotas a US$ 10,00 e 5,00; aporte de 50 a US$ 9,00, ref. 5,20, aplicado 5,25, tarifa 10,00; fim US$ 9,50 e 5,10 | Resultado −105,00; custos 32,50; retorno −3,10% |
| T4 Resgate total | 100 cotas a US$ 10,00 e 5,00; resgate de tudo a US$ 11,00, ref. 5,10, aplicado 5,05, tarifa 10,00; fim US$ 12,00 e 6,00 | Saldo 0,00; recebido 5.545,00; custos 65,00; resultado +545,00; retorno +12,20% |
| T5 Mês sem movimentos | Um único trecho | Identidade fecha |
| T6 Linha ausente | Remover um movimento | E07 |
| T7 Linha duplicada | Repetir uma linha com o mesmo id | E01 |
| T8 Dado faltante | Apagar o câmbio de fechamento | E09 |
| T9 Gabarito | 4 perfis × 12 meses, por carteira e por fundo, contra `gabarito/gabarito.xlsx` | Diferença de até R$ 0,01 por parcela e 0,0001 no retorno |
| T10 Carteira diversificada | Dora: 3 fundos, 2 moedas, aporte e resgate em fundos diferentes | Soma dos fundos = carteira; identidade fecha em todos os meses |
