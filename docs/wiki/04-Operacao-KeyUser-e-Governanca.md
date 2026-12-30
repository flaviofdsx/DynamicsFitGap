# 04 — Operação Key User, Governança Comercial RBAC, WBS Pós-Go e Azure DevOps (`Semantix | Estimatix v5.0`)

Este guia consolida a governança operacional do **Semantix | Estimatix (`v5.0`)** desde a abertura da oportunidade comercial até o acompanhamento executivo da entrega pós-`Go`, exportação mensal de timesheet/WBS (`.xlsx`) e sincronização idempotente com **Azure DevOps Boards**.

![Aprovação, Governança Go e Código WBS v5.0](../images/v50/07-aprovacao-governanca-go-wbs.png)

---

## 1. Matriz de Alçadas Multiperfil (`RBAC`)

No **Semantix | Estimatix**, cada usuário em `'Usuários FitGap'` pode combinar múltiplos perfis cumulativos separados por `;`:

| Perfil / Alçada | Pré-Vendas & Governança Comercial | `Capacity & KPIs`, `Execução Pós-Go` & `Azure DevOps` | Catálogos Sensíveis & Escopo Pós-`Go` |
|---|---|---|---|
| **`ANALISTA`** (`AD01..AD04`) | Edita escopo, equipe, premissas e propostas em `Em Estimativa`; leitura/exportação nas demais fases. | Sem acesso (`varCanAccessGovernanceAndDelivery = false`). | Sem acesso a tarifas no `Assistente IA` ou `Admin`. Somente leitura após `Go`. |
| **`Especialista AD05`** | Edita estimativas e possui alçada de aprovação em `Em Validação Técnica`. | Acesso completo de leitura e gestão. | Sem acesso a `Admin` / tarifas no `Assistente IA`. Leitura pós-`Go`. |
| **`ARQUITETO`** (`ARC05`, `ARC06`) | Alçada de aprovação/devolução em `Em Validação Técnica` e revisão técnica integral. | Acesso completo (`Capacity`, `Exportar Capacity .xlsx`, `KPIs`, `Execução Pós-Go`, `Azure DevOps`). | **Edição de escopo liberada pós-`Go`**. Sem `Admin` / tarifas no `Assistente IA`. |
| **`PM`** (`PM04..PM06`) | Cria `+ Novo Orçamento`, atribui analista técnico, anexa `Apoio PM`, informa **`Código WBS`** e registra `Go` / `No-Go`. | Acesso completo (`Capacity`, `Exportar Capacity .xlsx`, `KPIs`, `Execução Pós-Go`, `Azure DevOps`). | **Edição de escopo liberada pós-`Go`**. Sem `Admin` / tarifas no `Assistente IA`. |
| **`SDM`** | Aprova `Em Revisão SDM` → `Enviada ao Cliente` e registra decisão `Go` / `No-Go`. | Acesso completo (`CapacidadeBasePct = 0` por padrão quando SDM puro). | Somente leitura no escopo pré-venda e sem `Admin`. |
| **`ADMIN`** | Gestão total em **5 abas** (`Usuários & Acessos`, `Perfis & Tarifas`, `Matriz de Complexidade`, `Parâmetros & Ambiente`, `Histórico Push & Decisões`). | Acesso completo + **`Token PAT` Azure DevOps** mascarado e botão **`Testar Conexão Azure DevOps`**. | **Acesso exclusivo** a tarifas no `Assistente IA` e edição total pós-`Go`/`No-Go`. |

---

## 2. Operação Ponta a Ponta: Da Abertura ao Azure DevOps Boards

1. **Abertura e Atribuição (`ScrPortfolio`)**:
   - O `PM` cadastra o orçamento, seleciona o analista responsável (filtrado para perfis técnicos) e anexa RFPs/memoriais em **`Apoio PM`**, disparando notificação push imediata e iniciando o relógio útil (`8h/dia`).
2. **Engenharia Fit-Gap e Propostas (`ScrFitGap`, `ScrTeam`, `ScrSchedule`, `ScrProposals`)**:
   - O analista estrutura os requisitos `RQ-1..N` e subitens `RQ-1.1..`, valida o Gantt e gera a **Proposta Técnica (`.docx`)**, a **Proposta Comercial (`.docx`)** (garantindo sempre o **`Código da Proposta`**) e a **Memória de Cálculo (`.xlsx`)**.
3. **Aprovações via Central Push Bipartida (`ScrOverview` / Sino `Push`)**:
   - A Arquitetura (`ARC06`/`ARC05`/`AD05`) aprova **`Em Validação Técnica`**, o `SDM` aprova **`Em Revisão SDM`** rumo ao cliente e, na resposta comercial, registra-se **`Go`** (com **`Código WBS`** e selo não-bloqueante `PO Pendente` / `PO Anexada`) ou **`No-Go`** (`E-mail (No-Go)`).
4. **Capacity Mensal & Exportação de Timesheet/WBS (`ScrCapacityKpis`)**:
   - O `PM`/`SDM` gerencia alocações nominais (`10%..100%`) e férias/ausências, e aciona **`Exportar Capacity (.xlsx)`** para gerar a planilha mensal de **3 abas** (**`1. Timesheet & WBS`**, **`2. Resumo Mensal Capacity`**, **`3. Férias & Ausências`**) **100% livre de tarifas/valores** para envio aos colaboradores.
5. **Execução Pós-Go e Sincronização `Azure DevOps Boards` (`ScrDeliveryExec`)**:
   - Na sub-aba **`4. Azure DevOps Board`**, escolhe-se o modelo **`Projeto Existente`** (criando sub-área/Board) ou **`Criar Novo Projeto`**, confere-se a prévia de `RQs`, abre-se o board pelo botão **`Abrir Board no Azure DevOps`** e dispara-se a sincronização idempotente **`Epic` (`[Código • WBS] Nome`) → `Feature` (`RQ-1..N`) → `User Story` (`Item RQ-k.m`)**:
     - Horas técnicas proporcionais alocadas sem **nenhum dado financeiro (`R$`)**;
     - Alocação automática por e-mail; **criação garantida sem alocação quando o e-mail não é encontrado**;
     - Itens removidos no Estimatix recebem a tag não-destrutiva **`"Escopo Removido Estimatix"`**.

---

## 3. Fluxo de Carga Estruturada via Subagente `key-user-fitgap`

Quando uma estimativa legada em planilha (`.xlsx`) e/ou proposta técnica (`.docx`/`.pdf`) precisa ser incorporada à carteira:
1. O subagente exclusivo da sessão **`key-user-fitgap`** extrai `100%` dos requisitos, itens Fit-Gap (classificando sistemas externos como *Fora do Escopo*), alocações, coeficientes, feriados e textos contratuais em **JSON Schema v5**.
2. O script `PowerPlatform/scripts/key-user-publish-project.js` sincroniza a carteira sem expor tarifas confidenciais, tokens PAT ou dados pessoais em arquivos versionados.

---

## 4. Consultas Executivas no Assistente IA (`ScrNaturalSearch`)

Além de funil, escopo e prazos comerciais, usuários com alçada de governança (`varCanAccessGovernanceAndDelivery`) consultam diretamente em português:
- **Disponibilidade e Bench**: *"Quem está disponível em bench neste mês?"*
- **Sobrecarga e Conflitos**: *"Há profissionais com sobrecarga acima de 100%?"*
- **Férias e Ausências**: *"Quais férias e ausências estão registradas para o time?"*
- **Produtividade de Analistas**: *"Qual o resumo de produtividade e SLA dos analistas nos orçamentos?"*
- **Tarifas e Custos Horários**: *consulta estritamente restrita ao perfil **`ADMIN`**.*
