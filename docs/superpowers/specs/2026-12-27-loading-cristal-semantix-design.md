# Design — Modal Animado "Cristal Semantix" e Faixa Dedicada de Nome do Projeto no Cabeçalho (v3.2.3)

**Data:** 2026-12-27  
**Escopo:** Evolução de UX transversal no `Dynamics FitGap Studio — Nativo` (`atos_fitgapnativo_b8f42`)

---

## 1. Intenção e Motivação
1. **Feedback visual ("Emotion") nas ações**: As "bolinhas" nativas no topo do navegador do Power Apps são discretas demais. Substituiremos essa percepção passiva pelo modal central **Cristal Semantix** com confirmação animada **`✓`**.
2. **Faixa dedicada no cabeçalho para o Nome do Projeto aberto**: Na barra superior atual, o nome do projeto disputava espaço em apenas `226px` (`Size = 9.5`), ficando pequeno e truncado em nomes reais. Criaremos uma **linha exclusiva de ponta a ponta no cabeçalho** dedicada à identificação do orçamento aberto.

## 2. Metas, Não-Metas e Anti-Metas
- **Metas:**
  - Exibir imediatamente um modal central bloqueante com o **Cristal Semantix + anéis orbitais ciano/roxo em movimento (`60 FPS` via SVG SMIL nativo)** e mensagem contextual durante qualquer gravação/sincronização relevante.
  - Transicionar automaticamente ao término da operação para o estado **Concluído (`✓` verde/ciano animado)** por `1,25s`, fechando sozinho (ou ao clique) mesmo quando a ação navega entre telas.
  - Manter `100%` controles nativos (`ParserErrorCount = 0`, `BindingErrorCount = 0`), zero `htmlViewer`/`<iframe>` e enquadramento estrito `1366 x 768`.
- **Não-Metas:**
  - Não exibir modal bloqueante em simples trocas de aba de leitura, filtros locais em memória ou abertura/fechamento de gavetas sem gravação no servidor.
- **Anti-Metas:**
  - Nunca deixar o modal preso em `"LOADING"` caso uma validação impeça o envio ou caso ocorra transição de tela.
  - Nunca exibir jargão técnico de banco de dados nas mensagens do modal.

## 3. Restrições Técnicas
- O Power Apps bloqueia `<iframe>` e scripts externos dentro do Canvas App; por isso, toda animação roda nativamente dentro de controles `image` usando `data:image/svg+xml;utf8,...` com tags SVG `<animate>` e `<animateTransform>` (`%23` no lugar de `#` para compatibilidade estrita com `.fx.yaml`).
- O container de overlay (`<prefix>_cntActionOverlay`) deve ser o último elemento filho de cada uma das 11 telas para ficar acima de qualquer modal/gaveta aberta.

## 4. Abordagens Avaliadas
1. **Opção A — Modal Central "Cristal Semantix" + Confirmação `✓` *(Escolhida pelo usuário)***: bloqueia cliques duplicados com fundo translúcido `#12042A`, exibe cristal/órbita animada + barra contínua durante a execução e celebra a conclusão com `✓` antes de recolher automaticamente.
2. **Opção B — Mascote / Avatar Expressivo IA**: maior descontração visual, mas menos sóbrio para reuniões executivas com clientes.
3. **Opção C — Cápsula Flutuante no Topo**: ocupa menos espaço, mas não protege contra cliques repetidos durante operações de rede mais longas (como upload de anexos ou criação de orçamento).
4. **Opção D — Híbrida (Modal + Cápsula)**: adiciona duas linguagens visuais distintas onde um único componente consistente resolve melhor.

## 5. Desenho Técnico Resumido

### 5.1 Cabeçalho em 3 Faixas com Linha Dedicada ao Projeto (`0..108px` em `shell.js`)
- **Faixa 1 — Barra de Comando e Cenários (`Y = 0, Height = 42`, `#12042A`)**: botão `← Orçamentos`, marca `Semantix | FitGap`, os 3 cartões de cenário (`Otimista`, `Média`, `Pessimista`), identificação do usuário/perfis, `Push`, `Modo Reunião`, `Atualizar`, `Exportar Word`, `Sair` e `Salvar`.
- **Faixa 2 — Linha Exclusiva do Projeto Aberto (`Y = 42, Height = 32`, `#25084A`)**:
  - Selo do código da proposta à esquerda (`S/C` ou código ativo em destaque ciano `#7FF0FF`).
  - **Nome completo do projeto aberto com `830px` livres de largura e fonte ampliada (`Size = 11.2`, negrito branco)** — quase `4x` mais espaço horizontal que os `226px` anteriores, eliminando truncamentos.
  - Cliente, etapa comercial atual e atalho `✎ Editar` à direita abrindo o popover de identificação (`Y = 74`).
- **Faixa 3 — Barra de Etapas da Jornada (`Y = 74, Height = 34`, `#FFFFFF`)**: navegação `1. Escopo & Fit-Gap` › `2. Equipe & Premissas` › `3. Cronograma & Proposta` › `4. Aprovação & Resumo Executivo` + status contextual, encerrando em `Y = 108` (preservando os containers de conteúdo em `Y = 112..754` dentro de `1366 x 768`).

### 5.2 Modal Animado "Cristal Semantix" + Confirmação `✓`
- **Variáveis globais de estado:**
  - `varActionModalPhase`: `""` (oculto) | `"LOADING"` | `"DONE"`
  - `varActionModalTitle`: título contextual em português durante o processamento
  - `varActionModalDoneTitle`: mensagem curta de confirmação na conclusão
  - `varActionDoneTick`: pulso booleano que dispara o `timer` nativo `<prefix>_tmrActionDone` (`Duration = 1250ms`) para encerrar automaticamente a fase `"DONE"`
- **Componentes reutilizáveis (`constants.js` + `shell.js`):**
  - `SEMANTIX_LOADING_ORBIT_SVG`, `SEMANTIX_SUCCESS_CHECK_SVG` e `SEMANTIX_SHIMMER_BAR_SVG` em `constants.js`.
  - `renderActionFeedbackOverlay(prefix)` e `renderActionDoneTimer(prefix)` injetados em `renderHubShell`, `renderWorkspaceShell` e `ScrLogin`.
  - Helper `fxWithActionFeedback(loadingTitleExpr, doneTitleExpr, innerFx)` em `engineFormulas.js` envolvendo as ações de gravação, criação, exclusão, anexos, recálculo, mudança de etapa, decisão de push e login/administração nas 11 telas.
