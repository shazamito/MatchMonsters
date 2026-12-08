# Evidências visuais (mobile)

Capturas reais do bundle de produção (`npm run build` + `vite preview`), feitas
com Chrome headless em viewport de celular. Servem como registro de verificação
do layout e das animações; **não** são mockups.

| Arquivo | O que verifica |
|---|---|
| `battle-mobile-390x844.png` | Layout de batalha completo (iPhone 12): cabeçalho compacto, equipes lado a lado, faixa de turno, tabuleiro inteiro, ticker de eventos e barra inferior de ações |
| `battle-mobile-360x640.png` | Mesmo layout no menor viewport testado (Galaxy/iPhone SE) — sem rolagem horizontal e sem corte do tabuleiro |
| `battle-combo-animation.png` | Estado após uma troca válida: faixa "COMBINAÇÃO 3", célula combinada destacada e ticker com o ganho de mana |
| `monster-sheet-lifecycle.png` | Ficha do monstro (Nível 1) com o painel "Ciclo de vida das habilidades": estado (disponível/efeito/recarga), duração, recarga, uptime e grupo compartilhado |
| `github-pages-live-title.png` | Tela inicial do site publicado em `https://shazamito.github.io/MatchMonsters/` (build de produção no GitHub Pages) |
| `github-pages-live-battle.png` | Batalha no site publicado: confirma que a subpasta `/MatchMonsters/` serve todos os assets sem 404 |

## Medições objetivas do layout

Executadas no DOM real (`getBoundingClientRect`) para os três viewports de celular:

| Viewport | Overflow horizontal | Tabuleiro | Rodapé visível |
|---|---|---|---|
| 360×640 | não | 293×293 px, inteiro na tela | sim (y=598, altura 42) |
| 390×844 | não | 378×378 px, inteiro na tela | sim (y=802) |
| 430×932 | não | 418×418 px, inteiro na tela | sim (y=890) |

## Como reproduzir

```bash
npm run build
npx vite preview --port 4173
# abrir http://localhost:4173 em viewport 390x844
```

> Observação: o modo multiplayer, o painel administrativo e o ranking global
> dependem do servidor (`server.ts` / Worker). Na publicação estática em
> `ttapps.pages.dev`, esses recursos ficam indisponíveis até o backend ser
> migrado para Cloudflare Workers + Durable Objects (ver `DEPLOYMENT.md`).
