# Problemas conhecidos

## Ambiente de desenvolvimento

- **workerd “Acesso negado” no Windows** (`CreateDirectory … miniflare-email-store`): o runtime local falha ao criar diretórios no `%TEMP%` em alguns ambientes. Contorno aplicado: `apps/server/scripts/dev.mjs` define `TMP/TEMP/TMPDIR` em `apps/server/.wrangler/tmp-runtime`.
- **Assets após rebuild**: com `wrangler dev` em execução, `npm run build` (que esvazia `apps/web/dist`) pode deixar o observador de assets servindo 404; reinicie o servidor de desenvolvimento ou use o Vite (`npm run dev`, porta 5173 com proxy).
- **Processos órfãos**: ao interromper o `wrangler dev` pelo terminal no Windows, processos `workerd` podem continuar ouvindo a porta 8787; encerre-os pelo Gerenciador de Tarefas se a porta ficar ocupada.
- **npm**: o npm 10.1 global falha ao resolver as dependências de pares; use `npx -y npm@11 install`. O npm 11 avisa que scripts de instalação de `esbuild`/`workerd` não foram aprovados; a instalação funciona assim mesmo.
- **Navegador do Playwright**: a versão 1.65 pede um Chromium próprio; localmente o E2E usa o Edge instalado (ver [TESTING.md](TESTING.md)).

## Produto

- **5–6 jogadores**: a espera entre turnos no FFA6/3x3 pode passar de 4 minutos com 25 s por ação; no celular, rivais aparecem só com retrato e mana (habilidades pelo “i”). Testado em rede local (`test:multiplayer`), ainda não em produção nem no E2E do CI com seis navegadores.

- **Histórico não é restaurado na reconexão**: após recarregar a página, o histórico textual recomeça; o estado da partida é restaurado integralmente. A exportação para replay marca `complete: false` nesses casos.
- **Arte dos monstros**: 60 ilustrações pintadas (WebP 512, fundo removido com rembg) em `apps/web/src/assets/monsters`; Voidling perdeu parte do orbe escuro e as gemas de Orbiton ficaram fracas no recorte. Forma sem imagem cai no SVG procedural antigo.
- **Som**: implementado (trilha por tela e efeitos sintetizados de batalha, #11/#13/#19), ligado por padrão com preferência para desligar. Sem arquivos de áudio (tudo sintetizado).
- **Contas**: somente sessões de convidado; sem integração de contas TTApps, ranking ou moderação de apelidos além da sanitização.
- **Limite de criação de salas em memória do isolado** do Worker (não global entre isolados).
- **Cota gratuita compartilhada de Durable Objects**: os limites gratuitos (100k reqs/dia e 100k linhas escritas SQLite/dia) são compartilhados na conta Cloudflare com outros apps (Baker Street, Não Pode); ver estimativa em [DEPLOYMENT.md](DEPLOYMENT.md#auditoria-de-cota-de-durable-objects-plano-gratuito).
- **Proxy do portal TTApps**: o Worker está publicado em `https://match-monsters.campus-alt.workers.dev/match-monsters/`, mas o acesso em `https://ttapps.pages.dev/match-monsters/` depende de configurar a rota correspondente no `pages-proxy/_worker.js`.
- **Pacote do cliente**: ~131 kB gzip (inclui Zod e React); sem divisão de código.
- **Referências [REF] não verificadas** em fonte pública neste ciclo (ver [RULES_REFERENCE.md](RULES_REFERENCE.md)).
- **GitHub Pages**: o site estático legado continua publicado até que a publicação seja desativada nas configurações do repositório (os workflows já não executam).

## Balanceamento (ver [SIMULATION_REPORT.md](SIMULATION_REPORT.md))

- Estratégias de QA são heurísticas; taxas por espécie misturam parceira, estratégia e sorte de tabuleiro.
- Dano esperado das primárias está abaixo das faixas de triagem [H] do documento mestre (estágio 1: 6–11 vs 8–18), mas a duração medida das partidas está dentro do alvo; as faixas permanecem hipóteses.
- **Vantagem de quem começa em 2x2**: 56,1% (IC 53,5–58,6%, triagem 10k; holdout 62,0%). No duelo, 52,7% (IC 51,4–54,0%). Nenhuma mitigação aplicada (opções: ação reduzida no primeiro turno da equipe inicial, ordem de turnos alternada); exige simulação focada.
- **14 espécies com IC inteiro fora de 50%** no duelo da triagem 10k (ex.: Droplet 59,6%, Phantix 36,1%). Lista e consistência entre amostras em [SIMULATION_REPORT.md](SIMULATION_REPORT.md#candidatos-a-ajuste-não-aplicados). Nenhuma alterada neste ciclo.
- **Índice evolutivo** fora da faixa [H] 1,25–1,60: Mindle 1,61 e Cindrake 1,18 ([simulation/balance-report.md](simulation/balance-report.md)).
- O modelo analítico superestima/subestima gatilhos passivos (ex.: Sparkyx antes do ajuste); `MODEL.passiveChance` deve ser recalibrado com as taxas observadas.
