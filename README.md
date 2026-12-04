# visuaLina

[![testes](https://github.com/moratoecypriano/hacklabGlina.github.io/actions/workflows/testes.yml/badge.svg)](https://github.com/moratoecypriano/hacklabGlina.github.io/actions/workflows/testes.yml)

**Hacklab Glina 2026 · Desafio 3: Extrato que qualquer um entende**

O **visuaLina** é um extrato de investimento internacional que uma pessoa sem formação financeira entende em 30 segundos: quanto tem, o que mudou e por quê. Cada número abre a conta que o produziu, e a Lina responde a perguntas sobre o mês ou o período. Quando falta um dado, o extrato não inventa: mostra "não foi possível calcular" e o motivo.

**Demo:** https://moratoecypriano.github.io/hacklabGlina.github.io/ (abre no mês mais recente, outubro de 2026; cada perfil e mês tem endereço próprio, como [julho da Ana](https://moratoecypriano.github.io/hacklabGlina.github.io/#P1-2026-07), o caso mais instrutivo)

> Todos os dados, pessoas, fundos e valores são **fictícios**. O projeto não faz recomendação de investimento nem promete retorno.

## O problema

Em julho de 2026, a investidora fictícia Ana aporta R$ 21.000 num mês de queda. O saldo dela sobe R$ 18.377,25, mas o resultado do mês é uma **perda de R$ 2.622,75**. Um extrato comum mostra só o saldo maior.

O mesmo acontece ao contrário: em setembro, a Carla resgata R$ 32.496,21 e o saldo cai R$ 7.642,30, mas o resultado do mês é um **ganho de R$ 24.853,91**. O dinheiro que ela tirou continua dela.

Este extrato separa, em reais, o que veio de aportes, resgates, variação da cota, variação do câmbio e custos, e prova que as partes somam o total.

## O que a página mostra

- **Abertura:** a cada carregamento, a Lina acena, tira uma moeda do bolso e a lança para o alto; a moeda vira o "$" do logo, que pousa no cabeçalho. Dura cerca de 6 segundos, não tem botões e não se repete ao navegar entre meses. Quem pede menos movimento no sistema (ou abre o endereço com `?abertura=0`) entra direto no site. Animação criada pela equipe.
- **Primeiro o que importa:** quanto você tem, o mesmo valor em dólar (o saldo inteiro convertido pelo dólar do dia do fechamento, mostrado ao lado e igual para todas as pessoas) e quanto o saldo subiu ou caiu no mês, em verde ou vermelho.
- **A Lina lê o mês, sem repetir números:** por exemplo, "O saldo subiu porque você colocou dinheiro, não porque o investimento rendeu. O que mais pesou foi a queda da cota."
- **O que mudou, como uma soma:** o que você colocou, mais o que retirou, mais o rendimento do mês, é igual a quanto o saldo mudou. O seu dinheiro aparece com o sinal natural (colocou +, retirou −) e na cor do texto; só o rendimento e o total ficam verde ou vermelho. Setas marcam o dinheiro que entrou e saiu.
- **Por quê:** o que formou o rendimento do mês, em barras que saem da mesma linha do zero: variação dos fundos, câmbio (listrado) e custos, somando o mesmo rendimento de "O que mudou". Em "Ver todas as contas", o extrato detalhado traz todas as contas do mês abertas de uma vez.
- **No noticiário:** nos meses em que algo mexeu com o mercado, uma linha abaixo das barras conta o que aconteceu no mundo, como "Véspera das eleições no Brasil. Períodos eleitorais costumam trazer especulação, e muita gente compra dólar e euro para se proteger." O texto vem de [data/mercado.csv](data/mercado.csv), como os preços: a Lina não inventa causas, só repete a fonte. Cada pessoa vê só as notícias dos seus fundos e das suas moedas, e um teste confere que toda notícia combina com os números (se a frase diz que o dólar subiu, ele subiu naquele mês).
- **Detalhes recolhidos, para a tela continuar simples.** **Cada fundo no mês:** o rendimento da carteira e, para cada fundo, quanto a cota variou na moeda dela (com a bandeira), quanto a moeda variou frente ao real e o resultado em reais.
- **Os 12 meses:** resultado de cada mês, com marca nos meses em que o saldo foi para um lado e o resultado para o outro, e a mesma informação em tabela. O botão "Período" permite tocar num mês inicial e num final: uma caixa abaixo do gráfico mostra quanto a pessoa ganhou ou perdeu no período, em verde ou vermelho, sem contar o dinheiro que colocou ou retirou, e de quanto a quanto foi o saldo.
- **Mostre a conta:** tocar em qualquer valor abre a fórmula com os números substituídos. É ali que aparece o detalhe dos custos (tarifas, câmbio da operação, custódia). A ligação de cada número com as linhas de dados fica no motor e nos testes.
- **Pergunte à Lina:** um chat em que a Lina responde, com uma pose para cada tipo de resposta (cofrinho para saldo e aportes, comparando para câmbio e fundo, prancheta para taxas e listas, preocupada quando houve perda ou quando se recusa, pensando quando não entende). Há perguntas prontas (que preenchem o campo; a resposta vem ao tocar em "Perguntar") e um campo livre que entende o assunto (saldo, ganho ou perda, rendimento, câmbio, aportes, resgates, taxas, pior ou melhor mês e o que aconteceu no mercado, como "por que o dólar subiu?") e o período (um mês citado, "mês passado", "últimos 5 meses", "de março a junho", "este ano", o período todo). Previsões, recomendações, impostos, comparações com índices, outros investidores e datas fora do período são recusados com o motivo. Não há IA em tempo de execução: as respostas saem de regras fixas, testadas numa base de 100 perguntas com resposta esperada ([tests/perguntas-base.json](tests/perguntas-base.json)), incluindo 20 pegadinhas. **Resultado: 100 de 100.**
- **Ganho em verde, perda em vermelho**, sempre com ▲▼, sinais + e − e as palavras "subiu", "caiu", "ganhou" e "perdeu", para que ninguém dependa só da cor.

## Dados fictícios, mecanismo pronto para dados reais

Pessoas, fundos, preços, câmbio, movimentos e notícias são inventados, mas o mecanismo não depende disso. O motor lê arquivos no mesmo formato das exportações de uma instituição (movimentos, posições declaradas, preços e câmbios diários, notícias do mês), valida cada linha antes de calcular e bloqueia o mês que não fecha. Para usar dados reais, basta trocar os arquivos de `data/` pelos da instituição; o noticiário viria do serviço de notícias de mercado que ela já assina. A tese que a demo prova é essa: com os dados certos, o extrato explica cada mês ao centavo e conta o que aconteceu, sem inventar nada.

## Como cada mês é explicado

```
Saldo final = Saldo inicial + Aportes − Resgates + Efeito da cota + Efeito do câmbio − Custos
```

- **Efeito da cota:** quanto o fundo subiu ou caiu, medido ao câmbio do início.
- **Efeito do câmbio:** quanto o dólar ou o euro subiu ou caiu sobre o valor em moeda estrangeira.
- **Custos:** tarifas, spread de câmbio e taxa de custódia, cada um contado uma única vez.
- **Rentabilidade:** retorno ponderado pelo tempo, que não confunde aporte com ganho. A diferença percentual entre saldos nunca é chamada de rentabilidade.

As regras completas, com convenções, validações e testes de aceitação, estão em [docs/regras-do-calculo.md](docs/regras-do-calculo.md).

## Os cinco perfis fictícios: uma escada de complexidade

| Perfil | Carteira | Comportamento | O que o caso mostra |
| --- | --- | --- | --- |
| Ana | Fundo de ações em dólar | Começa sem cotas, aporta R$ 1.000 por mês e R$ 20.000 extras em julho | Aporte grande num mês de queda não é ganho |
| Bruno | Fundo de ações em dólar | Tem 1.000 cotas e só mantém | Meses sem movimento; efeito puro da cota e do dólar |
| Carla | Ações e renda fixa em dólar | Faz dois resgates parciais do fundo de ações | Resgate derruba o saldo sem ser perda; dois fundos na mesma moeda |
| Dora | Ações e renda fixa em dólar, ações em euro | Começa com cerca de R$ 880 mil; aporta R$ 50.000 por trimestre e resgata parte do fundo europeu | Diversificação: em julho o fundo de ações cai 9,70% e a carteira dela cai 1,94% |
| Elias | Ações e renda fixa em dólar, ações em euro e ações em reais | Aporta R$ 10.000 no fundo em reais em fevereiro | O fundo em reais não tem efeito de câmbio: só a cota explica o resultado dele |

Ana, Bruno e Carla são os perfis pedidos pelo desafio e continuam simples. A complexidade cresce de um em um: 1, 1, 2, 3 e 4 fundos. Assim a tela da Ana mostra só o essencial, e a do Elias mostra que o mesmo extrato aguenta uma carteira com três moedas.

Ao longo do período há meses em que a cota e o câmbio andam em sentidos opostos (novembro, maio, outubro), em que os dois caem (março) e em que o dólar dispara (setembro).

## Como sabemos que as contas estão certas

| Prova | Situação |
| --- | --- |
| Identidade do mês fecha em todos os 60 meses-perfil | Conferida |
| Planilha-gabarito com 6.600 fórmulas próprias, recalculada sem erros | Feita |
| Gabarito comparado a um protótipo em frações exatas (terceiro caminho de cálculo) | Diferença máxima de R$ 0,0000005 |
| Cotas calculadas batem com as cotas declaradas em todos os fechamentos | Conferida |
| Motor do site comparado ao gabarito (teste T9): 60 meses de carteira e 132 meses por fundo | Bate ao centavo |
| Dados quebrados de propósito (linha apagada, linha duplicada, câmbio apagado) fazem o extrato recusar o mês e apontar as linhas, sem afetar os outros meses (T6 a T8) | Testado automaticamente |
| 60 testes automáticos, incluindo a base de 100 perguntas do assistente, rodam a cada mudança no GitHub Actions | Ver o selo no topo |

Três caminhos independentes chegam ao mesmo número: a planilha com fórmulas, o protótipo em frações exatas e o motor do site.

A planilha está em [gabarito/gabarito.xlsx](gabarito/gabarito.xlsx). Ela não depende do código do site: todo resultado sai de fórmulas como `SUMIFS`, `INDEX/MATCH` e `EXP/LN`, que podem ser inspecionadas célula a célula.

## Estado das etapas

| Etapa | Situação |
| --- | --- |
| 1. Estrutura do repositório | Feita |
| 2. Dados fictícios | Feita |
| 3. Gabarito independente | Feita |
| 4. Motor de cálculo e testes | Feita |
| 5. Primeira tela | Feita |
| 6. Gráficos e tabela | Feita |
| 7. Mostre a conta e perguntas ao extrato | Feita |
| 8. Acessibilidade | Feita |
| 9. Uso por desenvolvedores, amigos e família, e ajustes | Feita |

Além dos desenvolvedores, amigos e familiares usaram o visuaLina, muitos deles sem contato com o mercado financeiro ou com investimentos em dólar, e os resultados foram bons. As conversas levaram aos últimos ajustes: a soma de "O que mudou" sem números negativos para o dinheiro colocado, a variação do saldo logo abaixo do valor, o extrato detalhado com todas as contas e o noticiário do mês.

## Estrutura

```
assets/lina/             Imagens da Lina (© Glina), em WebP
data/                    Dados fictícios e dicionário das colunas
  perfis.csv             Os cinco investidores
  ativos.csv             Os quatro fundos e suas moedas
  precos.csv             Preço de cada fundo em cada dia útil
  cambios.csv            Dólar e euro em cada dia útil
  movimentos.csv         Aportes, resgates e taxas em cotas
  posicoes.csv           Cotas declaradas em cada fechamento
  mercado.csv           O que aconteceu no mercado em cada mês (cenário fictício), com a conferência dos números
  cenarios-quebra.json   Dados quebrados de propósito, usados nos testes T6 a T8
  gabarito-*.csv         Valores da planilha-gabarito, usados pelos testes
  dicionario.md          O que significa cada coluna
gabarito/gabarito.xlsx   Planilha-gabarito com fórmulas
js/
  racional.js            Aritmética exata com frações (sem ponto flutuante)
  dados.js               Leitura dos CSVs e cenários de quebra
  motor.js               Validações, decomposição, retorno e provas
  noticias.js            Noticiário do mês: notícias da carteira de cada pessoa, por mês e por assunto
  frases.js              Frases da Lina e a soma de O que mudou, a partir de modelos fixos
  graficos.js            Ponte do mês, fundos e panorama dos 12 meses, em HTML acessível
  provas.js              "Mostre a conta": fórmula com os valores e linhas de origem de cada número
  perguntas.js           "Pergunte ao extrato": respostas por modelos fixos, com origem e recusa
  app.js                 Interface da página
  abertura.js            Animação de abertura
css/estilo.css           Estilo, com modo escuro
css/abertura.css         Estilo da abertura
tests/                   Testes automáticos (node --test)
.github/workflows/       Testes no GitHub Actions a cada envio
docs/
  regras-do-calculo.md   Convenções, fórmulas, validações e testes de aceitação
scripts/
  gerar_dados.py         Gera os dados (Python 3, sem dependências)
  gerar_gabarito.py      Monta a planilha-gabarito (requer openpyxl)
  exportar_gabarito.py   Lê a planilha recalculada e escreve os CSVs
index.html               Página publicada (o ?v= dos arquivos muda a cada publicação, para o navegador não usar versões antigas)
```

## Como reproduzir

```
python3 scripts/gerar_dados.py            # dados fictícios, sempre os mesmos
python3 scripts/gerar_gabarito.py         # planilha com fórmulas, ainda sem valores
# abra gabarito/gabarito.xlsx no Excel ou LibreOffice e salve, para calcular
python3 scripts/exportar_gabarito.py      # valores para os testes e conferências internas
node --test                               # 60 testes: motor, frases, gráficos, provas e perguntas (Node 20 ou mais recente, sem dependências)
```

## Visão do assessor e do gestor (planejada)

O nível difícil do desafio pede um painel do assessor com permissões por perfil. Ele não está na demo: num site estático, todos os dados chegam ao navegador, e "cada assessor vê só os próprios clientes" seria só aparência. Em vez de encenar, planejamos a visão em [docs/matriz-de-acesso.md](docs/matriz-de-acesso.md): papéis, o que cada um pode ver, regras de privacidade e como o mesmo motor consolida a carteira de vários clientes sem perder a prova de cada número.

## Acessibilidade

- Auditoria automática com [axe-core](https://github.com/dequelabs/axe-core) (regras WCAG 2.1 AA e boas práticas) em computador, celular de 390 px e 320 px, modo claro e escuro, com a janela de conta aberta, com uma pergunta recusada e no modo de teste: **nenhuma violação**.
- Sem rolagem horizontal em 320 px nem com zoom de 200%.
- Todo o extrato funciona só com o teclado; a janela da conta recebe o foco ao abrir e o devolve ao valor ao fechar (Esc).
- Ganho e perda nunca dependem só da cor: há setas ▲▼, sinais + e −, barras em lados opostos e as palavras "ganhou" e "perdeu". Isso importa porque verde e vermelho se confundem para quem tem daltonismo.
- Gráficos feitos com texto de verdade, e os 12 meses também aparecem em tabela com cabeçalhos para leitor de tela.
- Sem animações automáticas; respeita a preferência por menos movimento.

## O que este extrato se recusa a fazer

- Prever o futuro ou recomendar compra, venda ou permanência.
- Calcular com dado faltando, duplicado ou inconsistente.
- Chamar de rentabilidade a diferença percentual entre saldos.
- Somar percentuais de meses diferentes.
- Inventar a causa de um movimento: a explicação vem do noticiário dos dados, com a fonte indicada.

## Créditos, licença e uso de IA

- Créditos e licenças de terceiros: [CREDITOS.md](CREDITOS.md)
- Licença: [LICENSE](LICENSE)
- Uso de IA: o Claude, da Anthropic, foi usado como assistente de desenvolvimento; a página publicada não usa IA em tempo de execução.
