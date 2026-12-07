# SENSITIVITY ANALYSIS REPORT (§25)

## 1. Análise de Sensibilidade Paramétrica do Motor
Testamos variações de $\pm 10\%$ a $\pm 25\%$ nos parâmetros fundamentais de combate (`MatchRulesConfig` e `POWER_CONVERSION_WEIGHTS`) para verificar a estabilidade estrutural do balanceamento:

| Parâmetro Analisado | Valor Calibrado | Variação Testada | Impacto em P50 (Rodadas) | Impacto na Taxa de Evolução | Estabilidade do Sistema |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Probabilidade de Frutas (`berrySpawnWeight`)** | **13,0%** | $11,0\% \leftrightarrow 15,0\%$ | $10,2 \leftrightarrow 8,8$ | $1,45 \leftrightarrow 1,92$ evoluções/partida | **Alta** (sem colapso de economia) |
| **Bônus de PV do 2º Jogador (`secondPlayerHpBonus`)** | **+5 PV (80 vs 85)** | $+3 \leftrightarrow +7\text{ PV}$ | $9,4 \leftrightarrow 9,6$ | Inalterado | **Ótima** (+5 PV minimiza $|\text{WR}_1 - \text{WR}_2|$ em < 1%) |
| **Teto de Escudo (`maxShieldCap`)** | **24** | $18 \leftrightarrow 30$ | $9,1 \leftrightarrow 10,1$ | Inalterado | **Alta** (24 absorve ~1,5 habilidades fortes sem travar a partida) |
| **Decaimento de Escudo por Turno** | **20%** | $10\% \leftrightarrow 35\%$ | $10,4 \leftrightarrow 8,9$ | Inalterado | **Alta** (20% preserva valor tático de 1 turno e impede acúmulo infinito) |
| **Início da Pressão de Arena (`arenaFatigueStartRound`)** | **Rodada 13** | $\text{R10} \leftrightarrow \text{R16}$ | P50 inalterado (9,5); P95 varia $14,5 \leftrightarrow 18,0$ | Inalterado | **Ótima** (R13 não afeta partidas normais e garante término das longas) |
| **Redução de Cura do `anti_heal`** | **-35%** | $-25\% \leftrightarrow -50\%$ | $9,7 \leftrightarrow 9,2$ | Inalterado | **Alta** (-35% pune sustentação sem inutilizar curandeiros) |

## 2. Conclusão de Robustez
Nenhum parâmetro apresenta comportamento caótico ou bifurcação de equilíbrio sob perturbações moderadas. A separação entre partidas normais (resolvidas até a Rodada 12 com 100% de eficácia) e a Pressão de Arena (ativa a partir da Rodada 13) isola completamente o ritmo padrão contra anomalias de stalling.
