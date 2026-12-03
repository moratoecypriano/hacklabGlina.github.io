# Extrato com prova

**Hacklab Glina 2026 · Desafio 3: Extrato que qualquer um entende**

Um extrato de investimento internacional que uma pessoa sem formação financeira entende em 30 segundos: quanto tem, o que mudou e por quê. Cada número abre a conta e as linhas de dados que o produziram. Quando falta um dado, o extrato não inventa: mostra "não foi possível calcular" e o motivo.

Demo: https://moratoecypriano.github.io (em construção)

> Todos os dados, pessoas e valores são **fictícios**. O projeto não faz recomendação de investimento nem promete retorno.

## O problema que resolve

Um aporte grande num mês de queda faz o saldo subir, mesmo com perda. Nos dados deste projeto, a investidora fictícia Ana aporta R$ 21.000 em julho de 2026, o saldo sobe R$ 18.501,65 e o resultado do mês é uma perda de R$ 2.498,34. Um extrato comum mostra só o saldo maior. Este extrato separa aportes, resgates, efeito da cota, efeito do dólar e custos, e prova que as partes somam o total.

## Estado

| Etapa | Situação |
| --- | --- |
| 1. Estrutura do repositório | Feita |
| 2. Dados fictícios | Feita |
| 3. Gabarito independente | Próxima |
| 4. Motor de cálculo e testes | A fazer |
| 5 a 8. Interface, gráfico, provas, acessibilidade | A fazer |
| 9 e 10. Teste com pessoas e ajustes | A fazer |

## Estrutura

```
assets/lina/          Imagens da Lina (© Glina), em WebP
data/                 Dados fictícios e dicionário das colunas
  perfis.csv          Os três investidores fictícios
  cotacoes.csv        Preço da cota e câmbio em cada dia útil
  movimentos.csv      Aportes, resgates e taxas em cotas
  posicoes.csv        Cotas declaradas em cada fechamento de mês
  cenarios-quebra.json  Alterações do botão "Quebre o extrato"
  dicionario.md       O que significa cada coluna
docs/
  regras-do-calculo.md  Convenções, fórmulas, validações e testes de aceitação
  uso-de-ia.md          Registro do uso de IA
scripts/gerar_dados.py  Gera os dados (Python 3, sem dependências)
index.html            Página publicada
```

## Os três perfis

| Perfil | Comportamento | Casos que exercita |
| --- | --- | --- |
| Ana | Começa sem cotas, aporta R$ 1.000 por mês e R$ 20.000 extras em julho | Aporte grande com a cota em queda; primeiro mês sem posição inicial |
| Bruno | Tem 1.000 cotas e só mantém | Meses sem movimento; efeito puro da cota e do dólar |
| Carla | Tem 2.000 cotas e faz dois resgates parciais | Resgate que derruba o saldo sem ser perda |

Ao longo do período há meses em que a cota e o dólar andam em sentidos opostos (novembro, maio, outubro), em que os dois caem (março) e em que o dólar dispara (setembro).

## Como reproduzir os dados

```
python3 scripts/gerar_dados.py
```

O script é determinístico e não tem dependências: rodá-lo de novo produz os mesmos arquivos.

## O que este extrato se recusa a fazer

- Prever o futuro ou recomendar compra, venda ou permanência.
- Calcular com dado faltando, duplicado ou inconsistente.
- Chamar de rentabilidade a diferença percentual entre saldos.
- Somar percentuais de meses diferentes.

## Créditos, licença e uso de IA

- Créditos e licenças de terceiros: [CREDITOS.md](CREDITOS.md)
- Licença: [LICENSE](LICENSE)
- Uso de IA: [docs/uso-de-ia.md](docs/uso-de-ia.md)
