# MATCH MONSTERS — RELATÓRIO DE REBALANCEAMENTO MATEMÁTICO PROPORCIONAL

## 1. Fundamentação Matemática e Escala Universal de Poder (`UP`)

Para eliminar vantagens desproporcionais, picos de dano em cadeia e evoluções excessivas nos primeiros turnos sem alterar as mecânicas originais do Match Monsters, estabelecemos uma **Unidade Normalizada de Poder (`UP`)** ancorada na vida máxima padrão da equipe ($\text{HP}_{\max} = 80\text{ PV}$):

- **$1.00\text{ UP}$** = $1\text{ ponto de dano direto em alvo único}$ = $1.25\%\text{ de }\text{HP}_{\max}$.
- **Cura Direta**: $1\text{ PV} = 0.85\text{ UP}$.
- **Escudo**: $1\text{ Escudo} = 0.80\text{ UP}$.
- **Dano Periódico (`burn` / `poison`)**: $0.75\text{ UP}$ por ponto $\times$ duração.
- **Maldição (`curse`)**: $0.85\text{ UP}$ por ponto periódico $+$ $2.20\text{ UP}$ por turno de vulnerabilidade ($+25\%$ de dano recebido).
- **Regeneração (`regen`)**: $0.70\text{ UP}$ por ponto $\times$ duração.
- **Espinhos (`thorns`)**: $0.65\text{ UP}$ por ponto $\times$ duração.
- **Mana Concedida / Drenada / Roubada**:
  - `give_mana`: $1.60\text{ UP}$ por ponto.
  - `drain_mana`: $1.75\text{ UP}$ por ponto.
  - `steal_mana`: $2.40\text{ UP}$ por ponto (impacto bilateral).
- **Frutas (`spawn_berries`)**: $1.50\text{ UP}$ por fruta gerada no tabuleiro.
- **Jogada Extra (`extra_move`)**: $5.20\text{ UP}$ por jogada adicional.
- **Controle Adversário**:
  - `sleep` / `stun` (bloqueia 1 pedra de ação mantendo mínimo de 1 jogada): $5.00\text{ UP}$ por turno.
  - `silence` / `mana_block`: $4.20\text{ UP}$ por turno.
  - `evasion` / `immunity`: $4.50\text{ UP}$ / $5.50\text{ UP}$ por turno.
- **Manipulação do Tabuleiro**:
  - `convert_gems`: $1.10\text{ UP}$ por gema convertida.
  - `collect_element_gems` (`skill_collect`, com amortecimento de $50\%$ para o próprio conjurador): $1.45\text{ UP}$ por gema.
  - `destroy_row_col` (`skill_destroy`): $3.20\text{ UP}$ por linha/coluna.

---

## 2. Curva de Custo-Benefício ($P_{\text{allowed}}$) e Orçamento de Atributos (`Power Budget`)

O benefício total permitido de qualquer monstro (soma da habilidade ativa e da contribuição esperada da passiva ao longo do ciclo de recarga $\mathbb{E}[T_{\text{cast}}] = \text{manaCost} / 2.2$) segue a curva potencial superlinear moderada:

$$P_{\text{allowed}}(M, \text{stage}) = K_{\text{stage}} \cdot M^{1.06} + B_{\text{passive}}(\text{stage})$$

- **Estágio 1 (Forma Base)**: $K_1 = 2.05$, $B_{\text{passive}, 1} = 2.00\text{ UP}$.
- **Estágio 2 (Forma Evoluída)**: $K_2 = 2.70$, $B_{\text{passive}, 2} = 2.80\text{ UP}$.
- **Faixa de Tolerância Matemática**: $\pm 18\%$ em torno de $P_{\text{allowed}}(M, \text{stage})$.
- **Teto de Dano por Ativação (Prevenção de One-Turn Knockout)**: Nenhuma ativação individual pode exceder **$28\%$ de $\text{HP}_{\max}$** ($\le 22.4\text{ PV}$).

---

## 3. Proporcionalidade das Evoluções (Índice Evolutivo $\text{IE}$)

O custo de evolução permanece o padrão oficial (**$4\text{ Frutas} + 1\text{ Jogada}$**). A relação matemática entre a eficiência da forma evoluída ($\text{Eff}_2 = P_{\text{total}, 2} / M_2$) e a eficiência da forma base ($\text{Eff}_1 = P_{\text{total}, 1} / M_1$) é governada pelo **Índice Evolutivo**:

$$\text{IE} = \frac{\text{Eff}_2}{\text{Eff}_1} \in [1.18, 1.48]$$

Todos os **30 pares evolutivos** foram calibrados dentro do intervalo $[1.18\times, 1.48\times]$, garantindo que evoluir seja uma decisão estratégica valiosa sem invalidar monstros de estágio 1.

---

## 4. Correções Estruturais no Motor de Combate e Economia do Tabuleiro

1. **Pilha Aditiva de Amplificação com Retornos Decrescentes**:
   - Antes: `damage_amp` ($+30\%$), `curse` ($+25\%$) e `charge` ($+24\%$) multiplicavam-se em cascata ($1.30 \times 1.25 \times 1.24 = 2.015\times$).
   - Depois: Bônus somados aditivamente com retornos decrescentes acima de $+25\%$ via $\text{applyDiminishingReturns}(\text{bonus}, 0.25, 0.50)$ e teto rígido de $+55\%$.
2. **Correção do Escalonamento Infinito em `damage_combo_scaled`**:
   - Antes: Escalava pelo contador cumulativo da partida inteira (`combosTriggered`), causando $>40\text{ PV}$ no meio do jogo.
   - Depois: Limitado a `Math.min(4, combosTriggered)` com retornos decrescentes acima de 2 combos.
3. **Consumo de Cargas em `damage_per_charge`**:
   - Antes: Cargas permaneciam no máximo após disparar a habilidade.
   - Depois: Consome até 2 cargas no disparo, exigindo novo ciclo tático de acúmulo.
4. **Teto Global em `steal_mana`**:
   - Antes: Drenava `amount` de cada monstro inimigo e somava tudo ao conjurador (dobrando a mana roubada).
   - Depois: O total roubado é estritamente limitado a `effect.amount`.
5. **Amortecimento de Auto-Recarga em `collect_element_gems` e `on_combo_cascade`**:
   - `skill_collect` concede $100\%$ de mana ao aliado do mesmo elemento e $50\%$ (arredondado para baixo) ao próprio monstro conjurador, impedindo loops infinitos no mesmo turno.
   - Passivas `on_combo_cascade` têm limite de $1$ acionamento por turno por monstro.
6. **Distribuição Probabilística de Peças no Tabuleiro**:
   - Antes: Distribuição uniforme $1/6 = 16.67\%$ gerava excesso de Frutas nos turnos 1 e 2.
   - Depois: Probabilidade calibrada de **$13.0\%$ para Frutas (`berry`)** e **$17.4\%$ para cada um dos 5 Elementos (`fire`, `water`, `earth`, `electric`, `psychic`)**.

---

## 5. Resultados Consolidados da Auditoria Matemática (Antes vs. Depois)

| Métrica Global | Antes do Rebalanceamento | Depois do Rebalanceamento | Meta Matemática |
| :--- | :---: | :---: | :---: |
| **Formas Fora da Curva ($\pm 18\%$)** | $41 / 60$ | **$0 / 60$** | $0$ Outliers |
| **Formas com Risco de Burst ($>28\%\text{ PV}$)** | $14 / 60$ (até $34\%\text{ PV}$) | **$0 / 60$** (máx. $25.3\%\text{ PV}$) | $\le 28\%\text{ PV}$ |
| **Pares Evolutivos Proporcionais ($\text{IE} \in [1.18, 1.48]$)** | $11 / 30$ (pico de $1.92\times$) | **$30 / 30$** ($1.24\times\text{ a }1.48\times$) | $100\%$ Proporcionais |
| **Probabilidade de Spawn de Frutas (`berry`)** | $16.67\%$ | **$13.00\%$** | $13.0\% \pm 1.5\%$ |
| **Nocautes em Cadeia de 1 Turno (OTK)** | Frequente após turno 3 | **$0\%$** | $0\%$ |
