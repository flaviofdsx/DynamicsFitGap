"use strict";

/**
 * Shells de Largura Total Semantix AI (1366 x 768) — Abordagem A (v3.2.0):
 *   1. renderHubShell: Hub Executivo de Carteira (Meus Orçamentos, Funil Executivo, Assistente IA / Busca, Administração)
 *   2. renderWorkspaceShell: Área de Trabalho do Orçamento com Topbar Ao Vivo + Jornada Guiada em 4 Etapas
 *   3. Central de Notificações Push Acionáveis por Etapa + Polling Silencioso + Guard de Autenticação
 *
 * 100% controles nativos do Power Apps, zero barra lateral comprimida e zero jargão de banco.
 */

const {
    SCREEN_DEFINITIONS,
    SEMANTIX_LOGO_SVG,
    SEMANTIX_LOADING_ORBIT_SVG,
    SEMANTIX_SUCCESS_CHECK_SVG,
    SEMANTIX_SHIMMER_BAR_SVG,
    fxBridgeUrlExpr,
    fxCanEditActiveProjectExpr,
    indentLines,
    yamlProp
} = require("./constants");
const {
    fxWithActionFeedback,
    fxRefreshUsersAndParams,
    fxLogoutSession,
    fxMarkPushInfoAsRead,
    fxMarkAllInfoPushesAsRead,
    fxRefreshMyPushNotifications,
    fxRespondPushDecision,
    fxLoadProjectAndRecalc,
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxRefreshCapacityAndKpis,
    fxRefreshDeliveryWorkspace
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderHubNavButton(name, labelText, x, width, isActive, targetScreen, transition = "ScreenTransition.Fade", extraProps = "") {
    const fill = isActive ? "RGBA(127, 53, 253, 1)" : "RGBA(37, 8, 74, 1)";
    const color = isActive ? "RGBA(255, 255, 255, 1)" : "RGBA(218, 206, 248, 1)";
    const weight = isActive ? "FontWeight.Bold" : "FontWeight.Semibold";
    const extraBlock = extraProps ? `\n${extraProps}` : "";
    return `            ${name} As button:
                BorderThickness: =0
                Color: =${color}
                Fill: =${fill}
                FontWeight: =${weight}
                Height: =26
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Navigate(${targetScreen}, ${transition})
                PaddingBottom: =0
                PaddingLeft: =4
                PaddingRight: =4
                PaddingTop: =0
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.0
                Text: ="${labelText}"${extraBlock}
                Width: =${width}
                X: =${x}
                Y: =4`;
}

function renderPushPollingTimer(prefix) {
    const pollFx = `If(
    varIsAuthenticated && !varShowPushCenter,
    ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 4).trimStart()}
)`;
    return `    ${prefix}_tmrPushPoll As timer:
        AutoStart: =Coalesce(varIsAuthenticated, false)
        Duration: =20000
        Height: =1
${yamlProp("OnTimerEnd", pollFx, 8)}
        Repeat: =true
        Visible: =false
        Width: =1
        X: =0
        Y: =0`;
}

function renderActionDoneTimer(prefix) {
    return `    ${prefix}_tmrActionDone As timer:
        AutoStart: =Coalesce(varActionModalPhase = "DONE", false)
        Duration: =1250
        Height: =1
        OnTimerEnd: |-
            =Set(varActionModalPhase, ""); Set(varActionDoneTick, false)
        Start: =Coalesce(varActionModalPhase = "DONE" && varActionDoneTick, false)
        Visible: =false
        Width: =1
        X: =0
        Y: =0`;
}

function renderActionFeedbackOverlay(prefix) {
    const animImgFx = `If(varActionModalPhase = "DONE", "data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_SUCCESS_CHECK_SVG}"), "data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_LOADING_ORBIT_SVG}"))`;
    const shimmerImgFx = `"data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_SHIMMER_BAR_SVG}")`;
    const titleFx = `If(varActionModalPhase = "DONE", Coalesce(If(!IsBlank(Trim(varActionModalDoneTitle)), varActionModalDoneTitle, Blank()), "Operação concluída com sucesso!"), Coalesce(If(!IsBlank(Trim(varActionModalTitle)), varActionModalTitle, Blank()), "Processando alterações..."))`;

    return `    ${prefix}_cntActionOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.58)
        Height: =768
        Visible: =!IsBlank(varActionModalPhase)
        Width: =1366
        X: =0
        Y: =0

        ${prefix}_cntActionCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =If(varActionModalPhase = "DONE", RGBA(52, 211, 153, 1), RGBA(127, 240, 255, 1))
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =If(varActionModalPhase = "DONE", RGBA(18, 4, 42, 1), RGBA(37, 8, 74, 1))
            Height: =216
            Width: =388
            X: =489
            Y: =276

            ${prefix}_imgActionAnim As image:
                Height: =68
${yamlProp("Image", animImgFx, 16)}
                ImagePosition: =ImagePosition.Fit
                Width: =68
                X: =160
                Y: =18

            ${prefix}_lblActionTitle As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =10.5
${yamlProp("Text", titleFx, 16)}
                Width: =348
                X: =20
                Y: =94

            ${prefix}_lblActionSub As label:
                Align: =Align.Center
                Color: =If(varActionModalPhase = "DONE", RGBA(167, 243, 208, 1), RGBA(214, 198, 245, 1))
                FontWeight: =FontWeight.Semibold
                Height: =22
                Size: =8.2
                Text: =If(varActionModalPhase = "DONE", "Sincronização concluída sem pendências.", "Aguarde um instante enquanto processamos...")
                Width: =348
                X: =20
                Y: =126

            ${prefix}_imgActionBar As image:
                Height: =6
${yamlProp("Image", shimmerImgFx, 16)}
                ImagePosition: =ImagePosition.Stretch
                Visible: =varActionModalPhase = "LOADING"
                Width: =320
                X: =34
                Y: =160

            ${prefix}_btnActionDismiss As button:
                BorderColor: =RGBA(52, 211, 153, 1)
                BorderThickness: =1
                Color: =RGBA(127, 240, 255, 1)
                Fill: =RGBA(16, 185, 129, 0.22)
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(52, 211, 153, 1)
                OnSelect: =Set(varActionModalPhase, ""); Set(varActionDoneTick, false)
                RadiusBottomLeft: =14
                RadiusBottomRight: =14
                RadiusTopLeft: =14
                RadiusTopRight: =14
                Size: =8
                Text: ="✓ Concluído"
                Visible: =varActionModalPhase = "DONE"
                Width: =132
                X: =128
                Y: =172`;
}

function renderPushCenterModal(prefix) {
    const refreshPushFx = stripSemi(fxRefreshMyPushNotifications());
    const openProjFx = `Set(varProjGuidStr, ThisItem.ProjGuidStr);
${stripSemi(fxLoadProjectAndRecalc())};
Set(varShowPushCenter, false);
Navigate(ScrOverview, ScreenTransition.None)`;

    const markAllInfoFx = fxWithActionFeedback(
        "\"Marcando informativos como lidos...\"",
        "\"Informativos marcados como lidos!\"",
        stripSemi(fxMarkAllInfoPushesAsRead())
    );

    const markOneInfoFx = fxWithActionFeedback(
        "\"Marcando notificação como lida...\"",
        "\"Notificação marcada como lida!\"",
        stripSemi(fxMarkPushInfoAsRead("ThisItem"))
    );

    const approveFx = fxWithActionFeedback(
        "\"Registrando aprovação da etapa...\"",
        "\"Aprovação registrada com sucesso!\"",
        `${stripSemi(fxRespondPushDecision("ThisItem", true, `${prefix}_txtPushDecisionNote.Text`))};\nReset(${prefix}_txtPushDecisionNote)`
    );

    const rejectFx = fxWithActionFeedback(
        "\"Registrando devolução...\"",
        "\"Devolução registrada com sucesso!\"",
        `${stripSemi(fxRespondPushDecision("ThisItem", false, `${prefix}_txtPushDecisionNote.Text`))};\nReset(${prefix}_txtPushDecisionNote)`
    );

    return `    ${prefix}_cntPushCenterModal As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 53, 253, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(251, 250, 253, 1)
        Height: =660
        Visible: =Coalesce(varShowPushCenter, false)
        Width: =926
        X: =220
        Y: =68

        ${prefix}_rectPushHdr As rectangle:
            Fill: =RGBA(18, 4, 42, 1)
            Height: =48
            Width: =926
            X: =0
            Y: =0

        ${prefix}_lblPushHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =10.2
            Text: ="Central de Notificações Push (" & Text(CountRows(colMyPendingPushes)) & ")"
            Width: =496
            X: =18
            Y: =6

        ${prefix}_btnMarkAllInfoRead As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(224, 242, 254, 1)
            Fill: =RGBA(30, 58, 138, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", markAllInfoFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Limpar informativos"
            Visible: =CountRows(Filter(colMyPendingPushes, RequerDecisao <> "Sim")) > 0
            Width: =180
            X: =524
            Y: =9

        ${prefix}_btnRefreshPush As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(127, 240, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", refreshPushFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Atualizar"
            Width: =96
            X: =714
            Y: =9

        ${prefix}_btnClosePush As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varShowPushCenter, false)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Fechar"
            Width: =92
            X: =818
            Y: =9

        ${prefix}_lblPushSubtitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =20
            Size: =8.2
            Text: ="Decisões pendentes da sua alçada (Aprovar/Rejeitar) e avisos informativos não lidos do ciclo de vida."
            Width: =890
            X: =18
            Y: =54

        ${prefix}_txtPushDecisionNote As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(255, 255, 255, 1)
            Height: =36
            HintText: ="Parecer técnico/executivo ou motivo em caso de rejeição (enviado ao responsável)..."
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.8
            Width: =890
            X: =18
            Y: =78

        ${prefix}_lblPushEmpty As label:
            Align: =Align.Center
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =48
            Size: =10.5
            Text: ="Nenhuma decisão pendente para você neste momento."
            Visible: =CountRows(colMyPendingPushes) = 0
            Width: =890
            X: =18
            Y: =260

        ${prefix}_galMyPushes As gallery.galleryVertical:
            Height: =524
            Items: =colMyPendingPushes
            Layout: =Layout.Vertical
            ShowScrollbar: =true
            TemplatePadding: =6
            TemplateSize: =210
            Visible: =CountRows(colMyPendingPushes) > 0
            Width: =898
            X: =14
            Y: =122

            ${prefix}_rectPushCardBg As rectangle:
                BorderColor: =If(ThisItem.RequerDecisao = "Sim", RGBA(218, 206, 248, 1), RGBA(186, 230, 253, 1))
                BorderThickness: =1
                Fill: =RGBA(255, 255, 255, 1)
                Height: =202
                Width: =886
                X: =0
                Y: =0

            ${prefix}_rectPushCardAccent As rectangle:
                Fill: =If(ThisItem.RequerDecisao = "Sim", RGBA(127, 53, 253, 1), RGBA(2, 132, 199, 1))
                Height: =202
                Width: =5
                X: =0
                Y: =0

            ${prefix}_btnPushStageBadge As button:
                BorderThickness: =0
                Color: =If(ThisItem.RequerDecisao = "Sim", RGBA(127, 240, 255, 1), RGBA(224, 242, 254, 1))
                DisplayMode: =DisplayMode.View
                Fill: =If(ThisItem.RequerDecisao = "Sim", RGBA(37, 8, 74, 1), RGBA(30, 58, 138, 1))
                FontWeight: =FontWeight.Bold
                Height: =24
                RadiusBottomLeft: =12
                RadiusBottomRight: =12
                RadiusTopLeft: =12
                RadiusTopRight: =12
                Size: =7.4
                Text: =If(ThisItem.RequerDecisao = "Sim", "DECISÃO • " & ThisItem.StageName, "INFORMATIVO • " & ThisItem.StageName)
                Width: =246
                X: =14
                Y: =8

            ${prefix}_lblPushMeta As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =8
                Text: =ThisItem.EventCode & " • " & ThisItem.SentAt & " • Enviado por: " & ThisItem.SentBy
                Width: =604
                X: =268
                Y: =8

            ${prefix}_lblPushSubject As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.6
                Text: =ThisItem.Subject
                Width: =858
                X: =14
                Y: =34

            ${prefix}_lblPushSummary As label:
                Color: =RGBA(48, 34, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =96
                Size: =8
                Text: =If(!IsBlank(Trim(ThisItem.DecisionSummary)), ThisItem.DecisionSummary, ThisItem.MessageBody)
                Width: =858
                X: =14
                Y: =58

            ${prefix}_btnPushOpenProj As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openProjFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.4
                Text: ="Abrir Orçamento"
                Visible: =true
                Width: =168
                X: =14
                Y: =158

            ${prefix}_btnPushMarkRead As button:
                BorderColor: =RGBA(2, 132, 199, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(2, 132, 199, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(3, 105, 161, 1)
${yamlProp("OnSelect", markOneInfoFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.4
                Text: ="✓ Marcar como lida"
                Visible: =ThisItem.RequerDecisao <> "Sim"
                Width: =188
                X: =192
                Y: =158

            ${prefix}_btnPushApprove As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(16, 124, 65, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(13, 102, 53, 1)
${yamlProp("OnSelect", approveFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.6
                Text: ="✓ Aprovar"
                Visible: =ThisItem.RequerDecisao = "Sim"
                Width: =148
                X: =566
                Y: =158

            ${prefix}_btnPushReject As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(197, 48, 48, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(166, 36, 36, 1)
${yamlProp("OnSelect", rejectFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.6
                Text: ="✕ Rejeitar"
                Visible: =ThisItem.RequerDecisao = "Sim"
                Width: =148
                X: =724
                Y: =158`;
}

function renderLogoutConfirmModal(prefix, isWorkspace) {
    const confirmLogoutFx = `${stripSemi(fxLogoutSession())};\nNavigate(ScrLogin, ScreenTransition.None)`;
    const msgFx = isWorkspace
        ? `"Deseja realmente encerrar a sessão de " & Coalesce(varCurrentUserName, "usuário") & "? Certifique-se de ter salvo eventuais alterações do orçamento aberto antes de sair."`
        : `"Deseja realmente encerrar a sessão de " & Coalesce(varCurrentUserName, "usuário") & " e retornar para a tela de identificação?"`;

    return `    ${prefix}_cntLogoutConfirmOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.62)
        Height: =768
        Visible: =Coalesce(varShowLogoutConfirm, false)
        Width: =1366
        X: =0
        Y: =0

        ${prefix}_cntLogoutConfirmCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(37, 8, 74, 1)
            Height: =220
            Width: =440
            X: =463
            Y: =274

            ${prefix}_rectLogoutHdr As rectangle:
                Fill: =RGBA(248, 113, 113, 1)
                Height: =4
                Width: =440
                X: =0
                Y: =0

            ${prefix}_lblLogoutConfirmTitle As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =11.5
                Text: ="Confirmar saída da sessão?"
                Width: =392
                X: =24
                Y: =22

            ${prefix}_lblLogoutConfirmMsg As label:
                Align: =Align.Center
                Color: =RGBA(218, 206, 248, 1)
                FontWeight: =FontWeight.Semibold
                Height: =64
                Size: =8.6
${yamlProp("Text", msgFx, 16)}
                Width: =392
                X: =24
                Y: =56

            ${prefix}_btnCancelLogout As button:
                BorderColor: =RGBA(127, 240, 255, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowLogoutConfirm, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Continuar trabalhando"
                Width: =176
                X: =36
                Y: =152

            ${prefix}_btnConfirmLogout As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(197, 48, 48, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(166, 36, 36, 1)
${yamlProp("OnSelect", confirmLogoutFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Sim, sair agora"
                Width: =176
                X: =228
                Y: =152`;
}

function renderHubShell(screenPrefix, activeHubTab, options = {}) {
    const normalizedTab = String(activeHubTab || "PORTFOLIO").toUpperCase();
    const screenName = options.screenName || "ScrPortfolio";
    const bodyYaml = options.bodyYaml || "";
    const overlayYaml = options.overlayYaml || "";
    const logoSvgFormula = `"data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_LOGO_SVG}")`;

    const innerOnVisibleParts = [
        `If(varActionModalPhase = "LOADING", Set(varActionModalPhase, ""), varActionModalPhase = "DONE", Set(varActionDoneTick, false); Set(varActionDoneTick, true))`,
        "Set(varShowLogoutConfirm, false)"
    ];
    if (options.extraResetFx) innerOnVisibleParts.push(stripSemi(options.extraResetFx));
    if (options.extraOnVisibleFx) innerOnVisibleParts.push(stripSemi(options.extraOnVisibleFx));
    innerOnVisibleParts.push(stripSemi(fxRefreshMyPushNotifications()));
    const innerOnVisibleFx = innerOnVisibleParts.join(";\n");

    const roleGuardedFx = normalizedTab === "ADMIN"
        ? `If(\n    !varAuthIsAdmin,\n    Set(varStatus, "Acesso restrito ao perfil Administrador.");\n    Navigate(ScrPortfolio, ScreenTransition.None),\n${indentLines(innerOnVisibleFx, 4)}\n)`
        : (normalizedTab === "CAPACITY" || normalizedTab === "DELIVERY")
            ? `If(\n    !varCanAccessGovernanceAndDelivery,\n    Set(varStatus, "Acesso restrito a PMs, Arquitetos, Especialistas, SDMs e Administradores.");\n    Notify("Acesso restrito a PMs, Arquitetos, Especialistas, SDMs e Administradores.", NotificationType.Warning);\n    Navigate(ScrPortfolio, ScreenTransition.None),\n${indentLines(innerOnVisibleFx, 4)}\n)`
            : innerOnVisibleFx;

    const onVisibleFx = `If(\n    !varIsAuthenticated,\n    Navigate(ScrLogin, ScreenTransition.None),\n${indentLines(roleGuardedFx, 4)}\n)`;

    const rawHubRefreshFx = options.hubRefreshFx
        ? stripSemi(options.hubRefreshFx)
        : normalizedTab === "CAPACITY"
            ? stripSemi(fxRefreshCapacityAndKpis())
            : normalizedTab === "DELIVERY"
                ? `${stripSemi(fxRefreshCapacityAndKpis())};\nIf(\n    !IsBlank(varSelectedDeliveryProjId),\n${indentLines(stripSemi(fxRefreshDeliveryWorkspace("varSelectedDeliveryProjId")), 4)}\n)`
                : stripSemi(fxRefreshAllFromDataverse(screenPrefix, options.extraResetFx, false));
    const hubRefreshFx = fxWithActionFeedback(
        "\"Atualizando carteira de orçamentos...\"",
        "\"Carteira atualizada com sucesso!\"",
        rawHubRefreshFx
    );

    const hubNewBudgetFx = normalizedTab === "PORTFOLIO"
        ? [
            `If(\n    CountRows(colNonPmEstimators) = 0,\n${indentLines(stripSemi(fxRefreshUsersAndParams()), 4)}\n);`,
            "Set(varShowNewBudgetModal, true);",
            "Reset(s00_txtNewCode);",
            "Reset(s00_txtNewProjName);",
            "Reset(s00_txtNewClient);",
            "Reset(s00_dpRefDate);",
            "Reset(s00_ddNewEstimator);",
            "Reset(s00_attNewPmFiles)"
        ].join("\n")
        : [
            "Set(varShowNewBudgetModal, true);",
            "Navigate(ScrPortfolio, ScreenTransition.Fade)"
        ].join("\n");

    const pushBellToggleFx = `${stripSemi(fxRefreshMyPushNotifications())};\nSet(varShowPushCenter, !varShowPushCenter)`;
    const logoutActionFx = `Set(varShowPushCenter, false);\nSet(varShowLogoutConfirm, true)`;

    const navButtonsYaml = [
        renderHubNavButton(`${screenPrefix}_btnHubNavPortfolio`, "Orçamentos", 4, 104, normalizedTab === "PORTFOLIO", "ScrPortfolio", "ScreenTransition.Fade"),
        renderHubNavButton(`${screenPrefix}_btnHubNavFunnel`, "Funil", 112, 78, normalizedTab === "FUNNEL", "ScrLifecycle", "ScreenTransition.Fade"),
        renderHubNavButton(`${screenPrefix}_btnHubNavSearch`, "Assistente IA", 194, 106, normalizedTab === "SEARCH", "ScrNaturalSearch", "ScreenTransition.Fade"),
        renderHubNavButton(
            `${screenPrefix}_btnHubNavCapacity`,
            "Capacity & KPIs",
            304,
            122,
            normalizedTab === "CAPACITY",
            "ScrCapacityKpis",
            "ScreenTransition.None",
            "                Visible: =varCanAccessGovernanceAndDelivery"
        ),
        renderHubNavButton(
            `${screenPrefix}_btnHubNavDelivery`,
            "Execução Pós-Go",
            430,
            126,
            normalizedTab === "DELIVERY",
            "ScrDeliveryExec",
            "ScreenTransition.None",
            "                Visible: =varCanAccessGovernanceAndDelivery"
        ),
        renderHubNavButton(
            `${screenPrefix}_btnHubNavAdmin`,
            "Admin",
            560,
            108,
            normalizedTab === "ADMIN",
            "ScrAdminUsers",
            "ScreenTransition.None",
            "                Visible: =varAuthIsAdmin"
        )
    ].join("\n\n");

    return `${screenName} As screen:
    Fill: =RGBA(251, 250, 253, 1)
    LoadingSpinnerColor: =RGBA(90, 23, 154, 1)
${yamlProp("OnVisible", onVisibleFx, 4)}

${renderPushPollingTimer(screenPrefix)}

${renderActionDoneTimer(screenPrefix)}

    ${screenPrefix}_cntHubHeader As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 1)
        Height: =86
        Width: =1366
        X: =0
        Y: =0

        ${screenPrefix}_imgBrandLogo As image:
            Height: =30
${yamlProp("Image", logoSvgFormula, 12)}
            ImagePosition: =ImagePosition.Fit
            Width: =30
            X: =16
            Y: =8

        ${screenPrefix}_lblBrandTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =9.8
            Text: ="Semantix | FitGap Studio"
            Width: =176
            X: =54
            Y: =4

        ${screenPrefix}_lblBrandSub As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =6.8
            Text: ="DYNAMICS 365 & POWER PLATFORM"
            Width: =176
            X: =54
            Y: =24

        ${screenPrefix}_cntHubNav As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(90, 23, 154, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =674
            X: =238
            Y: =6

${navButtonsYaml}

        ${screenPrefix}_lblUserPill As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =8.6
            Text: =Coalesce(varCurrentUserName, "Usuário") & "  •  " & Substitute(Coalesce(If(IsBlank(Trim(varCurrentUserRoles)), Blank(), varCurrentUserRoles), varCurrentUserTier, ""), ";", " + ")
            Width: =358
            X: =920
            Y: =10

        ${screenPrefix}_btnLogout As button:
            BorderColor: =RGBA(248, 113, 113, 1)
            BorderThickness: =1
            Color: =RGBA(254, 202, 202, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(185, 28, 28, 1)
${yamlProp("OnSelect", logoutActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Sair"
            Width: =62
            X: =1288
            Y: =7

        ${screenPrefix}_rectHubActionBand As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =1366
            X: =0
            Y: =46

        ${screenPrefix}_rectHubBorder As rectangle:
            Fill: =RGBA(90, 23, 154, 1)
            Height: =1
            Width: =1366
            X: =0
            Y: =85

        ${screenPrefix}_lblHubStatus As label:
            Align: =Align.Left
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =24
            Size: =8.4
            Text: =varStatus
            Width: =736
            X: =20
            Y: =54

        ${screenPrefix}_btnPushBell As button:
            BorderColor: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(127, 53, 253, 1), RGBA(90, 23, 154, 1))
            BorderThickness: =If(Coalesce(varMyPendingPushCount, 0) > 0, 2, 1)
            Color: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", pushBellToggleFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: =If(Coalesce(varMyPendingPushCount, 0) > 0, "Push (" & Text(varMyPendingPushCount) & ")", "Push (0)")
            Width: =112
            X: =770
            Y: =51

        ${screenPrefix}_btnHubPrivacy As button:
            BorderColor: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(127, 53, 253, 1))
            BorderThickness: =1
            Color: =If(varPrivacyMode, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varPrivacyMode, !varPrivacyMode);
                Set(varStatus, If(varPrivacyMode, "Modo Reunião ativado: custos e margens ocultos.", "Modo Reunião desativado: valores financeiros visíveis."))
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: =If(varPrivacyMode, "Reunião: ON", "Modo Reunião")
            Width: =128
            X: =892
            Y: =51

        ${screenPrefix}_btnHubRefresh As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", hubRefreshFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Atualizar"
            Width: =108
            X: =1030
            Y: =51

        ${screenPrefix}_btnHubNewBudget As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            DisplayMode: =If(Coalesce(varCanCreateBudget, true), DisplayMode.Edit, DisplayMode.Disabled)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", hubNewBudgetFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="+ Novo Orçamento"
            Width: =202
            X: =1148
            Y: =51
${bodyYaml ? "\n" + bodyYaml : ""}${overlayYaml ? "\n" + overlayYaml : ""}

${renderPushCenterModal(screenPrefix)}

${renderLogoutConfirmModal(screenPrefix, false)}

${renderActionFeedbackOverlay(screenPrefix)}
`;
}

function renderStepPill(name, labelText, x, width, isActive, onSelectFx) {
    const fill = isActive ? "RGBA(90, 23, 154, 1)" : "RGBA(244, 239, 255, 1)";
    const color = isActive ? "RGBA(255, 255, 255, 1)" : "RGBA(90, 23, 154, 1)";
    const border = isActive ? "RGBA(127, 240, 255, 1)" : "RGBA(218, 206, 248, 1)";
    const borderThick = isActive ? 2 : 1;
    return `        ${name} As button:
            BorderColor: =${border}
            BorderThickness: =${borderThick}
            Color: =${color}
            Fill: =${fill}
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", onSelectFx, 12)}
            RadiusBottomLeft: =13
            RadiusBottomRight: =13
            RadiusTopLeft: =13
            RadiusTopRight: =13
            Size: =8.2
            Text: ="${labelText}"
            Width: =${width}
            X: =${x}
            Y: =4`;
}

function renderScenarioTopPill(prefix, suffix, x, width, capFormula, valFormula, isHighlight) {
    const borderCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(90, 23, 154, 1)";
    const borderThick = isHighlight ? 2 : 1;
    const capCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(201, 169, 255, 1)";
    const valCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(255, 255, 255, 1)";
    const innerW = width - 12;

    return `        ${prefix}_cntTop${suffix} As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =${borderCol}
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =${borderThick}
            Fill: =RGBA(37, 8, 74, 1)
            Height: =32
            Width: =${width}
            X: =${x}
            Y: =4

            ${prefix}_lblTop${suffix}Cap As label:
                Color: =${capCol}
                FontWeight: =FontWeight.Bold
                Height: =13
                Size: =6.6
${yamlProp("Text", capFormula, 16)}
                Width: =${innerW}
                X: =6
                Y: =1

            ${prefix}_lblTop${suffix}Val As label:
                Color: =${valCol}
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =${isHighlight ? "8.2" : "7.8"}
${yamlProp("Text", valFormula, 16)}
                Width: =${innerW}
                X: =6
                Y: =14`;
}

function renderWorkspaceShell(screenPrefix, activeStep, options = {}) {
    const screenName = options.screenName || "ScrFitGap";
    const bodyYaml = options.bodyYaml || "";
    const overlayYaml = options.overlayYaml || "";

    const innerOnVisibleParts = [
        `If(varActionModalPhase = "LOADING", Set(varActionModalPhase, ""), varActionModalPhase = "DONE", Set(varActionDoneTick, false); Set(varActionDoneTick, true))`,
        "Set(varShowProjMetaModal, false)",
        "Set(varShowLogoutConfirm, false)",
        `Reset(${screenPrefix}_txtHdrProject)`,
        `Reset(${screenPrefix}_txtHdrClient)`,
        `Reset(${screenPrefix}_txtHdrCode)`
    ];
    if (options.extraResetFx) innerOnVisibleParts.push(stripSemi(options.extraResetFx));
    if (options.extraOnVisibleFx) innerOnVisibleParts.push(stripSemi(options.extraOnVisibleFx));
    innerOnVisibleParts.push(stripSemi(fxRefreshMyPushNotifications()));
    const onVisibleFx = `If(\n    !varIsAuthenticated,\n    Navigate(ScrLogin, ScreenTransition.None),\n${indentLines(innerOnVisibleParts.join(";\n"), 4)}\n)`;

    const toggleMetaModalFx = "Set(varShowProjMetaModal, !varShowProjMetaModal)";
    const rawSaveActionFx = options.customSaveFx
        ? stripSemi(options.customSaveFx)
        : stripSemi(fxSaveCurrentProjectToDataverse());
    const saveActionFx = fxWithActionFeedback(
        "\"Salvando alterações do orçamento...\"",
        "\"Orçamento salvo com sucesso!\"",
        rawSaveActionFx
    );
    const refreshActionFx = fxWithActionFeedback(
        "\"Atualizando dados do orçamento...\"",
        "\"Dados atualizados com sucesso!\"",
        stripSemi(fxRefreshAllFromDataverse(screenPrefix, options.extraResetFx, true))
    );
    const pushBellToggleFx = `${stripSemi(fxRefreshMyPushNotifications())};\nSet(varShowPushCenter, !varShowPushCenter)`;
    const logoutActionFx = `Set(varShowPushCenter, false);\nSet(varShowProjMetaModal, false);\nSet(varShowLogoutConfirm, true)`;

    const exportWordFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar para Word (.docx)."),
    Set(varStatus, "Gerando propostas Word (.docx) do orçamento ativo...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=both&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    const scenarioPillsYaml = [
        renderScenarioTopPill(
            screenPrefix,
            "Opt",
            332,
            146,
            `"OTIMISTA • " & Text(Coalesce(varOptRoundedHours, 0), "0.0") & "h"`,
            `If(varPrivacyMode, "Modo Reunião", "R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR"))`,
            false
        ),
        renderScenarioTopPill(
            screenPrefix,
            "Avg",
            486,
            158,
            `"MÉDIA • " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & "h"`,
            `If(varPrivacyMode, "Modo Reunião", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR"))`,
            true
        ),
        renderScenarioTopPill(
            screenPrefix,
            "Pess",
            652,
            146,
            `"PESSIMISTA • " & Text(Coalesce(varPessRoundedHours, 0), "0.0") & "h"`,
            `If(varPrivacyMode, "Modo Reunião", "R$ " & Text(Coalesce(varPessEstimatedPrice, 0), "#,##0.00", "pt-BR"))`,
            false
        )
    ].join("\n\n");

    const stepperYaml = [
        renderStepPill(`${screenPrefix}_btnStep1`, "1. Escopo & Fit-Gap", 16, 216, activeStep === 1, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nNavigate(ScrFitGap, ScreenTransition.Fade)"),
        `        ${screenPrefix}_lblStepSep1 As label:
            Align: =Align.Center
            Color: =RGBA(158, 142, 198, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =11
            Text: ="›"
            Width: =16
            X: =234
            Y: =4`,
        renderStepPill(`${screenPrefix}_btnStep2`, "2. Equipe & Premissas", 252, 220, activeStep === 2, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nNavigate(ScrTeam, ScreenTransition.Fade)"),
        `        ${screenPrefix}_lblStepSep2 As label:
            Align: =Align.Center
            Color: =RGBA(158, 142, 198, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =11
            Text: ="›"
            Width: =16
            X: =474
            Y: =4`,
        renderStepPill(`${screenPrefix}_btnStep3`, "3. Cronograma & Proposta", 492, 238, activeStep === 3, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nNavigate(ScrSchedule, ScreenTransition.Fade)"),
        `        ${screenPrefix}_lblStepSep3 As label:
            Align: =Align.Center
            Color: =RGBA(158, 142, 198, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =11
            Text: ="›"
            Width: =16
            X: =732
            Y: =4`,
        renderStepPill(`${screenPrefix}_btnStep4`, "4. Aprovação & Resumo Executivo", 750, 268, activeStep === 4, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nSet(varOverviewTab, \"RESUMO\");\nNavigate(ScrOverview, ScreenTransition.Fade)")
    ].join("\n\n");

    const projMetaPopoverYaml = `    ${screenPrefix}_cntProjMetaPopover As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 53, 253, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(255, 255, 255, 1)
        Height: =208
        Visible: =varShowProjMetaModal
        Width: =468
        X: =146
        Y: =74

        ${screenPrefix}_rectProjMetaHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =468
            X: =0
            Y: =0

        ${screenPrefix}_lblProjMetaTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="Identificação do Orçamento"
            Width: =260
            X: =14
            Y: =0

        ${screenPrefix}_btnTechBadge As button:
            BorderThickness: =0
            Color: =RGBA(127, 240, 255, 1)
            DisplayMode: =DisplayMode.View
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            RadiusBottomLeft: =12
            RadiusBottomRight: =12
            RadiusTopLeft: =12
            RadiusTopRight: =12
            Size: =7
            Text: ="Dynamics 365 & Power Platform"
            Width: =176
            X: =280
            Y: =5

        ${screenPrefix}_lblHdrProjectCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Nome do Projeto"
            Width: =440
            X: =14
            Y: =40

        ${screenPrefix}_txtHdrProject As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varProjName
            DisplayMode: =If(${fxCanEditActiveProjectExpr()}, DisplayMode.Edit, DisplayMode.View)
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            HintText: ="Nome do projeto..."
            OnChange: =Set(varProjName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =440
            X: =14
            Y: =58

        ${screenPrefix}_lblHdrCodeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Código da Proposta"
            Width: =148
            X: =14
            Y: =98

        ${screenPrefix}_txtHdrCode As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varProposalCode
            DisplayMode: =If(${fxCanEditActiveProjectExpr()}, DisplayMode.Edit, DisplayMode.View)
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            HintText: ="Ex.: PROP-2026"
            OnChange: =Set(varProposalCode, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =148
            X: =14
            Y: =116

        ${screenPrefix}_lblHdrClientCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Cliente"
            Width: =280
            X: =174
            Y: =98

        ${screenPrefix}_txtHdrClient As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientName
            DisplayMode: =If(${fxCanEditActiveProjectExpr()}, DisplayMode.Edit, DisplayMode.View)
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            HintText: ="Nome da empresa cliente..."
            OnChange: =Set(varClientName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =280
            X: =174
            Y: =116

        ${screenPrefix}_btnCloseProjMeta As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varShowProjMetaModal, false)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Concluir"
            Width: =110
            X: =344
            Y: =162`;

    return `${screenName} As screen:
    Fill: =RGBA(251, 250, 253, 1)
    LoadingSpinnerColor: =RGBA(90, 23, 154, 1)
${yamlProp("OnVisible", onVisibleFx, 4)}

${renderPushPollingTimer(screenPrefix)}

${renderActionDoneTimer(screenPrefix)}

    ${screenPrefix}_cntTopbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 1)
        Height: =40
        Width: =1366
        X: =0
        Y: =0

        ${screenPrefix}_btnBackHub As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
            OnSelect: |-
                =Set(varShowProjMetaModal, false);
                Set(varShowItemDrawer, false);
                Navigate(ScrPortfolio, ScreenTransition.Fade)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="← Orçamentos"
            Width: =112
            X: =14
            Y: =5

        ${screenPrefix}_lblTopBrand As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =9.4
            Text: ="Semantix | FitGap Studio"
            Width: =184
            X: =136
            Y: =6

${scenarioPillsYaml}

        ${screenPrefix}_lblUserPill As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =8.4
            Text: =Coalesce(varCurrentUserName, "Usuário") & "  •  " & Substitute(Coalesce(If(IsBlank(Trim(varCurrentUserRoles)), Blank(), varCurrentUserRoles), varCurrentUserTier, ""), ";", " + ")
            Width: =468
            X: =810
            Y: =7

        ${screenPrefix}_btnLogout As button:
            BorderColor: =RGBA(248, 113, 113, 1)
            BorderThickness: =1
            Color: =RGBA(254, 202, 202, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(185, 28, 28, 1)
${yamlProp("OnSelect", logoutActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Sair"
            Width: =62
            X: =1290
            Y: =5

    ${screenPrefix}_cntProjBanner As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(90, 23, 154, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(37, 8, 74, 1)
        Height: =34
        Width: =1366
        X: =0
        Y: =40

        ${screenPrefix}_btnBannerCode As button:
            BorderThickness: =0
            Color: =RGBA(127, 240, 255, 1)
            DisplayMode: =DisplayMode.View
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            PaddingBottom: =0
            PaddingLeft: =6
            PaddingRight: =6
            PaddingTop: =0
            RadiusBottomLeft: =12
            RadiusBottomRight: =12
            RadiusTopLeft: =12
            RadiusTopRight: =12
            Size: =7.8
            Text: =If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode))
            Width: =118
            X: =14
            Y: =5

        ${screenPrefix}_lblTopProjTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            OnSelect: =${toggleMetaModalFx}
            Size: =10.8
            Text: =Coalesce(If(IsBlank(Trim(varProjName)), Blank(), varProjName), "Novo Orçamento")
            Width: =524
            X: =140
            Y: =3

        ${screenPrefix}_lblTopProjMeta As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =24
            OnSelect: =${toggleMetaModalFx}
            Size: =8
            Text: =If(IsBlank(Trim(varClientName)), "Cliente a definir", Trim(varClientName)) & "  •  " & Coalesce(varStage, "Em Estimativa")
            Width: =212
            X: =670
            Y: =5

        ${screenPrefix}_icoEditProjMeta As icon.Edit:
            Color: =RGBA(201, 169, 255, 1)
            Height: =18
            Icon: =Icon.Edit
            OnSelect: =${toggleMetaModalFx}
            Width: =18
            X: =888
            Y: =8

        ${screenPrefix}_btnPushBell As button:
            BorderColor: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(127, 53, 253, 1), RGBA(90, 23, 154, 1))
            BorderThickness: =If(Coalesce(varMyPendingPushCount, 0) > 0, 2, 1)
            Color: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(Coalesce(varMyPendingPushCount, 0) > 0, RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", pushBellToggleFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =7.8
            Text: =If(Coalesce(varMyPendingPushCount, 0) > 0, "Push (" & Text(varMyPendingPushCount) & ")", "Push (0)")
            Width: =80
            X: =918
            Y: =4

        ${screenPrefix}_btnTopPrivacy As button:
            BorderColor: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(127, 53, 253, 1))
            BorderThickness: =1
            Color: =If(varPrivacyMode, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varPrivacyMode, !varPrivacyMode);
                Set(varStatus, If(varPrivacyMode, "Modo Reunião ativado: custos e margens ocultos.", "Modo Reunião desativado: valores financeiros visíveis."))
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =7.8
            Text: =If(varPrivacyMode, "Reunião: ON", "Modo Reunião")
            Width: =96
            X: =1006
            Y: =4

        ${screenPrefix}_btnTopRefresh As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Semibold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", refreshActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =7.8
            Text: ="Atualizar"
            Width: =72
            X: =1110
            Y: =4

        ${screenPrefix}_btnTopExportDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =26
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportWordFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =7.8
            Text: ="Exportar Word"
            Width: =92
            X: =1190
            Y: =4

        ${screenPrefix}_btnTopSave As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            DisplayMode: =If(${fxCanEditActiveProjectExpr()}, DisplayMode.Edit, DisplayMode.Disabled)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Salvar"
            Width: =62
            X: =1290
            Y: =4

    ${screenPrefix}_cntStepperBar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =34
        Width: =1366
        X: =0
        Y: =74

${stepperYaml}

        ${screenPrefix}_lblWorkspaceStatus As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =26
            Size: =8
            Text: =varStatus
            Width: =320
            X: =1030
            Y: =4
${bodyYaml ? "\n" + bodyYaml : ""}${overlayYaml ? "\n" + overlayYaml : ""}

${projMetaPopoverYaml}

${renderPushCenterModal(screenPrefix)}

${renderLogoutConfirmModal(screenPrefix, true)}

${renderActionFeedbackOverlay(screenPrefix)}
`;
}

function renderStep2SegmentedBar(prefix, activeCode) {
    const pills = [
        { name: `${prefix}_btnSegTeam`, label: "Alocação por Requisito", x: 8, w: 236, code: "TEAM", action: "Navigate(ScrTeam, ScreenTransition.None)" },
        { name: `${prefix}_btnSegFin`, label: "Premissas Financeiras & Atividades", x: 252, w: 286, code: "FIN", action: prefix === "s04" ? "Set(varSettingsTab, \"FIN\")" : "Set(varSettingsTab, \"FIN\");\nNavigate(ScrSettings, ScreenTransition.None)" },
        { name: `${prefix}_btnSegProf`, label: "Perfis & Tarifas", x: 546, w: 220, code: "PROF", action: prefix === "s04" ? "Set(varSettingsTab, \"PROF\")" : "Set(varSettingsTab, \"PROF\");\nNavigate(ScrSettings, ScreenTransition.None)" },
        { name: `${prefix}_btnSegComp`, label: "Matriz de Complexidade", x: 774, w: 256, code: "COMP", action: prefix === "s04" ? "Set(varSettingsTab, \"COMP\")" : "Set(varSettingsTab, \"COMP\");\nNavigate(ScrSettings, ScreenTransition.None)" },
        { name: `${prefix}_btnSegHol`, label: "Calendário de Feriados", x: 1038, w: 280, code: "HOL", action: prefix === "s04" ? "Set(varSettingsTab, \"HOL\")" : "Set(varSettingsTab, \"HOL\");\nNavigate(ScrSettings, ScreenTransition.None)" }
    ];

    const buttonsYaml = pills.map((pl) => {
        const isStaticActive = activeCode === "TEAM" ? pl.code === "TEAM" : null;
        const condExpr = isStaticActive !== null
            ? (isStaticActive ? "true" : "false")
            : `varSettingsTab = "${pl.code}"`;
        const fillExpr = condExpr === "true"
            ? "RGBA(90, 23, 154, 1)"
            : condExpr === "false"
                ? "RGBA(246, 242, 255, 1)"
                : `If(${condExpr}, RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))`;
        const colExpr = condExpr === "true"
            ? "RGBA(255, 255, 255, 1)"
            : condExpr === "false"
                ? "RGBA(90, 23, 154, 1)"
                : `If(${condExpr}, RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))`;
        const borderExpr = condExpr === "true"
            ? "RGBA(127, 240, 255, 1)"
            : condExpr === "false"
                ? "RGBA(214, 198, 245, 1)"
                : `If(${condExpr}, RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))`;

        return `        ${pl.name} As button:
            BorderColor: =${borderExpr}
            BorderThickness: =1
            Color: =${colExpr}
            Fill: =${fillExpr}
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", pl.action, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="${pl.label}"
            Width: =${pl.w}
            X: =${pl.x}
            Y: =6`;
    }).join("\n\n");

    return `    ${prefix}_cntStep2Bar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =42
        Width: =1326
        X: =20
        Y: =112

${buttonsYaml}`;
}

function renderStep3SegmentedBar(prefix, activeScreen, exportTechFx, exportCommFx) {
    const isSched = activeScreen === "SCHEDULE";
    const exportXlsxFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Planilha (.xlsx)."),
    Set(varStatus, "Gerando Planilha de Estimativa (.xlsx)...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=xlsx&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    return `    ${prefix}_cntStep3Bar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =44
        Width: =1326
        X: =20
        Y: =112

        ${prefix}_btnSegSchedule As button:
            BorderColor: =${isSched ? "RGBA(127, 240, 255, 1)" : "RGBA(214, 198, 245, 1)"}
            BorderThickness: =1
            Color: =${isSched ? "RGBA(255, 255, 255, 1)" : "RGBA(90, 23, 154, 1)"}
            Fill: =${isSched ? "RGBA(90, 23, 154, 1)" : "RGBA(246, 242, 255, 1)"}
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Navigate(ScrSchedule, ScreenTransition.None)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Cronograma Gantt"
            Width: =240
            X: =8
            Y: =6

        ${prefix}_btnSegProposals As button:
            BorderColor: =${!isSched ? "RGBA(127, 240, 255, 1)" : "RGBA(214, 198, 245, 1)"}
            BorderThickness: =1
            Color: =${!isSched ? "RGBA(255, 255, 255, 1)" : "RGBA(90, 23, 154, 1)"}
            Fill: =${!isSched ? "RGBA(90, 23, 154, 1)" : "RGBA(246, 242, 255, 1)"}
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Navigate(ScrProposals, ScreenTransition.None)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Textos da Proposta & Exportação Word"
            Width: =316
            X: =256
            Y: =6

        ${prefix}_btnExportXlsx As button:
            BorderColor: =RGBA(16, 124, 65, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(16, 124, 65, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportXlsxFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Planilha (.xlsx)"
            Width: =162
            X: =784
            Y: =6

        ${prefix}_btnExportTechDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportTechFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Exportar Técnica (.docx)"
            Width: =176
            X: =954
            Y: =6

        ${prefix}_btnExportCommDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportCommFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Exportar Comercial (.docx)"
            Width: =180
            X: =1138
            Y: =6`;
}

function renderShell(screenPrefix, activeTabIndex, options = {}) {
    if (screenPrefix === "s00") return renderHubShell(screenPrefix, "PORTFOLIO", options);
    if (screenPrefix === "s07") return renderHubShell(screenPrefix, "FUNNEL", options);
    if (screenPrefix === "s08") return renderHubShell(screenPrefix, "SEARCH", options);
    if (screenPrefix === "s10") return renderHubShell(screenPrefix, "ADMIN", options);
    if (screenPrefix === "s11") return renderHubShell(screenPrefix, "CAPACITY", options);
    if (screenPrefix === "s12") return renderHubShell(screenPrefix, "DELIVERY", options);
    const stepByPrefix = { s02: 1, s03: 2, s04: 2, s06: 3, s05: 3, s01: 4 };
    return renderWorkspaceShell(screenPrefix, stepByPrefix[screenPrefix] || 1, options);
}

function renderShellPlaceholderScreen(tabIndex) {
    const def = SCREEN_DEFINITIONS[tabIndex] || SCREEN_DEFINITIONS[0];
    return renderShell(def.prefix, tabIndex, { screenName: def.name, bodyYaml: "" });
}

module.exports = {
    renderActionDoneTimer,
    renderActionFeedbackOverlay,
    renderHubShell,
    renderWorkspaceShell,
    renderStep2SegmentedBar,
    renderStep3SegmentedBar,
    renderShell,
    renderShellPlaceholderScreen
};
