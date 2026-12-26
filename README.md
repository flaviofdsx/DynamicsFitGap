# Dynamics FitGap Studio | Semantix AI (`v3.0.0`)

O **Dynamics FitGap Studio** é a plataforma corporativa da **Semantix AI** para dimensionar projetos de **Microsoft Dynamics 365 e Power Platform** por requisito, atividade e perfil profissional, governar o ciclo comercial da proposta (**Estimativa → Service Delivery Manager → Cliente → Go / No-Go**) em um **Dashboard Executivo em Funil**, responder perguntas em português sobre toda a carteira via **Assistente de Busca em Linguagem Natural** e exportar propostas técnicas e comerciais no padrão oficial **Semantix AI** (`.docx` e `.pdf`).

📚 **[Acesse a Wiki Oficial Completa (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- [Guia de Uso — Hub Executivo e Jornada Guiada em 4 Etapas (`v3.0.0`) + Edições Clássicas](docs/wiki/Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix (`ARC / AD / PM`)](docs/wiki/Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil Executivo e Busca Natural](docs/wiki/Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal, Catálogo Oficial de Orçamentos e Subagentes da Sessão](docs/wiki/Arquitetura-e-Personas.md)

---

## Destaques da Entrega Oficial `v3.0.0`

1. **Nova Experiência Executiva no Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`)**:
   - **Hub da Carteira sem Barra Lateral**: navegação superior limpa entre **`Meus Orçamentos`**, **`Funil Executivo`** e **`Assistente IA / Busca`**, acompanhada de faixa de KPIs instantâneos em lote e modal dedicado para criação rápida de novos orçamentos.
   - **Jornada Guiada em 4 Etapas por Orçamento**: ao abrir um orçamento, a área útil de `1366 × 768` dedica-se integralmente às 4 etapas do ciclo de estimativa:
     1. **`1. Escopo & Fit-Gap`** — requisitos com filtros rápidos e **gaveta lateral deslizante de `580px`** para criação/edição ampla de itens multilinha com prévia instantânea de horas.
     2. **`2. Equipe & Premissas`** — alocação de perfis oficiais `ARC / AD / PM` por `RQ` e calibragem financeira, coeficientes, tarifas, matriz de complexidade e feriados.
     3. **`3. Cronograma & Proposta`** — Gantt executivo automático respeitando dias úteis/capacidade paralela e redação das 8 seções contratuais com **download direto em Word (`.docx`)** das propostas Técnica e Comercial.
     4. **`4. Aprovação & Resumo Executivo`** — governança comercial (`Em Estimativa → Em Revisão SDM → Enviada ao Cliente → Go / No-Go`) em 1 clique e quadros consolidados Otimista, Média e Pessimista.
2. **Linguagem de Negócio 100% Executiva**: eliminação total de jargões técnicos de banco de dados nos botões, títulos e notificações do aplicativo (`Salvar`, `Atualizar`, `Novo Orçamento`, `Exportar Word`).
3. **Carregamento Resiliente e Instantâneo da Carteira**: projeção escalar blindada e cálculo em lote de **Horas Médias** e **Valor Estimado (`R$`)** para todos os orçamentos assim que a carteira é aberta ou atualizada.
4. **Download Direto de Propostas Word (`.docx`)**: exportação imediata da **Proposta Técnica** e da **Proposta Comercial** no padrão Semantix AI diretamente do aplicativo nativo, sem redirecionar para telas intermediárias.
5. **Catálogo Oficial Homologado (`Exemplos/*.json` e `LabCE DEV`)**: inclui os orçamentos reais auditados **`VW Carros - FASE 1`** (`VW-FASE1`, `3.691,0 h`, `R$ 639.148,59`), **`Processo de Automações – Vendas Exportação (1Phoenix)`** (`AODXXXX.26`), **`ONE Dynamics - Vendas Domésticas - Cancelamento de IC`** (`AOD1922.26`) e **`Marketing — Customer Insights & Dashboards`** (`19998`).

---

## Visão Visual da Plataforma (`v3.0.0`)

### Hub Executivo da Carteira — `Dynamics FitGap Studio — Nativo` (`v3.0.0`)
![Hub Executivo da Carteira v3.0.0](docs/images/canvas-nativo-v300-hub-carteira.png)

### Etapa `1. Escopo & Fit-Gap` com Gaveta Lateral Ergonômica (`580px`) e Prévia Instantânea
![Escopo e Gaveta Fit-Gap v3.0.0](docs/images/canvas-nativo-v300-fitgap-drawer.png)

### Etapa `4. Aprovação & Resumo Executivo` com Governança Comercial em 1 Clique
![Aprovação e Resumo Executivo v3.0.0](docs/images/canvas-nativo-v300-aprovacao-resumo.png)

### Aplicativo Windows Desktop (`.NET 10`) e Studio Web (`FitGap Admin`)
![Visão Geral no Aplicativo Windows](docs/images/desktop-visao-geral.png)

### Cronograma Gantt Executivo e Entregáveis Oficiais (`.docx`)
![Aba Cronograma na Power Platform](docs/images/powerplatform-cronograma.png)

---

## Subagentes de Engenharia e Operação (Exclusivos da Sessão)

- **Tecnologia da Fit-Gap**: sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI` e `Copilot Studio`).
- Os **5 subagentes oficiais** atuam **exclusivamente na sessão de engenharia/operação** (`.agents/agents/` e `.agents/skills/`), nunca dentro da interface do aplicativo:
  - **1. Especialista em UI/UX** (`especialista-ui-ux`): audita ergonomia, contraste e identidade visual Semantix AI nas 4 edições do software e solicita evoluções diretamente ao `especialista-power-platform` e ao `especialista-csharp`.
  - **2. Especialista em Power Platform** (`especialista-power-platform`): arquitetura e empacotamento da solução `DynamicsFitGapStudio` (`v3.0.0`), tabelas nativas, WebResources e ambos os Canvas Apps.
  - **3. Especialista em C#** (`especialista-csharp`): desenvolvimento em C# / `.NET 10` do aplicativo Windows Desktop (`MainForm.cs`, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores OpenXML `.docx`, `NaturalSearchEngine.cs`, `SelfTests.cs`) e do Plug-in server-side `ScheduleRecalculationPlugin`.
  - **4. Analista de Testes • Especialista Fit-Gap** (`analista-testes-fitgap`): homologação matemática dos cenários Otimista/Média/Pessimista, suíte automatizada de testes e conformidade das propostas Semantix.
  - **5. Key User** (`key-user-fitgap` e `PowerPlatform/scripts/key-user-publish-project.js`): extração integral de planilhas (`.xlsx`) e propostas técnicas (`.docx`/`.pdf`), gravação da carteira e sincronização nos aplicativos.

---

## Tabela Oficial de Custos de Profissionais (`ARC / AD / PM`)

| Perfil Profissional | Custo / Hora |
|---|---:|
| `Junior AD02` | `R$ 44,15` |
| `Pleno AD03` | `R$ 65,32` |
| `Senior AD04` | `R$ 115,68` |
| `Especialista AD05` | `R$ 190,11` |
| `Arquiteto ARC05` | `R$ 175,57` |
| `Arquiteto ARC06` | `R$ 320,49` |
| `Gerente de Projetos Senior PM04` | `R$ 127,79` |
| `Gerente de Projetos Especialista PM05` | `R$ 190,11` |
| `Gerente de Projetos Padrao PM06` | `R$ 271,08` |

---

## Edições, URLs Publicadas (`LabCE DEV`) e Execução (`v3.0.0`)

| Recurso | Canvas App 100% Nativo (`v3.0.0`) | Windows Desktop (`v3.0.0`) | Model-Driven & Studio Web (`v3.0.0`) | Canvas App Complementar |
|---|---|---|---|---|
| Identificação | `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`) | `DynamicsFitGapStudio.exe` (`.NET 10`) | `FitGap Admin` + `atos_FitGapStudio.html` | `Dynamics FitGap Studio (Canvas)` (`atos_canvasapp_ed7e5`) |
| Experiência de Navegação | **Hub Executivo** (`Orçamentos`, `Funil`, `Assistente IA`) + **Jornada em 4 Etapas** + Gaveta `580px` | Barra lateral clássica `00 Orçamentos` a `08 Busca Natural` | Barra lateral clássica `00 Orçamentos` a `08 Busca Natural` | Barra lateral `00 Orçamentos` a `08 Busca Natural` |
| Persistência & Cronograma | Conexão nativa direta às 8 tabelas corporativas + recálculo automático server-side | Arquivos `.json` Schema v5 + motor `ScheduleGenerator.cs` | `Xrm.WebApi` / OData v9.2 + `ScheduleRecalculationPlugin` | Coleção `colPortfolio` sincronizada |
| Exportação Oficial Word (`.docx`) | Download direto Técnica e Comercial (`atos_DocxExportBridge.html`) | OpenXML nativo (`.docx`) | Exportador Semantix Web (`.docx` e `.pdf`) | Ponte de exportação Semantix |

### Ambientes Publicados (`LabCE DEV`)

- **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, `atos_fitgapnativo_b8f42`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/1071800b-b4ee-4c21-9c6b-c3ef8b1128eb?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Canvas App Complementar (`Dynamics FitGap Studio - Canvas`, `atos_canvasapp_ed7e5`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/8b3ab047-29f7-4294-8761-39a5ef90b36a?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Model-Driven App (`FitGap Admin`):**
  https://labce.crm2.dynamics.com/main.aspx?appid=f7817065-d8ee-f111-84ea-e4fade0364bc
- **FitGap Studio Web (`atos_FitGapStudio.html`):**
  https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html

### Executar, Testar e Empacotar (`v3.0.0`)

```powershell
# Suíte de autotestes do aplicativo Windows Desktop (.NET 10):
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Suíte completa de testes automatizados Power Platform (54 testes):
Set-Location PowerPlatform
node --test
Set-Location ..

# Gerar fontes Power Fx e empacotar os dois Canvas Apps + Solução v3.0.0 (Unmanaged e Managed):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --sources PowerPlatform/CanvasAppSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged
```
