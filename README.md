# Semantix | Estimatix (`v5.0`)

O **Semantix | Estimatix (`v5.0`)** é a plataforma corporativa da **Semantix AI** para dimensionamento técnico-comercial **Fit-Gap**, governança de aprovações multiperfil (`RBAC`), planejamento mensal de **Capacity & KPIs** e acompanhamento executivo de **Execução Pós-Go** em projetos de **Microsoft Dynamics 365 e Power Platform**.

📚 **[Acesse a Wiki Oficial Completa (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- **[01 — Arquitetura Multicanal, 14 Tabelas e Solução (`v5.0`)](docs/wiki/01-Arquitetura-e-Solucao.md)**
- **[02 — Power Platform, Canvas Nativo (13 Telas), Push Bipartido, Capacity e Execução Pós-Go](docs/wiki/02-Power-Platform-e-Canvas-Nativo.md)**
- **[03 — Metodologia Fit-Gap, Hierarquia `RQ-1` / `RQ-1.1`, Cronograma e Cálculos](docs/wiki/03-Metodologia-FitGap-e-Calculos.md)**
- **[04 — Operação Key User, Governança Comercial RBAC e Instalação Multi-Tenant](docs/wiki/04-Operacao-KeyUser-e-Governanca.md)**

---

## Destaques da Entrega Oficial `v5.0` (`Semantix | Estimatix`)

1. **Identidade Corporativa Unificada (`Semantix | Estimatix`) e 14 Tabelas Relacionais (`1366 × 768`)**:
   - Solução corporativa `DynamicsFitGapStudio` (`Version 5.0.0.0`) operando sobre **14 tabelas relacionais (`atos_*`)** e **13 telas nativas (`1366 × 768`)** no Canvas App principal (`atos_fitgapnativo_b8f42`), além do Studio Web (`atos_FitGapStudio.html`), Model-Driven App, Canvas complementar (`atos_canvasapp_ed7e5`) e aplicativo Windows Desktop (`.NET 10`).
2. **Central Push Bipartida com Recibo de Leitura, RBAC Multiperfil e SLA Útil (`8h/dia`)**:
   - Login individual com perfis cumulativos separados por `;`: **`ADMIN`**, **`PM`**, **`ANALISTA`**, **`ARQUITETO`** e **`SDM`**.
   - Jornada comercial em 6 etapas (**`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`**) com ações rápidas **`✓ Aprovar`** e **`✕ Rejeitar`**, anexos categorizados (**`Apoio PM`**, **`PO (Go)`**, **`E-mail (No-Go)`**) e Central Push dividida entre **Pendências de Decisão (Acionáveis)** e **Avisos Informativos** com recibo individual de leitura.
   - Cronômetro líquido e SLA de pré-vendas calculados estritamente em **horas comerciais úteis (`8h/dia útil`, seg–sex, descontando almoço e feriados)**.
3. **Hierarquia `RQ-1` / `RQ-1.1` com Reordenação em Cascata e Detalhamento em `.docx` / `.xlsx`**:
   - Numeração hierárquica automática de requisitos (`RQ-1`, `RQ-2`, ...) e itens Fit-Gap (`RQ-1.1`, `RQ-1.2`, ...) com reordenação em cascata (`▲` / `▼`) na tela `ScrFitGap` e propagação integral das descrições detalhadas para o **Cronograma Gantt (`ScrSchedule`)**, **Proposta Técnica (`.docx`)** e **Memória de Cálculo (`.xlsx`)**.
4. **Módulo `Capacity & KPIs` (`ScrCapacityKpis`)**:
   - **Calendário Mensal do Time (`Sem 1..Sem 5`)**: capacidade líquida descontando **Férias & Ausências** e feriados, ponderada por `CapacidadeBasePct` (evitando inflar bench com contas puramente executivas `SDM`/`ADMIN`), alocação nominal (`10%..100%`) e alertas visuais de sobrecarga (`> 100%`).
   - **KPIs de Analistas (Orçamentos)**: carga ativa (`Em Estimativa Agora`), propostas entregues, tempo médio útil (`8h/dia útil`), taxa de aprovação direta sem regressão e conversão `Go / No-Go`.
5. **Módulo `Execução Pós-Go` (`ScrDeliveryExec`) e Trava Pós-Go de Escopo**:
   - Ao registrar **`Go`**, o escopo vendido fica protegido para edição apenas por **`PM`**, **`ARQUITETO`** (`ARC05`/`ARC06`) e **`ADMIN`**, inicializando a entrega em `Aguardando Kickoff` com atalho direto **`Alocar Time Nominal & Abrir Execução`**.
   - Acompanhamento executivo pós-`Go` em 3 sub-abas: **1. Andamento Ponderado por Requisito (`RQ`)**, **2. Time Nominal Alocado** (com detecção de conflito de férias/sobrecarga) e **3. Riscos, Decisões & Plano de Ação** (`Item | Responsável | Prazo | Status`).

---

## Visão Visual da Plataforma (`Semantix | Estimatix v5.0` — Dados Sanitizados)

### Painel Unificado `Semantix | Estimatix v5.0` — Capacity Mensal, KPIs & Execução Pós-Go
![Entrega Oficial Semantix | Estimatix v5.0](docs/images/semantix-estimatix-v500-entrega.png)

### Calendário Mensal de Capacity (`Sem 1..Sem 5`) e Execução Pós-Go por Requisito (`RQ`)
![Calendário de Capacity v5.0](docs/images/estimatix-calendario-capacity-v500.png)

![Execução Pós-Go v5.0](docs/images/estimatix-execucao-pos-go-v500.png)

### Governança RBAC, Central Push e Cabeçalho Executivo (`1366 × 768`)
![Cabeçalho Executivo e Push Bipartido](docs/images/cabecalho-desafogado-push-v410.png)

![Login RBAC e Pacotes Multi-Tenant](docs/images/canvas-nativo-rbac-login-v320.png)

---

## Instalação Multi-Tenant (`DynamicsFitGapStudio v5.0.0.0`)

1. Importe **`PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`** (Homologação/Produção) ou **`PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`** (Desenvolvimento) no ambiente de destino.
2. Abra o aplicativo **`Semantix | Estimatix`**: a rotina **`fxEnsureMasterDataInTenant`** inicializa automaticamente as tabelas básicas (**`Taxas de Complexidade`**, **`Perfis Profissionais`**, **`Feriados`**, **`Parâmetros FitGap`** e contas administrativas iniciais) caso o tenant esteja vazio.
3. Na aba **`Admin`** (`ScrAdminUsers`), configure a **`URL Base do Ambiente`**, a conta institucional de revisão SDM e o percentual `CapacidadeBasePct` de cada integrante.

> **Política de Confidencialidade:** Custos horários, tarifas de venda, margens, alíquotas tributárias, nomes pessoais de colaboradores e dados reais de clientes constituem segredo comercial e jamais são expostos no código-fonte ou nesta documentação.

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

# Executar as 6 suítes automatizadas Power Platform:
node --test PowerPlatform/tests/*.test.js

# Gerar fontes Power Fx e empacotar o Canvas App + Solução v5.0.0.0 (Unmanaged & Managed):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Both
Copy-Item PowerPlatform/artifacts/DynamicsFitGapStudio.zip PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip -Force
```
