# 04 — Operação Key User, Governança Comercial RBAC e Ciclo Pós-Go (`Semantix | Estimatix v5.0`)

Este guia consolida a governança operacional do **Semantix | Estimatix (`v5.0`)** desde a abertura da oportunidade comercial até o acompanhamento executivo da entrega pós-`Go`.

![Modelo de Governança e Capacity v5.0](../images/estimatix-modelo-capacity-v500.png)

---

## 1. Matriz de Alçadas Multiperfil (`RBAC`)

No **Semantix | Estimatix**, cada usuário em `'Usuários FitGap'` pode combinar múltiplos perfis cumulativos separados por `;`:

| Perfil / Alçada | Pré-Vendas & Governança Comercial | `Capacity & KPIs` e `Execução Pós-Go` | Escopo Vendido Após `Go` |
|---|---|---|---|
| **`ANALISTA`** (`AD01..AD04`) | Edita escopo, equipe, premissas e propostas em `Em Estimativa`; leitura/exportação nas demais fases. | Sem acesso (`varCanAccessGovernanceAndDelivery = false`). | Somente leitura e exportação. |
| **`Especialista AD05`** | Edita estimativas e possui alçada de aprovação em `Em Validação Técnica`. | Acesso completo de leitura e gestão. | Somente leitura (salvo se acumular `PM`/`ARQUITETO`/`ADMIN`). |
| **`ARQUITETO`** (`ARC05`, `ARC06`) | Alçada de aprovação/devolução em `Em Validação Técnica` e revisão técnica integral. | Acesso completo (`Capacity`, `KPIs`, `Férias`, `Execução Pós-Go`). | **Edição liberada pós-`Go`**. |
| **`PM`** (`PM04..PM06`) | Cria `+ Novo Orçamento`, atribui analista técnico, anexa `Apoio PM` e registra `Go` / `No-Go`. | Acesso completo (`Capacity`, `KPIs`, `Férias`, `Execução Pós-Go`). | **Edição liberada pós-`Go`**. |
| **`SDM`** | Aprova `Em Revisão SDM` → `Enviada ao Cliente` e registra decisão `Go` / `No-Go`. | Acesso completo (`CapacidadeBasePct = 0` por padrão quando SDM puro). | Somente leitura no escopo pré-venda. |
| **`ADMIN`** | Gestão de usuários, senhas, `CapacidadeBasePct`, parâmetros globais e restauração de Master Data. | Acesso completo a todos os módulos. | **Edição total liberada** (inclusive em `No-Go`). |

---

## 2. Operação Ponta a Ponta: Da Abertura ao Pós-Go

1. **Abertura e Atribuição (`ScrPortfolio`)**:
   - O `PM` cadastra o orçamento, seleciona o analista responsável (filtrado para perfis técnicos) e anexa RFPs/memoriais em **`Apoio PM`**, disparando notificação push imediata e iniciando o relógio útil (`8h/dia`).
2. **Engenharia Fit-Gap e Submissão (`ScrFitGap`, `ScrTeam`, `ScrSchedule`, `ScrProposals`)**:
   - O analista estrutura os requisitos `RQ-1..N` e subitens `RQ-1.1..`, valida o Gantt e gera os documentos `.docx` / `.xlsx` para revisão.
3. **Aprovações via Central Push Bipartida (`ScrOverview` / Sino `Push`)**:
   - A Arquitetura (`ARC06`/`ARC05`/`AD05`) aprova **`Em Validação Técnica`**, o `SDM` aprova **`Em Revisão SDM`** rumo ao cliente e, na resposta comercial, registra-se **`Go`** (com selo não-bloqueante `PO Pendente` / `PO Anexada`) ou **`No-Go`** (`E-mail (No-Go)`).
4. **Passagem de Bastão e Entrega (`ScrCapacityKpis` & `ScrDeliveryExec`)**:
   - No ato do **`Go`**, o botão **`Alocar Time Nominal & Abrir Execução`** leva diretamente à alocação nominal do time (`10%..100%`), verificando férias programadas e sobrecarga semanal (`Sem 1..Sem 5`), seguido do acompanhamento semanal de `% concluído` por `RQ`, farol executivo, riscos, decisões e plano de ação.

---

## 3. Fluxo de Carga Estruturada via Subagente `key-user-fitgap`

Quando uma estimativa legada em planilha (`.xlsx`) e/ou proposta técnica (`.docx`/`.pdf`) precisa ser incorporada à carteira:
1. O subagente exclusivo da sessão **`key-user-fitgap`** extrai `100%` dos requisitos, itens Fit-Gap (classificando sistemas externos como *Fora do Escopo*), alocações, coeficientes, feriados e textos contratuais em **JSON Schema v5**.
2. O script `PowerPlatform/scripts/key-user-publish-project.js` sincroniza a carteira sem expor tarifas confidenciais ou dados pessoais em arquivos versionados.

---

## 4. Consultas Executivas no Assistente IA (`ScrNaturalSearch`)

Além de funil, escopo e prazos comerciais, usuários com alçada de governança (`varCanAccessGovernanceAndDelivery`) consultam diretamente em português:
- **Disponibilidade e Bench**: *"Quem está disponível em bench neste mês?"*
- **Sobrecarga e Conflitos**: *"Há profissionais com sobrecarga acima de 100%?"*
- **Férias e Ausências**: *"Quais férias e ausências estão registradas para o time?"*
- **Produtividade de Analistas**: *"Qual o resumo de produtividade e SLA dos analistas nos orçamentos?"*
