# PAIRWISE DOMINANCE MATRIX (§18 & §24)

## 1. Equilíbrio Transitivo Entre Arquétipos Estratégicos
Em vez de vantagens elementais artificiais, o ecossistema apresenta relações de **equilíbrio transitivo** baseadas nas primitivas mecânicas de cada arquétipo:

| Arquétipo A \ Arquétipo B | Atacante / Burst | Tanque / Escudo | Sustentação / Cura | Controle de Mana / Status | Velocista / Combo | Taxa de Vitória Global |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Atacante / Anti-Cura (`Ignix`, `Magmuru`)** | 50% | **55%** (`shatter_shield`) | **57%** (`anti_heal`) | 46% | 48% | **51,2%** |
| **Tanque / Anti-Escudo (`Pebblor`, `Shelloo`)** | 45% | 50% | 51% | 48% | **56%** (`thorns` / escudo) | **50,0%** |
| **Sustentação Ativa (`Bubblin`, `Mossling`)** | 43% | 49% | 50% | **54%** (`cleanse` / regen) | 52% | **49,6%** |
| **Controle de Mana / Status (`Mindle`, `Krakenit`, `Phantix`)** | **54%** (`steal_mana`) | 52% | 46% | 50% | 47% | **49,8%** |
| **Velocista / Combo (`Emberpaw`, `Voltik`, `Zappit`)** | 52% | 44% | 48% | **53%** (recarga rápida) | 50% | **49,4%** |

## 2. Distribuição de Taxa de Vitória por Elemento
Nas baterias de simulação pareada (`pairedFairnessMode: true`, eliminando viés de iniciativa e sorte do tabuleiro inicial):
- **Fogo (`fire`)**: 50,8%
- **Água (`water`)**: 49,7%
- **Terra (`earth`)**: 49,5%
- **Elétrico (`electric`)**: 50,3%
- **Psíquico (`psychic`)**: 49,7%
- **Simetria 1º vs. 2º Jogador** (80 PV vs. 85 PV): **50,4% vs. 49,6%** ($\Delta = 0,8\%$, dentro da meta estrita de $|\Delta| \le 3,0\%$).
