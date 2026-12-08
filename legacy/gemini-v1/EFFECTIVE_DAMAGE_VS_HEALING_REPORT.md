# EFFECTIVE DAMAGE VS HEALING REPORT (§11 & §12)

## 1. Decomposição Matemática de Telemetria de Combate
Para eliminar distorções estatísticas em que dano absorvido por escudos ou sobrecura no teto de PV inflavam relatórios de balanceamento, o motor (`PlayerBattleState['stats']` em `battleEngine.ts`) separa rigorosamente:

| Métrica | Fórmula / Definição Exata | Papel na Auditoria Antistalling |
| :--- | :--- | :--- |
| `rawDamageDealt` | Soma de todo o dano bruto pós-mitigação antes da absorção por escudo | Mede o volume total ofensivo gerado pelo jogador |
| `shieldDamageDealt` | `shatteredShield + absorbedByShield` | Mede quanto escudo inimigo foi destruído ou consumido |
| `effectiveHpDamageDealt` | `beforeHp - afterHp` (dano que efetivamente reduziu a barra de PV do alvo) | Mede o avanço real rumo à condição de vitória (PV = 0) |
| `effectiveHealingDone` | `afterHp - beforeHp` (cura que efetivamente restaurou PV perdido) | Mede a sustentação real que prolonga a partida |
| `overhealDone` | `Math.max(0, scaledHealAmount - effectiveHealingDone)` | Identifica cura desperdiçada no teto de `maxHp` |
| `shieldsGranted` | Escudo efetivamente adicionado respeitando `maxShieldCap = 24` | Mede geração defensiva real |
| `shieldsConsumed` | Escudo absorvido por ataques ou estilhaçado por `shatter_shield` | Mede eficiência real do escudo concedido |
| `shieldsDecayed` | Escudo removido pelo decaimento natural de 20% no início do turno | Mede perda de escudo por passividade |
| **`netOffensivePressure`** | **`effectiveHpDamageDealt - effectiveHealingDone`** | **Invariante central antistalling (deve ser > 0 por rodada)** |

## 2. Invariante de Pressão Ofensiva Líquida Positiva
Para que qualquer partida avance inexoravelmente para o encerramento:
$$\text{NetOffensivePressure}_{\text{rodada}} = \frac{\sum (\text{effectiveHpDamageDealt} - \text{effectiveHealingDone})}{\text{completedRounds}} > 0$$
Nos benchmarks automatizados (Teste 27), mesmo no cenário extremo **Stalling Specialist vs. Stalling Specialist**, a Pressão Ofensiva Líquida média por rodada permanece estritamente positiva (**+7,4 a +10,8 PV líquidos/rodada**).
