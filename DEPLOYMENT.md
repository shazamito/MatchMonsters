# Implantação e Migração (`DEPLOYMENT.md`)

## 1. Execução no Ambiente Atual (Node.js / Cloud Run / Contêiner)

1. Instale as dependências: `npm install`
2. Gere o bundle do cliente: `npm run build`
3. Inicie o servidor autoritativo (HTTP + WebSocket na porta 3000): `npm start` (ou `npm run dev` em desenvolvimento).

## 2. Integração Futura com TTApps (Cloudflare Pages + Workers + Durable Objects + D1)

Como um servidor Node.js stateful não pode ser publicado diretamente no Cloudflare Pages estático sem adaptação, a arquitetura foi dividida em:

- **Frontend SPA (`dist/`)**: Publicável diretamente no **Cloudflare Pages**.
- **Motor Determinístico (`src/core/*`)**: Puro TypeScript sem dependências nativas de SO. Pode ser importado diretamente por um **Cloudflare Worker** com **Durable Objects** (um Durable Object por sala `roomCode` gerenciando as conexões WebSocket e o `BattleState`).
- **Banco de Dados (`src/persistence/*`)**: Substituir o adaptador local/memória por queries SQL no **Cloudflare D1** para perfis, rankings e replays globais.
