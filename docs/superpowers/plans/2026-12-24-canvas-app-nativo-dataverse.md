# Novo Aplicativo Canvas 100% Nativo Conectado ao Dataverse (`Dynamics FitGap Studio — Nativo`) — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir, validar e publicar um segundo aplicativo Power Apps Canvas 100% nativo (`Dynamics FitGap Studio — Nativo`, schema `atos_fitgapnativo_b8f42`), com 9 telas `Screen` dedicadas, zero `htmlViewer` e conexão direta de leitura/gravação às 8 tabelas `atos_*` do Microsoft Dataverse (`labce.crm2.dynamics.com`), mantendo o Canvas App original (`atos_canvasapp_ed7e5`) intacto lado a lado.

**Architecture:** Um gerador modular reprodutível em Node.js (`PowerPlatform/scripts/build-native-canvas-app.js`) sintetiza o pacote fonte completo em `PowerPlatform/CanvasAppNativeSrc/` (`FormatVersion: "0.30"`, `DocVersion: "1.349"`), incluindo os descritores `DataSources/*.json` (`NativeCDSDataSourceInfo` das 8 tabelas `atos_*`), `App.fx.yaml` e 9 telas independentes (`ScrPortfolio` a `ScrNaturalSearch`) com IDs de controle prefixados globalmente únicos. Toda persistência usa `Filter`, `LookUp`, `Patch`, `Defaults` e `RemoveIf` direto no Dataverse, integrando-se ao plug-in C# síncrono `ScheduleRecalculationPlugin` (`Stage 40`) para o cálculo/nivelamento de `'Item de Cronogramas'` e usando `ParseJSON` retrocompatível para o JSON `atos_detalhesproposta`.

**Tech Stack:** Power Apps Canvas YAML (`FormatVersion 0.30` / Power Fx), Microsoft Dataverse OData v9.2 (`labce.crm2.dynamics.com`), Node.js 20 (`node:test` + geradores de pacote), Power Platform CLI (`pac canvas pack`, `pac solution pack`, `pac solution import`), C# / .NET 10 (`DynamicsFitGap.csproj` + `DynamicsFitGap.Plugins`).

**Spec:** `e:\AGravity\DynamicsFitGap\docs\superpowers\specs\2026-12-24-canvas-app-nativo-dataverse-design.md`

## Global Constraints

- As **3 personas oficiais** (`especialista-power-platform`, `analista-testes-fitgap`, `key-user-fitgap`) atuam **exclusivamente como subagentes da sessão**; é proibido criar botões, seletores, variáveis ou linhas de perfil com nomes de personas na interface do app (`AGENTS.md`).
- A tecnologia avaliada no Fit-Gap é sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Dynamics 365 Customer Service`, `Dynamics 365 Customer Insights / Marketing`, `Dynamics 365 Field Service`, `Power Apps (Model-Driven)`, `Power Apps (Canvas)`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI`, `Copilot Studio`).
- **Zero `htmlViewer`**: nenhuma tela do novo app pode declarar controles `As htmlViewer`; tabelas usam `gallery` + `galleryTemplate`, cartões usam `groupContainer.manualLayoutContainer`, emblema Semantix usa `image` SVG (`data:image/svg+xml;utf8,`) e barras de Gantt/Funil usam `button` (`DisplayMode.View`) / `rectangle`.
- Paleta Semantix AI: `#12042A` (`RGBA(18, 4, 42, 1)`), `#25084A` (`RGBA(37, 8, 74, 1)`), `#5A179A` (`RGBA(90, 23, 154, 1)`), `#7F35FD` (`RGBA(127, 53, 253, 1)`), `#7FF0FF` (`RGBA(127, 240, 255, 1)`), `#FBFAFD` (`RGBA(251, 250, 253, 1)`).
- Catálogo padrão de 9 perfis Semantix `ARC/AD/PM`: `Junior AD02` (`44.15`), `Pleno AD03` (`65.32`), `Senior AD04` (`115.68`), `Especialista AD05` (`190.11`), `Arquiteto ARC05` (`175.57`), `Arquiteto ARC06` (`320.49`), `Gerente de Projetos Senior PM04` (`127.79`), `Gerente de Projetos Especialista PM05` (`190.11`), `Gerente de Projetos Padrao PM06` (`271.08`).
- O aplicativo Canvas existente (`atos_canvasapp_ed7e5`) **não** deve ser removido nem sobrescrito.
- Commits sempre em **português natural** e acompanhados de imagens ilustrativas em `docs/images/*.png` (`AGENTS.md`).

## Review Focus

1. **Colisão de nomes de controles entre as 9 telas (`PA3004`):** controles da barra lateral, topo e `galleryTemplate` repetidos em cada tela devem ter prefixo único por tela (`s00_`, `s01_`, ..., `s08_`) — verificado por teste automatizado de unicidade global em `nativeCanvasApp.test.js`.
2. **Caractere `#` em literais YAML de linha única (`PA3003`):** qualquer fórmula Power Fx contendo `#` (como cores SVG `#7FF0FF` ou texto `"plugin C#"`) deve ser serializada em bloco `|-` — verificado por varredura linha a linha em `nativeCanvasApp.test.js`.
3. **Campos `required` e chave alternativa no Dataverse durante `Patch`:** gravar `'FitGap Items'` deve sempre enviar `'FitGap Item'` (`atos_fitgapitem`) não vazio; `'Perfis Profissionais'` deve enviar `'Capacidade paralela' >= 1`; `'Taxas de Complexidade'` (`OrgOwned`) deve fazer upsert via `Coalesce(LookUp(...), Defaults(...))` com os 5 campos obrigatórios — verificado por asserções em `nativeCanvasApp.test.js`.
4. **Compatibilidade `PascalCase` e `camelCase` em `atos_detalhesproposta`:** registros gravados pelo Key User usam `ProposalCode`/`Lifecycle`/`CustomActivities` enquanto edições do Studio Web usam `code`/`lifecycle`/`activities`; o leitor Power Fx deve usar `Coalesce` para ambos os formatos e regravar sem descartar tarifas/coeficientes customizados — verificado em `nativeCanvasApp.test.js`.
5. **Divisão por zero no Gantt (`varSchedSpanDays = 0`) e no Funil (`Go + No-Go = 0`):** projetos com atividades em um único dia ou carteira sem decisões Go/No-Go não podem produzir `NaN`/`Infinity` nem larguras negativas de barra — verificado nas fórmulas com `Max(1, ...)` e `If(denom = 0, 0, ...)` testadas em `nativeCanvasApp.test.js`.

---

### Task 1: Gatekeeper de Metadados Dataverse (`DataSources/*.json`) e Pacote Semente `atos_fitgapnativo_b8f42`

**Files:**
- Create: `PowerPlatform/scripts/generate-native-datasources.js`
- Create: `PowerPlatform/CanvasAppNativeSrc/CanvasManifest.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/ControlTemplates.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/ComponentReferences.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/Connections/Connections.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/Entropy/Entropy.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/Other/References/ModernThemes.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/DataSources/` (descritores das 8 tabelas `atos_*`)
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/Themes.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/App.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrPortfolio.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/EditorState/App.editorstate.json`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/EditorState/ScrPortfolio.editorstate.json`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42.meta.xml`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_AdditionalUris0_identity.json`
- Create: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_BackgroundImageUri`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml`
- Create: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Produces:
  - `generateNativeDataSources()` em `PowerPlatform/scripts/generate-native-datasources.js` → gera `DataSources/*.json`, `LocalDatabaseReferences` em `CanvasManifest.json` e `<DatabaseReferences>` + `<CdsDependencies>` em `atos_fitgapnativo_b8f42.meta.xml` para:
    `Projetos` (`atos_projeto`), `Requisitos` (`atos_requisito`), `FitGap Items` (`atos_fitgapitem`), `Estimativas de Atividade` (`atos_estimativadeatividade`), `Perfis Profissionais` (`atos_perfilprofissional`), `Taxas de Complexidade` (`atos_taxadecomplexidade`), `Feriados` (`atos_feriado`) e `Item de Cronogramas` (`atos_itemdecronograma`).
  - Componente raiz `<RootComponent type="300" schemaName="atos_fitgapnativo_b8f42" behavior="0" />` validado no `pac canvas pack`, `pac solution pack` e `pac solution import` em `labce.crm2.dynamics.com`.

- [ ] **Step 1: Escrever o teste estrutural inicial do Gatekeeper em `PowerPlatform/tests/nativeCanvasApp.test.js`**

```javascript
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("CanvasAppNativeSrc declares all 8 Dataverse tables, unique app GUIDs, zero htmlViewer, and zero personas", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../CanvasAppNativeSrc/CanvasManifest.json"), "utf8"));
    const legacyManifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../CanvasAppSrc/CanvasManifest.json"), "utf8"));
    assert.notEqual(manifest.Properties.Id, legacyManifest.Properties.Id);
    const dbRefs = JSON.parse(manifest.Properties.LocalDatabaseReferences);
    const ds = dbRefs["default.cds"].dataSources;
    for (const logical of [
        "atos_projeto", "atos_requisito", "atos_fitgapitem", "atos_estimativadeatividade",
        "atos_perfilprofissional", "atos_taxadecomplexidade", "atos_feriado", "atos_itemdecronograma"
    ]) {
        assert.ok(Object.values(ds).some((x) => x.logicalName === logical), `Missing ${logical}`);
    }
});
```

- [ ] **Step 2: Rodar o teste para confirmar a falha inicial**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`ENOENT: no such file or directory, open '.../CanvasAppNativeSrc/CanvasManifest.json'`).

- [ ] **Step 3: Implementar `generate-native-datasources.js`, o esqueleto `CanvasAppNativeSrc` (1 tela Gatekeeper com cada tipo de controle nativo) e registrar `atos_fitgapnativo_b8f42` na solução**

Extrair os metadados reais dos 8 `Entity.xml` (e da Web API OData/CSDL de `labce.crm2.dynamics.com` se necessário para `TableDefinition` canônica), registrar em `ControlTemplates.json` os templates first-party (`screen`, `groupContainer`, `gallery`, `galleryTemplate`, `label`, `button`, `text`, `dropdown`, `datepicker`, `rectangle`, `icon`, `image`, `appinfo`, `hostControl`), criar uma tela `ScrPortfolio.fx.yaml` semente referenciando `Projetos` e todos os tipos de controle nativos, empacotar `.msapp` e registrar `atos_fitgapnativo_b8f42` em `Solution.xml` (`v2.2.0`).

- [ ] **Step 4: Validar `node --test`, `pac canvas pack`, `pac solution pack` e o Gatekeeper `pac solution import` em `labce.crm2.dynamics.com`**

Run:
1. `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
2. `pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc`
3. `pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged`
4. `pac solution import --path PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --force-overwrite --publish-changes --async`
Expected: todos os comandos retornam `exit code 0` e `pac canvas list` lista `Dynamics FitGap Studio — Nativo` no ambiente `LabCE DEV` (se o BAP RP ajustar metadados de `DataSources`, exportar/descompactar uma vez para fixar os `DataSources/*.json` canônicos do servidor).

---

### Task 2: Gerador Modular `build-native-canvas-app.js`, Motor Power Fx (`App.fx.yaml`) e Telas `00 Orçamentos`, `01 Visão geral` e `02 Fit-Gap`

**Files:**
- Create: `PowerPlatform/scripts/build-native-canvas-app.js`
- Modify: `PowerPlatform/CanvasAppNativeSrc/Src/App.fx.yaml`
- Modify: `PowerPlatform/CanvasAppNativeSrc/Src/ScrPortfolio.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrOverview.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrFitGap.fx.yaml`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `DataSources/*.json` e `ControlTemplates.json` validados na Task 1.
- Produces:
  - `renderShell(screenPrefix, activeTabIndex)` em `build-native-canvas-app.js` → gera sidebar Semantix AI (`image` SVG diamante + 9 botões `Navigate()`), topbar (`+ Novo Orçamento`, `Recalcular & Salvar Dataverse`, `Atualizar do Banco`, `Exportar Word (.docx)`) e cabeçalho editável (`Projeto`, `Cliente`, `Código da Proposta`) com nomes de controle `100%` únicos (`${screenPrefix}_...`).
  - Coleções e variáveis globais de sessão em `App.OnStart`: `varCurrentProject`, `varProposalMeta` (objeto `ParseJSON` dual-case `PascalCase`/`camelCase`), `colPortfolioLive`, `colProjReqs`, `colProjItems`, `colProjEstimates`, `colGlobalProfiles`, `colGlobalRates`, `colProjHolidays`, `colProjSchedule`, `colActivitySummary`.
  - Telas completas `ScrPortfolio`, `ScrOverview` e `ScrFitGap` (com formulário amplo em 2 faixas, `'FitGap Item'` obrigatório preenchido em `Patch('FitGap Items', ...)` e exclusão em cascata `RemoveIf`).

- [ ] **Step 1: Expandir `nativeCanvasApp.test.js` com verificações de unicidade global de controles, proibição de `#` inline, campos `required` em `'FitGap Items'` e `ParseJSON` dual-case**

Adicionar testes que varrem todos os `Src/*.fx.yaml` verificando:
- Nenhum nome `<CtrlName> As ` se repete em todo o diretório `Src/`.
- Nenhuma linha fora de um bloco `|-` contém `#`.
- `ScrFitGap.fx.yaml` contém `Patch('FitGap Items'` preenchendo `'FitGap Item':` e `RemoveIf('Item de Cronogramas'` / `RemoveIf('Estimativas de Atividade'` antes de remover requisitos.
- O parser de `atos_detalhesproposta` trata tanto `ProposalCode` quanto `code`, e tanto `Lifecycle` quanto `lifecycle`.

- [ ] **Step 2: Rodar `node --test PowerPlatform/tests/nativeCanvasApp.test.js` e confirmar a falha inicial**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`ScrOverview.fx.yaml` / `ScrFitGap.fx.yaml` ainda ausentes).

- [ ] **Step 3: Implementar `build-native-canvas-app.js` gerando `App.fx.yaml`, `ScrPortfolio.fx.yaml`, `ScrOverview.fx.yaml` e `ScrFitGap.fx.yaml`**

Implementar a carga viva do Dataverse, recálculo Otimista/Média/Pessimista com arredondamento em `0,5 h` e gross-up de impostos, seleção/exclusão em `ScrPortfolio`, cartões e 2 `Galleries` de resumo em `ScrOverview` e cadastro/edição/exclusão mestre-detalhe em `ScrFitGap` (restrito às 11 plataformas Dynamics 365 & Power Platform).

- [ ] **Step 4: Executar o gerador, rodar `node --test` e compilar com `pac canvas pack`**

Run:
1. `node PowerPlatform/scripts/build-native-canvas-app.js`
2. `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
3. `pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc`
Expected: `exit code 0` com `0` erros `PA3xxx`.

---

### Task 3: Telas Nativas `03 Equipe por RQ` (`ScrTeam`), `04 Parâmetros` (`ScrSettings`) e `05 Propostas` (`ScrProposals`)

**Files:**
- Modify: `PowerPlatform/scripts/build-native-canvas-app.js`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrTeam.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrSettings.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrProposals.fx.yaml`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `renderShell`, coleções de sessão e rotina de salvamento de `atos_detalhesproposta` da Task 2.
- Produces:
  - `ScrTeam`: `Gallery` nativa de `'Estimativas de Atividade'` com filtro por `RQ`, `dropdown` de `'Perfis Profissionais'`, input de `Horas Ajustadas` e botão de regeração das atividades derivadas no Dataverse.
  - `ScrSettings`: 4 sub-abas nativas (`Financeiro & Atividades`, `Perfis Semantix ARC/AD/PM`, `Complexidade`, `Feriados`) com `Patch` direto em `Projetos`, `'Perfis Profissionais'` (`'Capacidade paralela' >= 1` e botão para sincronizar os 9 perfis Semantix oficiais), `'Taxas de Complexidade'` (upsert via `LookUp` na chave `(Categoria, Complexidade)` com os 5 campos obrigatórios) e `Feriados` (`datepicker` nativo).
  - `ScrProposals`: editores `TextMode.MultiLine` amplos das 8 seções da proposta técnica/comercial salvando em `atos_detalhesproposta` sem perder coeficientes customizados + botão `Launch()` para o exportador `.docx` oficial.

- [ ] **Step 1: Adicionar em `nativeCanvasApp.test.js` os testes das telas `ScrTeam`, `ScrSettings` e `ScrProposals`**

Testar que:
- `ScrSettings.fx.yaml` garante `Max(1, ...)` em `'Capacidade paralela'`, usa `LookUp('Taxas de Complexidade'` antes de `Defaults('Taxas de Complexidade')` preenchendo os 5 campos obrigatórios e contém os 9 perfis Semantix `ARC/AD/PM` (sem nenhuma das 3 personas).
- `ScrProposals.fx.yaml` reconstrói o JSON de `atos_detalhesproposta` preservando `CustomActivities`/`CustomProfiles`/`Taxes`/`Lifecycle` existentes.

- [ ] **Step 2: Rodar `node --test PowerPlatform/tests/nativeCanvasApp.test.js` para verificar falha**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`ScrTeam.fx.yaml`, `ScrSettings.fx.yaml`, `ScrProposals.fx.yaml` ausentes).

- [ ] **Step 3: Implementar os geradores de `ScrTeam`, `ScrSettings` e `ScrProposals` em `build-native-canvas-app.js`**

Construir os layouts nativos em `groupContainer.manualLayoutContainer` + `gallery.galleryVertical` + `datepicker` + `text` multiline dentro da área útil `1118 × 638`.

- [ ] **Step 4: Gerar fontes, rodar `node --test` e validar `pac canvas pack`**

Run:
1. `node PowerPlatform/scripts/build-native-canvas-app.js`
2. `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
3. `pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc`
Expected: PASS e empacotamento limpo (`exit code 0`).

---

### Task 4: Telas Nativas `06 Cronograma` (`ScrSchedule`), `07 Fluxo & Funil` (`ScrLifecycle`) e `08 Busca Natural` (`ScrNaturalSearch`)

**Files:**
- Modify: `PowerPlatform/scripts/build-native-canvas-app.js`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrSchedule.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrLifecycle.fx.yaml`
- Create: `PowerPlatform/CanvasAppNativeSrc/Src/ScrNaturalSearch.fx.yaml`
- Modify: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `renderShell`, `colPortfolioLive`, `colProjEstimates`, `'Item de Cronogramas'` (gerenciado pelo `ScheduleRecalculationPlugin`) e `varProposalMeta` das Tasks 2 e 3.
- Produces:
  - `ScrSchedule`: `datepicker` de `Data de início`, filtros de `RQ` e `Perfil`, botão `Atualizar / Recalcular Cronograma` (`Patch(Projetos, ...); Refresh('Item de Cronogramas')` acionando o `ScheduleRecalculationPlugin` C# no servidor) e `galGantt` com barras horizontais nativas `button` (`DisplayMode.View`) posicionadas proporcionalmente sem risco de divisão por zero (`Max(1, varSchedSpanDays)`).
  - `ScrLifecycle`: stepper nativo de 5 etapas (`Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go`, `No-Go`) preenchendo `Today()` quando a data correspondente estiver vazia, inputs nativos (`datepicker` + `text`) de SDM e destinatário no cliente, salvamento em `Projetos`, 4 KPIs nativos (com proteção `denom = 0 -> 0%`) e `galFunnel` com barras proporcionais nativas.
  - `ScrNaturalSearch`: campo de pergunta em português + 5 chips nativos de consulta rápida + avaliador determinístico Power Fx consultando os dados vivos do Dataverse (`colPortfolioLive`, `colProjReqs`, `colGlobalProfiles`) + `galNlqResults` nativa.

- [ ] **Step 1: Adicionar em `nativeCanvasApp.test.js` os testes finais das 9 telas, proteção de divisão por zero, zero `htmlViewer` e zero personas**

Verificar que `CanvasManifest.json` declara exatamente as 9 telas em `ScreenOrder` (`ScrPortfolio`..`ScrNaturalSearch`), que `ScrSchedule.fx.yaml` e `ScrLifecycle.fx.yaml` protegem divisões com `Max(1, ...)` / `If(... = 0, 0, ...)`, e que a varredura completa de `CanvasAppNativeSrc` retorna `0` ocorrências de `htmlViewer` e `0` referências às 3 personas da sessão.

- [ ] **Step 2: Rodar `node --test PowerPlatform/tests/nativeCanvasApp.test.js` para verificar falha**

Run: `node --test PowerPlatform/tests/nativeCanvasApp.test.js`
Expected: FAIL (`ScreenOrder` ainda não contém as 9 telas).

- [ ] **Step 3: Implementar `ScrSchedule`, `ScrLifecycle` e `ScrNaturalSearch` em `build-native-canvas-app.js`**

Implementar as 3 telas finais e registrar todas as 9 telas em `ScreenOrder` e `EditorState/*.editorstate.json`.

- [ ] **Step 4: Gerar todas as 9 telas, rodar toda a suíte `PowerPlatform/tests/*.test.js` e empacotar `.msapp` + solução `.zip`**

Run:
1. `node PowerPlatform/scripts/build-native-canvas-app.js`
2. `node --test` (em `PowerPlatform`)
3. `pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc`
4. `pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged`
Expected: `100%` dos testes aprovados e `DynamicsFitGapStudio_unmanaged.zip` gerado com `exit code 0`.

---

### Task 5: Publicação Final no Dataverse (`v2.2.0`), Auditoria dos Subagentes, Imagens, Wiki e Push no GitHub

**Files:**
- Create: `docs/images/canvas-nativo-visao-geral.png`
- Create: `docs/images/canvas-nativo-gantt-e-funil.png`
- Modify: `README.md`
- Modify: `docs/wiki/Home.md`
- Modify: `docs/wiki/Guia-de-Uso-e-Abas.md`
- Modify: `docs/wiki/Arquitetura-e-Personas.md`

**Interfaces:**
- Consumes: `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip` (`v2.2.0`) da Task 4.
- Produces: aplicativo `Dynamics FitGap Studio — Nativo` importado, publicado e acessível por URL direta em `labce.crm2.dynamics.com`, auditado pelos subagentes da sessão, documentado na Wiki com capturas visuais e enviado para `origin/main`.

- [ ] **Step 1: Importar e publicar a solução `v2.2.0` com as 9 telas nativas em `labce.crm2.dynamics.com` e obter a URL direta do novo Canvas App**

Run:
1. `pac solution import --path PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --force-overwrite --publish-changes --async`
2. `pac canvas list`
Expected: solução importada/publicada com `exit code 0` e ambos os aplicativos (`Dynamics FitGap Studio (Canvas)` e `Dynamics FitGap Studio — Nativo`) listados com seus `AppId`s ativos.

- [ ] **Step 2: Executar auditoria independente com os subagentes da sessão (`especialista-power-platform` e `analista-testes-fitgap`)**

Acionar `especialista-power-platform` (auditoria de controles nativos, conexão Dataverse, zero `htmlViewer` e zero personas) e `analista-testes-fitgap` (auditoria de paridade matemática Otimista/Média/Pessimista, gross-up fiscal e integração com `ScheduleRecalculationPlugin`) e aplicar imediatamente qualquer ajuste apontado.

- [ ] **Step 3: Gerar as capturas ilustrativas do novo Canvas App Nativo, atualizar `README.md` e `docs/wiki/*.md` e rodar todas as suítes C# e JS**

Gerar `docs/images/canvas-nativo-visao-geral.png` e `docs/images/canvas-nativo-gantt-e-funil.png`, documentar a URL e a arquitetura de 9 telas nativas em `README.md` e `docs/wiki/`, e rodar:
- `node --test` (em `PowerPlatform`)
- `dotnet run --project DynamicsFitGap.csproj --no-restore -- --self-test`
Expected: `0` falhas em ambas as suítes.

- [ ] **Step 4: Commit em português natural com imagens e push para `origin/main`**

```powershell
git -C e:\AGravity\DynamicsFitGap add -A
git -C e:\AGravity\DynamicsFitGap commit -m "Adiciona novo aplicativo Canvas 100% nativo com 9 telas conectado direto ao Dataverse"
git -C e:\AGravity\DynamicsFitGap -c credential.helper= -c credential.helper=manager push origin main
```
