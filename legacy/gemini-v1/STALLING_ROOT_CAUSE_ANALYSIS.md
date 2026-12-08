# STALLING ROOT CAUSE ANALYSIS (§3, §4, §11)

## 1. Diagnóstico das Causas Raiz do Stalling em Partidas Anteriores
A auditoria matemática e comportamental identificou 5 causas estruturais que permitiam partidas excessivamente longas quando equipes defensivas se enfrentavam:

1. **Habilidades Primárias com 0 de Dano Ofensivo**:
   - Na versão anterior, `Bubblin`/`Aquarion`, `Mistfin`/`Oceanveil` e `Mossling`/`Elderroot` podiam ativar habilidades que apenas curavam ou concediam escudo sem causar qualquer dano ao oponente (`damage = 0`).
2. **Acúmulo Infinito de Escudo sem Teto nem Decaimento**:
   - Escudos acumulavam indefinidamente entre turnos sem limite superior (`maxShieldCap`) e sem decaimento natural, permitindo que composições `Tanque + Suporte` criassem barreiras superiores a 35+ pontos.
3. **Ausência de Contramedidas Anti-Escudo e Anti-Cura**:
   - Não existiam primitivas dedicadas para quebrar escudos (`shatter_shield`, `bonus_damage_if_shielded`) nem para reduzir cura recebida (`anti_heal`).
4. **Métricas Enganosas de Dano Bruto vs. Dano Efetivo em PV**:
   - O atributo `damageDealt` somava dano absorvido por escudos junto com dano em PV, mascarando situações em que a **Pressão Ofensiva Líquida** (`effectiveHpDamageDealt - effectiveHealingDone`) era nula ou negativa.
5. **Ausência de Pressão Progressiva de Arena (Fadiga de Sustentação)**:
   - Curas e escudos mantinham 100% de eficácia mesmo após 15+ rodadas completas.

## 2. Soluções Estruturais Implementadas
- **Regra Universal de Pressão Ofensiva (§4)**: 100% das 60 formas causam dano direto ou periódico em sua habilidade primária (`mana_full`), incluindo a mecânica de **Alternância de Postura** (`stance_toggle`) em `Bubblin`/`Aquarion`.
- **Teto de Escudo (`maxShieldCap = 24`) e Decaimento de 20% por Turno (§14)**: Impede empilhamento infinito de armadura passiva.
- **Primitivas Counter-Stalling (§13, §15)**: `shatter_shield` (`Magmuru`/`Volcanor`), `bonus_damage_if_shielded` (`Pebblor`/`Titanrock`) e `anti_heal` -35% (`Infernox`).
- **Pressão Antistalling da Arena (§16)**: Redução linear de -10% por rodada na eficácia de curas e novos escudos a partir da Rodada 13 até o piso de 20%, com desempate simétrico na Rodada 24.
