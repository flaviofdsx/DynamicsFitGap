# Segregação de Perfis (RBAC), Login Próprio, Caixas de Correio Portáveis, Validação Técnica, Anexos e Auto-Seed de Master Data — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar na versão `3.2.0` do `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`) login individual, administração de usuários multiperfil, **Notificações Push interativas filtradas estritamente por pessoa e etapa correspondente com resumo executivo/técnico completo e botões diretos de `Aprovar` / `Rejeitar`**, parametrização genérica e portável de contas/ambiente, abertura pelo PM com responsável (não-PM) e anexos de suporte, etapa `Em Validação Técnica` (`ARC06`/`ARC05`/`AD05`), cronômetro líquido de estimativa, anexos de `Go` (PO) / `No-Go` (E-mail) e pacote `.zip` importável com auto-provisionamento de Master Data em qualquer novo tenant.

**Architecture:** Quatro novas entidades Dataverse (`atos_usuariofitgap`, `atos_parametrofitgap`, `atos_anexoorcamento`, `atos_notificacaofitgap`) e nove colunas `StringType`/`Decimal` em `atos_projeto` sustentam autenticação multiperfil, fila auditável, anexos Base64 (via controle nativo `attachments` + download em `atos_DocxExportBridge.html`) e parametrização genérica de caixas de correio sem `ShowColumns(...)` nem dependência de `Memo` na carteira. Ao abrir o app em um tenant recém-instalado com tabelas vazias, a rotina `fxEnsureMasterDataInTenant()` provisiona automaticamente todos os Master Data básicos (`Taxas de Complexidade`, `Perfis Profissionais`, `Feriados`, `Parâmetros FitGap` e usuários iniciais `flavio.dantas@semantix.ai` / `fernando.guilhem@semantix.ai`).

**Tech Stack:** Power Apps Canvas Source (`FormatVersion: "0.30"`, Power Fx YAML), Microsoft Dataverse Solution XML (`v9.2`, Unmanaged & Managed `.zip`), Node.js (`node:test` automated suite, deterministic generators), Power Platform CLI (`pac canvas pack`, `pac solution pack`, `pac solution import`), HTML5/JS WebResource (`atos_DocxExportBridge.html`).

**Spec:** `docs/superpowers/specs/2026-12-27-rbac-login-validacao-anexos-design.md`

## Global Constraints

- **Zero Personas da Sessão na UI**: jamais exibir `especialista-ui-ux`, `especialista-power-platform`, `especialista-csharp`, `analista-testes-fitgap` ou `key-user-fitgap` em controles, listas ou textos do app.
- **Domínio Tecnológico Exclusivo**: requisitos e itens Fit-Gap sempre pertencem a Microsoft Dynamics 365 e Power Platform.
- **Zero Jargão de Banco na UI**: proibido exibir `"Dataverse"`, `"do Banco"`, `"OData"`, `"atos_*"`, `"OrgOwned"` ou `"FITGAP|"` em textos visíveis ao usuário.
- **Zero `ShowColumns` sobre Tabelas Dataverse e Zero Cópia de Lazy Record**: nunca envolver fontes Dataverse em `ShowColumns(...)` nem salvar registros brutos em `Set(...)` / coleções; projetar sempre campos escalares via `ForAll(Filter(...), { ... })` e usar `GUID` tipado para referências.
- **Limites Estritos**: `atos_DocxExportBridge.html < 15 KB`; cada WebResource `< 2,5 MB`; `ParserErrorCount === 0` e `BindingErrorCount === 0` no `.msapp`; 4 seções obrigatórias (`ColorStrip`, `CardHeader`, `CardDetails`, `CardFooter`) em todo Card Form XML.
- **Confidencialidade**: jamais gravar tarifas horárias reais, margens ou nomes reais de clientes em `README.md`, `docs/wiki/*.md` ou `docs/images/*.png`; todo commit em português natural acompanhado de imagem ilustrativa em `docs/images/*.png`.

## Review Focus

1. **Usuário Multiperfil (`PM;ANALISTA` ou `ADMIN;ARQUITETO`) na Lista de Responsáveis do PM**: um usuário que acumula `PM;ANALISTA` ou `ARQUITETO` deve aparecer na lista de responsáveis de estimativa; apenas quem possui **exclusivamente** `PM` (ou exclusivamente `SDM`, ou está `Inativo`) deve ficar fora de `colNonPmEstimators` (testado na Task 2).
2. **Tenant Novo Vazio na Primeira Abertura (Auto-Seed Idempotente de Master Data)**: quando `Taxas de Complexidade`, `Perfis Profissionais`, `Feriados`, `Parâmetros FitGap` ou `Usuários FitGap` têm `0` registros, `fxEnsureMasterDataInTenant()` deve popular todos sem duplicar em aberturas subsequentes (testado na Task 2).
3. **Bloqueio Efetivo do `ANALISTA` Puro para Avançar `Em Validação Técnica` → `Em Revisão SDM`**: um usuário apenas `ANALISTA` pode avançar `Em Estimativa` → `Em Validação Técnica`, mas o botão/fórmula de `Em Revisão SDM`, `Go` e `No-Go` deve bloquear a transição caso `!varCanApproveTechVal` / `!varCanDecideGoNoGo` (testado na Task 5).
4. **Pausa do Cronômetro Líquido na Devolução Técnica**: ao avançar para `Em Validação Técnica`, `atos_tempoestimativamin` soma apenas `(Now() - atos_inicioestimativaem)`; se o Arquiteto clicar em `"Devolver para Estimativa"`, `atos_inicioestimativaem` é redefinido para `Now()` sem zerar os minutos já acumulados (testado na Task 2 e Task 5).
5. **Portabilidade da URL de Download (`.docx`, `.xlsx` e Anexos) em Outro Tenant**: se `varParamEnvBaseUrl` estiver configurada pelo Administrador em outro tenant, todos os `Launch(...)` para `atos_DocxExportBridge.html` devem usar `varParamEnvBaseUrl` em vez de URL fixa do `labce` (testado na Task 3 e Task 4).

---

### Task 1: Esquema Dataverse (`12` Tabelas), Rastreamento em `atos_Projeto` e Gatekeeper de Metadados

**Files:**
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_UsuarioFitGap/Entity.xml` (+ `FormXml/{main,quick,card}/*.xml`, `SavedQueries/*.xml`, `RibbonDiff.xml`)
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_ParametroFitGap/Entity.xml` (+ `FormXml/{main,quick,card}/*.xml`, `SavedQueries/*.xml`, `RibbonDiff.xml`)
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_AnexoOrcamento/Entity.xml` (+ `FormXml/{main,quick,card}/*.xml`, `SavedQueries/*.xml`, `RibbonDiff.xml`)
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_NotificacaoFitGap/Entity.xml` (+ `FormXml/{main,quick,card}/*.xml`, `SavedQueries/*.xml`, `RibbonDiff.xml`)
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/SavedQueries/{fa87df18-8e5a-48cf-88ef-7d867cab2ccb}.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/atos_Projeto.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/{BusinessUnit,Owner,SystemUser,Team}.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Modify: `PowerPlatform/scripts/generate-native-datasources.js`
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Produces:
  - `12` descritores em `TABLE_SPECS` (`Projetos`, `Requisitos`, `FitGap Items`, `Estimativas de Atividade`, `Perfis Profissionais`, `Taxas de Complexidade`, `Feriados`, `Item de Cronogramas`, `Usuários FitGap` [`atos_usuariofitgap`/`atos_usuariofitgaps`], `Parâmetros FitGap` [`atos_parametrofitgap`/`atos_parametrofitgaps`], `Anexos do Orçamento` [`atos_anexoorcamento`/`atos_anexoorcamentos`], `Notificações FitGap` [`atos_notificacaofitgap`/`atos_notificacaofitgaps`]).
  - `SCREEN_DEFINITIONS` com `11` telas (`ScrLogin` prefixo `s09` como primeira tela + `ScrPortfolio`, `ScrOverview`, `ScrFitGap`, `ScrTeam`, `ScrSettings`, `ScrProposals`, `ScrSchedule`, `ScrLifecycle`, `ScrNaturalSearch`, `ScrAdminUsers` prefixo `s10`).
  - `LIFECYCLE_STAGES = ["Em Estimativa", "Em Validação Técnica", "Em Revisão SDM", "Enviada ao Cliente", "Go", "No-Go"]`, `ACCESS_ROLES`, `NATIONAL_HOLIDAYS_SEED` e helper `fxBridgeUrlExpr()` em `constants.js`.

- [ ] **Step 1: Atualizar e criar teste falhando (RED) para `12` tabelas, 9 colunas novas em `Projetos`, Card Forms com 4 seções e 6 etapas**

Em `PowerPlatform/tests/nativeCanvasApp.test.js`, adicionar teste `Task 1 v3.2.0: Solution defines 12 Dataverse tables, 9 tracking columns on Projetos, 4-section Card Forms, and 6 lifecycle stages` verificando `generateNativeDataSources().tables.length === 12`, mapeamentos exatos em `DataSources/{Usuários FitGap,Parâmetros FitGap,Anexos do Orçamento,Notificações FitGap,Projetos}.json`, relacionamentos `1:N` `atos_anexoorcamento_Projeto_atos_projeto` e `atos_notificacaofitgap_Projeto_atos_projeto`, e `pac solution pack` sem erros.

- [ ] **Step 2: Executar o teste para confirmar falha esperada (RED)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: FAIL indicando ausência das 4 novas tabelas / `tables.length !== 12`.

- [ ] **Step 3: Criar XMLs das 4 novas entidades, atualizar `atos_Projeto`, relacionamentos, `Solution.xml` (`3.2.0`), `generate-native-datasources.js` e `constants.js`**

Criar `atos_UsuarioFitGap`, `atos_ParametroFitGap`, `atos_AnexoOrcamento` e `atos_NotificacaoFitGap` seguindo a Seção 4 da Spec (com `FormXml/{main,quick,card}` contendo as 4 seções `ColorStrip`, `CardHeader`, `CardDetails`, `CardFooter`, `SavedQueries` incluindo todas as colunas customizadas na view padrão `querytype=0, isdefault=1` e `RibbonDiff.xml`). Adicionar as 9 colunas de rastreamento da Seção 4.5 em `atos_Projeto/Entity.xml` e `{fa87df18-8e5a-48cf-88ef-7d867cab2ccb}.xml`. Atualizar relacionamentos, `Solution.xml` (`<Version>3.2.0</Version>` + 4 `<RootComponent type="1">`), `generate-native-datasources.js` (e testes anteriores que assumiam `8` fixo para aceitar as `12` tabelas oficiais) e `constants.js`.

- [ ] **Step 4: Verificar compilação de datasources e empacotamento XML (GREEN)**

Run: `node PowerPlatform/scripts/generate-native-datasources.js && node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: PASS na validação de metadados e `Solution.xml` v3.2.0.

- [ ] **Step 5: Commit**

Commit em português com imagem ilustrativa atualizada em `docs/images/`.

---

### Task 2: Motor de Sessão/RBAC Multiperfil, Auto-Seed de Master Data em Novo Tenant, Fila de Notificações e Cronômetro Líquido (`engineFormulas.js`)

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `TABLE_SPECS` (12 tabelas), `OFFICIAL_PROFILES`, `DEFAULT_COMPLEXITY_RATES`, `NATIONAL_HOLIDAYS_SEED`, `LIFECYCLE_STAGES` de `constants.js`.
- Produces (exportadas por `engineFormulas.js`):
  - `fxEnsureMasterDataInTenant()`: popula idempotentemente `Taxas de Complexidade` (se vazia), `Perfis Profissionais` (se vazia), `Feriados` (se vazia), `Parâmetros FitGap` (`GLOBAL`, `FILA_APENAS`, se vazia) e `Usuários FitGap` (`Flavio Dantas` `flavio.dantas@semantix.ai` `ARC06` `ADMIN;ARQUITETO` + `Fernando Guilhem` `fernando.guilhem@semantix.ai` `SDM` `SDM`, se vazia).
  - `fxRefreshUsersAndParams()`: carrega `colFitGapUsers`, `colNonPmEstimators` (ativos onde `Perfis` não é exclusivamente `"PM"` nem exclusivamente `"SDM"`), e variáveis `varParam*`.
  - `fxLoginWithCredentials(emailExpr, passwordExpr)` e `fxLogoutSession()`: definem `varIsAuthenticated`, `varCurrentUser*` e permissões booleanas acumulativas (`"ADMIN" in _roles`, `"PM" in _roles`, `"ANALISTA" in _roles`, `"ARQUITETO" in _roles || Cargo in ["ARC06","ARC05","AD05"]`, `"SDM" in _roles`).
  - `fxEnqueueNotification(eventCodeExpr, rawEmailsExpr, rawNamesExpr, subjectExpr, messageExpr)`: respeita `varParamMailMode` (`FILA_APENAS` -> status `"Registrado na Fila (Envio Desligado)"`; `HOMOLOGACAO` -> redireciona destinatário efetivo para `varParamTestMailbox`; `PRODUCAO` -> destinatários reais) usando `varParamSenderMailbox` e gravando em `Notificações FitGap`.
  - `fxReloadProjectAttachments()`, `fxSaveAttachmentsFromControl(ctrlName, categoryLiteral)`, `fxTransitionStageWithGovernance(targetStageLiteral, extraNoteExpr)` (calculando tempo líquido acumulado `atos_tempoestimativamin` e data/hora automática de `Go`/`No-Go`).
  - `fxFormatElapsedMinutes(minExpr)`: formata minutos em `"Xd Yh Zm"` / `"Yh Zm"` / `"Zm"`.

- [ ] **Step 1: Escrever teste falhando (RED) para auto-seed de Master Data, filtro `colNonPmEstimators`, RBAC acumulativo, fila parametrizada e cronômetro líquido**

Adicionar teste em `PowerPlatform/tests/nativeCanvasApp.test.js` verificando todas as funções acima, incluindo os casos do `Review Focus` #1, #2 e #4, além de `StartScreen: =ScrLogin` em `App.fx.yaml`.

- [ ] **Step 2: Executar teste para confirmar falha (RED)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: FAIL (`fxEnsureMasterDataInTenant is not a function`).

- [ ] **Step 3: Implementar as rotinas em `engineFormulas.js` e atualizar `fxBuildPortfolioLive`, `fxLoadProjectAndRecalc` e `fxSaveCurrentProjectToDataverse`**

Estender `colPortfolioLive` e `fxLoadProjectAndRecalc` com `CreatedByPm`, `EstimatorName`, `EstimatorEmail`, `EstStartedIso`, `EstFinishedIso`, `EstElapsedMin`, `TechValidatedBy`, `DecisionTimestamp`, `DecisionAuthor`, preservando zero `ShowColumns` e zero cópia de lazy records.

- [ ] **Step 4: Executar suíte de testes (GREEN)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: PASS nas validações de `engineFormulas.js`.

- [ ] **Step 5: Commit**

Commit em português das fórmulas de RBAC, fila, cronômetro e auto-seed de Master Data.

---

### Task 3: Tela de Login (`ScrLogin`), Administração Multiperfil & Caixas de Correio Portáveis (`ScrAdminUsers`) e Shell Autenticado (`shell.js`)

**Files:**
- Create: `PowerPlatform/scripts/native-canvas/screenLogin.js`
- Create: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/scripts/native-canvas/shell.js`
- Modify: `PowerPlatform/scripts/build-native-canvas-app.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxEnsureMasterDataInTenant`, `fxRefreshUsersAndParams`, `fxLoginWithCredentials`, `fxLogoutSession` de `engineFormulas.js`; `fxBridgeUrlExpr` de `constants.js`.
- Produces:
  - `buildScrLogin()` (`ScrLogin.fx.yaml` com seletor rápido/busca de usuário + campos `s09_txtLoginEmail`, `s09_txtLoginPass`, botão `s09_btnLogin`, modal `s09_cntChangePassModal` e auto-seed em `OnVisible`).
  - `buildScrAdminUsers()` (`ScrAdminUsers.fx.yaml` com 3 abas: `USUARIOS` com 5 toggles multiperfil `ADMIN`/`PM`/`ANALISTA`/`ARQUITETO`/`SDM`, `PARAMETROS` com todas as caixas de correio genéricas + URL base do ambiente + botão `s10_btnRestoreMasterData`, e `AUDITORIA` listando `Notificações FitGap`).
  - Cabeçalhos de `renderHubShell` e `renderWorkspaceShell` com badge do usuário logado, botão `Sair`, aba `Administração` visível para `varAuthIsAdmin`, guarda `If(!varIsAuthenticated, Navigate(ScrLogin, ScreenTransition.None))` e URL dinâmica `varParamEnvBaseUrl` em `Launch(...)`.

- [ ] **Step 1: Escrever teste falhando (RED) para `ScrLogin`, `ScrAdminUsers` (3 abas + caixas genéricas + botão Master Data) e cabeçalho/guarda em `shell.js`**

Adicionar teste em `PowerPlatform/tests/nativeCanvasApp.test.js` cobrindo `ScrLogin`, `ScrAdminUsers` e `Review Focus` #5 (URL dinâmica `varParamEnvBaseUrl`).

- [ ] **Step 2: Executar teste para confirmar falha (RED)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: FAIL (`Cannot find module './native-canvas/screenLogin'`).

- [ ] **Step 3: Implementar `screenLogin.js`, `screenAdminUsers.js`, `shell.js` e registrar as 11 telas em `build-native-canvas-app.js`**

Garantir geometria estrita `1366 x 768`, paleta Semantix AI, zero jargão técnico e zero sobreposição de controles.

- [ ] **Step 4: Gerar telas, empacotar `.msapp` e executar testes (GREEN)**

Run: `node PowerPlatform/scripts/build-native-canvas-app.js && pac canvas pack --sources PowerPlatform/CanvasAppNativeSrc --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --overwrite && node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: PASS com `ParserErrorCount=0` e `BindingErrorCount=0`.

- [ ] **Step 5: Commit**

Commit em português das telas de Login, Administração de Usuários e Parametrização de Caixas de Correio.

---

### Task 4: Cadastro Inicial pelo PM com Responsável (Não-PM), Anexos de Suporte (`ScrPortfolio`, `ScrFitGap`) e Ponte de Download (`atos_DocxExportBridge.html`)

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_DocxExportBridge.html`
- Modify: `PowerPlatform/scripts/native-canvas/screenPortfolio.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenFitGap.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `colNonPmEstimators`, `colProjectAttachments`, `fxSaveAttachmentsFromControl`, `fxReloadProjectAttachments`, `fxEnqueueNotification`, `varCanCreateBudget`, `varCanEditEstimate`.
- Produces:
  - `atos_DocxExportBridge.html` (`< 15 KB`) com suporte a `mode=attachment&attachmentId=<guid>` baixando qualquer arquivo Base64 de `atos_anexoorcamentos(<guid>)`.
  - Modal `+ Novo Orçamento` em `ScrPortfolio` com `s00_ddNewEstimator` (`Items: =colNonPmEstimators`), controle nativo `s00_attNewPmFiles As attachments:`, gravação de `Criado por`, `Responsável pela estimativa`, `Início da estimativa em`, anexos `"Apoio PM"` e notificação `ATRIBUICAO_ESTIMATIVA`, além de exibição do responsável e tempo na linha da carteira.
  - Modal `Documentos de Apoio` em `ScrFitGap` (`s02_btnOpenSupportDocs`, `s02_cntSupportDocsModal`, `s02_galSupportDocs`, `s02_attSupportUpload`) com download em 1 clique e trava de leitura para `ANALISTA` fora de `Em Estimativa`.

- [ ] **Step 1: Escrever teste falhando (RED) para `mode=attachment` na ponte `< 15 KB`, abertura pelo PM com `s00_ddNewEstimator` + `s00_attNewPmFiles` e modal de anexos em `ScrFitGap`**

Adicionar teste em `PowerPlatform/tests/nativeCanvasApp.test.js`.

- [ ] **Step 2: Executar teste para confirmar falha (RED)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: FAIL (`s00_ddNewEstimator` / `mode=attachment` ausentes).

- [ ] **Step 3: Implementar `mode=attachment` em `atos_DocxExportBridge.html` e controles de responsável/anexos em `screenPortfolio.js` e `screenFitGap.js`**

Manter `atos_DocxExportBridge.html < 15 KB` e validar trava de permissão `varCanCreateBudget` / `varCanEditEstimate`.

- [ ] **Step 4: Regerar `.fx.yaml`, empacotar `.msapp` e rodar testes (GREEN)**

Run: `node PowerPlatform/scripts/build-native-canvas-app.js && pac canvas pack --sources PowerPlatform/CanvasAppNativeSrc --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --overwrite && node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: PASS (`0` falhas, `atos_DocxExportBridge.html < 15360` bytes).

- [ ] **Step 5: Commit**

Commit em português do fluxo de abertura pelo PM, seleção de responsável e anexos de suporte.

---

### Task 5: Fluxo de 6 Etapas, `Em Validação Técnica` (`ARC06`/`ARC05`/`AD05`), Devolução, Cronômetro e Anexos `Go` (PO) / `No-Go` (E-mail) (`ScrOverview`, `ScrLifecycle`, `ScrNaturalSearch`)

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/screenOverview.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenLifecycle.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenNaturalSearch.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenTeam.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenSettings.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenProposals.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenSchedule.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxTransitionStageWithGovernance`, `fxSaveAttachmentsFromControl`, `fxFormatElapsedMinutes`, `varCanSendToTechVal`, `varCanApproveTechVal`, `varCanDecideGoNoGo`, `varCanEditEstimate`.
- Produces:
  - Barra de 6 etapas em `ScrOverview` (`Em Estimativa`, `Em Validação Técnica`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go`, `No-Go`) + botão `"Devolver para Estimativa"` (`s01_btnReturnToEst`), exibição do Analista Responsável, Tempo de Elaboração e Validador Técnico, e blocos não-bloqueantes de upload/download de **PO (`s01_attGoPo`, `"PO (Go)"`)** e **E-mail (`s01_attNoGoEmail`, `"E-mail (No-Go)"`)** com data/hora automática.
  - Funil Executivo (`ScrLifecycle`) e Busca IA (`ScrNaturalSearch`) contemplando as 6 etapas + consultas sobre responsável, validação técnica e tempo de estimativa.
  - Trava visual de edição (`DisplayMode`) para `ANALISTA` puro quando o orçamento já saiu de `Em Estimativa` nas etapas 2 e 3 (`ScrTeam`, `ScrSettings`, `ScrProposals`, `ScrSchedule`).

- [ ] **Step 1: Escrever teste falhando (RED) para as 6 etapas, trava RBAC (`Review Focus` #3 e #4), devolução técnica, anexos PO/No-Go e funil/busca**

Adicionar teste em `PowerPlatform/tests/nativeCanvasApp.test.js`.

- [ ] **Step 2: Executar teste para confirmar falha (RED)**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`  
Expected: FAIL (`Em Validação Técnica` / `s01_attGoPo` / `s01_attNoGoEmail` ausentes).

- [ ] **Step 3: Implementar as 6 etapas, travas RBAC, devolução técnica e painéis de anexos `Go` (PO) / `No-Go` (E-mail)**

Garantir que o clique em `Go` / `No-Go` grave imediatamente `atos_etapacomercial`, `atos_datahoradecisao` e `atos_decididopor` sem bloquear e abra a aba `APROVACAO` exibindo o controle de anexo correspondente.

- [ ] **Step 4: Regerar `.fx.yaml`, empacotar `.msapp` e rodar toda a suíte de testes (GREEN)**

Run: `node PowerPlatform/scripts/build-native-canvas-app.js && pac canvas pack --sources PowerPlatform/CanvasAppNativeSrc --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --overwrite && node --test PowerPlatform/tests/*.test.js`  
Expected: PASS total (`0` falhas, `ParserErrorCount=0`, `BindingErrorCount=0`).

- [ ] **Step 5: Commit**

Commit em português do fluxo de 6 etapas, Validação Técnica, cronômetro e anexos PO / No-Go.

---

### Task 6: Pacotes Importáveis (`.zip` Unmanaged & Managed), Implantação no `LabCE DEV` e Carga Inicial dos 17 Usuários + `flavio.dantas@semantix.ai` + `fernando.guilhem@semantix.ai`

**Files:**
- Create: `PowerPlatform/scripts/seed-rbac-users.js` (script genérico parametrizável por variável de ambiente/CLI, sem custos horários hardcoded)
- Modify: `README.md` e `docs/wiki/02-Power-Platform-e-Canvas-Nativo.md` (documentação sanitizada de instalação em novo tenant, auto-seed de Master Data, perfis de acesso e parametrização de caixas de correio)
- Create/Update: `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip` e `PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`
- Create: `docs/images/canvas-nativo-rbac-login-v320.png`

**Interfaces:**
- Consumes: Todas as 12 entidades e o Canvas App `v3.2.0` compilado nas Tasks 1–5.
- Produces: Pacotes `.zip` prontos para importação em qualquer tenant (com auto-seed nativo de Master Data na abertura do app) + ambiente `LabCE DEV` publicado e populado com as 17 pessoas de `Perfis Profissionais` (`flavio.dantas@semantix.ai` como `ARC06` / `ADMIN;ARQUITETO`), `fernando.guilhem@semantix.ai` (`SDM`) e `Parâmetros FitGap` (`GLOBAL`, `FILA_APENAS`).

- [ ] **Step 1: Escrever teste de regressão final verificando integridade dos pacotes `.zip` Unmanaged e Managed, zero dados confidenciais nas docs e presença de todas as 12 tabelas e WebResources**

Adicionar asserção em `PowerPlatform/tests/nativeCanvasApp.test.js`.

- [ ] **Step 2: Empacotar Unmanaged + Managed (`pac solution pack --packagetype Both`), atualizar documentação sanitizada + imagem ilustrativa e executar todos os testes do repositório**

Run: `pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Both && node --test PowerPlatform/tests/*.test.js`  
Expected: Geração limpa de `DynamicsFitGapStudio.zip` (`DynamicsFitGapStudio_unmanaged.zip`) e `DynamicsFitGapStudio_managed.zip`, `0` falhas em todos os testes.

- [ ] **Step 3: Importar e publicar `v3.2.0` no `LabCE DEV` e executar `seed-rbac-users.js`**

Run: `pac solution import --path PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --publish-changes --force-overwrite` seguido de `node PowerPlatform/scripts/seed-rbac-users.js`  
Expected: `Published All Customizations.` + confirmação via API OData de `flavio.dantas@semantix.ai` (`ARC06`, `ADMIN;ARQUITETO`), `fernando.guilhem@semantix.ai` (`SDM`), demais pessoas de `Perfis Profissionais` e `Parâmetros FitGap` (`GLOBAL`).

- [ ] **Step 4: Commit final e push da branch `feat/rbac-login-validacao-anexos`**

Commit em português com imagem ilustrativa e `git push origin feat/rbac-login-validacao-anexos`.
