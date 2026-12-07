# Publicação via GitHub (GitHub Pages / Cloudflare Pages)

## Status atual: **publicado**

| Item | Valor |
|---|---|
| URL ao vivo | **https://shazamito.github.io/MatchMonsters/** |
| Repositório | público (Pages gratuito) |
| Workflow | `.github/workflows/deploy-github-pages.yml` |
| Fonte do Pages | `build_type: workflow` (Settings → Pages) |
| Última verificação | carregamento limpo, **0 requisições ≥ 400**, **0 erros de JS**, tabuleiro 378×378 inteiro em 390×844 |

![Batalha no site publicado](screenshots/github-pages-live-battle.png)

Este projeto publica o jogo **direto do GitHub**, sem upload manual e sem CLI na
máquina do desenvolvedor. Dois workflows estão prontos em `.github/workflows/`:

| Workflow | Destino | Quando roda | Pré-requisitos |
|---|---|---|---|
| `deploy-github-pages.yml` | `https://<usuario>.github.io/MatchMonsters/` | push na `main` + manual | Pages habilitado no repositório |
| `deploy-cloudflare-pages.yml` | `https://ttapps.pages.dev` | push na `main` + manual | 2 segredos da Cloudflare |

## 1. GitHub Pages (github.io)

### Requisito de plano
GitHub Pages em repositório **privado** exige plano Pro/Team/Enterprise. A API
responde `422` com `"Your current plan does not support GitHub Pages for this
repository."` quando o plano não cobre. Para repositório **público**, Pages é
gratuito.

### Configuração (uma vez)

1. **Settings → General → Danger Zone → Change visibility → Make public**.
   Antes de tornar público, confirme que não há segredos versionados:
   ```bash
   git grep -n -I -E 'gho_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|BEGIN (RSA|OPENSSH) PRIVATE KEY' HEAD
   ```
   Neste repositório a varredura não encontrou nenhum segredo (apenas
   `.env.example` com placeholders).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. A partir daí, **todo push na `main` publica automaticamente**. Para forçar um
   deploy sem novo commit: **Actions → Deploy (GitHub Pages) → Run workflow**.

### Como o build lida com a subpasta

GitHub Pages de projeto publica em `/<nome-do-repositorio>/`. O workflow define:

```yaml
env:
  VITE_BASE_PATH: '/${{ github.event.repository.name }}/'
```

`vite.config.ts` usa `base: process.env.VITE_BASE_PATH || '/'` e todo asset passa
por `assetUrl()` (`src/core/assets/assetUrl.ts`), que prefixa
`import.meta.env.BASE_URL`. Sem isso, `/src/assets/images/...` retornaria 404 na
subpasta — foi verificado servindo o build em `/MatchMonsters/` com zero falhas
HTTP.

### Resultado esperado

- URL: `https://<usuario>.github.io/<repositorio>/`
- O site é 100% estático: jogo local, contra IA, treinamento, Monstropédia,
  torneios e replays locais funcionam.
- **Não** funcionam sem backend: multiplayer WebSocket, painel administrativo e
  ranking global (dependem de `server.ts` / Worker).

## 2. Cloudflare Pages (domínio próprio)

O workflow `deploy-cloudflare-pages.yml` roda em cada push na `main` e:

1. instala dependências (`npm ci --legacy-peer-deps`);
2. roda `npm run lint` e `npm test` (43 testes);
3. gera `dist/` com `VITE_BASE_PATH=/`;
4. publica com `wrangler pages deploy dist --project-name <projeto>`;
5. anexa o artefato `match-monsters-dist` para download.

### Segredos

Em **Settings → Secrets and variables → Actions**:

| Nome | Tipo | Valor |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | token com permissão **Cloudflare Pages: Edit** |
| `CLOUDFLARE_ACCOUNT_ID` | secret | ID da conta Cloudflare |
| `CF_PAGES_PROJECT` | variable (opcional) | nome do projeto Pages (padrão `ttapps`) |

Sem os segredos o workflow **não falha**: ele avisa no summary, gera o build e
deixa o `dist` como artefato para publicação manual.

## 3. Verificação pós-deploy (checklist)

- [ ] A página inicial carrega a arte da capa (sem 404 de imagem).
- [ ] "Batalha Rápida" inicia a partida.
- [ ] Em 390×844, o tabuleiro aparece inteiro e a barra inferior de ações está visível.
- [ ] Tocar em duas gemas adjacentes realiza a troca e mostra a faixa de combinação.
- [ ] DevTools → Network: nenhuma requisição 404 (exceto `/ws` e `/api/*`, esperados em modo estático).
