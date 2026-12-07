# Match Monsters — Arquitetura Técnica & Temporizador (`ARCHITECTURE.md` & `TIMER_SYSTEM.md`)

## 1. Arquitetura Determinística (`/src/core/`)
- **`/src/core/random/prng.ts`**: Gerador pseudoaleatório determinístico Mulberry32 (`SeededRNG`) serializado em `BattleState.rngState`.
- **`/src/core/board/boardEngine.ts`**: Detecção unificada de combinações horizontais, verticais e sobrepostas (`L`, `T`, `cross`) via busca em largura (BFS) sobre segmentos ortogonais, sem duplicar peças de interseção.
- **`/src/core/combat/battleEngine.ts`**: Máquina de estados pura (`applyBattleAction(state, action, nowMs?)`) sem efeitos colaterais de UI, compartilhada entre cliente, servidor Express (`/server.ts`), simulador headless (`/src/ai/balanceSimulator.ts`) e suíte de testes (`/src/tests/engine.test.ts`).
- **`computeMonsterCalculations(def, currentCharges, currentCombos)`**: Fonte única de verdade para o Nível 3 da Ficha de Inspeção de Monstros, derivando `immediateDamage`, `periodicTotalDamage`, `maxPotentialDamage`, `damagePerMana`, `healPerMana` e `effectiveManaValue` diretamente de `def.ability.effects`.

## 2. Máquina de Estados do Temporizador de 25 Segundos por Ação (`ActionWindow`)
Cada janela de decisão individual possui 25.000 ms (`durationMs: 25000`):
```ts
export interface ActionWindow {
  matchId: string;
  playerId: string;
  turnNumber: number;
  actionWindowId: string;
  stateVersion: number;
  durationMs: number;
  openedAt: number;
  deadlineAt: number;
  phase: 'awaiting_Input' | 'resolving' | 'turn_transition' | 'match_ended';
}
```
### Regras de Transição
1. **Início do Turno**: Abre `ActionWindow` com `durationMs = 25000` e `deadlineAt = nowMs + 25000`.
2. **Ação Válida com Jogadas Restantes (`movesRemaining > 0`)**: Incrementa `actionWindowCounter` e abre uma nova `ActionWindow` com `25000ms` completos para a próxima jogada.
3. **Ação Inválida / Fora do Turno / `SELECT_TARGET`**: Mantém `actionWindowId` e `deadlineAt` inalterados.
4. **Expiração (`END_TURN_TIMEOUT`)**:
   - Se `movesRemaining > 1`: Consome 1 jogada (`movesRemaining -= 1`) e abre nova `ActionWindow` de 25s para a jogada restante do mesmo jogador.
   - Se `movesRemaining === 1`: Consome a última jogada (`1 → 0`), encerra o turno e abre `ActionWindow` de 25s para o próximo jogador vivo.
