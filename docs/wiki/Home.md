# Wiki Oficial — Dynamics FitGap Studio | Semantix AI

Bem-vindo à documentação oficial do **Dynamics FitGap Studio**, plataforma unificada da **Semantix AI** para engenharia de estimativas **Fit-Gap**, cronograma executivo/Gantt, governança comercial de propostas (**SDM → Cliente → Go / No-Go**) e geração automática de propostas técnicas e comerciais em Microsoft Word (`.docx`) e PDF.

> **Domínio Tecnológico Fixo:** Toda análise e estimativa Fit-Gap da plataforma tem como alvo exclusivamente o ecossistema **Microsoft Dynamics 365 e Power Platform** (`Dynamics 365 Sales`, `Customer Service`, `Customer Insights / Marketing`, `Field Service`, `Microsoft Dataverse`, `Power Apps Model-Driven`, `Power Apps Canvas`, `Power Automate`, `Power Pages`, `Power BI` e `Copilot Studio`). Integrações legadas externas (SAP, Mainframe/DB2, sistemas satélites de terceiros) são tratadas no bloco **Fora do Escopo**, estimando-se apenas a camada Dynamics 365 / Power Platform.

---

## Sumário da Wiki

1. **[Guia de Uso e Navegação pelas 9 Abas](Guia-de-Uso-e-Abas.md)**
   - Seleção em lista de orçamentos (`00 Orçamentos`), visão executiva (`01 Visão geral`), formulário ergonômico de requisitos e itens (`02 Fit-Gap`), alocação por requisito (`03 Equipe por RQ`), parâmetros (`04 Parâmetros`), propostas (`05 Propostas`), cronograma (`06 Cronograma`), fluxo comercial (`07 Fluxo & Funil`) e perguntas aos dados (`08 Busca Natural`).
2. **[Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix](Metodologia-FitGap-e-Custos.md)**
   - Matriz de complexidade, coeficientes derivados, cálculo dos cenários **Otimista / Média / Pessimista**, arredondamento de meia hora, formação de preço e **Tabela Oficial de Custos de Profissionais (`ARC05`, `ARC06`, `AD02`..`AD05`, `PM04`..`PM06`)**.
3. **[Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil e Busca Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)**
   - Governança da proposta após a estimativa, rastreamento do **Service Delivery Manager (SDM)** e da **pessoa que recebe a proposta no cliente**, métricas de conversão do funil e exemplos de consultas em português.
4. **[Arquitetura Multicanal e Subagentes da Sessão](Arquitetura-e-Personas.md)**
   - Paridade entre **Windows Desktop (.NET 10)**, **Model-Driven App / Studio Web (`atos_FitGapStudio.html`)**, **Canvas App (`atos_canvasapp_ed7e5`)** e **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, `atos_fitgapnativo_b8f42`)**, modelo de dados Dataverse, Plug-in C# de servidor e atuação nos bastidores dos subagentes **Especialista Power Platform**, **Analista de Testes Fit-Gap** e **Key User** (fora da interface dos aplicativos).

---

## Ambientes e Endereços Oficiais (`LabCE DEV` • `v2.3.0`)

- **Organização Dataverse:** https://labce.crm2.dynamics.com/
- **Canvas App 100% Nativo (`Dynamics FitGap Studio — Nativo`, `atos_fitgapnativo_b8f42`):** https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/1071800b-b4ee-4c21-9c6b-c3ef8b1128eb?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **Canvas App (`Dynamics FitGap Studio - Canvas`, `atos_canvasapp_ed7e5`):** https://apps.powerapps.com/play/e/d91a66a7-015b-e0bc-8a8c-6211c3d46dea/a/8b3ab047-29f7-4294-8761-39a5ef90b36a?tenantId=6a984700-cf7d-4b24-a7c4-795b1b7f4da2
- **FitGap Studio Web (Workspace completo no Dataverse):** https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html
- **Model-Driven App (`FitGap Admin`):** https://labce.crm2.dynamics.com/main.aspx?appid=f7817065-d8ee-f111-84ea-e4fade0364bc

---

## Galeria Rápida da Plataforma (`v2.3.0`)

| Tela | Destaque |
|---|---|
| ![Visão Geral Canvas Nativo](../images/canvas-nativo-visao-geral.png) | **`01 Visão geral` (Canvas Nativo `v2.3.0`)**: Faixa interativa de **Fluxo Comercial** no topo, cartões Otimista/Média/Pessimista e galerias nativas com `% Esforço` e `Preço Est.` por RQ. |
| ![Cronograma Canvas Nativo](../images/canvas-nativo-cronograma.png) | **`06 Cronograma` (Canvas Nativo)**: Gantt 100% nativo integrado ao `ScheduleRecalculationPlugin` server-side no Dataverse. |
| ![Fluxo e Funil Canvas Nativo](../images/canvas-nativo-fluxo-funil.png) | **`07 Fluxo & Funil` (Canvas Nativo)**: Stepper comercial SDM/Cliente/Go-NoGo e funil executivo com barras proporcionais em tempo real. |
| ![Lista de Orçamentos](../images/orcamentos-lista.png) | **`00 Orçamentos`**: Lista limpa e pesquisável para seleção de orçamentos existentes com filtro por etapa comercial. |
| ![Formulário Amplo Fit-Gap](../images/fitgap-formulario-amplo.png) | **`02 Fit-Gap`**: Cadastro separado e espaçoso de **Novo Requisito** e **Novo Item Fit-Gap** com descrição multilinha. |
| ![Busca em Linguagem Natural](../images/busca-linguagem-natural.png) | **`08 Busca Natural`**: Respostas imediatas em português sobre funil, destinatários, datas, esforços e tarifas de profissionais. |
