# Simulador de Carteiras sob Eventos de Mercado

Três carteiras fictícias de clientes reagem, em tempo real, a decisões do Copom, surpresas de inflação e movimentos do dólar. Cada movimento vem com a conta e com a explicação, geradas a partir dos números da própria simulação.

![Simulação rodando, acelerada: indicadores, carteiras, explicação de cada evento, rentabilidade acumulada e feed de notícias](docs/simulacao.gif)

<sub>GIF acelerado cerca de 8 vezes. Na simulação real, há um evento a cada 15 segundos.</sub>

> Simulação educativa. Não é recomendação nem previsão de mercado. Carteiras, clientes, manchetes e indicadores são fictícios.

## O problema

"A Selic caiu, então o prefixado subiu" é uma frase que pode estar errada. O mercado reage à **surpresa**, não à notícia: se o Copom corta 0,50 p.p. quando todos esperavam 0,75 p.p., a curva de juros **sobe**, e o prefixado cai no mesmo dia em que a Selic caiu.

Além disso, o mesmo evento pesa diferente em cada carteira, conforme a composição: quanto há de pós-fixado, quanta duration há na renda fixa, quanto há em ações e em dólar.

Este projeto modela essas regras de forma explícita e testável e explica cada movimento com os números da simulação. O foco é a correção das regras e a explicação, não a quantidade de recursos.

## Como funciona

- **1 tick = 1 dia útil.** A cada dia, cada classe recebe o rendimento do dia (o carrego), calculado com as taxas vigentes.
- **Um evento a cada 5 dias úteis, ou 15 segundos reais.** O intervalo é fixo e só muda no código, em [`config/app.ts`](config/app.ts). Ele altera só o ritmo, não o resultado.
- **Determinística.** A mesma seed com as mesmas ações produz exatamente o mesmo estado. A seed fica na URL (`?seed=4281`) e pode ser trocada na tela.
- **Evento manual.** É possível disparar um evento específico ou aleatório. Ele acontece no dia seguinte e reinicia a contagem até o próximo.
- **Ordem dentro do dia:** primeiro o carrego, com as taxas antigas, depois o evento. Uma Selic nova só rende a partir do dia útil seguinte, como no mercado.

### Eventos

| Evento | Esperado | Realizado | Surpresa |
|---|---|---|---|
| Corte da Selic | corte de 0,50 ou 0,75 p.p. | esperado + (−0,25, 0 ou +0,25 p.p.) | realizado − esperado |
| Alta da Selic | alta de 0,50 ou 0,75 p.p. | esperado + (−0,25, 0 ou +0,25 p.p.) | realizado − esperado |
| IPCA acima do esperado | IPCA do mês implícito na expectativa de 12 meses (± ruído) | esperado + 0,05 a 0,30 p.p. | realizado − esperado |
| IPCA abaixo do esperado | idem | esperado − 0,05 a 0,30 p.p. | realizado − esperado |
| Alta do dólar | cotação anterior | +1% a +4% | variação % |
| Queda do dólar | cotação anterior | −1% a −4% | variação % |

Alguns detalhes do sorteio:
- No Copom, a surpresa é zero em metade das vezes. Nesses casos o simulador mostra que o movimento "já estava no preço".
- **Eventos simétricos.** O escopo inicial tinha só "IPCA acima" e "alta do dólar". Com só esses dois, a inflação esperada e o dólar só poderiam subir, e qualquer sessão longa viraria uma crise permanente. Os eventos "IPCA abaixo" e "queda do dólar" usam as mesmas regras com o sinal trocado.
- **Direção do Copom.** A probabilidade de alta segue o que a curva pré precifica: `P(alta) = 0,5 + 25 × (taxa pré − Selic − 0,30 p.p.)`, limitada entre 10% e 90%. Isso mantém a Selic ancorada à curva em simulações longas.
- **Limites da Selic.** Não há cortes com a Selic em 5% ou menos, nem altas com ela em 16% ou mais.

## Regras de impacto

O modelo tem duas etapas. Primeiro, o evento mexe nos indicadores. Depois, os indicadores mexem nos preços. Todos os parâmetros ficam em [`lib/engine/config.ts`](lib/engine/config.ts).

### Etapa 1: o evento mexe nos indicadores

Só a surpresa move a curva e o câmbio. A exceção é a própria Selic: a decisão realizada muda o CDI, haja surpresa ou não.

| Evento | Surpresa | Selic | Taxa pré | Juro real | IPCA esperado (12 m) | Dólar | Correção do IPCA+ |
|---|---|---|---|---|---|---|---|
| Copom (corte ou alta) | `s` = realizado − esperado | + realizado | +0,70 · s | +0,40 · s | −0,10 · s | −2,0 · s | — |
| IPCA (acima ou abaixo) | `u` = IPCA do mês realizado − esperado | — | +0,80 · u | +0,20 · u | +0,60 · u | — | +u |
| Dólar (alta ou queda) | `d` = variação % | — | +0,05 · d | +0,03 · d | +0,03 · d | +d | — |

Os coeficientes são multiplicadores sobre decimais. Valem tanto como "p.p. por p.p." quanto como "p.p. por 1% de dólar". A lógica de cada linha:

- **Copom.** O vértice pré, mais curto, reprecifica o caminho da Selic e reage mais que o vértice real, mais longo. Uma surpresa de alta ancora a inflação esperada. Juros acima do esperado atraem capital e derrubam o dólar (o carry).
- **IPCA.** Parte da surpresa mensal persiste na expectativa de 12 meses. O mercado passa a precificar um Copom mais duro. O valor nominal do título IPCA+ é corrigido pela inflação realizada.
- **Dólar.** O repasse cambial pressiona a inflação esperada, e o prêmio de risco sobe junto com o dólar.

### Etapa 2: os indicadores mexem nos preços

```
Pós-fixado:  ΔP = 0                                                   (sem marcação; só carrego)
Prefixado:   ΔP = −duration × Δtaxa pré
IPCA+:       ΔP = −duration × Δjuro real  +  u                         (u só no evento de IPCA)
Ações:       ΔP = −sensibilidade a juros × Δtaxa pré  +  sensibilidade ao câmbio × Δdólar%
Exterior:    ΔP = Δdólar%
Carteira:    ΔV/V = Σ peso_i × ΔP_i                                    (pesos de antes do evento)
```

A duration é a modificada, em anos, e as variações de taxa entram em decimal. Uma queda de 0,50 p.p. com duration de 3,6 anos dá −3,6 × (−0,005) = +1,8%.

### Carrego entre eventos

| Classe | Rendimento por dia útil |
|---|---|
| Pós-fixado | (1 + CDI)^(1/252) − 1 |
| Prefixado | (1 + taxa pré)^(1/252) − 1 |
| IPCA+ | [(1 + juro real) × (1 + IPCA esperado)]^(1/252) − 1 |
| Ações e exterior | 0 (ver limitações) |

O CDI é a Selic menos 0,10 p.p.

### Exemplo: corte de 0,50 p.p. quando o mercado esperava 0,75 p.p.

A surpresa é s = +0,25 p.p.: juros mais altos que o esperado. A taxa pré sobe 0,175 p.p., o juro real sobe 0,10 p.p. e o dólar cai 0,50%.

| Classe | Impacto | Conta |
|---|---|---|
| Pós-fixado | 0,00% | sem marcação. O CDI passa de 10,40% para 9,90% a partir do dia seguinte |
| Prefixado | −0,44% | −2,5 × (+0,175 p.p.) |
| IPCA+ | −0,60% | −6,0 × (+0,10 p.p.) |
| Ações Brasil | −0,55% | −4,0 × (+0,175 p.p.) − 0,3 × (−0,50%) |
| Exterior | −0,50% | 1,0 × (−0,50%) |

Resultado do evento por carteira:
- Conservadora: −0,26%
- Moderada: −0,37%
- Arrojada: −0,48%

Com corte de 0,75 p.p., igual ao esperado, nenhuma classe é remarcada e só o CDI muda. Com corte de 1,00 p.p., os sinais se invertem.

## Parâmetros

### Classes de ativo

| Classe | Duration modificada | Sensibilidade a juros | Sensibilidade ao câmbio | Carrego |
|---|---|---|---|---|
| Pós-fixado (CDI) | 0 | — | — | CDI |
| Prefixado | 2,5 anos | — | — | taxa pré |
| IPCA+ | 6,0 anos | — | — | juro real + IPCA esperado |
| Ações Brasil | — | 4,0 | −0,3 | nenhum |
| Exterior (USD) | — | — | 1,0 | nenhum |

As sensibilidades das ações se leem assim:
- **A juros (4,0):** a bolsa cai 4% para cada 1 p.p. de alta na taxa pré.
- **Ao câmbio (−0,3):** a bolsa cai 0,3% para cada 1% de alta do dólar. A parte exportadora da bolsa ganha com o dólar alto, mas a saída de capital estrangeiro pesa mais.

### Carteiras

| Carteira | Patrimônio inicial | Pós | Prefixado | IPCA+ | Ações | Exterior | Sensibilidade a juros |
|---|---|---|---|---|---|---|---|
| Conservadora | R$ 500 mil | 50% | 20% | 20% | 10% | — | −2,10% por +1 p.p. |
| Moderada | R$ 1 milhão | 30% | 15% | 20% | 25% | 10% | −2,58% por +1 p.p. |
| Arrojada | R$ 2 milhões | 10% | 10% | 15% | 45% | 20% | −2,95% por +1 p.p. |

A sensibilidade a juros soma, pelo peso, a duration da renda fixa e a sensibilidade das ações. Só em renda fixa, a Conservadora tem mais duration (1,70) do que a Arrojada (1,15). Somando as ações, a ordem se inverte.

### Mercado inicial

Selic 10,50% · CDI 10,40% · IPCA esperado 4,20% · taxa pré 10,80% · juro real 6,20% · dólar R$ 5,20 · Ibovespa 125.000 pontos.

## A explicação de cada movimento

Nenhuma frase é fixa por evento. O motor guarda cada impacto como componentes numéricos (fator, variação, sensibilidade e contribuição) e monta o texto a partir deles. Os testes garantem que os componentes somam o impacto exibido e que o texto cita os números reais. Exemplo de saída para uma alta de 3,20% do dólar:

> **Ações Brasil −1,60%** · `−4,0 × (+0,16 p.p.) − 0,3 × (+3,20%) = −1,60%`
> A taxa nominal subiu 0,16 p.p., o que tira 0,64% do preço (sensibilidade a juros de 4,0). O dólar subiu 3,20%, o que tira 0,96% do preço (sensibilidade ao câmbio de −0,3).

> **Moderada −0,26%** (−R$ 2.553)
> O que mais pesou foi Ações Brasil (−0,40 p.p.). Exterior (USD) foi na direção contrária (+0,32 p.p.).

Clicar num evento do feed mostra a explicação dele. O botão "Voltar ao último" retorna ao evento mais recente. As tabelas de impacto e o gráfico de rentabilidade podem ser recolhidos pelo título; começam abertos.

## Interface

- **Topo:** indicadores atuais, com a variação causada pelo último evento.
- **Controles:** pausar, disparar evento, seed e reiniciar.
- **Carteiras:** patrimônio, variação do dia e acumulada, e um gráfico de pizza com a alocação atual.
- **Último evento:** manchete, esperado × realizado × surpresa, a leitura do evento e as tabelas de impacto.
- **Rentabilidade acumulada:** as três carteiras e o CDI.
- **Lateral:** feed de notícias, do mais recente para o mais antigo.

Algumas opções de exibição ficam em [`config/app.ts`](config/app.ts) e não aparecem para o usuário:

| Opção | Padrão | O que faz |
|---|---|---|
| `eventIntervalSeconds` | `15` | segundos reais entre dois eventos |
| `showEventInterval` | `true` | mostra o intervalo, só para leitura, na barra de controles |
| `showPortfolioSensitivities` | `false` | mostra nos cards quanto a carteira varia com +1 p.p. nos juros e +1% no dólar |

## Como rodar

Requer Node 20.9 ou superior.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # testes do motor (Vitest)
npm run typecheck
npm run lint
npm run build      # site estático em out/
```

O build é uma exportação estática: a pasta `out/` pode ser servida por qualquer servidor de arquivos. Para publicar no GitHub Pages num subcaminho, rode o build com `BASE_PATH=/simulador-carteiras-eventos npm run build`.

## Estrutura

```
app/                  layout, página e tokens de cor (globals.css)
config/app.ts         opções da interface (intervalo entre eventos, o que exibir)
components/           interface: indicadores, carteiras (pizza), explicação, gráfico, feed, controles
hooks/useSimulation   liga o motor ao relógio do navegador (useReducer + setInterval)
lib/engine/           motor em funções puras, sem React
  config.ts           todos os parâmetros do modelo
  events.ts           sorteio dos eventos e transmissão (etapa 1)
  pricing.ts          regras de impacto e carrego (etapa 2)
  portfolios.ts       valorização, pesos, sensibilidades, contribuições
  explain.ts          explicações e contas geradas a partir dos números
  headlines.ts        manchetes fictícias
  simulation.ts       createInitialState(seed) e step(state, opções)
  rng.ts              gerador pseudoaleatório com seed (mulberry32)
lib/format.ts         formatação pt-BR (%, p.p., R$)
tests/engine/         testes do motor
```

`step()` é uma função pura: não lê relógio, não usa `Math.random` e não altera o estado recebido. O estado do gerador aleatório faz parte do estado da simulação.

## Testes

São 132 testes, organizados em cinco arquivos:
- `pricing.test.ts`:
  - o prefixado valoriza quando a taxa cai, exatamente −duration × Δtaxa;
  - com a mesma queda de taxa, o IPCA+ (duration maior) valoriza mais que o prefixado;
  - o pós-fixado não sofre marcação em nenhum choque;
  - as ações sobem quando os juros caem;
  - o exterior varia exatamente o mesmo que o dólar;
  - choques opostos geram impactos opostos.
- `events.test.ts`:
  - corte igual ao esperado não move a curva;
  - corte menor que o esperado derruba prefixado, IPCA+ e ações;
  - o mesmo corte tem efeito oposto conforme a expectativa;
  - com IPCA acima do esperado, o IPCA+ perde menos que o prefixado;
  - o sorteio respeita as faixas e os limites da Selic;
  - os números do exemplo e da tabela de carteiras deste README.
- `simulation.test.ts`:
  - mesma seed e mesmas ações dão o mesmo estado;
  - no dia de um evento, o pós rende exatamente um dia de CDI;
  - depois de um corte, o pós rende menos;
  - o mesmo choque de juros afeta mais a carteira com maior sensibilidade;
  - o resultado do evento em reais bate com a variação do patrimônio;
  - numa simulação de 3.000 dias, os valores ficam dentro dos limites.
- `explain.test.ts`:
  - o exemplo do enunciado ("prefixado +1,80%: a taxa nominal caiu 0,50 p.p. e a duration é de 3,6 anos");
  - "já estava no preço" quando não há surpresa;
  - a conta exibida bate com o impacto;
  - a formatação pt-BR.
- `reactions.test.ts`, a auditoria de ponta a ponta:
  - roda o fluxo completo da simulação para as 10 variantes de evento (corte e alta em linha, acima e abaixo do esperado; IPCA acima e abaixo; dólar em alta e em queda);
  - confere a direção de cada indicador, classe e carteira contra uma matriz escrita a partir da lógica de mercado, além da manchete e da leitura do evento;
  - confere a ordem entre as carteiras (por exemplo: na alta do dólar, quem tem mais exterior perde menos);
  - repete as regras de direção em cerca de 2.500 eventos de cinco simulações longas.

## Limitações do modelo

- **Primeira ordem.** O preço usa só a duration, sem convexidade. O erro é pequeno para choques de décimos de ponto e cresce com choques grandes.
- **Duration constante.** Cada classe se comporta como um fundo que rola a carteira e mantém a duration. Não há envelhecimento dos títulos nem roll-down.
- **Um vértice por curva.** A curva pré e a curva real são representadas por um ponto cada. Mudanças de inclinação não são modeladas.
- **Coeficientes ilustrativos.** A tabela de transmissão e as sensibilidades têm ordem de grandeza plausível, mas não foram estimadas a partir de dados.
- **Ações e exterior não rendem entre eventos.** Só os eventos movem esses preços. Em sessões longas, isso tende a deixar a Arrojada atrás do CDI. Para supor que essas classes rendem o CDI entre eventos (hipótese neutra ao risco), troque `carry: 'none'` por `carry: 'cdi'` em `config.ts`.
- **Ações como um bloco.** Há uma sensibilidade única para o Ibovespa, sem setores nem resultados de empresas.
- **Exterior só tem câmbio.** O preço do ativo em dólar não muda, e não há hedge.
- **Dólar esperado.** A expectativa para o dólar é a cotação anterior: toda variação conta como surpresa.
- **IPCA+ simplificado.** A correção pela inflação usa a expectativa diária e soma a surpresa no dia do IPCA. Não há a defasagem real do valor nominal atualizado.
- **Pós-fixado sem risco.** Não há risco de crédito nem spread sobre o CDI.
- **Sem custos.** Não há impostos (IR regressivo, IOF, come-cotas), taxas, nem rebalanceamento: os pesos derivam com os preços.
- **Calendário e frequência irreais.** Os eventos são independentes entre si e não há volatilidade entre eventos. A frequência não reflete a realidade (o Copom se reúne 8 vezes por ano), e o calendário não tem feriados.

## Stack

Next.js (App Router) com exportação estática, React, TypeScript e Vitest. Os gráficos (linhas e pizzas) são SVG próprio, sem biblioteca. O estilo usa CSS Modules com tokens de cor para os modos claro e escuro. As fontes são IBM Plex Serif (títulos e manchetes), IBM Plex Sans (rótulos) e IBM Plex Mono (números tabulares).
