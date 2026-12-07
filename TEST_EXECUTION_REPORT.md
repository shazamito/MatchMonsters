# TEST EXECUTION REPORT (§27)

## Execução da Suíte Automatizada (`npx tsx --test src/tests/engine.test.ts`)
- **Total de Testes Executados**: `27` suítes de teste determinísticas (`node:test` + `node:assert/strict`)
- **Resultado**: **27 APROVADOS (`pass: 27`), 0 FALHAS (`fail: 0`)**

### Resumo das 27 Suítes Verificadas
1. **Teste 1**: Catálogo completo com 30 espécies iniciais (Estágio 1) e 30 evoluções (Estágio 2) = 60 formas jogáveis.
2. **Teste 2**: Geração determinística de tabuleiro 8×8 válido (sem matches iniciais e com pelo menos 1 troca válida).
3. **Teste 3**: Detecção exata de combinações horizontais, verticais e sobrepostas (T, L, Cruz) sem duplicar coordenadas.
4. **Teste 4**: Rejeição de trocas inválidas sem gasto de jogada e consumo de 1 jogada em troca válida.
5. **Teste 5**: Gravidade, cascatas e reembaralhamento automático sem buracos.
6. **Teste 6**: Jogada extra por combinação de 4+ peças no tabuleiro.
7. **Teste 7**: Carregamento automático de mana e disparo imediato de habilidade primária.
8. **Teste 8**: Evolução e Boost (`4 Frutas + 1 Jogada`), preservação de mana e aplicação de `anti_heal` por `Infernox`.
9. **Teste 9**: Prevenção de ações duplicadas (idempotência), jogadas fora de turno, timeout e desistência.
10. **Teste 10**: Escalabilidade para 3, 4, 5 e 6 jogadores, proteção anti-foco, equipes 2v2/3v3 e Boss Cooperativo.
11. **Teste 11**: Replays 100% determinísticos e importação de monstros customizados sem regressão.
12. **Teste 12**: Acionamento funcional independente de Habilidade Primária, Efeito Secundário e Passiva nas 60 formas.
13. **Teste 13**: Regras oficiais de Match Bonus (5 peças = +5 PV; 6+ peças = +5 PV e 5 de dano).
14. **Teste 14 [Grupo A]**: Isolamento estrito de mana por dono do turno (combinações nunca dão mana ao oponente).
15. **Teste 15 [Grupo B]**: Distinção entre `skill_destroy` e `skill_collect`.
16. **Teste 16 [Grupo C]**: Modo Normal (`comboBonusEnabled: false`) vs. Modo Match Bonus (`comboBonusEnabled: true`).
17. **Teste 17 [Grupos D & E]**: `sleep`/`stun` bloqueando slot de ação (mínimo 1 jogada garantida) e `mana_block`.
18. **Teste 18 [Grupos F & G]**: Status `valid_moves` e precisão de `computeMonsterCalculations`.
19. **Teste 19 [Grupo H]**: IA justa nos níveis Difícil e Especialista (independente do `rngState` oculto de quedas futuras).
20. **Teste 20 [Grupo I]**: Temporizador autoritativo de 25s por ação (`ActionWindow`), renovação por jogada extra e rejeição pós-deadline.
21. **Teste 21 [Grupo J]**: Escala Universal de Poder (UP), Curva Custo-Benefício ($\pm 18\%$), Índice Evolutivo $\text{IE} \in [1,18; 1,48]$, Teto de Burst ($\le 28\%$ PV) e Frequência de Frutas ($13\%$).
22. **Teste 22**: Garantia antistalling de componente ofensivo em 100% das 60 habilidades primárias e alternância de postura (`stance_toggle`) em `Bubblin`/`Aquarion`.
23. **Teste 23**: Teto de Escudo (`maxShieldCap = 24`), decaimento de 20% por turno, `shatter_shield`, `anti_heal` (-35%) e separação entre `shieldDamageDealt`, `effectiveHpDamageDealt`, `effectiveHealingDone` e `overhealDone`.
24. **Teste 24**: Coleta regional `2×2` (`Droplet`), passiva de outra cor (`non_self_element` em `Orbiton`) e contramedida de desarme de marcador inimigo (`+2 Escudo`).
25. **Teste 25**: Curva de Pressão Antistalling da Arena (Rodadas 1..24) e desempate simétrico por proporção `hp / maxHp` com declaração de Empate Técnico (`isDraw = true`).
26. **Teste 26**: Regras de Seleção Clássica (Estágio 1, 2 elementos distintos na dupla, exclusividade de espécie entre jogadores, 4 elementos distintos no `classic_draft`, resolução de colisão simultânea e viabilidade para 2–6 jogadores).
27. **Teste 27**: Benchmark **Stalling Specialist vs. Stalling Specialist** e distribuição de duração P50/P90/P95/P99 com Pressão Ofensiva Líquida positiva.
