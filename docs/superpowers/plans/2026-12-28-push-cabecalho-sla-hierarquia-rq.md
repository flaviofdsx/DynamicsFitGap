# Matriz Push Completa, Cabeçalhos Desafogados, SLA em Horas/Dias Úteis e Hierarquia Sequencial RQ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar no `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`), no esquema Dataverse e nos exportadores `.docx`/`.xlsx` a matriz completa de mensagens Push (decisão vs. informativa com alçadas cumulativas e regressão SDM → Estimativa), cabeçalhos desafogados no Hub e no Orçamento, contador de tempo em aberto até Go/No-Go em horas e dias úteis (`8h/dia`, Seg–Sex `09h–18h` descontando `1h` de almoço e feriados), e numeração hierárquica sequencial (`RQ-1` → `RQ-1.1, RQ-1.2...`) com reposicionamento nas duas grids de Escopo refletindo ordem e descrição no Cronograma Gantt.

**Architecture:** Evoluímos o esquema Dataverse (`atos_fitgapitem` com `atos_ordem` e `atos_codigoitem`, e `atos_NotificacaoFitGap` com `atos_respondidopor` ampliado para `2000` caracteres para recibos individuais de leitura) sincronizado via `generate-native-datasources.js`. No motor `engineFormulas.js`, centralizamos o cálculo exato de horas/dias úteis (`8h/dia`), as permissões cumulativas (`PM` puro sem aprovar Validação Técnica/SDM, mas registrando Go/No-Go), o disparo/leitura da matriz de 7 eventos Push e a normalização sequencial `RQ-k` / `RQ-k.m` preservando alocações por `ReqId`. Na camada visual (`shell.js`, telas do Hub, `screenFitGap.js`, `screenSchedule.js`) e nos WebResources (`atos_FitGapEngine.js`, `atos_SemantixDocxExporter.js`), reorganizamos os cabeçalhos sem estourar `1366 x 768`, adicionamos o gesto nativo `⇅ Mover → Soltar aqui` + `↑ / ↓` nas duas grids e exibimos a descrição do requisito/itens ordenada por `RQ-1, RQ-2...` no Cronograma.

**Tech Stack:** Microsoft Power Platform (Dataverse, Power Apps Canvas `PowerFxV1` `.fx.yaml`, `pac` CLI), JavaScript (Node.js `node:test`, WebResources OpenXML `.docx`/`.xlsx`), C# / `.NET 10` (`DynamicsFitGap.Plugins`).

**Spec:** `docs/superpowers/specs/2026-12-28-push-cabecalho-sla-hierarquia-rq-design.md`

## Global Constraints

- Manter `100%` controles nativos no `atos_fitgapnativo_b8f42` (`zero htmlViewer`, `ParserErrorCount = 0`, `BindingErrorCount = 0`), `App.OnStart` 100% estático (zero chamadas a tabelas Dataverse) e zero cópia de registros preguiçosos (`ErrCopyDisallowedOnLazyRecord`).
- Enquadramento estrito `1366 x 768` (`X >= 0`, `Y >= 0`, `X + Width <= 1366`, `Y + Height <= 768`) em todas as 11 telas, sem sobreposição de controles irmãos.
- Zero exposição das 5 personas de sessão (`especialista-ui-ux`, `especialista-power-platform`, `especialista-csharp`, `analista-testes-fitgap`, `key-user-fitgap`) e zero jargão de banco (`Dataverse`, `OData`, `atos_*`, `do Banco`) na UI.
- Manter `atos_DocxExportBridge.html < 15.360` bytes, todos os WebResources `< 2,5 MB` e zero tarifas/dados confidenciais em `README.md`, `docs/wiki/*.md` e `docs/images/*.png`.
- Commits sempre em português natural e acompanhados de imagens ilustrativas em `docs/images/*.png`.

## Review Focus

1. **Cálculo de horas úteis atravessando almoço (`12h–13h`), fora do expediente (`<09h` ou `>18h`), finais de semana e feriados**: um orçamento aberto às `12:15` e consultado às `14:00` do mesmo dia útil deve resultar em `1,0 h útil (0,1 d úteis)`, e intervalos integralmente em sábado/domingo/feriado devem resultar em `0,0 h úteis (0,0 d úteis)` sem valores negativos (coberto na Task 1).
2. **Preservação das alocações de equipe e overrides de horas ao reordenar `RQ-2` para `RQ-1` ou abrir projetos legados `RQ-01`**: ao mover `RQ-2` para a 1ª posição na grid da esquerda, ele se torna `RQ-1`, todos os seus itens viram `RQ-1.1..RQ-1.K`, e as alocações/horas ajustadas em `Estimativas de Atividade` e `colSavedAssignments` permanecem vinculadas ao mesmo requisito sem cruzar com o antigo `RQ-1` (coberto nas Tasks 1 e 3).
3. **Leitura individual de Push informativo por destinatário e acúmulo de perfis (`PM;ARQUITETO`)**: quando um `PM` marca um Push informativo como lido, o `Arquiteto` e o `Analista` continuam vendo o aviso deles até clicarem; além disso, um `PM` puro vê apenas o card informativo sem botões `Aprovar/Rejeitar` em `Validação Técnica`, enquanto `PM;ARQUITETO` mantém o card acionável de decisão (coberto nas Tasks 1 e 2).
4. **Reposicionamento de itens Fit-Gap entre requisitos distintos e em orçamentos grandes (`100+` itens)**: mover `RQ-1.4` para uma linha de `RQ-2` transfere o lookup `Requisito`, renumera `RQ-1.1..` e `RQ-2.1..` sem saltos nem duplicidades, limpa `varMovingItemId` e recalcula estimativas e Cronograma de ambos os requisitos (coberto na Task 3).
5. **Enquadramento vertical e horizontal (`1366 x 768`) após expandir o cabeçalho do Hub (`86px`) e `s06_galSchedule` (`TemplateSize = 58`)**: todas as 4 telas do Hub (`ScrPortfolio`, `ScrLifecycle`, `ScrNaturalSearch`, `ScrAdminUsers`), as 6 telas do Orçamento e seus modais devem permanecer `<= 768px` de altura e `<= 1366px` de largura sem colisão entre controles (coberto nas Tasks 2 e 3).

---

### Task 1: Esquema Dataverse (`atos_fitgapitem` + `atos_NotificacaoFitGap`), Alçadas Cumulativas, Matriz Push 7 Eventos e Motor de Horas/Dias Úteis (`8h/dia`)

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_fitgapitem/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_NotificacaoFitGap/Entity.xml`
- Modify: `PowerPlatform/scripts/generate-native-datasources.js`
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Produces:
  - Colunas Dataverse em `'FitGap Items'`: `Ordem` (`atos_ordem`, `int`) e `'Código do Item'` (`atos_codigoitem`, `nvarchar(50)`).
  - Coluna ampliada em `'Notificações FitGap'`: `'Respondido por'` (`atos_respondidopor`, `MaxLength = 2000`, `Length = 4000`).
  - Em `engineFormulas.js`:
    - Variáveis globais em `buildAppFxYaml()`: `varMovingReqId` (`BLANK_GUID_FX`), `varMovingItemId` (`BLANK_GUID_FX`), `varProjCreatedIso` (`""`), `varDecisionIso` (`""`), `varOpenBizLabel` (`"0,0 h úteis (0,0 d úteis)"`).
    - `fxCalcOpenBusinessHoursExpr(startIsoExpr, endIsoExpr, isClosedExpr)` → expressão Power Fx pura retornando texto `"XX,X h úteis (Y,Y d úteis)"` (`8h/dia`, turnos `09:00–12:00` + `13:00–18:00`, `Weekday <= 5`, descontando `colProjHolidays` e `colNationalHolidaysSeed`).
    - `fxMarkPushInfoAsRead(pushItemExpr)` e `fxMarkAllInfoPushesAsRead()` → acrescentam `";" & Lower(Trim(varCurrentUserEmail)) & ";"` em `'Respondido por'` nos registros `Informativa`.
    - `fxDispatchStagePushMatrix(eventKeyLiteral, extraNoteExpr)` → dispara os registros exatos (acionáveis e/ou informativos) da matriz de 7 eventos (`CRIACAO_ORCAMENTO`, `ATRIBUICAO_ESTIMATIVA`, `REGRESSAO_ESTIMATIVA`, `VALIDACAO_TECNICA`, `REVISAO_SDM`, `ENVIADA_CLIENTE`, `DECISAO_GO`, `DECISAO_NOGO`).
    - `fxNormalizeAndSyncReqsOrder()` e `fxNormalizeReqItemsOrder(reqIdExpr)` → normalizam `Ordem = 1..N`, `'Código RQ' = "RQ-1".."RQ-N"` e `'Código do Item' = "RQ-k.1".."RQ-k.M"` preservando `Estimativas de Atividade` por `ReqId`.
    - Campos projetados em `colProjItems` (`ItemOrder`, `ItemCode`), em `colPortfolioLive` (`CreatedAtIso`, `DecisionIso`, `OpenBizMinutes`, `OpenBizLabel`, além de `EstElapsedLabel` apontando para o mesmo rótulo útil sem `"Em andamento"`), e em `colProjSchedule` (`ReqTitle`, `ReqItemsSummary`, ordenado por `ReqOrder ASC, ActivityOrder ASC`).

- [ ] **Step 1: Escrever os testes falhos da Task 1 em `PowerPlatform/tests/nativeCanvasApp.test.js`**
  - Adicionar subteste validando:
    1. `atos_fitgapitem/Entity.xml` declara `atos_ordem` (`int`, `"Ordem"`) e `atos_codigoitem` (`nvarchar`, `"Código do Item"`), e `atos_NotificacaoFitGap/Entity.xml` declara `atos_respondidopor` com `<MaxLength>2000</MaxLength>`.
    2. `fxLoginWithCredentials`: `PM` puro define `varCanCreateBudget = true`, `varCanDecideGoNoGo = true`, mas `varCanApproveTechVal = false` e `varCanAdvanceSdm = false`; `PM;ARQUITETO` habilita `varCanApproveTechVal = true` (**Review Focus #3**).
    3. `fxCalcOpenBusinessHoursExpr`: avaliado em simulador JS/Power Fx sobre casos de borda (**Review Focus #1**: abertura às `12:15` → `14:00` = `1,0 h útil (0,1 d úteis)`; fim de semana/feriado = `0,0 h úteis (0,0 d úteis)`; 2 dias úteis inteiros = `16,0 h úteis (2,0 d úteis)`; congelamento em `DecisionIso` após `Go`/`No-Go`; zero ocorrências de `"Em andamento"`).
    4. Matriz Push de 7 eventos + regressão SDM: rejeitar em `Em Revisão SDM` (`fxRespondPushDecision(..., false, ...)`) retorna `varStage` direto para `"Em Estimativa"` e dispara `REGRESSAO_ESTIMATIVA` informativo para Analista alocado + Arquitetos + todos os PMs ativos; `fxMarkPushInfoAsRead` concatena o e-mail do leitor sem remover a notificação para os demais destinatários (**Review Focus #3**).
    5. `colProjSchedule` ordena primariamente por `ReqOrder` e secundariamente por `ActivityOrder`, expondo `ReqTitle` e `ReqItemsSummary`, e `fxRecalculateMemory` preserva overrides por `ReqId` quando um requisito muda de código (**Review Focus #2**).
  - Atualizar asserções legadas de `v3.2.0` em `nativeCanvasApp.test.js` que testavam o comportamento antigo (`PM` em `varCanApproveTechVal`, `"Em andamento"` ou rejeição SDM voltando para `Em Validação Técnica`).

- [ ] **Step 2: Executar os testes para verificar a falha (RED)**
  - Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  - Expected: FAIL nas novas asserções de esquema, alçada PM, horas úteis e matriz Push.

- [ ] **Step 3: Implementar esquema XML, descritores e motor `engineFormulas.js`**
  - Adicionar `atos_ordem` e `atos_codigoitem` em `atos_fitgapitem/Entity.xml` (e incluir nas views/forms se necessário), ampliar `atos_respondidopor` em `atos_NotificacaoFitGap/Entity.xml` e rodar `node PowerPlatform/scripts/generate-native-datasources.js`.
  - Implementar em `engineFormulas.js` as alçadas cumulativas, `fxCalcOpenBusinessHoursExpr`, a matriz de 7 eventos Push com recibo individual de leitura (`fxMarkPushInfoAsRead` / `fxMarkAllInfoPushesAsRead`), a regressão SDM direto para `Em Estimativa` e a normalização `RQ-1..RQ-N` / `RQ-k.1..RQ-k.M` + ordenação `(ReqOrder, ActivityOrder)` do Cronograma.

- [ ] **Step 4: Executar `build-native-canvas-app.js` e validar os testes da Task 1 (GREEN)**
  - Run: `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js; node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  - Expected: PASS nas validações de esquema e motor da Task 1.

- [ ] **Step 5: Commit parcial da Task 1 (com imagem ilustrativa)**
  - Gerar `docs/images/motor-push-sla-uteis-v410.png` (sem dados sensíveis) e commitar em português natural.

---

### Task 2: Cabeçalhos Desafogados (Hub em 2 Faixas + Orçamento Redistribuído) e Central Push Bipartida (Decisão vs. Informativo)

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/shell.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenPortfolio.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenLifecycle.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenNaturalSearch.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenOverview.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxMarkPushInfoAsRead`, `fxMarkAllInfoPushesAsRead`, `fxDispatchStagePushMatrix`, `OpenBizLabel` / `varOpenBizLabel` da Task 1.
- Produces:
  - `renderHubShell`: Faixa 1 (`Y = 0, Height = 46`) com Marca, 4 Abas, `lblUserPill` amplo (`Width >= 460`, `Size >= 8.5`) e `btnLogout`; Faixa 2 (`Y = 46, Height = 40`) com `lblHubStatus` amplo (`Width >= 720`) e botões espaçados (`>= 8px` de folga): `btnPushBell`, `btnHubPrivacy`, `btnHubRefresh`, `btnHubNewBudget`.
  - `renderWorkspaceShell`: mantém `0..108px` totais, desafogando a Faixa 1 (`Y = 0, Height = 40`: `btnBackHub`, marca, 3 pílulas de cenário, `lblUserPill` amplo `Width >= 440, Size >= 8.4` e `btnLogout`) e alocando na Faixa 2 (`Y = 40, Height = 34`) o código/nome/cliente do projeto à esquerda (`X = 14..910`) e os 5 botões operacionais (`Push`, `Modo Reunião`, `Atualizar`, `Exportar Word`, `Salvar`) com folga `>= 8px` à direita (`X = 922..1354`).
  - `renderPushCenterModal`: diferencia visualmente `ThisItem.RequerDecisao = "Sim"` (badge `"DECISÃO PENDENTE"`, `btnPushApprove` e `btnPushReject` visíveis) de `ThisItem.RequerDecisao <> "Sim"` (badge `"INFORMATIVO"`, `btnPushApprove` e `btnPushReject` ocultos, botão `${prefix}_btnPushMarkRead` `"✓ Marcar como lida"` visível), mais botão de cabeçalho `${prefix}_btnMarkAllInfoRead` (`"Limpar informativos"`).
  - Telas do Hub (`ScrPortfolio`, `ScrLifecycle`, `ScrNaturalSearch`, `ScrAdminUsers`) reposicionadas a partir de `Y = 96` cabendo integralmente até `Y <= 758`; `ScrPortfolio` e `ScrOverview` disparam `CRIACAO_ORCAMENTO` (informativo para Analista + Arquitetos) e `ATRIBUICAO_ESTIMATIVA` (informativo) e exibem `OpenBizLabel`.

- [ ] **Step 1: Escrever os testes falhos da Task 2 em `PowerPlatform/tests/nativeCanvasApp.test.js`**
  - Verificar que:
    1. Em todas as 4 telas do Hub e 6 telas do Orçamento, `${prefix}_lblUserPill` tem `Width >= 440` e `Size >= 8.4` (sem fontes `7.0` / `7.2` espremidas), e os botões de topo têm espaçamento horizontal `>= 8px` sem colisão (**Review Focus #5**).
    2. Todos os controles de topo e de corpo das 11 telas respeitam `X + Width <= 1366` e `Y + Height <= 768` (**Review Focus #5**).
    3. Em `renderPushCenterModal`, `${prefix}_btnPushApprove` e `${prefix}_btnPushReject` têm `Visible: =ThisItem.RequerDecisao = "Sim"`, enquanto `${prefix}_btnPushMarkRead` tem `Visible: =ThisItem.RequerDecisao <> "Sim"` (**Review Focus #3**).
    4. `s00_btnConfirmNew` (`ScrPortfolio`) e `s01_btnAssignEstimator` (`ScrOverview`) disparam notificações com `Requer decisão = "Não"` (informativas) para Analista/Arquitetos.

- [ ] **Step 2: Executar os testes para verificar a falha (RED)**
  - Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  - Expected: FAIL nas asserções de largura do cabeçalho, `Y >= 96` no Hub e controles de leitura da Central Push.

- [ ] **Step 3: Implementar `shell.js` e ajustes nas telas do Hub e `screenOverview.js`**
  - Atualizar `renderHubShell`, `renderWorkspaceShell` e `renderPushCenterModal` em `shell.js`.
  - Ajustar coordenadas `Y` e alturas das 4 telas do Hub (`screenPortfolio.js`, `screenLifecycle.js`, `screenNaturalSearch.js`, `screenAdminUsers.js`) para caber em `Y = 96..756`, e atualizar `screenPortfolio.js` / `screenOverview.js` para usar `fxDispatchStagePushMatrix` e `OpenBizLabel`.

- [ ] **Step 4: Gerar `.fx.yaml` e validar os testes da Task 2 (GREEN)**
  - Run: `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js; node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  - Expected: PASS em todos os testes de UI/UX, coordenadas e Central Push.

- [ ] **Step 5: Commit parcial da Task 2 (com imagem ilustrativa)**
  - Gerar `docs/images/cabecalho-desafogado-push-v410.png` e commitar em português natural.

---

### Task 3: Numeração `RQ-1` / `RQ-1.1..` + Reposicionamento nas Duas Grids (`ScrFitGap`) + Descrição/Ordem no Cronograma (`ScrSchedule` e Exportadores `.docx`/`.xlsx`)

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/screenFitGap.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenTeam.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenSchedule.js`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapEngine.js`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_SemantixDocxExporter.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`
- Test: `PowerPlatform/tests/fitGapEngine.test.js`

**Interfaces:**
- Consumes: `varMovingReqId`, `varMovingItemId`, `ItemOrder`, `ItemCode`, `ReqTitle`, `ReqItemsSummary`, `fxNormalizeAndSyncReqsOrder`, `fxNormalizeReqItemsOrder` da Task 1.
- Produces:
  - `ScrFitGap`:
    - Grid esquerda (`s02_galReqs`): código automático `RQ-1, RQ-2...`, setas `s02_btnReqUp` / `s02_btnReqDown` + botões `s02_btnReqMovePick` (`"⇅"`) e `s02_btnReqDropHere` (`"Soltar aqui"`), recalculando em cascata todos os códigos `RQ-k.m` da grid direita e o Cronograma.
    - Grid direita (`s02_galItems`): badge `s02_btnItemRqBadge` exibindo `ThisItem.ItemCode` (`RQ-1.1, RQ-1.2...`), setas `s02_btnItemUp` / `s02_btnItemDown` + `s02_btnItemMovePick` (`"⇅"`) e `s02_btnItemDropHere` (`"Soltar aqui"`), além de faixa `s02_cntMoveHintBar` com botão cancelar quando `varMovingReqId` ou `varMovingItemId` estiver ativo.
  - `ScrSchedule`: `s06_galSchedule` (`TemplateSize = 58`) exibindo `s06_lblRowActivity` (atividade) + `s06_lblRowReqScope` (`ThisItem.ReqTitle` + `ThisItem.ReqItemsSummary`) ordenado estritamente por `RQ-1, RQ-2, RQ-3...`.
  - `atos_FitGapEngine.js` & `atos_SemantixDocxExporter.js`: leitura/ordenação por `atos_ordem`, exibição de `RQ-k.m` nas tabelas Fit-Gap (`.docx` e `.xlsx`) e ordenação `(ReqOrder, ActivityOrder)` com escopo do requisito no Cronograma exportado.

- [ ] **Step 1: Escrever os testes falhos da Task 3 em `nativeCanvasApp.test.js` e `fitGapEngine.test.js`**
  - Verificar que:
    1. `ScrFitGap.fx.yaml` contém `s02_btnReqMovePick`, `s02_btnReqDropHere`, `s02_btnItemUp`, `s02_btnItemDown`, `s02_btnItemMovePick`, `s02_btnItemDropHere`, exibe `ThisItem.ItemCode` em `s02_btnItemRqBadge`, gera novos códigos no padrão `"RQ-" & Text(...)` e recalcula itens/estimativas/cronograma ao mover tanto no mesmo RQ quanto entre RQs diferentes (**Review Focus #2 e #4**).
    2. `ScrSchedule.fx.yaml` contém `s06_lblRowReqScope` exibindo `ThisItem.ReqTitle` e `ThisItem.ReqItemsSummary`, respeitando `Y + Height <= 768` (**Review Focus #5**).
    3. `atos_SemantixDocxExporter.js` (`createEstimationXlsxBytes` e `createTechnicalDocxBytes`) emite os códigos hierárquicos `RQ-1.1`, `RQ-1.2` na aba/tabela Fit-Gap e ordena o Cronograma por requisito.

- [ ] **Step 2: Executar os testes para verificar a falha (RED)**
  - Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\fitGapEngine.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  - Expected: FAIL pela ausência dos controles de movimentação da grid direita, `s06_lblRowReqScope` e numeração `RQ-1.1` nos exportadores.

- [ ] **Step 3: Implementar `screenFitGap.js`, `screenTeam.js`, `screenSchedule.js`, `atos_FitGapEngine.js` e `atos_SemantixDocxExporter.js`**
  - Implementar os controles `⇅` / `Soltar aqui` + `↑ / ↓` nas duas grids de `ScrFitGap` com renumeração em cascata e recálculo imediato do Cronograma.
  - Adicionar `s06_lblRowReqScope` em `ScrSchedule` ajustando larguras das colunas sem comprimir a trilha Gantt.
  - Atualizar `atos_FitGapEngine.js` e `atos_SemantixDocxExporter.js` para ordenar por `atos_ordem` e emitir `RQ-k.m` + descrição no Cronograma.

- [ ] **Step 4: Gerar `.fx.yaml` e executar toda a suíte de testes (GREEN)**
  - Run: `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js; node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\fitGapEngine.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\ganttSchedule.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\naturalSearchAndFunnel.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\proposalExport.test.js e:\AGravity\DynamicsFitGap\PowerPlatform\tests\scheduleAutomation.test.js`
  - Expected: 100% PASS (`0` falhas).

- [ ] **Step 5: Commit parcial da Task 3 (com imagem ilustrativa)**
  - Gerar `docs/images/hierarquia-rq-cronograma-v410.png` e commitar em português natural.

---

### Task 4: Empacotamento Oficial, Revisão Integral Multiagente, Publicação no `LabCE DEV` e Entrega no Git

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42.meta.xml`
- Modify: `README.md`
- Modify: `docs/wiki/02-Power-Platform-e-Canvas-Nativo.md`
- Create: `docs/images/canvas-nativo-v410-entrega.png`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp`
- Modify: `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`
- Modify: `PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`

**Interfaces:**
- Consumes: artefatos gerados nas Tasks 1, 2 e 3.
- Produces: pacotes `.msapp` e `.zip` (Unmanaged e Managed) atualizados, publicados e ativos no `LabCE DEV` (`https://labce.crm2.dynamics.com/`), documentação sanitizada e branch `main` sincronizada no GitHub.

- [ ] **Step 1: Atualizar `AppVersion` (`2026-12-28T04:00:00Z`), documentação sanitizada e reempacotar `.msapp` + `.zip`**
  - Atualizar `atos_fitgapnativo_b8f42.meta.xml`, `README.md`, `docs/wiki/02-Power-Platform-e-Canvas-Nativo.md` (zero dados confidenciais) e gerar `docs/images/canvas-nativo-v410-entrega.png`.
  - Run: `pac canvas pack --sources e:\AGravity\DynamicsFitGap\PowerPlatform\CanvasAppNativeSrc --msapp e:\AGravity\DynamicsFitGap\PowerPlatform\DynamicsFitGapStudio\src\CanvasApps\atos_fitgapnativo_b8f42_DocumentUri.msapp --overwrite` e `pac solution pack` para `Unmanaged` e `Managed`.

- [ ] **Step 2: Executar bateria completa de testes Power Platform + build `.NET 10` e auditoria `especialista-ui-ux` / `analista-testes-fitgap`**
  - Run: `node --test PowerPlatform/tests/*.test.js` e `dotnet build DynamicsFitGap.csproj --nologo -v minimal`.
  - Expected: `0` falhas nos testes Node, `0` erros/avisos no build `.NET 10` e aprovação sem ressalvas dos revisores.

- [ ] **Step 3: Importar e publicar a solução no `LabCE DEV`**
  - Run: `pac solution import --path e:\AGravity\DynamicsFitGap\PowerPlatform\artifacts\DynamicsFitGapStudio_unmanaged.zip --publish-changes --force-overwrite --activate-plugins`
  - Expected: `Solution Imported successfully.` e `Published All Customizations.`

- [ ] **Step 4: Commit final em português e push para `origin/main`**
  - Commitar todos os artefatos empacotados + imagens ilustrativas e executar `git push origin main`.
