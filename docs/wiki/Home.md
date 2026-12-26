# Wiki Oficial — Dynamics FitGap Studio | Semantix AI (`v3.0.0`)

Bem-vindo à documentação oficial da **Versão `3.0.0` (Entrega Final Oficial)** do **Dynamics FitGap Studio**, plataforma unificada da **Semantix AI** para engenharia de estimativas **Fit-Gap**, alocação de especialistas `ARC / AD / PM`, cronograma executivo/Gantt, governança comercial de propostas (**Estimativa → SDM → Cliente → Go / No-Go**), busca inteligente em linguagem natural e emissão automática de propostas técnicas e comerciais em Microsoft Word (`.docx`) e PDF.

> [!IMPORTANT]
> **Domínio Tecnológico Fixo:** Toda análise e estimativa Fit-Gap da plataforma tem como alvo exclusivamente o ecossistema **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Microsoft Dataverse`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Power Pages`, `Power BI` e `Copilot Studio`). Sistemas legados ou externos (SAP, Mainframe/DB2, ERPs de terceiros) entram sempre no bloco **Fora do Escopo**, estimando-se unicamente a camada Dynamics 365 / Power Platform.

---

## Sumário da Wiki (`v3.0.0`)

1. **[Guia de Uso — Hub Executivo, Jornada em 4 Etapas e Edições Clássicas](Guia-de-Uso-e-Abas.md)**
   - Como operar a experiência reformulada do **Canvas App 100% Nativo (`v3.0.0`)** — Hub da Carteira (`Meus Orçamentos`, `Funil Executivo`, `Assistente IA / Busca`), Workspace em **4 Etapas Guiadas**, Gaveta lateral de `580px` para itens Fit-Gap e download direto em Word (`.docx`) — além da referência das abas `00` a `08` no Windows Desktop e no Studio Web.
2. **[Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix](Metodologia-FitGap-e-Custos.md)**
   - Matriz Categoria × Complexidade, coeficientes derivados, cálculo dos cenários **Otimista / Média / Pessimista**, arredondamento de `0,5 h`, formação de preço (`gross-up` de impostos) e **Tabela Oficial de Custos de Profissionais (`ARC05`, `ARC06`, `AD02`..`AD05`, `PM04`..`PM06`)**.
3. **[Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil Executivo e Busca Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)**
   - Governança da proposta em 1 clique, rastreamento do **Service Delivery Manager (SDM)** e do **Destinatário no Cliente**, painel *master-detail* do Funil Executivo e consultas em português.
4. **[Arquitetura Multicanal, Catálogo de Orçamentos e Subagentes da Sessão](Arquitetura-e-Personas.md)**
   - Paridade matemática entre **Canvas App 100% Nativo (`atos_fitgapnativo_b8f42`)**, **Windows Desktop (`.NET 10`)**, **Model-Driven App / Studio Web (`atos_FitGapStudio.html`)** e **Canvas App complementar (`atos_canvasapp_ed7e5`)**, catálogo oficial de projetos homologados (incluindo **`VW Carros - FASE 1`**), modelo de dados corporativo, Plug-in C# `ScheduleRecalculationPlugin` e atuação dos **5 subagentes oficiais da sessão**.

---

## Ambientes e Endereços Oficiais (`LabCE DEV` • `v3.0.0`)

- **Ambiente Power Platform / Dynamics 365 (`LabCE DEV`):** https://labce.crm2.dynamics.com/
- **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, `atos_fitgapnativo_b8f42`):** https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/1071800b-b4ee-4c21-9c6b-c3ef8b1128eb?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Canvas App Complementar (`Dynamics FitGap Studio - Canvas`, `atos_canvasapp_ed7e5`):** https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/8b3ab047-29f7-4294-8761-39a5ef90b36a?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Model-Driven App (`FitGap Admin`):** https://labce.crm2.dynamics.com/main.aspx?appid=f7817065-d8ee-f111-84ea-e4fade0364bc
- **FitGap Studio Web (`atos_FitGapStudio.html`):** https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html

---

## Galeria Executiva da Entrega `v3.0.0`

| Tela | Destaque da Versão `3.0.0` |
|---|---|
| ![Hub Executivo da Carteira v3.0.0](../images/canvas-nativo-v300-hub-carteira.png) | **Hub Executivo da Carteira (`v3.0.0`)**: Navegação de topo sem barra lateral (`Meus Orçamentos`, `Funil Executivo`, `Assistente IA`), KPIs vivos calculados em lote e abertura direta de orçamentos como `VW Carros - FASE 1` (`3.691,0 h` • `R$ 639.148,59`). |
| ![Escopo e Gaveta Fit-Gap v3.0.0](../images/canvas-nativo-v300-fitgap-drawer.png) | **Jornada em 4 Etapas + Gaveta Fit-Gap (`580px`)**: Edição espaçosa de itens multilinha com prévia instantânea Otimista/Média/Pessimista e pílulas vivas de cenários sempre visíveis no cabeçalho. |
| ![Aprovação e Resumo Executivo v3.0.0](../images/canvas-nativo-v300-aprovacao-resumo.png) | **Aprovação & Resumo Executivo (`v3.0.0`)**: Governança comercial SDM/Cliente/Go-NoGo em 1 clique, download direto em Word (`.docx`) e quadros consolidados por atividade e por requisito. |
| ![Visão Geral Desktop](../images/desktop-visao-geral.png) | **Aplicativo Windows Desktop (`.NET 10`)**: Mesma identidade visual Semantix AI, motor `EstimationCalculator` idêntico ao centavo e intercâmbio JSON Schema v5. |
