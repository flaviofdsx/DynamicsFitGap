# 02 — Power Platform, Canvas Nativo (13 Telas `1366 × 768`), Admin, Capacity e Azure DevOps (`v5.0`)

O aplicativo principal **Semantix | Estimatix (`atos_fitgapnativo_b8f42`, `v5.0.0.0`)** opera `100%` em Power Fx nativo sobre as **14 tabelas relacionais (`atos_*`)** da solução **`DynamicsFitGapStudio` (`v5.0.0.0`)**, entregando **13 telas sem sobreposição em `1366 × 768`**, catálogos sensíveis centralizados no **`Admin`**, Central Push Bipartida, SLA útil de `8h/dia`, planejamento mensal de **Capacity & KPIs** (com exportação `.xlsx`), **Execução Pós-Go** com `Código WBS` e integração nativa com **Azure DevOps Boards**.

> [!IMPORTANT]
> **Confidencialidade Comercial:** Custos horários, tarifas de venda, margens, tributos, tokens PAT, senhas, matrículas e e-mails pessoais jamais são incluídos no código-fonte ou nesta documentação.

---

## 1. Catálogo das 13 Telas Nativas (`1366 × 768`)

| Tela (`ScreenOrder`) | Contexto | Função Executiva |
|---|---|---|
| `ScrLogin` (`s09_*`) | Autenticação | Login individual `@semantix.ai`, seleção rápida de contas ativas e troca de senha em autoatendimento. |
| `ScrPortfolio` (`s00_*`) | Hub (`Orçamentos`) | Carteira multi-orçamento, KPIs em lote, filtro por etapa, clonagem e modal `+ Novo Orçamento` com `Apoio PM`. |
| `ScrOverview` (`s01_*`) | Workspace (Etapa 4) | Aprovação comercial em 6 etapas, campo **`Código WBS`** pós-`Go`, selos `PO (Go)` / `E-mail (No-Go)`, botão **`Alocar Time Nominal & Abrir Execução`** e resumo de cenários. |
| `ScrFitGap` (`s02_*`) | Workspace (Etapa 1) | Hierarquia `RQ-1` / `RQ-1.1` com reordenação em cascata (`▲`/`▼`), gaveta lateral de `580px` e anexos `Apoio PM`. |
| `ScrTeam` (`s03_*`) | Workspace (Etapa 2A) | Alocação de perfis profissionais e horas ajustadas nas 9 atividades de cada requisito. |
| `ScrSettings` (`s04_*`) | Workspace (Etapa 2B) | Parâmetros financeiros privados do projeto, coeficientes derivados e feriados (catálogos globais `Perfis & Tarifas` e `Matriz de Complexidade` centralizados no **`Admin`**). |
| `ScrProposals` (`s05_*`) | Workspace (Etapa 3B) | Edição das seções contratuais e exportação direta `.docx` (garantindo **`Código da Proposta`**) e `.xlsx` via `atos_DocxExportBridge.html`. |
| `ScrSchedule` (`s06_*`) | Workspace (Etapa 3A) | Cronograma Gantt ordenado por `(ReqOrder, ActivityOrder)` exibindo a descrição detalhada do escopo. |
| `ScrLifecycle` (`s07_*`) | Hub (`Funil`) | Painel *master-detail* do funil de 6 etapas com taxa de conversão `Go (%)` e avanço rápido. |
| `ScrNaturalSearch` (`s08_*`) | Hub (`Assistente IA`) | Perguntas em português sobre funil, escopo, SLA, bench, sobrecarga, férias, analistas e execução pós-Go (**consulta de tarifas restrita exclusivamente a `ADMIN`**). |
| `ScrAdminUsers` (`s10_*`) | Hub (`Admin` — 5 Abas) | **1. Usuários & Acessos**, **2. Perfis & Tarifas**, **3. Matriz de Complexidade**, **4. Parâmetros & Ambiente** (incluindo `Azure DevOps Boards`) e **5. Histórico Push & Decisões**. |
| `ScrCapacityKpis` (`s11_*`) | Hub (`Capacity & KPIs`) | Calendário mensal (`Sem 1..Sem 5`), desconto de férias/feriados, botão **`Exportar Capacity (.xlsx)`** (3 abas sem tarifas), alocação nominal e KPIs de analistas (`8h/dia útil`). |
| `ScrDeliveryExec` (`s12_*`) | Hub (`Execução Pós-Go`) | Gestão de projetos em `Go` com **`Código WBS`** em 4 sub-abas: **Andamento por `RQ`**, **Time Nominal**, **Riscos & Ações** e **4. Azure DevOps Board**. |

---

## 2. `Admin` Centralizado em 5 Abas (`ScrAdminUsers`)

Para blindar dados financeiros e parâmetros corporativos sensíveis:
1. **`Usuários & Acessos`**: gestão de perfis cumulativos (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`), senhas e `CapacidadeBasePct`.
2. **`Perfis & Tarifas`**: edição exclusiva pelo **`Admin`** das faixas profissionais e valores horários confidenciais (`atos_perfilprofissional`).
3. **`Matriz de Complexidade`**: edição exclusiva pelo **`Admin`** da matriz Categoria × Complexidade (`atos_taxadecomplexidade`).
4. **`Parâmetros & Ambiente`**:
   - **Seção 1 — Geral & Tenant**: `URL Base do Ambiente`, conta institucional de revisão SDM, modo Push e rotina **`fxEnsureMasterDataInTenant`**.
   - **Seção 2 — Azure DevOps Boards**: `URL da Organização`, **`Token PAT` mascarado (`TextMode.Password`, restrito ao `Admin`)**, `Modo Padrão`, `Projeto Padrão`, `Processo` (`Agile`, `Scrum`, `CMMI`, `Basic`), `Mapeamento de Tipos`, `Sub-área Base` e botão **`Testar Conexão Azure DevOps`**.
5. **`Histórico Push & Decisões`**: trilha completa auditável de submissões, aprovações, devoluções e recibos de leitura.

---

## 3. Central Push Bipartida, RBAC e Fluxo Comercial de 6 Etapas

![Central Push e Aprovação Rápida v5.0](../images/v50/03-central-push-aprovacao-rapida.png)

```mermaid
flowchart LR
    E1["1. Em Estimativa"] -->|"Submeter (acumula SLA 8h/dia)"| E2["2. Em Validação Técnica"]
    E2 -->|"Rejeitar / Devolver"| E1
    E2 -->|"Aprovar (ARC06/ARC05/AD05)"| E3["3. Em Revisão SDM"]
    E3 -->|"Enviar ao Cliente (SDM)"| E4["4. Enviada ao Cliente"]
    E4 -->|"Go + Código WBS + PO (Go)"| E5["5. Go"]
    E4 -->|"No-Go + E-mail (No-Go)"| E6["6. No-Go"]
```

- **Central Push Bipartida (`Push (N)`)**: separa **Pendências de Decisão (Acionáveis)** (`✓ Aprovar` / `✕ Rejeitar` em 1 clique com trava otimista) de **Avisos Informativos** com recibo individual em `atos_respondidopor`.
- **Trava Pós-`Go` no Escopo Comercial**: após **`Go`**, apenas **`PM`**, **`ARQUITETO`** (`ARC05`/`ARC06`) e **`ADMIN`** podem editar o escopo vendido (`ScrFitGap`, `ScrTeam`, `ScrSettings`, `ScrProposals`).

---

## 4. `Capacity & KPIs` (`ScrCapacityKpis`) e Exportação Mensal `.xlsx`

![Capacity Mensal e Timesheet WBS v5.0](../images/v50/09-capacity-mensal-timesheet-wbs.png)

- **Calendário Mensal (`Sem 1..Sem 5`)**: calcula disponibilidade líquida descontando **Feriados** e **Férias & Ausências**, ponderada por `CapacidadeBasePct`, com destaque visual para sobrecarga (`> 100%`).
- **Botão `Exportar Capacity (.xlsx)`**: gera planilha mensal pronta para envio aos colaboradores com **3 abas** e **zero tarifas/valores**:
  1. **`1. Timesheet & WBS`** — projetos, **`Código WBS`**, período e horas previstas para apontamento.
  2. **`2. Resumo Mensal Capacity`** — visão consolidada de capacidade líquida, alocação e saldo (`%`).
  3. **`3. Férias & Ausências`** — registro mensal de férias, licenças e ausências programadas.
- **KPIs de Analistas (Orçamentos)**: propostas `Em Estimativa Agora`, entregues, horas orçadas, tempo útil médio (`8h/dia útil`), `% Sem Regressão` e conversão `Go / No-Go`.

![KPIs de Analistas e Produtividade v5.0](../images/v50/10-kpis-analistas-produtividade.png)

---

## 5. `Execução Pós-Go` (`ScrDeliveryExec`) e `4. Azure DevOps Board`

![Execução Pós-Go Andamento por RQ v5.0](../images/v50/11-execucao-pos-go-andamento-rq.png)

1. **`1. Andamento por Requisito (RQ)`**: exibe e permite editar o **`Código WBS`**, `% concluído`, status e responsável por requisito, recalculando automaticamente o `% Geral Ponderado` do projeto.
2. **`2. Time Nominal Alocado`**: aloca colaboradores (`10%..100%`) em `'Alocações Nominais'` com alertas de conflito de férias ou sobrecarga `> 100%`.
3. **`3. Riscos, Decisões & Plano de Ação`**: registra riscos, decisões executivas e plano de ação (`Item | Responsável | Prazo | Status`) em `atos_notasexecucao`.
4. **`4. Azure DevOps Board`**:
   - Suporta os **2 modelos de provisionamento**: **`Projeto Existente`** (criando sub-área/Board) ou **`Criar Novo Projeto`**.
   - Exibe **prévia de `RQs`**, botão **`Abrir Board no Azure DevOps`** e executa **sincronização idempotente**:
     - **`Epic`**: `[Código • WBS] Nome`
     - **`Feature`**: `RQ-1..N`
     - **`User Story`**: `Item RQ-k.m` (com horas técnicas proporcionais e alocação automática por e-mail)
   - **Criação garantida sem alocação** caso o e-mail do responsável não seja encontrado na organização Azure DevOps.
   - **Tag não-destrutiva `"Escopo Removido Estimatix"`** aplicada a itens excluídos posteriormente no Estimatix (preservando histórico de execução).
   - **Zero dados financeiros (`R$`)** trafegados ou gravados no Azure DevOps.

![Integração Azure DevOps Boards v5.0](../images/v50/12-integracao-azure-devops-boards.png)

---

## 6. Instalação Multi-Tenant (`DynamicsFitGapStudio_managed.zip` / `DynamicsFitGapStudio_unmanaged.zip`)

1. Importe **`PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`** (Homologação/Produção) ou **`PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`** (Desenvolvimento).
2. Na primeira abertura do **Semantix | Estimatix**, **`fxEnsureMasterDataInTenant`** semeia automaticamente `Taxas de Complexidade`, `Perfis Profissionais`, `Feriados`, `Parâmetros FitGap` (`GLOBAL`) e usuários iniciais caso o tenant esteja vazio.
3. Em **`Admin` (`ScrAdminUsers`)**, configure `Perfis & Tarifas`, `Matriz de Complexidade`, `URL Base do Ambiente` e, quando aplicável, `Parâmetros & Ambiente → 2. Azure DevOps Boards`.
