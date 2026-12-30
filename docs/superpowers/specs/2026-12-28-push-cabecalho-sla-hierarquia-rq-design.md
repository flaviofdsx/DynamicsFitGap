# Especificação de Design — Matriz Push Completa, Cabeçalhos Desafogados, SLA em Horas/Dias Úteis e Hierarquia Sequencial RQ / Cronograma (v4.1.0)

**Data:** 2026-12-28  
**Escopo:** Evolução funcional, visual e de governança no `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`), Dataverse (`DynamicsFitGapStudio`) e exportadores OpenXML.

---

## 1. Intenção e Motivação
1. **Rastreabilidade de comunicações Push por perfil e etapa**: Separar claramente notificações **acionáveis** (que exigem decisão *Aprovar / Rejeitar* com resumo executivo) de notificações **informativas** (ciência do andamento, sem botões de aprovação), garantindo que Analista, Arquiteto, PM e SDM recebam exatamente os avisos de cada marco do ciclo de vida do orçamento.
2. **Ergonomia visual nos cabeçalhos principais**: Eliminar o aperto visual na barra superior do Hub (`56px` com 10 controles e texto de usuário em `148px` / `7,2pt`) e do Espaço de Trabalho do Orçamento (`42px` com 11 controles colados a `4px`).
3. **Medição real do tempo em aberto até Go / No-Go**: Substituir o rótulo estático `"Em andamento"` pelo cálculo efetivo de **horas úteis** e **dias úteis** em que o orçamento permanece em aberto desde sua criação até a decisão comercial (**Go** ou **No-Go**), respeitando o calendário útil corporativo (`segunda a sexta`, exceto feriados, das `09h às 18h` descontando `1h` de almoço = **`8h/dia útil`**).
4. **Hierarquia sequencial `RQ-1` → `RQ-1.1, RQ-1.2...` com reposicionamento e reflexo direto no Cronograma**: Garantir que Requisitos (`RQ-1, RQ-2, RQ-3...`) e seus Itens Fit-Gap filhos (`RQ-1.1, RQ-1.2...`, `RQ-2.1, RQ-2.2...`) sigam numeração sequencial padronizada, possam ser reposicionados visualmente no grid e reflitam tanto a **sequência exata** quanto a **descrição do requisito/itens** no Cronograma Gantt.

---

## 2. Metas, Não-Metas e Anti-Metas
- **Metas:**
  - Implementar 100% da matriz passo a passo de mensagens Push (acionáveis vs. informativas) com controle individual de leitura por usuário destinatário.
  - Reestruturar os cabeçalhos do Hub e do Orçamento em faixas respiráveis, sem nenhum texto truncado em `7pt` e mantendo todo o layout estritamente dentro de `1366 x 768`.
  - Calcular horas úteis (`8h/dia útil`) e dias úteis em aberto até o carimbo de `Go` / `No-Go` (ou até `Now()` enquanto aberto).
  - Persistir ordem e código hierárquico dos Itens Fit-Gap (`RQ-N.M`), permitir reposicionamento visual (`⇅ Mover` → `Soltar aqui` + `↑ / ↓`) com renumeração automática e exibir a descrição do requisito/itens ordenada por `RQ-1, RQ-2, RQ-3...` no Cronograma Gantt.
- **Não-Metas:**
  - Não introduzir componentes externos PCF em React/TypeScript ou `htmlViewer` dentro do Canvas App Nativo.
  - Não disparar integração externa do Google Chat nesta fase (mantida como Fase 2).
- **Anti-Metas:**
  - Nunca exibir botões *Aprovar / Rejeitar* em mensagens informativas ou para o perfil PM na Central Push.
  - Nunca permitir que o clique de "Marcar como lida" de um destinatário apague o aviso informativo da fila dos demais destinatários da mesma transição.
  - Nunca exibir jargão técnico de banco de dados (`Dataverse`, `OData`, `atos_*`) na interface.

---

## 3. Restrições Técnicas
- **Portabilidade Multi-Tenant**: Todas as alterações de esquema (`atos_fitgapitem` e `atos_notificacaofitgap`, se aplicável) devem viajar integralmente dentro de `DynamicsFitGapStudio_unmanaged.zip` e `DynamicsFitGapStudio_managed.zip`.
- **Invariantes Power Fx Nativo (`PowerFxV1`)**:
  - Zero `htmlViewer`, zero cópia de registros preguiçosos (`ErrCopyDisallowedOnLazyRecord`), `App.OnStart` 100% estático (sem chamadas a tabelas) e zero `Set`/`Collect`/`Patch` aninhado indevidamente em expressões puras.
  - Todas as coordenadas `X + Width <= 1366` e `Y + Height <= 768` validadas por testes automatizados.
  - `atos_DocxExportBridge.html` estritamente `< 15.360` bytes e todos os WebResources `< 2,5 MB`.

---

## 4. Abordagens Avaliadas
1. **Abordagem A — 100% Controles Nativos ("Pegar & Soltar Aqui" + `↑ / ↓`) *(Adotada)***:
   - Combina o gesto visual em 2 cliques (`⇅ Mover` destaca o item/RQ de origem e exibe `Soltar aqui` em todas as posições de destino, inclusive permitindo mover um item entre requisitos diferentes) com setas rápidas `↑ / ↓`, renumerando `RQ-1, RQ-2...` e `RQ-1.1, RQ-1.2...` imediatamente no servidor e recalculando o Cronograma. Preserva 100% de portabilidade multi-tenant sem exigir habilitação administrativa de PCF.
2. **Abordagem B — Componente de Código PCF Externo (React/TypeScript)**:
   - Permitiria segurar o botão do mouse para arrastar fisicamente, mas exige ativação manual de *PCF for Canvas Apps* no Admin Center de cada tenant de destino e cria camada duplicada de estado fora do Power Fx. Descartada em favor da portabilidade plug-and-play.

---

## 5. Desenho Detalhado dos 4 Pilares

### 5.1 Pilar 1 — Alçadas Cumulativas por Perfil, Matriz Passo a Passo de Push e Central Push Bipartida

#### Alçadas de Ação por Perfil (Cumulativas)
Os perfis atribuídos a um usuário (`Perfis de acesso`, ex.: `PM;ARQUITETO`, `ADMIN;ARQUITETO`) **somam permissões**:
- **Analista (`ANALISTA`)**: edita itens/estimativas na fase `Em Estimativa` e envia para `Em Validação Técnica` (`varCanEditEstimate`, `varCanSendToTechVal`).
- **PM puro (`PM`)**: cria/duplica orçamentos e anexa arquivos de apoio (`varCanCreateBudget`), acompanha todas as fases via Push informativo (**sem poder aprovar Validação Técnica nem Revisão SDM**) e registra o retorno comercial final **`Go` (com PO) ou `No-Go` (com e-mail)** (`varCanDecideGoNoGo`).
- **Arquiteto (`ARQUITETO` ou cargo `ARC06` / `ARC05` / `AD05`)**: aprova ou devolve a fase **`Em Validação Técnica`** (`varCanApproveTechVal`), além de poder criar/editar estimativas.
- **SDM (`SDM`)**: aprova (avança para `Enviada ao Cliente`) ou rejeita/retorna a fase **`Em Revisão SDM`** (`varCanAdvanceSdm`) e registra o retorno final **`Go` / `No-Go`** (`varCanDecideGoNoGo`).
- **Administrador (`ADMIN`)**: acesso irrestrito a todas as etapas, cadastros e parâmetros.

#### Regras de Disparo por Evento
A tabela `atos_NotificacaoFitGap` armazena `'Requer decisão'` (`"Sim"` | `"Não"`), `'Perfis alvo'`, `'Destinatários efetivos (E-mail)'`, `'Destinatários originais'`, `'Resumo para decisão'` e `'Parecer da decisão'`. Ao mudar de etapa, apenas notificações com `'Requer decisão' = "Sim"` e `'Status E-mail' = "Pendente"` da etapa anterior são marcadas como `"Substituída"`, preservando os avisos informativos até que cada destinatário os marque como lidos.

| Marco / Evento | Destinatários **COM Decisão (`Aprovar / Rejeitar`)** | Destinatários **INFORMATIVOS (`Abrir Orçamento` + `Marcar como lida`)** |
|---|---|---|
| **1. Criação do Orçamento pelo PM** (`CRIACAO_ORCAMENTO`) | *(Nenhum)* | • **Analista alocado** (quando selecionado)<br>• **Arquitetos** (`ARQUITETO` / `ARC06` / `ARC05` / `AD05`) |
| **2. Alocação / Reatribuição de Analista** (`ATRIBUICAO_ESTIMATIVA`) | *(Nenhum)* | • **Analista alocado**<br>• **PMs ativos** |
| **3. Regressão / Retorno para `Em Estimativa`** (`REGRESSAO_ESTIMATIVA` — disparado quando Arquiteto devolve da Validação Técnica **ou** quando **SDM rejeita/retorna da Revisão SDM**, voltando direto para `Em Estimativa`) | *(Nenhum)* | • **Analista alocado** (com parecer da regressão para ajuste)<br>• **Arquitetos** (`ARQUITETO` / `ARC06` / `ARC05` / `AD05`)<br>• **Todos os usuários ativos com perfil `PM`** |
| **4. Envio para `Em Validação Técnica`** (`VALIDACAO_TECNICA`) | • **Arquitetos** (`ARQUITETO` / `ARC06` / `ARC05` / `AD05`) — inclui resumo completo para decisão | • **Usuários ativos com perfil `PM`** (informativo, sem poder de aprovação) |
| **5. Aprovação Técnica → `Em Revisão SDM`** (`REVISAO_SDM`) | • **SDM** (`SDM` / caixa SDM configurada) — inclui resumo completo para decisão | • **Arquitetos**<br>• **Usuários ativos com perfil `PM`** |
| **6. Aprovação SDM → `Enviada ao Cliente`** (`ENVIADA_CLIENTE`) | *(Nenhum — o retorno Go/No-Go é registrado por PM ou SDM quando o cliente responde)* | • **Arquitetos**<br>• **Usuários ativos com perfil `PM`** |
| **7. Registro de `Go` ou `No-Go`** (`DECISAO_GO` / `DECISAO_NOGO`) | *(Nenhum)* | • **Analista alocado**<br>• **Arquitetos**<br>• **Usuários ativos com perfil `PM`**<br>• **SDM** |

*(Observação de deduplicação: se o próprio usuário logado que executou a ação também pertencer a um grupo informativo — por exemplo, o PM acabou de criar o orçamento — não geramos alerta informativo redundante para o próprio autor do clique, evitando ruído desnecessário no sino dele.)*

#### Controle Individual de Leitura nos Informativos
- Em notificações informativas (`'Requer decisão' = "Não"` e `'Status E-mail' = "Informativa"`), múltiplos usuários podem ser destinatários do mesmo registro (ex.: PM + Analista + Arquitetos + SDM no Go/No-Go).
- O campo `'Respondido por'` (`atos_respondidopor`, `nvarchar(200)` — ampliado para `nvarchar(2000)` em `atos_NotificacaoFitGap/Entity.xml`) armazenará a lista delimitada por ponto e vírgula dos e-mails que já clicaram em **`✓ Marcar como lida`** (ex.: `;flavio.dantas@semantix.ai;fernando.guilhem@semantix.ai;`).
- Assim, `colMyPendingPushes` exibe para o usuário logado (`varCurrentUserEmail`):
  1. Todas as notificações **Acionáveis** (`Status = "Pendente"` e `RequerDecisao = "Sim"` e `CurrentProjectStage = EtapaCorrespondente`) destinadas ao seu e-mail/perfil; **e**
  2. Todas as notificações **Informativas** (`Status = "Informativa"` e `RequerDecisao = "Não"`) cujo e-mail ou perfil alvo inclua o usuário logado **e** nas quais `(";" & Lower(Trim(varCurrentUserEmail)) & ";")` ainda **não** esteja contido em `RespondedBy`!
- Na UI da Central Push (`renderPushCenterModal`):
  - Se `ThisItem.RequerDecisao = "Sim"`: exibe badge **`DECISÃO PENDENTE`**, resumo executivo, botões **`Abrir Orçamento`**, **`✓ Aprovar`** e **`✕ Rejeitar`**.
  - Se `ThisItem.RequerDecisao <> "Sim"`: exibe badge ciano/azul **`INFORMATIVO`**, oculta `✓ Aprovar` e `✕ Rejeitar`, e exibe **`Abrir Orçamento`** + **`✓ Marcar como lida`** (além de um botão rápido no topo do modal **`Marcar informativos como lidos`**).

---

### 5.2 Pilar 2 — Cabeçalhos Principais Desafogados (`1366 x 768`)

#### A) Cabeçalho do Hub (`renderHubShell` — `ScrPortfolio`, `ScrLifecycle`, `ScrNaturalSearch`, `ScrAdminUsers`)
Substitui a barra única espremida de `56px` por **2 faixas organizadas (`Height total = 86px`)**:
- **Faixa 1 (`Y = 0, Height = 46`, `#12042A`) — Identidade, Navegação e Sessão**:
  - Logo Cristal (`X = 16, W = 30`) + Título `Semantix | FitGap Studio` (`X = 54, W = 196, Size = 11`).
  - Seletor das 4 abas do Hub (`X = 260, W = 524, H = 34`): `Meus Orçamentos`, `Funil Executivo`, `Assistente IA / Busca`, `Administração`.
  - Pílula ampla de Usuário e Perfis (`X = 798, W = 480, Size = 8.6`, alinhada à direita — mais de `3x` os `148px` atuais, sem truncamento!).
  - Botão `Sair` (`X = 1290, W = 60, H = 32`, com confirmação).
- **Faixa 2 (`Y = 46, Height = 40`, `#25084A`) — Status da Carteira e Ações Operacionais**:
  - Status contextual ao vivo (`X = 20, W = 740, Size = 8.4`, ciano/lilás claro).
  - Botões de ação espaçados com `10px` de respiro à direita:
    - `Push (N)` (`X = 774, W = 112, H = 30, Size = 8.2`)
    - `Modo Reunião` (`X = 896, W = 128, H = 30, Size = 8.2`)
    - `Atualizar` (`X = 1034, W = 108, H = 30, Size = 8.2`)
    - `+ Novo Orçamento` (`X = 1152, W = 194, H = 30, Size = 8.5`)
- Os containers de corpo das 4 telas do Hub são ajustados em `+28px` no eixo `Y` (ex.: em `ScrPortfolio`, KPIs em `Y = 96, H = 78`, barra de filtro em `Y = 182, H = 52`, tabela principal em `Y = 242, H = 512` → `242 + 512 = 754 <= 768`).

#### B) Cabeçalho do Espaço de Trabalho do Orçamento (`renderWorkspaceShell` — `ScrOverview`..`ScrSchedule`)
Mantém exatamente a altura total de **`108px` (`0..108px`)** para não deslocar nenhum pixel vertical das 6 telas de trabalho (`Y = 112..756`), mas redistribui os 11 controles da Faixa 1 entre as 3 faixas para eliminar todo aperto:
- **Faixa 1 (`Y = 0, Height = 40`, `#12042A`) — Navegação Global, Cenários e Sessão**:
  - `← Orçamentos` (`X = 14, W = 112, H = 30, Size = 8.2`).
  - Marca `Semantix | FitGap Studio` (`X = 136, W = 184, Size = 9.5`).
  - 3 Pílulas Executivas (`Otimista`, `Média`, `Pessimista`) com folga de `8px` (`X = 332..804`, larguras `148 / 160 / 148`, `H = 32`).
  - Identificação ampla do Usuário e Perfis (`X = 818, W = 462, Size = 8.4`, alinhada à direita — quase `4x` os `124px` atuais!).
  - Botão `Sair` (`X = 1290, W = 62, H = 30, Size = 8.2`, isolado das ações de salvar/exportar).
- **Faixa 2 (`Y = 40, Height = 34`, `#25084A`) — Linha do Projeto Aberto + Ações do Orçamento**:
  - Badge `Código da Proposta` (`X = 14, W = 124, H = 24, Size = 8`).
  - **Nome do Projeto Aberto** (`X = 146, W = 520, Size = 10.8`, negrito branco, clicável para editar metadados) + **Cliente & Etapa** (`X = 672, W = 216, Size = 8.2`, ciano) + ícone `✎` (`X = 892, W = 18`).
  - Barra de Ações do Orçamento à direita com `8px` de folga entre cada botão:
    - `Push (N)` (`X = 922, W = 82, H = 26, Size = 7.8`)
    - `Modo Reunião` (`X = 1012, W = 98, H = 26, Size = 7.8`)
    - `Atualizar` (`X = 1118, W = 74, H = 26, Size = 7.8`)
    - `Exportar Word` (`X = 1200, W = 90, H = 26, Size = 7.8`)
    - `Salvar` (`X = 1298, W = 56, H = 26, Size = 8.2`)
- **Faixa 3 (`Y = 74, Height = 34`, `#FFFFFF`) — Jornada em 4 Etapas + Status Contextual**:
  - Mantém os 4 passos (`1. Escopo & Fit-Gap` › `2. Equipe & Premissas` › `3. Cronograma & Proposta` › `4. Aprovação & Resumo Executivo`) e `lblWorkspaceStatus` (`X = 1026, W = 326`).

---

### 5.3 Pilar 3 — Contador de Tempo em Aberto até Go / No-Go (`8h/dia útil`, Seg–Sex, 09h–18h c/ 1h almoço, exceto Feriados)

#### Regra Matemática Exata
1. **Início da contagem (`OpenStartDt`)**:
   - Data/hora real de criação do orçamento: campo nativo `'Data de Criação'` (`createdon`) do registro em `Projetos` (ou, como fallback em registros legados/importados, `DateTimeValue(EstStartedIso)` ou `'Data de início'` às `09:00`). Persistimos também `CreatedAtIso` em `Governança comercial` na criação para leitura determinística.
2. **Fim da contagem (`OpenEndDt`)**:
   - Se `Stage in ["Go", "No-Go"]` e houver `DecisionTimestamp` (formato ISO `DecisionIso` salvo em `Governança comercial` + parser para `dd/mm/yyyy hh:nn` legado): congela exatamente em `DecisionEndDt`.
   - Caso contrário (qualquer etapa antes de `Go` / `No-Go`): usa **`Now()`** em tempo real.
3. **Cálculo das Horas Úteis (`8,0h/dia útil`)**:
   - Janela útil de cada dia útil (`Weekday(d, StartOfWeek.Monday) <= 5` e `d` não pertencente aos feriados ativos em `colProjHolidays` / `colNationalHolidaysSeed`):
     - Turno manhã: **`09:00` às `12:00`** (`180 min` = `3,0 h`).
     - Intervalo de almoço descontado: **`12:00` às `13:00`** (`0 min`).
     - Turno tarde: **`13:00` às `18:00`** (`300 min` = `5,0 h`).
     - Total máximo por dia útil completo: **`480 min` = `8,0 horas úteis`**.
   - Para qualquer par `(OpenStartDt, OpenEndDt)`:
     - Se `OpenEndDt <= OpenStartDt`, retorna `0,0 h úteis (0,0 d úteis)`.
     - Calcula-se os minutos úteis no dia inicial (interseção `[OpenStartTime, EndOfStartDay]` com `[09:00..12:00]` e `[13:00..18:00]`), soma `480 min` para cada dia útil intermediário completo (`DateAdd(startDay, k, Days)` excluindo sábados, domingos e feriados), e soma os minutos úteis no dia final (interseção `[09:00, OpenEndTime]` com `[09:00..12:00]` e `[13:00..18:00]`; quando `startDay = endDay`, calcula a interseção direta `[OpenStartTime, OpenEndTime]` com os dois turnos!).
   - Conversão para dias úteis equivalentes: `BizDays = Round(BizHours / 8, 1)`.
   - Rótulo exibido na UI (`OpenBusinessLabel`), **substituindo o antigo `"Tempo Líquido"` / `"Em andamento"`** na carteira (`ScrPortfolio`), na barra de governança (`ScrOverview`), nos resumos de Push e na Busca Natural (preservando os alertas `SLA / PRAZO` e a contagem de validade de 30 dias da proposta enviada ao cliente de forma independente):
     - Aberto: **`"18,5 h úteis (2,3 d úteis)"`**
     - Encerrado em Go/No-Go: **`"42,0 h úteis (5,3 d úteis) • Encerrado"`** (ou compacto `"42,0h úteis • 5,3d"` na coluna da tabela de carteira).
   - Nunca mais exibe `"Em andamento"`.

---

### 5.4 Pilar 4 — Numeração Hierárquica (`RQ-1` → `RQ-1.1, RQ-1.2...`), Reposicionamento Visual e Descrição/Ordem no Cronograma

#### A) Esquema e Padrão de Numeração
1. **Requisitos (`atos_Requisito`)**:
   - Escopo focado no **Canvas App Nativo (`atos_fitgapnativo_b8f42`)**, tabelas Dataverse e WebResources de exportação (`.docx` / `.xlsx`), mantendo leitura retrocompatível com códigos `RQ-01` legados.
   - Padrão de código sequencial automático: **`RQ-1`, `RQ-2`, `RQ-3`...** (`"RQ-" & Text(Pos)`), sincronizado com `Ordem = 1, 2, 3...` (campo de código na barra rápida passa a ser preenchido/renumerado automaticamente para evitar perda de códigos customizados ao reordenar).
   - Ao criar novo requisito, sugere automaticamente `"RQ-" & Text(CountRows(colProjReqs) + 1)`.
   - Ao reordenar ou excluir um requisito, normaliza `Ordem = 1..N` e atualiza `'Código RQ'` para `RQ-1..RQ-N` (atualizando também `colSavedAssignments` / `'Código RQ'` em `Estimativas de Atividade` para não perder nenhuma alocação de profissional ou override de horas!).
2. **Itens Fit-Gap (`atos_fitgapitem`)**:
   - Adição de 2 colunas em `PowerPlatform/DynamicsFitGapStudio/src/Entities/atos_fitgapitem/Entity.xml` e `generate-native-datasources.js`:
     - `atos_ordem` (`<Type>int</Type>`, DisplayName PT-BR: `"Ordem"`).
     - `atos_codigoitem` (`<Type>nvarchar</Type>`, `MaxLength = 50`, DisplayName PT-BR: `"Código do Item"`).
   - Dentro de cada requisito `RQ-k` (onde `k = Ordem` do requisito), seus itens filhos são ordenados por `ItemOrder` (`1..M`) e recebem automaticamente o código **`RQ-k.1`, `RQ-k.2`, `RQ-k.3`...** (ex.: `RQ-1.1, RQ-1.2, RQ-1.3` e `RQ-2.1, RQ-2.2, RQ-2.3`).
   - Para orçamentos já existentes na base cujos itens ainda não tenham `atos_ordem` / `atos_codigoitem` preenchidos, `fxRecalculateMemory` atribui automaticamente em memória `ItemCode = ReqCode & "." & Text(SeqInReq)` na ordem atual e grava na próxima ação de salvar/reordenar.

#### B) Reposicionamento Visual nas Duas Grids de `ScrFitGap` (`REQUISITOS` à esquerda e `ITENS FIT-GAP` à direita)
- **Grid da esquerda (`s02_galReqs` — `REQUISITOS`)**:
  - Exibe `RQ-1, RQ-2, RQ-3...` e disponibiliza tanto as setas rápidas **`↑ / ↓`** quanto o modo visual **`⇅` → `Soltar aqui`** (`varMovingReqId`).
  - **Recálculo em cascata na grid da direita**: ao reposicionar qualquer requisito na grid da esquerda (ex.: mover `RQ-3` para a 1ª posição), todos os requisitos são renumerados (`RQ-1..RQ-N`) e **todos os itens da grid da direita (`ITENS FIT-GAP`, mesmo em orçamentos grandes com 100+ itens) têm sua numeração `RQ-k.1, RQ-k.2...` recalculada automaticamente na hora** (derivando o prefixo diretamente do `RQ-k` atualizado sem exigir centenas de gravações individuais na rede), refletindo também nas estimativas e no Cronograma Gantt.
- **Grid da direita (`s02_galItems` — `ITENS FIT-GAP`)**:
  - O selo roxo de cada linha passa a exibir o código completo **`RQ-1.1`**, **`RQ-1.2`**, **`RQ-1.3`**, **`RQ-2.1`**... (`ThisItem.ItemCode`).
  - Cada linha da grid da direita passa a ter **`↑`**, **`↓`** e **`⇅` → `Soltar aqui`** (`varMovingItemId`):
    - Ao reposicionar qualquer item dentro do mesmo requisito (ex.: mover `RQ-1.5` para a 2ª posição), **todos os itens daquele requisito são renumerados sequencialmente (`RQ-1.1, RQ-1.2, RQ-1.3...`)**.
    - Ao soltar um item sobre uma linha de outro requisito (ex.: mover `RQ-1.4` para dentro de `RQ-2`), o item migra de requisito e **ambos os requisitos têm todos os seus itens renumerados (`RQ-1.1..` e `RQ-2.1..`)**, recalculando horas, atividades e Cronograma.
    - Barra orientativa no topo da grid enquanto `varMovingItemId` estiver ativo com botão **`Cancelar movimentação`**.

#### C) Reflexo Completo no Cronograma Gantt (`ScrSchedule`) e nas Exportações
1. **Ordenação Sequencial Estrita no Cronograma**:
   - Em `fxReloadProjectSchedule()` (`engineFormulas.js`), a ordenação de `colProjSchedule` passa a ter **`ReqOrder` como chave primária** e **`ActivityOrder` como chave secundária** (`SortByColumns( ..., "ReqOrder", SortOrder.Ascending, "ActivityOrder", SortOrder.Ascending )` — em Power Fx `Sort`, `ActivityOrder` interno e `ReqOrder` externo!), exibindo rigorosamente todas as atividades de **`RQ-1`**, seguidas de **`RQ-2`**, **`RQ-3`**...
   - Quando um requisito ou item Fit-Gap é reposicionado em `ScrFitGap`, `fxSaveCurrentProjectToDataverse` + atualização de `Requisitos.Ordem` disparam o `ScheduleRecalculationPlugin` no servidor e atualizam `colProjSchedule` para que a nova sequência reflita imediatamente na tela `Cronograma Gantt`.
2. **Descrição da Atividade do Requisito no Cronograma (`ScrSchedule`)**:
   - Cada registro em `colProjSchedule` passa a incluir `ReqTitle` e `ReqItemsSummary` (concatenação enxuta dos itens numerados daquele requisito, ex.: `"RQ-1.1 Regra comercial • RQ-1.2 Aprovação"`).
   - Em `s06_galSchedule` (`TemplateSize` ampliado de `48` para `58`), a coluna `ATIVIDADE / ESCOPO DO REQUISITO` (`Width = 280`) exibe em duas linhas nítidas:
     - Linha 1 (`FontWeight.Bold`, `#12042A`): `ThisItem.ActivityName` (ex.: `Desenvolvimento`)
     - Linha 2 (`Size = 7.6`, `#5A179A`): `ThisItem.ReqTitle & If(!IsBlank(ThisItem.ReqItemsSummary), " — " & ThisItem.ReqItemsSummary, "")`
3. **Exportações Word (`.docx`) e Planilha (`.xlsx`)**:
   - `atos_FitGapEngine.js` e `atos_SemantixDocxExporter.js` passam a ordenar itens por `atos_ordem`, exibir o código hierárquico (`RQ-1.1`, `RQ-1.2`...) na tabela Fit-Gap das propostas e na aba `Fit-Gap` da planilha `.xlsx`, e alinhar a ordenação/descrição do Cronograma exportado (`(ReqOrder, ActivityOrder)` + título do requisito) com a tela `ScrSchedule`.

---

## 6. Decisões Técnicas Assumidas na Especificação (Sujeitas à Sua Revisão)
1. **Substituição direta do contador `"Em andamento"`**: o novo cálculo de horas/dias úteis em aberto até Go/No-Go (`8h/dia útil`, `09h–12h` + `13h–18h`, Seg–Sex exceto feriados) substitui o rótulo `"Em andamento"` na carteira, na tela de Aprovação, nos resumos de Push e na Busca Natural, mantendo independentes os semáforos `SLA / PRAZO` e a validade de 30 dias no cliente.
2. **Escopo focado no App Nativo + Dataverse + Exportadores `.docx`/`.xlsx`**: a numeração automática `RQ-1, RQ-2...` e `RQ-1.1, RQ-1.2...` (com código de RQ gerenciado automaticamente para não quebrar ao reordenar) e a descrição/ordenação do Cronograma aplicam-se ao `Dynamics FitGap Studio — Nativo`, às tabelas do Dataverse e aos documentos exportados (`.docx` e `.xlsx`), preservando leitura retrocompatível de projetos legados `RQ-01`.
3. **Leitura individual de Push informativo**: cada destinatário marca sua própria ciência (`✓ Marcar como lida`) sem apagar o aviso da fila dos outros destinatários.
