# Dynamics FitGap Studio | Semantix AI (`v3.0.0`)

O **Dynamics FitGap Studio** é a plataforma corporativa da **Semantix AI** para dimensionar projetos de **Microsoft Dynamics 365 e Power Platform** por requisito, atividade e perfil profissional, governar o ciclo comercial da proposta (**Estimativa → Service Delivery Manager → Cliente → Go / No-Go**) em um **Dashboard Executivo em Funil**, responder perguntas em português sobre toda a carteira via **Assistente de Busca em Linguagem Natural** e exportar propostas técnicas e comerciais no padrão oficial **Semantix AI** (`.docx` e `.pdf`).

📚 **[Acesse a Wiki Oficial Completa (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- [Guia de Uso — Hub Executivo e Jornada Guiada em 4 Etapas (`v3.0.0`) + Edições Clássicas](docs/wiki/Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap, Fórmulas e Estrutura de Perfis](docs/wiki/Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil Executivo e Busca Natural](docs/wiki/Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e Subagentes da Sessão](docs/wiki/Arquitetura-e-Personas.md)

---

## Destaques da Entrega Oficial `v3.0.0`

1. **Nova Experiência Executiva no Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`)**:
   - **Hub da Carteira sem Barra Lateral**: navegação superior limpa entre **`Meus Orçamentos`**, **`Funil Executivo`** e **`Assistente IA / Busca`**, acompanhada de faixa de KPIs instantâneos em lote e modal dedicado para criação rápida de novos orçamentos.
   - **Jornada Guiada em 4 Etapas por Orçamento**: ao abrir um orçamento, a área útil de `1366 × 768` dedica-se integralmente às 4 etapas do ciclo de estimativa:
     1. **`1. Escopo & Fit-Gap`** — requisitos com filtros rápidos e **gaveta lateral deslizante de `580px`** para criação/edição ampla de itens multilinha com prévia instantânea de horas.
     2. **`2. Equipe & Premissas`** — alocação de perfis profissionais por `RQ` e calibragem parametrizável de premissas financeiras, coeficientes, tarifas, matriz de complexidade e feriados.
     3. **`3. Cronograma & Proposta`** — Gantt executivo automático respeitando dias úteis/capacidade paralela e redação das 8 seções contratuais com **download direto em Word (`.docx`)** das propostas Técnica e Comercial.
     4. **`4. Aprovação & Resumo Executivo`** — governança comercial (`Em Estimativa → Em Revisão SDM → Enviada ao Cliente → Go / No-Go`) em 1 clique e quadros consolidados Otimista, Média e Pessimista.
2. **Linguagem de Negócio 100% Executiva**: eliminação total de jargões técnicos de banco de dados nos botões, títulos e notificações do aplicativo (`Salvar`, `Atualizar`, `Novo Orçamento`, `Exportar Word`).
3. **Carregamento Resiliente e Instantâneo da Carteira**: projeção escalar blindada e cálculo em lote de **Horas Médias** e **Investimento Estimado** para todos os orçamentos assim que a carteira é aberta ou atualizada.
4. **Download Direto de Propostas Word (`.docx`)**: exportação imediata da **Proposta Técnica** e da **Proposta Comercial** no padrão Semantix AI diretamente do aplicativo nativo, sem redirecionar para telas intermediárias.
5. **Governança e Confidencialidade Financeira**: tarifas horárias, custos internos, margens e alíquotas são parametrizados de forma restrita no ambiente corporativo, sem exposição pública na documentação.

---

## Visão Visual da Plataforma (`v3.0.0` — Dados Ilustrativos Mascarados)

### Hub Executivo da Carteira — `Dynamics FitGap Studio — Nativo` (`v3.0.0`)
![Hub Executivo da Carteira v3.0.0](docs/images/canvas-nativo-v300-hub-carteira.png)

### Etapa `1. Escopo & Fit-Gap` com Gaveta Lateral Ergonômica (`580px`) e Prévia Instantânea
![Escopo e Gaveta Fit-Gap v3.0.0](docs/images/canvas-nativo-v300-fitgap-drawer.png)

### Etapa `4. Aprovação & Resumo Executivo` com Governança Comercial em 1 Clique
![Aprovação e Resumo Executivo v3.0.0](docs/images/canvas-nativo-v300-aprovacao-resumo.png)

### Aplicativo Windows Desktop (`.NET 10`) e Studio Web (`FitGap Admin`)
![Visão Geral Ilustrativa no Aplicativo Windows](docs/images/desktop-v300-visao-geral.png)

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
  - **5. Key User** (`key-user-fitgap` e `PowerPlatform/scripts/key-user-publish-project.js`): extração estruturada de planilhas (`.xlsx`) e propostas técnicas (`.docx`/`.pdf`), gravação da carteira e sincronização nos aplicativos.

---

## Estrutura de Perfis Profissionais Suportados

> **Confidencialidade Comercial:** Custos horários, tarifas de venda, margens e alíquotas tributárias são segredos de negócio e ficam armazenados exclusivamente nas tabelas parametrizáveis do ambiente corporativo autenticado.

| Trilha Profissional | Faixas Configuráveis | Atuação Principal no Projeto |
|---|---|---|
| **Consultoria & Engenharia** | Júnior a Especialista | Análise, configuração funcional, desenvolvimento, testes, homologação, documentação e implantação |
| **Arquitetura de Soluções** | Arquiteto Setorial / Sênior | Desenho de arquitetura Dynamics 365 & Power Platform, integrações e governança técnica |
| **Gestão de Projetos** | Gerente de Projetos / Programa | Planejamento, controle de riscos, cronograma e governança executiva junto ao cliente |

---

## Edições e Execução (`v3.0.0`)

| Recurso | Canvas App 100% Nativo (`v3.0.0`) | Windows Desktop (`v3.0.0`) | Model-Driven & Studio Web (`v3.0.0`) | Canvas App Complementar |
|---|---|---|---|---|
| Identificação | `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`) | `DynamicsFitGapStudio.exe` (`.NET 10`) | `FitGap Admin` + `atos_FitGapStudio.html` | `Dynamics FitGap Studio (Canvas)` (`atos_canvasapp_ed7e5`) |
| Experiência de Navegação | **Hub Executivo** (`Orçamentos`, `Funil`, `Assistente IA`) + **Jornada em 4 Etapas** + Gaveta `580px` | Barra lateral clássica `00 Orçamentos` a `08 Busca Natural` | Barra lateral clássica `00 Orçamentos` a `08 Busca Natural` | Barra lateral `00 Orçamentos` a `08 Busca Natural` |
| Persistência & Cronograma | Conexão nativa direta às 8 tabelas corporativas + recálculo automático server-side | Arquivos `.json` Schema v5 + motor `ScheduleGenerator.cs` | `Xrm.WebApi` / OData v9.2 + `ScheduleRecalculationPlugin` | Coleção `colPortfolio` sincronizada |
| Exportação Oficial Word (`.docx`) | Download direto Técnica e Comercial (`atos_DocxExportBridge.html`) | OpenXML nativo (`.docx`) | Exportador Semantix Web (`.docx` e `.pdf`) | Ponte de exportação Semantix |

### Executar, Testar e Empacotar (`v3.0.0`)

```powershell
# Suíte de autotestes do aplicativo Windows Desktop (.NET 10):
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Suíte completa de testes automatizados Power Platform (54 testes):
Set-Location PowerPlatform
node --test
Set-Location ..

# Gerar fontes Power Fx e empacotar os dois Canvas Apps + Solução v3.0.0:
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --sources PowerPlatform/CanvasAppSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged
```
