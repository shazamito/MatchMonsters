# DIFFERENT COLOR REACTIONS REPORT (§9)

## 1. Filosofia de Reações Entre Cores Diferentes
Em **Match Monsters**, combinar gemas de uma cor diferente do próprio elemento do monstro não deve ser uma jogada "morta". Implementamos três condições dinâmicas de gatilho passivo (`PassiveConditionElement`) e uma primitiva ativa de conversão cruzada (`convert_to_ally_element`):

### 1.1. Gatilho `ally_element` (Combinação da Cor do Aliado)
- **Representantes**: `Emberpaw` (Estágio 1, Fogo) e `Pyroclaw` (Estágio 2, Fogo).
- **Funcionamento**: Sempre que o jogador combina gemas da cor do **outro monstro da sua dupla** (que obrigatoriamente possui um elemento diferente no Modo Clássico), `Emberpaw` recebe `+1 de Mana` (e `Pyroclaw` recebe `+1 de Mana` e `+1 Carga`).
- **Impacto Tático**: Coletar mana para o parceiro carrega simultaneamente o velocista de Fogo.

### 1.2. Gatilho `enemy_element` (Combinação de Cor Inimiga / Negação de Tabuleiro)
- **Representantes**: `Krakenit` (Estágio 1, Água) e `Abysskraken` (Estágio 2, Água).
- **Funcionamento**: Sempre que o jogador realiza *hate-drafting* no tabuleiro — combinando gemas de um elemento pertencente a qualquer monstro vivo do adversário — `Krakenit` recebe `+1 de Mana` (e `Abysskraken` recebe `+1 de Mana` e `+1 de Escudo`).
- **Impacto Tático**: Recompensa diretamente a negação de recursos do tabuleiro contra o oponente.

### 1.3. Gatilho `non_self_element` (Combinação de Qualquer Outra Cor)
- **Representantes**: `Orbiton` (Estágio 1, Psíquico) e `Cosmoracle` (Estágio 2, Psíquico).
- **Funcionamento**: Sempre que o jogador combina gemas de qualquer um dos outros 4 elementos diferentes de Psíquico, `Orbiton` gera `+1 Fruta` (e `Cosmoracle` gera `+1 Fruta` e `+1 de Mana`).
- **Impacto Tático**: Garante economia contínua de evolução/boost mesmo em tabuleiros com escassez de gemas Psíquicas.

### 1.4. Conversão Ativa para o Elemento do Aliado (`convert_to_ally_element`)
- **Representantes**: `Bubblin` e `Aquarion` (em Postura Ofensiva).
- **Funcionamento**: Ao conjurar na Postura Ofensiva, converte 3 gemas do tabuleiro diretamente para o elemento do monstro parceiro, alimentando cascatas da segunda cor da equipe.
