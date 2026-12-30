# Wiki Oficial — Semantix | Estimatix (`v5.0`)

Bem-vindo à documentação corporativa oficial do **Semantix | Estimatix (`v5.0`)**, plataforma integrada da **Semantix AI** para engenharia de estimativas **Fit-Gap**, governança comercial multiperfil (`RBAC`) com **Central Push Bipartida** e **SLA em horas úteis (`8h/dia`)**, catálogos sensíveis centralizados no **`Admin`**, planejamento mensal de **Capacity & KPIs** (com exportação `.xlsx` de timesheet/WBS), gestão executiva de **Execução Pós-Go** e sincronização idempotente com **Azure DevOps Boards** em projetos **Microsoft Dynamics 365 e Power Platform**.

> [!IMPORTANT]
> **Domínio Tecnológico Fixo:** Toda avaliação e estimativa Fit-Gap no **Semantix | Estimatix** contempla exclusivamente soluções **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights`, `Field Service`, `Microsoft Dataverse`, `Power Apps`, `Power Automate`, `Power Pages`, `Power BI` e `Copilot Studio`). Sistemas legados ou externos entram automaticamente como **Fora do Escopo**.

> [!NOTE]
> **Política de Confidencialidade Comercial:** Tarifas horárias, custos internos, margens, tributos, tokens PAT, senhas, matrículas, e-mails pessoais de colaboradores e dados reais de clientes são segredos de negócio parametrizados apenas no ambiente autenticado. Todos os exemplos e imagens desta Wiki utilizam dados fictícios e sanitizados.

---

## Apresentações Oficiais Interativas (`HTML` Autocontido)

- **[Guia Operacional Interativo — Semantix | Estimatix `v5.0`](../apresentacoes/Guia-Operacional-Semantix-Estimatix-v5.0.html)** — *Passo a passo operacional para SDM, PM, Arquiteto e Analista em HTML autocontido para compartilhamento.*
- **[Apresentação Executiva para a Diretoria — Semantix | Estimatix `v5.0`](../apresentacoes/Apresentacao-Executiva-Diretoria-Semantix-Estimatix-v5.0.html)** — *Visão estratégica de ganhos, governança, previsibilidade e telas reais do produto.*

---

## Sumário Oficial da Wiki (`v5.0`)

1. **[01 — Arquitetura Multicanal, 14 Tabelas Relacionais e Solução (`v5.0`)](01-Arquitetura-e-Solucao.md)**
   - Visão integrada das 4 edições homologadas (**Canvas App 100% Nativo**, **Windows Desktop `.NET 10`**, **Studio Web / Model-Driven** e **Canvas Complementar**), as **14 tabelas `atos_*`**, preservação de nomes lógicos internos, pontes `.docx`/`.xlsx`/Azure DevOps e atuação dos 5 subagentes exclusivos da sessão.
2. **[02 — Power Platform, Canvas Nativo (13 Telas `1366 × 768`), Admin, Capacity e Azure DevOps](02-Power-Platform-e-Canvas-Nativo.md)**
   - Detalhamento das **13 telas nativas**, **`Admin` em 5 abas** (`Perfis & Tarifas` e `Matriz de Complexidade` exclusivos, `Parâmetros & Ambiente → 2. Azure DevOps Boards` com `PAT` mascarado), Central Push Bipartida, `ScrCapacityKpis` (com **`Exportar Capacity (.xlsx)`** em 3 abas sem tarifas), `ScrDeliveryExec` (`Código WBS` e **`4. Azure DevOps Board`**) e instalação multi-tenant (`fxEnsureMasterDataInTenant`).
3. **[03 — Metodologia Fit-Gap, Hierarquia `RQ-1` / `RQ-1.1`, Cronograma e Cálculos](03-Metodologia-FitGap-e-Calculos.md)**
   - Matriz Categoria × Complexidade, reordenação hierárquica em cascata (`RQ-1` → `RQ-1.1, RQ-1.2`), `Código da Proposta` na Proposta Comercial `.docx`, descrições detalhadas no Cronograma Gantt e nos exportadores `.docx`/`.xlsx`, e fórmulas algébricas Otimista / Média / Pessimista.
4. **[04 — Operação Key User, Governança Comercial RBAC, WBS Pós-Go e Azure DevOps](04-Operacao-KeyUser-e-Governanca.md)**
   - Segregação de alçadas (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`), restrição de tarifas no `Assistente IA` ao `ADMIN`, trava de escopo pós-`Go`, `Código WBS` + Timesheet `.xlsx`, sincronização idempotente `Epic → Feature → User Story` no Azure DevOps Boards e fluxo operacional de carga via Key User.

### Guias Complementares de Referência
- [Guia de Uso — Hub Executivo, Jornada Guiada e Correspondência de Abas](Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap — Tabela Resumida de Perfis e Custos Parametrizados](Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial, Funil Executivo e Perguntas em Linguagem Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e Subagentes da Sessão](Arquitetura-e-Personas.md)

---

## Galeria Executiva — Canvas App Nativo `Semantix | Estimatix v5.0` (Dados Sanitizados)

| Login & Carteira (`RBAC`) | Push Bipartido & Escopo Fit-Gap |
|---|---|
| ![Login e Acesso Multiperfil](../images/v50/01-login-acesso-multiperfil.png) | ![Central Push e Aprovação Rápida](../images/v50/03-central-push-aprovacao-rapida.png) |
| ![Carteira de Orçamentos](../images/v50/02-carteira-orcamentos-hub.png) | ![Escopo Fit-Gap RQ em Cascata](../images/v50/04-escopo-fitgap-rq-cascata.png) |

| Equipe, Gantt & Propostas `.docx` | Governança `Go`/WBS & Assistente IA |
|---|---|
| ![Equipe e Premissas](../images/v50/05-equipe-premissas-alocacao.png) | ![Aprovação Governança Go e WBS](../images/v50/07-aprovacao-governanca-go-wbs.png) |
| ![Cronograma Gantt e Propostas](../images/v50/06-cronograma-gantt-propostas-docx.png) | ![Funil Executivo e Assistente IA](../images/v50/08-funil-executivo-assistente-ia.png) |

| Capacity / Timesheet `.xlsx` & KPIs | Execução Pós-Go & Azure DevOps Boards |
|---|---|
| ![Capacity Mensal Timesheet WBS](../images/v50/09-capacity-mensal-timesheet-wbs.png) | ![Execução Pós-Go Andamento RQ](../images/v50/11-execucao-pos-go-andamento-rq.png) |
| ![KPIs Analistas Produtividade](../images/v50/10-kpis-analistas-produtividade.png) | ![Integração Azure DevOps Boards](../images/v50/12-integracao-azure-devops-boards.png) |
