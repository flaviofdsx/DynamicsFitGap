# Modal Animado "Cristal Semantix" & Faixa Dedicada do Projeto Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar o modal central animado "Cristal Semantix" com transição de conclusão (`✓` por `1,25s`) em todas as ações de gravação/sincronização e criar uma faixa horizontal exclusiva no cabeçalho para o nome completo do projeto aberto sem truncamentos.

**Architecture:** Centralizamos os SVGs animados SMIL (`SEMANTIX_LOADING_ORBIT_SVG`, `SEMANTIX_SUCCESS_CHECK_SVG`, `SEMANTIX_SHIMMER_BAR_SVG`) em `constants.js`, o helper reativo `fxWithActionFeedback(...)` em `engineFormulas.js`, e o cabeçalho de 3 faixas (`0..108px`) + overlay global `<prefix>_cntActionOverlay` + `<prefix>_tmrActionDone` em `shell.js` (e `ScrLogin`). Em seguida, envolvemos os gatilhos de gravação/sincronização nas telas sem afetar cliques puramente locais de leitura/filtro.

**Tech Stack:** Power Fx (`.fx.yaml` v0.30), SVG SMIL nativo em controles `image`, Node.js (`node:test`), Power Platform CLI (`pac canvas pack`, `pac solution pack`, `pac solution import`).

**Spec:** `docs/superpowers/specs/2026-12-27-loading-cristal-semantix-design.md`

## Global Constraints

- `100%` controles nativos do Power Apps (`ParserErrorCount = 0`, `BindingErrorCount = 0`), zero `htmlViewer` e zero `<iframe>`.
- Paleta oficial Semantix AI (`#12042A`, `#25084A`, `#5A179A`, `#7F35FD`, `#7FF0FF`, `#FBFAFD`).
- Enquadramento estrito dentro de `1366 x 768` em todas as `11` telas (`X + Width <= Parent.Width`, `Y + Height <= Parent.Height`).
- Zero jargão técnico de banco de dados (`Dataverse`, `OData`, `atos_*`, `OrgOwned`, `do Banco`) nas mensagens do modal ou do cabeçalho, e zero referências às 5 personas da sessão na UI.
- Commits sempre em português natural acompanhados de imagem ilustrativa em `docs/images/*.png` (sem dados confidenciais).

## Review Focus

1. **Bloqueio preso em validação falha (ex.: senha incorreta ou permissão negada):** se uma ação falhar na validação inicial ou no login (`!varIsAuthenticated`), `varActionModalPhase` deve voltar imediatamente para `""` (nunca permanecer em `"LOADING"` nem exibir falso `"DONE"`).
2. **Transição `"DONE"` ao navegar entre telas (ex.: `+ Criar Orçamento` em `ScrPortfolio -> ScrFitGap` ou `Login -> ScrPortfolio`):** o `OnVisible` da tela de destino deve limpar apenas um eventual `"LOADING"` órfão (`If(varActionModalPhase = "LOADING", Set(varActionModalPhase, ""))`), preservando `"DONE"` e rearmando `<prefix>_tmrActionDone` para fechar automaticamente após `1,25s`.
3. **Fechamento manual imediato na fase `"DONE"`:** clicar sobre o card ou botão de confirmação durante a fase `"DONE"` deve fechar o overlay na hora (`Set(varActionModalPhase, ""); Set(varActionDoneTick, false)`), sem obrigar o usuário a esperar `1,25s`.
4. **Geometria vertical das 6 telas de Workspace (`0..108px` vs `Y = 112`):** a soma das 3 faixas superiores (`_cntTopbar` `42px` + `_cntProjBanner` `32px` + `_cntStepperBar` `34px` = `108px`) não pode ultrapassar `Y = 108`, mantendo folga de `4px` acima de todos os containers de corpo (`Y = 112`) e preservando o popover `_cntProjMetaPopover` ancorado em `Y = 74` dentro de `768px`.
5. **Compatibilidade YAML com `#` em SVGs:** todos os SVGs inline em `.fx.yaml` devem ser emitidos via `"data:image/svg+xml;utf8," & EncodeUrl(...)` através de `yamlProp(...)` (bloco escalar `|-`) para não violar o validador de comentários `#` do `.fx.yaml`.

---

### Task 1: Infraestrutura do Modal "Cristal Semantix" e Cabeçalho de 3 Faixas com Linha Dedicada ao Projeto

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/constants.js`
- Modify: `PowerPlatform/scripts/native-canvas/engineFormulas.js`
- Modify: `PowerPlatform/scripts/native-canvas/shell.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenLogin.js`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Produces in `constants.js`:
  - `SEMANTIX_LOADING_ORBIT_SVG` (string SVG com `<animateTransform type='rotate'>` duplo em `#7FF0FF`/`#7F35FD` + diamante Semantix pulsando)
  - `SEMANTIX_SUCCESS_CHECK_SVG` (string SVG com círculo `#34D399` + check `#7FF0FF` animado)
  - `SEMANTIX_SHIMMER_BAR_SVG` (string SVG de barra luminosa contínua para a fase `"LOADING"`)
- Produces in `engineFormulas.js`:
  - `fxWithActionFeedback(loadingTitleExpr, doneTitleExpr, innerFx)` -> retorna bloco Power Fx que seta `varActionModalTitle`, `varActionModalDoneTitle`, `varActionDoneTick = false`, `varActionModalPhase = "LOADING"`, executa `innerFx`, e finaliza com `Set(varActionModalPhase, "DONE"); Set(varActionDoneTick, true)`.
- Produces in `shell.js`:
  - `renderActionDoneTimer(prefix)` (`<prefix>_tmrActionDone As timer`, `Duration: =1250`, `AutoStart: =Coalesce(varActionModalPhase = "DONE", false)`, `Start: =Coalesce(varActionModalPhase = "DONE" && varActionDoneTick, false)`, `OnTimerEnd: =Set(varActionModalPhase, ""); Set(varActionDoneTick, false)`).
  - `renderActionFeedbackOverlay(prefix)` (`<prefix>_cntActionOverlay` `1366x768`, `<prefix>_cntActionCard` `380x214`, `<prefix>_imgActionAnim`, `<prefix>_lblActionTitle`, `<prefix>_lblActionSub`, `<prefix>_imgActionBar`, `<prefix>_btnActionDismiss`), injetado como último controle em `renderHubShell`, `renderWorkspaceShell` e exportado para `ScrLogin`.
  - Faixa dedicada `<prefix>_cntProjBanner` (`X = 0, Y = 42, Width = 1366, Height = 32`) em `renderWorkspaceShell`, com `<prefix>_btnBannerCode` (`X = 16, Width = 136`), `<prefix>_lblTopProjTitle` (`X = 160, Width = 820, Height = 28, Size = 11.2`) e `<prefix>_lblTopProjMeta` + `<prefix>_icoEditProjMeta` à direita (`X = 988..1352`), movendo `<prefix>_cntStepperBar` para `Y = 74, Height = 34` (`74 + 34 = 108 <= 112`).

- [ ] **Step 1: Escrever o teste de regressão falhando (`RED`) em `PowerPlatform/tests/nativeCanvasApp.test.js`**
  Adicionar teste verificando:
  - Exportação de `SEMANTIX_LOADING_ORBIT_SVG`, `SEMANTIX_SUCCESS_CHECK_SVG`, `SEMANTIX_SHIMMER_BAR_SVG` e `fxWithActionFeedback`.
  - Presença de `<prefix>_tmrActionDone` e `<prefix>_cntActionOverlay` como último controle em todas as `11` telas (`s00`..`s10`), com preservação de `"DONE"` no `OnVisible` (Review Focus #2) e clique de fechamento imediato (Review Focus #3).
  - Presença de `<prefix>_cntProjBanner` (`Y = 42, Height = 32`) nas 6 telas de Workspace (`s01`..`s06`), `<prefix>_lblTopProjTitle` com `Width >= 800` e `Size >= 11`, e `<prefix>_cntStepperBar` terminando em `Y + Height <= 108` (Review Focus #4).

- [ ] **Step 2: Rodar o teste para confirmar `RED`**
  Run: `node --test --test-name-pattern="v3.2.3" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  Expected: FAIL (`SEMANTIX_LOADING_ORBIT_SVG` / `_cntProjBanner` ausentes).

- [ ] **Step 3: Implementar `constants.js`, `engineFormulas.js`, `shell.js` (incluindo topbar `Salvar`, `Atualizar` e Push `✓ Aprovar` / `✕ Rejeitar`) e `screenLogin.js` (limpando `varActionModalPhase = ""` se `!varIsAuthenticated`, Review Focus #1)**
  Regerar as 11 telas (`node PowerPlatform/scripts/build-native-canvas-app.js`) e empacotar `.msapp` (`pac canvas pack --overwrite`).

- [ ] **Step 4: Rodar o teste para confirmar `GREEN` parcial da infraestrutura**
  Run: `node --test e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  Expected: PASS com `ParserErrorCount = 0`, `BindingErrorCount = 0` e geometria `1366 x 768` intacta.

---

### Task 2: Cobertura Completa de Ações nas Telas, Empacotamento, Publicação no `LabCE DEV` e Commit

**Files:**
- Modify: `PowerPlatform/scripts/native-canvas/screenPortfolio.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenOverview.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenFitGap.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenTeam.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenSettings.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenProposals.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenSchedule.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenLifecycle.js`
- Modify: `PowerPlatform/scripts/native-canvas/screenAdminUsers.js`
- Modify: `PowerPlatform/DynamicsFitGapStudio/src/CanvasApps/atos_fitgapnativo_b8f42.meta.xml`
- Create: `docs/images/canvas-nativo-loading-header-v323.png`
- Test: `PowerPlatform/tests/nativeCanvasApp.test.js`

**Interfaces:**
- Consumes: `fxWithActionFeedback(loadingTitleExpr, doneTitleExpr, innerFx)` from `engineFormulas.js` (Task 1).

- [ ] **Step 1: Expandir o teste `v3.2.3` em `PowerPlatform/tests/nativeCanvasApp.test.js` (`RED`)**
  Exigir que os botões de ação mutável nas telas (`s00_btnConfirmNew`, `s01_btnSaveGov`, `s01_btnStage1..6`, `s01_btnSaveGoPo`, `s01_btnSaveNoGoEmail`, `s02_btnSaveReq`, `s02_btnSaveItem`, `s02_btnSaveSupportUpload`, `s03_btnRegenerate`, `s03_btnSaveRow`, `s04_btnSaveFin`, `s05_btnSaveProposal`, `s06_btnRecalcSchedule`, `s07_btnQuickAdvance`, `s10_btnSaveUser`, `s10_btnSaveParams`) acionem `varActionModalPhase` Somente após passarem pelas guardas de validação/RBAC (Review Focus #1).

- [ ] **Step 2: Rodar o teste para confirmar `RED`**
  Run: `node --test --test-name-pattern="v3.2.3" e:\AGravity\DynamicsFitGap\PowerPlatform\tests\nativeCanvasApp.test.js`
  Expected: FAIL nos botões ainda não envolvidos por `fxWithActionFeedback`.

- [ ] **Step 3: Envolver as ações mutáveis com `fxWithActionFeedback`, atualizar `<AppVersion>`, gerar `.msapp`, reempacotar os 2 `.zip` (`Unmanaged` e `Managed`) e gerar `docs/images/canvas-nativo-loading-header-v323.png`**

- [ ] **Step 4: Rodar a suíte completa de testes (`GREEN`)**
  Run: `$files = Get-ChildItem e:\AGravity\DynamicsFitGap\PowerPlatform\tests\*.test.js | Select-Object -ExpandProperty FullName; node --test $files`
  Expected: `100%` PASS (`0` falhas).

- [ ] **Step 5: Importar e publicar no `LabCE DEV` (`--publish-changes --force-overwrite --activate-plugins`) e realizar commit em português com a imagem ilustrativa**
