# Semantix | Estimatix v5.2.0 — Integração Azure DevOps Boards Pós-Go Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Parametrizar a conexão corporativa com o Azure DevOps no módulo `Admin` e entregar na `Execução Pós-Go` a geração e sincronização idempotente de Boards e Work Items (`Epic` = Projeto, `Feature` = RQ, `User Story` = Item da RQ) com alocação nominal automática nos dois modelos de provisionamento (*Projeto Existente* e *Criar Novo Projeto*).

**Architecture:** Estendemos `atos_ParametroFitGap` (7 atributos de configuração global Azure DevOps) e `atos_Projeto` (`atos_adoboardurl` e `atos_adosyncmeta`) com atualização automática das `DefaultPublicViews` e `DataSources` do Canvas App Nativo, adicionamos a seção `2. Azure DevOps Boards` em `ScrAdminUsers` e a aba `4. Azure DevOps Board` em `ScrDeliveryExec`, e implementamos os WebResources dedicados `atos_AzureDevOpsBridge.html` + `atos_AzureDevOpsSync.js` consumindo OData v9.2 e Azure DevOps REST API v7.1 na solução `DynamicsFitGapStudio` (`v5.2.0.0`).

**Tech Stack:** Microsoft Power Apps Canvas Nativo (`.fx.yaml` / Power Fx), Microsoft Dataverse OData v9.2, Azure DevOps REST API v7.1 (`JSON Patch` / `Classification Nodes` / `Projects & Operations` / `Teams`), JavaScript ES2020, Node.js Test Runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-28-azure-devops-boards-sync-design.md`

## Global Constraints

- Resolução fixa `1366 x 768` em todas as 13 telas `.fx.yaml`, sem sobreposição (`X + Width <= Parent.Width`, `Y + Height <= Parent.Height`) e paleta Semantix AI (`#12042A`, `#25084A`, `#5A179A`, `#7F35FD`, `#7FF0FF`, `#FBFAFD`).
- `atos_DocxExportBridge.html` permanece intocado e abaixo de `15.360` bytes; os novos WebResources `atos_AzureDevOpsBridge.html` e `atos_AzureDevOpsSync.js` ficam abaixo de `2,5 MB` (alvo `< 45 KB` cada).
- **Segurança do `PAT` e Confidencialidade Financeira**: o campo `PAT` usa `TextMode.Password` por padrão em `ScrAdminUsers` e nunca é exibido fora do `Admin`; nenhum Work Item enviado ao Azure DevOps pode conter valores em `R$`, tarifas/hora, custos/hora, margens ou tributos.
- **Regras Estritas do Compilador Power Fx**: proibido `IfError(Table, Boolean)` (coerção `Void`), auto-referência `ClearCollect(colX, ... colX ...)`, colunas não declaradas em `App.OnStart`, colunas omitidas em `DefaultPublicView` (`SavedQueries/*.xml`), máscaras `"hh:nn"` / `"hhnn"` ou soma direta `Date + Time`.
- Zero menções aos 5 subagentes da sessão e zero jargão técnico de banco (`Dataverse`, `SQL`, `Oracle`, `atos_*`) em textos visíveis da UI.
- Manter exatamente 4 seções em todos os Card Forms (`ColorStrip`, `CardHeader`, `CardDetails`, `CardFooter`) e `<SolutionPluginAssemblies />` em `Customizations.xml`.
- Commits sempre em português humano e acompanhados de imagem ilustrativa sanitizada em `docs/images/*.png` (UTF-8 com acentuação correta e zero dados sensíveis).

## Review Focus

1. **Colunas novas retornando `Blank()` em tempo de execução por ausência na `DefaultPublicView`**: Com `DataflowAnalysisEnabled: true`, qualquer novo atributo em `atos_ParametroFitGap` ou `atos_Projeto` precisa estar presente também no `<fetchxml>` da `DefaultPublicView` (`SavedQueries/*.xml`), senão o Power Apps omite a coluna no `$select` automático (testado na Task 1).
2. **Vazamento de `R$`, tarifas ou margens nas descrições/campos dos Work Items do Azure DevOps**: Como desenvolvedores terceiros e equipe técnica acessam o Board do Azure DevOps, exportar qualquer cifra monetária ou tarifa horária viola confidencialidade comercial (testado na Task 3).
3. **Falha total da sincronização quando um e-mail alocado ainda não pertence à organização Azure DevOps ou quando o PAT só tem escopo `Work Items`**: A API retorna `400` em `System.AssignedTo` para usuários não licenciados no ADO e `401/403` ao criar `Team` se o PAT não incluir `Project and Team: Write`; o motor deve reenviar o card sem `System.AssignedTo` (registrando o nome/e-mail no HTML) e fazer fallback para o Board raiz sem abortar (testado na Task 3).
4. **Duplicação de cards, perda de vínculo ao mover item entre RQs ou exclusão destrutiva no re-sync**: Clicar novamente em `Gerar / Sincronizar` deve fazer `PATCH` nos IDs salvos em `atos_adosyncmeta`, reparentar itens que mudaram de `RQ` via `?expand=relations` e apenas aplicar a tag `"Escopo Removido Estimatix"` nos itens excluídos no Estimatix (testado na Task 3).
5. **Clonagem de orçamento herdando vínculo do Board anterior ou botão habilitado sem time alocado / por `AD05`**: `fxCloneBudget` deve limpar `atos_adoboardurl` e `atos_adosyncmeta`, e `s12_btnGenerateAdoBoard` deve exigir `fxCanEditPostGoExpr()` (bloqueando `Especialista AD05`), projeto em `Go` e `CountRows(Filter(colNominalAllocations, ...)) > 0` (testado nas Tasks 1 e 2).

---

### Task 1: Esquema Dataverse (`atos_ParametroFitGap` & `atos_Projeto`), `DefaultPublicViews`, `fxAdoBridgeUrlExpr()` e Seção `Azure DevOps Boards` em `Admin` (`ScrAdminUsers`)

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_ParametroFitGap/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_ParametroFitGap/SavedQueries/*.xml` (`DefaultPublicView`)
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/SavedQueries/{fa87df18-8e5a-48cf-88ef-7d867cab2ccb}.xml`
- Modify: `PowerPlatform/scripts/generate-native-datasources.js`
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `varAuthIsAdmin`, `varParamEnvBaseUrl`, `fxEnsureMasterDataInTenant()`, `fxRefreshUsersAndParams()`.
- Produces:
  - 7 atributos em `Parâmetros FitGap`: `atos_adoorgurl` (`'URL da Organização Azure DevOps'`), `atos_adopat` (`'Token PAT Azure DevOps'`), `atos_adomodopadrao` (`'Modo padrão Azure DevOps'`), `atos_adoprojetopadrao` (`'Projeto padrão Azure DevOps'`), `atos_adoprocesso` (`'Processo Azure DevOps'`), `atos_adomapeamentotipos` (`'Tipos de Work Item Azure DevOps'`), `atos_adoareabase` (`'Area Path base Azure DevOps'`).
  - 2 atributos em `Projetos`: `atos_adoboardurl` (`'URL do Board Azure DevOps'`, `nvarchar(500)`) e `atos_adosyncmeta` (`'Metadados Azure DevOps'`, `ntext`).
  - Helper `ADO_SYNC_BRIDGE_URL` e `fxAdoBridgeUrlExpr()` em `constants.js` apontando para `/WebResources/atos_AzureDevOpsBridge.html`.
  - Variáveis globais em `App.OnStart` e `fxRefreshUsersAndParams()`: `varAdminParamSection` (`"GERAL"`), `varShowAdoPatPlain` (`false`), `varParamAdoOrgUrl` (`""`), `varParamAdoPat` (`""`, carregada em memória apenas quando `varAuthIsAdmin`, senão `""`), `varParamHasAdoPat` (`false`, booleano indicando `!IsBlank(Trim(_pRec.'Token PAT Azure DevOps'))` para que telas pós-Go saibam se o PAT está configurado sem expor o segredo!), `varParamAdoDefaultMode` (`"PROJETO_EXISTENTE"`), `varParamAdoDefaultProject` (`""`), `varParamAdoProcess` (`"Agile"`), `varParamAdoWorkItemTypes` (`"Epic;Feature;User Story"`), `varParamAdoAreaBase` (`""`).
  - `ScrAdminUsers` (`s10_cntParamsTab`) com seletor `s10_btnParamSecGeneral` / `s10_btnParamSecAdo`, painel `s10_cntAdoParamsPanel`, `s10_txtAdoPat` mascarado (`TextMode.Password` quando `!varShowAdoPatPlain`), `s10_btnSaveAdoParams` e `s10_btnTestAdoConn` (`mode=test`).

- [ ] **Step 1: Escrever o teste de falha em `PowerPlatform/tests/nativeCanvasApp.test.js`**

Adicionar o subteste `v5.2.0 Task 1: Atributos Azure DevOps em Parâmetros FitGap e Projetos (com DefaultPublicViews), isolamento de varParamAdoPat, limpeza no clone e painel Admin Azure DevOps` verificando:
1. Os 7 novos atributos existem em `atos_ParametroFitGap/Entity.xml`, `DataSources/Parâmetros FitGap.json` e no `<fetchxml>` da `DefaultPublicView` de `atos_ParametroFitGap` (Review Focus #1).
2. `atos_adoboardurl` e `atos_adosyncmeta` existem em `atos_Projeto/Entity.xml`, `DataSources/Projetos.json` e na `DefaultPublicView` de `atos_Projeto`.
3. `fxCloneBudget` limpa `'URL do Board Azure DevOps': ""` e `'Metadados Azure DevOps': ""` (Review Focus #5).
4. `fxRefreshUsersAndParams` define `varParamHasAdoPat` booleano e só carrega `varParamAdoPat` quando `varAuthIsAdmin`.
5. `ScrAdminUsers.fx.yaml` contém `s10_btnParamSecGeneral`, `s10_btnParamSecAdo`, `s10_cntAdoParamsPanel`, `s10_txtAdoOrgUrl`, `s10_txtAdoPat` (`TextMode.Password`), `s10_btnToggleAdoPat`, `s10_ddAdoDefaultMode`, `s10_txtAdoDefaultProject`, `s10_ddAdoProcess`, `s10_txtAdoWorkItemTypes`, `s10_txtAdoAreaBase`, `s10_btnSaveAdoParams` e `s10_btnTestAdoConn` lançando `atos_AzureDevOpsBridge.html?data=` com `mode=test`, sem sobreposição em `1366 x 768` e zero `Patch(Projetos)`.

- [ ] **Step 2: Rodar o teste para confirmar falha (RED)**

Run: `node --test --test-name-pattern "v5.2.0 Task 1" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: FAIL (`atos_adoorgurl` / `s10_cntAdoParamsPanel` ausentes).

- [ ] **Step 3: Implementar o esquema Dataverse, `DefaultPublicViews`, DataSources, `constants.js`, `engineFormulas.js` e `screenAdminUsers.js`**

1. Adicionar os 7 atributos em `atos_ParametroFitGap/Entity.xml` + `<attribute name="..."/>` na `DefaultPublicView` de `atos_ParametroFitGap/SavedQueries/*.xml`.
2. Adicionar `atos_AdoBoardUrl` (`nvarchar(500)`) e `atos_AdoSyncMeta` (`ntext`, `MaxLength=100000`) em `atos_Projeto/Entity.xml` + `<attribute name="..."/>` em `atos_Projeto/SavedQueries/{fa87df18-8e5a-48cf-88ef-7d867cab2ccb}.xml`.
3. Atualizar `MIN_APP_VERSION = "2026-12-29T01:00:00Z"` em `generate-native-datasources.js` e rodar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\generate-native-datasources.js`.
4. Em `constants.js`: exportar `ADO_SYNC_BRIDGE_URL = "https://labce.crm2.dynamics.com/WebResources/atos_AzureDevOpsBridge.html"` e `fxAdoBridgeUrlExpr()`.
5. Em `engineFormulas.js`: declarar as variáveis `varAdminParamSection`, `varShowAdoPatPlain`, `varParamAdo*` e `varParamHasAdoPat` em `App.OnStart`, atualizar `fxEnsureMasterDataInTenant()` / `fxRefreshUsersAndParams()` / `fxLogoutSession()` (zerando `varParamAdoPat` e `varShowAdoPatPlain` no logout!), e garantir que `fxCloneBudget` limpe `'URL do Board Azure DevOps': ""` e `'Metadados Azure DevOps': ""` no registro clonado.
6. Em `screenAdminUsers.js`: adicionar os botões `s10_btnParamSecGeneral` / `s10_btnParamSecAdo` no cabeçalho `s10_rectParamsHdr` (reduzindo `s10_lblParamsHdrTitle.Width` para não colidir!), aplicar `Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"` nos controles atuais de `s10_cntParamsTab`, criar `s10_cntAdoParamsPanel` (`Visible: =varAdminParamSection = "ADO"`) com layout limpo em `1326 x 604`, `s10_btnSaveAdoParams` (persistindo os 7 atributos em `'Parâmetros FitGap'`) e `s10_btnTestAdoConn` (salvando os campos e abrindo `atos_AzureDevOpsBridge.html?data=mode%3Dtest`).
7. Executar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js` e `pac canvas pack --overwrite`.

- [ ] **Step 4: Rodar `nativeCanvasApp.test.js` para confirmar aprovação (GREEN)**

Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: PASS com `0` falhas.

- [ ] **Step 5: Gerar imagem ilustrativa UTF-8 e registrar commit da Task 1**

Gerar `docs/images/estimatix-admin-azure-devops-v520.png` (com UTF-8 BOM, acentuação correta e token mascarado `••••••••••••`) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Adiciona a parametrizacao corporativa do Azure DevOps Boards no modulo Admin com token mascarado (v5.2.0)"
```

---

### Task 2: Aba `4. Azure DevOps Board` na `Execução Pós-Go` (`ScrDeliveryExec`) com Seletor dos 2 Modelos, Prévia de Alocação e Guardas Pós-Go

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenDeliveryExec.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxAdoBridgeUrlExpr()`, `fxCanEditPostGoExpr()`, `varParamAdoOrgUrl`, `varParamHasAdoPat`, `varParamAdoDefaultMode`, `varParamAdoDefaultProject`, `colGoProjectsDelivery`, `colDeliveryReqs`, `colNominalAllocations`.
- Produces:
  - `AdoBoardUrl` e `AdoSyncSummary` (extraído com segurança de `atos_adosyncmeta` / `atos_adoboardurl`) em `colGoProjectsDelivery` e declarados em `App.OnStart`.
  - Aba `s12_btnSubAdo` (`"4. Azure DevOps Board"`, `varDeliveryActiveTab = "ADO_SYNC"`) em `s12_cntSubTabs` (`Width=956, Height=36`), preservando os textos exatos das 3 subabas existentes (`"1. Andamento por Requisito (RQ)"`, `"2. Time Nominal Alocado"`, `"3. Riscos, Decisões & Plano de Ação"`).
  - Container `s12_cntTabAdo` (`X=0, Y=132, Width=956, Height=528`) com:
    - Card de status + botão `s12_btnOpenAdoBoard` (`"Abrir Board no Azure DevOps"`, visível/habilitado quando `!IsBlank(Trim(_selGp.AdoBoardUrl))`);
    - Seletor `s12_ddProjAdoMode` suportando ambos os modelos (`"PROJETO_EXISTENTE"` e `"CRIAR_NOVO_PROJETO"`), campo `s12_txtProjAdoTarget` (default inteligente conforme o modo escolhido) e indicador `s12_lblAdoReadiness`;
    - Galeria `s12_galAdoPreview` mostrando cada `RQ` (`Feature`), suas `Horas Vendidas` e o profissional responsável resolvido;
    - Botão `s12_btnGenerateAdoBoard` (`"Gerar / Sincronizar Board no Azure DevOps"`) bloqueado para `Especialista AD05` (`fxCanEditPostGoExpr()`), exigindo projeto em `Go`, `CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0`, `!IsBlank(Trim(varParamAdoOrgUrl))` e `varParamHasAdoPat`, disparando `atos_AzureDevOpsBridge.html?data=` com `mode=sync&projectId=...&provMode=...&targetProject=...`.

- [ ] **Step 1: Escrever o teste de falha em `PowerPlatform/tests/nativeCanvasApp.test.js`**

Adicionar o subteste `v5.2.0 Task 2: Aba 4. Azure DevOps Board em ScrDeliveryExec com suporte aos 2 modelos, prévia de alocação, trava de time alocado/AD05 e atalho Abrir Board` verificando:
1. `App.fx.yaml` declara `AdoBoardUrl: ""` e `AdoSyncSummary: ""` em `colGoProjectsDelivery`.
2. `ScrDeliveryExec.fx.yaml` preserva os 3 botões existentes em `s12_cntSubTabs`, adiciona `s12_btnSubAdo` (`"4. Azure DevOps Board"`) sem sobreposição dentro de `956px`, e renderiza `s12_cntTabAdo` com `s12_btnOpenAdoBoard`, `s12_ddProjAdoMode`, `s12_txtProjAdoTarget`, `s12_lblAdoReadiness`, `s12_galAdoPreview` e `s12_btnGenerateAdoBoard`.
3. `s12_btnGenerateAdoBoard` exige `varAuthIsStrictArchitect` (`fxCanEditPostGoExpr()`), `CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0`, `varParamAdoOrgUrl` e `varParamHasAdoPat`, e lança `atos_AzureDevOpsBridge.html` com `mode=sync`, `projectId=`, `provMode=` (`PROJETO_EXISTENTE` / `CRIAR_NOVO_PROJETO`) e `targetProject=` (Review Focus #5).
4. Zero `varParamAdoPat` referenciada em `ScrDeliveryExec.fx.yaml` (segredo nunca exposto na tela de execução).

- [ ] **Step 2: Rodar o teste para confirmar falha (RED)**

Run: `node --test --test-name-pattern "v5.2.0 Task 2" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: FAIL (`s12_btnSubAdo` / `s12_cntTabAdo` ausentes).

- [ ] **Step 3: Implementar `colGoProjectsDelivery` (`AdoBoardUrl` / `AdoSyncSummary`) em `engineFormulas.js` e `s12_cntTabAdo` em `screenDeliveryExec.js`**

1. Em `engineFormulas.js`: adicionar `AdoBoardUrl: ""` e `AdoSyncSummary: ""` em `colGoProjectsDelivery` (`App.OnStart`) e popular em `fxRefreshCapacityAndKpis()` lendo `_gp.'URL do Board Azure DevOps'` e parseando resumo seguro de `_gp.'Metadados Azure DevOps'` (ex.: `"Epic #" & Text(_adoMeta.epicId) & " • " & Text(_adoMeta.syncedAt)`).
2. Em `screenDeliveryExec.js`:
   - Ajustar `s12_cntSubTabs` (`Width=956`) para acomodar os 4 botões com `Size = 7.5` sem colisão (`X=6 W=236`, `X=248 W=196`, `X=450 W=264`, `X=720 W=230` -> `720 + 230 = 950 <= 956`).
   - Adicionar `Reset(s12_ddProjAdoMode)` e `Reset(s12_txtProjAdoTarget)` em `buildResetWorkspaceControlsFx()`.
   - Implementar `renderAdoSyncTab()` (`s12_cntTabAdo`, `X=0, Y=132, Width=956, Height=528`) com card superior de status + `s12_btnOpenAdoBoard`, seletor dos 2 modelos (`s12_ddProjAdoMode`), `s12_txtProjAdoTarget`, `s12_lblAdoReadiness`, galeria `s12_galAdoPreview` e barra inferior com `s12_btnGenerateAdoBoard`.
3. Executar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js` e `pac canvas pack --overwrite`.

- [ ] **Step 4: Rodar `nativeCanvasApp.test.js` para confirmar aprovação (GREEN)**

Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: PASS com `0` falhas.

- [ ] **Step 5: Gerar imagem ilustrativa UTF-8 e registrar commit da Task 2**

Gerar `docs/images/estimatix-execucao-azure-devops-v520.png` (com UTF-8 BOM, ilustrando a aba `4. Azure DevOps Board` na `Execução Pós-Go` com prévia de RQs, responsáveis alocados e os 2 modelos, sem dados sensíveis) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Adiciona a aba Azure DevOps Board na Execucao Pos-Go com selecao dos dois modelos e previa de alocacao (v5.2.0)"
```

---

### Task 3: Ponte `atos_AzureDevOpsBridge.html` + Motor `atos_AzureDevOpsSync.js` (2 Modelos, Hierarquia `Epic/Feature/User Story`, Alocação Resiliente, Idempotência e Zero `R$`), `Solution.xml` (`v5.2.0.0`) e Empacotamento

**Files:**
- Create: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsBridge.html`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsBridge.html.data.xml`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsSync.js`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsSync.js.data.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Create: `PowerPlatform/tests/azureDevOpsSync.test.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: Query params `?data=mode%3Dtest` ou `?data=mode%3Dsync%26projectId%3D...%26provMode%3D...%26targetProject%3D...`; entidades OData v9.2 `atos_parametrofitgaps`, `atos_projetos`, `atos_requisitos`, `atos_fitgapitems`, `atos_estimativadeatividades`, `atos_taxadecomplexidades`, `atos_alocacaonominals`, `atos_usuariofitgaps`; Azure DevOps REST API v7.1.
- Produces:
  - `DynamicsFitGap.AzureDevOpsSync.normalizeOrgUrl(rawUrl)`
  - `DynamicsFitGap.AzureDevOpsSync.testConnection(xrm, fetchFn, overrides)`
  - `DynamicsFitGap.AzureDevOpsSync.syncProjectToAzureDevOps(xrm, fetchFn, options, onProgress)`
  - Registro completo na solução `DynamicsFitGapStudio` (`<Version>5.2.0.0</Version>`) e pacotes `DynamicsFitGapStudio_unmanaged.zip` + `DynamicsFitGapStudio_managed.zip`.

- [ ] **Step 1: Escrever a suíte completa de testes em `PowerPlatform/tests/azureDevOpsSync.test.js` e validações de empacotamento em `nativeCanvasApp.test.js`**

Criar `PowerPlatform/tests/azureDevOpsSync.test.js` cobrindo:
1. **`mode=test` (`testConnection`)**: normaliza `semantix` -> `https://dev.azure.com/semantix`, envia `Authorization: Basic ...`, lista processos (`Agile`, `Scrum`) e valida projeto padrão existente / inexistente.
2. **Modelo 1 (`PROJETO_EXISTENTE`) + Hierarquia Completa + Alocação Nominal**:
   - Cria sub-área via `_apis/wit/classificationnodes/areas`, cria/vincula `Team` + `teamfieldvalues` (e testa fallback gracioso quando `POST .../teams` retorna `403` — Review Focus #3!).
   - Cria `1 Epic` (`[AOD-500.26 • WBS: WBS-BR-500] Projeto CRM`), `Features` (`RQ-1`, `RQ-2` — incluindo `RQ-2` sem itens Fit-Gap gerando 1 `User Story` consolidada `RQ-2.1`) e `User Stories` (`RQ-1.1`, `RQ-1.2`) conectadas via `System.LinkTypes.Hierarchy-Reverse`.
   - Atribui `Epic` ao e-mail do PM alocado, `Feature` ao e-mail do `Responsável da Entrega` da RQ e `User Stories` ao dev/funcional alocado.
   - **Review Focus #2 (Zero Confidencialidade)**: varre todos os payloads JSON Patch enviados ao Azure DevOps garantindo **zero** `"R$"`, zero tarifas (`44.15`, `65.32`, `115.68`, `320.49`) e zero margens/impostos, além de confirmar que `StoryPoints` Agile não recebe horas brutas enquanto `Effort` recebe `SoldHours` (com retry automático caso o campo seja rejeitado pelo processo).
3. **Modelo 2 (`CRIAR_NOVO_PROJETO`)**:
   - Quando `GET _apis/projects/{name}` retorna `404`, busca `templateTypeId` do processo configurado em `_apis/process/processes`, chama `POST _apis/projects`, faz polling em `_apis/operations/{opId}` (`inProgress` -> `succeeded`) e provisiona `Epic` + `Features` + `User Stories`.
4. **Review Focus #3 (Fallback de `System.AssignedTo` para usuário sem licença no ADO)**:
   - Simular `400 Bad Request` (`TF401326` / identity unknown) ao enviar `/fields/System.AssignedTo` em uma `User Story`; confirmar que o sincronizador reexecuta automaticamente sem `System.AssignedTo`, registra o responsável no HTML `System.Description` e conclui com `warnings.length === 1`.
5. **Review Focus #4 (Re-sincronização Idempotente, Reparenting entre RQs e Tag em Item Removido)**:
   - Rodar `syncProjectToAzureDevOps` uma segunda vez usando o `atos_adosyncmeta` salvo:
     - Card inalterado recebe `PATCH` no ID existente (zero `POST` duplicado);
     - Item movido de `RQ-1` para `RQ-2` consulta `?expand=relations`, remove a relação antiga `/relations/0` e adiciona relação para a `Feature` da `RQ-2`;
     - Item excluído do Estimatix recebe `PATCH` adicionando `"Escopo Removido Estimatix"` em `System.Tags` sem ser apagado nem fechado;
     - Novo item `RQ-1.3` adicionado pós-Go é criado via `POST`.
6. **Execução VM de `atos_AzureDevOpsBridge.html`** (`mode=test` e `mode=sync`), e em `nativeCanvasApp.test.js` atualizar a asserção de versão da solução para `5.2.0.0` e validar presença de `atos_AzureDevOpsBridge.html` e `atos_AzureDevOpsSync.js` dentro dos pacotes `Unmanaged` e `Managed` (mantendo `atos_DocxExportBridge.html < 15.360` bytes).

- [ ] **Step 2: Rodar os testes para confirmar falha (RED)**

Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\azureDevOpsSync.test.js`
Expected: FAIL (`Cannot find module .../atos_AzureDevOpsSync.js`).

- [ ] **Step 3: Implementar `atos_AzureDevOpsSync.js`, `atos_AzureDevOpsBridge.html`, `.data.xml`, `Solution.xml` (`5.2.0.0`) e reempacotar tudo**

1. Criar `atos_AzureDevOpsSync.js` + `atos_AzureDevOpsSync.js.data.xml` (`WebResourceId = {a1b2c3d4-8888-4a7b-8c9d-0e1f2a3b4c08}`).
2. Criar `atos_AzureDevOpsBridge.html` + `atos_AzureDevOpsBridge.html.data.xml` (`WebResourceId = {a1b2c3d4-7777-4a7b-8c9d-0e1f2a3b4c07}`) com visual Semantix AI (`#12042A` / `#25084A` / `#7F35FD` / `#7FF0FF`), barra de progresso ao vivo, lista de etapas/avisos e botões diretos `Abrir Board no Azure DevOps` e `Abrir Epic`.
3. Registrar ambos `<RootComponent type="61" ... behavior="0" />` em `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml` e atualizar `<Version>5.2.0.0</Version>`.
4. Reempacotar `atos_fitgapnativo_b8f42_DocumentUri.msapp` (`pac canvas pack --overwrite`) e ambos os pacotes `DynamicsFitGapStudio_unmanaged.zip` e `DynamicsFitGapStudio_managed.zip` (`pac solution pack`).

- [ ] **Step 4: Executar toda a suíte Node.js e Desktop C# para confirmar 100% GREEN**

Run:
```powershell
$files = (Get-ChildItem e:\AGravity\DynamicsFitGap\PowerPlatform\tests\*.test.js).FullName; node --test $files
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'; $env:APPDATA="$env:TEMP\appdata"; dotnet run --project e:\AGravity\DynamicsFitGap\DynamicsFitGap.csproj --disable-build-servers -p:UseSharedCompilation=false -p:TargetPlatformDisplayName="Windows 7.0" -- --self-test
```
Expected: `0` falhas em todos os testes Node.js e `EXIT:0` nos autotestes C#.

- [ ] **Step 5: Gerar imagem ilustrativa UTF-8 e registrar commit da Task 3**

Gerar `docs/images/estimatix-azure-devops-bridge-v520.png` (com UTF-8 BOM, ilustrando a ponte de sincronização criando `Epic` -> `Features` -> `User Stories` com progresso concluído e zero dados sensíveis) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Implementa a ponte de sincronizacao com o Azure DevOps Boards criando Epic, Features e User Stories com alocacao automatica (v5.2.0)"
```
