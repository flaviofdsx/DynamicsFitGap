# Especificação de Desenho — Semantix | Estimatix v5.2.0: Integração Azure DevOps Boards Pós-Go (Dois Modelos de Provisionamento, Hierarquia Epic/Feature/User Story e Alocação Automática)

- **Data:** 2026-12-28
- **Produto:** Semantix | Estimatix (`atos_fitgapnativo_b8f42`, WebResources e Solução `DynamicsFitGapStudio`)
- **Branch Alvo:** `feat/v500-estimatix-capacity-execucao` (versão da solução `5.2.0.0`)
- **Abordagem Escolhida:** Abordagem A — Ponte dedicada `atos_AzureDevOpsBridge.html` + `atos_AzureDevOpsSync.js` integrada ao módulo `Admin` (`Parâmetros & Ambiente`) e à tela `Execução Pós-Go`, suportando os **dois modelos de provisionamento** no Azure DevOps (`Projeto Existente` e `Criar Novo Projeto`).

---

## 1. Intenção e Motivação de Negócio

Após um orçamento atingir **`Go`** e ter os profissionais nominalmente alocados na equipe de entrega, o Gerente de Projetos (`PM`), `Arquiteto` ou `Administrador` precisa transformar o escopo aprovado diretamente em estrutura de trabalho no **Azure DevOps Boards**, sem retrabalho manual de redigitar requisitos, itens e responsáveis:

1. **Parametrização Corporativa no `Admin`**:
   - Centralizar em **`Admin → Parâmetros & Ambiente`** as credenciais e padrões de conexão com o Azure DevOps (Organização/URL, Token `PAT` mascarado, Modo Padrão de Provisionamento, Projeto Padrão, Processo/Tipos de Work Item e Area Path Base), mantendo portabilidade entre ambientes/tenants.
2. **Suporte Simultâneo aos 2 Modelos de Organização no Azure DevOps**:
   - **Modelo 1 (`PROJETO_EXISTENTE`)**: utiliza um `Team Project` já existente no Azure DevOps, criando/garantindo uma sub-área (`Area Path`) e Time/Board dedicado para o orçamento.
   - **Modelo 2 (`CRIAR_NOVO_PROJETO`)**: cria um novo `Team Project` do zero no Azure DevOps usando o template de processo configurado (ex.: `Agile`), aguardando o provisionamento assíncrono concluir antes de popular o Board.
3. **Hierarquia Completa de Escopo e Alocação de Pessoas**:
   - **`Epic`** = Nome do Projeto (com Código do Orçamento e `Código WBS` quando preenchido);
   - **`Feature`** (filha do `Epic`) = cada Requisito (`RQ-1`, `RQ-2`...);
   - **`User Story`** (filha da respectiva `Feature`) = cada Item Fit-Gap da RQ (`RQ-1.1`, `RQ-1.2`... com descrição técnica/funcional, tecnologia Dynamics 365 / Power Platform, categoria, complexidade e esforço estimado em horas);
   - **Alocação automática (`System.AssignedTo`)**: vincula os cards aos profissionais nominalmente alocados no projeto e aos responsáveis definidos por RQ.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (Goals)
1. Estender `atos_ParametroFitGap` (`Parâmetros FitGap`) com os parâmetros de integração Azure DevOps e exibi-los em **`Admin → Parâmetros & Ambiente`** (`ScrAdminUsers`) com sub-seletor limpo (`Notificações & Portabilidade` | `Integração Azure DevOps Boards`), máscara de senha no `PAT` e botão **`Testar Conexão Azure DevOps`**.
2. Estender `atos_Projeto` (`Projetos`) com `atos_adoboardurl` (`URL do Board Azure DevOps`) e `atos_adosyncmeta` (`Metadados Azure DevOps`) para rastrear o `Epic` e o mapa de IDs gerados, garantindo **idempotência** (clicar novamente atualiza cards existentes e cria apenas novos RQs/itens, sem duplicar cards) e exibindo atalho **`Abrir Board no Azure DevOps`**.
3. Adicionar na tela **`Execução Pós-Go`** (`ScrDeliveryExec`) a aba **`4. Azure DevOps Board`** (`varDeliveryActiveTab = "ADO_SYNC"`), exibindo status de sincronização, seletor do modelo (`Projeto Existente` vs `Criar Novo Projeto`), nome do projeto alvo no Azure DevOps, resumo da hierarquia/alocação e o botão **`Gerar / Sincronizar Board no Azure DevOps`** (habilitado pós-Go e quando houver profissionais alocados no projeto).
4. Implementar os novos WebResources `atos_AzureDevOpsBridge.html` e `atos_AzureDevOpsSync.js` registrados em `Solution.xml` (`v5.2.0.0`), com progresso visual passo a passo na identidade Semantix AI.

### Não-Objetivos (Non-Goals)
- Sincronização bidirecional automática em tempo real (webhooks do Azure DevOps de volta para o Estimatix) nesta fase — a sincronização é disparada sob demanda pelo botão no Estimatix.
- Alterar `atos_DocxExportBridge.html` (que permanece exclusivo para `.docx`/`.xlsx`/anexos e abaixo de `15 KB`) ou remodelar `atos_FitGapStudio.html` / `MainForm.cs`.
- Geração de Atas em `.docx` (fora de escopo).

### Anti-Objetivos (Anti-Goals — Falha Crítica se Ocorrer)
- **Expor o Token `PAT` em texto aberto para não-administradores**: na tela do `Admin` o campo `PAT` deve operar com `TextMode.Password` (com opção de revelar restrita a `varAuthIsAdmin`), e em memória Power Fx `varParamAdoPat` não deve ser exibida em nenhuma outra tela.
- **Vazar dados financeiros confidenciais (`R$`, tarifas/hora, custos, margens ou preço de venda) nos cards do Azure DevOps**: as descrições dos Work Items podem conter **apenas horas técnicas estimadas**, escopo funcional, tecnologia e `WBS` — **zero valores monetários**.
- **Duplicar `Epic`, `Features` ou `User Stories` ao clicar duas vezes em Sincronizar**: o mapa `atos_adosyncmeta` deve atualizar via `PATCH` os IDs já criados e criar apenas itens novos.
- **Abortar toda a geração do Board se um e-mail alocado ainda não tiver licença/acesso na organização do Azure DevOps**: se a API rejeitar `System.AssignedTo` para um card específico, o sincronizador deve reenviar automaticamente aquele card sem `System.AssignedTo`, registrando o nome/e-mail na descrição e exibindo um alerta amigável no resumo final.
- **Introduzir erros de tipagem Power Fx (`Void` em `IfError`, `ClearCollect` circular, colunas não declaradas em `App.OnStart`, `"hh:nn"`, `Date + Time`) ou colisões em `1366 x 768`**.

---

## 3. Restrições Técnicas e Governança de Acesso

- **Resolução Alvo**: `1366 x 768` sem sobreposição (`X + Width <= Parent.Width`, `Y + Height <= Parent.Height`).
- **Alçada Pós-Go (`ScrDeliveryExec`)**:
  - Visualização da aba `4. Azure DevOps Board` e do botão `Abrir Board no Azure DevOps` (quando já gerado): liberada para todos com acesso a `Execução Pós-Go` (`varCanAccessGovernanceAndDelivery`, incluindo `Especialista AD05` e `SDM`).
  - Disparo do botão **`Gerar / Sincronizar Board no Azure DevOps`** e edição do modo/projeto alvo: restrito a `fxCanEditPostGoExpr()` (`ADMIN`, `PM` e `ARQUITETO` estrito `ARC06/ARC05`), exigindo projeto selecionado em `Go` e **pelo menos 1 profissional alocado nominalmente** (`CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0`) para cumprir a regra *"após o GO e toda a seleção de alocação de profissionais"*.
- **Limites de WebResources**: cada novo WebResource (`atos_AzureDevOpsBridge.html` e `atos_AzureDevOpsSync.js`) deve ficar bem abaixo de `2,5 MB` (estimado `< 35 KB` cada), mantendo `atos_DocxExportBridge.html < 15.360` bytes intacto e todos os Card Forms com 4 seções.

---

## 4. Abordagens Consideradas

1. **Abordagem A (Escolhida)**: WebResource dedicado (`atos_AzureDevOpsBridge.html` + `atos_AzureDevOpsSync.js`) acionado a partir do Canvas App Nativo, comunicando-se via OData v9.2 (mesma origem) e Azure DevOps REST API v7.1 (`CORS` + `Basic :PAT`), com gravação de metadados de idempotência em `Projetos`.
2. **Abordagem B (Descartada)**: Plug-in C# síncrono no Dataverse — descartada pelo timeout rígido de 2 minutos do sandbox ao criar novo `Team Project` + centenas de Work Items e falta de feedback visual card a card.
3. **Abordagem C (Descartada)**: Power Automate Cloud Flow — descartada por exigir reconfiguração manual de conexões em novos tenants.

---

## 5. Detalhamento Arquitetural por Componente

### 5.1. Modelo de Dados Dataverse (`atos_ParametroFitGap` e `atos_Projeto`)
1. **Entidade `atos_ParametroFitGap` (`PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_ParametroFitGap/Entity.xml`)**:
   - Novos atributos `nvarchar` (`ValidForCreateApi=1`, `ValidForUpdateApi=1`, `ValidForReadApi=1`, `IsRetrievable=1`, `IntroducedVersion="5.2.0.0"`):
     - `atos_AdoOrgUrl` (`atos_adoorgurl`, `MaxLength=300`, DisplayName `"URL da Organização Azure DevOps"`)
     - `atos_AdoPat` (`atos_adopat`, `MaxLength=300`, DisplayName `"Token PAT Azure DevOps"`)
     - `atos_AdoModoPadrao` (`atos_adomodopadrao`, `MaxLength=60`, DisplayName `"Modo padrão Azure DevOps"`) — valores `"PROJETO_EXISTENTE"` (default) ou `"CRIAR_NOVO_PROJETO"`
     - `atos_AdoProjetoPadrao` (`atos_adoprojetopadrao`, `MaxLength=200`, DisplayName `"Projeto padrão Azure DevOps"`)
     - `atos_AdoProcesso` (`atos_adoprocesso`, `MaxLength=100`, DisplayName `"Processo Azure DevOps"`) — default `"Agile"`
     - `atos_AdoMapeamentoTipos` (`atos_adomapeamentotipos`, `MaxLength=200`, DisplayName `"Tipos de Work Item Azure DevOps"`) — formato `"Epic;Feature;User Story"` (default `"Epic;Feature;User Story"`)
     - `atos_AdoAreaBase` (`atos_adoareabase`, `MaxLength=300`, DisplayName `"Area Path base Azure DevOps"`)
2. **Entidade `atos_Projeto` (`PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_Projeto/Entity.xml`)**:
   - Novos atributos (`IntroducedVersion="5.2.0.0"`):
     - `atos_AdoBoardUrl` (`atos_adoboardurl`, `nvarchar`, `MaxLength=500`, DisplayName `"URL do Board Azure DevOps"`)
     - `atos_AdoSyncMeta` (`atos_adosyncmeta`, `ntext` / memo `MaxLength=100000`, DisplayName `"Metadados Azure DevOps"`)
   - Executar `node PowerPlatform/scripts/generate-native-datasources.js` para atualizar `DataSources/*.json`, `pkgs/TableDefinitions/*.json`, `CanvasManifest.json` e `atos_fitgapnativo_b8f42.meta.xml`.
   - Em `fxCloneBudget` (`engineFormulas.js`), garantir que um orçamento clonado **não** copie `atos_adoboardurl` nem `atos_adosyncmeta` (nasce sem vínculo com o Board do projeto original).

### 5.2. Parametrização no `Admin` (`ScrAdminUsers` / `screenAdminUsers.js`)
1. **Sub-seletor em `s10_cntParamsTab` (`Parâmetros & Ambiente`, `Width=1326, Height=604`)**:
   - Inicializar `Set(varAdminParamSection, "GERAL")` e `Set(varShowAdoPatPlain, false)` em `App.OnStart`.
   - No cabeçalho escuro `s10_rectParamsHdr` (`Height=44`), posicionar dois botões de seção à direita sem sobrepor o título:
     - `s10_btnParamSecGeneral` (`"1. Notificações & Ambiente"`, `varAdminParamSection = "GERAL"`)
     - `s10_btnParamSecAdo` (`"2. Azure DevOps Boards"`, `varAdminParamSection = "ADO"`)
   - Os controles atuais de `s10_cntParamsTab` ficam com `Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"` (preservando 100% da geometria atual!).
   - Novo container `s10_cntAdoParamsPanel` (`Visible: =varAdminParamSection = "ADO"`, `X=0, Y=44, Width=1326, Height=560`) contendo:
     - `s10_txtAdoOrgUrl` (`URL ou Nome da Organização Azure DevOps`, ex.: `https://dev.azure.com/semantix`)
     - `s10_txtAdoPat` (`Token de Acesso Pessoal — PAT`, `Mode: =If(varShowAdoPatPlain, TextMode.SingleLine, TextMode.Password)`) + botão `s10_btnToggleAdoPat` (`"Mostrar"` / `"Ocultar"`)
     - `s10_ddAdoDefaultMode` (`Modo Padrão de Provisionamento`: Items `Table({ Label: "Projeto Existente (Criar Área & Board)", Code: "PROJETO_EXISTENTE" }, { Label: "Criar Novo Projeto (Team Project)", Code: "CRIAR_NOVO_PROJETO" })` ou strings equivalentes claras mapeadas para `"PROJETO_EXISTENTE"` / `"CRIAR_NOVO_PROJETO"`)
     - `s10_txtAdoDefaultProject` (`Projeto Padrão no Azure DevOps`, ex.: `Dynamics365-Projetos`)
     - `s10_ddAdoProcess` (`Template de Processo`: `["Agile", "Scrum", "CMMI", "Basic"]`, preenchendo automaticamente `s10_txtAdoWorkItemTypes` no `OnChange` com `"Epic;Feature;User Story"`, `"Epic;Feature;Product Backlog Item"`, `"Epic;Feature;Requirement"` ou `"Epic;Issue;Task"`)
     - `s10_txtAdoWorkItemTypes` (`Mapeamento Epic;Feature;Item da RQ`, editável para processos customizados)
     - `s10_txtAdoAreaBase` (`Sub-área / Caminho Base opcional`, ex.: `Clientes` ou em branco para usar a raiz do projeto)
     - Banner instrutivo explicando os escopos mínimos do PAT (`Work Items: Read & Write` para criar Epic/Feature/User Story; adicionar `Project and Team: Read & Write` para criar novo Team Project ou Time/Board dedicado).
     - Botões de ação na base:
       - `s10_btnSaveAdoParams` (`"Salvar Parâmetros Azure DevOps"`, gravando no registro `GLOBAL` de `'Parâmetros FitGap'` e atualizando `fxRefreshUsersAndParams()`, sem tocar em `Projetos`)
       - `s10_btnTestAdoConn` (`"Testar Conexão Azure DevOps"`, salvando os campos primeiro se preenchidos e lançando `fxAdoBridgeUrlExpr() & "?data=" & EncodeUrl("mode=test")`).

### 5.3. Aba `4. Azure DevOps Board` na `Execução Pós-Go` (`ScrDeliveryExec` / `screenDeliveryExec.js`)
1. **Barra `s12_cntSubTabs` (`Width=956, Height=36, Y=90`)**:
   - Distribuir 4 botões sem sobreposição dentro de `956px`:
     - `s12_btnSubRq`: `"1. Andamento por RQ"` (`X=6, Width=216`)
     - `s12_btnSubTeam`: `"2. Time Alocado"` (`X=228, Width=200`)
     - `s12_btnSubGov`: `"3. Riscos & Plano de Ação"` (`X=434, Width=252`)
     - `s12_btnSubAdo`: `"4. Azure DevOps Board"` (`X=692, Width=258`)
2. **Container `s12_cntTabAdo` (`Visible: =varDeliveryActiveTab = "ADO_SYNC"`, `X=0, Y=132, Width=956, Height=528`)**:
   - **Card de Status & Link Direto (`Y=0, Height=86`)**:
     - Exibe se o projeto já possui Board sincronizado (`!IsBlank(Trim(_selGp.AdoBoardUrl))`), data/resumo da última sincronização (`AdoSyncSummary`) e botão **`s12_btnOpenAdoBoard`** (`"Abrir Board no Azure DevOps"`, habilitado sempre que `!IsBlank(Trim(_selGp.AdoBoardUrl))`, abrindo `Launch(_selGp.AdoBoardUrl, {}, LaunchTarget.New)`).
   - **Configuração de Destino p/ este Projeto (`Y=96, Height=124`)**:
     - `s12_ddProjAdoMode`: `"Usar Projeto Existente (Criar Área / Board)"` vs `"Criar Novo Projeto (Team Project)"` (default herdado de `varParamAdoDefaultMode` ou do último `mode` salvo em `AdoSyncMeta`).
     - `s12_txtProjAdoTarget`: Nome do projeto no Azure DevOps (no modo *Projeto Existente*, default = `varParamAdoDefaultProject`; no modo *Criar Novo Projeto*, default = `ProposalCode & " - " & ProjectName` limpo).
     - Aviso de pré-requisito em tempo real (`s12_lblAdoReadiness`):
       - Se `IsBlank(Trim(varParamAdoOrgUrl))` ou `!varParamHasAdoPat`: alerta pedindo ao `Admin` para parametrizar URL e PAT do Azure DevOps em `Admin → Parâmetros & Ambiente`.
       - Se `CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) = 0`: alerta informando `"Aloque primeiro os profissionais na aba '2. Time Alocado' antes de gerar o Board no Azure DevOps."`
       - Caso contrário: `"Pronto para sincronizar: 1 Epic • " & CountRows(colDeliveryReqs) & " Feature(s) (RQs) • " & CountRows(Filter('FitGap Items', Requisito.Projeto.Projeto = varSelectedDeliveryProjId)) ...` (usando contagens já disponíveis em memória sem queries extras pesadas: `1 Epic`, `CountRows(colDeliveryReqs) Feature(s)` e `CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) profissional(is) alocado(s)`).
   - **Prévia de Alocação nos Cards (`Y=228, Height=232`)**:
     - Galeria `s12_galAdoPreview` listando as RQs (`colDeliveryReqs`) com o respectivo código/título, horas vendidas e o profissional que receberá a `Feature` / `User Stories` (dono da RQ ou consultor principal alocado).
   - **Barra de Ação Inferior (`Y=468, Height=52`)**:
     - Botão principal **`s12_btnGenerateAdoBoard`** (`"Gerar / Sincronizar Board no Azure DevOps"`):
       - `DisplayMode`: habilitado apenas quando `${fxCanEditPostGoExpr()} && !IsBlank(varSelectedDeliveryProjId) && CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0 && !IsBlank(Trim(varParamAdoOrgUrl)) && varParamHasAdoPat`.
       - `OnSelect`: lança `fxAdoBridgeUrlExpr() & "?data=" & EncodeUrl("mode=sync&projectId=" & Lower(Text(varSelectedDeliveryProjId)) & "&provMode=" & _modeCode & "&targetProject=" & Trim(s12_txtProjAdoTarget.Text))` em `LaunchTarget.New`.

### 5.4. Motor WebResource `atos_AzureDevOpsBridge.html` + `atos_AzureDevOpsSync.js`
1. **Registro na Solução (`DynamicsFitGapStudio`)**:
   - `atos_AzureDevOpsBridge.html` (`WebResourceType = 1`, GUID determinístico `{a1b2c3d4-7777-4a7b-8c9d-0e1f2a3b4c07}`) + `.data.xml`.
   - `atos_AzureDevOpsSync.js` (`WebResourceType = 3`, GUID determinístico `{a1b2c3d4-8888-4a7b-8c9d-0e1f2a3b4c08}`) + `.data.xml`.
   - Adicionar ambos como `<RootComponent type="61" ... behavior="0" />` em `Solution.xml` e atualizar `<Version>5.2.0.0</Version>`.
   - Exportar helper `fxAdoBridgeUrlExpr()` em `constants.js` apontando para `/WebResources/atos_AzureDevOpsBridge.html` (usando `varParamEnvBaseUrl` com fallback `https://labce.crm2.dynamics.com/WebResources/atos_AzureDevOpsBridge.html`).
2. **Fluxo de Execução em `atos_AzureDevOpsSync.js`**:
   - **Normalização da URL da Organização**: aceita `semantix`, `https://dev.azure.com/semantix` ou `https://semantix.visualstudio.com`, normalizando sem barra final.
   - **Cabeçalhos HTTP**: `Authorization: "Basic " + base64Utf8(":" + pat)`; `Content-Type: "application/json-patch+json"` para Work Items e `"application/json"` para Projects/Teams/ClassificationNodes.
   - **Modo `test` (`mode=test`)**:
     - Consulta `atos_parametrofitgaps` (`GLOBAL`), valida `GET {orgUrl}/_apis/projects?$top=10&api-version=7.1` e `GET {orgUrl}/_apis/process/processes?api-version=7.1`, verifica se `atos_adoprojetopadrao` existe (quando preenchido) e exibe diagnóstico completo na tela Semantix AI (organização conectada, processos disponíveis, status do projeto padrão e escopos validados).
   - **Modo `sync` (`mode=sync&projectId=...&provMode=...&targetProject=...`)**:
     - **Etapa 1 — Leitura OData v9.2**: carrega parâmetros globais, projeto (`atos_codigoproposta`, `atos_codigowbs`, `atos_nomedoprojeto`, `atos_cliente`, `atos_adoboardurl`, `atos_adosyncmeta`), requisitos ordenados (`atos_codigorq`, `atos_titulo`, `atos_ordem`, `atos_responsavelentrega`), itens Fit-Gap ordenados (`RQ-k.m`), estimativas/taxas para cálculo apenas das **horas técnicas** (zero `R$`!) e alocações nominais ativas (`atos_alocacaonominals` + `atos_usuariofitgaps` para resolver nome -> e-mail).
     - **Etapa 2 — Provisionamento do Projeto / Área / Time Board**:
       - Se `provMode === "CRIAR_NOVO_PROJETO"`: verifica se `targetProject` já existe (`GET {orgUrl}/_apis/projects/{encProj}?api-version=7.1`); se `404`, localiza o `templateTypeId` do processo configurado em `_apis/process/processes` (fallback para o processo default da org), dispara `POST {orgUrl}/_apis/projects?api-version=7.1` e faz polling em `_apis/operations/{opId}?api-version=7.1` a cada `2s` (até `90s`) até `status === "succeeded"`.
       - Se `provMode === "PROJETO_EXISTENTE"`: valida existência de `targetProject`; cria/garante sub-área `{areaBase ? areaBase + "/" : ""}{sanitizedProjFolder}` via `POST {orgUrl}/{encProj}/_apis/wit/classificationnodes/areas/...?api-version=7.1` (tratando `409` como já existente) e tenta criar/vincular um `Team` + `teamfieldvalues` dedicado à sub-área para entregar um **Board filtrado exclusivo do projeto** (com fallback transparente para o Board padrão do projeto se o PAT não tiver escopo `Project and Team: Write`).
     - **Etapa 3 — Descoberta dos Work Item Types Reais do Projeto**:
       - Consulta `GET {orgUrl}/{encProj}/_apis/wit/workitemtypes?api-version=7.1` para confirmar se os nomes configurados (`Epic`, `Feature`, `User Story`) existem naquele projeto; caso o projeto existente no Azure DevOps use outro processo (`Scrum` -> `Product Backlog Item`, `CMMI` -> `Requirement`, `Basic` -> `Issue`), faz fallback automático inteligente!
     - **Etapa 4 — Regras de Alocação (`Assigned To`) com Fallback Resiliente**:
       - **Epic**: e-mail do `PM` alocado em `atos_alocacaonominal` (`PM*` ou papel contendo `PM`/`Gerente`), senão `Arquiteto` (`ARC*`), senão primeiro profissional alocado.
       - **Feature (`RQ`)**: se a RQ tiver `atos_responsavelentrega` preenchido e diferente de `"Não atribuído"`, resolve o e-mail corporativo correspondente em `atos_alocacaonominal` / `atos_usuariofitgap`; senão usa o consultor funcional/líder alocado no projeto.
       - **User Story (`Item RQ-x.y`)**: se a categoria do item for `"Desenvolvimento"`, prioriza profissional técnico/dev (`AD*`) alocado (ou o responsável da RQ se ele próprio for técnico); caso contrário, usa o responsável da RQ / consultor funcional alocado.
       - **Fallback Anti-Falha de Licença**: ao enviar `POST`/`PATCH` de cada Work Item com `/fields/System.AssignedTo`, se o Azure DevOps retornar erro `400` relativo a identidade/usuário inexistente na organização Azure DevOps, reexecuta imediatamente o mesmo `POST`/`PATCH` sem `System.AssignedTo` (mantendo o responsável registrado no corpo HTML `System.Description` e contabilizando aviso informativo no painel).
     - **Etapa 5 — Criação / Atualização Idempotente (`Epic` → `Features` → `User Stories`)**:
       - **Cálculo de Horas nos Cards (`Decisão de Arquitetura / Builder Call`)**:
         - Na **`Feature` (`RQ-k`)**: `System.Description` apresenta tanto o **Esforço Direto** quanto as **Horas Vendidas Totais** (`SoldHours`, já contemplando atividades derivadas, eventuais `atos_horasajustadas` e coeficiente de segurança, em 100% de paridade com `colDeliveryReqs.SoldHours`), preenchendo `Microsoft.VSTS.Scheduling.Effort = SoldHours` em modo *best-effort* (se o processo alvo rejeitar o campo numérico, reenvia sem ele).
         - Na **`User Story` (`Item RQ-k.m`)**: `System.Description` apresenta as **Horas Diretas (Otimista / Provável / Pessimista)** e a **Quota Proporcional das Horas Vendidas** da RQ; preenche `Microsoft.VSTS.Scheduling.OriginalEstimate` / `Effort` somente se o Work Item Type suportar horas (sem sobrescrever `StoryPoints` relativos do processo Agile com horas brutas). Se uma `RQ` possuir horas estimadas mas zero itens Fit-Gap cadastrados, gera 1 `User Story` consolidada (`RQ-k.1 — Escopo consolidado do requisito`) vinculada à `Feature`.
       - **Idempotência, Movimentação entre RQs e Escopo Removido (`Decisão de Arquitetura / Builder Call`)**:
         - `atos_adosyncmeta` armazena `rqFeatureMap: { "<reqGuid>": { id, code } }` e `itemStoryMap: { "<itemGuid>": { id, parentFeatureId } }`.
         - Se o ID já existir no mesmo `orgUrl` + `targetProject`, atualiza via `PATCH` título, descrição, área, tags e responsável; se o item tiver mudado de `RQ` (`parentFeatureId !== newFeatureId`), consulta `?expand=relations`, remove o vínculo `Hierarchy-Reverse` antigo e adiciona o novo vínculo pai.
         - Se uma `RQ` ou `Item` sincronizado anteriormente tiver sido removido do escopo pós-Go no Estimatix, o card no Azure DevOps **nunca é excluído nem fechado à força** (preservando histórico de commits/PRs/tasks do time), recebendo apenas a tag `"Escopo Removido Estimatix"` via `PATCH` não-destrutivo.
       - **Zero Confidencialidade**: descrições HTML contêm Código da Proposta, `Código WBS`, Cliente, Tecnologia Dynamics 365 & Power Platform, Categoria, Complexidade, Horas Estimadas e Equipe Alocada — **nunca** `R$`, custos, tarifas ou margens.
     - **Etapa 6 — Gravação do Retorno no Orçamento**:
       - Executa `PATCH /api/data/v9.2/atos_projetos(projectId)` salvando `atos_adoboardurl` e `atos_adosyncmeta` (JSON compacto com `mode`, `orgUrl`, `targetProject`, `areaPath`, `epicId`, `epicUrl`, `boardUrl`, `syncedAt`, `syncedBy`, `rqFeatureMap`, `itemStoryMap`, `counts`), habilitando na hora os botões **`Abrir Board no Azure DevOps`** e **`Abrir Epic #ID`** na tela da ponte e na `Execução Pós-Go`.

---

## 6. O Que Fica a Critério do Implementador (Builder Calls)
- Estilo visual interno da barra de progresso e log de eventos em `atos_AzureDevOpsBridge.html` (seguindo a identidade Semantix AI `#12042A` / `#25084A` / `#7F35FD` / `#7FF0FF`).
- Sanitização de caracteres proibidos pelo Azure DevOps em nomes de `Team Project` / `Area Path` (`/ \ : * ? " < > |` e pontos finais).
- Coordenadas exatas `X`/`Y` internas a `s10_cntAdoParamsPanel` e `s12_cntTabAdo`, respeitando zero sobreposição em `1366 x 768`.
