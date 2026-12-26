"use strict";

/**
 * Shell Corporativo Reutilizável Semantix AI (9 abas) para o Canvas App 100% Nativo.
 *
 * Gera Sidebar (#12042A), Topbar (#25084A) e Cartão de Cabeçalho da Proposta Ativa
 * usando exclusivamente controles nativos do Power Apps e prefixos exclusivos por tela.
 */

const {
    SCREEN_DEFINITIONS,
    SEMANTIX_LOGO_SVG,
    DOCX_EXPORT_BRIDGE_URL,
    yamlProp
} = require("./constants");
const {
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxCreateNewBudgetQuick
} = require("./engineFormulas");

function renderShell(screenPrefix, activeTabIndex, options = {}) {
    const def = SCREEN_DEFINITIONS[activeTabIndex] || SCREEN_DEFINITIONS[0];
    const screenName = options.screenName || def.name;
    const bodyYaml = options.bodyYaml || "";
    const navStartY = 122;
    const navStepY = 42;
    const activeAccentY = navStartY + activeTabIndex * navStepY;

    const navButtonsYaml = SCREEN_DEFINITIONS.map((tab, idx) => {
        const isActive = idx === activeTabIndex;
        const btnName = `${screenPrefix}_btnNav0${idx}`;
        const yPos = navStartY + idx * navStepY;
        const fill = isActive ? "RGBA(90, 23, 154, 1)" : "RGBA(18, 4, 42, 1)";
        const color = isActive ? "RGBA(255, 255, 255, 1)" : "RGBA(214, 198, 245, 1)";
        const weight = isActive ? "FontWeight.Bold" : "FontWeight.Semibold";
        return `        ${btnName} As button:
            Align: =Align.Left
            BorderThickness: =0
            Color: =${color}
            Fill: =${fill}
            FontWeight: =${weight}
            Height: =36
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Navigate(${tab.name}, ScreenTransition.Fade)
            PaddingLeft: =16
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9.5
            Text: ="${tab.tabLabel}"
            Width: =192
            X: =14
            Y: =${yPos}`;
    }).join("\n\n");

    const logoSvgFormula = `"data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_LOGO_SVG}")`;

    const stageFillFormula = `Switch(
    Coalesce(varStage, "Em Estimativa"),
    "Go", RGBA(16, 124, 65, 1),
    "No-Go", RGBA(180, 35, 24, 1),
    "Enviada ao Cliente", RGBA(0, 118, 168, 1),
    "Em Revisão SDM", RGBA(127, 53, 253, 1),
    RGBA(90, 23, 154, 1)
)`;

    const onVisibleFx = [
        `Reset(${screenPrefix}_txtHdrProject);`,
        `Reset(${screenPrefix}_txtHdrClient);`,
        `Reset(${screenPrefix}_txtHdrCode);`
    ]
        .concat(options.extraResetFx ? [String(options.extraResetFx).trim()] : [])
        .concat(options.extraOnVisibleFx ? [String(options.extraOnVisibleFx).trim()] : [])
        .join("\n")
        .replace(/;+\s*$/, "");

    return `${screenName} As screen:
    Fill: =RGBA(251, 250, 253, 1)
    LoadingSpinnerColor: =RGBA(90, 23, 154, 1)
${yamlProp("OnVisible", onVisibleFx, 4)}

    ${screenPrefix}_cntSidebar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 1)
        Height: =768
        Width: =220
        X: =0
        Y: =0

        ${screenPrefix}_rectSidebarAccent As rectangle:
            Fill: =RGBA(127, 240, 255, 1)
            Height: =36
            Width: =4
            X: =0
            Y: =${activeAccentY}

        ${screenPrefix}_imgBrandLogo As image:
            Height: =50
${yamlProp("Image", logoSvgFormula, 12)}
            ImagePosition: =ImagePosition.Fit
            Width: =60
            X: =80
            Y: =12

        ${screenPrefix}_lblBrandTitle As label:
            Align: =Align.Center
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =14
            Text: ="SEMANTIX"
            Width: =200
            X: =10
            Y: =64

        ${screenPrefix}_lblBrandSub As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =20
            Size: =8
            Text: ="FIT-GAP NATIVO"
            Width: =200
            X: =10
            Y: =88

${navButtonsYaml}

        ${screenPrefix}_lblSidebarFooter As label:
            Align: =Align.Center
            Color: =RGBA(201, 169, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =8
            Text: ="DYNAMICS 365 & POWER PLATFORM"
            Width: =196
            X: =12
            Y: =724

    ${screenPrefix}_cntTopbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(37, 8, 74, 1)
        Height: =48
        Width: =1146
        X: =220
        Y: =0

        ${screenPrefix}_btnTopStageBadge As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            DisplayMode: =DisplayMode.Edit
${yamlProp("Fill", stageFillFormula, 12)}
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Navigate(ScrLifecycle, ScreenTransition.Fade)
            RadiusBottomLeft: =14
            RadiusBottomRight: =14
            RadiusTopLeft: =14
            RadiusTopRight: =14
            Size: =8.5
            Text: =Coalesce(varStage, "Em Estimativa")
            Width: =142
            X: =14
            Y: =9

        ${screenPrefix}_lblTopStatus As label:
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =8.5
            Text: =varStatus
            Width: =310
            X: =164
            Y: =6

        ${screenPrefix}_btnTopNewBudget As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", fxCreateNewBudgetQuick(activeTabIndex === 0, screenPrefix, options.extraResetFx), 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="+ Novo Orçamento"
            Width: =142
            X: =482
            Y: =8

        ${screenPrefix}_btnTopSaveRecalc As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", fxSaveCurrentProjectToDataverse(), 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Recalcular & Salvar Dataverse"
            Width: =198
            X: =632
            Y: =8

        ${screenPrefix}_btnTopRefreshDb As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", fxRefreshAllFromDataverse(screenPrefix, options.extraResetFx), 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Atualizar do Banco"
            Width: =140
            X: =838
            Y: =8

        ${screenPrefix}_btnTopExportDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp(
    "OnSelect",
    `If(\n    IsBlank(varCurrentProjectId),\n    Set(varStatus, "Selecione ou crie um orçamento antes de exportar para Word (.docx)."),\n    Set(varStatus, "Gerando propostas Word (.docx) do orçamento ativo...");\n    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=both&projectId=" & Lower(Text(varCurrentProjectId))))\n)`,
    12
)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Exportar Word (.docx)"
            Width: =148
            X: =986
            Y: =8

    ${screenPrefix}_cntHeaderCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =58
        Width: =1118
        X: =234
        Y: =54

        ${screenPrefix}_btnTechBadge As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            DisplayMode: =DisplayMode.View
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Tecnologia Fit-Gap: Dynamics 365 & Power Platform"
            Width: =292
            X: =12
            Y: =12

        ${screenPrefix}_lblHdrProjectCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Projeto"
            Width: =326
            X: =316
            Y: =4

        ${screenPrefix}_txtHdrProject As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varProjName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Nome do projeto..."
            OnChange: =Set(varProjName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =326
            X: =316
            Y: =22

        ${screenPrefix}_lblHdrClientCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Cliente"
            Width: =252
            X: =654
            Y: =4

        ${screenPrefix}_txtHdrClient As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Cliente..."
            OnChange: =Set(varClientName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =252
            X: =654
            Y: =22

        ${screenPrefix}_lblHdrCodeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Código da Proposta"
            Width: =188
            X: =918
            Y: =4

        ${screenPrefix}_txtHdrCode As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varProposalCode
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Ex.: PROP-2026"
            OnChange: =Set(varProposalCode, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =188
            X: =918
            Y: =22
${bodyYaml ? "\n" + bodyYaml : ""}
`;
}

function renderShellPlaceholderScreen(tabIndex) {
    const def = SCREEN_DEFINITIONS[tabIndex];
    const p = def.prefix;
    const priceFormula = `"Orçamento ativo: " & Coalesce(varProjName, "-") & " • Horas Médias: " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h • Preço Estimado: R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")`;
    const bodyYaml = `    ${p}_cntModuleShellCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =630
        Width: =1118
        X: =234
        Y: =122

        ${p}_rectModuleBanner As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =52
            Width: =1118
            X: =0
            Y: =0

        ${p}_lblModuleTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =13
            Text: ="${def.shortTitle}"
            Width: =520
            X: =20
            Y: =10

        ${p}_lblModuleSubtitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =10.5
            Text: ="${def.subtitle}"
            Width: =1078
            X: =20
            Y: =68

        ${p}_lblModuleSummary As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Normal
            Height: =36
            Size: =10
${yamlProp("Text", priceFormula, 12)}
            Width: =1078
            X: =20
            Y: =108`;

    return renderShell(p, tabIndex, { screenName: def.name, bodyYaml });
}

module.exports = {
    renderShell,
    renderShellPlaceholderScreen
};
