# Semantix | Estimatix (`v5.0`)

O **Semantix | Estimatix (`v5.0`)** é a plataforma corporativa da **Semantix AI** para dimensionamento técnico-comercial **Fit-Gap**, governança de aprovações multiperfil (`RBAC`), planejamento mensal de **Capacity & KPIs** (com exportação de timesheet/WBS `.xlsx`), acompanhamento executivo de **Execução Pós-Go** e integração idempotente com **Azure DevOps Boards** em projetos de **Microsoft Dynamics 365 e Power Platform**.

---

## Apresentações Oficiais Interativas (`HTML` Autocontido)

Compartilhe diretamente no navegador (sem dependências externas):

- **[Guia Operacional Interativo — Semantix | Estimatix `v5.0`](docs/apresentacoes/Guia-Operacional-Semantix-Estimatix-v5.0.html)** — *Passo a passo completo para SDM, PM, Arquiteto e Analista cobrindo login, carteira, Push, Fit-Gap, cronograma, `Go`/WBS, Capacity/Timesheet e Azure DevOps Boards.*
- **[Apresentação Executiva para a Diretoria — Semantix | Estimatix `v5.0`](docs/apresentacoes/Apresentacao-Executiva-Diretoria-Semantix-Estimatix-v5.0.html)** — *Ganhos estratégicos, governança comercial, previsibilidade de entrega e vitrine real do produto.*

---

## Wiki Oficial Completa ([`docs/wiki/Home.md`](docs/wiki/Home.md))

- **[01 — Arquitetura Multicanal, 14 Tabelas Relacionais e Solução (`v5.0`)](docs/wiki/01-Arquitetura-e-Solucao.md)**
- **[02 — Power Platform, Canvas Nativo (13 Telas), Admin Centralizado, Capacity e Azure DevOps](docs/wiki/02-Power-Platform-e-Canvas-Nativo.md)**
- **[03 — Metodologia Fit-Gap, Hierarquia `RQ-1` / `RQ-1.1`, Cronograma e Cálculos](docs/wiki/03-Metodologia-FitGap-e-Calculos.md)**
- **[04 — Operação Key User, Governança Comercial RBAC, WBS Pós-Go e Azure DevOps Boards](docs/wiki/04-Operacao-KeyUser-e-Governanca.md)**

---

## Destaques da Release Oficial `v5.0` (`Semantix | Estimatix`)

1. **Identidade Corporativa Unificada (`Semantix | Estimatix`) e 14 Tabelas Relacionais (`1366 × 768`)**:
   - Solução `DynamicsFitGapStudio` (`Version 5.0.0.0`) operando sobre **14 tabelas relacionais (`atos_*`)** e **13 telas nativas (`1366 × 768`)** no Canvas App principal (`atos_fitgapnativo_b8f42`), além do Studio Web (`atos_FitGapStudio.html`), Model-Driven App, Canvas complementar (`atos_canvasapp_ed7e5`) e aplicativo Windows Desktop (`.NET 10`).
2. **Catálogos Sensíveis Exclusivos no `Admin` (`ScrAdminUsers` — 5 Abas)**:
   - **`Perfis & Tarifas`** e **`Matriz de Complexidade`** centralizados exclusivamente em **`Admin`**, organizados em **5 abas**: **`1. Usuários & Acessos`**, **`2. Perfis & Tarifas`**, **`3. Matriz de Complexidade`**, **`4. Parâmetros & Ambiente`** e **`5. Histórico Push & Decisões`**.
   - Consulta de tarifas e valores horários no **`Assistente IA`** (`ScrNaturalSearch`) estritamente restrita ao perfil **`ADMIN`**.
3. **Central Push Bipartida com Recibo de Leitura, RBAC Multiperfil e SLA Útil (`8h/dia`)**:
   - Login individual com perfis cumulativos separados por `;`: **`ADMIN`**, **`PM`**, **`ANALISTA`**, **`ARQUITETO`** e **`SDM`**.
   - Jornada comercial em 6 etapas (**`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`**) com ações rápidas **`✓ Aprovar`** e **`✕ Rejeitar`**, anexos categorizados (**`Apoio PM`**, **`PO (Go)`**, **`E-mail (No-Go)`**) e Central Push dividida entre **Pendências de Decisão (Acionáveis)** e **Avisos Informativos** com recibo individual de leitura.
   - Cronômetro líquido e SLA de pré-vendas calculados estritamente em **horas comerciais úteis (`8h/dia útil`, seg–sex, descontando almoço e feriados)**.
4. **Hierarquia `RQ-1` / `RQ-1.1` com Reordenação em Cascata e `Código da Proposta` no `.docx`**:
   - Numeração hierárquica automática de requisitos (`RQ-1`, `RQ-2`, ...) e itens Fit-Gap (`RQ-1.1`, `RQ-1.2`, ...) com reordenação em cascata (`▲` / `▼`) em `ScrFitGap` e propagação integral das descrições detalhadas para o **Cronograma Gantt (`ScrSchedule`)**, **Proposta Técnica/Comercial (`.docx`)** (garantindo sempre o **`Código da Proposta`**) e **Memória de Cálculo (`.xlsx`)**.
5. **`Código WBS` Pós-Go & Exportação Mensal de Capacity / Timesheet (`.xlsx`)**:
   - Campo **`Código WBS`** integrado em **`ScrOverview`** e **`ScrDeliveryExec`** para rastreabilidade financeira/timesheet após o **`Go`**.
   - Botão **`Exportar Capacity (.xlsx)`** em **`ScrCapacityKpis`** gerando planilha de **3 abas** (**`1. Timesheet & WBS`**, **`2. Resumo Mensal Capacity`**, **`3. Férias & Ausências`**) **100% livre de tarifas/valores** para envio mensal aos colaboradores.
6. **Integração Pós-Go com `Azure DevOps Boards` (Zero Dados Financeiros `R$`)**:
   - Parametrização centralizada em **`Admin → Parâmetros & Ambiente → 2. Azure DevOps Boards`**: `URL da Organização`, `Token PAT` mascarado com `TextMode.Password` (restrito ao `Admin`), `Modo Padrão`, `Projeto Padrão`, `Processo Agile/Scrum/CMMI/Basic`, `Mapeamento de Tipos`, `Sub-área Base` e botão **`Testar Conexão Azure DevOps`**.
   - Na tela **`Execução Pós-Go → 4. Azure DevOps Board`**: suporte aos **2 modelos de provisionamento** (**`Projeto Existente`** criando sub-área/Board ou **`Criar Novo Projeto`**), prévia de `RQs`, botão **`Abrir Board no Azure DevOps`** e sincronização idempotente **`Epic` (`[Código • WBS] Nome`) → `Feature` (`RQ-1..N`) → `User Story` (`Item RQ-k.m`)** com horas técnicas proporcionais, alocação automática por e-mail, **criação garantida sem alocação quando o e-mail não é encontrado**, tag não-destrutiva **`"Escopo Removido Estimatix"`** em itens excluídos e **zero dados financeiros (`R$`)**.

---

## Galeria Visual — Canvas App Nativo `Semantix | Estimatix v5.0` (Dados Sanitizados)

| Login & Acesso Multiperfil (`RBAC`) | Carteira de Orçamentos (Hub Executivo) |
|---|---|
| ![Login e Acesso Multiperfil](docs/images/v50/01-login-acesso-multiperfil.png) | ![Carteira de Orçamentos Hub](docs/images/v50/02-carteira-orcamentos-hub.png) |

| Central Push Bipartida & Aprovação Rápida | Escopo Fit-Gap `RQ-1` / `RQ-1.1` em Cascata |
|---|---|
| ![Central Push Aprovação Rápida](docs/images/v50/03-central-push-aprovacao-rapida.png) | ![Escopo Fit-Gap RQ em Cascata](docs/images/v50/04-escopo-fitgap-rq-cascata.png) |

| Equipe & Alocação por Requisito | Cronograma Gantt & Propostas `.docx` |
|---|---|
| ![Equipe e Premissas](docs/images/v50/05-equipe-premissas-alocacao.png) | ![Cronograma Gantt e Propostas](docs/images/v50/06-cronograma-gantt-propostas-docx.png) |

| Aprovação, Governança `Go` & `Código WBS` | Funil Executivo & Assistente IA |
|---|---|
| ![Aprovação Governança Go e WBS](docs/images/v50/07-aprovacao-governanca-go-wbs.png) | ![Funil Executivo e Assistente IA](docs/images/v50/08-funil-executivo-assistente-ia.png) |

| Capacity Mensal & Timesheet / WBS (`.xlsx`) | KPIs de Analistas & Produtividade (`8h/dia`) |
|---|---|
| ![Capacity Mensal Timesheet WBS](docs/images/v50/09-capacity-mensal-timesheet-wbs.png) | ![KPIs Analistas Produtividade](docs/images/v50/10-kpis-analistas-produtividade.png) |

| Execução Pós-Go & Andamento por `RQ` | Integração `Azure DevOps Boards` |
|---|---|
| ![Execução Pós-Go Andamento RQ](docs/images/v50/11-execucao-pos-go-andamento-rq.png) | ![Integração Azure DevOps Boards](docs/images/v50/12-integracao-azure-devops-boards.png) |

---

## Instalação Multi-Tenant (`DynamicsFitGapStudio v5.0.0.0`)

1. Importe **`PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`** (Homologação/Produção) ou **`PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`** (Desenvolvimento) no ambiente de destino.
2. Abra o aplicativo **`Semantix | Estimatix`**: a rotina **`fxEnsureMasterDataInTenant`** inicializa automaticamente as tabelas básicas (**`Taxas de Complexidade`**, **`Perfis Profissionais`**, **`Feriados`**, **`Parâmetros FitGap`** e contas administrativas iniciais) caso o tenant esteja vazio.
3. Na aba **`Admin`** (`ScrAdminUsers`), revise **`Perfis & Tarifas`**, **`Matriz de Complexidade`**, a **`URL Base do Ambiente`**, o percentual `CapacidadeBasePct` de cada integrante e, se desejado, a seção **`Parâmetros & Ambiente → 2. Azure DevOps Boards`** (`URL da Organização`, `Token PAT` mascarado e botão **`Testar Conexão Azure DevOps`**).

> **Política de Confidencialidade:** Custos horários, tarifas de venda, margens, alíquotas tributárias, tokens PAT, senhas, e-mails pessoais de colaboradores e dados reais de clientes constituem segredo comercial e jamais são expostos no código-fonte ou nesta documentação.

---

## Subagentes Oficiais da Sessão (Fora da Interface do Produto)

Os **5 subagentes oficiais** atuam exclusivamente na sessão de engenharia/operação (`.agents/`), nunca na interface do aplicativo:
1. **`especialista-ui-ux`** — Auditoria visual, ergonomia `1366 × 768` e identidade Semantix AI nas 4 edições.
2. **`especialista-power-platform`** — Solução `DynamicsFitGapStudio` (`v5.0.0.0`), 14 tabelas, WebResources e Canvas Apps.
3. **`especialista-csharp`** — Aplicativo Windows Desktop (`.NET 10`) e Plug-ins C# server-side (`DynamicsFitGap.Plugins`).
4. **`analista-testes-fitgap`** — Paridade matemática Otimista/Média/Pessimista, suíte Node.js e autotestes C#.
5. **`key-user-fitgap`** — Extração estruturada de planilhas (`.xlsx`) e propostas (`.docx`/`.pdf`) e sincronização da carteira.

---

## Executar, Testar e Empacotar (`v5.0`)

```powershell
# Compilar e validar o aplicativo Windows Desktop (.NET 10):
dotnet build DynamicsFitGap.csproj
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Executar as suítes automatizadas Power Platform:
node --test PowerPlatform/tests/*.test.js

# Gerar fontes Power Fx e empacotar o Canvas App + Solução v5.0.0.0 (Unmanaged & Managed):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Both
Copy-Item PowerPlatform/artifacts/DynamicsFitGapStudio.zip PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip -Force
```
