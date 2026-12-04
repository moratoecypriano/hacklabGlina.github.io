# Visão do assessor e do gestor: matriz de acesso (planejada)

O nível difícil do desafio pede "o outro lado do balcão": um painel do assessor com a carteira consolidada dos seus clientes, perguntas sobre a operação e permissões por perfil. **Este documento planeja essa visão; ela não está na demo.**

A demo é um site estático: todos os dados chegam ao navegador de quem abre a página. Num site assim, "cada assessor vê só os próprios clientes" seria encenação, porque qualquer pessoa poderia ler os dados escondidos. Preferimos não mostrar uma segurança que não existe. Abaixo está como o mesmo motor serviria ao assessor quando houver um servidor.

Todos os nomes são **fictícios**.

## Papéis

| Papel | O que faz | Exemplo fictício |
| --- | --- | --- |
| Investidor | Acompanha o próprio extrato | Ana, Bruno, Carla, Dora, Elias |
| Assessor | Atende uma carteira de clientes | Paula (Ana e Bruno), Rafael (Carla), Júlia (Dora e Elias) |
| Gestor de agência | Acompanha os assessores e clientes da sua agência | Agência Centro (Paula e Rafael), Agência Sul (Júlia) |
| Diretoria | Acompanha a operação inteira, em números agregados | Diretoria comercial |
| Compliance | Audita acessos e operações, só leitura | Equipe de compliance |

O vínculo cliente → assessor → agência vem de um cadastro (`vinculos.csv`, com data de início e de fim), nunca de algo que o usuário escolhe na tela.

## A matriz

| Recurso | Investidor | Assessor | Gestor de agência | Diretoria | Compliance |
| --- | --- | --- | --- | --- | --- |
| Extrato mensal (saldo, o que mudou, por quê) | Próprio | Seus clientes | Clientes da agência | Não | Qualquer um, com registro e motivo |
| Mostre a conta (fórmula de cada número) | Próprio | Seus clientes | Clientes da agência | Não | Qualquer um, com registro |
| Linhas de origem (movimentos e posições) | Próprio | Seus clientes | Não | Não | Qualquer um, com registro |
| Pergunte à Lina sobre um extrato | Próprio | Seus clientes | Clientes da agência | Não | Não |
| Carteira consolidada | Não | Seus clientes | Agência | Toda a operação | Toda a operação |
| Aportes, resgates e custos por mês | Próprio | Seus clientes | Agência, por assessor | Toda a operação, por agência | Toda a operação |
| Comparar assessores ou agências | Não | Não | Assessores da agência | Agências e assessores | Sim |
| Perguntas sobre a operação ("quanto entrou de aporte em julho?") | Não | Seus clientes | Agência | Toda a operação | Toda a operação |
| Nome e dados de contato do cliente | Próprio | Seus clientes | Clientes da agência | Não (só agregados) | Sob demanda, com registro |
| Exportar dados (CSV) | Próprio | Seus clientes, sem dados de contato | Agregados da agência | Agregados | Sim, com registro |
| Alterar movimentos ou posições | Não | Não | Não | Não | Não |
| Ver o registro de acessos | Os acessos ao próprio extrato | Não | Não | Não | Sim |

"Não" significa que o recurso nem aparece para aquele papel, e a Lina responde que não tem acesso. Nenhum papel altera dados pelo extrato: correções acontecem no sistema de origem, e o extrato recalcula.

## Regras

1. **O filtro acontece no servidor, antes do motor.** O servidor identifica o papel pela sessão, busca no cadastro os clientes daquele escopo e só então entrega os dados ao motor de cálculo. O navegador nunca recebe dados fora do escopo.
2. **O escopo vem do cadastro, não da tela.** Trocar um id na barra de endereço não abre o extrato de outra pessoa: o servidor confere o vínculo a cada pedido.
3. **Recusar sem vazar.** Fora do escopo, a resposta é a mesma, exista ou não o cliente pedido: "Você não tem acesso a esse cliente." Perguntas que revelariam dados por contagem ("quantos clientes da Agência Sul resgataram?") também são recusadas para quem não tem acesso àquela agência.
4. **Mínimo necessário (LGPD).** Diretoria vê números agregados, sem nomes. Dados de contato só para quem atende o cliente. Exportações de assessores saem sem dados de contato.
5. **Transferência de cliente.** Se a Carla passar do Rafael para a Júlia em 1º de agosto, o Rafael vê os meses até julho e a Júlia, a partir de agosto. O vínculo tem data de início e de fim.
6. **Tudo fica registrado.** Cada acesso grava quem viu, o quê, quando e, no caso de compliance, o motivo. O investidor pode ver quem acessou o próprio extrato.

## Como o mesmo motor serve ao assessor

O motor já calcula cada investidor separadamente (`js/motor.js`). A visão do assessor reaproveita tudo:

- **Carteira consolidada:** soma dos valores exatos de cada cliente do escopo. Como a identidade do mês é uma soma (saldo final = saldo inicial + aportes − resgates + cota + câmbio − custos), ela continua fechando ao centavo no consolidado. O rendimento consolidado é calculado sobre a carteira somada, cortada em toda data com movimento de qualquer cliente, como já fazemos com os fundos de um investidor.
- **Mesmas provas:** cada número consolidado aponta para os números de cada cliente, que por sua vez apontam para as linhas de origem.
- **Mesmas recusas:** mês com dados que não fecham continua bloqueado. No consolidado, a resposta diz quais clientes impedem o cálculo, em vez de somar só os que fecham.
- **Pergunte à Lina sobre a operação:** as mesmas regras de interpretação (`js/perguntas.js`), com novas dimensões (cliente, assessor, agência) e novas métricas (volume de aportes e resgates, número de clientes que aportaram, custos por agência). O escopo do papel é aplicado antes da pergunta ser respondida.

Novos dados necessários: `agencias.csv`, `assessores.csv` e `vinculos.csv` (cliente, assessor, início, fim).

## Exemplos de perguntas na visão do assessor

| Papel | Pergunta | Resposta esperada |
| --- | --- | --- |
| Paula (assessora) | Quanto meus clientes aportaram em julho? | Soma dos aportes da Ana e do Bruno em julho, com a conta |
| Paula | Quanto a Carla resgatou em setembro? | Recusa: "Você não tem acesso a esse cliente." |
| Gestor da Agência Centro | Qual assessor teve mais resgates no trimestre? | Comparação entre Paula e Rafael |
| Gestor da Agência Centro | Quanto entrou na Agência Sul? | Recusa por escopo |
| Diretoria | Volume de aportes por agência em 2026 | Tabela por agência, sem nomes de clientes |
| Diretoria | Qual o saldo da Ana? | Recusa: a diretoria vê só agregados |
| Qualquer papel | O dólar vai subir? | Recusa: não faz previsões |

## Como testaríamos

- A matriz vira um arquivo de dados (papel × recurso × escopo), e um teste percorre todas as combinações conferindo "permite" ou "nega" contra o esperado, como fazemos hoje com a base de 100 perguntas.
- Casos de borda: cliente fora do escopo, id alterado no endereço, pergunta que revela dado por contagem, cliente transferido no meio do período, exportação sem dados de contato.
- O consolidado é conferido contra a soma, cliente a cliente, do gabarito que já existe (`gabarito/gabarito.xlsx`).
