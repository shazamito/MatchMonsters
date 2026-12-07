# Diretrizes e Simulador de Balanceamento (`BALANCING.md`)

## 1. Parâmetros Base do Modo Clássico

- **Vida Inicial**: 80 PV (1º jogador) / 85 PV (2º jogador, +5 PV de compensação pela desvantagem do primeiro turno).
- **Jogadas por Turno**: 2 jogadas base.
- **Custo de Evolução**: 4 Bagas + 1 Jogada.
- **Custo de Boost**: 4 Bagas + 1 Jogada (+4 Mana para monstro evoluído).
- **Custo de Mana das Habilidades**: Entre 5 e 7 unidades de mana conforme o impacto tático.

## 2. Balanceamento para 3 a 6 Jogadores

- **Multiplicador de Área (`aoeDamageMultiplier`)**: 0.75× em partidas com mais de 2 jogadores para evitar dominância de dano em área.
- **Proteção Anti-Foco Consecutivo (`antiFocusProtectionEnabled`)**: Quando múltiplos adversários diferentes atacam repetidamente o mesmo jogador em sequência, o alvo recebe redução moderada de 20% a 40% no dano consecutivo. Nunca altera o duelo 1v1 clássico.

## 3. Uso do Simulador Headless

Acesse **Simulador & Editor** no menu principal para rodar entre 4 e 100 partidas automatizadas entre bots e inspecionar taxa de vitória, dano médio, cura média, frequência de habilidades e alertas de criaturas fora da curva (`overpowered` >= 64% ou `underpowered` <= 36%).
