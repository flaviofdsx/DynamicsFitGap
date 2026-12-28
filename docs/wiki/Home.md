# Wiki Oficial — Semantix | Estimatix (`v5.0`)

Bem-vindo à documentação corporativa oficial do **Semantix | Estimatix (`v5.0`)**, plataforma integrada da **Semantix AI** para engenharia de estimativas **Fit-Gap**, governança comercial multiperfil (`RBAC`) com **Central Push Bipartida** e **SLA em horas úteis (`8h/dia`)**, planejamento mensal de **Capacity & KPIs** do time e gestão executiva de **Execução Pós-Go** por requisito (`RQ`) em projetos **Microsoft Dynamics 365 e Power Platform**.

> [!IMPORTANT]
> **Domínio Tecnológico Fixo:** Toda avaliação e estimativa Fit-Gap no **Semantix | Estimatix** contempla exclusivamente soluções **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights`, `Field Service`, `Microsoft Dataverse`, `Power Apps`, `Power Automate`, `Power Pages`, `Power BI` e `Copilot Studio`). Sistemas legados ou externos entram automaticamente como **Fora do Escopo**.

> [!NOTE]
> **Política de Confidencialidade Comercial:** Tarifas horárias, custos internos, margens, tributos, matrículas, e-mails pessoais de colaboradores e dados reais de clientes são segredos de negócio parametrizados apenas no ambiente autenticado. Todos os exemplos e imagens desta Wiki utilizam dados fictícios e sanitizados.

---

## Sumário Oficial da Wiki (`v5.0`)

1. **[01 — Arquitetura Multicanal, 14 Tabelas Relacionais e Solução (`v5.0`)](01-Arquitetura-e-Solucao.md)**
   - Visão integrada das 4 edições homologadas (**Canvas App 100% Nativo**, **Windows Desktop `.NET 10`**, **Studio Web / Model-Driven** e **Canvas Complementar**), as **14 tabelas `atos_*`**, preservação de nomes lógicos internos e atuação dos 5 subagentes exclusivos da sessão.
2. **[02 — Power Platform, Canvas Nativo (13 Telas `1366 × 768`), Push Bipartido, Capacity e Execução Pós-Go](02-Power-Platform-e-Canvas-Nativo.md)**
   - Detalhamento das **13 telas nativas**, cabeçalho Hub de 6 abas sem sobreposição, fluxo comercial de 6 etapas (`Em Validação Técnica`, `PO (Go)`, `E-mail (No-Go)`), Central Push Bipartida, `ScrCapacityKpis` (`Sem 1..Sem 5`, férias e KPIs de analistas), `ScrDeliveryExec` e instalação multi-tenant (`fxEnsureMasterDataInTenant`).
3. **[03 — Metodologia Fit-Gap, Hierarquia `RQ-1` / `RQ-1.1`, Cronograma e Cálculos](03-Metodologia-FitGap-e-Calculos.md)**
   - Matriz Categoria × Complexidade, reordenação hierárquica em cascata (`RQ-1` → `RQ-1.1, RQ-1.2`), descrições detalhadas nas atividades do Cronograma Gantt e nos exportadores `.docx`/`.xlsx`, e fórmulas algébricas Otimista / Média / Pessimista.
4. **[04 — Operação Key User, Governança Comercial RBAC e Ciclo Pós-Go](04-Operacao-KeyUser-e-Governanca.md)**
   - Segregação de alçadas (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`), trava de escopo pós-`Go`, SLA líquido de `8h/dia útil`, Assistente IA em português natural e fluxo operacional de carga via Key User.

### Guias Complementares de Referência
- [Guia de Uso — Hub Executivo, Jornada Guiada e Correspondência de Abas](Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap — Tabela Resumida de Perfis e Custos Parametrizados](Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial, Funil Executivo e Perguntas em Linguagem Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e Subagentes da Sessão](Arquitetura-e-Personas.md)

---

## Galeria Executiva — `Semantix | Estimatix v5.0` (Dados Sanitizados)

| Tela / Módulo | Destaque na Versão `v5.0` |
|---|---|
| ![Entrega Oficial Semantix Estimatix v5.0](../images/semantix-estimatix-v500-entrega.png) | **Semantix \| Estimatix (`v5.0`)**: Rebranding corporativo multiplataforma, 14 tabelas relacionais, 13 telas `1366 × 768`, Capacity mensal, KPIs de analistas e Execução Pós-Go. |
| ![Calendário Mensal de Capacity v5.0](../images/estimatix-calendario-capacity-v500.png) | **Capacity & KPIs (`ScrCapacityKpis`)**: Grade mensal com blocos semanais `Sem 1..Sem 5`, desconto automático de férias/feriados, `CapacidadeBasePct` e KPIs de produtividade em `8h/dia útil`. |
| ![Execução Pós-Go v5.0](../images/estimatix-execucao-pos-go-v500.png) | **Execução Pós-Go (`ScrDeliveryExec`)**: Passagem de bastão no `Go`, avanço `%` ponderado por `RQ`, alocação nominal com alerta de conflito e plano de ação executivo. |
| ![Hierarquia RQ e Cronograma](../images/hierarquia-rq-cronograma-v410.png) | **Hierarquia `RQ-1` / `RQ-1.1` & Cronograma Detalhado**: Reordenação em cascata com reflexo automático no Gantt e nas propostas Word (`.docx`) e Excel (`.xlsx`). |
