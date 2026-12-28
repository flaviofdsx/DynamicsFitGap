# Arquitetura Power Platform, Governança RBAC (`v4.0.0`) e Guia de Instalação Multi-Tenant

O **Dynamics FitGap Studio — Nativo (`atos_fitgapnativo_b8f42`, `v4.0.0`)** opera `100%` sobre controles nativos Power Fx conectados às **12 tabelas corporativas (`atos_*`)** da solução **`DynamicsFitGapStudio` (`v4.0.0`)**, entregando login individual multiperfil, cabeçalho executivo em 3 faixas com linha dedicada ao projeto, feedback visual animado **Cristal Semantix**, alçada técnica de arquitetura, cronômetro líquido de estimativa, armazenamento binário nativo de documentos comprobatórios (`atos_arquivo`), notificações push acionáveis e instalação direta em qualquer tenant Microsoft Power Platform com carga automática de **Master Data** na primeira abertura.

> [!IMPORTANT]
> **Confidencialidade Comercial e Trabalhista:** Tarifas horárias, custos internos, margens, alíquotas tributárias, matrículas funcionais e nomes reais de clientes constituem segredo de negócio e são parametrizados exclusivamente dentro do ambiente corporativo autenticado, nunca no código-fonte público ou nesta documentação.

![Login RBAC Multiperfil, Validação Técnica, Push Acionável e Pacotes Multi-Tenant v3.2.0](../images/canvas-nativo-rbac-login-v320.png)

---

## 1. Modelo Corporativo de 12 Tabelas no Microsoft Dataverse (`v4.0.0`)

| Tabela (`LogicalName`) | Conjunto OData (`EntitySetName`) | Papel Funcional na Solução `v4.0.0` |
|---|---|---|
| `atos_projeto` | `atos_projetos` | Cabeçalho do orçamento, parâmetros financeiros restritos, etapa comercial (`atos_etapacomercial`), responsável pela estimativa, cronômetro líquido (`atos_tempoestimativamin`), validador técnico (`atos_validadopor`) e registro de decisão Go/No-Go. |
| `atos_requisito` | `atos_requisitos` | Requisitos funcionais (`RQ-01`, `RQ-02`, ...) do escopo em Microsoft Dynamics 365 & Power Platform. |
| `atos_fitgapitem` | `atos_fitgapitems` | Itens da matriz Fit-Gap por plataforma Dynamics 365 / Power Platform, categoria, complexidade e horas medidas opcionais. |
| `atos_estimativadeatividade` | `atos_estimativadeatividades` | Alocação de perfis profissionais e eventuais sobrescritas de horas nas 9 atividades de cada requisito. |
| `atos_perfilprofissional` | `atos_perfilprofissionals` | Catálogo corporativo parametrizável de perfis e faixas profissionais (`ARC`, `AD`, `IN`, `PM`). |
| `atos_taxadecomplexidade` | `atos_taxadecomplexidades` | Matriz global Categoria × Complexidade com faixas de esforço Otimista e Pessimista. |
| `atos_feriado` | `atos_feriados` | Calendário corporativo e nacional descontado automaticamente pelo motor de cronograma Gantt. |
| `atos_itemdecronograma` | `atos_itemdecronogramas` | Tarefas agendadas e recalculadas server-side pelo Plug-in C# `ScheduleRecalculationPlugin`. |
| `atos_usuariofitgap` | `atos_usuariofitgaps` | Diretório próprio do estúdio com credenciais individuais, nível/cargo (`ARC06`, `ARC05`, `AD05`, `AD01..AD04`, `IN01`, `PM04..PM06`, `SDM`) e perfis cumulativos (`ADMIN;ARQUITETO`, `PM`, `ANALISTA`, `SDM`). |
| `atos_parametrofitgap` | `atos_parametrofitgaps` | Parâmetros globais portáveis (`GLOBAL`), modo de disparo (`PUSH_ATIVO`, `PUSH_HOMOLOGACAO`, `FILA_APENAS`), conta SDM padrão, domínio corporativo e `URL Base do Ambiente`. |
| `atos_anexoorcamento` | `atos_anexoorcamentos` | Repositório categorizado de documentos do orçamento com coluna binária nativa `atos_arquivo` (`32 MB`): **`Apoio PM`**, **`PO (Go)`** e **`E-mail (No-Go)`** com download direto em 1 clique. |
| `atos_notificacaofitgap` | `atos_notificacaofitgaps` | Fila auditável de **Notificações Push Acionáveis** direcionadas por pessoa/perfil e vinculadas à etapa ativa do orçamento. |

---

## 2. Login Individual e Controle de Acesso Multiperfil (`RBAC`)

Na tela inicial **`ScrLogin`**, cada colaborador autentica-se com seu e-mail corporativo (`@semantix.ai`) e senha individual (com opção de **Alterar Minha Senha** em autoatendimento e seleção rápida na lista de usuários ativos). Na tela **`ScrAdminUsers`** (acessível por usuários `ADMIN`), um mesmo usuário pode acumular múltiplos perfis separados por ponto e vírgula (`;`):

| Perfil (`atos_perfisacesso`) | Alçadas Habilitadas no Aplicativo |
|---|---|
| **`ADMIN`** | Administração completa de usuários, redefinição de senhas, parâmetros globais portáveis entre ambientes, auditoria de notificações push e restauração de Master Data. |
| **`PM`** | Criação de novos orçamentos (`+ Novo Orçamento`), atribuição/reatribuição do analista responsável pela estimativa (restrito a perfis técnicos não-PM), upload de **`Apoio PM`** e registro de decisão comercial **`Go`** / **`No-Go`**. |
| **`ANALISTA`** | Elaboração completa do escopo Fit-Gap, alocação de equipe, premissas, cronograma e propostas enquanto o orçamento está **`Em Estimativa`**, envio para **`Em Validação Técnica`** e leitura/exportação (`.docx`, `.xlsx`, anexos) liberada em todas as etapas. |
| **`ARQUITETO`** | Alçada de **Validação Técnica** (habilitada para **`ARC06`**, **`ARC05`** e **`AD05`**): aprova tecnicamente avançando para **`Em Revisão SDM`** ou aciona **`Devolver para Estimativa`** com parecer técnico. |
| **`SDM`** | Revisão executiva de entrega (**`Em Revisão SDM` → `Enviada ao Cliente`**) e registro da decisão comercial **`Go`** / **`No-Go`** junto ao cliente. |

---

## 3. Fluxo Comercial de 6 Etapas, Cronômetro Líquido e Anexos Categorizados

```mermaid
flowchart LR
    E1["1. Em Estimativa"] -->|"Submeter (pausa timer)"| E2["2. Em Validação Técnica (ARC06 / ARC05 / AD05)"]
    E2 -->|"Devolver p/ Estimativa (acumula timer)"| E1
    E2 -->|"Aprovar Validação Técnica"| E3["3. Em Revisão SDM"]
    E3 -->|"Enviar ao Cliente"| E4["4. Enviada ao Cliente"]
    E4 -->|"Decisão Aprovada + PO (Go)"| E5["5. Go"]
    E4 -->|"Decisão Declinada + E-mail (No-Go)"| E6["6. No-Go"]
```

1. **Cronômetro Líquido de Estimativa (`atos_tempoestimativamin`)**:
   - Inicia automaticamente no cadastro do orçamento pelo `PM` (`atos_inicioestimativaem`).
   - Ao avançar de **`1. Em Estimativa`** para **`2. Em Validação Técnica`**, o sistema calcula e soma os minutos líquidos decorridos ao acumulado anterior e registra a data/hora de conclusão do ciclo (`atos_fimestimativaem`).
   - Caso a Arquitetura (`ARC06` / `ARC05` / `AD05`) clique em **`Devolver para Estimativa`** (ou rejeite pela Central Push), um novo ciclo `atos_inicioestimativaem` é aberto **sem jamais zerar os minutos já acumulados**, garantindo medição fiel do esforço real de pré-vendas.
2. **Trava de Edição por Etapa para Analista Puro**:
   - Quando o orçamento sai de **`Em Estimativa`**, usuários que possuem apenas perfil `ANALISTA` (sem alçada `ARC06`/`ARC05`/`AD05`/`PM`/`SDM`/`ADMIN`) têm os controles de edição bloqueados para preservar a integridade da revisão, mantendo `100%` de acesso de leitura e download de propostas Word (`.docx`), planilha (`.xlsx`) e anexos.
3. **Anexos Categorizados sem Bloqueio de Transição**:
   - **`Apoio PM`**: RFPs, memoriais e planilhas anexados na criação do orçamento (`ScrPortfolio`) ou no modal **`Anexos de Apoio`** da tela `ScrFitGap`, com download direto via `atos_DocxExportBridge.html?mode=attachment&attachmentId=<GUID>`.
   - **`PO (Go)`** e **`E-mail (No-Go)`**: a decisão comercial **`5. Go`** ou **`6. No-Go`** é registrada imediatamente sem travar a transição caso o documento formal chegue depois, exibindo selos claros (`PO Pendente` / `PO Anexada` e `E-mail Pendente` / `E-mail Anexado`) na aba de aprovação de `ScrOverview` para upload imediato ou posterior.

---

## 4. Notificações Push Acionáveis por Pessoa e Etapa

Em todas as 10 telas autenticadas do estúdio, o sino **`Push (N)`** exibe exclusivamente as notificações pendentes destinadas ao usuário logado (por e-mail direto ou perfil/cargo compatível) **cuja etapa vinculada ainda corresponda à etapa atual do orçamento**:

- **Resumo Executivo de Decisão no Card**: código, título, cliente, quantidade de requisitos e itens Fit-Gap, visão dos cenários (Otimista / Média / Pessimista), tempo líquido de estimativa e parecer/observações.
- **Ação Direta em 1 Clique (`✓ Aprovar` / `✕ Rejeitar`)**:
  - Em **`Em Validação Técnica` (`VALIDACAO_TECNICA`)**: **`✓ Aprovar`** grava `atos_validadopor`, avança o orçamento para **`Em Revisão SDM`** e notifica automaticamente o SDM; **`✕ Rejeitar`** devolve para **`Em Estimativa`** preservando o cronômetro líquido e notifica o analista responsável com o motivo técnico.
  - Em **`Em Revisão SDM` (`REVISAO_SDM`)**: **`✓ Aprovar`** avança para **`Enviada ao Cliente`**; **`✕ Rejeitar`** devolve para **`Em Validação Técnica`**.
  - Em **`Enviada ao Cliente` (`AGUARDANDO_DECISAO_CLIENTE`)**: **`✓ Aprovar`** registra **`Go`** e abre diretamente a aba de anexos para juntar a `PO (Go)`; **`✕ Rejeitar`** registra **`No-Go`** e abre a aba para anexar o `E-mail (No-Go)`.
- Ao fazer login com pendências ativas, a **Central Push** abre automaticamente, e qualquer mudança de etapa invalida (`Substituída`) pendências anteriores da mesma fase para evitar decisões duplicadas.

---

## 5. Guia de Instalação em Outro Tenant (`Multi-Tenant`)

A solução **`DynamicsFitGapStudio` (`v4.0.0`)** é distribuída em dois pacotes prontos para importação em `PowerPlatform/artifacts/`:

- **`DynamicsFitGapStudio_managed.zip`** (*Solução Gerenciada* — recomendada para ambientes de **Homologação / UAT** e **Produção** em novos tenants).
- **`DynamicsFitGapStudio_unmanaged.zip`** (*Solução Não Gerenciada* — indicada para ambientes de **Desenvolvimento / Customização**).

### Passo a Passo de Implantação em Novo Ambiente

1. **Importar o Pacote da Solução**:
   - No portal **Power Apps (`make.powerapps.com`)**, selecione o ambiente de destino → **Soluções** → **Importar solução** e envie `DynamicsFitGapStudio_managed.zip` (ou `DynamicsFitGapStudio_unmanaged.zip`).
   - Alternativamente, via **Power Platform CLI (`pac`)**:
     ```powershell
     pac auth create --environment https://<novo-ambiente>.crm2.dynamics.com/
     pac solution import --path PowerPlatform/artifacts/DynamicsFitGapStudio_managed.zip --publish-changes --force-overwrite --activate-plugins
     ```
2. **Carga Automática de Master Data na Primeira Abertura (`fxEnsureMasterDataInTenant`)**:
   - **Nenhuma carga manual de tabelas básicas é necessária para iniciar o uso!** Ao abrir o aplicativo **`Dynamics FitGap Studio — Nativo`** pela primeira vez em um tenant recém-provisionado, a rotina nativa **`fxEnsureMasterDataInTenant`** verifica cada tabela corporativa e semeia automaticamente, caso estejam vazias:
     - **`Taxas de Complexidade`** (`atos_taxadecomplexidades`): matriz padrão completa Categoria × Complexidade;
     - **`Perfis Profissionais`** (`atos_perfilprofissionals`): trilhas estruturais padrão configuráveis no ambiente;
     - **`Feriados`** (`atos_feriados`): calendário inicial de feriados nacionais;
     - **`Parâmetros FitGap`** (`atos_parametrofitgaps`): registro `GLOBAL` (`PUSH_ATIVO`, conta SDM padrão e domínio `@semantix.ai`);
     - **`Usuários FitGap`** (`atos_usuariofitgaps`): contas administrativas/executivas iniciais para primeiro acesso imediato.
   - A qualquer momento, um administrador também pode clicar em **`Inicializar / Restaurar Master Data Padrão`** na tela **`ScrAdminUsers`**.
3. **Configurar a `URL Base do Ambiente` (Portabilidade de Exportações `.docx`, `.xlsx` e Anexos)**:
   - Entre com perfil **`ADMIN`**, abra **`Admin / Usuários` (`ScrAdminUsers`) → `Parâmetros Globais`**, informe a URL raiz do novo ambiente (ex.: `https://<novo-ambiente>.crm2.dynamics.com`) em **`URL Base do Ambiente`** e clique em **`Salvar Parâmetros do Ambiente`**. Todos os downloads de propostas Word (`.docx`), planilhas (`.xlsx`) e anexos passam a apontar dinamicamente para o WebResource `atos_DocxExportBridge.html` do novo tenant.
4. **Carga Opcional em Lote de Usuários a partir do Catálogo de Perfis (`seed-rbac-users.js`)**:
   - Quando o catálogo `atos_perfilprofissionals` do ambiente já possuir colaboradores nominais cadastrados, execute opcionalmente o script portável (sem nenhum dado sensível fixo no código):
     ```powershell
     $env:DATAVERSE_URL = "https://<novo-ambiente>.crm2.dynamics.com"
     node PowerPlatform/scripts/seed-rbac-users.js
     ```
   - O script filtra apenas registros humanos (ignorando faixas genéricas de cargo e personas de engenharia), preserva senhas já alteradas pelos usuários e atualiza o registro `GLOBAL` em `Parâmetros FitGap`.
