"use strict";

/**
 * Hub Aba 2 — Funil Executivo (ScrLifecycle)
 *
 * Visão executiva de largura total (1366x768) via renderHubShell:
 *   - 4 Cards Executivos de KPI (Orçamentos na Carteira, Aguardando Cliente, Aprovados Go, Conversão Go / Decididos)
 *   - Painel Esquerdo (s07_cntFunnelCard): Funil Proporcional por Etapa Comercial com drill-down interativo
 *   - Painel Direito (s07_cntStageDealsCard): Lista de orçamentos filtrados pela etapa com abertura direta na aba Aprovação
 */

const { yamlProp, indentLines } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxRefreshMasterCatalogs,
    fxBuildPortfolioLive,
    fxRefreshFunnelSummary,
    fxLoadProjectAndRecalc,
    fxTransitionStageWithGovernance
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderExecutiveKpiCard(prefix, x, width, options) {
    const {
        titleText,
        valueFx,
        subFx,
        fillRgba = "RGBA(255, 255, 255, 1)",
        borderRgba = "RGBA(225, 216, 245, 1)",
        accentRgba = "RGBA(90, 23, 154, 1)",
        titleColorRgba = "RGBA(90, 23, 154, 1)",
        valColorRgba = "RGBA(18, 4, 42, 1)",
        subColorRgba = "RGBA(110, 96, 145, 1)",
        borderThickness = 1
    } = options;

    const innerW = width - 28;

    return `    ${prefix}_cnt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =${borderRgba}
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =${borderThickness}
        Fill: =${fillRgba}
        Height: =82
        Width: =${width}
        X: =${x}
        Y: =70

        ${prefix}_rectAccent As rectangle:
            Fill: =${accentRgba}
            Height: =82
            Width: =5
            X: =0
            Y: =0

        ${prefix}_lblTitle As label:
            Color: =${titleColorRgba}
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =7.5
            Text: ="${titleText}"
            Width: =${innerW}
            X: =16
            Y: =8

        ${prefix}_lblVal As label:
            Color: =${valColorRgba}
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =15
${yamlProp("Text", valueFx, 12)}
            Width: =${innerW}
            X: =16
            Y: =26

        ${prefix}_lblSub As label:
            Color: =${subColorRgba}
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
${yamlProp("Text", subFx, 12)}
            Width: =${innerW}
            X: =16
            Y: =57`;
}

function buildScrLifecycle() {
    const conversionKpiFx = `With(
    {
        _goCnt: CountRows(Filter(colPortfolioLive, Stage = "Go")),
        _noCnt: CountRows(Filter(colPortfolioLive, Stage = "No-Go"))
    },
    If(
        _goCnt + _noCnt > 0,
        Text(Round((_goCnt / (_goCnt + _noCnt)) * 100, 1), "0.0") & "%",
        "0,0%"
    )
)`;

    const kpiCardsYaml = [
        renderExecutiveKpiCard("s07_kpiTotal", 20, 321, {
            titleText: "ORÇAMENTOS NA CARTEIRA",
            valueFx: `Text(CountRows(colPortfolioLive))`,
            subFx: `Text(Coalesce(Sum(colPortfolioLive, AverageHours), 0), "0.0") & " h  •  " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            accentRgba: "RGBA(90, 23, 154, 1)"
        }),
        renderExecutiveKpiCard("s07_kpiWaiting", 355, 321, {
            titleText: "AGUARDANDO CLIENTE",
            valueFx: `Text(CountRows(Filter(colPortfolioLive, Stage = "Enviada ao Cliente")))`,
            subFx: `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Enviada ao Cliente"), EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            accentRgba: "RGBA(0, 118, 168, 1)"
        }),
        renderExecutiveKpiCard("s07_kpiGo", 690, 321, {
            titleText: "APROVADOS (GO)",
            valueFx: `Text(CountRows(Filter(colPortfolioLive, Stage = "Go")))`,
            subFx: `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Go"), EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            borderRgba: "RGBA(183, 228, 199, 1)",
            accentRgba: "RGBA(16, 124, 65, 1)",
            titleColorRgba: "RGBA(16, 124, 65, 1)",
            valColorRgba: "RGBA(16, 124, 65, 1)"
        }),
        renderExecutiveKpiCard("s07_kpiConv", 1025, 321, {
            titleText: "CONVERSÃO GO / DECIDIDOS",
            valueFx: conversionKpiFx,
            subFx: `"No-Go: " & CountRows(Filter(colPortfolioLive, Stage = "No-Go")) & "  •  Alertas SLA: " & CountRows(Filter(colPortfolioLive, SlaStatus = "CRITICO" || SlaStatus = "ATENCAO"))`,
            fillRgba: "RGBA(37, 8, 74, 1)",
            borderRgba: "RGBA(127, 240, 255, 1)",
            accentRgba: "RGBA(127, 240, 255, 1)",
            titleColorRgba: "RGBA(127, 240, 255, 1)",
            valColorRgba: "RGBA(127, 240, 255, 1)",
            subColorRgba: "RGBA(218, 206, 248, 1)",
            borderThickness: 2
        })
    ].join("\n\n");

    const stageColorFx = `Switch(
    ThisItem.Stage,
    "Go", RGBA(16, 124, 65, 1),
    "No-Go", RGBA(180, 35, 24, 1),
    "Enviada ao Cliente", RGBA(0, 118, 168, 1),
    "Em Revisão SDM", RGBA(127, 53, 253, 1),
    "Em Validação Técnica", RGBA(109, 40, 217, 1),
    RGBA(90, 23, 154, 1)
)`;

    const dealSlaFillFx = `Switch(
    ThisItem.SlaStatus,
    "CRITICO", RGBA(180, 35, 24, 1),
    "ATENCAO", RGBA(180, 83, 9, 1),
    "CONCLUIDO", RGBA(110, 96, 145, 1),
    RGBA(16, 124, 65, 1)
)`;

    const funnelBarWidthFx = `If(ThisItem.StageCount > 0, Max(10, Round(360 * ThisItem.StageValue / Max(1, varFunnelMaxStageValue), 0)), 0)`;

    const filteredDealsExpr = `Filter(colPortfolioLive, IsBlank(varFunnelDrillStage) || varFunnelDrillStage = "Todas as etapas" || Stage = varFunnelDrillStage)`;

    const openDealFx = `${stripSemi(fxLoadProjectAndRecalc("ThisItem.ProjectId"))};
Set(varOverviewTab, "APROVACAO");
Set(varStatus, "Orçamento carregado: " & ThisItem.Name);
Navigate(ScrOverview, ScreenTransition.Fade)`;

    const quickAdvanceModeFx = `If(
    Switch(
        ThisItem.Stage,
        "Em Estimativa", Coalesce(varCanSendToTechVal, false),
        "Em Validação Técnica", Coalesce(varCanApproveTechVal, false),
        "Em Revisão SDM", Coalesce(varCanAdvanceSdm, false),
        "Enviada ao Cliente", Coalesce(varCanDecideGoNoGo, false),
        false
    ),
    DisplayMode.Edit,
    DisplayMode.Disabled
)`;

    const quickAdvanceFx = `Set(varActionModalTitle, "Avançando etapa comercial...");
Set(varActionModalDoneTitle, "Etapa avançada com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
${stripSemi(fxLoadProjectAndRecalc("ThisItem.ProjectId"))};
If(
    varStage = "Em Estimativa",
    ${indentLines(stripSemi(fxTransitionStageWithGovernance("Em Validação Técnica", "\"\"")), 4).trimStart()},
    varStage = "Em Validação Técnica",
    ${indentLines(stripSemi(fxTransitionStageWithGovernance("Em Revisão SDM", "\"\"")), 4).trimStart()},
    varStage = "Em Revisão SDM",
    ${indentLines(stripSemi(fxTransitionStageWithGovernance("Enviada ao Cliente", "\"\"")), 4).trimStart()},
    varStage = "Enviada ao Cliente",
    ${indentLines(stripSemi(fxTransitionStageWithGovernance("Go", "\"\"")), 4).trimStart()};
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true);
    Navigate(ScrOverview, ScreenTransition.Fade)
);
If(
    varActionModalPhase = "LOADING",
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true)
)`;

    const bodyYaml = `${kpiCardsYaml}

    s07_cntFunnelCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =586
        Width: =654
        X: =20
        Y: =166

        s07_rectFunnelHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =654
            X: =0
            Y: =0

        s07_lblFunnelTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =9.5
            Text: ="Funil Proporcional por Etapa Comercial"
            Width: =484
            X: =14
            Y: =0

        s07_btnAllStages As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =If(IsBlank(varFunnelDrillStage) || varFunnelDrillStage = "Todas as etapas", RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
            Fill: =If(IsBlank(varFunnelDrillStage) || varFunnelDrillStage = "Todas as etapas", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            FontWeight: =FontWeight.Bold
            Height: =28
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
            OnSelect: =Set(varFunnelDrillStage, "Todas as etapas")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Todas as etapas"
            Width: =134
            X: =508
            Y: =6

        s07_galFunnel As gallery.galleryVertical:
            Height: =544
            Items: =colFunnelStages
            Layout: =Layout.Vertical
            OnSelect: =Set(varFunnelDrillStage, ThisItem.Stage)
            TemplateFill: =If(ThisItem.Stage = varFunnelDrillStage, RGBA(243, 236, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =90
            Width: =654
            X: =0
            Y: =40

            s07_rectFunSelStrip As rectangle:
                Fill: =If(ThisItem.Stage = varFunnelDrillStage, RGBA(127, 53, 253, 1), RGBA(0, 0, 0, 0))
                Height: =89
                OnSelect: =Select(Parent)
                Width: =4
                X: =0
                Y: =0

            s07_rectFunRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                OnSelect: =Select(Parent)
                Width: =654
                X: =0
                Y: =89

            s07_btnFunStageBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", stageColorFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =26
                RadiusBottomLeft: =13
                RadiusBottomRight: =13
                RadiusTopLeft: =13
                RadiusTopRight: =13
                Size: =8
                Text: =ThisItem.Stage
                Width: =178
                X: =16
                Y: =10

            s07_lblFunRowMeta As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =26
                OnSelect: =Select(Parent)
                Size: =8.5
                Text: =ThisItem.StageCount & If(ThisItem.StageCount = 1, " orçamento", " orçamentos") & "  •  " & Text(ThisItem.StageHours, "0.0") & " h"
                Width: =222
                X: =204
                Y: =10

            s07_lblFunRowVal As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                OnSelect: =Select(Parent)
                Size: =9.5
${yamlProp("Text", 'If(varPrivacyMode, "R$ ••••••", "R$ " & Text(ThisItem.StageValue, "#,##0.00", "pt-BR"))', 16)}
                Width: =206
                X: =432
                Y: =10

            s07_cntFunnelTrack As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(246, 242, 255, 1)
                Height: =22
                Width: =364
                X: =16
                Y: =48

                s07_btnFunnelBar As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =DisplayMode.View
${yamlProp("Fill", stageColorFx, 20)}
                    Height: =16
                    RadiusBottomLeft: =8
                    RadiusBottomRight: =8
                    RadiusTopLeft: =8
                    RadiusTopRight: =8
                    Text: =""
                    Visible: =ThisItem.StageCount > 0
${yamlProp("Width", funnelBarWidthFx, 20)}
                    X: =2
                    Y: =2

            s07_lblFunRowPct As label:
                Align: =Align.Right
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =22
                OnSelect: =Select(Parent)
                Size: =8
                Text: =Text(ThisItem.SharePct, "0.0") & "% da carteira  •  Filtrar etapa"
                Width: =246
                X: =392
                Y: =48

    s07_cntStageDealsCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =586
        Width: =656
        X: =690
        Y: =166

        s07_rectDealsHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =656
            X: =0
            Y: =0

        s07_lblDealsTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =9.5
            Text: ="Orçamentos — " & Coalesce(varFunnelDrillStage, "Todas as etapas")
            Width: =410
            X: =14
            Y: =0

        s07_lblDealsCount As label:
            Align: =Align.Right
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =40
            Size: =7.8
            Text: =CountRows(${filteredDealsExpr}) & " orçamento(s) • " & CountRows(Filter(${filteredDealsExpr}, SlaStatus = "CRITICO" || SlaStatus = "ATENCAO")) & " alerta(s) SLA"
            Width: =212
            X: =430
            Y: =0

        s07_cntEmptyDeals As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(232, 224, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =156
            Visible: =CountRows(${filteredDealsExpr}) = 0
            Width: =592
            X: =32
            Y: =212

            s07_lblEmptyDealsTitle As label:
                Align: =Align.Center
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                Size: =10
                Text: ="Nenhum orçamento encontrado nesta visão"
                Width: =552
                X: =20
                Y: =22

            s07_lblEmptyDealsSub As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Normal
                Height: =44
                Size: =8.5
                Text: ="Selecione outra etapa comercial no funil à esquerda, exiba todas as etapas ou utilize '+ Novo Orçamento' no topo."
                Width: =552
                X: =20
                Y: =52

            s07_btnEmptyShowAll As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varFunnelDrillStage, "Todas as etapas")
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8
                Text: ="Ver todas as etapas"
                Visible: =!(IsBlank(varFunnelDrillStage) || varFunnelDrillStage = "Todas as etapas")
                Width: =168
                X: =212
                Y: =106

        s07_galStageDeals As gallery.galleryVertical:
            Height: =544
            Items: =${filteredDealsExpr}
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.ProjectId = varCurrentProjectId, RGBA(246, 242, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =82
            Visible: =CountRows(${filteredDealsExpr}) > 0
            Width: =656
            X: =0
            Y: =40

            s07_rectDealSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =656
                X: =0
                Y: =81

            s07_lblDealProj As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8.8
                Text: =Coalesce(ThisItem.ProposalCode, "S/C") & "  •  " & Coalesce(ThisItem.Name, "(Sem nome)")
                Width: =294
                X: =14
                Y: =6

            s07_lblDealParties As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =46
                Size: =7.3
                Text: ="Cliente: " & Coalesce(ThisItem.Client, "-") & " • Analista: " & If(IsBlank(Trim(ThisItem.EstimatorName)), "Não atrib.", ThisItem.EstimatorName) & Char(10) & "SDM: " & If(IsBlank(Trim(ThisItem.SdmName)) || ThisItem.SdmName = "-", "Não inf.", ThisItem.SdmName) & " • Dest.: " & If(IsBlank(Trim(ThisItem.ClientRecipientName)) || ThisItem.ClientRecipientName = "-", "Não inf.", ThisItem.ClientRecipientName)
                Width: =294
                X: =14
                Y: =28

            s07_btnDealStage As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", stageColorFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =22
                RadiusBottomLeft: =11
                RadiusBottomRight: =11
                RadiusTopLeft: =11
                RadiusTopRight: =11
                Size: =6.8
                Text: =ThisItem.Stage
                Width: =132
                X: =316
                Y: =8

            s07_btnDealSla As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", dealSlaFillFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =22
                RadiusBottomLeft: =11
                RadiusBottomRight: =11
                RadiusTopLeft: =11
                RadiusTopRight: =11
                Size: =6.8
                Text: =Coalesce(ThisItem.SlaLabel, "No Prazo")
                Width: =118
                X: =452
                Y: =8

            s07_lblDealHours As label:
                Align: =Align.Left
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =8
                Text: =Text(Coalesce(ThisItem.AverageHours, 0), "0.0") & " h méd."
                Width: =92
                X: =316
                Y: =38

            s07_lblDealPrice As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =8.8
${yamlProp("Text", 'If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(ThisItem.EstimatedPrice, 0), "#,##0.00", "pt-BR"))', 16)}
                Width: =158
                X: =412
                Y: =38

            s07_btnOpenDeal As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", openDealFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.8
                Text: ="Abrir"
                Width: =66
                X: =578
                Y: =8

            s07_btnQuickAdvance As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("DisplayMode", quickAdvanceModeFx, 16)}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", quickAdvanceFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.4
                Text: ="Avançar"
                Visible: =!(ThisItem.Stage in ["Go", "No-Go"])
                Width: =66
                X: =578
                Y: =44`;

    const extraOnVisibleFx = `If(
    IsBlank(varFunnelDrillStage),
    Set(varFunnelDrillStage, "Todas as etapas")
);
If(
    CountRows(colPortfolioLive) = 0 && IfError(CountRows(Projetos) > 0, false),
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)},
    ${indentLines(stripSemi(fxRefreshFunnelSummary()), 4)}
)`;

    return renderHubShell("s07", "FUNNEL", {
        screenName: "ScrLifecycle",
        extraOnVisibleFx,
        bodyYaml
    });
}

module.exports = {
    buildScrLifecycle
};
