# 01 — Arquitetura Multicanal, 14 Tabelas Relacionais e Solução (`Semantix | Estimatix v5.0`)

O **Semantix | Estimatix (`v5.0`)** unifica pré-vendas, governança executiva, planejamento de capacidade/timesheet, entrega pós-venda e integração com **Azure DevOps Boards** sobre uma arquitetura multicanal com paridade matemática integral entre **Power Platform** e **Windows Desktop (`.NET 10`)**.

---

## 1. As 4 Edições Homologadas do Produto

```mermaid
flowchart TD
    subgraph Sessao["5 Subagentes Exclusivos da Sessão (.agents/)"]
        UX["especialista-ui-ux"]
        PP["especialista-power-platform"]
        CS["especialista-csharp"]
        QA["analista-testes-fitgap"]
        KU["key-user-fitgap"]
    end

    subgraph Produto["Semantix | Estimatix (v5.0)"]
        CN["Canvas App 100% Nativo: Semantix | Estimatix (13 Telas / atos_fitgapnativo_b8f42)"]
        MD["Model-Driven App & Studio Web: Semantix | Estimatix (atos_FitGapStudio.html)"]
        CW["Canvas Complementar: Semantix | Estimatix - Studio Web (atos_canvasapp_ed7e5)"]
        DT["Aplicativo Windows Desktop (.NET 10 / WinForms)"]
    end

    subgraph Core["Núcleo Corporativo DynamicsFitGapStudio (v5.0.0.0)"]
        DB[("14 Tabelas Relacionais atos_*")]
        BR["Ponte Oficial Word/Excel/Anexos/ADO (atos_DocxExportBridge.html)"]
        PL["Plug-in Server-Side C# (ScheduleRecalculationPlugin)"]
    end

    subgraph External["Ecossistema de Entrega Pós-Go"]
        ADO["Azure DevOps Boards (Epic → Feature → User Story / Zero R$)"]
    end

    UX --> PP
    UX --> CS
    PP -.-> CN
    PP -.-> MD
    PP -.-> CW
    CS -.-> DT
    CS -.-> PL
    QA -.-> Produto
    KU --> DB
    CN <--> DB
    MD <--> DB
    CW <--> DB
    DT <-->|"JSON Schema v5"| DB
    CN --> BR
    BR -->|"REST API Idempotente"| ADO
    DB <--> PL
```

### Preservação Estrita de Identificadores Técnicos (Upgrade Sem Perda de Dados)

Para garantir atualização *in-place* transparente sobre ambientes `v3.x` / `v4.x`, o rebranding para **Semantix | Estimatix (`v5.0.0.0`)** atualiza todos os títulos visuais, cabeçalhos, rodapés e metadados de exibição (`<LocalizedName>`, `<DisplayName>`, `CanvasManifest.json`), **preservando intactos**:
- `<UniqueName>DynamicsFitGapStudio</UniqueName>` na solução Power Platform;
- Todos os nomes lógicos de tabelas e colunas `atos_*` e WebResources `atos_*.html` / `atos_*.js`;
- Os nomes de DataSources Power Fx (`'Projetos'`, `'Requisitos'`, `'FitGap Items'`, `'Usuários FitGap'`, `'Parâmetros FitGap'`, `'Notificações FitGap'`, `'Alocações Nominais'`, `'Férias e Ausências'`, etc.);
- O namespace JavaScript `DynamicsFitGap` e o namespace C# `DynamicsFitGap`.

---

## 2. Mapa Completo das 14 Tabelas Relacionais (`v5.0.0.0`)

| # | Nome no App (`DataSource`) | Nome Lógico (`LogicalName`) | Papel Funcional no `Semantix \| Estimatix` |
|---|---|---|---|
| 1 | `Projetos` | `atos_projeto` | Cabeçalho do orçamento, etapa comercial, **`Código WBS`**, SLA líquido, status/farol/datas/`%` de execução pós-Go, notas executivas (`atos_notasexecucao`) e metadados de sincronização Azure DevOps. |
| 2 | `Requisitos` | `atos_requisito` | Requisitos hierárquicos (`RQ-1`, `RQ-2`, ...), ordem sequencial e acompanhamento pós-Go (`% concluído`, status e responsável pela entrega). |
| 3 | `FitGap Items` | `atos_fitgapitem` | Itens numerados (`RQ-1.1`, `RQ-1.2`, ...) com ordem, tecnologia Dynamics 365 / Power Platform, categoria e complexidade. |
| 4 | `Estimativas de Atividade` | `atos_estimativadeatividade` | Alocação por perfil profissional e horas ajustadas nas 9 atividades padrão de cada `RQ`. |
| 5 | `Perfis Profissionais` | `atos_perfilprofissional` | Catálogo corporativo restrito ao **`Admin`** (`IN01`, `AD01..AD05`, `ARC05..ARC06`, `PM04..PM06`). |
| 6 | `Taxas de Complexidade` | `atos_taxadecomplexidade` | Matriz Categoria × Complexidade gerida exclusivamente no **`Admin`** com horas Otimista e Pessimista. |
| 7 | `Feriados` | `atos_feriado` | Calendário de feriados descontados no Gantt, no SLA de estimativa (`8h/dia`) e no Capacity mensal. |
| 8 | `Item de Cronogramas` | `atos_itemdecronograma` | Atividades agendadas com descrição detalhada do escopo e recálculo server-side via Plug-in C#. |
| 9 | `Usuários FitGap` | `atos_usuariofitgap` | Diretório RBAC com perfis cumulativos (`;`), cargo/faixa e percentual base de capacidade (`atos_capacidadebasepct`). |
| 10 | `Parâmetros FitGap` | `atos_parametrofitgap` | Configuração `GLOBAL` portável por tenant (URL base, domínio corporativo, conta institucional SDM, modo Push e parâmetros de integração **Azure DevOps Boards** com `Token PAT` mascarado). |
| 11 | `Anexos do Orçamento` | `atos_anexoorcamento` | Repositório binário nativo (`atos_arquivo`, até `32 MB`) para `Apoio PM`, `PO (Go)` e `E-mail (No-Go)`. |
| 12 | `Notificações FitGap` | `atos_notificacaofitgap` | Fila auditável da Central Push Bipartida (decisões acionáveis + avisos informativos com recibo individual `atos_respondidopor`). |
| 13 | `Alocações Nominais` | `atos_alocacaonominal` | Alocação nominal de profissionais reais em projetos `Go` (`10%..100%`, período de início/término, papel e horas alocadas). |
| 14 | `Férias e Ausências` | `atos_feriasausencia` | Períodos de férias, licenças, treinamentos e ausências programadas descontados automaticamente no Capacity mensal e refletidos na aba `3. Férias & Ausências` do Excel. |

---

## 3. Pontes e Serviços Auxiliares (`v5.0`)

- **Ponte Oficial de Documentos & Azure DevOps (`atos_DocxExportBridge.html`)**:
  - Exporta **Proposta Técnica (`.docx`)**, **Proposta Comercial (`.docx`)** (garantindo sempre o **`Código da Proposta`**), **Memória de Cálculo Fit-Gap (`.xlsx`)** e a planilha mensal **`Exportar Capacity (.xlsx)`** (**3 abas**: `1. Timesheet & WBS`, `2. Resumo Mensal Capacity`, `3. Férias & Ausências`, **100% livre de tarifas/valores**).
  - Orquestra o teste de conexão e a sincronização idempotente **`Epic → Feature → User Story`** com o **Azure DevOps Boards** sem trafegar nenhum dado financeiro (`R$`).

![Integração Azure DevOps Boards v5.0](../images/v50/12-integracao-azure-devops-boards.png)
