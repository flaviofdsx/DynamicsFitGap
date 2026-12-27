# Especificação de Design — Segregação de Perfis (RBAC), Login Próprio, Parametrização Portável de Caixas de Correio, Validação Técnica, Cronômetro e Anexos (PO / No-Go)

**Data:** 2026-12-27  
**Escopo:** Aplicativo Canvas 100% Nativo (`Dynamics FitGap Studio — Nativo`, `atos_fitgapnativo_b8f42`) e Solução Microsoft Dataverse (`DynamicsFitGapStudio` v3.2.0 — 100% portável entre ambientes)  
**Domínio Tecnológico Fit-Gap:** Microsoft Dynamics 365 e Power Platform

---

## 1. Intenção e Motivação (O Porquê)

Na operação real de estimativas e propostas Dynamics 365 & Power Platform, múltiplos papéis atuam sobre o mesmo orçamento (mesmo quando acessam o navegador com uma conta compartilhada de ambiente), exigindo governança de ponta a ponta **e portabilidade total para exportação da solução a outros ambientes**:

1. **Project Managers (PM)** originam a demanda: cadastram a capa inicial do orçamento, anexam arquivos de suporte e apontam o responsável pela estimativa (selecionado dentre todos os usuários ativos que não sejam exclusivamente PM).
2. **Analistas de Estimativa** recebem notificação, elaboram os requisitos/itens Fit-Gap/equipe/cronograma e têm seu **nome e tempo líquido de elaboração** rastreados automaticamente até enviarem para validação.
3. **Arquitetos (`ARC06` e `ARC05`) e Especialistas (`AD05`)** recebem notificação na nova etapa **`Em Validação Técnica`**, podendo aprovar e enviar ao **SDM** (ou devolver para ajuste na estimativa).
4. **Service Delivery Manager (`SDM`)** conduz a revisão executiva, envio ao cliente e formalização de **`Go`** (gravando data/hora automaticamente e permitindo anexar a **PO — Pedido de Compra**) ou **`No-Go`** (gravando data/hora automaticamente e permitindo anexar **e-mail / comprovante**).
5. **Administradores (`ADMIN`)** gerenciam o cadastro de usuários (com múltiplos perfis por pessoa) **e parametrizam de forma genérica todas as caixas de correio, modo de disparo e URL base do ambiente**, permitindo exportar e importar a solução para qualquer outro ambiente sem alterar código.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- Exigir **login próprio na entrada do aplicativo** (`ScrLogin` com E-mail + Senha/PIN e fluxo de primeiro acesso caso o ambiente destino recém-importado ainda não tenha usuários cadastrados).
- Disponibilizar área completa de **Administração & Parametrização (`ScrAdminUsers`)** com 3 abas para o perfil `ADMIN`:
  1. **Usuários & Perfis**: cadastro, ativação/inativação, redefinição de senha e atribuição acumulativa de múltiplos perfis (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`).
  2. **Notificações Push, Contas Padrão & Ambiente (Portabilidade)**: configuração genérica de modo de Notificação Push (`Push Ativo` por padrão), responsável/e-mail padrão de SDM, contas adicionais de Arquitetura, webhook padrão do Google Chat (Fase 2) e URL base do ambiente.
  3. **Histórico & Auditoria de Notificações Push**: consulta em tempo real de todas as notificações push e decisões (`Aprovar` / `Rejeitar` + parecer + autor + data/hora) geradas nas etapas (`ATRIBUICAO_ESTIMATIVA`, `VALIDACAO_TECNICA`, `DEVOLUCAO_ESTIMATIVA`, `REVISAO_SDM`, `AGUARDANDO_DECISAO_CLIENTE`, `DECISAO_GO`, `DECISAO_NOGO`).
- Realizar **carga inicial (seed via script externo ao pacote `.zip`)** no ambiente atual reaproveitando todas as pessoas com nomes humanos existentes em `Perfis Profissionais` e cadastrando `fernando.guilhem@semantix.ai` como responsável inicial de `SDM` (mantendo o pacote da solução 100% genérico para exportação).
- Garantir que **todos os perfis possam visualizar qualquer orçamento**, aplicando regras de permissão nas ações de criação, edição e mudança de etapa.
- Rastrear automaticamente **quem elaborou a estimativa** e **quanto tempo líquido levou** em `Em Estimativa`.
- Inserir a etapa **`Em Validação Técnica`** entre **`Em Estimativa`** e **`Em Revisão SDM`**, restringindo o envio ao SDM apenas a validadores técnicos (`ARC06`/`ARC05`/`AD05`), `PM` e `ADMIN`.
- Gravar **automaticamente data/hora e autor** no momento do clique em **`Go`** ou **`No-Go`** (sem bloquear o clique), habilitando imediatamente o anexo de **PO (Pedido de Compra)** no `Go` e de **E-mail / Evidência** no `No-Go`.

### Não-Objetivos (Fase Atual)
- Disparo ativo no **Google Chat** (estrutura de campos e status `"Fase 2 - Pendente"` já pronta para a Fase 2).
- Alteração do aplicativo Windows Desktop `.NET 10`.

### Anti-Objetivos
- Expor qualquer um dos 5 subagentes da sessão (`especialista-ui-ux`, `especialista-power-platform`, `especialista-csharp`, `analista-testes-fitgap`, `key-user-fitgap`) na interface.
- Hardcodar endereços de e-mail, caixas de correio ou URLs de um único ambiente dentro das fórmulas sem parametrização administrativa.
- Usar `ShowColumns(...)` sobre tabelas Dataverse (que descarta nomes amigáveis em tempo de execução no Power Apps) ou exibir jargão técnico de banco (`"Dataverse"`, `"OData"`, `"atos_*"`).
- Expor tarifas horárias reais ou dados sensíveis em documentação pública (`README.md`, `docs/wiki/*.md`, `docs/images/*.png`).

---

## 3. Abordagens Avaliadas e Escolha

### Abordagem A — Tabelas Nativas + Parametrização Genérica de Caixas de Correio + Fila Auditável e Power Automate Portável *(Escolhida)*
- **Como funciona**: Cria tabelas leves no Dataverse (`Usuários FitGap`, `Parâmetros FitGap`, `Anexos do Orçamento` e `Notificações FitGap`), usa o controle nativo `attachments` do Power Apps para upload e o WebResource relativo/parametrizado `atos_DocxExportBridge.html` para download em 1 clique, e registra todos os disparos na tabela `Notificações FitGap`. O fluxo Power Automate da solução lê a tabela `Parâmetros FitGap` (respeitando a chave `Apenas Registrar na Fila` / `Homologação` / `Produção` e a caixa de correio configurada pelo Administrador) usando Connection Reference genérica da solução.
- **Vantagens**: 100% exportável para qualquer outro ambiente Dataverse; zero bloqueio por falta de caixa de correio no momento do teste; categorização exata entre anexos de *Apoio PM*, *PO (Go)* e *E-mail (No-Go)*.

### Abordagem B — Conector Outlook Direto nas Telas + Notas Genéricas (`annotation`) *(Descartada)*
- **Motivo do descarte**: Acopla o envio à caixa do usuário técnico logado no navegador, dificulta a parametrização centralizada pelo Administrador ao migrar de ambiente e mistura anexos de escopo com pedidos de compra.

---

## 4. Arquitetura de Dados Portável (Microsoft Dataverse)

### 4.1. Tabela `atos_usuariofitgap` (`Usuários FitGap`)
Todas as colunas principais em `StringType` (`nvarchar`) para leitura instantânea:
- `atos_usuariofitgapid` (`Uniqueidentifier`, PK — `"Usuário FitGap"`)
- `atos_nomecompleto` (`nvarchar(200)`, Primary Name — `"Nome completo"`)
- `atos_email` (`nvarchar(200)` — `"E-mail"`)
- `atos_nivelcargo` (`nvarchar(100)` — `"Nível / Cargo"`, ex.: `ARC06`, `ARC05`, `AD05`, `AD04`, `AD03`, `AD02`, `AD01`, `IN01`, `PM04`, `PM05`, `PM06`, `SDM`)
- `atos_perfisacesso` (`nvarchar(300)` — `"Perfis de acesso"`, múltiplos códigos separados por `;`, ex.: `ADMIN;ARQUITETO`, `PM`, `ANALISTA`, `ARQUITETO;ANALISTA`, `SDM`)
- `atos_senhaacesso` (`nvarchar(120)` — `"Senha de acesso"`)
- `atos_ativo` (`nvarchar(10)` — `"Ativo"`: `"Sim"` / `"Não"`)
- `atos_googlechatid` (`nvarchar(300)` — `"Identificador Google Chat"`, Fase 2)

### 4.2. Tabela `atos_parametrofitgap` (`Parâmetros FitGap`) — *Portabilidade entre Ambientes*
Registro único de configuração administrativa editável na aba **Caixas de Correio & Ambiente** (com valores iniciais genéricos caso a tabela esteja vazia após importação em novo ambiente):
- `atos_parametrofitgapid` (`Uniqueidentifier`, PK — `"Parâmetro FitGap"`)
- `atos_chaveconfiguracao` (`nvarchar(100)`, Primary Name — `"Chave de configuração"`, valor fixo `"GLOBAL"`)
- `atos_mododisparoemail` (`nvarchar(60)` — `"Modo de disparo de e-mail"`: `"FILA_APENAS"` [padrão inicial], `"HOMOLOGACAO"` ou `"PRODUCAO"`)
- `atos_caixacorreioaremetente` (`nvarchar(200)` — `"Caixa de correio remetente"`, endereço genérico do remetente/caixa compartilhada usado pelo fluxo ao enviar)
- `atos_caixacorreiohomologacao` (`nvarchar(200)` — `"Caixa de correio de homologação"`, destinatário único quando em modo `HOMOLOGACAO`)
- `atos_caixacorreiosdmpadrao` (`nvarchar(300)` — `"Caixa de correio SDM padrão"`, e-mail(s) padrão da etapa SDM caso não haja outro SDM selecionado no orçamento; populado no seed atual com `fernando.guilhem@semantix.ai`)
- `atos_nomesdmpadrao` (`nvarchar(200)` — `"Nome SDM padrão"`, populado no seed atual com `Fernando Guilhem`)
- `atos_caixacorreioarquitetura` (`nvarchar(300)` — `"Caixa adicional Validação Técnica"`, caixa/lista de distribuição opcional somada aos usuários `ARC06`/`ARC05`/`AD05`)
- `atos_dominioemailpadrao` (`nvarchar(120)` — `"Domínio de e-mail padrão"`, ex.: `@semantix.ai`, sugerido ao cadastrar novos usuários)
- `atos_urlbaseambiente` (`nvarchar(300)` — `"URL base do ambiente"`, ex.: `https://<org>.crm2.dynamics.com`, usada dinamicamente pela ponte de download `.docx` / `.xlsx` / anexos para funcionar em qualquer ambiente exportado!)
- `atos_webhookgooglechat` (`nvarchar(400)` — `"Webhook Google Chat (Fase 2)"`)

### 4.3. Tabela `atos_anexoorcamento` (`Anexos do Orçamento`)
- `atos_anexoorcamentoid` (`Uniqueidentifier`, PK — `"Anexo do Orçamento"`)
- `atos_nomearquivo` (`nvarchar(255)`, Primary Name — `"Nome do arquivo"`)
- `atos_categoriaanexo` (`nvarchar(100)` — `"Categoria do anexo"`: `"Apoio PM"`, `"PO (Go)"` ou `"E-mail (No-Go)"`)
- `atos_tamanho` (`decimal` — `"Tamanho (KB)"`)
- `atos_enviadopor` (`nvarchar(200)` — `"Enviado por"`)
- `atos_datahoraenvio` (`nvarchar(60)` — `"Data e hora do envio"`)
- `atos_conteudobase64` (`ntext`, `MaxLength = 1048576` — `"Conteúdo Base64"`)
- `atos_Projeto` (`Lookup` → `atos_projeto`, exclusão em cascata)

### 4.4. Tabela `atos_notificacaofitgap` (`Notificações FitGap` — *Notificações Push Acionáveis por Pessoa e Etapa*)
- `atos_notificacaofitgapid` (`Uniqueidentifier`, PK — `"Notificação FitGap"`)
- `atos_assunto` (`nvarchar(300)`, Primary Name — `"Assunto"`)
- `atos_evento` (`nvarchar(100)` — `"Evento"`: `ATRIBUICAO_ESTIMATIVA`, `VALIDACAO_TECNICA`, `DEVOLUCAO_ESTIMATIVA`, `REVISAO_SDM`, `AGUARDANDO_DECISAO_CLIENTE`, `DECISAO_GO`, `DECISAO_NOGO`)
- `atos_etapacorrespondente` (`nvarchar(100)` — `"Etapa correspondente"`, garante que o Push apareça **exclusivamente** enquanto o orçamento estiver nessa etapa)
- `atos_perfisalvo` (`nvarchar(200)` — `"Perfis alvo"`, ex.: `ANALISTA`, `ARQUITETO`, `SDM`, `PM;SDM`)
- `atos_requerdecisao` (`nvarchar(10)` — `"Requer decisão"`: `"Sim"` / `"Não"`)
- `atos_resumodecisao` (`nvarchar(2000)` — `"Resumo para decisão"`: Código, Orçamento, Cliente, PM Criador, Analista, Tempo Líquido, Validador Técnico, Requisitos/Itens Fit-Gap, Horas Otimista/Média/Pessimista, Valor Estimado, Margem % e Segurança %)
- `atos_caixaremetente` (`nvarchar(200)` — `"Caixa remetente configurada"`)
- `atos_destinatariosemail` (`nvarchar(1000)` — `"Destinatários efetivos (E-mail)"`)
- `atos_destinatariosoriginais` (`nvarchar(1000)` — `"Destinatários originais"`)
- `atos_destinatariosnomes` (`nvarchar(1000)` — `"Destinatários (Nomes)"`)
- `atos_mensagem` (`ntext`, `MaxLength = 100000` — `"Mensagem"`)
- `atos_statusemail` (`nvarchar(60)` — `"Status E-mail"` / Status da Notificação Push: `"Pendente"`, `"Aprovada"`, `"Rejeitada"`, `"Substituída"` ou `"Informativa"`)
- `atos_statuschat` (`nvarchar(60)` — `"Status Google Chat"`: `"Fase 2 - Pendente"`)
- `atos_disparadopor` (`nvarchar(200)` — `"Disparado por"`)
- `atos_datahoradisparo` (`nvarchar(60)` — `"Data e hora do disparo"`)
- `atos_respondidopor` (`nvarchar(200)` — `"Respondido por"`)
- `atos_datahoraresposta` (`nvarchar(60)` — `"Data e hora da resposta"`)
- `atos_parecerdecisao` (`nvarchar(1000)` — `"Parecer da decisão"`)
- `atos_Projeto` (`Lookup` → `atos_projeto`, exclusão em cascata)

**Central de Notificações Push Interativas no App**:
- Cada usuário autenticado recebe notificações push no cabeçalho (`Push (N)` + abertura automática ao entrar quando há pendências, com atualização silenciosa via `Timer`), filtradas **estritamente** para sua pessoa/perfil e etapa atual do orçamento, trazendo todos os KPIs para tomada de decisão e botões diretos **`✓ Aprovar`** e **`✕ Rejeitar`** com campo de parecer.

### 4.5. Colunas Nativas de Rastreamento em `atos_Projeto` (`Projetos`)
- `atos_criadopor` (`nvarchar(200)` — `"Criado por"`)
- `atos_responsavelestimativa` (`nvarchar(200)` — `"Responsável pela estimativa"`)
- `atos_emailresponsavel` (`nvarchar(200)` — `"E-mail do responsável"`)
- `atos_inicioestimativaem` (`nvarchar(60)` — `"Início do ciclo atual"`, ISO `yyyy-mm-ddThh:nn:ss`)
- `atos_fimestimativaem` (`nvarchar(60)` — `"Conclusão da estimativa em"`, ISO `yyyy-mm-ddThh:nn:ss`)
- `atos_tempoestimativamin` (`decimal` — `"Tempo de estimativa (min)"`, tempo líquido acumulado em minutos)
- `atos_validadopor` (`nvarchar(200)` — `"Validado tecnicamente por"`)
- `atos_datahoradecisao` (`nvarchar(60)` — `"Data e hora da decisão"`, preenchida automaticamente no clique em `Go` ou `No-Go`)
- `atos_decididopor` (`nvarchar(200)` — `"Decisão registrada por"`)

---

## 5. Regras de Negócio, Permissões e Transições Confirmadas

### 5.1. Matriz Acumulativa de Perfis
Um usuário pode acumular múltiplos perfis (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`):
- **Visualização universal**: **todos os perfis autenticados** visualizam qualquer orçamento da carteira, seus requisitos, cronograma, proposta, métricas e baixam seus anexos.
- **`ADMIN` (Administrador)**: acesso irrestrito a todas as ações, telas, transições de etapa, edição e à tela **`Administração & Caixas de Correio` (`ScrAdminUsers`)**.
- **`PM` (Project Manager)**: cria orçamentos (`+ Novo Orçamento`) apontando o **Responsável pela Estimativa** (lista com todos os usuários ativos que **não sejam exclusivamente `PM`** nem exclusivamente `SDM`) e anexando arquivos de **`Apoio PM`**; pode visualizar qualquer orçamento e avançar qualquer etapa.
- **`ANALISTA` (Analista de Estimativa)**: edita requisitos, itens Fit-Gap, equipe, parâmetros, proposta e cronograma enquanto o orçamento está em **`Em Estimativa`** e conclui a estimativa avançando para **`Em Validação Técnica`** (não pode enviar direto para SDM nem registrar Go/No-Go).
- **`ARQUITETO` (Validador Técnico — `ARC06`, `ARC05` e Especialistas `AD05`)**: recebe aviso ao entrar em **`Em Validação Técnica`**, valida tecnicamente e envia para **`Em Revisão SDM`** (ou usa **"Devolver para Estimativa"** com observação caso precise de ajuste pelo analista); também pode ver qualquer orçamento e avançar qualquer etapa.
- **`SDM` (Service Delivery Manager)**: recebe aviso em **`Em Revisão SDM`**, avança para **`Enviada ao Cliente`** e registra **`Go`** ou **`No-Go`**.

### 5.2. Regra do Cronômetro de Elaboração (`Tempo de Estimativa`)
- Quando o PM cria o orçamento (ou atribui/reatribui o responsável em `Em Estimativa`), grava `atos_inicioestimativaem = Now()`.
- Quando o orçamento avança de `Em Estimativa` → `Em Validação Técnica`, calcula os minutos decorridos nesse ciclo e **soma** ao acumulado `atos_tempoestimativamin`, gravando `atos_fimestimativaem = Now()` e confirmando `atos_responsavelestimativa`.
- Caso o validador técnico clique em **"Devolver para Estimativa"**, o orçamento retorna a `Em Estimativa` reiniciando `atos_inicioestimativaem = Now()` (assim o tempo em que ficou parado aguardando o Arquiteto **não penaliza** o tempo líquido do analista, somando apenas os ciclos reais de estimativa).

### 5.3. Regra de `Go` (PO) e `No-Go` (E-mail) Não-Bloqueante
- Ao clicar em **`5. Go`** ou **`6. No-Go`**:
  1. Grava **imediatamente** no banco a nova etapa (`Go` ou `No-Go`), **`Data e hora da decisão = Now()`** e **`Decisão registrada por = varCurrentUserName`** (sem bloquear a gravação).
  2. Registra na fila `Notificações FitGap` o evento `DECISAO_GO` ou `DECISAO_NOGO` destinado ao `Criado por (PM)`, ao `Responsável pela estimativa` e ao `Validado tecnicamente por`.
  3. Abre automaticamente a aba `Governança & Go/No-Go` destacando o painel correspondente para anexar os arquivos em seguida:
     - Em **`Go`**: painel **"Pedido de Compra do Cliente (PO)"** (`Categoria = "PO (Go)"`, exibindo badge `"PO Pendente"` enquanto não houver arquivo anexado e `"PO Anexada (N)"` assim que enviada).
     - Em **`No-Go`**: painel **"E-mail / Comprovante de No-Go"** (`Categoria = "E-mail (No-Go)"`) + campo de motivo/parecer.

### 5.4. Provisionamento Automático de Master Data em Novo Tenant vs. Carga Inicial (`Seed`) no `LabCE DEV`
- **Pacote Importável + Auto-Provisionamento de Master Data em Qualquer Novo Tenant**:
  - Ao final, serão gerados os pacotes importáveis da solução (`PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip` e `PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip`).
  - Sempre que o aplicativo for aberto em **qualquer novo tenant/ambiente** onde as tabelas básicas estejam vazias (`0` registros), o próprio motor nativo do aplicativo (`fxEnsureMasterDataInTenant`) provisionará **automaticamente** todos os **Master Data** necessários para criar e calcular um orçamento:
    1. **`Taxas de Complexidade`**: as 20 combinações oficiais de Categoria × Complexidade Fit-Gap.
    2. **`Perfis Profissionais`**: os 9 níveis oficiais de carreira `ARC` / `AD` / `PM`.
    3. **`Feriados`**: calendário base de feriados nacionais.
    4. **`Parâmetros FitGap`**: registro `GLOBAL` com modo inicial `FILA_APENAS` e caixas genéricas prontas para parametrização pelo Administrador.
    5. **`Usuários FitGap` (Bootstrap Inicial)**: caso `CountRows('Usuários FitGap') = 0`, cria automaticamente o Administrador/Arquiteto inicial **`Flavio Dantas`** (`flavio.dantas@semantix.ai`, cargo `ARC06`, perfis `ADMIN;ARQUITETO`) e o SDM inicial **`Fernando Guilhem`** (`fernando.guilhem@semantix.ai`, cargo `SDM`, perfil `SDM`), além de disponibilizar na aba `Caixas de Correio & Ambiente` o botão **`Inicializar / Restaurar Master Data Padrão`** para reexecução sob demanda em 1 clique.
- **Carga Inicial no `LabCE DEV`**: script dedicado popula `Usuários FitGap` com todas as **17 pessoas com nomes humanos** existentes em `Perfis Profissionais` — garantindo **`Flavio Dantas`** (`ARC06`) com e-mail exato **`flavio.dantas@semantix.ai`** e perfis **`ADMIN;ARQUITETO`**, `AD05` com `ARQUITETO;ANALISTA`, `PM04`/`PM05` com `PM`, demais analistas `AD01–AD04`/`IN01`/`Joao Pinheiro` com `ANALISTA` (e-mails editáveis no Admin e senha inicial `Semantix@2026`) — além de **`Fernando Guilhem` (`fernando.guilhem@semantix.ai`)** como **`SDM`**.
