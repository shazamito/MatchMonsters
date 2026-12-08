# EVOLUTION TRANSFORMATION REPORT (§7)

## 1. Economia e Transformação Tática da Evolução
- **Custo Padrão**: `4 Frutas + 1 Jogada` (`evolutionBerriesCost: 4`, `evolutionMovesCost: 1`), equivalente a **11,3 UP** na escala universal de poder.
- **Preservação de Mana**: Ao evoluir do Estágio 1 para o Estágio 2 (`evolutionManaPolicy: 'preserve'`), toda a mana acumulada é mantida. Se a mana atual já atingir o custo da forma evoluída (como em `Zappit [custo 6] → Boltrabbit [custo 5]`), a habilidade evoluída dispara imediatamente no ato da evolução.
- **Índice Evolutivo (IE)**: Todos os 30 pares evolutivos cumprem estritamente a faixa proporcional **`1,18 <= IE <= 1,48`** (auditado automaticamente no Teste 21), garantindo retorno do investimento em 2 a 3 conjurações sem criar snowball irreversível no Turno 1–2.

## 2. Expansões Mecânicas do Estágio 1 para o Estágio 2
Cada evolução adiciona uma nova dimensão tática além do ganho numérico controlado:
- **Ignix → Infernox**: Adiciona `anti_heal` (Ferida Cauterizada: -35% de cura recebida por 2 turnos) ao pacote de dano direto + Queimadura.
- **Bubblin → Aquarion**: Adiciona `cleanse_status` (purificação de debuffs) na Postura Suporte e eleva a pressão de maremoto para 14 de dano na Postura Ofensiva.
- **Droplet → Tsunamorph**: Expande a coleta regional do tabuleiro de um bloco `2×2` (4 peças) para um bloco `3×2` (6 peças) + gera `+1 Fruta`.
- **Zappit → Boltrabbit**: Reduz o custo de mana de `6` para `5` e aumenta a extração magnética de `4` para `5` gemas.
- **Voltik → Stormagon**: Além da `+1 Jogada Extra Imediata`, agenda `+1 Jogada Extra` para o próximo turno e eleva a capacidade máxima de jogadas da equipe ao evoluir.
- **Coilit → Teslorex**: Passa a detonar todos os marcadores ativos do tabuleiro (`consume_markers_for_damage`) para causar dano bônus por marcador.
