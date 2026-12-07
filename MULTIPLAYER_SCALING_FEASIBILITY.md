# MULTIPLAYER SCALING FEASIBILITY (§20)

## 1. Análise Combinatória do Catálogo para 2 a 6 Jogadores
O catálogo oficial conta com **30 famílias evolutivas de Estágio 1** distribuídas uniformemente em **5 elementos** (6 famílias por elemento) e **30 formas evoluídas de Estágio 2** (60 formas no total).

A função `validateMultiplayerConfigFeasibility(playerCount, partialRules)` valida matematicamente a viabilidade de cada configuração antes do início da partida:

| Nº de Jogadores | Total de Monstros em Campo (`2 × N`) | Exclusividade Global de Espécies (`30 >= 2N`) | Exclusividade de Elementos na Própria Dupla (`5 >= 2`) | Exclusividade Global de Elementos (`5 >= 2N`) | Regra Aplicada pelo Motor |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **2 Jogadores (Clássico)** | 4 | **VIÁVEL** (4 de 30 espécies) | **VIÁVEL** (2 de 5 elementos/dupla) | **VIÁVEL** (4 de 5 elementos no `classic_draft`) | Suporta `all_pick` e `classic_draft` (4 elementos distintos) |
| **3 Jogadores (FFA)** | 6 | **VIÁVEL** (6 de 30 espécies) | **VIÁVEL** (2 de 5 elementos/dupla) | **INVIÁVEL** (exigiria 6 elementos; existem 5) | Exclusividade global de espécie + 2 elementos distintos por dupla |
| **4 Jogadores (FFA / 2v2)** | 8 | **VIÁVEL** (8 de 30 espécies) | **VIÁVEL** (2 de 5 elementos/dupla) | **INVIÁVEL** (exigiria 8 elementos; existem 5) | Exclusividade global/aliança de espécie + 2 elementos distintos por dupla |
| **5 Jogadores (FFA)** | 10 | **VIÁVEL** (10 de 30 espécies) | **VIÁVEL** (2 de 5 elementos/dupla) | **INVIÁVEL** (exigiria 10 elementos; existem 5) | Exclusividade global de espécie + 2 elementos distintos por dupla |
| **6 Jogadores (FFA / 3v3 / 2v2v2)** | 12 | **VIÁVEL** (12 de 30 espécies) | **VIÁVEL** (2 de 5 elementos/dupla) | **INVIÁVEL** (exigiria 12 elementos; existem 5) | Exclusividade global/aliança de espécie + 2 elementos distintos por dupla |

## 2. Conclusão de Escalabilidade
- Com **30 espécies iniciais**, até **6 jogadores simultâneos** (12 monstros em campo) podem jogar com **100% de exclusividade global de espécie** (sem nenhum monstro repetido na arena) e ainda restam 18 espécies disponíveis para banimentos ou variedade estratégica.
- A regra de **exclusividade global de elementos** (`classicDraftElementExclusivity`) é automaticamente restrita a duelos de 2 jogadores (4 escolhas <= 5 elementos) e sinalizada por `validateMultiplayerConfigFeasibility` caso tentada para 3+ jogadores.
