# Semantix | Estimatix — Capacity Mensal, KPIs de Equipe, Execução Pós-Go e Rebranding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **PUBLICATION GATE:** Do NOT publish/import to `LabCE DEV` (`pac solution import`) or push to `origin/main` until the user explicitly authorizes publication (`"aguarde a publicacao"`). Atas `.docx` were explicitly removed from scope by the user so development runs uninterrupted now.

**Goal:** Evoluir a plataforma para **Semantix | Estimatix**, entregando planejamento mensal de *Capacity* com alocação nominal parcial e bloqueio de férias, KPIs de produtividade de analistas em horas úteis (`8h/dia`), gestão executiva pós-*Go* por `RQ` (avanço `%`, farol, time nominal, riscos, decisões e plano de ação) e rebranding corporativo completo em todas as plataformas.

**Architecture:** Implementa a **Abordagem A** sobre a base `v4.1.0` (`feat/v500-estimatix-capacity-execucao`), estendendo o esquema Dataverse de 12 para 14 tabelas relacionais (`atos_AlocacaoNominal`, `atos_FeriasAusencia`), adicionando duas telas Hub restritas (`ScrCapacityKpis` e `ScrDeliveryExec`) dentro do viewport estrito `1366 × 768`, endurecendo a trava pós-*Go* para `PM` / `Arquiteto` / `Admin` e aplicando o rebranding final **Semantix | Estimatix** no Canvas App Nativo, WebResources, Model-Driven, Windows Desktop `.NET 10` e documentação sanitizada.

**Tech Stack:** Microsoft Dataverse (Solution XML / OData v9.2), Power Apps Canvas App Nativo (`PowerFxV1` YAML), JavaScript ES2022 + OpenXML, C# / .NET 10 (`DynamicsFitGap.csproj` + `SelfTests.cs`), Node.js `node:test`.

**Spec:** `e:\AGravity\DynamicsFitGap\docs\superpowers\specs\2026-12-28-estimatix-capacity-kpis-execucao-atas-design.md`

## Global Constraints

- **Zero persona/subagent leakage in UI**: Nenhum dos 5 subagentes da sessão (`especialista-ui-ux`, `especialista-power-platform`, `especialista-csharp`, `analista-testes-fitgap`, `key-user-fitgap`) pode aparecer em `.fx.yaml`, WebResources ou C#.
- **Zero database jargon in user-facing UI**: Proibido exibir `"Dataverse"`, `"OData"`, `"Patch"` ou nomes lógicos `atos_*` em botões, rótulos ou mensagens.
- **Tecnologia fixa do Fit-Gap**: Sempre **Microsoft Dynamics 365 e Power Platform**.
- **Strict `1366 × 768` viewport & zero overlap**: Todo controle deve respeitar `X >= 0`, `Y >= 0`, `X + Width <= 1366`, `Y + Height <= 768`, sem sobreposição horizontal/vertical entre irmãos.
- **Power Fx & Dataverse safety**: `App.OnStart` 100% estático (zero chamadas de rede), zero cópia de registros preguiçosos (`ErrCopyDisallowedOnLazyRecord`), zero `Set`/`ClearCollect` dentro de `ForAll`, zero comentários de bloco (`/* ... */`), zero funções proibidas (`Char`, `Split`, `Match`), `ParserErrorCount=0, BindingErrorCount=0` em `pac canvas pack`.
- **Bridge size cap**: `atos_DocxExportBridge.html` deve permanecer estritamente `< 15.360` bytes.
- **Preserve internal logical names (`atos_*`)**: O rebranding para **Semantix | Estimatix** altera apenas nomes de exibição, títulos, cabeçalhos, documentos e wiki — nunca renomeia nomes lógicos `atos_*` nem `<UniqueName>DynamicsFitGapStudio</UniqueName>`.
- **Hold Publication**: Não executar `pac solution import` nem `git push` até autorização explícita do usuário.
- **Commits & Confidentiality**: Mensagens de commit sempre em português natural humano, acompanhadas de `docs/images/*.png` ilustrativas e zero tarifas/nomes confidenciais na documentação ou imagens.

## Review Focus

1. **Interseção mensal de alocação parcial + férias na virada de mês/ano**: Uma alocação `20/12/2026 → 20/01/2027` a `50%` com férias `05/01/2027 → 12/01/2027` deve contar em Janeiro apenas os dias úteis de `[01/01..20/01]` fora de feriados e fora das férias, descontando as férias tanto da `Capacidade Líquida` quanto das `Horas Alocadas` (zero horas alocadas durante férias).
2. **Exclusão de aprovadores puros (`CapacidadeBasePct = 0%`) do *Bench***: Contas executivas com `atos_capacidadebasepct = 0` (ex.: `SDM` puro ou `Admin` puro) não podem somar horas disponíveis falsas no card *Saldo Livre / Bench* nem distorcer o `% Ocupação` médio do time técnico.
3. **Distinção exata entre `Especialista AD05` e `Arquiteto ARC05/ARC06` após o `Go`**: `AD05` acessa e edita livremente `Capacity & KPIs` e `Execução Pós-Go` (`varCanAccessGovernanceAndDelivery = true`), porém nas abas do orçamento congelado após o `Go` (`fxCanEditActiveProjectExpr()`), **apenas `PM`, `ARQUITETO` estrito (`ARC05`/`ARC06` ou perfil explícito `ARQUITETO`) e `ADMIN`** podem editar (`AD05` sem perfil `PM`/`ARQUITETO`/`ADMIN` fica somente leitura no escopo pré-venda pós-`Go`).
4. **Divisão por zero no `% Geral Ponderado` do projeto em `Go`**: Quando um projeto em execução tiver `Sum(RQ.SoldHours) = 0`, `atos_percentualexecucao` deve calcular `Average(RQ.PctConcluido)` (ou `0` se sem RQs) sem gerar `NaN`/erro Power Fx.
5. **Preservação do teto `< 15.360` bytes de `atos_DocxExportBridge.html` no rebranding**: Ao renomear os títulos visuais para **Semantix | Estimatix** na Task 4, `Buffer.byteLength` de `atos_DocxExportBridge.html` deve continuar abaixo de `15.360` bytes.

---

### Task 1: Esquema Relacional Dataverse (14 Tabelas), RBAC Pós-Go e Motor de Capacity / KPIs / Execução

**Files:**
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_AlocacaoNominal/Entity.xml` (+ `SavedQueries/*.xml`, `FormXml/main/*.xml`, `FormXml/quick/*.xml`, `FormXml/card/*.xml`)
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_FeriasAusencia/Entity.xml` (+ `SavedQueries/*.xml`, `FormXml/main/*.xml`, `FormXml/quick/*.xml`, `FormXml/card/*.xml`)
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/atos_AlocacaoNominal.xml`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/atos_FeriasAusencia.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Requisito/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_UsuarioFitGap/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/atos_Projeto.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships/atos_UsuarioFitGap.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Relationships.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Modify: `PowerPlatform/scripts/generate-native-datasources.js`
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/scripts/master-data-seed.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxCalcOpenBusinessMinutesExpr(startDtExpr, endDtExpr)` e `fxFormatOpenBusinessMinutesExpr(bizMinExpr, isClosedExpr)` de `engineFormulas.js`.
- Produces:
  - 14 DataSources Dataverse sincronizados, incluindo `'Alocações Nominais'` (`atos_alocacaonominals`) e `'Férias e Ausências'` (`atos_feriasausencias`), mais novas colunas em `'Usuários FitGap'` (`'Capacidade base (%)'` / `atos_capacidadebasepct`), `'Projetos'` (`'Status da execução'`, `'Farol da execução'`, `'Início da execução'`, `'Término da execução'`, `'Percentual de execução'`, `'Notas da execução'`) e `'Requisitos'` (`'Percentual concluído'`, `'Status da entrega'`, `'Responsável pela entrega'`).
  - Variáveis RBAC em `engineFormulas.js`:
    - `varAuthIsStrictArchitect` (`Boolean`: perfil `ARQUITETO` explícito em `atos_perfisacesso` ou tier em `["ARC06", "ARC05"]`)
    - `varCanAccessGovernanceAndDelivery` (`Boolean`: `varAuthIsAdmin || varAuthIsPm || varAuthIsArchitect || varAuthIsSdm` — inclui `AD05`)
    - `fxCanEditActiveProjectExpr()`: em `Stage = "Go"`, verdadeiro **somente** para `varAuthIsAdmin || varAuthIsPm || varAuthIsStrictArchitect`; em `Stage = "No-Go"`, verdadeiro somente para `varAuthIsAdmin`.
  - Variáveis e coleções escalares em `engineFormulas.js`:
    - `varCapRefYear`, `varCapRefMonth`, `varCapTierFilter`, `varCapStatusFilter`, `varCapActiveTab`, `varShowAllocModal`, `varEditingAllocId`
    - `varSelectedDeliveryProjId`, `varDeliveryActiveTab`, `varDelivRisksText`, `varDelivDecisionsText`
    - `colTeamUsersCapacity`, `colNominalAllocations`, `colTeamVacations`, `colCapacityMonthlyGrid`, `colAnalystKpisGrid`, `colGoProjectsDelivery`, `colDeliveryReqs`, `colDeliveryActionPlan`
  - Funções Power Fx exportadas por `engineFormulas.js`:
    - `fxRefreshCapacityAndKpis()`
    - `fxRefreshDeliveryWorkspace(projIdExpr)`
    - `fxRecalcDeliveryWeightedPct()`

- [ ] **Step 1: Write the failing tests in `PowerPlatform/tests/nativeCanvasApp.test.js`**

Add test `"v5.0 Estimatix Task 1: 14 tabelas Dataverse, trava pós-Go restrita a PM/Arquiteto/Admin, CapacidadeBasePct e cálculo mensal de Capacity com férias"` asserting:
1. `DataSources` contém 14 tabelas incluindo `'Alocações Nominais'` e `'Férias e Ausências'`, além das novas colunas em `atos_UsuarioFitGap`, `atos_Projeto` e `atos_Requisito`.
2. `App.fx.yaml` declara `varAuthIsStrictArchitect`, `varCanAccessGovernanceAndDelivery` (incluindo `AD05`), e em `fxCanEditActiveProjectExpr()` bloqueia `ANALISTA`, `SDM` puro e `AD05` puro quando `varCommercialStage = "Go"`, liberando apenas `PM`, `ARQUITETO` estrito e `ADMIN`.
3. `fxRefreshCapacityAndKpis()` ignora do denominador de *Bench* usuários com `CapacidadeBasePct <= 0`, recorta alocações pela interseção `[MonthStart..MonthEnd]`, subtrai dias úteis de `colTeamVacations` + `colNationalHolidaysSeed` tanto das horas disponíveis quanto das horas alocadas no mês, e computa S1..S5.
4. `atos_tempoestimativamin` acumula minutos úteis (`fxCalcOpenBusinessMinutesExpr`, `8h/dia útil`) ao sair de `"Em Estimativa"`, `fxRecalcDeliveryWeightedPct()` protege contra `Sum(SoldHours) = 0`, e `ScrAdminUsers` expõe edição de `Capacidade base (%)` (`0..100`) dentro dos limites `1366 × 768`.

- [ ] **Step 2: Run test to verify RED**

Run: `node --test --test-name-pattern="v5.0 Estimatix Task 1" PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`14` tables and new RBAC/Capacity symbols missing).

- [ ] **Step 3: Create `atos_AlocacaoNominal` & `atos_FeriasAusencia`, extend `atos_Projeto`, `atos_Requisito` & `atos_UsuarioFitGap`, and update `generate-native-datasources.js`, `master-data-seed.js` & `screenAdminUsers.js`**

Mirror the exact XML metadata pattern of `atos_NotificacaoFitGap`, add `atos_usuariofitgap: ["atos_usuariofitgap"]` to `FALLBACK_LOOKUP_TARGETS`, set `atos_capacidadebasepct` defaults (`0` for pure `SDM`/`ADMIN`, `100` for technical/PM tiers), and add the `Capacidade base (%)` input to `s10_cntUsersTab` without sibling overlaps.

- [ ] **Step 4: Implement RBAC, post-`Go` edit lock, net-business-minutes estimation accumulation, and Capacity/Delivery memory helpers in `engineFormulas.js`**

Initialize all new variables and empty scalar collection schemas statically in `App.OnStart`, implement `fxRefreshCapacityAndKpis()`, `fxRefreshDeliveryWorkspace(projIdExpr)`, and `fxRecalcDeliveryWeightedPct()`, rebuild `.fx.yaml`, repack `.msapp` (`pac canvas pack`), and repack Unmanaged/Managed `.zip` solutions.

- [ ] **Step 5: Run all tests to verify GREEN and commit**

Run: `node --test PowerPlatform/tests/*.test.js`
Expected: PASS (`0` failures, `ParserErrorCount=0, BindingErrorCount=0`).
Generate sanitized `docs/images/estimatix-modelo-capacity-v500.png` and commit in Portuguese on `feat/v500-estimatix-capacity-execucao`.

---

### Task 2: Navegação Hub (6 Abas) e Módulo `ScrCapacityKpis` (Calendário Mensal, KPIs de Analistas e Férias)

**Files:**
- Create: `PowerPlatform/scripts/native-canvas/screenCapacityKpis.js`
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/scripts/native-canvas/shell.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenNaturalSearch.js`
- Modify: `PowerPlatform/scripts/build-native-canvas-app.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `varCanAccessGovernanceAndDelivery`, `varCapRefYear`, `varCapRefMonth`, `varCapTierFilter`, `varCapStatusFilter`, `varCapActiveTab`, `varShowAllocModal`, `varEditingAllocId`, `colTeamUsersCapacity`, `colNominalAllocations`, `colTeamVacations`, `colCapacityMonthlyGrid`, `colAnalystKpisGrid`, `colGoProjectsDelivery`, `fxRefreshCapacityAndKpis()` from Task 1.
- Produces:
  - `buildScrCapacityKpis()` in `PowerPlatform/scripts/native-canvas/screenCapacityKpis.js` (`ScrCapacityKpis`, prefix `s11`).
  - 6-tab `renderHubShell` in `shell.js` (`Orçamentos`, `Funil`, `Assistente IA`, `Capacity & KPIs`, `Execução Pós-Go`, `Admin`) inside `cntHubNav` (`X = 238, Width = 674`), `lblUserPill` (`X = 920, Width = 358`), `btnLogout` (`X = 1288, Width = 62`).

- [ ] **Step 1: Write the failing tests in `PowerPlatform/tests/nativeCanvasApp.test.js`**

Add test `"v5.0 Estimatix Task 2: Hub 6 abas sem sobreposição em 1366x768, tela ScrCapacityKpis (Calendário Mensal, KPIs Analistas e Férias) e intenções NLQ"` asserting:
1. `ScrCapacityKpis.fx.yaml` exists, enforces `varIsAuthenticated` + `varCanAccessGovernanceAndDelivery` guard on `OnVisible`, and satisfies `X + Width <= 1366`, `Y + Height <= 768` with zero sibling overlaps across Band 1 (`cntHubNav` 6 buttons + `lblUserPill` + `btnLogout`) and all 3 sub-tabs (`CALENDARIO`, `ANALISTAS`, `FERIAS`).
2. Sub-tab `CALENDARIO` renders month navigation (`◀` / `▶`), seniority & overload filters, the 4 executive KPI cards (`Capacidade Líquida`, `Horas Alocadas`, `Saldo Livre / Bench`, `Alertas de Sobrecarga`), S1..S5 weekly bars, and the nominal allocation modal (`10%..100%` + CRUD on `'Alocações Nominais'`).
3. Sub-tab `ANALISTAS` renders `Em Estimativa Agora`, `Entregues`, `Horas Totais Orçadas`, `Tempo Médio Útil de Estimativa`, `% Sem Regressão` e `Go / No-Go`, sub-tab `FERIAS` provides CRUD on `'Férias e Ausências'`, and `ScrNaturalSearch` answers `capacity`, `disponibilidade`, `sobrecarga` and `férias` queries gated on `varCanAccessGovernanceAndDelivery`.

- [ ] **Step 2: Run test to verify RED**

Run: `node --test --test-name-pattern="v5.0 Estimatix Task 2" PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`ScrCapacityKpis.fx.yaml` missing).

- [ ] **Step 3: Update `constants.js`, `shell.js`, `build-native-canvas-app.js`, and `screenNaturalSearch.js`, and implement `screenCapacityKpis.js`**

Register `ScrCapacityKpis` (`s11`, `hubKey: "capacity"`) and placeholder `ScrDeliveryExec` (`s12`, `hubKey: "delivery"`) in `constants.js` and `build-native-canvas-app.js`; update `renderHubShell` Band 1 coordinates in `shell.js` per Spec §4; implement `screenCapacityKpis.js` and NLQ intents in `screenNaturalSearch.js`; rebuild `.fx.yaml`, repack `.msapp`, and repack both `.zip` solutions.

- [ ] **Step 4: Run all tests to verify GREEN and commit**

Run: `node --test PowerPlatform/tests/*.test.js`
Expected: PASS (`0` failures, `ParserErrorCount=0, BindingErrorCount=0`).
Generate sanitized `docs/images/estimatix-calendario-capacity-v500.png` and commit in Portuguese.

---

### Task 3: Passagem de Bastão no `Go` e Módulo `ScrDeliveryExec` (`Execução Pós-Go`: Avanço por `RQ`, Time Nominal e Plano de Ação)

**Files:**
- Create: `PowerPlatform/scripts/native-canvas/screenDeliveryExec.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenOverview.js`
- Modify: `PowerPlatform/scripts/build-native-canvas-app.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `varCanAccessGovernanceAndDelivery`, `varSelectedDeliveryProjId`, `varDeliveryActiveTab`, `varDelivRisksText`, `varDelivDecisionsText`, `colGoProjectsDelivery`, `colDeliveryReqs`, `colNominalAllocations`, `colTeamVacations`, `colDeliveryActionPlan`, `fxRefreshDeliveryWorkspace(projIdExpr)`, `fxRecalcDeliveryWeightedPct()`, `fxRefreshCapacityAndKpis()` from Task 1.
- Produces:
  - `buildScrDeliveryExec()` in `PowerPlatform/scripts/native-canvas/screenDeliveryExec.js` (`ScrDeliveryExec`, prefix `s12`).
  - Direct handoff button `s01_btnOpenDeliveryAlloc` (`"Alocar Time Nominal & Abrir Execução"`) on `ScrOverview` when `varCommercialStage = "Go"`.

- [ ] **Step 1: Write the failing tests in `PowerPlatform/tests/nativeCanvasApp.test.js`**

Add test `"v5.0 Estimatix Task 3: Atalho Pós-Go em ScrOverview e módulo ScrDeliveryExec (Avanço ponderado por RQ, Time Nominal com alerta de conflito/férias e Riscos/Decisões/Plano de Ação)"` asserting:
1. `ScrOverview` keeps `Go` non-blocking (`PO Pendente` preserved), records `'Status da execução': "Aguardando Kickoff"` on `Go` transition, and renders `s01_btnOpenDeliveryAlloc` (`Visible: =varCommercialStage = "Go" && varCanAccessGovernanceAndDelivery`) navigating directly to `ScrDeliveryExec` with the active project selected, without any bounding-box overlap in `ScrOverview`.
2. `ScrDeliveryExec.fx.yaml` enforces `varIsAuthenticated` + `varCanAccessGovernanceAndDelivery` on `OnVisible`, stays strictly within `1366 × 768` with zero sibling overlaps, and renders the left `Go` project list (`colGoProjectsDelivery`) plus the 3 operational sub-tabs (`RQ_PROGRESS`, `TEAM_ALLOC`, `GOVERNANCE_NOTES`).
3. Sub-tab `RQ_PROGRESS` edits `'Percentual concluído'`, `'Status da entrega'` and `'Responsável pela entrega'` on `'Requisitos'` and persists weighted `'Percentual de execução'`, `'Status da execução'` and `'Farol da execução'` on `'Projetos'`.
4. Sub-tab `TEAM_ALLOC` manages `'Alocações Nominais'` for the selected project and displays live conflict/vacation warnings against `colTeamVacations` and `colCapacityMonthlyGrid`.
5. Sub-tab `GOVERNANCE_NOTES` edits and persists `Riscos e Impedimentos`, `Decisões Tomadas` and the structured `Plano de Ação` (`Item | Responsável | Prazo | Status`) in `'Notas da execução'` (`atos_notasexecucao`).

- [ ] **Step 2: Run test to verify RED**

Run: `node --test --test-name-pattern="v5.0 Estimatix Task 3" PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`s12_galDeliveryProjs` / `s01_btnOpenDeliveryAlloc` not implemented yet).

- [ ] **Step 3: Implement `screenDeliveryExec.js`, add `s01_btnOpenDeliveryAlloc` + `Aguardando Kickoff` stamp in `screenOverview.js`, and wire `buildScrDeliveryExec` in `build-native-canvas-app.js`**

Ensure all Dataverse mutations use scalar `Patch`/`RemoveIf` wrapped in `fxWithActionFeedback`, rebuild `.fx.yaml`, repack `.msapp`, and repack both `.zip` solutions.

- [ ] **Step 4: Run all tests to verify GREEN and commit**

Run: `node --test PowerPlatform/tests/*.test.js`
Expected: PASS (`0` failures, `ParserErrorCount=0, BindingErrorCount=0`).
Generate sanitized `docs/images/estimatix-execucao-pos-go-v500.png` and commit in Portuguese.

---

### Task 4: Rebranding Corporativo Global para `Semantix | Estimatix` e Fechamento Multiplataforma (Sem Publicar no `LabCE DEV`)

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/scripts/native-canvas/shell.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenLogin.js`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42.meta.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/AppModules/atos_DynamicsFitGapStudio/AppModule.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapStudio.html`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_DocxExportBridge.html`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_SemantixDocxExporter.js`
- Modify: `MainForm.cs`
- Modify: `ProposalWordExporter.cs`
- Modify: `SelfTests.cs`
- Modify: `README.md`
- Modify: `docs/wiki/Home.md`
- Modify: `docs/wiki/01-Arquitetura-e-Solucao.md`
- Modify: `docs/wiki/02-Power-Platform-e-Canvas-Nativo.md`
- Modify: `docs/wiki/03-Metodologia-FitGap-e-Calculos.md`
- Modify: `docs/wiki/04-Operacao-KeyUser-e-Governanca.md`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: All 13 screens, 14 Dataverse tables, WebResources, and C# `.NET 10` desktop sources.
- Produces: Multiplatform **Semantix | Estimatix** `v5.0.0` release candidate ready on `feat/v500-estimatix-capacity-execucao` (holding `LabCE DEV` publication and `git push` until user confirmation).

- [ ] **Step 1: Write the failing branding & closure tests in `PowerPlatform/tests/nativeCanvasApp.test.js` and `SelfTests.cs`**

Update any legacy tests asserting `"Semantix | FitGap Studio"` / `"Dynamics FitGap Studio"` in UI display strings and add test `"v5.0 Estimatix Task 4: Rebranding integral Semantix | Estimatix em todas as telas, WebResources, C#, Solution e Wiki sanitizada"` asserting:
1. All 13 `.fx.yaml` screens (`shell.js`, `screenLogin.js`), `atos_DocxExportBridge.html` (`< 15,360` bytes), `atos_FitGapStudio.html`, `atos_fitgapnativo_b8f42.meta.xml` `<DisplayName>`, `AppModule.xml` `<LocalizedName>`, `Solution.xml` `<LocalizedName>` (`Version 5.0.0.0`), and `MainForm.cs` display **`Semantix | Estimatix`** / **`Estimatix`**, with zero user-facing occurrences of `"FitGap Studio"`, while keeping `<UniqueName>DynamicsFitGapStudio</UniqueName>` and `atos_*` logical names intact.
2. `README.md` and `docs/wiki/*.md` reflect **Semantix | Estimatix** (`Capacity & KPIs`, `Execução Pós-Go`, `RQ-1.1`) with zero confidential hourly rates or personal names.

- [ ] **Step 2: Run tests to verify RED**

Run: `node --test --test-name-pattern="v5.0 Estimatix Task 4" PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`"FitGap Studio"` still present in UI headers and solution display names).

- [ ] **Step 3: Apply `Semantix | Estimatix` rebranding across Power Platform, C# `.NET 10`, and sanitized documentation**

Update all user-facing display labels, bump `<AppVersion>` in `atos_fitgapnativo_b8f42.meta.xml` (`2026-12-28T06:00:00Z`) and `<Version>` (`5.0.0.0`) in `Solution.xml`, rebuild `.fx.yaml`, repack `.msapp`, repack Unmanaged & Managed `.zip` solutions, verify `dotnet build e:\AGravity\DynamicsFitGap\DynamicsFitGap.csproj` (with `BypassSandbox: true` if Windows SDK lookup requires it), and generate sanitized `docs/images/semantix-estimatix-v500-entrega.png`.

- [ ] **Step 4: Run full Power Platform + .NET 10 verification suites and commit**

Run:
- `node --test PowerPlatform/tests/*.test.js`
- `dotnet build e:\AGravity\DynamicsFitGap\DynamicsFitGap.csproj`
Expected: `0` failures across all 6 Node.js test suites and `0` C# build errors.
Commit in natural human Portuguese on `feat/v500-estimatix-capacity-execucao` (do NOT publish to `LabCE DEV` and do NOT push until authorized by user).
