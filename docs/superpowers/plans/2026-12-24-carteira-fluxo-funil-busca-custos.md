# Lista de Orçamentos, Ergonomia Fit-Gap, Fluxo/Funil SDM-Cliente-Go/NoGo, Busca Natural e Novos Custos — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar nos 3 aplicativos (Windows Desktop, Power Platform Studio Web/Model-Driven e Canvas App) a tela de seleção em lista `00 Orçamentos`, o formulário espaçoso na aba `02 Fit-Gap`, o controle de ciclo comercial SDM → Cliente → Go/No-Go com Dashboard em Funil (`07 Fluxo & Funil`), a consulta em linguagem natural em português (`08 Busca Natural`) e a nova tabela oficial de 9 perfis de custo (`ARC05/06`, `AD02..05`, `PM04..06`).

**Architecture:** Evoluímos o documento canônico `ProjectDocument` (C# e JS) com o bloco retrocompatível `Lifecycle` (persistido também em `atos_detalhesproposta` no Dataverse junto ao resumo calculado do orçamento para leitura instantânea da carteira e do funil) e com o motor determinístico `answerNaturalQuery(query, portfolio, activeDoc)` em português sem dependência de API externa. A interface unificada passa a contar com 9 seções laterais (`00 Orçamentos` a `08 Busca Natural`) nos 3 aplicativos, enquanto `key-user-publish-project.js` sincroniza automaticamente toda a carteira do Dataverse e os 9 perfis oficiais para o `colPortfolio` do Canvas App.

**Tech Stack:** C# 13 / .NET 10 WinForms (`DynamicsFitGap.csproj`), Vanilla ES2020 JavaScript WebResources + Dataverse OData v9.2 (`atos_FitGapEngine.js`, `atos_FitGapStudio.html/.js`), Power Apps Canvas YAML (`FormatVersion 0.30`, `pac canvas pack`), Node.js built-in test runner (`node:test`), Power Platform CLI (`pac`).

**Spec:** `e:\AGravity\DynamicsFitGap\docs\superpowers\specs\2026-12-24-carteira-fluxo-funil-busca-custos-design.md`

## Global Constraints

- Tecnologia avaliada no Fit-Gap é sempre **Microsoft Dynamics 365 e Power Platform** (`AGENTS.md`); as **3 personas oficiais** (`Especialista em Power Platform`, `Analista de Testes Fit-Gap` e `Key User`) permanecem ativas nos 3 apps.
- Paleta oficial Semantix AI: `#12042A`, `#25084A`, `#5A179A`, `#7F35FD`, `#7FF0FF`, `#FBFAFD`.
- Cada WebResource `.js`/`.html` deve permanecer abaixo de `2,5 MB`; chamadas OData v9.2 exigem `NavigationPropertyName` case-sensitive (`atos_Projeto@odata.bind`, `atos_Requisito@odata.bind`, `atos_PerfilProfissional@odata.bind`, `atos_EstimativadeAtividade@odata.bind`).
- Os 9 perfis oficiais padrão e seus custos exatos são: `Junior AD02` (`44.15`), `Pleno AD03` (`65.32`), `Senior AD04` (`115.68`), `Especialista AD05` (`190.11`), `Arquiteto ARC05` (`175.57`), `Arquiteto ARC06` (`320.49`), `Gerente de Projetos Senior PM04` (`127.79`), `Gerente de Projetos Especialista PM05` (`190.11`) e `Gerente de Projetos Padrao PM06` (`271.08`).
- Commits sempre em **linguagem humana em português** e incluindo capturas de tela atualizadas em `docs/images/*.png` (`AGENTS.md`).

## Review Focus

1. **Orçamentos legados sem bloco `Lifecycle` (SchemaVersion <= 5):** abrir JSON antigo ou registro `atos_projeto` existente sem `lifecycle` deve preencher `Stage = "Em Estimativa"` e `EstimationStartedAt = ScheduleStartDate` sem erro nem perda de tarifas customizadas já salvas no projeto.
2. **Perguntas em linguagem natural com acentuação variada, caixa mista ou carteira vazia:** consultas como `"quem recebeu a proposta aod1922.26?"`, `"QUAIS ORCAMENTOS ESTAO EM GO"` ou consulta sobre carteira sem projetos em `No-Go` devem retornar resposta clara em português (nunca `undefined`, `NaN` ou tabela quebrada).
3. **Transição rápida de etapa no Fluxo sem data preenchida:** clicar em `Enviar para SDM`, `Registrar Envio ao Cliente`, `Marcar GO` ou `Marcar NO-GO` quando a respectiva data estiver em branco deve gravar automaticamente a data atual (`YYYY-MM-DD`) sem sobrescrever datas anteriores já preenchidas.
4. **Cálculo de taxa de conversão no Funil quando ainda não há decisões (`Go + No-Go = 0`):** divisão por zero deve resultar em `0,0%` (e não `NaN%` ou `Infinity%`) tanto em C#, JS quanto em Power Fx.
5. **Descrições longas com quebras de linha e aspas no `02 Fit-Gap` e no sincronizador do Canvas App:** itens com múltiplas linhas e aspas duplas (como os itens reais do `AOD1922.26`) devem ser exibidos integralmente no campo `MultiLine`/`<textarea>` e escapados sem quebrar o `pac canvas pack`.

---

### Task 1: Catálogo Oficial dos 9 Custos, Modelo `Lifecycle`, Funil e Motor de Busca Natural no Motor JS

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapEngine.js`
- Modify: `PowerPlatform/tests/fitGapEngine.test.js`
- Create: `PowerPlatform/tests/naturalSearchAndFunnel.test.js`

**Interfaces:**
- Produces on `window.DynamicsFitGap.Engine`:
  - `LIFECYCLE_STAGES`: `["Em Estimativa", "Em Revisão SDM", "Enviada ao Cliente", "Go", "No-Go"]`
  - `DEFAULT_PROFILES`: os 9 perfis oficiais (`Junior AD02`..`Gerente de Projetos Padrao PM06`) + as 3 personas
  - `ensureProjectDefaults(rawDoc)` → inclui `doc.Lifecycle = { Stage, EstimationStartedAt, SentToSdmAt, SdmName, SentToClientAt, ClientRecipientName, ClientRecipientRole, ClientRecipientEmail, DecisionAt, DecisionNotes }`
  - `computePortfolioFunnel(portfolioItems)` → `{ totalCount, totalHours, totalValue, waitingClientCount, waitingClientValue, goCount, goValue, noGoCount, noGoValue, conversionRatePercent, stages: [{ stage, count, hours, value, sharePercent }] }`
  - `answerNaturalQuery(queryText, portfolioItems, activeDoc)` → `{ answerText, matchedIntent, rows: [{ columns: string[] }], headers: string[] }`
  - `importDesktopJsonToDataverse` / `buildDesktopJsonFromBundle` → persiste e restaura `lifecycle` e `cachedSummary` (`{ averageHours, estimatedPrice, requirementsCount, itemsCount }`) dentro de `atos_detalhesproposta`

- [ ] **Step 1: Atualizar `fitGapEngine.test.js` e criar `naturalSearchAndFunnel.test.js` com os testes falhando**

Em `PowerPlatform/tests/fitGapEngine.test.js`, explicitar as tarifas legadas de `Marketing` (`132.30`, `320.49`, `245.64`) no fixture daquele teste histórico e adicionar teste verificando os 9 perfis oficiais (`AD02=44.15`, `AD03=65.32`, `AD04=115.68`, `AD05=190.11`, `ARC05=175.57`, `ARC06=320.49`, `PM04=127.79`, `PM05=190.11`, `PM06=271.08`) e o round-trip de `Lifecycle`.

Criar `PowerPlatform/tests/naturalSearchAndFunnel.test.js` testando:
```javascript
test("computePortfolioFunnel calculates stage totals and handles zero Go/No-Go conversion safely", () => {
    const funnel = engine.computePortfolioFunnel([
        { proposalCode: "AOD1922.26", name: "Cancelamento IC", client: "VWCO", stage: "Enviada ao Cliente", averageHours: 227, estimatedPrice: 39135.68 },
        { proposalCode: "19998", name: "Marketing", client: "VW", stage: "Em Estimativa", averageHours: 377.5, estimatedPrice: 94346.88 }
    ]);
    assert.equal(funnel.totalCount, 2);
    assert.equal(funnel.waitingClientCount, 1);
    assert.equal(funnel.conversionRatePercent, 0);
});

test("answerNaturalQuery answers recipient, funnel stage, profile costs, and requirement effort in PT-BR", () => {
    // Tests accent-insensitive recipient query ("quem recebeu a proposta aod1922.26?"),
    // stage query ("QUAIS ORCAMENTOS ESTAO ENVIADOS AO CLIENTE"),
    // cost query ("quais os custos de arquiteto e gerente pm06?"),
    // and empty stage query ("quais projetos estao em no-go?").
});
```

- [ ] **Step 2: Rodar os testes JS para confirmar a falha inicial**

Run: `node --test PowerPlatform/tests/fitGapEngine.test.js PowerPlatform/tests/naturalSearchAndFunnel.test.js`
Expected: FAIL (`engine.computePortfolioFunnel is not a function`).

- [ ] **Step 3: Implementar os 9 perfis oficiais, `Lifecycle`, `computePortfolioFunnel` e `answerNaturalQuery` em `atos_FitGapEngine.js`**

Atualizar `DEFAULT_ACTIVITIES` e `DEFAULT_PROFILES` com os 9 perfis e tarifas exatas da seção 5.1 da Spec; adicionar normalização retrocompatível de `Lifecycle` em `ensureProjectDefaults`, persistência de `lifecycle` + `cachedSummary` em `importDesktopJsonToDataverse` / `buildDesktopJsonFromBundle`, `computePortfolioFunnel` e `answerNaturalQuery` (tokenização sem acentos cobrindo intenções de destinatário/SDM/datas, etapas do funil, custos de perfis e esforço/preço por requisito).

- [ ] **Step 4: Rodar toda a suíte de testes JS e verificar aprovação**

Run: `node --test PowerPlatform/tests/fitGapEngine.test.js PowerPlatform/tests/naturalSearchAndFunnel.test.js PowerPlatform/tests/ganttSchedule.test.js PowerPlatform/tests/proposalExport.test.js PowerPlatform/tests/scheduleAutomation.test.js`
Expected: PASS com `0` falhas.

---

### Task 2: Studio Web (`atos_FitGapStudio.html` e `atos_FitGapStudio.js`) — `00 Orçamentos`, `02 Fit-Gap` Amplo, `07 Fluxo & Funil` e `08 Busca Natural`

**Files:**
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapStudio.html`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapStudio.js`

**Interfaces:**
- Consumes from `DynamicsFitGap.Engine`: `LIFECYCLE_STAGES`, `computePortfolioFunnel`, `answerNaturalQuery`, `ensureProjectDefaults`, `importDesktopJsonToDataverse`, `exportProjectToDesktopJson`.
- Produces DOM pages: `#page-portfolio` (`00 Orçamentos`), `#page-overview` (`01`), `#page-fitgap` (`02` com `<textarea class="cell-textarea">`), `#page-team` (`03`), `#page-settings` (`04`), `#page-proposals` (`05`), `#page-schedule` (`06`), `#page-lifecycle` (`07 Fluxo & Funil`), `#page-nlq` (`08 Busca Natural`).

- [ ] **Step 1: Atualizar `atos_FitGapStudio.html` com as novas abas, lista de seleção e formulário amplo**

Remover `<select id="dataverseProjectSelect">` e `<button id="btnLoadMarketing">` da barra superior, substituindo por badge do orçamento aberto + botão `+ Novo Orçamento`. Adicionar no menu lateral `00 Orçamentos`, `07 Fluxo & Funil` e `08 Busca Natural`. Adicionar estilos `.cell-textarea`, `.stage-badge`, `.stepper-bar` e `.funnel-row`.

- [ ] **Step 2: Implementar em `atos_FitGapStudio.js` a carteira de orçamentos, o fluxo SDM/Cliente/Go-NoGo, o funil e a busca natural**

Em `loadDataverseProjects`, buscar `atos_projetoid,atos_nomedoprojeto,atos_cliente,atos_datadeinicio,atos_detalhesproposta,modifiedon` para montar os itens da carteira (`state.portfolio`) com etapa, SDM, destinatário no cliente, horas médias e valor estimado. Renderizar `#page-portfolio` com busca textual + filtro de etapa + botão `Abrir`; trocar o campo de descrição em `renderFitGapTables` para `<textarea class="cell-textarea">`; implementar os botões rápidos de transição de etapa (preenchendo data de hoje se vazia), o gráfico de funil em `#page-lifecycle` e o console de perguntas + chips de sugestão em `#page-nlq`.

- [ ] **Step 3: Verificar sintaxe e execução da página do Studio Web via teste automatizado**

Adicionar verificação de carregamento DOM/VM ou rodar `node --check PowerPlatform/DynamicsFitGapStudio/src/WebResources/atos_FitGapStudio.js` + suíte `node --test`.
Expected: Exit code `0`.

---

### Task 3: Aplicativo Windows Desktop (`.NET 10`) — 9 Perfis Oficiais, `Lifecycle`, `NaturalSearchEngine` e Novas Abas `00`, `02`, `07` e `08`

**Files:**
- Modify: `Models.cs`
- Modify: `ProjectFactory.cs`
- Create: `NaturalSearchEngine.cs`
- Modify: `MainForm.cs`
- Modify: `SelfTests.cs`

**Interfaces:**
- Produces in namespace `DynamicsFitGap`:
  - `ProjectLifecycle` class (`Stage`, `EstimationStartedAt`, `SentToSdmAt`, `SdmName`, `SentToClientAt`, `ClientRecipientName`, `ClientRecipientRole`, `ClientRecipientEmail`, `DecisionAt`, `DecisionNotes`) e propriedade `ProjectDocument.Lifecycle`
  - `PortfolioSummaryItem` record (`FilePath`, `ProposalCode`, `Name`, `Client`, `Stage`, `SdmName`, `ClientRecipientName`, `EstimationStartedAt`, `SentToClientAt`, `AverageHours`, `EstimatedPrice`)
  - `NaturalSearchEngine.ComputeFunnel(IReadOnlyList<PortfolioSummaryItem> items)` e `NaturalSearchEngine.Answer(string query, IReadOnlyList<PortfolioSummaryItem> portfolio, ProjectDocument activeProject)`

- [ ] **Step 1: Adicionar testes em `SelfTests.cs` para os 9 perfis oficiais, `ProjectLifecycle`, `ComputeFunnel` e `NaturalSearchEngine.Answer`**

Ajustar as referências de perfil padrão nos testes existentes (`"Pleno AD03"` para `Desenvolvimento` e `"Senior AD04"` para `Análise` em `SelfTests.cs`, mantendo `CreateCalculationFixture()` com tarifas explícitas para preservar os números históricos daquele fixture) e criar `VerifyOfficialProfilesLifecycleAndNaturalSearch()` validando os 9 perfis `ARC/AD/PM`, transição de etapas, funil com conversão `0%` sem `NaN` e consultas em português.

- [ ] **Step 2: Compilar/rodar para confirmar falha antes da implementação C#**

Run: `dotnet run --project DynamicsFitGap.csproj --no-restore -- --self-test`
Expected: FAIL de compilação (`NaturalSearchEngine` e `ProjectLifecycle` ainda inexistentes).

- [ ] **Step 3: Implementar `Models.cs`, `ProjectFactory.cs`, `NaturalSearchEngine.cs` e as novas telas em `MainForm.cs`**

Atualizar `ProjectSettings.CreateDefaults()` e `ProjectFactory.DefaultProfileName` com os 9 perfis oficiais; adicionar `ProjectLifecycle` em `Models.cs`; criar `NaturalSearchEngine.cs`; atualizar `MainForm.cs` com as abas `00 Orçamentos` (`DataGridView` listando `Exemplos/*.json` + pasta escolhida pelo usuário com filtro/busca e abertura em 1 clique), `02 Fit-Gap` com células `WrapMode = True` e larguras ampliadas, `07 Fluxo & Funil` (stepper, campos SDM/destinatário/datas/Go-NoGo e painel de barras do funil) e `08 Busca Natural`.

- [ ] **Step 4: Executar autotestes do Windows Desktop**

Run: `dotnet run --project DynamicsFitGap.csproj --no-restore -- --self-test`
Expected: `Todos os testes do motor de estimativa passaram.` (exit code `0`).

---

### Task 4: Canvas App (`App.fx.yaml` e `Screen1.fx.yaml`) e Sincronizador `key-user-publish-project.js`

**Files:**
- Modify: `PowerPlatform/CanvasAppSrc/Src/App.fx.yaml`
- Modify: `PowerPlatform/CanvasAppSrc/Src/Screen1.fx.yaml`
- Modify: `PowerPlatform/scripts/key-user-publish-project.js`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/Other/Solution.xml` (versão `2.1.0`)

**Interfaces:**
- Produces in Canvas App Power Fx state:
  - `varTab` values: `"PORTFOLIO"`, `"OVERVIEW"`, `"FITGAP"`, `"TEAM"`, `"SETTINGS"`, `"PROPOSAL"`, `"SCHEDULE"`, `"LIFECYCLE"`, `"NLQ"`
  - `colPortfolio` collection com todos os orçamentos cadastrados (código, nome, cliente, etapa, SDM, destinatário no cliente, datas, horas médias, valor estimado e payloads serializados/selecionáveis)
  - `colOfficialProfiles` com os 9 perfis `ARC05/06`, `AD02..05`, `PM04..06`
  - Variáveis de ciclo de vida do orçamento ativo (`varStage`, `varEstStartDate`, `varSdmName`, `varSentSdmDate`, `varClientRecipientName`, `varClientRecipientRole`, `varClientRecipientEmail`, `varSentClientDate`, `varDecisionDate`, `varDecisionNotes`) e `varNlQuery`

- [ ] **Step 1: Atualizar `App.fx.yaml` e `Screen1.fx.yaml` com `00 Orçamentos`, `02 Fit-Gap` em 2 blocos largos, `07 Fluxo & Funil`, `08 Busca Natural` e os 9 perfis oficiais**

Remover `btnTopLoadVwco` e `btnTopLoadMarketing` da barra superior. Adicionar os 9 botões de navegação lateral (`Y=158`, `Height=36`, espaçamento `4px`). Criar:
1. Aba `PORTFOLIO` (`00 Orçamentos`): caixa de busca + dropdown de etapa + lista/galeria clicável `galPortfolio` com colunas `Proposta | Orçamento | Cliente | Etapa | Destinatário no Cliente | Horas | Valor | [Abrir]`.
2. Aba `FITGAP` (`02 Fit-Gap`): Bloco 1 para Novo Requisito (`Código 110px` + `Nome 800px` + `+ Adicionar Requisito 154px`) e Bloco 2 para Novo Item Fit-Gap (`RQ 125px` + `Plataforma 295px` + `Categoria 230px` + `Complexidade 240px` + `+ Adicionar Item 166px` na linha 1; `txtItemDesc` `MultiLine` `1070px × 60px` na linha 2).
3. Aba `LIFECYCLE` (`07 Fluxo & Funil`): botões de etapa (`Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go`, `No-Go`), inputs para SDM, **Nome / Cargo / E-mail de quem recebe no Cliente** e datas, atualizando também o item correspondente em `colPortfolio`, seguidos do **Dashboard em Funil** renderizado em HTML/SVG.
4. Aba `NLQ` (`08 Busca Natural`): campo de pergunta `txtNlQuery` + botões de perguntas rápidas + resposta analítica em Power Fx sobre `colPortfolio`, `colRequirements`, `colItems` e `colOfficialProfiles`.

- [ ] **Step 2: Atualizar `PowerPlatform/scripts/key-user-publish-project.js` para sincronizar os 9 perfis oficiais e toda a carteira `colPortfolio`**

Garantir que `key-user-publish-project.js` escape quebras de linha e aspas com segurança, sincronize os 9 perfis oficiais em `atos_perfilprofissional` no Dataverse e gere automaticamente a coleção `colPortfolio` em `App.fx.yaml` a partir dos projetos de `Exemplos/*.json` e do Dataverse.

- [ ] **Step 3: Empacotar o Canvas App e a Solução Power Platform para validar zero erros de compilação Power Fx**

Run:
```powershell
node PowerPlatform/scripts/key-user-publish-project.js Exemplos/AOD1922.26_VWCO_Cancelamento_IC.json --offline-only
pac canvas pack --sources PowerPlatform/CanvasAppSrc --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged --allowWrite
```
Expected: `Unmanaged Pack complete. Packed Solution.` com exit code `0`.

---

### Task 5: Publicação no Dataverse (`LabCE DEV`), Auditoria das 3 Personas, Capturas de Tela e Commit Final

**Files:**
- Modify: `Exemplos/AOD1922.26_VWCO_Cancelamento_IC.json` (com metadados iniciais de `Lifecycle`)
- Create: `Exemplos/19998_Volkswagen_Marketing.json` (para popular a carteira local e Dataverse com múltiplos orçamentos em etapas distintas do funil)
- Create/Modify: `docs/images/orcamentos-lista.png`, `docs/images/fitgap-formulario-amplo.png`, `docs/images/fluxo-e-funil.png`, `docs/images/busca-linguagem-natural.png`
- Modify: `README.md`

**Interfaces:**
- Consumes: artefatos validados das Tasks 1–4.
- Produces: solução `v2.1.0` publicada em `https://labce.crm2.dynamics.com/`, perfis `ARC/AD/PM` atualizados em `atos_perfilprofissional`, aprovação das 3 personas (`especialista-power-platform`, `analista-testes-fitgap`, `key-user-fitgap`) e commit em português com imagens.

- [ ] **Step 1: Atualizar catálogo de perfis e projetos no Dataverse (`LabCE DEV`) e publicar a solução `v2.1.0`**

Executar `key-user-publish-project.js` para sincronizar os 9 perfis oficiais (`ARC05/06`, `AD02..05`, `PM04..06`) e os orçamentos no Dataverse, empacotar `.msapp` + `.zip` e publicar com `pac solution import --path PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --force-overwrite --publish-changes --async`.

- [ ] **Step 2: Auditar com as 3 personas oficiais (`especialista-power-platform`, `analista-testes-fitgap` e `key-user-fitgap`)**

Acionar os 3 subagentes especialistas para validar conformidade arquitetural Power Platform, paridade matemática dos novos custos e do funil, e ergonomia de validação no Canvas App.

- [ ] **Step 3: Gerar capturas de tela reais das 4 novidades, atualizar `README.md` e commitar em português**

Capturar via Edge headless `docs/images/orcamentos-lista.png`, `docs/images/fitgap-formulario-amplo.png`, `docs/images/fluxo-e-funil.png` e `docs/images/busca-linguagem-natural.png`, revisar visualmente com `read_file`, atualizar `README.md`, rodar `dotnet run -- --self-test` + `node --test` e realizar o commit em linguagem humana em português.
