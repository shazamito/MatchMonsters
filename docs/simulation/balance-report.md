# Tabela de balanceamento por monstro

Catálogo `catalog-2.0.0-alpha.1`. Gerado por `npx tsx tools/simulation/balance-report.ts` com dados observados de `docs/simulation/triagem-10k.json` (10000 partidas, semente-base `triagem-2026-12`).

**Unidade PVe** = PV-equivalente do modelo [H] em `packages/balance` (hipóteses calibráveis, não medições):
mana/turno 3.2, ações/turno 2.2, fruta 1.5 PVe, mana 1.2 PVe, ação 6 PVe, sustento 0.8.

Colunas: custo de mana; dano da primária (garantido / esperado / potencial); utilidades (secundárias/passivas com duração D, recarga C e uptime D/(D+C)); índice evolutivo = orçamento/turno evoluído ÷ base; taxa de vitória observada em duelo (IC95, efeito misto com parceira e estratégia).

| Espécie | Forma | Elem. | Papéis | Custo | Dano g/e/p | Utilidades (D/C/uptime) | Orçam. PVe/turno | Índ. evol. | Duelo (IC95) | Justificativa / observação |
|---|---|---|---|---|---|---|---|---|---|---|
| ignix | Ignix (base) | Fogo | Atacante | 6 | 10/10/10 | Brasa Persistente: Queimadura no alvo: causa 2 de dano por ação manual realizada pelo portador, até o fim do próximo turno do alvo (D1/C2/33%) | 6.8 | 1.49 | 57.8% (54–61%, n=708) | vence acima de 50% com IC — candidato a ajuste |
|  | Infernox (evol.) | Fogo | Atacante | 6 | 13/13/13 | Inferno Persistente: Queimadura no alvo: causa 3 de dano por ação manual realizada pelo portador, até o fim do próximo turno do alvo; Corta-cura no alvo: cura recebida −50%, até o fim do próximo turno do alvo (D1/C2/33%) | 10.13 |  |  |  |
| magmuru | Magmuru (base) | Fogo | Manipulador, Atacante | 7 | 10/10/10 | Erupção: destrói uma região 2x2 mais densa do próprio elemento sem coletar; +2 de dano por gema do próprio elemento destruída (D0/C2) | 6.17 | 1.55 | 48.1% (44–52%, n=724) |  |
|  | Volcanor (evol.) | Fogo | Manipulador, Atacante | 7 | 13/13/13 | Grande Erupção: destrói uma região 3x3 mais densa do próprio elemento sem coletar; +2 de dano por gema do próprio elemento destruída (D0/C2) | 9.54 |  |  |  |
| emberpaw | Emberpaw (base) | Fogo | Rápido, Combador | 4 | 6/6/6 | Investida: 4 de dano ao alvo (D0/C1) | 6.2 | 1.37 | 47.3% (44–51%, n=738) |  |
|  | Pyroclaw (evol.) | Fogo | Rápido, Combador | 4 | 8/8/8 | Investida Feroz: 6 de dano ao alvo (D0/C1) | 8.5 |  |  |  |
| flarelisk | Flarelisk (base) | Fogo | Manipulador | 6 | 9/9/9 | Ignição: converte 3 gemas elementais de outra cor em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 5.6 | 1.33 | 51.4% (48–55%, n=696) |  |
|  | Solarlisk (evol.) | Fogo | Manipulador | 6 | 12/12/12 | Ignição Solar: converte 4 gemas elementais de outra cor em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 7.47 |  |  |  |
| cindrake | Cindrake (base) | Fogo | Pesado, Acumulador | 7 | 7/7/22 | Fornalha: +1 carga (máx. 3) (D0/C1) | 5.2 | 1.18 | 51.6% (48–55%, n=760) | crescimento evolutivo modesto (compensado por utilidade?) |
|  | Ashdragon (evol.) | Fogo | Pesado, Acumulador | 7 | 9/9/30 | Fornalha Antiga: +1 carga (máx. 3) (D0/C1) | 6.11 |  |  |  |
| blazebun | Blazebun (base) | Fogo | Suporte, Atacante | 5 | 7/7/7 | Faísca Amiga: +3 mana para o monstro aliado (D0/C2) | 5.68 | 1.41 | 53.3% (50–57%, n=762) |  |
|  | Inferabbit (evol.) | Fogo | Suporte, Atacante | 5 | 10/10/10 | Fogueira Amiga: +4 mana para o monstro aliado (D0/C2) | 8 |  |  |  |
| bubblin | Bubblin (base) | Água | Curandeiro ofensivo, Risco | 6 | 9/9/9 | Maré Curativa: cura 8 PV do jogador; Vulnerável em si: dano direto recebido +25% (penalidade própria), até o fim do próximo turno próprio (D1/C2/33%) | 8.1 | 1.26 | 52.0% (48–56%, n=748) |  |
|  | Aquarion (evol.) | Água | Curandeiro ofensivo, Risco | 6 | 12/12/12 | Maré Restauradora: cura 10 PV do jogador; Vulnerável em si: dano direto recebido +25% (penalidade própria), até o fim do próximo turno próprio (D1/C2/33%) | 10.23 |  |  |  |
| krakenit | Krakenit (base) | Água | Atacante, Inibidor | 7 | 11/11/11 | Pilhagem: rouba até 1 fruta(s) do alvo (D0/C2) | 6.03 | 1.39 | 48.6% (45–52%, n=736) |  |
|  | Abysskraken (evol.) | Água | Atacante, Inibidor | 7 | 14/14/14 | Pilhagem Abissal: rouba até 2 fruta(s) do alvo (D0/C2) | 8.4 |  |  |  |
| mistfin | Mistfin (base) | Água | Defensor, Atacante | 6 | 9/9/9 | Véu de Névoa: Mitigação em si: reduz 3 de dano direto por golpe (2 golpes), até o fim do próximo turno próprio (D1/C2/33%) | 6.4 | 1.33 | 50.5% (47–54%, n=738) |  |
|  | Oceanveil (evol.) | Água | Defensor, Atacante | 6 | 12/12/12 | Véu Oceânico: Mitigação em si: reduz 4 de dano direto por golpe (3 golpes), até o fim do próximo turno próprio (D1/C2/33%) | 8.53 |  |  |  |
| droplet | Droplet (base) | Água | Manipulador, Combador | 6 | 9/9/9 | Correnteza: coleta a linha ou coluna com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus) (D0/C2) | 5.73 | 1.37 | 59.6% (56–63%, n=706) | vence acima de 50% com IC — candidato a ajuste |
|  | Tsunamorph (evol.) | Água | Manipulador, Combador | 6 | 12/12/12 | Correnteza Total: coleta a linha ou coluna com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus); converte 2 gemas elementais de outra cor em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 7.87 |  |  |  |
| shelloo | Shelloo (base) | Água | Defensor | 5 | 8/8/8 | Carapaça Reflexa: escudo de 6 até o fim do próximo turno próprio (D1/C2/33%) | 6.72 | 1.47 | 59.3% (56–63%, n=756) | vence acima de 50% com IC — candidato a ajuste |
|  | Tidalguard (evol.) | Água | Defensor | 5 | 11/11/11 | Guarda das Marés: escudo de 8 até o fim do próximo turno próprio; causa 3 de dano de retaliação ao atacante (D1/C2/33%) | 9.87 |  |  |  |
| frostip | Frostip (base) | Água | Controlador | 6 | 9/9/9 | Geada: congela 3 gemas aleatórias até o fim do próximo turno próprio (não podem ser trocadas; combinar remove) (D1/C2/33%) | 5.3 | 1.33 | 41.7% (38–45%, n=726) | vence abaixo de 50% com IC — candidato a reforço |
|  | Glacior (evol.) | Água | Controlador | 6 | 12/12/12 | Era Glacial: congela 4 gemas aleatórias até o fim do próximo turno próprio (não podem ser trocadas; combinar remove) (D1/C2/33%) | 7.07 |  |  |  |
| mossling | Mossling (base) | Terra | Curandeiro ofensivo, Atacante | 6 | 8/8/8 | Brotar: Regeneração em si: cura 3 PV no início de cada turno próprio coberto, até o fim do 2º turno próprio seguinte (D2/C3/40%) | 5.23 | 1.37 | 45.3% (42–49%, n=760) | vence abaixo de 50% com IC — candidato a reforço |
|  | Elderroot (evol.) | Terra | Curandeiro ofensivo, Atacante | 6 | 11/11/11 | Seiva Ancestral: Regeneração em si: cura 4 PV no início de cada turno próprio coberto, até o fim do 2º turno próprio seguinte (D2/C3/40%) | 7.15 |  |  |  |
| pebblor | Pebblor (base) | Terra | Defensor, Pesado | 6 | 9/9/14 | Muralha: escudo de 5 até o fim do 2º turno próprio seguinte (D2/C2/50%) | 5.8 | 1.34 | 54.7% (51–58%, n=738) | vence acima de 50% com IC — candidato a ajuste |
|  | Titanrock (evol.) | Terra | Defensor, Pesado | 6 | 12/12/19 | Muralha Titânica: escudo de 7 até o fim do 2º turno próprio seguinte (D2/C2/50%) | 7.8 |  |  |  |
| thornip | Thornip (base) | Terra | Defensor, Atacante | 6 | 9/9/9 | Espinhos: Espinhos em si: reflete 30% do dano de habilidade recebido (2 golpes), até o fim do próximo turno próprio (D1/C2/33%) | 6.2 | 1.33 | 50.8% (47–54%, n=742) |  |
|  | Briarhorn (evol.) | Terra | Defensor, Atacante | 6 | 12/12/12 | Couraça de Espinhos: Espinhos em si: reflete 40% do dano de habilidade recebido (2 golpes), até o fim do próximo turno próprio (D1/C2/33%) | 8.27 |  |  |  |
| sproutle | Sproutle (base) | Terra | Economia, Suporte | 6 | 8/8/8 | Colheita: +2 frutas (D0/C2) | 5.27 | 1.4 | 45.3% (42–49%, n=794) | vence abaixo de 50% com IC — candidato a reforço |
|  | Arborion (evol.) | Terra | Economia, Suporte | 6 | 11/11/11 | Colheita Farta: +3 frutas (D0/C2) | 7.37 |  |  |  |
| mudmunch | Mudmunch (base) | Terra | Manipulador, Inibidor | 6 | 9/9/9 | Lamaçal: converte 3 gemas dos elementos do alvo em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 5.6 | 1.33 | 53.5% (50–57%, n=716) |  |
|  | Terragolem (evol.) | Terra | Manipulador, Inibidor | 6 | 12/12/12 | Grande Lamaçal: converte 4 gemas dos elementos do alvo em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 7.47 |  |  |  |
| fungaloo | Fungaloo (base) | Terra | Marcador, Atacante | 6 | 7/7/15 | Esporos: planta 3 esporos até o fim do 3º turno próprio seguinte (adversários removem ao combinar as gemas marcadas) (D3/C1/75%) | 4.63 | 1.42 | 41.9% (38–45%, n=768) | vence abaixo de 50% com IC — candidato a reforço |
|  | Mycorrex (evol.) | Terra | Marcador, Atacante | 6 | 9/9/21 | Esporos Tóxicos: planta 4 esporos até o fim do 3º turno próprio seguinte (adversários removem ao combinar as gemas marcadas); Veneno no alvo: causa 2 de dano no início de cada turno do portador, até o fim do 2º turno seguinte do alvo (D3/C2/60%) | 6.56 |  |  |  |
| sparkyx | Sparkyx (base) | Elétrico | Atacante, Combador | 6 | 9/9/9 | Arco Voltaico: 2 golpes de 2 de dano ao alvo (em FFA/2x2 os golpes encadeiam entre inimigos vivos) (D0/C1) | 6.2 | 1.52 | 48.5% (45–52%, n=712) |  |
|  | Thunderix (evol.) | Elétrico | Atacante, Combador | 7 | 16/16/16 | Arco Trovejante: 2 golpes de 3 de dano ao alvo (em FFA/2x2 os golpes encadeiam entre inimigos vivos) (D0/C1) | 9.41 |  |  |  |
| voltik | Voltik (base) | Elétrico | Suporte, Rápido | 7 | 9/9/9 | Sobrecarga: +1 ação (limitada pela capacidade) (D0/C3) | 5.61 | 1.34 | 40.8% (37–44%, n=752) | vence abaixo de 50% com IC — candidato a reforço |
|  | Stormagon (evol.) | Elétrico | Suporte, Rápido | 7 | 12/12/12 | Sobrecarga Tempestuosa: +1 ação (limitada pela capacidade) (D0/C2) | 7.49 |  |  |  |
| zappit | Zappit (base) | Elétrico | Rápido, Manipulador | 5 | 7/7/7 | Descarga: coleta a região 2x2 com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus de combinação) (D0/C2) | 5.41 | 1.32 | 54.0% (50–58%, n=740) | vence acima de 50% com IC — candidato a ajuste |
|  | Boltrabbit (evol.) | Elétrico | Rápido, Manipulador | 5 | 9/9/9 | Grande Descarga: coleta a região 3x2 com mais gemas do próprio elemento (credita mana/frutas ao dono, sem bônus de combinação) (D0/C2) | 7.16 |  |  |  |
| electroo | Electroo (base) | Elétrico | Combador, Atacante | 6 | 9/9/9 | Circuito: Amplificação em si: próxima primária causa +5 de dano, até o fim do próximo turno próprio (D1/C2/33%) | 6.3 | 1.35 | 51.8% (48–56%, n=708) |  |
|  | Ampstrike (evol.) | Elétrico | Combador, Atacante | 6 | 12/12/12 | Circuito Fechado: Amplificação em si: próxima primária causa +7 de dano, até o fim do próximo turno próprio (D1/C2/33%) | 8.5 |  |  |  |
| nimbus | Nimbus (base) | Elétrico | Risco, Atacante | 6 | 6/10/14 | Estática: 50% de chance (sorteio verificável): +3 mana para si (D0/C2) | 5.93 | 1.38 | 53.0% (49–57%, n=672) |  |
|  | Tempestral (evol.) | Elétrico | Risco, Atacante | 6 | 9/14/19 | Estática Celeste: 60% de chance (sorteio verificável): +3 mana para si (D0/C2) | 8.19 |  |  |  |
| coilit | Coilit (base) | Elétrico | Acumulador, Defensor | 6 | 6/6/18 | Bobina: +1 carga (máx. 3) (D0/C1) | 5.2 | 1.41 | 55.0% (51–59%, n=714) | vence acima de 50% com IC — candidato a ajuste |
|  | Teslorex (evol.) | Elétrico | Acumulador, Defensor | 6 | 8/8/23 | Bobina de Tesla: +1 carga (máx. 3); causa 3 de dano de retaliação ao atacante (D0/C1) | 7.32 |  |  |  |
| mindle | Mindle (base) | Psíquico | Inibidor, Atacante | 7 | 9/9/9 | Sifão Mental: drena até 2 mana do monstro inimigo com mais mana para si (D0/C2) | 5.71 | 1.61 | 47.4% (44–51%, n=734) | crescimento evolutivo acima da hipótese 1,25–1,60: revisar |
|  | Cerebron (evol.) | Psíquico | Inibidor, Atacante | 7 | 12/12/12 | Sifão Total: drena até 3 mana do monstro inimigo com mais mana para si; remove 1 efeito(s) positivo(s) do alvo (D0/C2) | 9.22 |  |  |  |
| phantix | Phantix (base) | Psíquico | Controlador, Atacante | 6 | 8/8/13 | Maldição: Maldição no alvo: dano direto recebido +20%, até o fim do próximo turno do alvo (D1/C2/33%) | 5.2 | 1.35 | 36.1% (33–40%, n=736) | vence abaixo de 50% com IC — candidato a reforço |
|  | Spectragon (evol.) | Psíquico | Controlador, Atacante | 6 | 11/11/18 | Maldição Antiga: Maldição no alvo: dano direto recebido +25%, até o fim do próximo turno do alvo (D1/C2/33%) | 7.04 |  |  |  |
| dreamlet | Dreamlet (base) | Psíquico | Controlador | 7 | 7/7/7 | Sono Leve: Sono no alvo: perde 1 ação no início do turno afetado (mínimo de 1 ação garantida), até o fim do próximo turno do alvo (D1/C3/25%) | 4.7 | 1.4 | 39.3% (36–43%, n=662) | vence abaixo de 50% com IC — candidato a reforço |
|  | Hypnox (evol.) | Psíquico | Controlador | 7 | 10/10/10 | Sono Profundo: Sono no alvo: perde 1 ação no início do turno afetado (mínimo de 1 ação garantida), até o fim do próximo turno do alvo; Silêncio no alvo: secundárias e passivas não ativam, até o fim do próximo turno do alvo (D1/C4/20%) | 6.57 |  |  |  |
| orbiton | Orbiton (base) | Psíquico | Manipulador, Suporte | 6 | 9/9/9 | Órbita: converte 3 gemas elementais de outra cor em o elemento do aliado (aleatórias; conversão não concede mana) (D0/C2) | 5.6 | 1.33 | 53.3% (50–57%, n=720) |  |
|  | Cosmoracle (evol.) | Psíquico | Manipulador, Suporte | 6 | 12/12/12 | Alinhamento Astral: converte 2 gemas elementais de outra cor em o elemento do aliado (aleatórias; conversão não concede mana); converte 2 gemas elementais de outra cor em o próprio elemento (aleatórias; conversão não concede mana) (D0/C2) | 7.47 |  |  |  |
| illusip | Illusip (base) | Psíquico | Defensor, Atacante | 6 | 9/9/9 | Duplo Ilusório: Ilusão em si: anula 1 golpe(s) de habilidade, até o fim do próximo turno próprio (D1/C3/25%) | 6.8 | 1.33 | 57.1% (54–61%, n=758) | vence acima de 50% com IC — candidato a ajuste |
|  | Miragion (evol.) | Psíquico | Defensor, Atacante | 6 | 12/12/12 | Miragem: Ilusão em si: anula 1 golpe(s) de habilidade, até o fim do próximo turno próprio (D1/C2/33%) | 9.07 |  |  |  |
| voidling | Voidling (base) | Psíquico | Inibidor, Controlador | 7 | 8/8/8 | Vazio: Bloqueio de mana no alvo: monstros não ganham mana do tabuleiro, até o fim do próximo turno do alvo (D1/C3/25%) | 5.58 | 1.38 | 50.4% (47–54%, n=776) |  |
|  | Astravoid (evol.) | Psíquico | Inibidor, Controlador | 7 | 11/11/11 | Vazio Estelar: Bloqueio de mana no alvo: monstros não ganham mana do tabuleiro, até o fim do próximo turno do alvo; rouba até 1 fruta(s) do alvo (D1/C3/25%) | 7.7 |  |  |  |

Índice evolutivo: mín 1.18, mediana 1.37, máx 1.61.

Observação: o orçamento em PVe é um modelo heurístico [H] para comparação relativa e detecção de outliers; as decisões de ajuste devem usar as métricas observadas (taxas com IC, burst, duração) do relatório de simulação, sem aplicar vários nerfs ao mesmo tempo.
