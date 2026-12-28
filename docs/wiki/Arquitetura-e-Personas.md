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
        BR["Ponte Dedicada Word .docx (atos_DocxExportBridge.html)"]
        PL["Plug-in Server-Side C# (ScheduleRecalculationPlugin)"]
    end

    P3 -->|"Extrai .xlsx/.docx e publica"| DV
    P3 -->|"Sincroniza carteira local"| C
    UX -->|"Solicita melhorias UI/UX"| P1
    UX -->|"Solicita melhorias UI/UX"| CS
    P1 -.->|"Solução Power Platform v3.0.0"| CN
    P1 -.->|"Model-Driven & WebResources"| M
    P1 -.->|"Canvas Complementar"| C
    CS -.->|"WinForms .NET 10 & OpenXML"| W
    CS -.->|"Plug-ins C# Server-Side"| PL
    P2 -.->|"54 Testes Node + SelfTests .NET 10"| Apps
    W <-->|"JSON Schema v5"| DV
    M <-->|"OData v9.2 / Xrm.WebApi"| DV
    CN <-->|"Projeção Escalar Nativa / Power Fx"| DV
    CN -->|"Download Direto Técnica & Comercial"| BR
    CN -->|"Recálculo Automático de Datas"| PL
    DV <--> PL
```

### Padrão de Endereços em Ambientes Corporativos

- **Canvas App 100% Nativo (`Semantix | Estimatix`):** `https://apps.powerapps.com/play/e/<environment-id>/a/<app-id>`
- **Model-Driven App (`Semantix | Estimatix`):** `https://<seu-ambiente>.crm2.dynamics.com/main.aspx?appid=<app-id>`
- **Studio Web (`Semantix | Estimatix`):** `https://<seu-ambiente>.crm2.dynamics.com/WebResources/atos_FitGapStudio.html`

---

## 2. Os 5 Subagentes Oficiais da Sessão (Exclusivos de Engenharia e Operação)

> [!IMPORTANT]
> Os **5 subagentes oficiais** atuam **exclusivamente na sessão de engenharia e operação** (definidos em `.agents/agents/` e `.agents/skills/`) para auditar, desenvolver, testar e carregar orçamentos. Eles **nunca aparecem como botões, abas, seletores ou linhas dentro da interface** de nenhuma das edições do aplicativo.

| Subagente | Identificador / Skill | Responsabilidade na Sessão |
|---|---|---|
| **1. Especialista em UI/UX** | `especialista-ui-ux` | Inspeciona e audita ergonomia, contraste, tipografia e identidade Semantix AI nas 4 edições do software e solicita diretamente as evoluções ao `especialista-power-platform` e ao `especialista-csharp`. |
| **2. Especialista em Power Platform** | `especialista-power-platform` | Projeta e empacota a solução `DynamicsFitGapStudio` (`v3.0.0`), gerador determinístico `build-native-canvas-app.js`, ponte `atos_DocxExportBridge.html`, Model-Driven App e ambos os Canvas Apps. |
| **3. Especialista em C#** | `especialista-csharp` | Mantém e evolui o aplicativo Windows Desktop em `.NET 10` (`MainForm.cs`, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores OpenXML `.docx`, `NaturalSearchEngine.cs`, `SelfTests.cs`) e os Plug-ins C# server-side (`DynamicsFitGap.Plugins`). |
| **4. Analista de Testes • Especialista Fit-Gap** | `analista-testes-fitgap` | Homologa a paridade matemática entre Otimista, Média e Pessimista, cronogramas Gantt, propostas `.docx` e as suítes automatizadas (`dotnet --self-test` + `node --test`). |
| **5. Key User** | `key-user-fitgap` | Toda vez que o usuário envia uma **planilha de estimativa (`.xlsx`)** e/ou **proposta técnica (`.docx`/`.pdf`)**, extrai `100%` dos dados, gera o JSON Schema v5 e publica no ambiente autenticado para validação funcional. |

---

## 3. Modelo Corporativo de Dados (`DynamicsFitGapStudio v3.0.0`)

| Entidade (`LogicalName`) | Papel na Arquitetura |
|---|---|
| `atos_projeto` | Cabeçalho do orçamento, parâmetros financeiros privados do projeto e estrutura JSON complementar em `atos_detalhesproposta` (seções de proposta, `Lifecycle` comercial e `cachedSummary`). |
| `atos_requisito` | Requisitos funcionais (`RQ-01`, `RQ-02`, ...) associados ao orçamento. |
| `atos_fitgapitem` | Itens da matriz Fit-Gap com plataforma Dynamics 365 / Power Platform, categoria, complexidade e horas medidas opcionais. |
| `atos_estimativadeatividade` | Alocação de perfis profissionais e sobrescritas de horas por requisito e atividade. |
| `atos_perfilprofissional` | Catálogo corporativo restrito de perfis profissionais e respectivas tarifas configuradas no ambiente. |
| `atos_taxadecomplexidade` | Matriz global Categoria × Complexidade (faixas de horas Otimista e Pessimista). |
| `atos_feriado` | Calendário corporativo/nacional de feriados descontados automaticamente no cronograma. |
| `atos_itemdecronograma` | Atividades agendadas pelo motor de cronograma e recalculadas server-side pelo Plug-in C# `ScheduleRecalculationPlugin`. |

---

## 4. Comandos de Automação, Build e Empacotamento (`v3.0.0`)

```powershell
# 1. Atualizar carteira offline a partir de um arquivo JSON Schema v5:
node PowerPlatform/scripts/key-user-publish-project.js Exemplos/<orcamento>.json --offline-only

# 2. Gerar fontes determinísticas Power Fx do Canvas App 100% Nativo (v3.0.0):
node PowerPlatform/scripts/build-native-canvas-app.js

# 3. Empacotar os dois Canvas Apps (.msapp) e a Solução v3.0.0:
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --sources PowerPlatform/CanvasAppSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged
```
