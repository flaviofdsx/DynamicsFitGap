# Dynamics FitGap Studio | Semantix AI

O **Dynamics FitGap Studio** estima projetos de CRM Dynamics por requisito, atividade e perfil profissional, gerando automaticamente o cronograma executivo/Gantt e as propostas técnica e comercial no padrão oficial **Semantix AI**. O software possui paridade visual e funcional completa entre o **Aplicativo Windows Desktop** e a **Power Platform (Model-Driven App e Canvas App)**.

## Visão Visual das Aplicações

### 01 Visão Geral — Aplicativo Windows Desktop
![Visão Geral no Aplicativo Windows](docs/images/desktop-visao-geral.png)

### 01 Visão Geral — Power Platform (`FitGap Studio`)
![Visão Geral na Power Platform](docs/images/powerplatform-visao-geral.png)

### 02 Fit-Gap — Requisitos e Itens por Categoria e Complexidade
![Aba Fit-Gap na Power Platform](docs/images/powerplatform-fitgap.png)

### 06 Cronograma — Cronograma Macro Executivo e Gantt por Perfil
![Aba Cronograma na Power Platform](docs/images/powerplatform-cronograma.png)

### Seção 2.7 Entregáveis da Proposta Técnica — Os 2 Gráficos de Cronograma (Gantt + Macro)
![Entregáveis da Proposta Técnica](docs/images/proposta-entregaveis-cronogramas.png)

---

## Personas Especialistas e Tecnologia Padrão Fit-Gap

- **Tecnologia da Fit-Gap**: sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI` e `Copilot Studio`).
- **Persona 1 — Especialista em Power Platform** (`.agents/skills/especialista-power-platform` e seletor nos apps): arquitetura técnica, soluções Dataverse/Model-Driven/Canvas/Automate e alocação por requisito.
- **Persona 2 — Analista de Testes • Especialista Fit-Gap** (`.agents/skills/analista-testes-fitgap` e seletor nos apps): estimativas Otimista/Média/Pessimista, homologação, testes e conformidade das propostas Semantix.
- **Persona 3 — Key User** (`.agents/skills/key-user-fitgap`, script `PowerPlatform/scripts/key-user-publish-project.js` e seletor nos apps): toda vez que uma planilha de estimativa (`.xlsx`) e uma proposta técnica (`.docx`/`.pdf`) são enviadas, cadastra o projeto completo no FitGap Studio (Dataverse) e publica no Canvas App para validação funcional pelo usuário.

---

## Edições

| Recurso | Windows Desktop | Power Platform (Model-Driven & Canvas) |
|---|---|---|
| Execução | Aplicativo Windows com .NET 10 | Solução Dataverse (`FitGap Admin` + `Dynamics FitGap Studio Canvas`) |
| Identidade Visual | Paleta oficial Semantix AI | Paleta oficial Semantix AI (`#12042A`, `#5A179A`, `#7F35FD`, `#7FF0FF`) |
| Abas do Studio | `01 Visão geral` a `06 Cronograma` | `01 Visão geral` a `06 Cronograma` em ambos os apps |
| Dados | Arquivos `.json` locais (`ProjectDocument` v5) | Tabelas nativas do Dataverse + importação/exportação `.json` compatível |
| Cronograma | Cronograma Macro em PNG + Gantt interativo | Cronograma Macro em PNG + Gantt interativo + Plug-in C# no servidor |
| Propostas | Modelos oficiais Word (`.docx`) e PDF | Modelos oficiais Word Semantix de 13 páginas (`.docx`) direto no navegador + PDF |

### Power Platform (`v2.0.3`)

A solução `DynamicsFitGapStudio` contempla o **Model-Driven App (`FitGap Admin`)**, o workspace completo **`atos_FitGapStudio.html`**, o **Canvas App (`Dynamics FitGap Studio - Canvas`)** e o **Plug-in C# de servidor (`DynamicsFitGap.Plugins`)**:
- **`01 Visão geral` completa**: cartões de cenário Otimista, Média e Pessimista com arredondamento oficial de meia hora, quadro *Esforço e custo por atividade* e quadro *Esforço direto por requisito*.
- **Motor de cálculo unificado**: paridade ao centavo entre Windows Desktop, Model-Driven App e Canvas App (`atos_FitGapEngine.js`).
- **Exportação oficial Word (`.docx`) de 13 páginas**: preenchimento nativo no navegador dos modelos oficiais da Semantix (`atos_SemantixDocxExporter.js`), incluindo tabela estilizada `SUB | RQ | Nome` na seção `2.2`, horas em `HH:MM` na seção `2.3`, *Fora do Escopo* em `2.4`, *Matriz de Responsabilidades* com nome do cliente em `2.6` e imagem PNG do *Macro Cronograma* em `2.7`.
- **Sincronização completa com o Dataverse**: gravação de projetos, requisitos, itens Fit-Gap, estimativas por atividade, perfis profissionais, matriz de complexidade, feriados e itens de cronograma.

O pacote unmanaged gerado fica em `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip` (ignorado pelo Git).

## Requisitos

- Windows e .NET 10 SDK para a edição Desktop
- Microsoft Word instalado para exportar propostas em PDF no Desktop
- Power Platform CLI (`pac`) para empacotar e Node.js para executar os testes automatizados da Power Platform

## Executar o Desktop

```powershell
dotnet restore
dotnet run --project DynamicsFitGap.csproj
```

## Testes

Teste do Desktop:
```powershell
dotnet run --project DynamicsFitGap.csproj -- --self-test
```

Testes da Power Platform (motor Fit-Gap, OData Dataverse, propostas, cronograma e Gantt):
```powershell
Set-Location PowerPlatform
node --test
```

## Empacotar a solução Power Platform

Na raiz do repositório, gere o pacote unmanaged a partir dos arquivos da solução:
```powershell
pac solution pack --folder PowerPlatform\DynamicsFitGapStudio\src --zipfile PowerPlatform\artifacts\DynamicsFitGapStudio_unmanaged.zip --packagetype Unmanaged
```

Depois, importe e publique o ZIP no ambiente Dataverse de destino com:
```powershell
pac solution import --path PowerPlatform\artifacts\DynamicsFitGapStudio_unmanaged.zip --force-overwrite --publish-changes --async
```
