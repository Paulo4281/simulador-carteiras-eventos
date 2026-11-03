# Simulador de Carteiras sob Eventos de Mercado

Três carteiras fictícias reagindo a Copom, IPCA e dólar, com a conta de cada movimento.

![Simulação rodando](docs/simulacao.gif)

<sub>GIF acelerado ~8x. Na simulação, sai um evento a cada 15 s.</sub>

> Projeto educativo. Não é recomendação nem previsão. Todos os dados são fictícios.

## A ideia

O que move os preços é a surpresa: a diferença entre o que saiu e o que o mercado esperava.

Se o Copom corta 0,50 p.p. e o mercado esperava 0,75 p.p., os juros futuros sobem e o prefixado cai, mesmo com a Selic caindo. Se o corte vem igual ao esperado, nada é remarcado e só o CDI muda.

Eventos: corte e alta da Selic, IPCA acima e abaixo do esperado, alta e queda do dólar.

## Regras

O evento mexe nos indicadores conforme a surpresa:

| Evento | Taxa pré | Juro real | IPCA esperado | Dólar |
|---|---|---|---|---|
| Copom (surpresa `s`) | +0,70·s | +0,40·s | −0,10·s | −2,0·s |
| IPCA (surpresa `u`) | +0,80·u | +0,20·u | +0,60·u | 0 |
| Dólar (variação `d`) | +0,05·d | +0,03·d | +0,03·d | +d |

E cada classe reage aos indicadores:

```
Pós-fixado   ΔP = 0                                rende o CDI todo dia
Prefixado    ΔP = −duration × Δtaxa pré            duration 2,5
IPCA+        ΔP = −duration × Δjuro real + u       duration 6,0
Ações        ΔP = −4,0 × Δtaxa pré − 0,3 × Δdólar
Exterior     ΔP = Δdólar
```

Exemplo: corte de 0,50 p.p. com 0,75 p.p. esperado (s = +0,25 p.p.).

| | Conta | Impacto |
|---|---|---|
| Pós-fixado | sem marcação | 0,00% |
| Prefixado | −2,5 × 0,175 p.p. | −0,44% |
| IPCA+ | −6,0 × 0,10 p.p. | −0,60% |
| Ações | −4,0 × 0,175 p.p. − 0,3 × (−0,50%) | −0,55% |
| Exterior | dólar −0,50% | −0,50% |
| **Conservadora** | | **−0,26%** |
| **Moderada** | | **−0,37%** |
| **Arrojada** | | **−0,48%** |

Os parâmetros ficam em [`lib/engine/config.ts`](lib/engine/config.ts). Os coeficientes são ilustrativos, não estimados com dados.

## Carteiras

| | Pós | Pré | IPCA+ | Ações | Exterior | Patrimônio |
|---|---|---|---|---|---|---|
| Conservadora | 50% | 20% | 20% | 10% | | R$ 500 mil |
| Moderada | 30% | 15% | 20% | 25% | 10% | R$ 1 mi |
| Arrojada | 10% | 10% | 15% | 45% | 20% | R$ 2 mi |

## Como rodar

```bash
npm install
npm run dev     # http://localhost:3000
npm test
npm run build   # site estático em out/
```

A simulação é determinística: a mesma seed na URL (`?seed=4281`) repete a mesma sequência de eventos. O intervalo entre eventos e o que aparece na tela ficam em [`config/app.ts`](config/app.ts).

## Testes

132 testes em Vitest. Cobrem as regras (prefixado sobe quando a taxa cai, pós não é remarcado, mais duration perde mais) e uma auditoria que roda ~2.500 eventos conferindo a direção de cada classe e carteira.

## Limitações

- Só duration, sem convexidade.
- Duration constante e um único vértice por curva.
- Coeficientes ilustrativos.
- Ações e exterior não rendem entre eventos.
- Sem impostos, custos ou rebalanceamento.
- Eventos independentes e mais frequentes que na vida real.

## Stack

Next.js, React, TypeScript e Vitest. Gráficos em SVG, sem biblioteca.
