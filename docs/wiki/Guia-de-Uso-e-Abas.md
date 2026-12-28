# Guia de Uso — Hub Executivo (6 Abas), Jornada em 4 Etapas e Edições Clássicas — Semantix | Estimatix (`v5.0`)

Na versão **`5.0`**, o **Canvas App 100% Nativo (`Semantix | Estimatix`, `atos_fitgapnativo_b8f42`)** entrega **13 telas nativas em `1366 × 768`** sem sobreposição, combinando o **Hub Executivo de 6 Abas** (`Orçamentos`, `Funil`, `Assistente IA`, `Capacity & KPIs`, `Execução Pós-Go` e `Admin`) com o **Workspace Guiado em 4 Etapas** e vocabulário 100% executivo (`Salvar`, `Atualizar`, `Novo Orçamento`, `Exportar Word`).

Paralelamente, o **Aplicativo Windows Desktop (`.NET 10`)**, o **Studio Web / Model-Driven (`Semantix | Estimatix`)** e o **Canvas App complementar (`Semantix | Estimatix (Studio Web)`, `atos_canvasapp_ed7e5`)** preservam a navegação lateral clássica de `00` a `08` com `100%` de compatibilidade de dados e cálculos.

---

## Parte 1 — Experiência Executiva do Canvas App 100% Nativo (`v3.0.0`)

A aplicação divide-se em dois contextos claros: o **Hub Executivo da Carteira** (visão multi-orçamento) e o **Workspace Guiado em 4 Etapas** (foco total no orçamento aberto).

### 1. Hub Executivo da Carteira (`Meus Orçamentos | Funil Executivo | Assistente IA`)

![Hub Executivo da Carteira v3.0.0](../images/canvas-nativo-v300-hub-carteira.png)

- **`Meus Orçamentos` (`ScrPortfolio`)**:
  - **KPIs Instantâneos em Lote**: exibe o total de orçamentos, soma de horas médias e indicadores consolidados de toda a carteira imediatamente ao abrir ou clicar em **`Atualizar`**, sem exigir clique individual em cada linha.
  - **Busca Multicoluna e Filtro por Etapa**: pesquisa instantânea por código (`PRJ-DEMO-01`, `PRJ-DEMO-02`, etc.), título, cliente, SDM ou destinatário, com botão **`Limpar Filtros`**.
  - **Modal Dedicado `+ Novo Orçamento`**: abre uma janela limpa e centralizada para cadastrar código da proposta, nome do orçamento, cliente e data de início com o catálogo de perfis pré-configurado do ambiente.
- **`Funil Executivo` (`ScrLifecycle`)**:
  - Visão *master-detail* da carteira comercial: barras proporcionais por estágio à esquerda e cartões filtrados à direita com avanço rápido de etapa (`Revisão SDM`, `Enviar Cliente`, `Go`, `No-Go`).
- **`Assistente IA / Busca` (`ScrNaturalSearch`)**:
  - Pílulas de consulta em 1 clique (*Resumo do Funil*, *Aguardando Cliente*, *Perfis Cadastrados*, *Maiores Orçamentos*) e caixa de perguntas em português natural sobre toda a carteira.

---

### 2. Workspace do Orçamento — Jornada Guiada em 4 Etapas

Ao clicar em **`Abrir`** em qualquer orçamento da carteira, o cabeçalho passa a exibir:
- Botão **`← Orçamentos`** para retornar ao Hub;
- Identificação editável do projeto/cliente/código em *popover* rápido;
- **3 Pílulas Vivas de Cenários** (`Otimista`, `Média` em destaque e `Pessimista`) recalculadas a cada alteração;
- Ações globais diretas: **`Atualizar`**, **`Exportar Word`** e **`Salvar`**.

Logo abaixo do cabeçalho, o **Stepper Horizontal** conduz o usuário pelas **4 etapas do orçamento**:

#### Etapa `1. Escopo & Fit-Gap` (`ScrFitGap`)
![Escopo e Gaveta Fit-Gap v3.0.0](../images/canvas-nativo-v300-fitgap-drawer.png)

- **Chips Horizontais de Requisitos (`RQ-01`, `RQ-02`, ...)**: filtram instantaneamente a matriz Fit-Gap e permitem criar/editar requisitos sem sair da tela.
- **Gaveta Lateral Deslizante de `580px` (`+ Novo Item Fit-Gap` / `Editar`)**: substitui formulários espremidos por um painel lateral amplo com seletores de Requisito, Plataforma Dynamics 365 / Power Platform, Categoria, Complexidade, **Prévia Instantânea de Horas (`Otimista / Média / Pessimista`)** e campo de descrição multilinha espaçoso.

#### Etapa `2. Equipe & Premissas` (`ScrTeam` ↔ `ScrSettings`)
- Alternador superior direto entre **`Alocação da Equipe por RQ`** e **`Premissas, Perfis & Feriados`**:
  - **Alocação por Requisito**: define o perfil profissional e eventuais ajustes manuais (`HoursOverride`) nas 9 atividades de cada `RQ`.
  - **Premissas & Governança Matemática**: ajuste dos parâmetros financeiros configuráveis do projeto (`Segurança`, `Margem`, `Adicional`, `Impostos` e `Horas úteis/dia`), coeficientes das atividades derivadas, catálogo de perfis do ambiente, matriz de complexidade e calendário de feriados.

#### Etapa `3. Cronograma & Proposta` (`ScrSchedule` ↔ `ScrProposals`)
- Alternador superior direto entre **`Cronograma Gantt`** e **`Textos & Exportação Word`**:
  - **Cronograma Gantt**: exibe o período previsto, dias úteis e barras visuais por requisito/perfil respeitando fins de semana, feriados e capacidade paralela.
  - **Propostas & Download Direto Word (`.docx`)**: edição das 8 seções contratuais (`Objetivo`, `Escopo`, `Fora do Escopo`, `Premissas`, `Responsabilidades`, `Entregáveis`, `Riscos` e `Condições de Pagamento`) e botões dedicados para baixar imediatamente a **Proposta Técnica (`.docx`)** e a **Proposta Comercial (`.docx`)** via `atos_DocxExportBridge.html`.

#### Etapa `4. Aprovação & Resumo Executivo` (`ScrOverview`)
![Aprovação e Resumo Executivo v3.0.0](../images/canvas-nativo-v300-aprovacao-resumo.png)

- **Governança Comercial em 1 Clique**: barra interativa para transicionar entre `1. Em Estimativa`, `2. Em Revisão SDM`, `3. Enviada ao Cliente`, `4. Go` e `5. No-Go`, registrando datas, SDM responsável, destinatário no cliente e observações executivas.
- **3 Cartões Executivos (`Otimista`, `Média`, `Pessimista`)** + **Quadro de Esforço por Atividade** + **Quadro de Distribuição Direta por Requisito (`% Esforço`)**.

---

## Parte 2 — Correspondência com as 9 Abas nas Edições Desktop e Studio Web

Para equipes que operam simultaneamente no **Windows Desktop (`DynamicsFitGapStudio.exe`)** ou no **Studio Web (`atos_FitGapStudio.html`)**, cada aba corresponde diretamente às áreas do Hub e da Jornada em 4 Etapas:

| Aba no Desktop / Studio Web | Equivalente no Canvas App 100% Nativo (`v3.0.0`) |
|---|---|
| `00 Orçamentos` | Hub Executivo → **`Meus Orçamentos`** |
| `01 Visão geral` | Workspace → **`4. Aprovação & Resumo Executivo`** |
| `02 Fit-Gap` | Workspace → **`1. Escopo & Fit-Gap`** (+ Gaveta `580px`) |
| `03 Equipe por RQ` | Workspace → **`2. Equipe & Premissas`** (*Alocação por RQ*) |
| `04 Parâmetros` | Workspace → **`2. Equipe & Premissas`** (*Premissas, Perfis & Feriados*) |
| `05 Propostas` | Workspace → **`3. Cronograma & Proposta`** (*Textos & Exportação Word*) |
| `06 Cronograma` | Workspace → **`3. Cronograma & Proposta`** (*Cronograma Gantt*) |
| `07 Fluxo & Funil` | Hub Executivo → **`Funil Executivo`** + Faixa de Governança da Etapa 4 |
| `08 Busca Natural` | Hub Executivo → **`Assistente IA / Busca`** |
