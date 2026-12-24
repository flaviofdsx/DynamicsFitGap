# Design: Lista de Orçamentos, Ergonomia Fit-Gap, Fluxo SDM/Cliente/Go-NoGo com Funil, Busca em Linguagem Natural e Tabela Oficial de Custos

- **Data:** 2026-12-24
- **Produto:** Dynamics FitGap Studio | Semantix AI
- **Plataformas Alvo (Paridade Completa):** Aplicativo Windows Desktop (`.NET 10` WinForms), Power Platform Studio Web / Model-Driven (`atos_FitGapStudio` + Dataverse `LabCE DEV`) e Power Apps Canvas (`Dynamics FitGap Studio (Canvas)`).

---

## 1. Intenção e Motivação (O "Porquê")

Hoje o **Dynamics FitGap Studio** calcula estimativas Fit-Gap, cronogramas e propostas Word (`.docx`), mas possui quatro lacunas operacionais apontadas pelo usuário:

1. **Seleção ruim de orçamentos existentes:** os projetos/orçamentos ficavam escondidos em um `<select>` apertado no topo (Studio Web), em botões soltos no cabeçalho (Canvas App) ou apenas via janela de arquivo (Windows), dificultando enxergar e selecionar a carteira existente.
2. **Campos pequenos na criação de Requisitos e Itens Fit-Gap:** no Canvas App, o cadastro de requisito e de item Fit-Gap dividia uma única linha de `34px`, deixando o campo de descrição do item com apenas `190px` em linha única e cortando os textos dos seletores (`Desenvolvim...`, `Muito Sim...`). No Studio Web, a célula de descrição também usava `<input>` de linha única.
3. **Falta de governança pós-estimativa e visão de funil:** após concluir a estimativa e proposta, ela segue para o **Service Delivery Manager (SDM)**, que envia ao **Cliente** (para um destinatário nominal no cliente) até o retorno de **Go** ou **No-Go**. É necessário registrar cada data/marco, o SDM, quem recebe no cliente e acompanhar toda a carteira em um **Dashboard de Funil**.
4. **Consulta rápida em linguagem natural e nova tabela salarial/custo:** gestores e Key Users precisam fazer perguntas diretas em português sobre os dados dos aplicativos (carteira, propostas, etapas, destinatários, requisitos, horas e tarifas) e utilizar os **9 perfis oficiais codificados (`ARC05`, `ARC06`, `AD05`, `AD04`, `AD03`, `AD02`, `PM04`, `PM05`, `PM06`)**.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- Substituir botões/combos improvisados de troca de projeto por uma **tela dedicada em lista/tabela (`00 Orçamentos`)** com busca, filtro por etapa e seleção em 1 clique nos 3 aplicativos.
- Ampliar os campos de criação e edição na aba **`02 Fit-Gap`** (duas faixas dedicadas com descrição `MultiLine` larga e seletores sem truncamento no Canvas App, `<textarea>` expansível no Studio Web e quebra automática de linha no Windows Desktop).
- Controlar o fluxo completo do orçamento (**Início da Estimativa -> Envio ao SDM -> Envio ao Cliente -> Resposta Go / No-Go**), registrando **SDM** e **Pessoa que recebe a proposta no Cliente** (nome, cargo/área e e-mail), com **Dashboard em Funil** consolidado (`07 Fluxo & Funil`).
- Oferecer uma tela **`08 Busca Natural`** capaz de responder instantaneamente perguntas em português sobre orçamentos, funil, valores, prazos, destinatários, requisitos e custos de perfis, sem exigir chave externa paga.
- Atualizar o catálogo oficial de perfis profissionais e tarifas/custos com os **9 códigos oficiais (`ARC05/06`, `AD02..05`, `PM04..06`)** no Windows, Studio Web/Dataverse, Canvas App e automação do Key User.

### Não-Objetivos
- Disparo automático de e-mails transacionais externos via SMTP/Exchange ao mudar de etapa (o foco é o registro, controle de datas/responsáveis e dashboard dentro do app).
- Dependência obrigatória de endpoint pago Azure OpenAI / Copilot Studio para a busca funcionar.

### Anti-Objetivos (O que caracterizaria falha)
- Continuar exibindo projetos existentes como botões soltos no topo do Canvas App.
- Cortar textos de `Categoria`, `Complexidade` ou espremer a descrição técnica do item Fit-Gap em caixinhas curtas de uma linha.
- Quebrar o cálculo de projetos históricos já salvos que possuam tarifas customizadas próprias (ex.: `AOD1922.26` mantém `Analista 1 PL = R$ 82,91` já gravado em seu JSON/Dataverse, enquanto todo novo projeto e o catálogo global passam a ofertar os 9 perfis oficiais `ARC/AD/PM`).

---

## 3. Restrições do Projeto

- **Domínio Tecnológico Fixo (`AGENTS.md`):** Fit-Gap sempre avalia **Microsoft Dynamics 365 e Power Platform**; mantêm-se as **3 personas oficiais** (`Especialista em Power Platform`, `Analista de Testes Fit-Gap` e `Key User`).
- **Identidade Visual Semantix AI:** `#12042A` (sidebar), `#25084A` (destaque escuro), `#5A179A` (roxo primário), `#7F35FD` (roxo vivo), `#7FF0FF` (ciano destaque) e `#FBFAFD` (fundo claro).
- **Limites Técnicos Power Platform:** cada WebResource `.js`/`.html` deve permanecer abaixo de `2,5 MB`; chamadas OData v9.2 usam `NavigationPropertyName` case-sensitive; o Canvas App (`1366 × 768`) é empacotado com `pac canvas pack` (`FormatVersion 0.30`).

---

## 4. Abordagens Avaliadas

1. **Opção A (Escolhida pelo usuário):** Tela dedicada **`00 Orçamentos`** em lista/tabela + formulário amplo em 2 blocos na **`02 Fit-Gap`** + tela **`07 Fluxo & Funil`** + tela **`08 Busca Natural`** com motor semântico local em português + atualização dos **9 perfis oficiais `ARC/AD/PM`** nos 3 aplicativos.
   - *Por que venceu:* resolve diretamente a queixa visual da lista de orçamentos com todas as colunas visíveis (código, cliente, etapa, destinatário, horas e valor) e entrega a busca em linguagem natural funcionando imediatamente sem custo/configuração de API externa.
2. **Opção B (Descartada):** Gaveta lateral retrátil para trocar orçamento + busca dependente de endpoint externo Copilot Studio / Azure OpenAI.
   - *Por que foi descartada:* gaveta estreita esconde colunas essenciais da carteira e conector externo cria bloqueio de credencial/licença.

---

## 5. Especificação Detalhada

### 5.1. Nova Tabela Oficial de Custos de Profissionais (9 Perfis)

Catálogo padrão (`Models.cs`, `atos_FitGapEngine.js`, `atos_perfilprofissional` no Dataverse e `App.fx.yaml` no Canvas App):

| Perfil Profissional | Código | Custo / Tarifa Hora (`R$`) |
|---|---|---:|
| `Junior AD02` | `AD02` | `R$ 44,15` |
| `Pleno AD03` | `AD03` | `R$ 65,32` |
| `Senior AD04` | `AD04` | `R$ 115,68` |
| `Especialista AD05` | `AD05` | `R$ 190,11` |
| `Arquiteto ARC05` | `ARC05` | `R$ 175,57` |
| `Arquiteto ARC06` | `ARC06` | `R$ 320,49` |
| `Gerente de Projetos Senior PM04` | `PM04` | `R$ 127,79` |
| `Gerente de Projetos Especialista PM05` | `PM05` | `R$ 190,11` |
| `Gerente de Projetos Padrao PM06` | `PM06` | `R$ 271,08` |

**Vínculo padrão das 9 atividades para novos orçamentos** *(decisão do construtor, ajustável por projeto na aba `03 Equipe por RQ` e `04 Parâmetros`)*:
- `Análise` (`35%`) → `Senior AD04` (`R$ 115,68`)
- `Funcional` (`0%`) → `Senior AD04` (`R$ 115,68`)
- `Arquitetura` (`20%`) → `Arquiteto ARC06` (`R$ 320,49`)
- `Desenvolvimento` (`0%`) → `Pleno AD03` (`R$ 65,32`)
- `Testes` (`20%`) → `Pleno AD03` (`R$ 65,32`)
- `Homologação` (`30%`) → `Senior AD04` (`R$ 115,68`)
- `Documentação` (`20%`) → `Pleno AD03` (`R$ 65,32`)
- `Gerenciamento do projeto` (`20%`) → `Gerente de Projetos Senior PM04` (`R$ 127,79`)
- `Instalação` (`0%`) → `Pleno AD03` (`R$ 65,32`)

*(Projetos salvos que já trazem perfis específicos próprios — como `Analista 1 PL` em planilhas legadas importadas pelo Key User — preservam seus valores salvos sem distorção).*

### 5.2. Modelo de Dados do Ciclo de Vida (`Lifecycle` no `ProjectDocument` e `atos_detalhesproposta`)

Bloco `Lifecycle` adicionado a `ProjectDocument` (C# e JS, retrocompatível com documentos existentes):
- `Stage`: `"Em Estimativa"` | `"Em Revisão SDM"` | `"Enviada ao Cliente"` | `"Go"` | `"No-Go"` (padrão: `"Em Estimativa"`)
- `EstimationStartedAt`: data `YYYY-MM-DD` (início da estimativa)
- `SentToSdmAt`: data opcional `YYYY-MM-DD` (envio ao SDM)
- `SdmName`: texto (nome/e-mail do Service Delivery Manager)
- `SentToClientAt`: data opcional `YYYY-MM-DD` (envio da proposta ao cliente)
- `ClientRecipientName`: texto (**pessoa no cliente que recebe a proposta**)
- `ClientRecipientRole`: texto (cargo/área do destinatário no cliente)
- `ClientRecipientEmail`: texto (e-mail do destinatário no cliente)
- `DecisionAt`: data opcional `YYYY-MM-DD` (data da resposta Go ou No-Go)
- `DecisionNotes`: texto (condições de aprovação ou motivo do No-Go)

No Dataverse, `Lifecycle` + resumo calculado (`cachedSummary`: `averageHours`, `estimatedPrice`, `requirementsCount`, `itemsCount`) são gravados dentro de `atos_detalhesproposta` em `atos_projeto`, permitindo que a tela **`00 Orçamentos`** e o **Funil** carreguem instantaneamente toda a carteira com uma única leitura em `atos_projeto`!

### 5.3. Navegação Lateral Unificada (8 Abas nos 3 Aplicativos)

- `00 Orçamentos` *(lista de seleção da carteira de projetos/orçamentos)*
- `01 Visão geral`
- `02 Fit-Gap` *(com formulário amplo corrigido)*
- `03 Equipe por RQ`
- `04 Parâmetros`
- `05 Propostas`
- `06 Cronograma`
- `07 Fluxo & Funil` *(ciclo SDM/Cliente/Go-NoGo + Dashboard em Funil)*
- `08 Busca Natural` *(perguntas em linguagem natural sobre a carteira e o projeto ativo)*

*(Nota de layout para o Canvas App `768px` de altura: os 9 botões `00..08` usam `Height = 36px` com `4px` de espaçamento vertical a partir de `Y = 158`, ocupando `356px` até `Y = 514`, mantendo folga confortável até o rodapé em `Y = 728`).*

### 5.4. Tela `00 Orçamentos` (Lista de Seleção)

- Remove da barra superior os botões soltos de projetos (`Projeto AOD1922.26`, `Exemplo Marketing`) e o `<select>` estreito, deixando no cabeçalho apenas um indicador limpo do orçamento ativo + ações do orçamento (`+ Novo Orçamento`, `Salvar`, `Abrir/Baixar JSON`, `Exportar técnica`, `Exportar comercial`).
- Na tela **`00 Orçamentos`**:
  - Barra de filtro: campo de busca textual (`Proposta, projeto, cliente, SDM ou destinatário...`) + filtro por etapa (`Todas`, `Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go`, `No-Go`) + botão `+ Novo Orçamento`.
  - Grade/lista de seleção com colunas claras:
    `Código` | `Projeto / Orçamento` | `Cliente` | `Etapa` (badge colorido) | `SDM` | `Destinatário no Cliente` | `Início Estimativa` | `Envio Cliente` | `Horas (Média)` | `Valor c/ Impostos` | `Abrir`.
  - No **Canvas App**, utiliza um `Gallery` nativo (`galPortfolio`) ligado à coleção `colPortfolio` (sincronizada com os orçamentos reais do Dataverse pelo script `key-user-publish-project.js` e atualizada em tempo real quando o usuário cria/edita um orçamento no Canvas), com botão `Abrir` em cada linha que carrega todos os requisitos, itens, tarifas, textos e dados de fluxo daquele orçamento e leva para `01 Visão geral`.
  - No **Studio Web**, consulta todos os registros ativos de `atos_projeto` no Dataverse.
  - No **Windows Desktop**, lista automaticamente todos os `.json` da pasta `Exemplos/` e da pasta de trabalho selecionada pelo usuário em um `DataGridView`, abrindo com duplo-clique ou botão `Abrir selecionado`.

### 5.5. Correção Ergonômica da Aba `02 Fit-Gap`

- **Canvas App (`Screen1.fx.yaml`):**
  - **Card 1 — Novo Requisito (`Height: 46px`):** `Código` (`110px`, fonte `10.5pt`) + `Nome do requisito` (`800px`, fonte `10.5pt`) + botão `+ Adicionar Requisito` (`154px`).
  - **Card 2 — Novo Item Fit-Gap (`Height: 118px`):**
    - Linha superior de metadados largos (zero texto cortado): `Requisito` (`125px`) + `Plataforma D365 / Power Platform` (`295px`) + `Categoria` (`230px`) + `Complexidade` (`240px`) + botão `+ Adicionar Item` (`166px`).
    - Linha inferior dedicada à descrição: caixa `MultiLine` com **`1070px` de largura × `60px` de altura** (`Size: 10.5`), permitindo redigir especificações completas com conforto visual.
- **Studio Web (`atos_FitGapStudio.html` / `.js`):** campo `Item / funcionalidade` passa de `<input>` simples para `<textarea class="cell-textarea">` (`min-height: 56px; min-width: 340px; line-height: 1.4`) e seletores de categoria/complexidade ganham largura mínima garantida.
- **Windows Desktop (`MainForm.cs`):** coluna de descrição do item Fit-Gap com `WrapMode = DataGridViewTriState.True` e `AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells`, além de larguras mínimas ampliadas para Categoria, Complexidade e Plataforma.

### 5.6. Tela `07 Fluxo & Funil`

1. **Bloco Superior — Linha do Tempo e Controle do Orçamento Ativo:**
   - Stepper visual clicável em 4 marcos:
     `1. Em Estimativa` → `2. Em Revisão SDM` → `3. Enviada ao Cliente` → `4. Resposta: Go / No-Go`.
   - Botões rápidos de transição (preenchem automaticamente a data de hoje quando vazia): `Enviar para SDM`, `Registrar Envio ao Cliente`, `Marcar GO ✅`, `Marcar NO-GO ❌`.
   - Campos estruturados:
     - `Início da Estimativa` (data)
     - `Service Delivery Manager (SDM)` (texto) + `Data Envio SDM` (data)
     - `Quem recebe no Cliente (Nome)` + `Cargo / Área` + `E-mail no Cliente` + `Data Envio ao Cliente`
     - `Data da Resposta (Go / No-Go)` + `Observações / Condições`
2. **Bloco Inferior — Dashboard em Funil da Carteira:**
   - 4 KPIs no topo: `Orçamentos na Carteira (Qtd / R$)`, `Com Cliente Aguardando Resposta (Qtd / R$)`, `Aprovados em GO (Qtd / R$)`, `Taxa de Conversão GO (%)`.
   - Gráfico visual de **Funil Horizontal em Barras Proporcionais** (cores Semantix + verde para `Go` e cinza/âmbar para `No-Go`), mostrando em cada etapa: quantidade de propostas, soma de horas médias, valor total estimado (`R$`) e `%` do pipeline.

### 5.7. Tela `08 Busca Natural` (Perguntas em Linguagem Natural)

- Campo amplo de pergunta em português (`Ex.: "Quais propostas foram enviadas ao cliente?", "Quem recebeu a proposta AOD1922.26?", "Qual o total em R$ no funil?", "Quais são os custos dos perfis Arquiteto e PM?", "Qual requisito tem mais horas?"`) + botões de perguntas sugeridas em 1 clique.
- **Motor Semântico Determinístico PT-BR** (`atos_NaturalSearch.js` compartilhado no Studio Web/testes, `NaturalSearchEngine.cs` no Windows Desktop e avaliador Power Fx reativo no Canvas App):
  - Normaliza acentos/caixa e interpreta intenções combinadas com filtros de cliente, código de proposta, etapa do funil, perfil profissional ou código `RQ`:
    1. **Funil & Etapas:** filtra e soma propostas por etapa (`estimativa`, `sdm`, `enviada / cliente`, `go / aprovado`, `no-go / perdido`, `funil / resumo geral`).
    2. **Destinatário, SDM & Datas:** responde quem recebeu cada proposta no cliente, qual SDM revisou, quando iniciou a estimativa, quando foi enviada ao cliente e quando teve resposta Go/No-Go.
    3. **Custos & Perfis Profissionais:** lista ou filtra a tabela de tarifas/custos (`ARC05`, `ARC06`, `AD02..AD05`, `PM04..PM06`, mais caro, mais barato, custo por atividade).
    4. **Requisitos, Esforço & Preço:** responde horas (otimista/média/pessimista), preços, requisito mais complexo/maior esforço e prazo do cronograma.

---

## 6. O Que Fica a Cargo do Construtor

- Detalhes finos de espaçamento CSS / coordenadas `X,Y` nos controles YAML desde que não haja sobreposição ou truncamento em `1366 × 768`.
- Organização modular do novo arquivo `atos_NaturalSearch.js` (bem abaixo do limite de `2,5 MB`) e inclusão no `Solution.xml` / `Customizations.xml` se criado como WebResource dedicado, ou integrado como módulo limpo dentro de `atos_FitGapEngine.js` / `atos_FitGapStudio.js` para evitar novos registros de WebResource na solução (preferível integrar em `atos_FitGapEngine.js` + `atos_FitGapStudio.js` mantendo cada arquivo `< 120 KB`).
- Atualização do script `PowerPlatform/scripts/key-user-publish-project.js` para popular `colPortfolio` no Canvas App com todos os orçamentos ativos do Dataverse e sincronizar os 9 perfis oficiais no `LabCE DEV`.
