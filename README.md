# Dynamics FitGap Studio | Semantix AI (`v4.0.0`)

O **Dynamics FitGap Studio (`v4.0.0`)** é a plataforma corporativa da **Semantix AI** para dimensionar projetos de **Microsoft Dynamics 365 e Power Platform** por requisito, atividade e perfil profissional, operar **login individual multiperfil (`RBAC`)**, governar o ciclo comercial de **6 etapas** (**`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`**) com **cronômetro líquido**, **anexos binários categorizados**, **Notificações Push Acionáveis por Pessoa e Etapa** e **feedback visual animado Cristal Semantix**, além de exportar propostas técnicas, comerciais e memórias de cálculo no padrão oficial **Semantix AI** (`.docx`, `.xlsx` e `.pdf`).

📚 **[Acesse a Wiki Oficial Completa (`docs/wiki/Home.md`)](docs/wiki/Home.md)**:
- **[Arquitetura Power Platform, Governança RBAC (`v4.0.0`), Push Acionável e Instalação Multi-Tenant](docs/wiki/02-Power-Platform-e-Canvas-Nativo.md)**
- [Guia de Uso — Hub Executivo, Jornada Guiada e Edições Clássicas](docs/wiki/Guia-de-Uso-e-Abas.md)
- [Metodologia Fit-Gap, Fórmulas e Estrutura de Perfis](docs/wiki/Metodologia-FitGap-e-Custos.md)
- [Fluxo Comercial, Funil Executivo e Busca em Linguagem Natural](docs/wiki/Fluxo-Comercial-Funil-e-Busca-Natural.md)
- [Arquitetura Multicanal e Subagentes da Sessão](docs/wiki/Arquitetura-e-Personas.md)

---

## Destaques da Entrega Oficial `v4.0.0`

1. **Login Individual Multiperfil (`ScrLogin` & `ScrAdminUsers`)**:
   - Autenticação individual por colaborador (`@semantix.ai`) com troca de senha em autoatendimento e perfis cumulativos separados por `;`: **`ADMIN`**, **`PM`**, **`ANALISTA`**, **`ARQUITETO`** e **`SDM`**.
   - Na abertura de **`+ Novo Orçamento`**, o `PM` atribui o analista/especialista responsável (filtrado para perfis técnicos não-PM) e anexa os documentos de suporte (**`Apoio PM`**).
2. **Fluxo Comercial de 6 Etapas, Validação Técnica (`ARC06` / `ARC05` / `AD05`) e Cronômetro Líquido**:
   - Jornada completa **`1. Em Estimativa` → `2. Em Validação Técnica` → `3. Em Revisão SDM` → `4. Enviada ao Cliente` → `5. Go` / `6. No-Go`**.
   - Somente perfis de arquitetura/especialista (**`ARC06`**, **`ARC05`** e **`AD05`**) aprovam **`Em Validação Técnica`** rumo ao SDM ou acionam **`Devolver para Estimativa`** com parecer técnico — preservando integralmente os minutos já acumulados no **cronômetro líquido** (`atos_tempoestimativamin`).
   - Fora de **`Em Estimativa`**, analistas puros ficam com edição bloqueada para proteger a revisão, mantendo `100%` de leitura e exportação (`.docx`, `.xlsx` e anexos).
   - Decisões **`Go`** e **`No-Go`** nunca travam a transição comercial e permitem anexar imediatamente ou posteriormente o pedido de compra (**`PO (Go)`**) ou a evidência formal (**`E-mail (No-Go)`**), além da consulta/download de **`Apoio PM`** em 1 clique.
3. **Notificações Push Acionáveis por Pessoa e Etapa (`✓ Aprovar` / `✕ Rejeitar`)**:
   - Sino **`Push (N)`** presente em todas as telas autenticadas (com abertura automática no login quando há pendências), filtrando apenas notificações da pessoa/perfil logado compatíveis com a etapa atual do orçamento e exibindo resumo completo de escopo, cenários e decisão para **`✓ Aprovar`** ou **`✕ Rejeitar`** em 1 clique.
4. **Anexos Binários Nativos, Cronograma Automático, Cabeçalho em 3 Faixas e Modal "Cristal Semantix"**:
   - Armazenamento e download binário direto (`atos_arquivo`, até `32 MB`) para `.docx`, `.xlsx`, `.pdf`, `.txt`, imagens e comprovantes sem perda de formatação.
   - Cabeçalho executivo em **3 faixas (`0..108px`)** com linha horizontal exclusiva de `824px` para o nome completo do projeto aberto, 10 aceleradores executivos (clonagem, modo reunião, comparador lado a lado, pacotes padrão D365, edição em lote, simulador E-Se, mapa de gargalos e exportação `.xlsx`), geração automática do cronograma Gantt e feedback visual animado **Cristal Semantix** (`LOADING → DONE ✓`) em todas as gravações.
5. **Pacotes Importáveis Multi-Tenant com Carga Automática de Master Data (`fxEnsureMasterDataInTenant`)**:
   - Solução `4.0.0` empacotada em **`DynamicsFitGapStudio_managed.zip`** e **`DynamicsFitGapStudio_unmanaged.zip`** com as **12 tabelas corporativas (`atos_*`)** e URL base portável para `atos_DocxExportBridge.html`, semeando automaticamente **`Taxas de Complexidade`**, **`Perfis Profissionais`**, **`Feriados`**, **`Parâmetros FitGap`** e usuários iniciais na primeira abertura em qualquer novo tenant.

---

## Visão Visual da Plataforma (`v4.0.0` — Dados Ilustrativos Sanitizados)

### Cabeçalho Dedicado em 3 Faixas & Modal Animado "Cristal Semantix" (`v4.0.0`)
![Cabeçalho em 3 Faixas e Modal Cristal Semantix v4.0.0](docs/images/canvas-nativo-loading-header-v323.png)

### Governança RBAC Multiperfil, Validação Técnica, Push Acionável e Pacotes Multi-Tenant (`v4.0.0`)
![Login RBAC Multiperfil, Validação Técnica, Push Acionável e Multi-Tenant](docs/images/canvas-nativo-rbac-login-v320.png)

### Hub Executivo da Carteira — `Dynamics FitGap Studio — Nativo`
![Hub Executivo da Carteira](docs/images/canvas-nativo-v300-hub-carteira.png)

### Escopo & Fit-Gap com Gaveta Lateral Ergonômica (`580px`) e Anexos de Apoio
![Escopo e Gaveta Fit-Gap](docs/images/canvas-nativo-v300-fitgap-drawer.png)

### Aplicativo Windows Desktop (`.NET 10`) e Cronograma Gantt Executivo
![Visão Geral Ilustrativa no Aplicativo Windows](docs/images/desktop-v300-visao-geral.png)

---

## Guia Rápido de Instalação em Outro Tenant (`Multi-Tenant`)

1. **Importe o pacote oficial** em `PowerPlatform/artifacts/` no ambiente de destino (`make.powerapps.com` → **Soluções → Importar** ou via `pac solution import`):
   - **Homologação / Produção**: `PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`
   - **Desenvolvimento**: `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`
2. **Abra o aplicativo `Dynamics FitGap Studio — Nativo` pela primeira vez**:
   - A rotina **`fxEnsureMasterDataInTenant`** provisiona automaticamente os **Master Data** iniciais (**`Taxas de Complexidade`**, **`Perfis Profissionais`**, **`Feriados`**, **`Parâmetros FitGap`** e usuários iniciais de acesso) caso as tabelas estejam vazias no novo tenant.
3. **Ajuste os Parâmetros Globais do Tenant (`ScrAdminUsers`)**:
   - Acesse **`Admin / Usuários` → `Parâmetros Globais`**, defina a **`URL Base do Ambiente`** (`https://<seu-tenant>.crm2.dynamics.com`), a conta SDM padrão e o modo de disparo (`PUSH_ATIVO`).
4. *(Opcional)* **Sincronize usuários nominais a partir de `atos_perfilprofissionals`**:
   ```powershell
   $env:DATAVERSE_URL = "https://<seu-tenant>.crm2.dynamics.com"
   node PowerPlatform/scripts/seed-rbac-users.js
   ```

Consulte o detalhamento completo em [`docs/wiki/02-Power-Platform-e-Canvas-Nativo.md`](docs/wiki/02-Power-Platform-e-Canvas-Nativo.md).

---

## Subagentes de Engenharia e Operação (Exclusivos da Sessão)

- **Tecnologia da Fit-Gap**: sempre **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Microsoft Dataverse`, `Power Pages`, `Power BI` e `Copilot Studio`).
- Os **5 subagentes oficiais** atuam **exclusivamente na sessão de engenharia/operação** (`.agents/agents/` e `.agents/skills/`), nunca dentro da interface do aplicativo:
  - **1. Especialista em UI/UX** (`especialista-ui-ux`): audita ergonomia, contraste e identidade visual Semantix AI nas 4 edições do software e solicita evoluções diretamente ao `especialista-power-platform` e ao `especialista-csharp`.
  - **2. Especialista em Power Platform** (`especialista-power-platform`): arquitetura e empacotamento da solução `DynamicsFitGapStudio` (`v4.0.0`), 12 tabelas Dataverse, WebResources e ambos os Canvas Apps.
  - **3. Especialista em C#** (`especialista-csharp`): desenvolvimento em C# / `.NET 10` do aplicativo Windows Desktop (`MainForm.cs`, `Estimator.cs`, `ScheduleGenerator.cs`, exportadores OpenXML `.docx`, `NaturalSearchEngine.cs`, `SelfTests.cs`) e do Plug-in server-side `ScheduleRecalculationPlugin`.
  - **4. Analista de Testes • Especialista Fit-Gap** (`analista-testes-fitgap`): homologação matemática dos cenários Otimista/Média/Pessimista, suíte automatizada de testes e conformidade das propostas Semantix.
  - **5. Key User** (`key-user-fitgap` e `PowerPlatform/scripts/key-user-publish-project.js`): extração estruturada de planilhas (`.xlsx`) e propostas técnicas (`.docx`/`.pdf`), gravação da carteira e sincronização nos aplicativos.

---

## Estrutura de Perfis Profissionais e Confidencialidade

> **Confidencialidade Comercial:** Custos horários, tarifas de venda, margens, alíquotas tributárias, matrículas e nomes de clientes são segredos de negócio e ficam armazenados exclusivamente nas tabelas parametrizáveis do ambiente corporativo autenticado.

| Trilha Profissional | Faixas Configuráveis | Atuação Principal no Projeto |
|---|---|---|
| **Consultoria & Engenharia** | Estágio / Júnior a Especialista (`IN01`, `AD01`..`AD05`) | Análise, configuração funcional, desenvolvimento, testes, homologação, documentação, implantação e validação técnica (`AD05`) |
| **Arquitetura de Soluções** | Arquiteto Setorial / Sênior (`ARC05`, `ARC06`) | Desenho de arquitetura Dynamics 365 & Power Platform, integrações e alçada de validação técnica |
| **Gestão de Projetos & Entrega** | Gerente de Projetos (`PM04`..`PM06`) e `SDM` | Abertura de orçamentos, atribuição de analistas, cronograma, revisão executiva SDM e decisão Go/No-Go |

---

## Executar, Testar e Empacotar (`v3.2.0`)

```powershell
# Suíte de autotestes do aplicativo Windows Desktop (.NET 10):
dotnet run --project DynamicsFitGap.csproj -- --self-test

# Suíte completa de testes automatizados Power Platform:
Set-Location PowerPlatform; node --test; Set-Location ..

# Gerar fontes Power Fx e empacotar os Canvas Apps + Solução v3.2.0 (Unmanaged & Managed):
node PowerPlatform/scripts/build-native-canvas-app.js
pac canvas pack --msapp PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp --sources PowerPlatform/CanvasAppNativeSrc --overwrite
pac solution pack --zipfile PowerPlatform/artifacts/DynamicsFitGapStudio.zip --folder PowerPlatform/DynamicsFitGapStudio/src --packagetype Both
Copy-Item PowerPlatform/artifacts/DynamicsFitGapStudio.zip PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip -Force
```
