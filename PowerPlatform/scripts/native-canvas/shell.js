"use strict";

/**
 * Shells de Largura Total Semantix AI (1366 x 768) — Abordagem A (v2.4.0):
 *   1. renderHubShell: Hub Executivo de Carteira (Meus Orçamentos, Funil Executivo, Assistente IA / Busca)
 *   2. renderWorkspaceShell: Área de Trabalho do Orçamento com Topbar Ao Vivo + Jornada Guiada em 4 Etapas
 *
 * 100% controles nativos do Power Apps, zero barra lateral comprimida e zero jargão de banco.
 */

const {
    SCREEN_DEFINITIONS,
    SEMANTIX_LOGO_SVG,
    DOCX_EXPORT_BRIDGE_URL,
    yamlProp
} = require("./constants");
const {
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderHubNavButton(name, labelText, x, width, isActive, targetScreen) {
    const fill = isActive ? "RGBA(127, 53, 253, 1)" : "RGBA(37, 8, 74, 1)";
    const color = isActive ? "RGBA(255, 255, 255, 1)" : "RGBA(218, 206, 248, 1)";
    const weight = isActive ? "FontWeight.Bold" : "FontWeight.Semibold";
    return `            ${name} As button:
                BorderThickness: =0
                Color: =${color}
                Fill: =${fill}
                FontWeight: =${weight}
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Navigate(${targetScreen}, ScreenTransition.Fade)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="${labelText}"
                Width: =${width}
                X: =${x}
                Y: =4`;
}

function renderHubShell(screenPrefix, activeHubTab, options = {}) {
    const screenName = options.screenName || "ScrPortfolio";
    const bodyYaml = options.bodyYaml || "";
    const overlayYaml = options.overlayYaml || "";
    const logoSvgFormula = `"data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_LOGO_SVG}")`;

    const onVisibleParts = [];
    if (options.extraResetFx) onVisibleParts.push(stripSemi(options.extraResetFx));
    if (options.extraOnVisibleFx) onVisibleParts.push(stripSemi(options.extraOnVisibleFx));
    const onVisibleFx = onVisibleParts.length > 0 ? onVisibleParts.join(";\n") : "false";

    const hubRefreshFx = options.hubRefreshFx
        ? stripSemi(options.hubRefreshFx)
        : stripSemi(fxRefreshAllFromDataverse(screenPrefix, options.extraResetFx, false));

    const hubNewBudgetFx = activeHubTab === "PORTFOLIO"
        ? [
            "Set(varShowNewBudgetModal, true);",
            "Reset(s00_txtNewCode);",
            "Reset(s00_txtNewProjName);",
            "Reset(s00_txtNewClient);",
            "Reset(s00_dpRefDate)"
        ].join("\n")
        : [
            "Set(varShowNewBudgetModal, true);",
            "Navigate(ScrPortfolio, ScreenTransition.Fade)"
        ].join("\n");

    const navButtonsYaml = [
        renderHubNavButton(`${screenPrefix}_btnHubPort`, "Meus Orçamentos", 4, 180, activeHubTab === "PORTFOLIO", "ScrPortfolio"),
        renderHubNavButton(`${screenPrefix}_btnHubFunnel`, "Funil Executivo", 188, 180, activeHubTab === "FUNNEL", "ScrLifecycle"),
        renderHubNavButton(`${screenPrefix}_btnHubSearch`, "Assistente IA / Busca", 372, 192, activeHubTab === "SEARCH", "ScrNaturalSearch")
    ].join("\n\n");

    return `${screenName} As screen:
    Fill: =RGBA(251, 250, 253, 1)
    LoadingSpinnerColor: =RGBA(90, 23, 154, 1)
${yamlProp("OnVisible", onVisibleFx, 4)}

    ${screenPrefix}_cntHubHeader As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 1)
        Height: =56
        Width: =1366
        X: =0
        Y: =0

        ${screenPrefix}_rectHubBorder As rectangle:
            Fill: =RGBA(90, 23, 154, 1)
            Height: =1
            Width: =1366
            X: =0
            Y: =55

        ${screenPrefix}_imgBrandLogo As image:
            Height: =34
${yamlProp("Image", logoSvgFormula, 12)}
            ImagePosition: =ImagePosition.Fit
            Width: =34
            X: =20
            Y: =11

        ${screenPrefix}_lblBrandTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =12
            Text: ="Semantix | FitGap Studio"
            Width: =214
            X: =62
            Y: =9

        ${screenPrefix}_lblBrandSub As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="DYNAMICS 365 & POWER PLATFORM"
            Width: =214
            X: =62
            Y: =30

        ${screenPrefix}_cntHubNav As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(90, 23, 154, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =568
            X: =286
            Y: =9

${navButtonsYaml}

        ${screenPrefix}_lblHubStatus As label:
            Align: =Align.Right
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =7.8
            Text: =varStatus
            Width: =130
            X: =858
            Y: =10

        ${screenPrefix}_btnHubPrivacy As button:
            BorderColor: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(127, 53, 253, 1))
            BorderThickness: =1
            Color: =If(varPrivacyMode, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(37, 8, 74, 1))
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varPrivacyMode, !varPrivacyMode);
                Set(varStatus, If(varPrivacyMode, "Modo Reunião ativado: custos e margens ocultos.", "Modo Reunião desativado: valores financeiros visíveis."))
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: =If(varPrivacyMode, "Modo Reunião: ON", "Modo Reunião")
            Width: =124
            X: =994
            Y: =11

        ${screenPrefix}_btnHubRefresh As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", hubRefreshFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Atualizar"
            Width: =86
            X: =1124
            Y: =11

        ${screenPrefix}_btnHubNewBudget As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", hubNewBudgetFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="+ Novo Orçamento"
            Width: =136
            X: =1216
            Y: =11

    ${screenPrefix}_lblEcsAnchor As label:
        Height: =1
        Text: =Coalesce(First(Projetos).'Configurações da proposta', "") & Coalesce(First(Projetos).'Nome do projeto', "") & Coalesce(First(Projetos).Cliente, "") & Text(First(Projetos).'Data de início') & Text(First(Projetos).'Margem (%)') & Text(First(Projetos).'Coeficiente de segurança (%)') & Text(First(Projetos).'Impostos (%)') & Text(First(Projetos).'Adicional (%)')
        Visible: =false
        Width: =1
        X: =0
        Y: =0
${bodyYaml ? "\n" + bodyYaml : ""}${overlayYaml ? "\n" + overlayYaml : ""}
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
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", onSelectFx, 12)}
            RadiusBottomLeft: =16
            RadiusBottomRight: =16
            RadiusTopLeft: =16
            RadiusTopRight: =16
            Size: =8.5
            Text: ="${labelText}"
            Width: =${width}
            X: =${x}
            Y: =6`;
}

function renderScenarioTopPill(prefix, suffix, x, width, capFormula, valFormula, isHighlight) {
    const borderCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(90, 23, 154, 1)";
    const borderThick = isHighlight ? 2 : 1;
    const capCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(201, 169, 255, 1)";
    const valCol = isHighlight ? "RGBA(127, 240, 255, 1)" : "RGBA(255, 255, 255, 1)";
    const innerW = width - 16;

    return `        ${prefix}_cntTop${suffix} As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =${borderCol}
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =${borderThick}
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =${width}
            X: =${x}
            Y: =8

            ${prefix}_lblTop${suffix}Cap As label:
                Color: =${capCol}
                FontWeight: =FontWeight.Bold
                Height: =15
                Size: =7
${yamlProp("Text", capFormula, 16)}
                Width: =${innerW}
                X: =8
                Y: =3

            ${prefix}_lblTop${suffix}Val As label:
                Color: =${valCol}
                FontWeight: =FontWeight.Bold
                Height: =19
                Size: =${isHighlight ? "9" : "8.5"}
${yamlProp("Text", valFormula, 16)}
                Width: =${innerW}
                X: =8
                Y: =18`;
}

function renderWorkspaceShell(screenPrefix, activeStep, options = {}) {
    const screenName = options.screenName || "ScrFitGap";
    const bodyYaml = options.bodyYaml || "";
    const overlayYaml = options.overlayYaml || "";

    const onVisibleParts = [
        "Set(varShowProjMetaModal, false)",
        `Reset(${screenPrefix}_txtHdrProject)`,
        `Reset(${screenPrefix}_txtHdrClient)`,
        `Reset(${screenPrefix}_txtHdrCode)`
    ];
    if (options.extraResetFx) onVisibleParts.push(stripSemi(options.extraResetFx));
    if (options.extraOnVisibleFx) onVisibleParts.push(stripSemi(options.extraOnVisibleFx));
    const onVisibleFx = onVisibleParts.join(";\n");

    const toggleMetaModalFx = "Set(varShowProjMetaModal, !varShowProjMetaModal)";
    const saveActionFx = options.customSaveFx
        ? stripSemi(options.customSaveFx)
        : stripSemi(fxSaveCurrentProjectToDataverse());
    const refreshActionFx = stripSemi(fxRefreshAllFromDataverse(screenPrefix, options.extraResetFx, true));

    const exportWordFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar para Word (.docx)."),
    Set(varStatus, "Gerando propostas Word (.docx) do orçamento ativo...");
    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=both&projectId=" & Lower(Text(varCurrentProjectId))))
)`;

    const scenarioPillsYaml = [
        renderScenarioTopPill(
            screenPrefix,
            "Opt",
            494,
            136,
            `"OTIMISTA • " & Text(Coalesce(varOptRoundedHours, 0), "0.0") & "h"`,
            `If(varPrivacyMode, "Modo Reunião", "R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR"))`,
            false
        ),
        renderScenarioTopPill(
            screenPrefix,
            "Avg",
            636,
            158,
            `"MÉDIA • " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & "h"`,
            `If(varPrivacyMode, "Modo Reunião", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR"))`,
            true
        ),
        renderScenarioTopPill(
            screenPrefix,
            "Pess",
            800,
            136,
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
            Height: =32
            Size: =11
            Text: ="›"
            Width: =16
            X: =234
            Y: =6`,
        renderStepPill(`${screenPrefix}_btnStep2`, "2. Equipe & Premissas", 252, 220, activeStep === 2, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nNavigate(ScrTeam, ScreenTransition.Fade)"),
        `        ${screenPrefix}_lblStepSep2 As label:
            Align: =Align.Center
            Color: =RGBA(158, 142, 198, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =11
            Text: ="›"
            Width: =16
            X: =474
            Y: =6`,
        renderStepPill(`${screenPrefix}_btnStep3`, "3. Cronograma & Proposta", 492, 238, activeStep === 3, "Set(varShowProjMetaModal, false);\nSet(varShowItemDrawer, false);\nNavigate(ScrSchedule, ScreenTransition.Fade)"),
        `        ${screenPrefix}_lblStepSep3 As label:
            Align: =Align.Center
            Color: =RGBA(158, 142, 198, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =11
            Text: ="›"
            Width: =16
            X: =732
            Y: =6`,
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
        Y: =58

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

    ${screenPrefix}_cntTopbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 1)
        Height: =56
        Width: =1366
        X: =0
        Y: =0

        ${screenPrefix}_btnBackHub As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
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
            Size: =8.5
            Text: ="← Orçamentos"
            Width: =118
            X: =16
            Y: =11

        ${screenPrefix}_lblTopProjTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            OnSelect: =${toggleMetaModalFx}
            Size: =10.2
            Text: =Coalesce(If(IsBlank(Trim(varProjName)), Blank(), varProjName), "Novo Orçamento")
            Width: =308
            X: =142
            Y: =7

        ${screenPrefix}_lblTopProjMeta As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            OnSelect: =${toggleMetaModalFx}
            Size: =7.6
            Text: =If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)) & "  •  " & If(IsBlank(Trim(varClientName)), "Cliente a definir", Trim(varClientName)) & "  •  " & Coalesce(varStage, "Em Estimativa")
            Width: =308
            X: =142
            Y: =29

        ${screenPrefix}_icoEditProjMeta As icon.Edit:
            Color: =RGBA(201, 169, 255, 1)
            Height: =20
            Icon: =Icon.Edit
            OnSelect: =${toggleMetaModalFx}
            Width: =20
            X: =456
            Y: =18

${scenarioPillsYaml}

        ${screenPrefix}_btnTopPrivacy As button:
            BorderColor: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(127, 53, 253, 1))
            BorderThickness: =1
            Color: =If(varPrivacyMode, RGBA(18, 4, 42, 1), RGBA(218, 206, 248, 1))
            Fill: =If(varPrivacyMode, RGBA(127, 240, 255, 1), RGBA(37, 8, 74, 1))
            FontWeight: =FontWeight.Bold
            Height: =34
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
            Width: =110
            X: =942
            Y: =11

        ${screenPrefix}_btnTopRefresh As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", refreshActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Atualizar"
            Width: =78
            X: =1058
            Y: =11

        ${screenPrefix}_btnTopExportDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportWordFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Exportar Word"
            Width: =112
            X: =1142
            Y: =11

        ${screenPrefix}_btnTopSave As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveActionFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.8
            Text: ="Salvar"
            Width: =90
            X: =1260
            Y: =11

    ${screenPrefix}_cntStepperBar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =44
        Width: =1366
        X: =0
        Y: =56

${stepperYaml}

        ${screenPrefix}_lblWorkspaceStatus As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =8
            Text: =varStatus
            Width: =320
            X: =1030
            Y: =6

    ${screenPrefix}_lblEcsAnchor As label:
        Height: =1
        Text: =Coalesce(First(Projetos).'Configurações da proposta', "") & Coalesce(First(Projetos).'Nome do projeto', "") & Coalesce(First(Projetos).Cliente, "") & Text(First(Projetos).'Data de início') & Text(First(Projetos).'Margem (%)') & Text(First(Projetos).'Coeficiente de segurança (%)') & Text(First(Projetos).'Impostos (%)') & Text(First(Projetos).'Adicional (%)')
        Visible: =false
        Width: =1
        X: =0
        Y: =0
${bodyYaml ? "\n" + bodyYaml : ""}${overlayYaml ? "\n" + overlayYaml : ""}

${projMetaPopoverYaml}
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
            OnSelect: |-
                =If(
                    IsBlank(varCurrentProjectId),
                    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Planilha (.xlsx)."),
                    Set(varStatus, "Gerando Planilha de Estimativa (.xlsx)...");
                    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=xlsx&projectId=" & Lower(Text(varCurrentProjectId))))
                )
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
    if (activeTabIndex === 0) return renderHubShell(screenPrefix, "PORTFOLIO", options);
    if (activeTabIndex === 7) return renderHubShell(screenPrefix, "FUNNEL", options);
    if (activeTabIndex === 8) return renderHubShell(screenPrefix, "SEARCH", options);
    const stepByTab = { 2: 1, 3: 2, 4: 2, 6: 3, 5: 3, 1: 4 };
    return renderWorkspaceShell(screenPrefix, stepByTab[activeTabIndex] || 1, options);
}

function renderShellPlaceholderScreen(tabIndex) {
    const def = SCREEN_DEFINITIONS[tabIndex] || SCREEN_DEFINITIONS[0];
    return renderShell(def.prefix, tabIndex, { screenName: def.name, bodyYaml: "" });
}

module.exports = {
    renderHubShell,
    renderWorkspaceShell,
    renderStep2SegmentedBar,
    renderStep3SegmentedBar,
    renderShell,
    renderShellPlaceholderScreen
};
