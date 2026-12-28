# 02 — Power Platform, Canvas Nativo (13 Telas `1366 × 768`), Push Bipartido, Capacity e Execução Pós-Go (`v5.0`)

O aplicativo principal **Semantix | Estimatix (`atos_fitgapnativo_b8f42`, `v5.0.0.0`)** opera `100%` em Power Fx nativo sobre as **14 tabelas relacionais (`atos_*`)** da solução **`DynamicsFitGapStudio` (`v5.0.0.0`)**, entregando **13 telas sem sobreposição em `1366 × 768`**, Central Push Bipartida, SLA útil de `8h/dia`, planejamento mensal de **Capacity & KPIs** e módulo dedicado de **Execução Pós-Go**.

> [!IMPORTANT]
> **Confidencialidade Comercial:** Custos horários, tarifas de venda, margens, tributos, matrículas e e-mails pessoais jamais são incluídos no código-fonte ou nesta documentação.

---

## 1. Catálogo das 13 Telas Nativas (`1366 × 768`)

| Tela (`ScreenOrder`) | Contexto | Função Executiva |
|---|---|---|
| `ScrLogin` (`s09_*`) | Autenticação | Login individual `@semantix.ai`, seleção rápida de contas ativas e troca de senha em autoatendimento. |
| `ScrPortfolio` (`s00_*`) | Hub (`Orçamentos`) | Carteira multi-orçamento, KPIs em lote, filtro por etapa, clonagem e modal `+ Novo Orçamento` com `Apoio PM`. |
| `ScrOverview` (`s01_*`) | Workspace (Etapa 4) | Aprovação comercial em 6 etapas, selos `PO (Go)` / `E-mail (No-Go)`, botão **`Alocar Time Nominal & Abrir Execução`** e resumo de cenários. |
| `ScrFitGap` (`s02_*`) | Workspace (Etapa 1) | Hierarquia `RQ-1` / `RQ-1.1` com reordenação em cascata (`▲`/`▼`), gaveta lateral de `580px` e anexos `Apoio PM`. |
| `ScrTeam` (`s03_*`) | Workspace (Etapa 2A) | Alocação de perfis profissionais e horas ajustadas nas 9 atividades de cada requisito. |
| `ScrSettings` (`s04_*`) | Workspace (Etapa 2B) | Parâmetros financeiros privados, coeficientes derivados, catálogo de perfis, matriz de complexidade e feriados. |
| `ScrProposals` (`s05_*`) | Workspace (Etapa 3B) | Edição das seções contratuais e exportação direta `.docx` / `.xlsx` via `atos_DocxExportBridge.html` (`< 15 KB`). |
| `ScrSchedule` (`s06_*`) | Workspace (Etapa 3A) | Cronograma Gantt ordenado por `(ReqOrder, ActivityOrder)` exibindo a descrição detalhada do escopo. |
| `ScrLifecycle` (`s07_*`) | Hub (`Funil`) | Painel *master-detail* do funil de 6 etapas com taxa de conversão `Go (%)` e avanço rápido. |
| `ScrNaturalSearch` (`s08_*`) | Hub (`Assistente IA`) | Perguntas em português sobre funil, escopo, SLA, bench, sobrecarga, férias, analistas e execução pós-Go. |
| `ScrAdminUsers` (`s10_*`) | Hub (`Admin`) | Gestão de usuários multiperfil (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`), `CapacidadeBasePct`, parâmetros globais e `fxEnsureMasterDataInTenant`. |
| `ScrCapacityKpis` (`s11_*`) | Hub (`Capacity & KPIs`) | Calendário mensal do time (`Sem 1..Sem 5`), desconto de férias/feriados, alocação nominal e KPIs de analistas (`8h/dia útil`). |
| `ScrDeliveryExec` (`s12_*`) | Hub (`Execução Pós-Go`) | Gestão de projetos em `Go` com avanço `%` ponderado por `RQ`, time nominal com alerta de conflito e plano de ação. |

---

## 2. Central Push Bipartida, RBAC e Fluxo Comercial de 6 Etapas

```mermaid
flowchart LR
    E1["1. Em Estimativa"] -->|"Submeter (acumula SLA 8h/dia)"| E2["2. Em Validação Técnica"]
    E2 -->|"Rejeitar / Devolver"| E1
    E2 -->|"Aprovar (ARC06/ARC05/AD05)"| E3["3. Em Revisão SDM"]
    E3 -->|"Enviar ao Cliente (SDM)"| E4["4. Enviada ao Cliente"]
    E4 -->|"Go + PO (Go) + Abrir Execução"| E5["5. Go"]
    E4 -->|"No-Go + E-mail (No-Go)"| E6["6. No-Go"]
```

- **Central Push Bipartida (`Push (N)`)**:
  - **Aba Acionável (Decisões)**: permite **`✓ Aprovar`** ou **`✕ Rejeitar`** em 1 clique nas etapas `Em Validação Técnica`, `Em Revisão SDM` e `Enviada ao Cliente` com trava otimista de concorrência.
  - **Aba Informativa (Avisos com Recibo Individual)**: notifica eventos de criação, atribuição, devolução e decisão (`Go`/`No-Go`) registrando recibo individual por usuário em `atos_respondidopor` (`2.000` caracteres).
- **Trava Pós-`Go` no Escopo Comercial**: quando o orçamento entra em **`Go`**, apenas **`PM`**, **`ARQUITETO`** (`ARC05`/`ARC06`) e **`ADMIN`** podem editar o escopo vendido (`ScrFitGap`, `ScrTeam`, `ScrSettings`, `ScrProposals`), enquanto `ANALISTA` e `SDM` puro mantêm leitura e exportação completas.

---

## 3. Módulo `Capacity & KPIs` (`ScrCapacityKpis`) e `Execução Pós-Go` (`ScrDeliveryExec`)

1. **`ScrCapacityKpis` (Restrito a `varCanAccessGovernanceAndDelivery`: `PM`, `ARQUITETO`, `AD05`, `SDM`, `ADMIN`)**:
   - **Calendário Mensal (`Sem 1..Sem 5`)**: calcula $\text{Disp. Líquida} = (\text{Dias Úteis} - \text{Feriados} - \text{Férias}) \times 8\text{h} \times (\text{CapacidadeBasePct} / 100)$, destacando visualmente semanas com férias e ocupações `> 100%`. Contas executivas com `CapacidadeBasePct = 0` não inflam o saldo livre (*bench*).
   - **KPIs de Analistas (Orçamentos)**: mede propostas `Em Estimativa Agora`, entregues no período, horas orçadas, tempo líquido médio em horas comerciais úteis (`8h/dia`), `% Sem Regressão` e conversão `Go / No-Go`.
   - **Férias & Ausências**: cadastro e exclusão imediata em `'Férias e Ausências'` com recálculo instantâneo da disponibilidade mensal.
2. **`ScrDeliveryExec` (Passagem de Bastão no `Go`)**:
   - Aprovar **`Go`** inicializa automaticamente `Status da execução = "Aguardando Kickoff"` e `Farol = "Verde"` sem bloquear caso a **`PO (Go)`** esteja pendente.
   - **Sub-aba 1 — Andamento por Requisito (`RQ`)**: atualiza `% concluído`, status e responsável por requisito e recalcula automaticamente o `% Geral Ponderado` do projeto pelas horas médias vendidas de cada `RQ`.
   - **Sub-aba 2 — Time Nominal Alocado**: aloca colaboradores (`10%..100%`) em `'Alocações Nominais'` exibindo banner de alerta se houver férias sobrepostas ou ocupação `> 100%`.
   - **Sub-aba 3 — Riscos, Decisões & Plano de Ação**: persiste riscos, decisões executivas e itens de ação (`Item | Responsável | Prazo | Status`) serializados nativamente em `atos_notasexecucao`.

---

## 4. Instalação Multi-Tenant (`DynamicsFitGapStudio_managed.zip` / `DynamicsFitGapStudio_unmanaged.zip`)

1. Importe **`PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`** (Homologação/Produção) ou **`PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`** (Desenvolvimento).
2. Na primeira abertura do **Semantix | Estimatix**, **`fxEnsureMasterDataInTenant`** semeia automaticamente `Taxas de Complexidade`, `Perfis Profissionais`, `Feriados`, `Parâmetros FitGap` (`GLOBAL`) e usuários iniciais caso o tenant esteja vazio.
3. Em **`Admin` (`ScrAdminUsers`)**, defina a `URL Base do Ambiente` para habilitar o download imediato de propostas `.docx`, planilhas `.xlsx` e anexos (`Apoio PM`, `PO (Go)`, `E-mail (No-Go)`).
