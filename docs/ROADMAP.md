# Roteiro

Fases do documento mestre (§69) e estado. Detalhe requisito a requisito em [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

| Fase (§69) | Conteúdo | Estado |
|---|---|---|
| 0 — Inspeção | auditoria do legado, especificação persistente, decisões, scripts, schemas, referências | concluída ([LEGACY_AUDIT.md](LEGACY_AUDIT.md), [DECISIONS.md](DECISIONS.md), [RULES_REFERENCE.md](RULES_REFERENCE.md)); fontes [REF] não consultadas |
| 1 — Slice multiplayer vertical | servidor autoritativo, duas sessões, lobby privado, código, tabuleiro determinístico, ações, prazo, reconexão | concluída (local) |
| 2 — Motor completo de duelo | mana/frutas, Normal/Match Bonus, dano, cura, status, primária/secundária, recarga pós-efeito, CC coletivo, evolução/reforço, vitória, antistalling | concluída |
| 3 — FFA3/FFA4/2x2 | seleção/draft, alvos, equipes, abandono, limite de 4 no servidor | concluída (local) |
| 4 — Catálogo completo | 30 espécies / 60 formas, descrições geradas, Monstropédia, arte original | concluída com arte procedural provisória |
| 5 — Balanceamento | baseline, simulações, frutas, regra de bônus, ajustes isolados, holdout | parcial: 1k/10k/holdout e dois ajustes; calibração 50k+ e recalibração do modelo pendentes |
| 6 — Refinamento UX | layout, gemas, tempo, animações, fichas, acessibilidade, som, histórico | parcial: sem som; histórico não restaurado na reconexão |
| 7 — Recursos adicionais | salas públicas/matchmaking, espectadores, replays, cenários, opções | parcial: espectadores, exportação/replay CLI e opções de sala; **sem** salas públicas, matchmaking ou cenários além da Arena Clássica |
| 8 — Hardening e lançamento | carga, segurança, CI, integração TTApps, preview autorizado | parcial: CI, carga local, revisão de segurança; preview e integração TTApps não executados (exigem autorização) |

## Próximos passos concretos

1. Autorização do proprietário para um **preview** Cloudflare (`npm run deploy:preview`) e validação com `test:multiplayer`/`load-test` contra o preview.
2. Desativar o GitHub Pages do repositório (site legado).
3. Consultar fontes públicas das regras [REF] e registrar data/link em [RULES_REFERENCE.md](RULES_REFERENCE.md).
4. Calibração 50k+ por modo e recalibração de `MODEL.passiveChance` com as taxas observadas; revisar espécies cujo IC fique inteiro fora de 50% em amostras independentes.
5. Restaurar histórico textual na reconexão (servidor enviar um resumo dos últimos eventos).
6. Arte final, som, acessibilidade adicional (narração de eventos principais).
7. Integração de contas TTApps (troca de token servidor-a-servidor) e ranking, se desejado.
