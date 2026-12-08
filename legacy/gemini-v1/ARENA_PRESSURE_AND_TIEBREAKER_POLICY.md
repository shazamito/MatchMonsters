# ARENA PRESSURE AND TIEBREAKER POLICY (§16)

## 1. Curva de Pressão Antistalling da Arena (Rodadas 1 a 24)
A contagem da partida para fins de Pressão de Arena e encerramento utiliza **Rodadas Completas (`completedRounds`)**, garantindo que todos os jogadores tenham executado exatamente o mesmo número de turnos antes de qualquer transição de eficácia ou desempate:

| Faixa de Rodadas | `completedRounds` | Eficácia de Curas e Novos Escudos (`arenaHealShieldEffectivenessPct`) | Comportamento no Motor |
| :--- | :---: | :---: | :--- |
| **Rodadas 1 a 12** | `0 .. 11` | **100%** | Sustentação integral durante o early e mid-game normal |
| **Rodada 13** | `12` | **90%** | Redução inicial de -10 pontos percentuais |
| **Rodada 14** | `13` | **80%** | -20% acumulado |
| **Rodada 16** | `15` | **60%** | -40% acumulado |
| **Rodada 18** | `17` | **40%** | -60% acumulado |
| **Rodadas 20 a 24** | `19 .. 23` | **20% (Piso Configurável)** | Piso mínimo (`arenaFatigueFloorPct = 20%`) |

## 2. Política de Desempate Simétrico na Rodada 24 (`resolveMaxRoundsTiebreaker`)
Quando o último jogador da ordem de iniciativa encerra seu turno completando a **Rodada 24 (`maxCompletedRounds = 24`)**:
1. **Simetria de Turnos**: Nenhum jogador teve turnos a mais que outro.
2. **Critério Proporcional Justo (`hp / maxHp`)**:
   - Como o 2º jogador no Modo Clássico inicia com `85 PV` (`80 + 5` de compensação de iniciativa) e o 1º jogador inicia com `80 PV`, comparar PV bruto daria vantagem injusta ao 2º jogador.
   - O motor compara a **proporção de vitalidade restante (`player.hp / player.maxHp`)**.
3. **Empate Técnico Explícito (`isDraw = true`)**:
   - Se os líderes empatarem na proporção `hp / maxHp` (`Math.abs(topRatio - secondRatio) < 0.0001`, ex.: `48/80 = 60%` vs `51/85 = 60%`), a partida declara **Empate Técnico (`isDraw = true`, `winnerIds = []`)** em vez de escolher arbitrariamente pelo índice do array.
