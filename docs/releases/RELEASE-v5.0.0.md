# Semantix | Estimatix `v5.0.0` — Entrega Oficial Completa

A versão **`v5.0.0`** marca a consolidação oficial da plataforma corporativa **`Semantix | Estimatix`** para todo o ciclo de vida de projetos **Microsoft Dynamics 365 e Power Platform** — conectando **Pré-Vendas e Engenharia Fit-Gap**, **Governança Multiperfil (`RBAC`) com Central Push Bipartida**, **Planejamento Mensal de Capacity & Timesheet (`Código WBS`)**, **Execução Pós-Go por Requisito (`RQ`)** e **Integração Automática com o Azure DevOps Boards**.

---

## Portais Interativos de Apresentação e Treinamento (`HTML + JS` Autocontidos)

Ambos os arquivos abaixo são **100% autocontidos** (com CSS, JS e todas as **12 telas reais em alta definição do Canvas App Nativo** embutidas no próprio `.html`, funcionando offline ao compartilhar manualmente):

1. **Guia Operacional Passo a Passo (`SDM`, `PM`, `Arquiteto` e `Analista`)**:
   - `docs/apresentacoes/Guia-Operacional-Semantix-Estimatix-v5.0.html`
   - Inclui seletor interativo por perfil de acesso, jornada guiada das 12 telas do Canvas App Nativo com marcadores numerados clicáveis, zoom em tela cheia (`1366 × 768`), simulador da esteira comercial/Push e FAQ prático.
2. **Apresentação Executiva para a Diretoria (`Board Deck`)**:
   - `docs/apresentacoes/Apresentacao-Executiva-Diretoria-Semantix-Estimatix-v5.0.html`
   - Inclui modo duplo (`Apresentação em Slides 16:9` e `Dossiê Executivo / PDF`), comparativo Antes × Depois, os 6 pilares de ganho estratégico para a companhia, simulador interativo de ganhos operacionais anuais e vitrine completa do Canvas App Nativo.

---

## Principais Entregas da Versão `v5.0.0`

### 1. Rebranding Corporativo Unificado (`Semantix | Estimatix`) & Canvas App Nativo (`1366 × 768`)
- Identidade visual unificada **`Semantix | Estimatix`** nas **13 telas nativas (`1366 × 768` sem sobreposição)**, preservando compatibilidade integral de atualização sobre versões anteriores.
- Cabeçalho executivo em 6 módulos principais: **`Orçamentos`**, **`Funil`**, **`Assistente IA`**, **`Capacity & KPIs`**, **`Execução Pós-Go`** e **`Admin`**.

### 2. Governança Multiperfil (`RBAC`), Central Push Bipartida & SLA Útil (`8h/dia`)
- Perfis cumulativos (`ADMIN`, `PM`, `ANALISTA`, `ARQUITETO`, `SDM`) com autenticação individual e **`Modo Reunião`** para proteção imediata de valores comerciais em apresentações compartilhadas.
- **Central Push Bipartida**: separação clara entre **Decisões Acionáveis em 1 Clique (`✓ Aprovar` / `✕ Devolver`)** e **Avisos Informativos** com recibo individual de leitura por usuário.
- Cronômetro líquido de elaboração calculado exclusivamente em **horas comerciais úteis (`8h/dia útil`, segunda a sexta, descontando almoço e feriados)**.

### 3. Hierarquia `RQ-1` / `RQ-1.1` em Cascata & Exportadores Oficiais (`.docx` / `.xlsx`)
- Reordenação sequencial em cascata de Requisitos (`RQ-1`, `RQ-2`...) e Itens Fit-Gap (`RQ-1.1`, `RQ-1.2`...) com reflexo imediato no **Cronograma Gantt** e nos documentos exportados.
- Exportação oficial da **Proposta Técnica (`.docx`)**, **Proposta Comercial (`.docx` com Código da Proposta sincronizado na capa, rodapé e propriedades)** e **Memória de Cálculo (`.xlsx`)**.

### 4. Catálogos Restritos ao `Admin`, `Código WBS` & Exportação Mensal de Capacity / Timesheet (`.xlsx`)
- Gestão exclusiva de **`Perfis & Tarifas`** e **`Matriz de Complexidade`** dentro do módulo **`Admin`** (protegendo snapshots históricos de orçamentos aprovados).
- Registro do **`Código WBS`** por projeto aprovado em `Go` e botão **`Exportar Capacity (.xlsx)`** gerando planilha mensal em 3 abas (`1. Timesheet & WBS`, `2. Resumo Mensal Capacity`, `3. Férias & Ausências`) **100% livre de tarifas, custos ou margens**, pronta para distribuição mensal a toda a equipe.

### 5. Módulo `Execução Pós-Go` & Integração Direta com `Azure DevOps Boards`
- Trava pós-`Go` protegendo o escopo vendido (edição restrita a `PM`, `Arquiteto` e `Admin`), acompanhamento ponderado `% Concluído` por `RQ`, gestão de time nominal (com alerta de conflito de férias e sobrecarga `> 100%`) e Plano de Ação executivo.
- **Nova aba `4. Azure DevOps Board` + Parametrização Corporativa no `Admin`** (com `Token PAT` mascarado):
  - Suporte simultâneo aos **2 modelos de provisionamento**: **Projeto Existente** (criando sub-área e Board dedicado) e **Criar Novo Projeto** (`Team Project` completo);
  - Geração e sincronização idempotente da hierarquia **`Epic` (`[Código • WBS] Projeto`) → `Feature` (`RQ-1..N`) → `User Story` (`Item RQ-k.m`)** com horas técnicas proporcionais (`Effort` / `OriginalEstimate`), alocação nominal automática por e-mail, **criação garantida sem alocação quando o e-mail do profissional não é localizado**, marcação não-destrutiva `"Escopo Removido Estimatix"` e **zero dados financeiros (`R$`)**.

---

## Qualidade e Homologação Automatizada
- **`100/100`** testes automatizados Node.js aprovados (`0` falhas), incluindo auditoria recursiva de geometria `1366 × 768`, regras Power Fx, exportadores OpenXML e sincronização Azure DevOps.
- **`EXIT:0`** em `100%` dos autotestes do motor C# (`.NET 10`).
- **Política Estrita de Confidencialidade:** Zero custos horários, tarifas, margens, tokens ou dados sensíveis de clientes/colaboradores expostos na documentação, Wiki ou artefatos versionados.
