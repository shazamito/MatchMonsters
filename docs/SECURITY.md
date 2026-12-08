# Segurança

## Modelo de ameaça (jogo casual entre pessoas reais)

| Ameaça | Mitigação implementada | Teste |
|---|---|---|
| Cliente trapaceia no resultado | servidor autoritativo; cliente só envia intenções validadas | `apps/server/test/room.test.ts`, fuzz |
| Prever peças futuras | `state.rng` nunca enviado (`publicView`); semente revelada só após o fim | teste “sem rng” na visão; `network-matches` |
| Personificação de jogador | sessão HMAC em cookie HttpOnly; identidade vem do servidor, nunca do cliente (o legado aceitava `playerId` do cliente — ver [LEGACY_AUDIT.md](LEGACY_AUDIT.md)) | testes de sessão/assento |
| CSRF / sequestro de WebSocket | verificação de `Origin` (própria origem ou `ALLOWED_ORIGINS`) em não-GET e no upgrade; cookie SameSite=Strict | `network-matches` (origem externa → 403) |
| Reenvio/duplicação | `actionId` idempotente; versão de estado, janela e turno conferidos | testes de duplicata e `STALE_*` |
| Inundação | limite por sessão (30 de rajada, 12/s) e criação de salas (10/min por sessão) | teste de limite de taxa |
| Entrada malformada | Zod `.strict()`; nomes sanitizados (≤ 20) | testes de mensagens malformadas |
| Ação fora de prazo | prazo pelo relógio do servidor (`recebidoEm < deadlineAt`); alarme idempotente | testes de cronômetro |
| Vazamento de seleção | escolhas livres ocultas até confirmação geral | teste de segredo de seleção |
| Logs com segredos | logs não incluem tokens/cookies/semente ativa | revisão |

## Segredos e configuração

- `SESSION_SECRET` (Worker secret) assina as sessões. Em desenvolvimento local (`ENVIRONMENT=development`) existe um valor de reserva **somente** para dev; fora disso a ausência do segredo é erro.
- Arquivos de exemplo: `apps/server/.dev.vars.example` (sem valores). `.dev.vars`, `.env*` estão no `.gitignore`.
- Nenhuma credencial real foi criada, usada ou gravada neste repositório.

## Cabeçalhos do cliente

`apps/web/public/_headers`: CSP `default-src 'self'` (estilos inline permitidos para variáveis CSS; imagens `data:`), `frame-ancestors 'self'`, cache imutável em `/assets`.

## Pendências

Ver [KNOWN_ISSUES.md](KNOWN_ISSUES.md) (sem autenticação de contas — sessões de convidado; sem moderação de apelidos além da sanitização; limites de taxa em memória do isolado para `/api/rooms`).
