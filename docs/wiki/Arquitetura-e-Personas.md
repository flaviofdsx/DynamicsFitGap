# Arquitetura Multicanal e Subagentes da Sessão (`v2.3.0`)

## 1. Visão Arquitetural Unificada

```mermaid
flowchart TD
    subgraph Subagents["5 Subagentes da Sessão (.agents/agents — Fora da Interface do App)"]
        UX["Especialista em UI/UX (Audita as 4 Edições)"]
        P1["Especialista em Power Platform"]
        CS["Especialista em C# (.NET 10 & Plug-ins)"]
        P2["Analista de Testes • Fit-Gap"]
        P3["Key User (Planilha .xlsx + Proposta .docx)"]
    end

    subgraph Apps["Edições Limpas com Paridade Visual Semantix AI (v2.3.0)"]
        W["Aplicativo Windows Desktop (.NET 10 / WinForms)"]
        M["Model-Driven App (FitGap Admin + atos_FitGapStudio.html)"]
        CN["Canvas App 100% Nativo (Dynamics FitGap Studio — Nativo / atos_fitgapnativo_b8f42)"]
        C["Canvas App (Dynamics FitGap Studio - Canvas / atos_canvasapp_ed7e5)"]
    end

    subgraph Backend["Microsoft Dataverse (https://labce.crm2.dynamics.com/)"]
        DV[("8 Tabelas Nativas atos_*")]
        PL["Plug-in Server-Side C# (ScheduleRecalculationPlugin)"]
    end

    P3 -->|"key-user-publish-project.js"| DV
    P3 -->|"Sincroniza colPortfolio + Perfis"| C
    UX -->|"Solicita melhorias UI/UX"| P1
    UX -->|"Solicita melhorias UI/UX"| CS
    P1 -.->|"Power Platform & Canvas Apps"| M
    P1 -.->|"Power Platform & Canvas Apps"| CN
    P1 -.->|"Power Platform & Canvas Apps"| C
    CS -.->|"WinForms .NET 10 & OpenXML"| W
    CS -.->|"Plug-ins C# Server-Side"| PL
    P2 -.->|"Auditoria Matemática & Testes"| Apps
    W <-->|"JSON Schema v5"| DV
    M <-->|"OData v9.2 / Xrm.WebApi"| DV
    CN <-->|"NativeCDSDataSourceInfo / Power Fx"| DV
    CN -->|"Patch Projetos (Data de início)"| PL
    DV <--> PL
```

### URLs Oficiais Publicadas no Ambiente `LabCE DEV`

- **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, schema `atos_fitgapnativo_b8f42`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/1071800b-b4ee-4c21-9c6b-c3ef8b1128eb?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Canvas App (`Dynamics FitGap Studio - Canvas`, schema `atos_canvasapp_ed7e5`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/8b3ab047-29f7-4294-8761-39a5ef90b36a?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Model-Driven App (`FitGap Admin`):**
  https://labce.crm2.dynamics.com/main.aspx?appid=f7817065-d8ee-f111-84ea-e4fade0364bc
- **FitGap Studio Web (`atos_FitGapStudio.html`):**
  https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html

---

## 2. Subagentes da Sessão (Exclusivos de Engenharia e Automação)

> **Importante:** Os **5 subagentes** abaixo atuam **exclusivamente na sessão do Antigravity** para apoiar o design, o desenvolvimento, os testes e a carga automatizada de dados — eles **não aparecem na interface do usuário** em nenhuma das edições do aplicativo.

| Subagente | Identificador / Skill | Papel no Ciclo de Vida |
|---|---|---|
| **1. Especialista em UI/UX** | `especialista-ui-ux` | Verifica todas as 4 versões do software (Windows Desktop, Studio Web / Model-Driven, Canvas App e Canvas App 100% Nativo), valida ergonomia, contraste e paleta Semantix AI e **solicita diretamente as modificações** ao `especialista-power-platform` e ao `especialista-csharp`. |
| **2. Especialista em Power Platform** | `especialista-power-platform` | Garante arquitetura limpa em Dynamics 365 & Power Platform, integridade das 8 tabelas Dataverse, WebResources e empacotamento dos dois Canvas Apps (`pac canvas pack` / `pac solution pack`), implementando as evoluções solicitadas pelo `especialista-ui-ux` e pela sessão. |
| **3. Especialista em C#** | `especialista-csharp` | Desenvolve e mantém o aplicativo Windows Desktop (`.NET 10` WinForms, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores `.docx`, `SelfTests.cs`) e os Plug-ins C# server-side do Dataverse (`DynamicsFitGap.Plugins`), implementando as evoluções solicitadas pelo `especialista-ui-ux` e pela sessão. |
| **4. Analista de Testes • Especialista Fit-Gap** | `analista-testes-fitgap` | Audita paridade matemática entre Otimista, Média e Pessimista, coeficientes de atividades, homologação integrada, cronogramas e qualidade documental das propostas `.docx`. |
| **5. Key User** | `key-user-fitgap` | Toda vez que o usuário envia uma **planilha de estimativa (`.xlsx`)** e uma **proposta técnica (`.docx`/`.pdf`)**, extrai `100%` dos dados, normaliza códigos `RQ`, grava no Dataverse e publica na carteira dos **Canvas Apps** para validação funcional do usuário. |

---

## 3. Tabelas Nativas no Microsoft Dataverse (`DynamicsFitGapStudio v2.3.0`)

| Tabela (`LogicalName`) | Finalidade |
|---|---|
| `atos_projeto` | Cabeçalho do orçamento, parâmetros financeiros e payload JSON estruturado em `atos_detalhesproposta` (incluindo textos contratuais, `Lifecycle` SDM/Cliente/Go-NoGo e `cachedSummary` do funil). |
| `atos_requisito` | Requisitos funcionais (`RQ-01`, `RQ-02`, ...) vinculados ao projeto. |
| `atos_fitgapitem` | Itens da matriz Fit-Gap com plataforma D365/PP, categoria, complexidade e horas medidas opcionais. |
| `atos_estimativadeatividade` | Alocação por requisito e atividade, perfil profissional e sobrescritas de horas. |
| `atos_perfilprofissional` | Catálogo global de perfis profissionais e custos/hora (incluindo os 9 perfis oficiais `ARC/AD/PM`). |
| `atos_taxadecomplexidade` | Matriz global Categoria × Complexidade (horas Otimista e Pessimista). |
| `atos_feriado` | Calendário de feriados considerado no cálculo de dias úteis. |
| `atos_itemdecronograma` | Atividades agendadas pelo motor de cronograma e pelo Plug-in C# `ScheduleRecalculationPlugin`. |

---

## 4. Automação Oficial do Key User

Para cadastrar/atualizar um orçamento no Dataverse e sincronizar toda a carteira de orçamentos (`Exemplos/*.json`) no Canvas App:

```powershell
# Apenas atualização local de JSON + App.fx.yaml (offline):
node PowerPlatform/scripts/key-user-publish-project.js Exemplos/AOD1922.26_VWCO_Cancelamento_IC.json --offline-only

# Gravação completa no Dataverse + empacotamento do Canvas App e importação/publicação da solução:
node PowerPlatform/scripts/key-user-publish-project.js Exemplos/AOD1922.26_VWCO_Cancelamento_IC.json --pack-and-publish

# Geração determinística e empacotamento do Canvas App 100% Nativo (atos_fitgapnativo_b8f42):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged
```
