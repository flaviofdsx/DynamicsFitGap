# Dynamics FitGap Studio | Semantix AI

O **Dynamics FitGap Studio** estima projetos de **Microsoft Dynamics 365 e Power Platform** por requisito, atividade e perfil profissional, acompanha o ciclo comercial da proposta (**Estimativa → Service Delivery Manager → Cliente → Go / No-Go**) em um **Dashboard em Funil**, responde perguntas sobre toda a carteira via **Busca em Linguagem Natural** e exporta propostas técnicas e comerciais no padrão oficial **Semantix AI** (`.docx` e `.pdf`).

📚 **[Acesse a Wiki Completa da Aplicação (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- [Guia de Uso e Navegação pelas 9 Abas (`00` a `08`)](docs/wiki/Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix (`ARC / AD / PM`)](docs/wiki/Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil e Busca Natural](docs/wiki/Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e as 3 Personas Oficiais](docs/wiki/Arquitetura-e-Personas.md)

---

## Visão Visual das Aplicações (`v2.1.0`)

### `00 Orçamentos` — Lista Limpa para Seleção de Orçamentos Existentes
![Lista de Orçamentos](docs/images/orcamentos-lista.png)

### `01 Visão Geral` — Aplicativo Windows Desktop e Power Platform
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

## Personas Especialistas e Tecnologia Padrão Fit-Gap

- **Tecnologia da Fit-Gap**: sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI` e `Copilot Studio`).
- **Persona 1 — Especialista em Power Platform** (`.agents/skills/especialista-power-platform`): arquitetura técnica, soluções Dataverse/Model-Driven/Canvas/Automate e alocação por requisito.
- **Persona 2 — Analista de Testes • Especialista Fit-Gap** (`.agents/skills/analista-testes-fitgap`): estimativas Otimista/Média/Pessimista, homologação, testes e conformidade das propostas Semantix.
- **Persona 3 — Key User** (`.agents/skills/key-user-fitgap` e `PowerPlatform/scripts/key-user-publish-project.js`): toda vez que uma planilha de estimativa (`.xlsx`) e uma proposta técnica (`.docx`/`.pdf`) são enviadas, cadastra o orçamento completo no FitGap Studio (Dataverse) e publica na carteira do Canvas App para validação funcional pelo usuário.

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

## Edições e Execução

| Recurso | Windows Desktop | Power Platform (`v2.1.0` — Model-Driven & Canvas) |
|---|---|---|
| Execução | Aplicativo Windows com .NET 10 | Solução Dataverse (`FitGap Admin` + `Dynamics FitGap Studio Canvas`) |
| Abas do Studio | `00 Orçamentos` a `08 Busca Natural` | `00 Orçamentos` a `08 Busca Natural` em ambos os apps |
| Fluxo Comercial & Funil | Nativo em JSON Schema v5 (`Lifecycle`) | Sincronizado no Dataverse (`atos_detalhesproposta`) e no Canvas App (`colPortfolio`) |
| Busca em Linguagem Natural | Motor PT-BR embutido (`NaturalSearchEngine.cs`) | Motor PT-BR embutido (`answerNaturalQuery` + Power Fx) |

### Executar e Testar

```powershell
# Testes automatizados Desktop (.NET 10):
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Testes automatizados Power Platform (26 testes: motor, funil, busca natural, propostas e Gantt):
Set-Location PowerPlatform
node --test

# Empacotar Canvas App e Solução Power Platform:
pac canvas pack --sources PowerPlatform\CanvasAppSrc --msapp PowerPlatform\DynamicsFitGapStudio\src\CanvasApps\atos_canvasapp_ed7e5_DocumentUri.msapp --overwrite
pac solution pack --folder PowerPlatform\DynamicsFitGapStudio\src --zipfile PowerPlatform\artifacts\DynamicsFitGapStudio_unmanaged.zip --packagetype Unmanaged --allowWrite
```
