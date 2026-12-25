# Dynamics FitGap Studio | Semantix AI

O **Dynamics FitGap Studio** estima projetos de **Microsoft Dynamics 365 e Power Platform** por requisito, atividade e perfil profissional, acompanha o ciclo comercial da proposta (**Estimativa → Service Delivery Manager → Cliente → Go / No-Go**) em um **Dashboard em Funil**, responde perguntas sobre toda a carteira via **Busca em Linguagem Natural** e exporta propostas técnicas e comerciais no padrão oficial **Semantix AI** (`.docx` e `.pdf`).

📚 **[Acesse a Wiki Completa da Aplicação (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- [Guia de Uso e Navegação pelas 9 Abas (`00` a `08`)](docs/wiki/Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix (`ARC / AD / PM`)](docs/wiki/Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil e Busca Natural](docs/wiki/Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e Subagentes da Sessão](docs/wiki/Arquitetura-e-Personas.md)

---

## Novidades da Versão `v2.3.0` (Ergonomia e Governança Comercial em 1 Clique)

1. **Faixa Interativa de Fluxo Comercial no Topo da `01 Visão geral`**: os 5 botões de etapa (`1. Em Estimativa`, `2. Em Revisão SDM`, `3. Enviada ao Cliente`, `4. Go`, `5. No-Go`), o resumo executivo de **SDM Responsável / Destinatário no Cliente / Datas** e o atalho **`Detalhes & Funil ->`** agora aparecem diretamente na abertura do projeto nas edições Power Platform e Desktop, preenchendo datas em branco automaticamente e persistindo no Dataverse.
2. **Badge Global Clicável da Etapa Comercial na Topbar**: clicar na pílula de estágio comercial no topo de qualquer tela (`00` a `08`) navega em 1 clique para **`07 Fluxo & Funil`**.
3. **Botão `"Limpar Filtros"` e Resumo Vivo da Carteira Filtrada em `00 Orçamentos`**: contador em tempo real (`Exibindo X de Y • Total filtrado: Z,Z h • R$ W,WW`), destaque roxo Semantix AI na linha do projeto ativo e limpeza instantânea dos filtros.
4. **Prévia Instantânea de Horas (`Otimista / Média / Pessimista`) em `02 Fit-Gap`**: ao selecionar **Categoria** e **Complexidade** no cadastro de Novo Item Fit-Gap, o sistema exibe imediatamente as horas padrão calculadas antes da gravação.
5. **Paridade Visual em `"Esforço direto por requisito"` (`01 Visão geral`)**: barra proporcional Semantix AI (`#7F35FD`) de `% Esforço` combinada ao **Preço Estimado proporcional (`R$`)** de cada `RQ` em todas as edições.

---

## Visão Visual das Aplicações (`v2.3.0`)

### `01 Visão Geral` — Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`)
![Visão Geral no Canvas App 100% Nativo](docs/images/canvas-nativo-visao-geral.png)

### `06 Cronograma` — Gantt Nativo Integrado ao `ScheduleRecalculationPlugin`
![Cronograma Gantt no Canvas App 100% Nativo](docs/images/canvas-nativo-cronograma.png)

### `07 Fluxo & Funil` — Governança Comercial e Funil Nativo no Dataverse
![Fluxo e Funil no Canvas App 100% Nativo](docs/images/canvas-nativo-fluxo-funil.png)

### `00 Orçamentos` — Lista Limpa para Seleção de Orçamentos Existentes
![Lista de Orçamentos](docs/images/orcamentos-lista.png)

### `01 Visão Geral` — Aplicativo Windows Desktop e Power Platform Studio Web
![Visão Geral no Aplicativo Windows](docs/images/desktop-visao-geral.png)

### `02 Fit-Gap` — Cadastro Separado e Amplo de Requisitos e Itens Multilinha
![Formulário Amplo Fit-Gap](docs/images/fitgap-formulario-amplo.png)

### `07 Fluxo & Funil` — Governança SDM, Destinatário no Cliente e Conversão Go / No-Go
![Fluxo Comercial e Funil](docs/images/fluxo-e-funil.png)

### `08 Busca Natural` — Perguntas em Português sobre Propostas, Destinatários e Custos
![Busca em Linguagem Natural](docs/images/busca-linguagem-natural.png)

### `06 Cronograma` e Entregáveis Oficiais (`.docx`)
![Aba Cronograma na Power Platform](docs/images/powerplatform-cronograma.png)

---

## Subagentes de Engenharia e Operação (Fora da Interface do Aplicativo)

- **Tecnologia da Fit-Gap**: sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI` e `Copilot Studio`).
- Os **5 subagentes oficiais** atuam **exclusivamente na sessão de engenharia/operação** (`.agents/agents/` e `.agents/skills/`), nunca dentro da interface do aplicativo:
  - **Subagente 1 — Especialista em UI/UX** (`especialista-ui-ux`): verifica e audita visual/ergonomicamente **todas as 4 versões do software** (Windows Desktop `.NET 10`, Studio Web / Model-Driven, Canvas App `atos_canvasapp_ed7e5` e Canvas App 100% Nativo `atos_fitgapnativo_b8f42`) e **solicita diretamente as modificações** ao `especialista-power-platform` e ao `especialista-csharp`.
  - **Subagente 2 — Especialista em Power Platform** (`especialista-power-platform`): arquitetura e implementação em Dynamics 365 & Power Platform (Dataverse, Model-Driven, WebResources e ambos os Canvas Apps), atendendo às solicitações do `especialista-ui-ux` e da sessão.
  - **Subagente 3 — Especialista em C#** (`especialista-csharp`): arquitetura e implementação em C# / `.NET 10` do aplicativo Windows Desktop (`MainForm.cs`, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores `.docx`, `SelfTests.cs`) e dos Plug-ins C# server-side do Dataverse (`DynamicsFitGap.Plugins`), atendendo às solicitações do `especialista-ui-ux` e da sessão.
  - **Subagente 4 — Analista de Testes • Especialista Fit-Gap** (`analista-testes-fitgap`): auditoria matemática Otimista/Média/Pessimista, testes automatizados e conformidade das propostas Semantix.
  - **Subagente 5 — Key User** (`key-user-fitgap` e `PowerPlatform/scripts/key-user-publish-project.js`): extrai planilhas (`.xlsx`) e propostas técnicas (`.docx`/`.pdf`), grava no Dataverse e publica na carteira dos Canvas Apps.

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

## Edições, URLs Publicadas (`LabCE DEV`) e Execução (`v2.3.0`)

| Recurso | Windows Desktop | Model-Driven & Studio Web (`v2.3.0`) | Canvas App (`atos_canvasapp_ed7e5`) | Canvas App 100% Nativo (`atos_fitgapnativo_b8f42`) |
|---|---|---|---|---|
| Execução | Aplicativo Windows com .NET 10 | `FitGap Admin` + `atos_FitGapStudio.html` | `Dynamics FitGap Studio (Canvas)` | `Dynamics FitGap Studio — Nativo` (zero `htmlViewer`) |
| Abas do Studio | `00 Orçamentos` a `08 Busca Natural` | `00 Orçamentos` a `08 Busca Natural` | `00 Orçamentos` a `08 Busca Natural` | `00 Orçamentos` a `08 Busca Natural` (`ScrPortfolio`..`ScrNaturalSearch`) |
| Conexão Dataverse | Importação/Exportação JSON Schema v5 | `Xrm.WebApi` / OData v9.2 | Coleção `colPortfolio` sincronizada | Conexão direta `NativeCDSDataSourceInfo` às 8 tabelas `atos_*` + `ScheduleRecalculationPlugin` |
| Fluxo Comercial & Funil | Nativo em JSON Schema v5 (`Lifecycle`) | Sincronizado em `atos_detalhesproposta` | Sincronizado em `colPortfolio` | Leitura/gravação direta em `Projetos` (`ParseJSON` dual-case + `colPortfolioLive`) |
| Busca em Linguagem Natural | Motor PT-BR (`NaturalSearchEngine.cs`) | Motor PT-BR (`answerNaturalQuery`) | Motor PT-BR em Power Fx | Motor semântico PT-BR 100% Power Fx sobre dados vivos do Dataverse |

### Ambientes Publicados (`LabCE DEV`)

- **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, schema `atos_fitgapnativo_b8f42`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/1071800b-b4ee-4c21-9c6b-c3ef8b1128eb?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Canvas App (`Dynamics FitGap Studio - Canvas`, schema `atos_canvasapp_ed7e5`):**
  https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/8b3ab047-29f7-4294-8761-39a5ef90b36a?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Model-Driven App (`FitGap Admin`):**
  https://labce.crm2.dynamics.com/main.aspx?appid=f7817065-d8ee-f111-84ea-e4fade0364bc
- **FitGap Studio Web (`atos_FitGapStudio.html`):**
  https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html

### Executar, Gerar e Empacotar

```powershell
# Testes automatizados Desktop (.NET 10):
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Testes automatizados Power Platform (motor Fit-Gap, Canvas Nativo, funil, busca natural, propostas e Gantt):
Set-Location PowerPlatform
node --test
Set-Location ..

# Gerar código-fonte Power Fx e empacotar o Canvas App 100% Nativo (atos_fitgapnativo_b8f42):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite

# Empacotar o Canvas App complementar (atos_canvasapp_ed7e5) e a Solução Power Platform (v2.3.0):
pac canvas pack --sources PowerPlatform/CanvasAppSrc --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_canvasapp_ed7e5_DocumentUri.msapp --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Unmanaged
```
