# Guia de Uso — Hub Executivo (6 Abas), Jornada em 4 Etapas e Edições Clássicas — Semantix | Estimatix (`v5.0`)

Na versão **`5.0`**, o **Canvas App 100% Nativo (`Semantix | Estimatix`, `atos_fitgapnativo_b8f42`)** entrega **13 telas nativas em `1366 × 768`** sem sobreposição, combinando o **Hub Executivo de 6 Abas** (`Orçamentos`, `Funil`, `Assistente IA`, `Capacity & KPIs`, `Execução Pós-Go` e `Admin`) com o **Workspace Guiado em 4 Etapas** e vocabulário 100% executivo (`Salvar`, `Atualizar`, `Novo Orçamento`, `Exportar Word`, `Exportar Capacity (.xlsx)`).

Paralelamente, o **Aplicativo Windows Desktop (`.NET 10`)**, o **Studio Web / Model-Driven (`Semantix | Estimatix`)** e o **Canvas App complementar (`Semantix | Estimatix - Studio Web`, `atos_canvasapp_ed7e5`)** preservam a navegação lateral clássica de `00` a `08` com `100%` de compatibilidade de dados e cálculos.

---

## Parte 1 — Experiência Executiva do Canvas App 100% Nativo (`v5.0`)

A aplicação divide-se em dois contextos claros: o **Hub Executivo da Carteira** (visão multi-orçamento e governança) e o **Workspace Guiado em 4 Etapas** (foco total no orçamento aberto).

### 1. Login Multiperfil & Hub Executivo (`Orçamentos | Funil | Assistente IA | Capacity & KPIs | Execução Pós-Go | Admin`)

![Login e Acesso Multiperfil v5.0](../images/v50/01-login-acesso-multiperfil.png)

![Carteira de Orçamentos Hub Executivo v5.0](../images/v50/02-carteira-orcamentos-hub.png)

- **`Orçamentos` (`ScrPortfolio`)**: KPIs em lote da carteira, busca multicoluna, filtro por etapa, clonagem e modal dedicado **`+ Novo Orçamento`** com anexo `Apoio PM`.
- **`Funil` (`ScrLifecycle`)**: visão *master-detail* das 6 etapas comerciais com barras proporcionais, conversão `Go (%)` e avanço rápido.
- **`Assistente IA` (`ScrNaturalSearch`)**: perguntas em português natural sobre funil, escopo, SLA, bench, sobrecarga, férias e produtividade de analistas (**consulta de tarifas restrita exclusivamente a `ADMIN`**).
- **`Capacity & KPIs` (`ScrCapacityKpis`)**: calendário mensal (`Sem 1..Sem 5`), desconto automático de férias/feriados, KPIs de analistas (`8h/dia útil`) e botão **`Exportar Capacity (.xlsx)`** gerando planilha de **3 abas** (`1. Timesheet & WBS`, `2. Resumo Mensal Capacity`, `3. Férias & Ausências`) **100% livre de tarifas/valores**.
- **`Execução Pós-Go` (`ScrDeliveryExec`)**: **`Código WBS`**, andamento ponderado por `RQ`, alocação nominal, riscos/ações e sub-aba **`4. Azure DevOps Board`** (`Epic → Feature → User Story`, zero dados financeiros `R$`).
- **`Admin` (`ScrAdminUsers` — 5 Abas)**: **`1. Usuários & Acessos`**, **`2. Perfis & Tarifas`**, **`3. Matriz de Complexidade`**, **`4. Parâmetros & Ambiente`** (incluindo **`2. Azure DevOps Boards`** com `Token PAT` mascarado e `Testar Conexão Azure DevOps`) e **`5. Histórico Push & Decisões`**.

---

### 2. Workspace do Orçamento — Jornada Guiada em 4 Etapas

#### Etapa `1. Escopo & Fit-Gap` (`ScrFitGap`)
![Escopo Fit-Gap RQ em Cascata v5.0](../images/v50/04-escopo-fitgap-rq-cascata.png)

- **Hierarquia `RQ-1` / `RQ-1.1` com Reordenação em Cascata (`▲` / `▼`)**: chips horizontais de requisitos, gaveta lateral deslizante de `580px`, prévia instantânea de horas e anexos `Apoio PM`.

#### Etapa `2. Equipe & Premissas` (`ScrTeam` ↔ `ScrSettings`)
![Equipe e Premissas Alocação v5.0](../images/v50/05-equipe-premissas-alocacao.png)

- Alternador superior direto entre **`Alocação da Equipe por RQ`** e **`Premissas & Feriados`** do projeto. Os catálogos sensíveis globais (`Perfis & Tarifas` e `Matriz de Complexidade`) permanecem protegidos exclusivamente no **`Admin`**.

#### Etapa `3. Cronograma & Proposta` (`ScrSchedule` ↔ `ScrProposals`)
![Cronograma Gantt e Propostas Word v5.0](../images/v50/06-cronograma-gantt-propostas-docx.png)

- Alternador superior direto entre **`Cronograma Gantt`** (ordenado por `(ReqOrder, ActivityOrder)` com descrição detalhada do escopo) e **`Textos & Exportação Word`** (Proposta Técnica `.docx`, Proposta Comercial `.docx` garantindo sempre o **`Código da Proposta`** e Memória de Cálculo `.xlsx`).

#### Etapa `4. Aprovação & Resumo Executivo` (`ScrOverview`)
![Aprovação Governança Go e Código WBS v5.0](../images/v50/07-aprovacao-governanca-go-wbs.png)

- Governança comercial em **6 etapas** com campo **`Código WBS`** pós-`Go`, selos `PO (Go)` / `E-mail (No-Go)`, botão **`Alocar Time Nominal & Abrir Execução`** e 3 cartões executivos (`Otimista`, `Média`, `Pessimista`).

---

## Parte 2 — Correspondência com as 9 Abas nas Edições Desktop e Studio Web

| Aba no Desktop / Studio Web | Equivalente no Canvas App 100% Nativo (`v5.0`) |
|---|---|
| `00 Orçamentos` | Hub Executivo → **`Orçamentos`** |
| `01 Visão geral` | Workspace → **`4. Aprovação & Resumo Executivo`** (+ **`Código WBS`**) |
| `02 Fit-Gap` | Workspace → **`1. Escopo & Fit-Gap`** (`RQ-1`/`RQ-1.1` + Gaveta `580px`) |
| `03 Equipe por RQ` | Workspace → **`2. Equipe & Premissas`** (*Alocação por RQ*) |
| `04 Parâmetros` | Workspace → **`2. Equipe & Premissas`** (*Premissas & Feriados*) + **`Admin`** (`Perfis & Tarifas`, `Matriz de Complexidade`, `Parâmetros & Ambiente`) |
| `05 Propostas` | Workspace → **`3. Cronograma & Proposta`** (*Textos & Exportação Word*) |
| `06 Cronograma` | Workspace → **`3. Cronograma & Proposta`** (*Cronograma Gantt*) |
| `07 Fluxo & Funil` | Hub Executivo → **`Funil`** + Central Push Bipartida + Faixa da Etapa 4 |
| `08 Busca Natural` | Hub Executivo → **`Assistente IA`** |
| *(Novo `v5.0`)* | Hub Executivo → **`Capacity & KPIs`** (`.xlsx` 3 abas sem tarifas) e **`Execução Pós-Go`** (`4. Azure DevOps Board`) |
