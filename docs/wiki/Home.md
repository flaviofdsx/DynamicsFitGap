# Wiki Oficial — Dynamics FitGap Studio | Semantix AI (`v4.0.0`)

Bem-vindo à documentação oficial da **Versão `4.0.0`** do **Dynamics FitGap Studio**, plataforma unificada da **Semantix AI** para engenharia de estimativas **Fit-Gap**, login individual multiperfil (`RBAC`), alocação de especialistas por trilha profissional, cronograma executivo/Gantt automático, governança comercial de propostas em **6 etapas** (**`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`**), anexos binários categorizados, notificações push acionáveis, feedback animado **Cristal Semantix**, busca inteligente em linguagem natural e emissão automática de propostas técnicas e comerciais em Microsoft Word (`.docx`), Excel (`.xlsx`) e PDF.

> [!IMPORTANT]
> **Domínio Tecnológico Fixo:** Toda análise e estimativa Fit-Gap da plataforma tem como alvo exclusivamente o ecossistema **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Microsoft Dataverse`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Power Pages`, `Power BI` e `Copilot Studio`). Sistemas legados ou externos (ERPs, Mainframes ou plataformas de terceiros) entram sempre no bloco **Fora do Escopo**, estimando-se unicamente a camada Dynamics 365 / Power Platform.

> [!NOTE]
> **Política de Confidencialidade Comercial:** Custos horários de perfis profissionais, margens comerciais, alíquotas tributárias, matrículas funcionais, identificadores de clientes e valores reais de propostas constituem informação confidencial de negócio e não são reproduzidos nesta documentação pública. Todas as telas ilustrativas utilizam dados fictícios e campos financeiros mascarados.

---

## Sumário da Wiki (`v4.0.0`)

1. **[Arquitetura Power Platform, Governança RBAC (`v4.0.0`), Push Acionável e Instalação Multi-Tenant](02-Power-Platform-e-Canvas-Nativo.md)**
   - As 12 tabelas Dataverse (`atos_*`), login individual multiperfil (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`), fluxo comercial de 6 etapas com `Em Validação Técnica` (`ARC06`/`ARC05`/`AD05`), cronômetro líquido, anexos (`Apoio PM`, `PO (Go)`, `E-mail (No-Go)`), Central Push Acionável (`✓ Aprovar` / `✕ Rejeitar`) e instalação em novos tenants com carga automática de Master Data (`fxEnsureMasterDataInTenant`).
2. **[Guia de Uso — Hub Executivo, Jornada em 4 Etapas e Edições Clássicas](Guia-de-Uso-e-Abas.md)**
   - Como operar a experiência reformulada do **Canvas App 100% Nativo** — Hub da Carteira (`Meus Orçamentos`, `Funil Executivo`, `Assistente IA / Busca`), Workspace guiado, Gaveta lateral de `580px` para itens Fit-Gap e download direto em Word (`.docx`) — além da referência das abas `00` a `08` no Windows Desktop e no Studio Web.
3. **[Metodologia Fit-Gap, Fórmulas e Estrutura de Perfis](Metodologia-FitGap-e-Custos.md)**
   - Matriz Categoria × Complexidade, coeficientes derivados, cálculo dos cenários **Otimista / Média / Pessimista**, arredondamento de `0,5 h`, formação parametrizada de preço e trilhas profissionais configuráveis no ambiente.
4. **[Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil Executivo e Busca Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)**
   - Governança da proposta em 1 clique, rastreamento do **Service Delivery Manager (SDM)** e do **Destinatário no Cliente**, painel *master-detail* do Funil Executivo e consultas em português.
5. **[Arquitetura Multicanal e Subagentes da Sessão](Arquitetura-e-Personas.md)**
   - Paridade matemática entre **Canvas App 100% Nativo (`atos_fitgapnativo_b8f42`)**, **Windows Desktop (`.NET 10`)**, **Model-Driven App / Studio Web (`atos_FitGapStudio.html`)** e **Canvas App complementar (`atos_canvasapp_ed7e5`)**, modelo de dados corporativo, Plug-in C# `ScheduleRecalculationPlugin` e atuação dos **5 subagentes oficiais da sessão**.

---

## Galeria Executiva da Entrega `v4.0.0` (Dados Fictícios / Mascarados)

| Tela | Destaque da Versão `v4.0.0` |
|---|---|
| ![Cabeçalho em 3 Faixas e Modal Cristal Semantix v4.0.0](../images/canvas-nativo-loading-header-v323.png) | **Cabeçalho em 3 Faixas & Modal Cristal Semantix (`v4.0.0`)**: Linha horizontal exclusiva de `824px` para o nome completo do projeto aberto e modal central animado `LOADING → DONE ✓` em todas as gravações. |
| ![Login RBAC, Push Acionável e Multi-Tenant](../images/canvas-nativo-rbac-login-v320.png) | **Governança RBAC, Push Acionável & Multi-Tenant (`v4.0.0`)**: Login individual multiperfil (`ScrLogin`), aprovação/rejeição em 1 clique na Central Push, fluxo de 6 etapas com `Em Validação Técnica`, anexos binários e pacotes com carga automática de Master Data. |
| ![Hub Executivo da Carteira](../images/canvas-nativo-v300-hub-carteira.png) | **Hub Executivo da Carteira**: Navegação de topo sem barra lateral (`Meus Orçamentos`, `Funil Executivo`, `Assistente IA`), KPIs vivos calculados em lote e abertura direta de orçamentos. |
| ![Escopo e Gaveta Fit-Gap v3.0.0](../images/canvas-nativo-v300-fitgap-drawer.png) | **Jornada em 4 Etapas + Gaveta Fit-Gap (`580px`)**: Edição espaçosa de itens multilinha com prévia instantânea Otimista/Média/Pessimista e pílulas vivas de cenários sempre visíveis no cabeçalho. |
| ![Aprovação e Resumo Executivo v3.0.0](../images/canvas-nativo-v300-aprovacao-resumo.png) | **Aprovação & Resumo Executivo (`v3.0.0`)**: Governança comercial SDM/Cliente/Go-NoGo em 1 clique, download direto em Word (`.docx`) e quadros consolidados por atividade e por requisito. |
| ![Visão Geral Ilustrativa Desktop](../images/desktop-v300-visao-geral.png) | **Aplicativo Windows Desktop (`.NET 10`)**: Mesma identidade visual Semantix AI, motor `EstimationCalculator` idêntico e intercâmbio JSON Schema v5. |
