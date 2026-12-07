# Implantação e Migração (`DEPLOYMENT.md`)

## 0. Publicação automática pelo GitHub (recomendado)

Dois workflows prontos em `.github/workflows/`:

| Workflow | URL publicada | Pré-requisito |
|---|---|---|
| `deploy-github-pages.yml` | `https://<usuario>.github.io/MatchMonsters/` | repositório público (Pages grátis) ou plano Pro |
| `deploy-cloudflare-pages.yml` | `https://ttapps.pages.dev` | segredos `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` |

Detalhes e checklist: [`docs/GITHUB_ACTIONS_DEPLOY.md`](./docs/GITHUB_ACTIONS_DEPLOY.md).

> **GitHub Pages em repositório privado** exige plano Pro/Team/Enterprise. A API
> responde `422` (`Your current plan does not support GitHub Pages for this
> repository.`) no plano gratuito. Publicar o repositório é o caminho gratuito.

### Base de publicação (subpasta × raiz)

- GitHub Pages de projeto serve em `/<repositorio>/` → o workflow define
  `VITE_BASE_PATH=/${{ github.event.repository.name }}/`.
- Cloudflare Pages serve na raiz → `VITE_BASE_PATH=/`.
- `vite.config.ts` lê `base` dessa variável e todo asset usa `assetUrl()`
  (`src/core/assets/assetUrl.ts`), então não há caminho absoluto quebrado.

## 1. Execução no Ambiente Atual (Node.js / Cloud Run / Contêiner)

1. Instale as dependências: `npm install --legacy-peer-deps`
2. Gere o bundle do cliente: `npm run build`
3. Inicie o servidor autoritativo (HTTP + WebSocket na porta 3000): `npm start` (ou `npm run dev` em desenvolvimento).

## 2. Publicação estática em `ttapps.pages.dev` (Cloudflare Pages)

O jogo é uma SPA 100% client-side quando jogado contra a IA ou em partidas
locais. O bundle de produção é gerado em `dist/`.

| Configuração do projeto Pages | Valor |
|---|---|
| Framework preset | None (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | 20 ou superior |

Passos:

1. `npm install --legacy-peer-deps` (o projeto usa React 19 + Vite 8; o lockfile
   já resolve as versões, o flag evita conflito de peer de `esbuild`).
2. `npm run build` gera `dist/` com `index.html`, `assets/` e as imagens de
   `public/` (incluindo `_redirects`, que garante fallback de SPA).
3. Publique `dist/` como raiz de um subprojeto do Pages (ou arraste a pasta no
   dashboard). Nenhuma variável de ambiente é necessária para o modo offline.

> O `_redirects` publicado contém `/* /index.html 200` para que rotas profundas
> (replays, links diretos) não retornem 404.

## 3. Multiplayer (Workers + Durable Objects + D1)

Como um servidor Node.js stateful não pode ser publicado diretamente no
Cloudflare Pages estático sem adaptação, a arquitetura é dividida em:

- **Frontend SPA (`dist/`)**: Publicável diretamente no **Cloudflare Pages**.
- **Motor Determinístico (`src/core/*`)**: Puro TypeScript sem dependências
  nativas de SO. Pode ser importado diretamente por um **Cloudflare Worker**
  com **Durable Objects** (um Durable Object por sala `roomCode` gerenciando as
  conexões WebSocket e o `BattleState`).
- **Banco de Dados (`src/persistence/*`)**: Substituir o adaptador local/memória
  por queries SQL no **Cloudflare D1** para perfis, rankings e replays globais.

### Requisitos de estado no multiplayer

O sistema universal de cooldown é **determinístico e serializável**:

- `MonsterInstance.abilityStates` e `PlayerBattleState.abilityLedger` são JSON puro.
- O relógio de cooldown é o turno próprio do dono (`ownerTurnIndex`), nunca um
  timestamp — portanto não há dependência de fuso ou latência.
- `BattleState.engineVersion` e `BattleState.rulesetVersion` permitem detectar
  clientes/servidores desatualizados (ver `docs/MULTIPLAYER_PROTOCOL.md`).

## 4. Checklist de verificação pós-deploy

1. `npm run lint` e `npm test` verdes.
2. Abrir a URL publicada em viewport de celular (390×844) e confirmar:
   - tabuleiro inteiro visível, sem rolagem horizontal;
   - barra inferior com Dica/Log/Velocidade/Som/Pausa;
   - toque em duas gemas adjacentes realiza a troca;
   - faixa de combinação aparece durante a resolução.
3. `docs/IMPLEMENTATION_STATUS.md` atualizado com o commit publicado.
