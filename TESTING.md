# Guia de Testes Automatizados (`TESTING.md`)

## 1. Suíte de Testes Unitários e de Propriedade (`node:test`)

O arquivo `src/tests/engine.test.ts` valida deterministicamente:

1. Catálogo completo de 30 espécies base e 30 evoluções (60 formas jogáveis).
2. Geração de tabuleiros iniciais 8×8 em 25 sementes distintas (zero matches iniciais e pelo menos 1 movimento válido garantido).
3. Detecção de combinações horizontais, verticais e sobrepostas (T, L, Cruz) sem contabilizar a mesma peça duas vezes.
4. Rejeição de trocas inválidas sem perda de jogada e consumo correto em trocas válidas.
5. Gravidade, preenchimento pelo topo e embaralhamento automático quando não há movimentos.
6. Concessão de jogada extra em combinações de 4+ peças.
7. Carregamento de mana e disparo automático de habilidades com dano e aplicação de status.
8. Evolução e Boost consumindo 4 bagas e 1 jogada, preservando mana e disparando habilidade se o boost completar a mana.
9. Prevenção de ações duplicadas (`actionId`), bloqueio de jogadas fora do turno, timeout e desistência.
10. Partidas com 3, 4, 5 e 6 jogadores, proteção anti-foco e modo Cooperativo contra Chefe.
11. Determinismo exato de simulações/replays sob a mesma semente PRNG e importação dinâmica de novos monstros sem regressões.

## 2. Como Executar

```bash
npx --yes tsx --test src/tests/engine.test.ts
```
