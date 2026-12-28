# Design Specification — Semantix | Estimatix: Capacity Mensal, KPIs de Equipe, Gestão Executiva Pós-Go e Rebranding Corporativo

- **Data:** 2026-12-28
- **Status:** Aprovado para Execução Guiada por Subagentes (Publicação no `LabCE DEV` Aguardando Autorização Final)
- **Abordagem Escolhida:** **Abordagem A** (Tabelas Relacionais Nativas + 2 Novos Módulos Restritos no Mesmo App + Rebranding Global para **Estimatix**; geração de Atas `.docx` removida do escopo atual por decisão do usuário para não bloquear o desenvolvimento)
- **Domínio Tecnológico Avaliado:** Exclusivamente **Microsoft Dynamics 365 e Power Platform**

---

## 1. Intenção e Motivação Executiva

Evoluir a plataforma para **Semantix | Estimatix**, cobrindo além da Pré-Vendas Fit-Gap as três frentes operacionais pós-aprovação:

1. **Planejamento Mensal de Capacity e Alocação Nominal do Time**: na fase de orçamento estima-se por cargo/senioridade (`AD02..AD05`, `ARC05..06`, `PM04..06`), e no momento do **`Go`** aloca-se nominalmente cada profissional real da equipe (`10%` a `100%` da jornada de `8h/dia útil`), descontando automaticamente **férias/ausências** e feriados num calendário mensal (`Sem 1..Sem 5`).
2. **KPIs de Produtividade dos Analistas em Orçamentos**: acompanhar carga ativa (`Em Estimativa Agora`), volume entregue, tempo líquido útil decorrido (`8h/dia útil`, seg–sex, sem almoço/feriados), índice de aprovação direta sem regressão e conversão `Go / No-Go`.
3. **Governança Executiva Pós-Go (`Execução Pós-Go`)**: visão restrita (`PM`, `Arquiteto`, `Especialista AD05`, `SDM` e `Admin`) para acompanhar projetos em `Go` / Em Desenvolvimento por Requisito (`RQ-1, RQ-2...` com `% concluído`, status de entrega e horas vendidas), farol de prazo, riscos, decisões e plano de ação com responsável/prazo (sem timesheet diário e sem geração de Atas `.docx` nesta fase).
4. **Identidade Oficial de Produto Semantix AI (`Estimatix`)**: no fechamento da versão final, substituir a marca visual e documental para **Semantix | Estimatix** em todas as plataformas.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (Goals)
- Estender a solução Dataverse de **12 para 14 tabelas relacionais**, adicionando **`Alocações Nominais` (`atos_AlocacaoNominal`)** e **`Férias e Ausências` (`atos_FeriasAusencia`)**, além de colunas de capacidade base e acompanhamento pós-*Go* em `Usuários`, `Projetos` e `Requisitos`.
- Permitir alocação nominal de funcionários no ato do **`Go`** e na tela **`Execução Pós-Go`**, suportando alocações parciais (`10%..100%`) e bloqueios de férias.
- Exibir o **Calendário Mensal de Capacity** (por pessoa e por cargo/nível, `Sem 1..Sem 5`) e o painel de **KPIs de Analistas de Estimativa** em `ScrCapacityKpis`.
- Disponibilizar o módulo **`Execução Pós-Go` (`ScrDeliveryExec`)** com avanço `%` por `RQ-1..N`, time nominal alocado (com alerta de conflito/férias), farol de prazo, riscos, decisões e plano de ação (`Item | Responsável | Prazo | Status`).
- Trava pós-`Go` na estimativa: após o `Go`, apenas **`PM`, `ARQUITETO` (`ARC05/ARC06`) e `ADMIN`** podem editar as telas de escopo/parâmetros do orçamento.
- Aplicar no fechamento da versão o rebranding integral para **`Semantix | Estimatix`** (mantendo nomes lógicos internos `atos_*` intactos) e aguardar confirmação do usuário antes de publicar no `LabCE DEV`.

### Não-Objetivos (Non-Goals)
- **Geração de Atas de Kickoff e Andamento (`.docx`)**: removida da pendência/escopo atual por solicitação explícita do usuário; fica para evolução futura sem travar o desenvolvimento.
- **Sem Timesheet / Apontamento Diário de Horas**: acompanhamento pós-*Go* é executivo por `RQ` (`% concluído`, farol e plano de ação).
- **Sem Renomear Nomes Lógicos Internos (`atos_*`)**: garante upgrade sem perda de dados.

### Anti-Objetivos
- Exibir `Capacity & KPIs` ou `Execução Pós-Go` para usuários com perfil exclusivo `ANALISTA` (`AD02..AD04`).
- Permitir que contas executivas sem atuação técnica (`SDM` puro / `Admin` puro) inflem o *Saldo Livre / Bench* mensal com horas fantasma.
- Expor nomes dos 5 subagentes da sessão na UI ou jargões de banco (`Dataverse`, `OData`, `Patch`, `atos_*`).
- Estourar o viewport `1366 × 768` ou sobrepor controles irmãos.

---

## 3. Modelo de Dados Relacional (`14 Tabelas`)

1. **Nova Tabela `atos_AlocacaoNominal` (*Alocações Nominais*, `atos_alocacaonominals`, `objectTypeCode: 12085`)**:
   - `atos_name` (String, Primary Name — ex.: `"Ana Silva • PROP-2026-041 (50%)"`)
   - `atos_projeto` (Lookup → `atos_projeto`)
   - `atos_usuario` (Lookup → `atos_usuariofitgap`)
   - `atos_emailprofissional` (String, 200)
   - `atos_nomeprofissional` (String, 200)
   - `atos_cargosigla` (String, 50 — `AD02..AD05`, `ARC05..06`, `PM04..06`)
   - `atos_papelprojeto` (String, 120)
   - `atos_datainicio` (DateTime — DateOnly)
   - `atos_datatermino` (DateTime — DateOnly)
   - `atos_percentualalocacao` (Decimal `0..100`, padrão `100`)
   - `atos_horasestimadasalocadas` (Decimal)
   - `atos_observacoes` (Memo/ntext)

2. **Nova Tabela `atos_FeriasAusencia` (*Férias e Ausências*, `atos_feriasausencias`, `objectTypeCode: 12086`)**:
   - `atos_name` (String, Primary Name — ex.: `"Férias • Bruno Costa • Jan/2027"`)
   - `atos_usuario` (Lookup → `atos_usuariofitgap`)
   - `atos_emailprofissional` (String, 200)
   - `atos_nomeprofissional` (String, 200)
   - `atos_tipoausencia` (String, 60 — `"Férias"`, `"Ausência Programada"`, `"Licença"`, `"Treinamento"`)
   - `atos_datainicio` (DateTime — DateOnly)
   - `atos_datatermino` (DateTime — DateOnly)
   - `atos_observacao` (String, 500)

3. **Novas Colunas em Tabelas Existentes**:
   - Em **`atos_UsuarioFitGap`**:
     - `atos_capacidadebasepct` (Decimal `0..100` — padrão `100` para perfis técnicos/PM e `0` para `SDM` puro / `ADMIN` puro, editável na tela de Administração).
   - Em **`atos_Projeto`**:
     - `atos_statusexecucao` (String, 60 — `"Não Iniciado"`, `"Aguardando Kickoff"`, `"Em Desenvolvimento"`, `"Em Homologação"`, `"Concluído"`, `"Suspenso"`)
     - `atos_farolexecucao` (String, 30 — `"Verde"`, `"Amarelo"`, `"Vermelho"`)
     - `atos_datainicioexecucao` (DateTime — DateOnly)
     - `atos_dataterminoexecucao` (DateTime — DateOnly)
     - `atos_percentualexecucao` (Decimal `0..100` — ponderado pelas horas médias vendidas de cada `RQ`, com fallback aritmético quando horas = `0`)
     - `atos_notasexecucao` (Memo/ntext — JSON `{ risks: "", decisions: "", actions: [{ id, item, owner, dueDate, status }] }`)
   - Em **`atos_Requisito`**:
     - `atos_percentualconcluido` (Decimal `0..100`, padrão `0`)
     - `atos_statusentrega` (String, 50 — `"Pendente"`, `"Em Desenvolvimento"`, `"Em Teste / UAT"`, `"Concluído"`, `"Bloqueado"`)
     - `atos_responsavelentrega` (String, 200)

---

## 4. Segregação de Acesso (RBAC) e Layout Hub (`1366 × 768`)

- **`varCanAccessGovernanceAndDelivery`**:
  - Verdadeira para **`PM`**, **`ARQUITETO`** (incluindo **`ARC06`**, **`ARC05`** e **`Especialista AD05`**), **`SDM`** e **`ADMIN`**, com leitura e escrita completas em **`Capacity & KPIs`** e **`Execução Pós-Go`**.
  - Falsa para **`ANALISTA` puro (`AD02..AD04`)**.
- **Trava Pós-`Go` no Escopo Vendido (`fxCanEditActiveProjectExpr`)**:
  - Em `Stage = "Go"`, apenas **`PM`**, **`ARQUITETO` estrito (`ARC05`, `ARC06` ou perfil `ARQUITETO`)** e **`ADMIN`** podem editar as abas do orçamento (`ScrFitGap`, `ScrTeam`, `ScrSettings`, `ScrProposals`). `ANALISTA`, `SDM` puro e `AD05` sem perfil `PM`/`ARQUITETO`/`ADMIN` ficam somente leitura no escopo pré-venda pós-`Go`.
  - Em `Stage = "No-Go"`, apenas **`ADMIN`** pode editar.
- **Faixa 1 do Cabeçalho Hub (`Y = 0..46`, `Width = 1366`)**:
  - `lblBrandTitle` (`"Semantix | Estimatix"` no fechamento): `X = 54, Width = 176` (`54..230`).
  - `cntHubNav`: `X = 238, Y = 6, Width = 674, Height = 34` (`238..912`), com 6 botões sem sobreposição (`>= 4px` de intervalo):
    1. `Orçamentos` (`X = 4, Width = 104`)
    2. `Funil` (`X = 112, Width = 78`)
    3. `Assistente IA` (`X = 194, Width = 106`)
    4. `Capacity & KPIs` (`X = 304, Width = 122`, `Visible: =varCanAccessGovernanceAndDelivery`)
    5. `Execução Pós-Go` (`X = 430, Width = 126`, `Visible: =varCanAccessGovernanceAndDelivery`)
    6. `Admin` (`X = 560, Width = 108`, `Visible: =varAuthIsAdmin`)
  - `lblUserPill`: `X = 920, Y = 10, Width = 358, Height = 26` (`920..1278`).
  - `btnLogout`: `X = 1288, Y = 7, Width = 62, Height = 32` (`1288..1350 <= 1366`).

---

## 5. Módulos Funcionais (`ScrCapacityKpis`, `ScrDeliveryExec`, `ScrNaturalSearch` e Rebranding)

### 5.1 `ScrCapacityKpis` (`s11_*` — 3 Sub-abas)
1. **`CALENDÁRIO DE CAPACITY (TIME)`**:
   - Navegação de mês/ano (`◀ | Mês/Ano | ▶`), filtro por Cargo/Senioridade e filtro rápido (`Todos | Sobrecarga >100% | Com Saldo Livre`).
   - 4 Cards Executivos: `Capacidade Líquida (h)` (`[dias úteis − feriados − férias] × 8h × [CapacidadeBasePct/100]`), `Horas Alocadas em Go (h e %)`, `Saldo Livre / Bench (h)` (apenas profissionais com `CapacidadeBasePct > 0`) e `Alertas de Sobrecarga`.
   - Grade mensal por funcionário com `Disp. Líquida`, `Alocado`, `% Ocupação`, barras semanais `Sem 1..Sem 5`, `Projetos & Liberação` e modal/gaveta de alocação nominal (`10%..100%`).
2. **`KPIS DE ANALISTAS (ORÇAMENTOS)`**:
   - Filtro de período (`Todos`, `Mês Atual`, `Últimos 30 dias`, `Últimos 90 dias`), 4 cards globais e grade analítica por analista (`Em Estimativa Agora`, `Entregues`, `Horas Totais Orçadas`, `Tempo Médio Útil de Estimativa` em `8h/dia útil`, `% Sem Regressão`, `Go / No-Go`).
3. **`FÉRIAS & AUSÊNCIAS`**:
   - Cadastro, listagem e exclusão de períodos de férias/ausências por funcionário com recálculo imediato do Capacity.

### 5.2 `ScrDeliveryExec` (`s12_*` — `Execução Pós-Go`) + Atalho no `Go`
- Em `ScrOverview`, registrar `Go` continua imediato/não-bloqueante (`PO Pendente` preservado), define `atos_statusexecucao = "Aguardando Kickoff"` e exibe o botão **`"Alocar Time Nominal & Abrir Execução"`** (`Navigate(ScrDeliveryExec, ScreenTransition.None)`).
- Em `ScrDeliveryExec`:
  - Coluna esquerda listando todos os projetos em `Go` / execução com código, cliente, status de execução, farol (`Verde | Amarelo | Vermelho`) e `% Geral Ponderado`.
  - Área principal com **3 sub-abas**:
    1. **`Andamento por Requisito (RQ-1..N)`**: cabeçalho executivo do projeto + grade sequencial `RQ-1..N` (`Código RQ`, `Descrição`, `Horas Planejadas` vendidas com Segurança %, `Responsável Nominal`, `Status de Entrega`, `% Concluído` e `Salvar Avanço`).
    2. **`Time Nominal Alocado`**: CRUD de `Alocações Nominais` do projeto com alerta visual imediato caso o profissional tenha férias ou ocupação `> 100%` na janela escolhida.
    3. **`Riscos, Decisões & Plano de Ação`**: editor executivo de `Riscos e Impedimentos`, `Decisões Tomadas` e grade estruturada de `Plano de Ação` (`Item | Responsável | Prazo | Status: Aberto / Em Andamento / Concluído`), persistidos em `atos_notasexecucao`.

### 5.3 Busca em Linguagem Natural (`ScrNaturalSearch`)
- Suporte a perguntas sobre *capacity*, disponibilidade/bench, sobrecarga, férias da equipe, carga/SLA de analistas e andamento dos projetos em desenvolvimento (respeitando `varCanAccessGovernanceAndDelivery`).

### 5.4 Rebranding Final Global para `Semantix | Estimatix`
- No fechamento da versão final (Task 4), atualizar títulos, cabeçalhos, Login, WebResources (`atos_FitGapStudio.html`, `atos_DocxExportBridge.html`, rodapés de `atos_SemantixDocxExporter.js`), `Solution.xml` / `AppModule.xml` `<LocalizedName>`, aplicativo Windows Desktop `.NET 10` (`MainForm.cs`, `ProposalWordExporter.cs`, `SelfTests.cs`), `README.md`, `docs/wiki/*` e capturas ilustrativas para **`Semantix | Estimatix`** / **`Estimatix`**, preservando nomes lógicos internos `atos_*`.
