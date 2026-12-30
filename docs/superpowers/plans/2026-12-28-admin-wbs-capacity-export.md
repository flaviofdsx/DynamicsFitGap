# Semantix | Estimatix v5.1.0 — Catálogos no Admin, Código na Proposta Comercial, WBS Pós-Go e Exportação Mensal de Capacity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restringir os catálogos globais (`Perfis & Tarifas` e `Matriz de Complexidade`) ao módulo `Admin`, corrigir o preenchimento do código do projeto na Proposta Comercial (`.docx`) e entregar o campo interno `Código WBS` pós-Go com exportação mensal de Capacity (`.xlsx` multi-aba sem dados confidenciais) para timesheet.

**Architecture:** Evoluímos o gerador modular do Canvas App 100% Nativo (`PowerPlatform/scripts/native-canvas/*.js`), o modelo de dados Dataverse (`atos_Projeto/Entity.xml` -> `atos_codigowbs` + `generate-native-datasources.js`) e os WebResources compartilhados de exportação OpenXML (`atos_DocxExportBridge.html`, `atos_FitGapEngine.js`, `atos_SemantixDocxExporter.js`, mais paridade em `CommercialProposalDocxExporter.cs`), empacotando a solução `DynamicsFitGapStudio` na versão `5.1.0.0`.

**Tech Stack:** Microsoft Power Apps Canvas Nativo (`.fx.yaml` / Power Fx com checagem estrita de tipos), Microsoft Dataverse OData v9.2, JavaScript ES2020 OpenXML (`.docx` / `.xlsx`), C# / `.NET 10` (`CommercialProposalDocxExporter.cs` / `SelfTests.cs`), Node.js Test Runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-28-admin-wbs-capacity-export-design.md`

## Global Constraints

- Resolução fixa `1366 x 768` em todas as 13 telas `.fx.yaml`, sem sobreposição (`X + Width <= Parent.Width`, `Y + Height <= Parent.Height`) e paleta Semantix AI (`#12042A`, `#25084A`, `#5A179A`, `#7F35FD`, `#7FF0FF`, `#FBFAFD`).
- `atos_DocxExportBridge.html` deve permanecer estritamente abaixo de `15.360` bytes (`< 15 KB`) e todo WebResource abaixo de `2,5 MB`.
- **Confidencialidade Absoluta na Planilha de Capacity Mensal (`.xlsx`)**: zero colunas, células ou metadados com tarifas/hora, custos/hora, margens, tributos ou valores em `R$`.
- **Regras Estritas do Compilador Power Fx**: proibido `IfError(Table, Boolean)` (coerção `Void`), auto-referência `ClearCollect(colX, ... colX ...)`, colunas não declaradas em `App.OnStart`, máscaras `"hh:nn"` / `"hhnn"` ou aritmética direta `Date + Time`.
- Zero menções aos 5 subagentes da sessão (`especialista-ui-ux`, `especialista-power-platform`, `especialista-csharp`, `analista-testes-fitgap`, `key-user-fitgap`) e zero jargão técnico de banco (`Dataverse`, `SQL`, `Oracle`, `atos_*`) em rótulos visíveis da UI.
- Manter exatamente 4 seções em todos os Card Forms (`ColorStrip`, `CardHeader`, `CardDetails`, `CardFooter`) e `<SolutionPluginAssemblies />` em `Customizations.xml`.
- Commits sempre em português humano e acompanhados de imagem ilustrativa sanitizada em `docs/images/*.png`.

## Review Focus

1. **Sobrescrita do código do projeto pelo Word via `<w:dataBinding>`**: Mesmo alterando `<w:t>` em `word/document.xml`, se `<cp:category>` em `docProps/core.xml` continuar `"AODXXXX.ANO – Nome do Projeto"` ou `<w:dataBinding>` permanecer ativo dentro de `<w:sdtPr>`, o Word reverte a capa e a Carta de Aceite ao abrir (testado na Task 3).
2. **Vazamento de tarifas/valores na exportação mensal de Capacity (`.xlsx`)**: Como o arquivo é enviado a todos os funcionários para timesheet, qualquer ocorrência de `"R$"`, `custoporhora`, `valordevendaporhora`, `margem` ou horas totais multi-mês não recortadas para a competência `[inícioMês, fimMês]` invalida a entrega (testado na Task 3, incluindo linha `"SEM ALOCAÇÃO NO MÊS"` para colaboradores ativos sem projeto no mês).
3. **Corrupção silenciosa de snapshot histórico ao editar catálogos em `Admin`**: Como `ScrPortfolio.OnVisible` pré-carrega o primeiro orçamento em `varCurrentProjectId`, salvar perfis/taxas em `ScrAdminUsers` jamais pode chamar `fxSaveCurrentProjectToDataverse()` / `Patch(Projetos, ...)`, recalculando em memória apenas se `varStage = "Em Estimativa"` (testado na Task 1).
4. **Falha silenciosa de compilação Power Fx (`Void` / schema de `WbsCode`)**: Esquecer `WbsCode: ""` na inicialização de `colPortfolioLive`, `colGoProjectsDelivery` ou `colNominalAllocations` em `App.OnStart`, ou introduzir `IfError(ClearCollect(...), false)`, transforma regras inteiras de tela em no-op no servidor Power Apps (testado nas Tasks 1 e 2).
5. **Estouro de `15.360` bytes em `atos_DocxExportBridge.html` e edição indevida pós-Go por `AD05`**: `atos_DocxExportBridge.html` está hoje com `15.242` bytes (precisa compactar CSS/espaços ao incluir `mode=capacity`), e `ScrDeliveryExec` precisa bloquear escrita por `varCanEditPostGo` para manter `Especialista AD05` em leitura enquanto permite a `PM`, `Arquiteto` estrito e `Admin` editar pós-Go e ao `SDM` salvar `WBS`/decisão em `ScrOverview` (testado nas Tasks 2 e 3).

---

### Task 1: Migração de `Perfis & Tarifas` e `Matriz de Complexidade` para `Admin` (`ScrAdminUsers`), Limpeza da Etapa 2 (`ScrSettings` / `shell.js`) e Guarda em `ScrNaturalSearch`

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/shell.js:1580-1645`
- Modify: `PowerPlatform/scripts/native-canvas/screenSettings.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenNaturalSearch.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js:730-750,955-1038,1210-1230,1460-1475`

**Interfaces:**
- Consumes: `fxRefreshMasterCatalogs()`, `fxReloadProjectEstimates()`, `fxRecalculateMemory()`, `varAuthIsAdmin`, `varPrivacyMode`, `colOfficialProfiles`, `colDefaultComplexityRates`, `colEffectiveRates`, `colMasterProfiles`, `colEffectiveProfiles`.
- Produces:
  - `ScrAdminUsers.fx.yaml` com 5 subabas (`USUARIOS`, `PERFIS`, `COMPLEXIDADE`, `PARAMETROS`, `AUDITORIA`), galerias `s10_galProfiles` e `s10_galRates`, zero chamadas `Patch(Projetos, ...)`, e recálculo em memória restrito a `!IsBlank(varCurrentProjectId) && Coalesce(varStage, "Em Estimativa") = "Em Estimativa"`.
  - `renderStep2SegmentedBar(prefix, activeCode)` em `shell.js` com exatamente 3 botões (`Alocação por Requisito`, `Premissas Financeiras & Atividades`, `Calendário de Feriados`) e `ScrSettings.fx.yaml` contendo apenas `FIN` e `HOL` (normalizando `varSettingsTab` para `"FIN"` se `!(varSettingsTab in ["FIN", "HOL"])`).
  - `ScrNaturalSearch.fx.yaml` exibindo o chip `"Tabela oficial de custos ARC/AD/PM"` com `Visible: =varAuthIsAdmin && !varPrivacyMode` e bloqueando `_isCostIntent` para não-administradores (`!varAuthIsAdmin`).

- [ ] **Step 1: Escrever o teste de regressão/falha em `PowerPlatform/tests/nativeCanvasApp.test.js` e ajustar as asserções antigas da Etapa 2**

Atualizar o mapa de galerias na linha ~735 (`s04_galProfiles` / `s04_galRates` -> `s10_galProfiles: 1` / `s10_galRates: 1`), atualizar as asserções das linhas ~955–1038 e ~1215–1228 para validar que `ScrSettings` possui apenas `FIN` e `HOL` (`scrSettingsProjectPatches.length >= 1`), e adicionar o subteste `v5.1.0 Task 1: Perfis & Tarifas e Matriz de Complexidade exclusivos em ScrAdminUsers (sem Patch em Projetos) e guarda varAuthIsAdmin em ScrNaturalSearch`:

```js
test("v5.1.0 Task 1: Perfis & Tarifas e Matriz de Complexidade exclusivos em ScrAdminUsers (sem Patch em Projetos) e guarda varAuthIsAdmin em ScrNaturalSearch", () => {
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrAdmin = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    const scrNlq = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");

    // 1. Step 2 bar and ScrSettings no longer expose PROF or COMP
    for (const fx of [scrSettings, scrTeam]) {
        assert.ok(!fx.includes("_btnSegProf"), "Step 2 bar must not render Perfis & Tarifas button");
        assert.ok(!fx.includes("_btnSegComp"), "Step 2 bar must not render Matriz de Complexidade button");
    }
    assert.ok(!scrSettings.includes("s04_cntProf"), "ScrSettings must not contain s04_cntProf");
    assert.ok(!scrSettings.includes("s04_cntComp"), "ScrSettings must not contain s04_cntComp");

    // 2. ScrAdminUsers hosts all 5 subtabs + s10_galProfiles + s10_galRates + zero Patch(Projetos)
    for (const adminCtrl of [
        "s10_btnTabUsers As button:",
        "s10_btnTabProfiles As button:",
        "s10_btnTabComplexity As button:",
        "s10_btnTabParams As button:",
        "s10_btnTabAudit As button:",
        "s10_galProfiles As gallery.galleryVertical:",
        "s10_galRates As gallery.galleryVertical:",
        "\"Restaurar Perfis Oficiais\"",
        "\"Restaurar Matriz Padrão\""
    ]) {
        assert.ok(scrAdmin.includes(adminCtrl), `ScrAdminUsers must include ${adminCtrl}`);
    }
    assert.ok(!/Patch\(\s*Projetos\b/.test(scrAdmin), "Review Focus #3: ScrAdminUsers catalog edits must NEVER Patch(Projetos) or overwrite saved budget snapshots");
    assert.ok(scrAdmin.includes('Coalesce(varStage, "Em Estimativa") = "Em Estimativa"'), "ScrAdminUsers must only refresh in-memory project calc when active project is in Em Estimativa");

    // 3. ScrNaturalSearch restricts corporate tariff table chip and _isCostIntent to varAuthIsAdmin
    assert.ok(scrNlq.includes("varAuthIsAdmin"), "ScrNaturalSearch must gate corporate tariff table by varAuthIsAdmin");
});
```

- [ ] **Step 2: Rodar o teste para confirmar falha (RED)**

Run: `node --test --test-name-pattern "v5.1.0 Task 1" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: FAIL (`Step 2 bar must not render Perfis & Tarifas button` / `ScrAdminUsers must include s10_btnTabProfiles`).

- [ ] **Step 3: Implementar a migração em `shell.js`, `screenSettings.js`, `screenAdminUsers.js` e `screenNaturalSearch.js` e regerar `.fx.yaml`**

1. Em `PowerPlatform/scripts/native-canvas/shell.js` (`renderStep2SegmentedBar`): manter apenas os 3 botões (`Alocação por Requisito` em `X=8, Width=424`, `Premissas Financeiras & Atividades` em `X=442, Width=442`, `Calendário de Feriados` em `X=894, Width=424`).
2. Em `PowerPlatform/scripts/native-canvas/screenSettings.js`: remover `s04_cntProf`, `s04_cntComp`, seus handlers (`syncOfficialProfilesFx`, `addProfileFx`, `saveProfileRowFx`, `seedDefaultRatesFx`, `saveRateRowFx`) e resets (`s04_ddCompCat`, `s04_txtNewProf*`), adicionando `If(!(varSettingsTab in ["FIN", "HOL"]), Set(varSettingsTab, "FIN"))` em `extraResetFx`.
3. Em `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`:
   - Reorganizar `s10_cntAdminSubtabs` (`Width=1326`) com os 5 botões sem sobreposição (`s10_btnTabUsers`, `s10_btnTabProfiles`, `s10_btnTabComplexity`, `s10_btnTabParams`, `s10_btnTabAudit`) + `s10_lblAdminFeedback`.
   - Adicionar `s10_cntProfilesTab` (`Visible: =varAdminTab = "PERFIS"`, `X=20, Y=150, Width=1326, Height=604`) com `s10_cntProfBar` (`s10_txtNewProfName`, `s10_txtNewProfCost`, `s10_txtNewProfSale`, `s10_txtNewProfCap`, máscaras `varPrivacyMode`, `s10_btnAddProfile`, `s10_btnSyncOfficialProfs`) e `s10_galProfiles` (`s10_txtProfRowName`, `s10_txtProfRowCost`, `s10_txtProfRowSale`, `s10_txtProfRowCap`, `s10_btnSaveProfRow`), garantindo `'Capacidade paralela': Max(1, ...)`, **sem** `fxSaveCurrentProjectToDataverse()`, e recalculando em memória apenas se `!IsBlank(varCurrentProjectId) && Coalesce(varStage, "Em Estimativa") = "Em Estimativa"`.
   - Adicionar `s10_cntComplexityTab` (`Visible: =varAdminTab = "COMPLEXIDADE"`, `X=20, Y=150, Width=1326, Height=604`) com `s10_ddCompCat`, `s10_btnSyncDefaultRates` (`"Restaurar Matriz Padrão"`) e `s10_galRates` (`s10_txtRateRowOpt`, `s10_txtRateRowPess`, `s10_btnSaveRateRow` `"Salvar Taxa"`), mantendo o upsert `Coalesce(LookUp('Taxas de Complexidade', Categoria = ... && Complexidade = ...), Defaults('Taxas de Complexidade'))` sem `Proprietário`/`ownerid` e sem `Patch(Projetos, ...)`.
4. Em `PowerPlatform/scripts/native-canvas/screenNaturalSearch.js`: no chip `"Tabela oficial de custos ARC/AD/PM"`, definir `Visible: =varAuthIsAdmin && !varPrivacyMode`; em `_isCostIntent`, se `!varAuthIsAdmin`, retornar mensagem amigável `"A consulta à tabela corporativa de tarifas ARC/AD/PM é restrita ao perfil Administrador."` e `Clear(colNlqRows)`.
5. Executar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js` e reempacotar `atos_fitgapnativo_b8f42_DocumentUri.msapp` (`pac canvas pack --sources e:\AGravity\DynamicsFitGap\PowerPlatform\CanvasAppNativeSrc --msapp e:\AGravity\DynamicsFitGap\PowerPlatform\DynamicsFitGapStudio\src\CanvasApps\atos_fitgapnativo_b8f42_DocumentUri.msapp --overwrite`).

- [ ] **Step 4: Rodar os testes para confirmar aprovação (GREEN)**

Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: PASS com `0` falhas (incluindo o verificador Power Fx do Teste #65).

- [ ] **Step 5: Gerar imagem ilustrativa e realizar commit da Task 1**

Gerar `docs/images/estimatix-admin-catalogos-v510.png` (ilustrando as 5 abas do módulo `Admin` sem tarifas reais) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Move Perfis e Tarifas e Matriz de Complexidade para o modulo Admin com protecao de snapshots (v5.1.0)"
```

---

### Task 2: Coluna `Código WBS` (`atos_codigowbs`) em `atos_Projeto`, Motor Power Fx, Governança Pós-Go (`ScrOverview` / `ScrDeliveryExec`) e Botão de Exportação em `ScrCapacityKpis`

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/FormXml/main/{5e6f8470-a505-4430-9f5c-08b22e307d34}.xml` (se aplicável, mantendo Card Forms intactos com 4 seções)
- Modify: `PowerPlatform/scripts/generate-native-datasources.js`
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenOverview.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenDeliveryExec.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenCapacityKpis.js`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxBridgeUrlExpr()`, `fxCanEditActiveProjectExpr()`, `varAuthIsAdmin`, `varAuthIsPm`, `varAuthIsStrictArchitect`, `varAuthIsSdm`, `varCanDecideGoNoGo`.
- Produces:
  - Coluna Dataverse `atos_codigowbs` (`'Código WBS'`, `nvarchar(100)`) em `Projetos` (`atos_projeto`) e metadados regenerados em `PowerPlatform/CanvasAppNativeSrc/DataSources/Projetos.json` + `pkgs/TableDefinitions/Projetos.json`.
  - Helper `fxCanEditPostGoExpr()` em `constants.js`: `(Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false))`.
  - Variável global `varWbsCode` e campo `WbsCode` em `colPortfolioLive`, `colGoProjectsDelivery` e `colNominalAllocations`, além de `ProjectsSummary` com `[WBS: ...]`.
  - Controles `s01_txtWbsCode` + `s01_btnSaveWbs` em `ScrOverview`, `s12_txtExecWbs` + travas `fxCanEditPostGoExpr()` em `ScrDeliveryExec`, e `s11_btnExportCapXlsx` (`mode=capacity&year=...&month=...`) em `ScrCapacityKpis`.

- [ ] **Step 1: Escrever o teste de falha em `PowerPlatform/tests/nativeCanvasApp.test.js`**

Adicionar o subteste `v5.1.0 Task 2: Coluna atos_codigowbs (Código WBS), propagação em colPortfolioLive/colGoProjectsDelivery/colNominalAllocations, trava pós-Go AD05 e botão Exportar Capacity (.xlsx)` verificando:
1. `atos_Projeto/Entity.xml` e `DataSources/Projetos.json` declaram `atos_codigowbs` -> `'Código WBS'`.
2. `App.fx.yaml` inicializa `Set(varWbsCode, "")` e declara `WbsCode: ""` nos schemas iniciais de `colPortfolioLive`, `colGoProjectsDelivery` e `colNominalAllocations` (Review Focus #4).
3. `fxCloneBudget` reseta `Set(varWbsCode, "")` para não clonar WBS antiga em novo orçamento.
4. `ScrOverview.fx.yaml` declara `s01_txtWbsCode` e `s01_btnSaveWbs` habilitados em `Go` (ou na transição `Go` para `ADMIN/PM/ARQUITETO estrito/SDM`) e bloqueados em `No-Go` para não-Admin, persistindo `'Código WBS'` e JSON.
5. `ScrDeliveryExec.fx.yaml` declara `s12_txtExecWbs`, exibe `WbsCode` nos cards e aplica `fxCanEditPostGoExpr()` nos botões/inputs de edição (`s12_btnSaveExecHeader`, `s12_btnSaveTeamAlloc`, `s12_btnEditProjAlloc`, `s12_btnDelProjAlloc`, `s12_btnSaveGovNotes`, botões de progresso de RQ), mantendo `Especialista AD05` em visualização (Review Focus #5).
6. `ScrCapacityKpis.fx.yaml` declara `s11_btnExportCapXlsx` acionando `atos_DocxExportBridge.html?data=` com `mode=capacity&year=` e `&month=`.

- [ ] **Step 2: Rodar o teste para confirmar falha (RED)**

Run: `node --test --test-name-pattern "v5.1.0 Task 2" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: FAIL (`atos_codigowbs` / `s01_txtWbsCode` / `s11_btnExportCapXlsx` ausentes).

- [ ] **Step 3: Implementar `atos_CodigoWbs`, regenerar DataSources e atualizar `constants.js`, `engineFormulas.js`, `screenOverview.js`, `screenDeliveryExec.js` e `screenCapacityKpis.js`**

1. Adicionar `<attribute PhysicalName="atos_CodigoWbs">` (`nvarchar`, `MaxLength=100`, `displayname` `1046`/`1033` = `"Código WBS"`, `ValidForCreateApi=1`, `ValidForUpdateApi=1`, `ValidForReadApi=1`) em `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml` e atualizar `MIN_APP_VERSION = "2026-12-28T21:00:00Z"` em `PowerPlatform/scripts/generate-native-datasources.js`.
2. Executar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\generate-native-datasources.js`.
3. Em `constants.js`: exportar `fxCanEditPostGoExpr()` retornando `(Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false))`.
4. Em `engineFormulas.js`:
   - `buildAppFxYaml()`: `Set(varWbsCode, "")` e `WbsCode: ""` em `colPortfolioLive`, `colGoProjectsDelivery` e `colNominalAllocations`.
   - `fxBuildPortfolioLive()`, `fxLoadProjectAndRecalc()`, `fxSaveCurrentProjectToDataverse()`, `fxTransitionStageWithGovernance()`, `fxCloneBudget()` e `fxRefreshCapacityAndKpis()`: ler, persistir e propagar `'Código WBS'` / `WbsCode` (com fallback em `_gov.WbsCode` / `_cfg.WbsCode`), exibir `[WBS: ...]` em `ProjectsSummary` e limpar `varWbsCode` ao clonar orçamento.
5. Em `screenOverview.js`:
   - Reorganizar internamente `s01_cntGoPoPanel` (`X=420, Y=228, Width=436, Height=168`) sem invadir `s01_cntNoGoPanel` (`Y=404`) para incluir `s01_lblWbsCap`, `s01_txtWbsCode` (`Default: =varWbsCode`, `HintText: ="Código WBS p/ Timesheet..."`) e `s01_btnSaveWbs` (`"Salvar WBS"`), com `DisplayMode` habilitado quando `Coalesce(varStage, "Em Estimativa") <> "No-Go" && (Coalesce(varCanDecideGoNoGo, false) || Coalesce(varAuthIsStrictArchitect, false) || Coalesce(varAuthIsAdmin, false))` (ou `varAuthIsAdmin` em `No-Go`), executando `Patch(Projetos, ...)` em `'Código WBS'`, `'Governança comercial'` e `'Configurações da proposta'` + `Reset(s01_txtWbsCode)` no `extraResetFx`.
   - Exibir `" • WBS: " & varWbsCode` em `s01_lblLifecycleSummary` quando preenchido.
6. Em `screenDeliveryExec.js`:
   - Adicionar `s12_lblExecWbsCap` + `s12_txtExecWbs` na linha `Y=48` de `s12_cntExecHeader` (ajustando larguras de `Status`, `Farol`, `WBS`, `Início` e `Término` dentro de `956px` sem colisão), salvando `'Código WBS'` em `s12_btnSaveExecHeader` e resetando `Reset(s12_txtExecWbs)` ao trocar de projeto.
   - Exibir `WbsCode` nos cards `s12_galDeliveryProjs`, no subtítulo `s12_lblExecProjClient` e nas linhas `s12_galProjAllocations`.
   - Aplicar `DisplayMode: =If(${fxCanEditPostGoExpr()} && !IsBlank(varSelectedDeliveryProjId), DisplayMode.Edit, DisplayMode.Disabled)` (e `DisplayMode.View` nos inputs) em todos os controles de edição de `ScrDeliveryExec` para garantir leitura pura ao `Especialista AD05`.
7. Em `screenCapacityKpis.js`:
   - Ajustar `s11_cntSubTabBar` para incluir `s11_btnExportCapXlsx` (`"Exportar Capacity (.xlsx)"`, `X=708, Width=184, Y=5, Height=30`) lançando `${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=capacity&year=" & Text(varCapRefYear) & "&month=" & Text(varCapRefMonth))`.
   - Exibir `WbsCode` nas opções de `s11_ddAllocProj` e nos cards de alocação do modal `s11_galModalAllocs`.
8. Executar `node e:\AGravity\DynamicsFitGap\PowerPlatform\scripts\build-native-canvas-app.js` e `pac canvas pack --overwrite`.

- [ ] **Step 4: Rodar os testes para confirmar aprovação (GREEN)**

Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
Expected: PASS com `0` falhas.

- [ ] **Step 5: Gerar imagem ilustrativa e realizar commit da Task 2**

Gerar `docs/images/estimatix-wbs-pos-go-v510.png` (ilustrando o campo `Código WBS` pós-Go e o botão `Exportar Capacity (.xlsx)` com dados fictícios) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Adiciona o campo Codigo WBS pos-Go nos projetos e o atalho de exportacao mensal de capacity (v5.1.0)"
```

---

### Task 3: Correção do Código na Proposta Comercial (`.docx` Web + Desktop C#), Gerador `createMonthlyCapacityXlsxBytes` (3 Abas sem Tarifas), Ponte `atos_DocxExportBridge.html` (`< 15.360` bytes) e Pacote `v5.1.0.0`

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapEngine.js:480-505,780-865`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_SemantixDocxExporter.js:350-410,1395-1580,1850-1869`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_DocxExportBridge.html`
- Modify: `CommercialProposalDocxExporter.cs`
- Modify: `SelfTests.cs`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Modify: `PowerPlatform/tests/semantixDocxExporter.test.js` (ou arquivo de teste existente em `PowerPlatform/tests/`)
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: Tabelas OData v9.2 `atos_usuariofitgap`, `atos_projeto` (incluindo `atos_codigoproposta`, `atos_governancacomercial`, `atos_codigowbs`), `atos_alocacaonominal`, `atos_feriasausencia`, `atos_feriado`.
- Produces:
  - `DynamicsFitGap.Engine.exportProjectToDesktopJson(xrm, projectId)` retornando `ProposalCode` resolvido de `atos_codigoproposta || proposal.ProposalCode || proposal.code || gov.ProposalCode || ""`.
  - `DynamicsFitGap.SemantixDocx.createCommercialDocxBytes(rawDoc)` atualizando `<cp:category>` em `docProps/core.xml`, `<Company>` em `docProps/app.xml`, removendo `<w:dataBinding>`/`<w:placeholder>` em `<w:sdtPr>` e substituindo `AODXXXX.ANO – Nome do Projeto` / `AODXXXX.ANO` em documento, cabeçalhos e rodapés (com paridade em `CommercialProposalDocxExporter.cs`).
  - `DynamicsFitGap.SemantixDocx.createMonthlyCapacityXlsxBytes(xrm, year, month)` gerando `.xlsx` válido de 3 abas (`Timesheet & WBS`, `Resumo Mensal Capacity`, `Férias & Ausências`) com zero dados financeiros confidenciais.
  - `atos_DocxExportBridge.html` suportando `mode=capacity&year=YYYY&month=MM` com tamanho estritamente `< 15.360` bytes e pacotes `DynamicsFitGapStudio_unmanaged.zip` / `DynamicsFitGapStudio_managed.zip` na versão `5.1.0.0`.

- [ ] **Step 1: Escrever os testes de falha em `PowerPlatform/tests/` e `SelfTests.cs`**

Adicionar testes automatizados cobrindo:
1. **Review Focus #1 (Proposta Comercial `.docx` — Código do Projeto & `<w:dataBinding>`)**:
   - Mockar `xrm.WebApi.retrieveRecord("atos_projeto", ...)` onde `atos_codigoproposta = "AOD-7788.26"` e `atos_detalhesproposta = "{}"` (sem `proposal.code` minúsculo). Verificar que `exportProjectToDesktopJson` retorna `doc.ProposalCode === "AOD-7788.26"`.
   - Gerar `bytes = await DynamicsFitGap.SemantixDocx.createCommercialDocxBytes(doc)`, descompactar o ZIP resultante e validar:
     - `word/document.xml` contém `"AOD-7788.26"` na capa, escopo, resumo e Carta de Aceite, **zero** ocorrências de `"AODXXXX.ANO"` e **zero** elementos `<w:dataBinding` restantes.
     - `docProps/core.xml` contém `<cp:category>AOD-7788.26 - ...` e `docProps/app.xml` contém `<Company>` com o nome do cliente.
2. **Review Focus #2 (Planilha Mensal de Capacity `.xlsx` — Timesheet, WBS, Recorte Mensal e Zero Confidencialidade)**:
   - Mockar `xrm.WebApi.retrieveMultipleRecords` com:
     - Funcionário A (`Ativo = "Sim"`, `BaseCapPct = 100`) alocado `50%` no Projeto Go 1 (`atos_codigowbs = "WBS-VW-001"`, `atos_codigoproposta = "AOD-101.26"`, com 2 dias de férias no mês) e `50%` no Projeto Go 2 (sem WBS -> `"Pendente WBS"`), com datas atravessando o mês anterior e posterior;
     - Funcionário B (`Ativo = "Sim"`, `BaseCapPct = 100`) sem nenhuma alocação no mês (Bench);
     - Funcionário SDM (`BaseCapPct = 0`, fora da capacidade produtiva).
   - Executar `capBytes = await DynamicsFitGap.SemantixDocx.createMonthlyCapacityXlsxBytes(mockXrm, 2026, 12)`, descompactar o `.xlsx` e validar:
     - `xl/workbook.xml` contém exatamente as 3 abas `Timesheet & WBS`, `Resumo Mensal Capacity` e `Férias & Ausências`.
     - `sheet1.xml` (`Timesheet & WBS`) contém `"WBS-VW-001"`, `"Pendente WBS"`, o Funcionário B com `"SEM ALOCAÇÃO NO MÊS"` e `0`, e a soma das `HORAS PLANEJADAS NO MÊS` do Funcionário A bate exatamente com `HORAS ALOCADAS (h)` em `sheet2.xml` (descontando feriados de dezembro e os 2 dias úteis de férias).
     - `sheet1.xml`, `sheet2.xml` e `sheet3.xml` não contêm `"R$"`, nem tarifas/custos (`44.15`, `65.32`, `115.68`, `320.49`).
3. **Review Focus #5 (`atos_DocxExportBridge.html` `< 15.360` bytes + `mode=capacity`)**:
   - Validar `fs.statSync(".../atos_DocxExportBridge.html").size < 15360` e executar o script inline em `vm.runInNewContext` com `?data=mode%3Dcapacity%26year%3D2026%26month%3D12`, verificando chamada a `createMonthlyCapacityXlsxBytes` e download `.xlsx`.
4. Em `SelfTests.cs`: validar que `CommercialProposalDocxExporter.CreateCommercialDocx` atualiza `docProps/app.xml` (`Company`) e remove `<w:dataBinding>` em `word/document.xml`.

- [ ] **Step 2: Rodar os testes para confirmar falha (RED)**

Run: `$files = (Get-ChildItem e:\AGravity\DynamicsFitGap\PowerPlatform\tests\*.test.js).FullName; node --test $files`
Expected: FAIL nos novos testes de `ProposalCode`, `<cp:category>` / `<w:dataBinding>`, `createMonthlyCapacityXlsxBytes` e `mode=capacity`.

- [ ] **Step 3: Implementar as correções OpenXML, o exportador mensal de Capacity, a ponte `< 15 KB`, C# e empacotamento `5.1.0.0`**

1. **`atos_FitGapEngine.js`**:
   - Em `exportProjectToDesktopJson`: adicionar `atos_codigoproposta,atos_governancacomercial,atos_codigowbs` ao `$select` de `atos_projeto`, fazer parse seguro de `atos_governancacomercial` e passar `proposalCode: proj.atos_codigoproposta || proposal.ProposalCode || proposal.code || gov.ProposalCode || ""` em `bundle.project`.
   - Em `buildDesktopJsonFromBundle`: definir `ProposalCode: String(proj.proposalCode || proposal.ProposalCode || proposal.code || "").trim()`.
2. **`atos_SemantixDocxExporter.js`**:
   - Adicionar helper `stripSdtDataBindings(xmlDoc)` removendo nós `<w:dataBinding>` e `<w:placeholder>` dentro de `w:sdtPr` para que o Word nunca sobrescreva os textos gerados.
   - Em `createTechnicalDocxBytes` e `createCommercialDocxBytes`: aplicar `stripSdtDataBindings` em `word/document.xml` (e headers/footers XML presentes no pacote), substituir `"AODXXXX.ANO – Nome do Projeto"`, `"AODXXXX.ANO - Nome do Projeto"`, `"AODXXXX.ANO"` e `"Nome do Projeto"`, atualizar `<cp:category>` em `docProps/core.xml` (`[code, projectName].filter(Boolean).join(" - ")`) e `<Company>` em `docProps/app.xml` (`client`).
   - Implementar e exportar `createMonthlyCapacityXlsxBytes(xrm, year, month)`:
     - Consultar via `xrm.WebApi.retrieveMultipleRecords`: `atos_usuariofitgap` (`atos_nomecompleto,atos_email,atos_cargosigla,atos_perfisacesso,atos_capacidadebase,atos_ativo`), `atos_projeto` (`atos_projetoid,atos_codigoproposta,atos_codigowbs,atos_nomedoprojeto,atos_cliente,atos_etapacomercial,atos_statusexecucao,atos_governancacomercial,atos_detalhesproposta`), `atos_alocacaonominal` (`_atos_projeto_value,_atos_usuario_value,atos_emailprofissional,atos_nomeprofissional,atos_cargosigla,atos_papelprojeto,atos_datainicio,atos_datatermino,atos_percentualalocacao`), `atos_feriasausencia` e `atos_feriado` (globais).
     - Calcular dia a dia do mês (`[1..diasNoMês]`, seg–sex sem feriados nacionais/globais e sem férias do colaborador) exatamente como `ScrCapacityKpis`, gerando as 3 abas (`Timesheet & WBS`, `Resumo Mensal Capacity`, `Férias & Ausências`) com `buildWorksheetXml` e zero colunas financeiras.
3. **`atos_DocxExportBridge.html`**:
   - Compactar espaços/CSS redundantes e adicionar suporte a `mode === "capacity"` (`year`, `month`), chamando `S.createMonthlyCapacityXlsxBytes(xrm, req.year, req.month)` e disparando download `Semantix Estimatix - Capacity YYYY-MM (Timesheet e WBS).xlsx`, mantendo o arquivo abaixo de `14.900` bytes (`< 15.360` bytes).
4. **`CommercialProposalDocxExporter.cs`**:
   - Remover elementos `w:dataBinding` e `w:placeholder` em `word/document.xml` e atualizar `<Company>` em `docProps/app.xml` para paridade total com o WebResource.
5. **Versão e Empacotamento**:
   - Atualizar `<Version>5.1.0.0</Version>` em `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`.
   - Reempacotar `atos_fitgapnativo_b8f42_DocumentUri.msapp` (`pac canvas pack --overwrite`) e ambos os pacotes `DynamicsFitGapStudio_unmanaged.zip` e `DynamicsFitGapStudio_managed.zip` (`pac solution pack`).

- [ ] **Step 4: Executar toda a suíte de testes Power Platform e Desktop C# (GREEN)**

Run:
```powershell
$files = (Get-ChildItem e:\AGravity\DynamicsFitGap\PowerPlatform\tests\*.test.js).FullName; node --test $files
dotnet run --project e:\AGravity\DynamicsFitGap\DynamicsFitGap.csproj -- --selftest
```
Expected: `0` falhas em toda a suíte Node.js e `SelfTests` C# aprovados com código de saída `0`.

- [ ] **Step 5: Gerar imagem ilustrativa e realizar commit da Task 3**

Gerar `docs/images/estimatix-capacity-timesheet-v510.png` (ilustrando a exportação mensal de Capacity & WBS e a Proposta Comercial com código preenchido, sem dados confidenciais) e registrar o commit:
```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Corrige o codigo do projeto na proposta comercial e adiciona exportacao mensal de capacity com WBS para timesheet (v5.1.0)"
```
