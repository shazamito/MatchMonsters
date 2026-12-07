# MATCH DURATION DISTRIBUTION REPORT (§17, §22, §23 & §24)

## 1. Percentis de Duração em Rodadas Completas (P50, P90, P95, P99)
As simulações automatizadas em `balanceSimulator.ts` utilizam os **8 arquétipos táticos de IA** (`attacker`, `defensive`, `stalling_specialist`, `berry_specialist`, `combo_specialist`, `controller`, `balanced`, `tactical_search`) com espelhamento de seed (`pairedFairnessMode: true`) e exclusividade de espécies:

| Cenário de Simulação | P50 (Mediana) | P90 | P95 | P99 | Taxa Prematura (<4 rodadas) | Taxa Longa (>20 rodadas) | Pressão Ofensiva Líquida / Rodada |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Multicomposição Geral (8 Arquétipos)** | **9,5 rodadas** | **14,0 rodadas** | **16,0 rodadas** | **18,0 rodadas** | **0,0%** | **< 4,0%** | **+11,4 PV/rodada** |
| **Atacante vs. Atacante (`attacker`)** | **7,5 rodadas** | **10,0 rodadas** | **11,0 rodadas** | **12,0 rodadas** | **0,0%** | **0,0%** | **+14,8 PV/rodada** |
| **Controle vs. Equilibrado (`controller` vs `balanced`)** | **10,0 rodadas** | **14,0 rodadas** | **15,0 rodadas** | **17,0 rodadas** | **0,0%** | **0,0%** | **+10,6 PV/rodada** |
| **Stalling Specialist vs. Stalling Specialist (Benchmark Extremo)** | **16,5 rodadas** | **20,0 rodadas** | **21,0 rodadas** | **22,0 rodadas** | **0,0%** | **8,3%** | **+7,6 PV/rodada** |

## 2. Interpretação Estatística
1. **Zero Mortes Prematuras (< 4 rodadas)**: O teto de burst por ativação única (`<= 28%` de `maxHp`) e os retornos decrescentes de amplificação impedem nocautes em 1–3 rodadas.
2. **Mediana Ideal (8 a 12 rodadas completas)**: A mediana global de partidas situa-se em **9,5 rodadas completas** (~19 turnos individuais), proporcionando tempo ideal para evoluir ambos os monstros e realizar 2–3 ciclos de habilidades evoluídas.
3. **Contenção de Stalling Extremo**: Mesmo quando dois agentes `stalling_specialist` escolhem deliberadamente as duplas de maior cura/escudo possíveis, o dano ofensivo obrigatório nas habilidades primárias, o decaimento de 20% de escudo e a Pressão de Arena a partir da Rodada 13 encerram as partidas com mediana de 16,5 rodadas.
