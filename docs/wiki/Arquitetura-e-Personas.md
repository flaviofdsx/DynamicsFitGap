# Arquitetura Multicanal e Subagentes da Sessão — Semantix | Estimatix (`v5.0`)

## 1. Visão Arquitetural Unificada (`v5.0`)

```mermaid
flowchart TD
    subgraph Subagents["5 Subagentes Oficiais da Sessão (.agents/ — Fora da Interface do App)"]
        UX["Especialista em UI/UX (Audita as 4 Edições)"]
        P1["Especialista em Power Platform"]
        CS["Especialista em C# (.NET 10 & Plug-ins)"]
        P2["Analista de Testes • Fit-Gap"]
        P3["Key User (Planilha .xlsx + Proposta .docx)"]
    end

    subgraph Apps["4 Edições Homologadas Semantix | Estimatix (Versão 5.0)"]
        CN["Canvas App 100% Nativo (Semantix | Estimatix / 13 Telas / atos_fitgapnativo_b8f42)"]
        W["Aplicativo Windows Desktop (.NET 10 / WinForms)"]
        M["Model-Driven App & Studio Web (Semantix | Estimatix / atos_FitGapStudio.html)"]
        C["Canvas App Complementar (Semantix | Estimatix - Studio Web / atos_canvasapp_ed7e5)"]
    end

    subgraph Backend["Ambiente Corporativo Microsoft Power Platform"]
        DV[("14 Tabelas Relacionais atos_*")]
        BR["Ponte Dedicada Word/Excel/ADO (atos_DocxExportBridge.html)"]
        PL["Plug-in Server-Side C# (ScheduleRecalculationPlugin)"]
        ADO["Azure DevOps Boards (Epic → Feature → User Story / Zero R$)"]
    end

    P3 -->|"Extrai .xlsx/.docx e publica"| DV
    P3 -->|"Sincroniza carteira local"| C
    UX -->|"Solicita melhorias UI/UX"| P1
    UX -->|"Solicita melhorias UI/UX"| CS
    P1 -.->|"Solução DynamicsFitGapStudio v5.0.0.0"| CN
    P1 -.->|"Model-Driven & WebResources"| M
    P1 -.->|"Canvas Complementar"| C
    CS -.->|"WinForms .NET 10 & OpenXML"| W
    CS -.->|"Plug-ins C# Server-Side"| PL
    P2 -.->|"Testes Node + SelfTests .NET 10"| Apps
    W <-->|"JSON Schema v5"| DV
    M <-->|"OData v9.2 / Xrm.WebApi"| DV
    CN <-->|"Projeção Escalar Nativa / Power Fx"| DV
    CN -->|"DOCX, XLSX Timesheet 3 abas & ADO"| BR
    BR -->|"REST API Idempotente"| ADO
    CN -->|"Recálculo Automático de Datas"| PL
    DV <--> PL
```

### Padrão de Endereços em Ambientes Corporativos

- **Canvas App 100% Nativo (`Semantix | Estimatix`):** `https://apps.powerapps.com/play/e/<environment-id>/a/<app-id>`
- **Model-Driven App (`Semantix | Estimatix`):** `https://<seu-ambiente>.crm2.dynamics.com/main.aspx?appid=<app-id>`
- **Studio Web (`Semantix | Estimatix`):** `https://<seu-ambiente>.crm2.dynamics.com/WebResources/atos_FitGapStudio.html`

> **Nota Técnica de Upgrade:** O identificador interno `<UniqueName>DynamicsFitGapStudio</UniqueName>` e todos os nomes lógicos `atos_*` são preservados para garantir atualização *in-place* sem perda de dados sobre versões anteriores.

---

## 2. Os 5 Subagentes Oficiais da Sessão (Exclusivos de Engenharia e Operação)

> [!IMPORTANT]
> Os **5 subagentes oficiais** atuam **exclusivamente na sessão de engenharia e operação** (definidos em `.agents/agents/` e `.agents/skills/`) para auditar, desenvolver, testar e carregar orçamentos. Eles **nunca aparecem como botões, abas, seletores ou linhas dentro da interface** de nenhuma das edições do aplicativo.

| Subagente | Identificador / Skill | Responsabilidade na Sessão |
|---|---|---|
| **1. Especialista em UI/UX** | `especialista-ui-ux` | Inspeciona e audita ergonomia, contraste, tipografia e identidade Semantix AI nas 4 edições do software e solicita diretamente as evoluções ao `especialista-power-platform` e ao `especialista-csharp`. |
| **2. Especialista em Power Platform** | `especialista-power-platform` | Projeta e empacota a solução `DynamicsFitGapStudio` (`v5.0.0.0`), gerador determinístico `build-native-canvas-app.js`, ponte `atos_DocxExportBridge.html`, integração Azure DevOps Boards, Model-Driven App e ambos os Canvas Apps. |
| **3. Especialista em C#** | `especialista-csharp` | Mantém e evolui o aplicativo Windows Desktop em `.NET 10` (`MainForm.cs`, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores OpenXML `.docx`, `NaturalSearchEngine.cs`, `SelfTests.cs`) e os Plug-ins C# server-side (`DynamicsFitGap.Plugins`). |
| **4. Analista de Testes • Especialista Fit-Gap** | `analista-testes-fitgap` | Homologa a paridade matemática entre Otimista, Média e Pessimista, cronogramas Gantt, propostas `.docx`, timesheet `.xlsx` e as suítes automatizadas (`dotnet --self-test` + `node --test`). |
| **5. Key User** | `key-user-fitgap` | Toda vez que o usuário envia uma **planilha de estimativa (`.xlsx`)** e/ou **proposta técnica (`.docx`/`.pdf`)**, extrai `100%` dos dados, gera o JSON Schema v5 e publica no ambiente autenticado para validação funcional. |

---

## 3. Modelo Corporativo de Dados (`DynamicsFitGapStudio v5.0.0.0` — 14 Tabelas)

| Entidade (`LogicalName`) | Papel na Arquitetura |
|---|---|
| `atos_projeto` | Cabeçalho do orçamento, **`Código WBS`**, parâmetros financeiros privados, `Lifecycle` comercial, execução pós-Go (`atos_notasexecucao`) e vínculo Azure DevOps. |
| `atos_requisito` | Requisitos funcionais hierárquicos (`RQ-1`, `RQ-2`, ...) com ordem sequencial e acompanhamento pós-Go. |
| `atos_fitgapitem` | Itens da matriz Fit-Gap (`RQ-1.1`, `RQ-1.2`, ...) com plataforma Dynamics 365 / Power Platform, categoria e complexidade. |
| `atos_estimativadeatividade` | Alocação de perfis profissionais e sobrescritas de horas por requisito e atividade. |
| `atos_perfilprofissional` | Catálogo corporativo restrito ao **`Admin`** com faixas e tarifas confidenciais. |
| `atos_taxadecomplexidade` | Matriz global Categoria × Complexidade gerida exclusivamente no **`Admin`**. |
| `atos_feriado` | Calendário corporativo/nacional de feriados descontados no cronograma, SLA (`8h/dia`) e Capacity. |
| `atos_itemdecronograma` | Atividades agendadas e recalculadas server-side pelo Plug-in C# `ScheduleRecalculationPlugin`. |
| `atos_usuariofitgap` | Diretório RBAC multiperfil (`;`) e `CapacidadeBasePct`. |
| `atos_parametrofitgap` | Configuração `GLOBAL` de tenant e integração **Azure DevOps Boards** (`Token PAT` mascarado com `TextMode.Password`). |
| `atos_anexoorcamento` | Repositório binário de anexos (`Apoio PM`, `PO (Go)`, `E-mail (No-Go)`). |
| `atos_notificacaofitgap` | Fila da Central Push Bipartida com recibo individual de leitura. |
| `atos_alocacaonominal` | Alocação nominal de profissionais em projetos `Go` (`10%..100%`). |
| `atos_feriasausencia` | Férias, licenças e ausências descontadas automaticamente no Capacity mensal e no Excel `.xlsx`. |

---

## 4. Comandos de Automação, Build e Empacotamento (`v5.0`)

```powershell
# 1. Atualizar carteira offline a partir de um arquivo JSON Schema v5:
node PowerPlatform/scripts/key-user-publish-project.js Exemplos/<orcamento>.json --offline-only

# 2. Gerar fontes determinísticas Power Fx do Canvas App 100% Nativo (v5.0):
node PowerPlatform/scripts/build-native-canvas-app.js

# 3. Empacotar os dois Canvas Apps (.msapp) e a Solução v5.0.0.0:
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --sources PowerPlatform/CanvasAppSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Both
```
