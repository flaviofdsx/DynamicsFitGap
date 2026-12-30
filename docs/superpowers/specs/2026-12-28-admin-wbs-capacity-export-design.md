# Especificação de Desenho — Semantix | Estimatix v5.1.0: Catálogos no Admin, Código na Proposta Comercial, WBS Pós-Go e Exportação Mensal de Capacity (.xlsx)

- **Data:** 2026-12-28
- **Produto:** Semantix | Estimatix (`atos_fitgapnativo_b8f42`, WebResources e Solução `DynamicsFitGapStudio`)
- **Branch Alvo:** `feat/v500-estimatix-capacity-execucao` (versão da solução `5.1.0.0`)
- **Abordagem Escolhida:** Abordagem A (Coluna dedicada `atos_codigowbs` em `Projetos` + Exportação `.xlsx` multi-aba na ponte oficial `atos_DocxExportBridge.html` + Migração integral dos catálogos globais para `Admin`)

---

## 1. Intenção e Motivação de Negócio

Durante a validação em `LabCE DEV`, surgiram três necessidades diretas de governança e operação mensal da Semantix AI:

1. **Segregação de Catálogos Corporativos no `Admin`**:
   - As abas **Perfis & Tarifas** (`Perfis Profissionais`) e **Matriz de Complexidade** (`Taxas de Complexidade`) estavam expostas na Etapa 2 de cada orçamento (`ScrSettings`), embora alterem catálogos globais e tarifas confidenciais da empresa. Elas devem ficar exclusivamente dentro do módulo **`Admin`** (`ScrAdminUsers`, restrito a `varAuthIsAdmin`).
2. **Preenchimento Fiel do Código do Projeto na Proposta Comercial (`.docx`)**:
   - Na exportação da Proposta Comercial Word (`.docx`), o código do orçamento não estava sendo preenchido (permanecendo `AODXXXX.ANO` na capa/aceite ou vindo em branco) por dois motivos combinados:
     - `exportProjectToDesktopJson` em `atos_FitGapEngine.js` não selecionava `atos_codigoproposta` nem `atos_governancacomercial` na tabela `atos_projeto`, lendo apenas `proposal.code` minúsculo.
     - O modelo `CommercialProposalTemplate.docx` possui controles de conteúdo estruturados (`<w:sdt>`) na capa e na Carta de Aceite vinculados via `<w:dataBinding>` a `/cp:coreProperties/cp:category` (`docProps/core.xml`) e `/Properties/Company` (`docProps/app.xml`). Como `atos_SemantixDocxExporter.js` não atualizava `<cp:category>` nem `<Company>` (e mantinha `<w:dataBinding>` ativo com `<w:updateFields w:val="true"/>`), o Microsoft Word sobrescrevia o texto de volta para `AODXXXX.ANO – Nome do Projeto` ao abrir o documento.
3. **Código `WBS` Único por Projeto Pós-Go e Exportação Mensal de Capacity para Timesheet (`.xlsx`)**:
   - Todo orçamento que atinge **`Go`** passa a ter uma informação interna única por projeto: o **`Código WBS`**.
   - Mensalmente, a gestão exporta o **Capacity do mês** e envia a planilha para **todos os funcionários** para que cada profissional saiba em quais projetos está alocado, sua dedicação/horas planejadas no mês e a respectiva **`WBS`** para lançamento no **timesheet**.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (Goals)
1. Migrar **Perfis & Tarifas** e **Matriz de Complexidade** da Etapa 2 do orçamento (`ScrSettings` / `renderStep2SegmentedBar`) para subabas exclusivas de **`Admin`** (`ScrAdminUsers`), mantendo toda a funcionalidade existente (criação/edição de perfis, restauração dos 9 perfis oficiais Semantix, filtro por categoria, edição de horas Otimistas/Pessimistas, restauração das 33 faixas padrão e proteção `Modo Reunião`).
2. Corrigir integralmente o preenchimento do **Código do Projeto (`ProposalCode`)** e do **Cliente** na **Proposta Comercial (`.docx`)** (e manter paridade com a Proposta Técnica e Planilha `.xlsx`).
3. Criar a coluna física **`Código WBS`** (`atos_CodigoWbs` / `atos_codigowbs`, `nvarchar(100)`) na entidade `atos_Projeto` (`Projetos`), com espelhamento nos JSONs `Governança comercial` (`WbsCode`) e `Configurações da proposta` (`WbsCode` / `wbsCode`), editável pós-Go em `ScrOverview` (aba `Governança & Go/No-Go`) e em `ScrDeliveryExec` (`Execução Pós-Go`), e visível em `ScrDeliveryExec` e `ScrCapacityKpis`.
4. Disponibilizar em `ScrCapacityKpis` (`Capacity & KPIs`) o botão **`Exportar Capacity (.xlsx)`**, gerando via ponte oficial (`atos_DocxExportBridge.html` + `atos_SemantixDocxExporter.js`) uma planilha Excel `.xlsx` multi-aba referente ao mês/ano selecionado (`varCapRefMonth` / `varCapRefYear`), pronta para envio a todos os colaboradores.

### Não-Objetivos (Non-Goals)
- Múltiplas WBS por projeto, por requisito ou por alocação individual: conforme definição explícita do usuário, **a WBS é única por projeto**.
- Geração de Atas de Kickoff e Status em `.docx` (permanecem fora do escopo conforme decisão anterior).
- Uso de fluxos externos do Power Automate ou conectores que exijam reconfiguração manual em outro tenant.

### Anti-Objetivos (Anti-Goals — Falha Crítica se Ocorrer)
- **Vazar qualquer dado financeiro confidencial na planilha de Capacity Mensal**: como o arquivo é enviado a todos os funcionários, a exportação de Capacity **NUNCA** pode conter custo/hora, tarifa de venda/hora, margens, impostos ou valor financeiro de propostas/contratos.
- **Ultrapassar o limite de `15.360` bytes (`15 KB`) em `atos_DocxExportBridge.html`**.
- **Introduzir erros de tipagem/binding no compilador Power Fx do servidor**: proibido `IfError(Table, Boolean)` (coerção `Void`), auto-referência `ClearCollect(colX, ... colX ...)`, colunas não declaradas no `App.OnStart`, máscaras `"hh:nn"` ou soma direta `Date + Time`.
- **Expor nomes dos 5 subagentes da sessão ou jargão técnico de banco (`Dataverse`, `SQL`, `Oracle`, `atos_*`)** em textos visíveis da UI.

---

## 3. Restrições Técnicas, Escopo de Edições e Governança

- **Escopo por Edição (conforme diretriz anterior da sessão)**:
  - Alterações de interface visual (`Admin`, `ScrSettings`, `ScrOverview`, `ScrDeliveryExec`, `ScrCapacityKpis` e `ScrNaturalSearch`) aplicam-se ao **Canvas App 100% Nativo** (`atos_fitgapnativo_b8f42`).
  - As correções de exportação OpenXML (`.docx` e `.xlsx`) aplicam-se aos WebResources compartilhados (`atos_DocxExportBridge.html`, `atos_FitGapEngine.js`, `atos_SemantixDocxExporter.js`) e, para paridade de metadados da Proposta Comercial `.docx`, também a `CommercialProposalDocxExporter.cs`. `atos_FitGapStudio.html` e `MainForm.cs` não sofrem remodelação de abas.
- **Resolução Alvo**: `1366 x 768` sem sobreposição de controles (`X + Width <= Parent.Width`, `Y + Height <= Parent.Height`) e sem truncamento de rótulos.
- **Paleta Semantix AI**: `#12042A`, `#25084A`, `#5A179A`, `#7F35FD`, `#7FF0FF`, `#FBFAFD`.
- **Confidencialidade de Tarifas Corporativas (`Decisão de Arquitetura / Builder Call`)**:
  - Além de mover **Perfis & Tarifas** e **Matriz de Complexidade** da Etapa 2 (`ScrSettings`) para **`Admin`** (`ScrAdminUsers`), o atalho rápido `"Tabela oficial de custos ARC/AD/PM"` e a resposta de custos por perfil em `ScrNaturalSearch` (`Assistente IA`) passam a respeitar `varAuthIsAdmin && !varPrivacyMode` (exibindo aviso de acesso restrito ao `Admin` para demais perfis). Nas telas operacionais de estimativa (`ScrTeam` e `ScrSettings -> FIN`), mantêm-se os campos necessários à elaboração do orçamento com proteção pelo `Modo Reunião` (`varPrivacyMode`).
- **Isolamento de Snapshots Históricos ao Editar Catálogos no `Admin` (`Decisão de Arquitetura / Builder Call`)**:
  - Salvar ou restaurar **Perfis & Tarifas** ou **Matriz de Complexidade** em `ScrAdminUsers` atualiza **exclusivamente** as tabelas mestres globais (`Perfis Profissionais` e `Taxas de Complexidade`) e as coleções globais em memória (`colMasterProfiles`, `colEffectiveRates`), **sem** chamar `fxSaveCurrentProjectToDataverse()`. Se houver um orçamento aberto na etapa `"Em Estimativa"`, apenas recalcula a prévia em memória, preservando intactos os snapshots históricos de propostas já enviadas ou encerradas (`Go` / `No-Go`).
- **Alçada Pós-Go e Edição da `WBS` (conforme regras aprovadas da sessão)**:
  - Em `ScrOverview` (`s01_cntGoPoPanel`): o campo **`Código WBS`** (`s01_txtWbsCode`) e o botão **`Salvar WBS`** (`s01_btnSaveWbs`) ficam habilitados quando o orçamento está em **`Go`** (ou durante o registro do `Go` por quem decide `Go/No-Go`: `ADMIN`, `PM`, `ARQUITETO` estrito `ARC06/ARC05` ou `SDM` via `Patch` direto na coluna `'Código WBS'` e JSON de governança). Em `No-Go`, fica congelado (somente `ADMIN`).
  - Em `ScrDeliveryExec` (`Execução Pós-Go`): conforme definido anteriormente pelo usuário (*"apenas PM, arquitetos e administrador podem alterar depois do GO; especialista acessa para visualização"*), os controles de escrita (`Salvar Status` + `WBS`, progresso de RQs, alocação nominal pós-Go e notas/plano de ação) usam `varCanEditPostGo` (`Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false)`), mantendo visualização integral para `SDM` e `Especialista AD05`.
- **Compatibilidade OData v9.2 e Metadados Nativos**:
  - Após adicionar `atos_CodigoWbs` em `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml` (e views/forms), executar `node PowerPlatform/scripts/generate-native-datasources.js` antes de gerar as telas `.fx.yaml`, mantendo `Card Forms` com exatamente 4 seções (`ColorStrip`, `CardHeader`, `CardDetails`, `CardFooter`).

---

## 4. Abordagens Consideradas

1. **Abordagem A (Escolhida)**: Coluna dedicada `atos_codigowbs` (`Código WBS`) em `atos_Projeto` + espelho JSON + planilha `.xlsx` de 3 abas gerada client-side/OData na ponte oficial `atos_DocxExportBridge.html` / `atos_SemantixDocxExporter.js` + migração integral dos catálogos para `Admin`.
   - *Por que venceu*: 100% portável entre tenants sem fluxos externos, coluna auditável no modelo de dados e planilha `.xlsx` formatada pronta para envio ao time.
2. **Abordagem B (Descartada)**: `WBS` apenas serializada em JSON + exportação `.csv` simples.
   - *Por que foi descartada*: sem coluna própria para visões/integrações e `.csv` de aba única sujeito a falhas de codificação/separador no Excel dos colaboradores.
3. **Abordagem C (Descartada)**: Power Automate Cloud Flow gerando `.xlsx` no SharePoint/OneDrive.
   - *Por que foi descartada*: quebra a portabilidade zero-configuração entre ambientes/tenants.

---

## 5. Detalhamento Arquitetural por Componente

### 5.1. Modelo de Dados (`atos_Projeto` e Coleções Power Fx)
1. **Entidade `atos_Projeto` (`PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`)**:
   - Novo atributo customizado `PhysicalName="atos_CodigoWbs"`, `Name="atos_codigowbs"`, `LogicalName="atos_codigowbs"`, `Type="nvarchar"`, `MaxLength="100"`, `Format="text"`, `RequiredLevel="none"`.
   - `displayname` (`1046` e `1033`): `"Código WBS"`.
   - Incluir `atos_codigowbs` no formulário principal de `atos_Projeto` (sem alterar a estrutura de 4 seções dos Card Forms) e regenerar `DataSources/Projetos.json` e `pkgs/TableDefinitions/Projetos.json` via `generate-native-datasources.js`.
2. **Variáveis e Coleções Power Fx (`engineFormulas.js`)**:
   - `App.OnStart`: inicializar `Set(varWbsCode, "");` e incluir `WbsCode: ""` nos schemas estáticos de `colPortfolioLive`, `colGoProjectsDelivery` e `colNominalAllocations`.
   - `fxBuildPortfolioLive()`: ler `WbsCol: Coalesce(_p.'Código WBS', "")` com fallback em `_gov.WbsCode` / `_cfg.WbsCode` / `_cfg.wbsCode`, preenchendo `WbsCode` em cada item de `colPortfolioLive`.
   - `fxLoadProjectAndRecalc()`: carregar `varWbsCode` a partir de `_projRec.WbsCol` -> `_gov.WbsCode` -> `_cfg.WbsCode` -> `""` (e limpar `Set(varWbsCode, "")` quando nenhum projeto estiver aberto ou em `fxCloneBudget` — um orçamento clonado nasce em `"Em Estimativa"` com `varWbsCode = ""`!).
   - `fxSaveCurrentProjectToDataverse()` e `fxTransitionStageWithGovernance()`: gravar `'Código WBS': Left(Trim(Coalesce(varWbsCode, "")), 95)` em `Projetos`, além de `WbsCode: Trim(Coalesce(varWbsCode, ""))` dentro de `'Governança comercial'` e `'Configurações da proposta'`, e atualizar `WbsCode` no `Patch(colPortfolioLive, ...)`.
   - `fxRefreshCapacityAndKpis()`:
     - Em `_goProjsScalar`: extrair `WbsTxt` a partir de `Coalesce(If(!IsBlank(Trim(Coalesce(_gp.'Código WBS', ""))), Trim(_gp.'Código WBS'), Blank()), ...)` (com fallback via `LookUp(colPortfolioLive, ProjectId = _gp.Projeto).WbsCode`).
     - Em `colGoProjectsDelivery`: expor `WbsCode: _gpr.WbsTxt`.
     - Em `colNominalAllocations`: expor `WbsCode: If(!IsBlank(_gpMatch), _gpMatch.WbsTxt, "")`.
     - Em `colCapacityMonthlyGrid.ProjectsSummary`: formatar cada alocação ativa do mês exibindo a WBS quando existir, ex.:
       `ProjectCode & If(!IsBlank(Trim(WbsCode)), " [WBS: " & Trim(WbsCode) & "]", "") & " (" & Text(Round(AllocPct, 0)) & "%)"`.

### 5.2. Migração de `Perfis & Tarifas` e `Matriz de Complexidade` para `Admin`
1. **Etapa 2 do Orçamento (`shell.js` -> `renderStep2SegmentedBar` e `screenSettings.js` -> `ScrSettings`)**:
   - Remover os botões `${prefix}_btnSegProf` (`Perfis & Tarifas`) e `${prefix}_btnSegComp` (`Matriz de Complexidade`) de `renderStep2SegmentedBar`, redistribuindo harmoniosamente os **3 botões restantes** em `1326px`:
     - `Alocação por Requisito` (`TEAM`, `X=8`, `Width=420`)
     - `Premissas Financeiras & Atividades` (`FIN`, `X=438`, `Width=450`)
     - `Calendário de Feriados` (`HOL`, `X=898`, `Width=420`)
   - Em `ScrSettings` (`screenSettings.js`):
     - Remover `s04_cntProf` e `s04_cntComp` (e seus controles/resets exclusivos), mantendo `s04_cntFin` (`FIN`) e `s04_cntHol` (`HOL`).
     - No `OnVisible` de `ScrSettings`, garantir que se `varSettingsTab` não for `"FIN"` nem `"HOL"`, normalize para `Set(varSettingsTab, "FIN")`.
2. **Tela `Admin` (`screenAdminUsers.js` -> `ScrAdminUsers`, prefixo `s10`)**:
   - Expandir `s10_cntAdminSubtabs` (`Width=1326`, `Height=46`, `X=20`, `Y=96`) para **5 subabas** bem dimensionadas + label de feedback compacto ou integrado:
     1. `s10_btnTabUsers` (`varAdminTab = "USUARIOS"`, `"Usuários & Acessos"`, `X=8`, `Width=184`)
     2. `s10_btnTabProfiles` (`varAdminTab = "PERFIS"`, `"Perfis & Tarifas"`, `X=198`, `Width=180`)
     3. `s10_btnTabComplexity` (`varAdminTab = "COMPLEXIDADE"`, `"Matriz de Complexidade"`, `X=384`, `Width=214`)
     4. `s10_btnTabParams` (`varAdminTab = "PARAMETROS"`, `"Parâmetros & Ambiente"`, `X=604`, `Width=214`)
     5. `s10_btnTabAudit` (`varAdminTab = "AUDITORIA"`, `"Histórico Push"`, `X=824`, `Width=164`)
     - `s10_lblAdminFeedback` (`X=996`, `Width=318`, `Align.Right`).
   - Implementar `s10_cntProfilesTab` (`Visible: =varAdminTab = "PERFIS"`, `X=20`, `Y=150`, `Width=1326`, `Height=604`) contendo:
     - Barra superior (`s10_cntProfBar`): título corporativo, campos de criação (`s10_txtNewProfName`, `s10_txtNewProfCost`, `s10_txtNewProfSale`, `s10_txtNewProfCap`, máscaras `varPrivacyMode`, botão `s10_btnAddProfile` `"+ Adicionar Perfil"`) e botão `s10_btnSyncOfficialProfs` (`"Restaurar Perfis Oficiais"`).
     - Grade (`s10_galProfiles`): edição por linha (`s10_txtProfRowName`, `s10_txtProfRowCost`, `s10_txtProfRowSale`, `s10_txtProfRowCap`, máscaras `varPrivacyMode`, botão `s10_btnSaveProfRow` `"Salvar Perfil"`), atualizando `'Perfis Profissionais'`, `fxRefreshMasterCatalogs()`, `colEffectiveProfiles` e recalculando o orçamento ativo se houver (`!IsBlank(varCurrentProjectId)`).
   - Implementar `s10_cntComplexityTab` (`Visible: =varAdminTab = "COMPLEXIDADE"`, `X=20`, `Y=150`, `Width=1326`, `Height=604`) contendo:
     - Barra superior (`s10_cntCompBar`): filtro `s10_ddCompCat` por categoria Fit-Gap + botão `s10_btnSyncDefaultRates` (`"Restaurar Matriz Padrão"`).
     - Grade (`s10_galRates`): exibição de Categoria, Complexidade, edição de `s10_txtRateRowOpt` (`Horas Otimistas`) e `s10_txtRateRowPess` (`Horas Pessimistas`), cálculo ao vivo da `Média` e botão `s10_btnSaveRateRow` (`"Salvar Faixa"`), atualizando `'Taxas de Complexidade'`, `fxRefreshMasterCatalogs()` e recalculando a memória se houver orçamento ativo.

### 5.3. Campo `Código WBS` em `ScrOverview` e `ScrDeliveryExec`
1. **Aba `Governança & Go/No-Go` em `ScrOverview` (`screenOverview.js`)**:
   - No painel `s01_cntGoPoPanel` (`Comprovante Go — Pedido de Compra (PO) & WBS`, `X=420`, `Y=228`, `Width=436`, `Height=168` ajustado sem colisão com `s01_cntNoGoPanel` em `Y=404`):
     - Adicionar campo nativo `s01_txtWbsCode` (`Default: =varWbsCode`, `HintText: ="Ex.: WBS-BR-2026-0042"`, `OnChange: =Set(varWbsCode, Trim(Self.Text))`) com rótulo `"Código WBS Interno (Timesheet)"` e botão compacto `s01_btnSaveWbs` (`"Salvar WBS"`) ou salvamento integrado tanto em `Salvar Governança` / `Salvar` do topo quanto ao salvar a PO / clicar em `Salvar WBS`, habilitado para `Coalesce(varCanDecideGoNoGo, false) || Coalesce(varAuthIsStrictArchitect, false) || Coalesce(varAuthIsAdmin, false)`.
     - Exibir também a `WBS` na faixa de resumo de governança (`s01_lblLifecycleSummary` / KPI strip) quando preenchida.
2. **Tela `Execução Pós-Go` (`ScrDeliveryExec` / `screenDeliveryExec.js`)**:
   - No cabeçalho `s12_cntExecHeader` (`Width=956`, `Height=84`):
     - Ajustar a linha de campos (`Y=48`) para acomodar o campo **`WBS:`** (`s12_lblExecWbsCap` + `s12_txtExecWbs`, `Default: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).WbsCode, "")`, `HintText: ="Código WBS..."`) ao lado de `Status`, `Farol`, `Início` e `Término`, sem sobreposição em `956px`!
     - Ao clicar em `s12_btnSaveExecHeader` (`"Salvar Status"`), persistir também `'Código WBS': Left(Trim(s12_txtExecWbs.Text), 95)` (e sincronizar `varWbsCode` se `varCurrentProjectId = varSelectedDeliveryProjId`), habilitando a edição de WBS/Status para `varAuthIsAdmin || varAuthIsPm || varAuthIsStrictArchitect || varAuthIsSdm`.
   - Na lista esquerda de projetos em Go (`s12_galDeliveryProjs`): exibir `WBS` junto ao código do projeto (`ThisItem.ProposalCode & If(!IsBlank(Trim(ThisItem.WbsCode)), " • WBS: " & ThisItem.WbsCode, " • Sem WBS")`).
   - Na aba `2. Time Nominal Alocado` (`s12_galProjAllocations`) e no modal de alocação de `ScrCapacityKpis` (`s11_ddAllocProj` / `s11_galModalAllocs`): exibir claramente a `WBS` do projeto para conferência imediata.

### 5.4. Exportação Mensal de Capacity para Timesheet (`.xlsx`)
1. **Botão em `ScrCapacityKpis` (`screenCapacityKpis.js`)**:
   - Na barra superior `s11_cntSubTabBar` (`X=20`, `Y=94`, `Width=1326`, `Height=40`), entre `s11_btnTabVacations` (`X=528`, `Width=174` -> termina em `702`) e o seletor de competência mensal (`X=904..1318`), posicionar o botão de destaque **`s11_btnExportCapXlsx`** (`Text: ="Exportar Capacity (.xlsx)"`, `X=712`, `Y=5`, `Width=184`, `Height=30`, `Fill: =RGBA(16, 124, 65, 1)`, `Color: =RGBA(255, 255, 255, 1)`):
     - `OnSelect`: dispara `Launch(fxBridgeUrlExpr() & "?data=" & EncodeUrl("mode=capacity&year=" & Text(varCapRefYear) & "&month=" & Text(varCapRefMonth)), {}, LaunchTarget.New)` e atualiza `varStatus`.
2. **Ponte `atos_DocxExportBridge.html` (`< 15.360` bytes)**:
   - Aceitar `mode=capacity` com parâmetros `year` e `month` em `parseRequestParams()`.
   - Quando `req.mode === "capacity"`, exibir título `"Exportador de Capacity Mensal — Estimatix (.xlsx)"`, ocultar os botões de proposta `.docx`, exibir botão `"Baixar Capacity Mensal (.xlsx)"`, chamar `DynamicsFitGap.SemantixDocx.createMonthlyCapacityXlsxBytes(xrm, req.year, req.month)` e disparar o download automático `Semantix Estimatix - Capacity YYYY-MM (Timesheet & WBS).xlsx`.
   - Compactar espaços/CSS internos do HTML para manter o arquivo com folga abaixo de `15.000` bytes (limite rígido: `< 15.360` bytes).
3. **Gerador `createMonthlyCapacityXlsxBytes(xrm, year, month)` em `atos_SemantixDocxExporter.js`**:
   - Consulta via `xrm.WebApi` (`atos_usuariofitgap`, `atos_projeto`, `atos_alocacaonominal`, `atos_feriasausencia`, `atos_feriado`), usando exatamente a mesma regra matemática do `ScrCapacityKpis` (`8h/dia útil` de segunda a sexta, descontando feriados nacionais/globais e férias do colaborador no mês, e semanas `Sem 1: dias 1..7`, `Sem 2: 8..14`, `Sem 3: 15..21`, `Sem 4: 22..28`, `Sem 5: 29..fim`).
   - **Garantia de Confidencialidade**: nenhum atributo financeiro (`atos_custoporhora`, `atos_valordevendaporhora`, `atos_margem`, `atos_impostos`, valores em `R$`) é lido ou escrito.
   - **Estrutura das 3 Abas do `.xlsx`**:
     - **Aba 1 — `Timesheet & WBS`** *(aba principal aberta por padrão para os funcionários)*:
       - Colunas: `COMPETÊNCIA`, `PROFISSIONAL`, `E-MAIL`, `CARGO / NÍVEL`, `CÓDIGO WBS`, `CÓDIGO PROJETO`, `PROJETO`, `CLIENTE`, `PAPEL NO PROJETO`, `INÍCIO NO MÊS`, `TÉRMINO NO MÊS`, `% DEDICAÇÃO`, `DIAS ÚTEIS LÍQUIDOS`, `HORAS PLANEJADAS NO MÊS`.
       - **Cálculo Mensal Exato (`Decisão de Arquitetura / Builder Call`)**: para cada alocação de projeto em `Go` que intercepta `[inícioMês, fimMês]`, `DIAS ÚTEIS LÍQUIDOS` conta os dias úteis (seg–sex) dentro da interseção `[max(DataInício, inícioMês), min(DataTérmino, fimMês)]`, descontando feriados nacionais/globais e os dias de `Férias e Ausências` daquele colaborador na janela; `HORAS PLANEJADAS NO MÊS = Round(DIAS ÚTEIS LÍQUIDOS * 8 * (% DEDICAÇÃO / 100), 1)`, garantindo que a soma das horas do colaborador na Aba 1 bata exatamente com `HORAS ALOCADAS (h)` na Aba 2.
       - **Visibilidade de Todos os Funcionários (`Decisão de Arquitetura / Builder Call`)**: colaboradores ativos (`Capacidade base > 0`) sem alocação em projeto `Go` no mês também aparecem com 1 linha na Aba 1 (`CÓDIGO WBS = "SEM ALOCAÇÃO NO MÊS"`, `% DEDICAÇÃO = 0%`, `HORAS PLANEJADAS NO MÊS = 0`), para que todo funcionário encontre seu nome imediatamente ao abrir a planilha. Se um projeto em `Go` ainda estiver sem WBS preenchida, exibe `"Pendente WBS"`.
       - Ordenada por `PROFISSIONAL` (A–Z) e `INÍCIO NO MÊS`.
     - **Aba 2 — `Resumo Mensal Capacity`**:
       - Colunas: `COMPETÊNCIA`, `PROFISSIONAL`, `E-MAIL`, `CARGO`, `CAP. BASE (%)`, `DIAS ÚTEIS MÊS`, `DIAS FÉRIAS/AUSÊNCIA`, `DISP. LÍQUIDA (h)`, `HORAS ALOCADAS (h)`, `SALDO LIVRE / BENCH (h)`, `% OCUPAÇÃO`, `STATUS`, `SEM 1 (%)`, `SEM 2 (%)`, `SEM 3 (%)`, `SEM 4 (%)`, `SEM 5 (%)`, `PROJETOS & WBS ATIVOS`, `LIBERAÇÃO`.
     - **Aba 3 — `Férias & Ausências`**:
       - Colunas: `COMPETÊNCIA`, `PROFISSIONAL`, `E-MAIL`, `TIPO DE AUSÊNCIA`, `INÍCIO`, `TÉRMINO`, `DIAS ÚTEIS NO MÊS`, `OBSERVAÇÃO`.

### 5.5. Correção do Código do Projeto na Proposta Comercial (`.docx`)
1. **`atos_FitGapEngine.js`**:
   - Em `exportProjectToDesktopJson`: incluir `atos_codigoproposta` e `atos_governancacomercial` no `$select` de `atos_projeto`.
   - Parsear `gov = JSON.parse(proj.atos_governancacomercial || "{}")` com segurança e passar `proposalCode: proj.atos_codigoproposta || proposal.ProposalCode || proposal.code || gov.ProposalCode || ""` em `bundle.project`.
   - Em `buildDesktopJsonFromBundle`: resolver `ProposalCode` como `String(proj.proposalCode || proposal.ProposalCode || proposal.code || "").trim()`.
2. **`atos_SemantixDocxExporter.js` (`createCommercialDocxBytes` e `createTechnicalDocxBytes`)**:
   - Criar helper `unwrapDataBoundSdts(xmlDoc, rootEl)` (ou remover `<w:dataBinding>` / `<w:placeholder>` dentro de `<w:sdtPr>` ao atualizar parágrafos e documentos) para impedir que o Word sobrescreva o conteúdo com valores antigos de CustomXML/CoreProperties ao abrir o arquivo.
   - Em `createCommercialDocxBytes`:
     - Atualizar `cp:category` em `docProps/core.xml` para `code + " - " + projectName` (igual ao exportador C# `CommercialProposalDocxExporter.cs`).
     - Atualizar `<Company>` em `docProps/app.xml` para `client` (cobrindo os 17 bindings `/Properties/Company` do template comercial).
     - Substituir tanto `"AODXXXX.ANO – Nome do Projeto"` (com travessão `–` e hífen `-`) quanto `"AODXXXX.ANO"` e `"Nome do Projeto"` em `word/document.xml`, cabeçalhos e rodapés.
   - Em `CommercialProposalDocxExporter.cs` (paridade Desktop `.NET 10`): atualizar também `<Company>` em `docProps/app.xml` e remover `<w:dataBinding>` estático se presente, mantendo 100% de paridade entre Web e Desktop.

---

## 6. O Que Fica a Critério do Implementador (Builder Calls)
- Ajustes finos de pixel (`X`, `Y`, `Width`) internos aos cards desde que nenhum controle ultrapasse `1366 x 768` ou sobreponha vizinhos.
- Nomes internos de variáveis locais dentro de blocos `With({ ... }, ...)` do Power Fx, respeitando todas as regras de tipagem estrita do `Microsoft.PowerFx`.
- Testes automatizados em `PowerPlatform/tests/*.test.js` e `SelfTests.cs` cobrindo todas as novas regras.
