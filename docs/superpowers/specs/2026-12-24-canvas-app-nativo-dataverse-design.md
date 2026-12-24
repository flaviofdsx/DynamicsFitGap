# Design: Novo Aplicativo Canvas 100% Nativo Conectado ao Dataverse (`Dynamics FitGap Studio — Nativo`)

- **Data:** 2026-12-24
- **Produto:** Dynamics FitGap Studio | Semantix AI
- **Componente:** Novo `CanvasApp` independente (`atos_fitgapnativo_b8f42`, DisplayName: `Dynamics FitGap Studio — Nativo`) adicionado à solução `DynamicsFitGapStudio` sem alterar nem substituir o aplicativo Canvas anterior (`atos_canvasapp_ed7e5`).
- **Arquiteto Técnico:** Projetado com o subagente da sessão `especialista-power-platform` (fora da interface do app, conforme `AGENTS.md`).

---

## 1. Intenção e Motivação (O "Porquê")

O aplicativo Canvas original (`Dynamics FitGap Studio (Canvas)`, `atos_canvasapp_ed7e5`) concentra toda a interface em uma única tela (`Screen1`), renderiza 9 de suas grades/painéis como strings HTML estáticas dentro de controles `htmlViewer` e opera apenas sobre coleções estáticas em memória (`App.OnStart`, `DatabaseReferences: {}`), sem persistir edições de volta no Dataverse.

O objetivo deste projeto é entregar **um segundo aplicativo Canvas 100% nativo** (`Dynamics FitGap Studio — Nativo`), construído exclusivamente com **controles nativos do Power Apps Canvas** (múltiplas telas `Screen` com `Navigate()`, `Gallery` clicáveis e editáveis, `GroupContainer`, `Dropdown`, `Text`, `DatePicker`, `Icon`, `Image` SVG e barras proporcionais nativas — **zero `htmlViewer`**) e **conectado diretamente às 8 tabelas `atos_*` do Microsoft Dataverse** (`labce.crm2.dynamics.com`) via `Filter`, `LookUp`, `Patch`, `Defaults` e `RemoveIf`.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- Criar e publicar um **novo Canvas App independente** (`Dynamics FitGap Studio — Nativo`, schema `atos_fitgapnativo_b8f42`, resolução `1366 × 768` Landscape) coexistindo lado a lado na mesma solução `DynamicsFitGapStudio` com o `atos_canvasapp_ed7e5` e o Model-Driven App `FitGap Admin`.
- Eliminar `100%` dos controles `htmlViewer`: toda tabela, card, cabeçalho de marca, funil comercial e gráfico de Gantt utiliza controles nativos do Power Apps (`screen`, `groupContainer.manualLayoutContainer`, `gallery`, `label`, `button`, `text`, `dropdown`, `datepicker`, `rectangle`, `icon`, `image`).
- Organizar o aplicativo em **9 telas nativas dedicadas (`Screens`)** navegadas com `Navigate(..., ScreenTransition.Fade)`:
  1. `ScrPortfolio` (`00 Orçamentos` — lista nativa da carteira com busca, filtro por etapa e abertura/exclusão)
  2. `ScrOverview` (`01 Visão geral` — cards Otimista/Média/Pessimista, grade nativa de atividades e esforço por RQ)
  3. `ScrFitGap` (`02 Fit-Gap` — cadastro amplo e `Galleries` nativas editáveis/excluíveis de Requisitos e Itens Fit-Gap)
  4. `ScrTeam` (`03 Equipe por RQ` — alocação de Perfil Profissional e ajuste de horas por atividade em `Estimativas de Atividade`)
  5. `ScrSettings` (`04 Parâmetros` — parâmetros financeiros do projeto, os 9 perfis oficiais Semantix `ARC/AD/PM`, matriz Categoria × Complexidade e Feriados)
  6. `ScrProposals` (`05 Propostas` — edição direta de Objetivo, Escopo, Fora do Escopo, Premissas, Responsabilidades, Entregáveis, Riscos e Pagamento gravados em `atos_detalhesproposta`, além de atalho `Launch()` para o exportador oficial `.docx` no WebResource do Dataverse)
  7. `ScrSchedule` (`06 Cronograma` — integração nativa com o plug-in síncrono `ScheduleRecalculationPlugin` do Dataverse ao salvar `Projetos` / `'Estimativas de Atividade'` / `Feriados`, recarregando `'Item de Cronogramas'` e exibindo o **Gantt 100% nativo** com barras horizontais proporcionais em controles `button`/`rectangle` dentro de `Gallery`)
  8. `ScrLifecycle` (`07 Fluxo & Funil` — controle SDM, destinatário no cliente, datas de início/envio/decisão Go-NoGo com `datepicker` nativo + Dashboard de Funil com barras nativas)
  9. `ScrNaturalSearch` (`08 Busca Natural` — consulta em linguagem natural PT-BR sobre os dados vivos do Dataverse com cartões de resposta e `Gallery` nativa de resultados)
- Conectar diretamente às **8 tabelas `atos_*` do Dataverse** para leitura e escrita em tempo real (`Filter`, `LookUp`, `Patch`, `RemoveIf`), garantindo que qualquer orçamento criado/editado no Canvas Nativo apareça imediatamente no Model-Driven / Studio Web (e que qualquer orçamento publicado pelo subagente `key-user-fitgap` no Dataverse já apareça automaticamente no Canvas Nativo sem precisar republicar o `.msapp`!).

### Não-Objetivos
- Alterar ou remover o aplicativo Canvas existente (`atos_canvasapp_ed7e5`) — ambos permanecem publicados no ambiente para comparação e uso.
- Gerar binários ZIP OpenXML (`.docx`) diretamente em fórmulas Power Fx puras (o Power Fx não possui API nativa de compressão ZIP; portanto, os textos da proposta são salvos no registro `atos_projeto` no Dataverse e o botão `Baixar Word (.docx)` abre o WebResource oficial `atos_ProposalExport.html` / `atos_FitGapStudio.html` já apontado para o `projectId` salvo no Dataverse).

### Anti-Objetivos (O que caracterizaria falha)
- Utilizar `htmlViewer` para tabelas, cartões, gráficos de Gantt, funil ou cabeçalho.
- Exibir botões, seletores, abas ou perfis das 3 personas da sessão (`Especialista em Power Platform`, `Analista de Testes`, `Key User`) dentro da interface ou tabelas do aplicativo (violação direta de `AGENTS.md`).
- Permitir plataformas fora do ecossistema **Microsoft Dynamics 365 & Power Platform** nos itens Fit-Gap.
- Perder dados existentes de `atos_detalhesproposta` (como coeficientes customizados ou textos já importados pelo Key User) ao salvar alterações parciais em `Projetos`.

---

## 3. Restrições Técnicas e Regras do Projeto

1. **Regras Permanentes (`AGENTS.md`):**
   - As 3 personas atuam **exclusivamente como subagentes da sessão**; zero menção na UI.
   - Domínio tecnológico de Fit-Gap fixo em **Microsoft Dynamics 365 & Power Platform** (`Dynamics 365 Sales`, `Dynamics 365 Customer Service`, `Dynamics 365 Customer Insights / Marketing`, `Dynamics 365 Field Service`, `Power Apps (Model-Driven)`, `Power Apps (Canvas)`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI`, `Copilot Studio`).
   - Commits em português natural acompanhados de capturas ilustrativas em `docs/images/*.png`.
2. **Identidade Visual Semantix AI:**
   - Sidebar escura `#12042A` (`RGBA(18, 4, 42, 1)`), destaque profundo `#25084A` (`RGBA(37, 8, 74, 1)`), roxo primário `#5A179A` (`RGBA(90, 23, 154, 1)`), roxo vivo `#7F35FD` (`RGBA(127, 53, 253, 1)`), ciano `#7FF0FF` (`RGBA(127, 240, 255, 1)`) e canvas claro `#FBFAFD` (`RGBA(251, 250, 253, 1)`).
   - Emblema de diamante Semantix AI renderizado via controle nativo `image` com `data:image/svg+xml;utf8,` (zero `htmlViewer`).
3. **Regras do Compilador `pac canvas pack` (`FormatVersion: "0.30"`, `DocVersion: "1.349"`):**
   - Sintaxe estrita `.fx.yaml` (`<NomeUnicoGlobal> As <template>[.<variant>]:`), sem chaves `.pa.yaml` (`Control:`/`Properties:`/`Children:`).
   - Todo nome de controle (incluindo cada `galleryTemplate`, cada botão da sidebar em cada uma das 9 telas e cada controle interno) deve ser **globalmente único** no app inteiro (prefixado por tela: ex. `s00_...`, `s01_...`, `s02_...` etc.).
   - Controles nativos homologados: `screen`, `groupContainer.manualLayoutContainer`, `gallery.galleryVertical`, `gallery.galleryHorizontal`, `galleryTemplate`, `label`, `button`, `text`, `dropdown`, `datepicker` (tudo minúsculo), `rectangle` (sem `Radius*`), `icon.<Variant>` e `image`.
   - Qualquer literal string contendo `#` em `.fx.yaml` usa escalar de bloco `|-` para evitar o erro `PA3003`.

---

## 4. Abordagens Avaliadas

1. **Opção A — Controles 100% Nativos + Conexão Nativa Direta às 8 Tabelas `atos_*` do Dataverse (Escolhida pelo usuário):**
   - Código-fonte dedicado em `PowerPlatform/CanvasAppNativeSrc/`, empacotado em `atos_fitgapnativo_b8f42_DocumentUri.msapp` com `DataSources/*.json` (`NativeCDSDataSourceInfo`) reais das 8 entidades `atos_*`, 9 telas `Screen` independentes e CRUD direto via `Patch` / `RemoveIf` / `Filter`.
   - *Vantagens:* experiência genuinamente nativa de Power Apps Canvas (seleção de linha em `Gallery`, edição com `Text`/`Dropdown`/`DatePicker`, persistência imediata no Dataverse compartilhada com o Model-Driven App e leitura automática de qualquer orçamento criado pelo Key User).
   - *Trade-off:* exige gerar os descritores `NativeCDSDataSourceInfo` (`DataSources/*.json` + `LocalDatabaseReferences` + `DatabaseReferences` no `.meta.xml`) 100% compatíveis com o schema de `labce.crm2.dynamics.com`, mitigado com uma etapa inicial **Gatekeeper** (empacotamento e importação de validação de 1 tela conectada antes de expandir as 9 telas).
2. **Opção B — Controles Nativos sobre Coleções Estáticas Locais (Descartada):**
   - *Por que foi descartada:* não grava alterações de volta nas tabelas `atos_*` do Dataverse e exige republicar o app a cada novo orçamento.

---

## 5. Arquitetura de Dados e Mapeamento Dataverse em Power Fx

### 5.1. As 8 Tabelas Conectadas (`default.cds`)

Com `"usedisplaynamemetadata": true`, o Power Fx referencia os nomes de coleção exatos dos `Entity.xml`:

| DataSource Power Fx | `LogicalName` / `EntitySetName` | Chave Primária | Campos Obrigatórios em `Patch(Defaults(...))` e Regras Especiais |
|---|---|---|---|
| `Projetos` | `atos_projeto` / `atos_projetos` | `atos_projetoid` | `atos_nomedoprojeto`, `atos_cliente`, `atos_datadeinicio`, `atos_coeficientedeseguranca`, `atos_margem`, `atos_impostos`, `atos_adicional`, `atos_detalhesproposta` (`ntext(100000)` JSON) |
| `Requisitos` | `atos_requisito` / `atos_requisitos` | `atos_requisitoid` | `atos_codigorq`, `atos_titulo`, `atos_descricao`, `atos_ordem`, Lookup `Projeto` (`atos_projeto`) |
| `'FitGap Items'` | `atos_fitgapitem` / `atos_fitgapitems` | `atos_fitgapitemid` | **`'FitGap Item'` (`atos_fitgapitem`) é obrigatório (`required`)!** + `atos_descricao`, `atos_plataformaourecurso`, `atos_categoria`, `atos_complexidade`, `atos_horasotimistasmedidas`, `atos_horaspessimistasmedidas`, Lookup `Requisito` (`atos_requisito`) |
| `'Estimativas de Atividade'` | `atos_estimativadeatividade` / `atos_estimativadeatividades` | `atos_estimativadeatividadeid` | `atos_nomedaatividade`, `atos_codigorq`, `atos_tipodeatividade` (`nvarchar`), `atos_ordem`, `atos_esforcootimistah`, `atos_esforcoprovavelh`, `atos_esforcopessimistah`, `atos_horasajustadas`, Lookup `Requisito`, Lookup `'Perfil Profissional'` |
| `'Perfis Profissionais'` | `atos_perfilprofissional` / `atos_perfilprofissionals` | `atos_perfilprofissionalid` | **`'Capacidade paralela'` (`atos_capacidadeparalela`) é obrigatório (`>= 1`)!** + `atos_nomedoperfil`, `atos_custoporhora` (`money`), `atos_valordevendaporhora` (`money`), `atos_horasprodutivaspordia` |
| `'Taxas de Complexidade'` | `atos_taxadecomplexidade` / `atos_taxadecomplexidades` | `atos_taxadecomplexidadeid` | `OrgOwned` (sem `ownerid`); **todos os 5 campos obrigatórios** (`Name`, `Categoria`, `Complexidade`, `'Horas Otimistas'`, `'Horas Pessimistas'`) + chave única `(atos_categoria, atos_complexidade)` — usar sempre `Coalesce(LookUp(...), Defaults(...))` |
| `Feriados` | `atos_feriado` / `atos_feriados` | `atos_feriadoid` | **`'Data do feriado'` (`atos_data`) é obrigatório!** + `atos_nome`, Lookup opcional `Projeto (vazio = global)` |
| `'Item de Cronogramas'` | `atos_itemdecronograma` / `atos_itemdecronogramas` | `atos_itemdecronogramaid` | Mantida automaticamente pelo plug-in síncrono `ScheduleRecalculationPlugin` (`Stage 40`) do Dataverse com chave `'Identificador da Linha'` = `"FITGAP|<estimateId>"`, `atos_datadeinicio`, `atos_datadetermino`, `atos_esforcohoras`, `atos_grupodeparalelismo` (`int`), `atos_ordem`, OptionSet `atos_tipodeatividade` e Lookup `'Estimativa de Atividade'` *(decisão técnica do construtor: delegar o cálculo/nivelamento de capacidade ao plug-in C# já ativo no servidor evita linhas duplicadas e garante 100% de paridade com o Model-Driven e propostas `.docx`)* |

### 5.2. Estratégia de Geração Canônica de `DataSources/*.json` (Gatekeeper)

Para evitar qualquer divergência de schema no `PASopa` (`pac canvas pack`) ou `CanvasAppImportException` no `pac solution import`:
1. Na **Fase 1 (Gatekeeper)**, geraremos o pacote semente do novo app (`atos_fitgapnativo_b8f42`) com os descritores `DataSources/*.json` extraídos/validados contra os metadados reais de `labce.crm2.dynamics.com` (ou via ciclo `import -> export -> unpack` do Dataverse caso `NativeCDSDataSourceInfo` exija assinatura de `TableDefinition` do servidor).
2. Confirmaremos que `pac canvas pack` (`0` erros), `pac solution pack` e `pac solution import` publicam o novo `Dynamics FitGap Studio — Nativo` no ambiente e que `Filter(Projetos, ...)` retorna os orçamentos reais (`AODXXXX.26`, `AOD1922.26`, `19998`) antes de expandir todas as 9 telas.

### 5.3. Preservação Integral do JSON `atos_detalhesproposta` e Exclusão em Cascata

- **Leitura e Escrita de `atos_detalhesproposta`:**
  - Como `atos_detalhesproposta` guarda `ProposalCode` / `code`, `validityDays`, `workHoursPerDay`, `Lifecycle` / `lifecycle` (`Stage`, `SdmName`, `ClientRecipientName`, `ClientRecipientRole`, `ClientRecipientEmail`, `EstimationStartedAt`, `SentToSdmAt`, `SentToClientAt`, `DecisionAt`, `DecisionNotes`), `ProposalDetails` / `details` (8 seções textuais da proposta), `CustomActivities` / `activities`, `CustomProfiles` / `profiles`, `Taxes` / `taxes` e `cachedSummary`, ao abrir um registro de `Projetos`, uma fórmula central de carregamento usa `ParseJSON(Coalesce(varCurrentProject.'Configurações da proposta', "{}"))` (tratando tanto chaves `PascalCase` quanto `camelCase` já existentes no banco!) para popular as variáveis/coleções de trabalho do projeto ativo e, ao salvar em qualquer aba (`01`, `04`, `05`, `07`), reconstrói o JSON completo preservando todos os campos existentes + atualizando `cachedSummary`.
- **Exclusão Segura (`RemoveLink`):**
  - Como os 6 relacionamentos 1:N usam `CascadeDelete = RemoveLink`, excluir um Requisito remove antes seus registros filhos em `'Item de Cronogramas'`, `'Estimativas de Atividade'` e `'FitGap Items'`; excluir um Orçamento remove em ordem inversa todos os filhos antes de `Remove(Projetos, ...)`.

### 5.4. Motor de Cálculo e Recálculo Automático em Power Fx Nativo

Toda vez que um orçamento é aberto ou que o usuário adiciona/edita/exclui Requisitos, Itens Fit-Gap, Equipe por RQ ou Parâmetros:
1. O app carrega em coleções locais de sessão (`colProjReqs`, `colProjItems`, `colProjEstimates`, `colGlobalProfiles`, `colGlobalRates`, `colProjHolidays`, `colProjSchedule`) os registros filtrados do Dataverse para o `varCurrentProject` — garantindo **zero avisos de delegação** e resposta instantânea na interface, enquanto toda ação de salvar/adicionar/editar/excluir faz `Patch` / `Remove` diretamente nas tabelas `atos_*` do Dataverse!
2. A rotina de recálculo em Power Fx aplica exatamente a mesma matemática oficial auditada pelo `analista-testes-fitgap`:
   - Esforço direto por item a partir de `'Taxas de Complexidade'` (ou horas medidas quando preenchidas): $M = (O + P)/2$, separando `Funcional` vs `Desenvolvimento` vs `Instalação`.
   - Atividades derivadas (`Análise`, `Testes`, `Homologação`, `Documentação`, `Arquitetura`, `Gerenciamento do projeto`) calculadas pelos coeficientes do orçamento (padrão Semantix ou coeficientes customizados lidos de `atos_detalhesproposta`), respeitando `atos_horasajustadas` quando preenchido em `'Estimativas de Atividade'`.
   - Subtotal, segurança $s$, total arredondado em $0{,}5\text{ h}$ (`Round((Sub + Seg) * 2, 0) / 2`), custo ajustado $(1+s)(1+a)$ e preço com gross-up de impostos $\frac{\text{CustoAjustado}(1+m)}{1-t}$.
   - Sincroniza automaticamente as linhas de `'Estimativas de Atividade'` no Dataverse para cada requisito do projeto.

---

## 6. Design Visual e Nativo das 9 Telas (`1366 × 768`)

Todas as 9 telas compartilham o layout Semantix AI em coordenadas idênticas (transição suave sem salto visual):
- **Sidebar Esquerda (`X = 0, Width = 220, Height = 768`, Fill `#12042A`):**
  - Emblema Diamante Semantix AI (`image` SVG nativo) + título `SEMANTIX` / `FIT-GAP NATIVO`
  - 9 botões nativos (`00 Orçamentos` a `08 Busca Natural`, `Height = 36`, destaque ativo `#5A179A` com borda/indicador ciano `#7FF0FF`)
  - Rodapé fixo: `DYNAMICS 365 & POWER PLATFORM`
- **Barra Superior & Cabeçalho do Orçamento Ativo (`X = 220, Width = 1146`):**
  - Topbar (`Height = 48`): badge da etapa atual do orçamento, botões `+ Novo Orçamento`, `Recalcular & Salvar Dataverse`, `Atualizar do Banco` e `Exportar Word (.docx)`.
  - Card de Cabeçalho (`groupContainer.manualLayoutContainer`, `Height = 58`): badge `Tecnologia Fit-Gap: Dynamics 365 & Power Platform` + inputs nativos editáveis `Projeto`, `Cliente` e `Código da Proposta`.

### Detalhamento por Tela (`Y = 118..756`, Área Útil `1118 × 638`)

1. **`ScrPortfolio` (`00 Orçamentos`):**
   - Barra de filtros nativa: `txtSearchPortfolio` (`text`), `ddFilterStage` (`dropdown` com `Todas as etapas`, `Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go`, `No-Go`), botão `+ Criar Orçamento no Dataverse` e `Atualizar Lista`.
   - Cabeçalho de colunas + `galPortfolio` (`gallery.galleryVertical`) lendo `Projetos` enriquecida com `ParseJSON('Configurações da proposta')`: exibe `Código`, `Nome do Projeto`, `Cliente`, badge nativo colorido de `Etapa`, `SDM`, `Destinatário no Cliente`, `Horas Médias`, `Valor Estimado (R$)` e botões nativos `Abrir` (carrega do Dataverse e navega para `ScrOverview`) e ícone `Trash` (exclusão cascata com confirmação).
2. **`ScrOverview` (`01 Visão geral`):**
   - 3 cartões nativos (`groupContainer.manualLayoutContainer`) lado a lado: **OTIMISTA**, **MÉDIA** (destaque `#25084A` + texto `#7FF0FF`) e **PESSIMISTA**, mostrando horas arredondadas (`0,5 h`), custo ajustado e preço estimado com impostos.
   - Duas `Galleries` nativas lado a lado:
     - Esquerda (`640px`): **Esforço e Custo por Atividade** (`Atividade`, `Otim.`, `Média`, `Pess.`, `Tarifa/h`, `Custo Médio` + linha de Segurança e Total).
     - Direita (`464px`): **Esforço Direto por Requisito** (`Código RQ`, `Título`, `Otim.`, `Média`, `Pess.`, `% Esforço` com barra proporcional nativa).
3. **`ScrFitGap` (`02 Fit-Gap`):**
   - **Card Novo Requisito:** `Código RQ` (`text`), `Título do Requisito` (`text` amplo) e botão `+ Gravar Requisito` (`Patch(Requisitos, Defaults(Requisitos), ...)`).
   - **Card Novo Item Fit-Gap (Amplo em 2 faixas, zero truncamento):**
     - Faixa 1: `ddReq` (`Requisitos` do projeto), `ddPlatform` (11 plataformas oficiais Dynamics 365 / Power Platform), `ddCat` (7 categorias), `ddComp` (complexidades filtradas pela categoria) e botão `+ Gravar Item` (`Patch('FitGap Items', ...)` + recálculo).
     - Faixa 2: `txtItemDesc` (`TextMode.MultiLine`, largura `1090px`, altura `58px`).
   - Duas `Galleries` nativas interativas:
     - Mestre (`360px`): `galReqs` listando os `Requisitos` do projeto com contador de itens, filtro por clique ("Todos" ou RQ selecionado) e exclusão.
     - Detalhe (`744px`): `galItems` listando os `'FitGap Items'` com descrição multiline completa, badges de Plataforma/Categoria/Complexidade, horas `O / M / P`, edição rápida inline/seleção e exclusão no Dataverse.
4. **`ScrTeam` (`03 Equipe por RQ`):**
   - Filtro por `Requisito` (`dropdown`) + botão `Regerar Atividades Padrão no Dataverse`.
   - `galEstimates` (`gallery.galleryVertical`) ligada às `'Estimativas de Atividade'` do projeto: cada linha traz `Código RQ`, `Nome da Atividade`, horas calculadas (`O / M / P`), `dropdown` nativo de `'Perfis Profissionais'` (com os 9 perfis Semantix `ARC/AD/PM` + perfis do orçamento), input `Horas Ajustadas` (`text` numérico) e botão `Salvar Linha` (`Patch('Estimativas de Atividade', ...)`).
5. **`ScrSettings` (`04 Parâmetros`):**
   - Sub-abas nativas por botões (`Financeiro & Atividades` | `Perfis Semantix ARC/AD/PM` | `Complexidade` | `Feriados`):
     - **Financeiro & Atividades:** inputs numéricos de `Margem (%)`, `Adicional (%)`, `Segurança (%)`, `Impostos (%)` + `Gallery` editável dos coeficientes das 9 atividades do projeto + botão `Salvar Parâmetros no Projeto`.
     - **Perfis Profissionais (`'Perfis Profissionais'`):** `Gallery` nativa exibindo e permitindo editar/sincronizar no Dataverse os 9 perfis oficiais Semantix (`Junior AD02` `R$ 44,15` até `Gerente de Projetos Padrao PM06` `R$ 271,08`) e capacidade paralela (`>= 1`).
     - **Complexidade (`'Taxas de Complexidade'`):** `Gallery` nativa com filtro por categoria e edição de horas Otimista/Pessimista (`Patch` seguro pela chave única).
     - **Feriados (`Feriados`):** cadastro com `datepicker` nativo + botão `Gerar Feriados Nacionais` + `Gallery` com exclusão.
6. **`ScrProposals` (`05 Propostas`):**
   - Seletores de seção textual em abas nativas (`Objetivo & Escopo` | `Fora do Escopo & Premissas` | `Responsabilidades, Entregáveis, Riscos & Pagamento`) com caixas `TextMode.MultiLine` amplas e confortáveis, botão `Salvar Textos no Dataverse` (`Patch(Projetos, ...)`) e botões `Abrir Exportador Word Oficial (.docx)` (`Launch` para `https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html`) + visualização consolidada de valores comerciais por atividade.
7. **`ScrSchedule` (`06 Cronograma`):**
   - Barra de controle: `dpScheduleStart` (`datepicker` nativo ligado a `atos_datadeinicio`), filtro por RQ e Perfil, botão **`Atualizar / Recalcular Cronograma no Dataverse`** (`Patch(Projetos, varCurrentProject, { 'Data de início': dpScheduleStart.SelectedDate }); Refresh('Item de Cronogramas')` — disparando sincronamente o `ScheduleRecalculationPlugin` C# no servidor Dataverse e recarregando as linhas `"FITGAP|<estimateId>"` cruzadas com `'Estimativas de Atividade'`) + KPIs de `Início`, `Término` e `Dias Úteis`.
   - **Gráfico de Gantt 100% Nativo (`galGantt`):** cada linha da `Gallery` exibe `RQ`, `Nome da Atividade` (lido da `'Estimativa de Atividade'` vinculada), `Perfil`, `Horas`, `Início -> Fim` e uma **raia temporal nativa** (`groupContainer` de largura fixa `520px`) contendo uma barra horizontal `button` (`DisplayMode.View`, cantos arredondados `4px`, cor por fase Semantix) posicionada dinamicamente em Power Fx:
     - `X = Round(520 * DateDiff(varSchedMinDate, ThisItem.StartDate, TimeUnit.Days) / Max(1, varSchedSpanDays), 0)`
     - `Width = Max(10, Round(520 * (DateDiff(ThisItem.StartDate, ThisItem.EndDate, TimeUnit.Days) + 1) / Max(1, varSchedSpanDays), 0))`
8. **`ScrLifecycle` (`07 Fluxo & Funil`):**
   - **Bloco Superior — Fluxo Comercial do Orçamento Ativo:**
     - Stepper horizontal nativo com 5 botões de etapa (`Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go ✅`, `No-Go ❌`) que preenchem automaticamente a data do marco com `Today()` quando vazia.
     - Inputs nativos: `dpEstStart` (`datepicker`), `txtSdmName`, `dpSentSdm` (`datepicker`), `txtClientRecipient` (*Quem recebe no cliente*), `txtClientRole`, `txtClientEmail`, `dpSentClient` (`datepicker`), `dpDecision` (`datepicker`), `txtDecisionNotes` e botão `Salvar Fluxo no Dataverse` (`Patch(Projetos, ...)`).
   - **Bloco Inferior — Dashboard em Funil da Carteira (100% Nativo):**
     - 4 cartões KPI nativos (`Total na Carteira`, `Aguardando Cliente`, `Aprovados em GO`, `Conversão GO %`).
     - `galFunnel` (`gallery.galleryVertical` com as 5 etapas): cada etapa mostra nome, `Qtd Orçamentos`, `Horas Médias`, `Valor Total (R$)`, `% Pipeline` e uma **barra horizontal proporcional nativa** (`button` em `DisplayMode.View` com `Width` proporcional ao maior estágio da carteira).
9. **`ScrNaturalSearch` (`08 Busca Natural`):**
   - Caixa de pergunta ampla `txtNlqQuery` + botão `Perguntar` + 5 chips nativos (`button`) de perguntas rápidas (`Resumo do funil`, `Enviados ao cliente`, `Quem recebeu cada proposta?`, `Tabela oficial de custos ARC/AD/PM`, `Requisitos do orçamento ativo`).
   - Avaliador semântico determinístico em Power Fx operando sobre os dados vivos carregados do Dataverse (`colPortfolioLive`, `colProjReqs`, `colGlobalProfiles`), exibindo banner nativo de resposta direta + `galNlqResults` (`gallery.galleryVertical`) com colunas adaptativas (`Código / Item`, `Detalhe Principal`, `Responsável / Categoria`, `Métrica / Horas`, `Valor / Status`).

---

## 7. O Que Fica a Cargo do Construtor

- Coordenadas finas `X`, `Y`, `Width` e `Height` de cada controle nas 9 arquivos `Src/Scr*.fx.yaml` garantindo zero sobreposição em `1366 × 768`.
- Geração automatizada via script Node.js reprodutível (`PowerPlatform/scripts/build-native-canvas-app.js`) dos arquivos `.fx.yaml`, `EditorState/*.editorstate.json` e `DataSources/*.json` para manter os ~9 arquivos de tela limpos, consistentes e sem risco de nomes duplicados de controles.
- Adição de testes automatizados em `PowerPlatform/tests/` validando que o código-fonte de `CanvasAppNativeSrc` possui **zero `htmlViewer`**, **zero referências às 3 personas**, **9 telas `Screen`**, conexão declarada às **8 tabelas `atos_*`** e empacotamento limpo via `pac canvas pack`.
- Geração de capturas ilustrativas para o commit e atualização do `README.md` e `docs/wiki/` com o link direto do novo `Dynamics FitGap Studio — Nativo` publicado em `labce.crm2.dynamics.com`.
