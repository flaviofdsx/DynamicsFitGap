"use strict";

/**
 * Hub Aba 1 — Meus Orçamentos (ScrPortfolio)
 *
 * Visão executiva de largura total (1366 x 768) via renderHubShell:
 *   - 4 Cards Executivos de KPI (s00_cntKpi1..4)
 *   - Barra Arejada de Busca e Filtro (s00_cntFilterCard: 1326 x 56)
 *   - Tabela Executiva Ampla (s00_cntGridCard: 1326 x 520) com estado vazio orientativo e abertura direta em ScrFitGap
 *   - Modal Centralizado "+ Novo Orçamento" (s00_cntNewBudgetOverlay + s00_cntNewBudgetModal)
 */

const { yamlProp, indentLines } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxRefreshMasterCatalogs,
    fxBuildPortfolioLive,
    fxLoadProjectAndRecalc,
    fxRefreshAllFromDataverse,
    fxInitialPortfolioAutoSync
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderPortfolioKpiCard(containerName, x, width, options) {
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

    return `    ${containerName} As groupContainer.manualLayoutContainer:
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

        ${containerName}_rectAccent As rectangle:
            Fill: =${accentRgba}
            Height: =82
            Width: =5
            X: =0
            Y: =0

        ${containerName}_lblTitle As label:
            Color: =${titleColorRgba}
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =7.5
            Text: ="${titleText}"
            Width: =${innerW}
            X: =16
            Y: =8

        ${containerName}_lblVal As label:
            Color: =${valColorRgba}
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =13.5
${yamlProp("Text", valueFx, 12)}
            Width: =${innerW}
            X: =16
            Y: =26

        ${containerName}_lblSub As label:
            Color: =${subColorRgba}
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
${yamlProp("Text", subFx, 12)}
            Width: =${innerW}
            X: =16
            Y: =57`;
}

function buildScrPortfolio() {
    const createFromFormFx = `With(
    {
        _codeIn: If(IsBlank(Trim(s00_txtNewCode.Text)), "PROP-" & Text(Now(), "yyyymmdd-hhmm"), Trim(s00_txtNewCode.Text)),
        _nameIn: If(IsBlank(Trim(s00_txtNewProjName.Text)), "Novo Orçamento Dynamics 365", Trim(s00_txtNewProjName.Text)),
        _cliIn: If(IsBlank(Trim(s00_txtNewClient.Text)), "Cliente Corporativo", Trim(s00_txtNewClient.Text)),
        _dtIn: Coalesce(s00_dpRefDate.SelectedDate, Today())
    },
    Set(
        varNewProjId,
        Patch(Projetos, Defaults(Projetos), {
            'Nome do projeto': _nameIn,
            Cliente: _cliIn,
            'Data de início': _dtIn,
            'Coeficiente de segurança (%)': 40,
            'Margem (%)': 35,
            'Impostos (%)': 11.05,
            'Adicional (%)': 5,
            'Configurações da proposta': JSON(
                {
                    schemaVersion: 3,
                    code: _codeIn,
                    ProposalCode: _codeIn,
                    validityDays: 30,
                    workHoursPerDay: 8,
                    additionalChargePercent: 0.05,
                    lifecycle: {
                        Stage: "Em Estimativa",
                        EstimationStartedAt: Text(_dtIn, "yyyy-mm-dd"),
                        SdmName: "",
                        ClientRecipientName: ""
                    },
                    Lifecycle: {
                        Stage: "Em Estimativa",
                        EstimationStartedAt: Text(_dtIn, "yyyy-mm-dd"),
                        SdmName: "",
                        ClientRecipientName: ""
                    },
                    cachedSummary: {
                        averageHours: 0,
                        optimisticHours: 0,
                        pessimisticHours: 0,
                        estimatedPrice: 0,
                        requirementsCount: 0,
                        itemsCount: 0
                    }
                },
                JSONFormat.Compact
            )
        }).Projeto
    );
    Reset(s00_txtNewCode);
    Reset(s00_txtNewProjName);
    Reset(s00_txtNewClient);
    Reset(s00_dpRefDate);
    Refresh(Projetos);
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varNewProjId")), 4)};
    Set(varShowNewBudgetModal, false);
    Set(varStatus, "Orçamento '" & _codeIn & " — " & _nameIn & "' criado com sucesso.");
    Navigate(ScrFitGap, ScreenTransition.Fade)
)`;

    const refreshListFx = `Refresh(Projetos);
Refresh(Requisitos);
Refresh('FitGap Items');
Refresh('Estimativas de Atividade');
Refresh('Perfis Profissionais');
Refresh('Taxas de Complexidade');
Refresh(Feriados);
Refresh('Item de Cronogramas');
${stripSemi(fxRefreshMasterCatalogs())};
${stripSemi(fxBuildPortfolioLive())};
If(
    !IsBlank(varCurrentProjectId),
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varCurrentProjectId")), 4)}
);
Set(varStatus, "Dados atualizados com sucesso.")`;

    const galleryItemsFx = `Filter(
    colPortfolioLive,
    (
        IsBlank(s00_ddStage.Selected.Value) ||
        s00_ddStage.Selected.Value = "Todas as etapas" ||
        Stage = s00_ddStage.Selected.Value
    ) &&
    (
        IsBlank(Trim(s00_txtSearch.Text)) ||
        Trim(s00_txtSearch.Text) in ProposalCode ||
        Trim(s00_txtSearch.Text) in Name ||
        Trim(s00_txtSearch.Text) in Client ||
        Trim(s00_txtSearch.Text) in SdmName ||
        Trim(s00_txtSearch.Text) in ClientRecipientName
    )
)`;

    const rowStageFillFx = `Switch(
    ThisItem.Stage,
    "Go", RGBA(16, 124, 65, 1),
    "No-Go", RGBA(180, 35, 24, 1),
    "Enviada ao Cliente", RGBA(0, 118, 168, 1),
    "Em Revisão SDM", RGBA(127, 53, 253, 1),
    RGBA(90, 23, 154, 1)
)`;

    const rowMarginFormula = `With(
    {
        mVal: Coalesce(ThisItem.MarginPct, 0),
        sVal: Coalesce(ThisItem.SafetyPct, 0)
    },
    Text(Round(If(Abs(mVal) > 1, mVal, mVal * 100), 2)) & "% / " & Text(Round(If(Abs(sVal) > 1, sVal, sVal * 100), 2)) & "%"
)`;

    const rowPriceFormula = `"R$ " & Text(Coalesce(ThisItem.EstimatedPrice, 0), "#,##0.00", "pt-BR")`;

    const openProjectFx = `${stripSemi(fxLoadProjectAndRecalc("ThisItem.ProjectId"))};
Set(varShowNewBudgetModal, false);
Set(varStatus, "Orçamento carregado: " & ThisItem.Name);
Navigate(ScrFitGap, ScreenTransition.Fade)`;

    const cascadeDeleteProjectFx = `With(
    {
        _delId: ThisItem.ProjectId,
        _delName: ThisItem.Name,
        _delReqIds: ForAll(
            Filter(Requisitos, Projeto.Projeto = ThisItem.ProjectId) As _dr0,
            { ReqId: _dr0.Requisito }
        )
    },
    ForAll(
        _delReqIds As _dr,
        ForAll(
            ForAll(
                Filter('Estimativas de Atividade', Requisito.Requisito = _dr.ReqId) As _de0,
                { EstId: _de0.'Estimativa de Atividade' }
            ) As _de,
            RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _de.EstId)
        );
        RemoveIf('Estimativas de Atividade', Requisito.Requisito = _dr.ReqId);
        RemoveIf('FitGap Items', Requisito.Requisito = _dr.ReqId)
    );
    RemoveIf(Feriados, 'Projeto (vazio = global)'.Projeto = _delId);
    RemoveIf(Requisitos, Projeto.Projeto = _delId);
    Remove(Projetos, LookUp(Projetos, Projeto = _delId));
    Refresh(Projetos);
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    If(
        !IsBlank(varCurrentProjectId) && varCurrentProjectId = _delId,
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos).Projeto")), 8)}
    );
    Set(varStatus, "Orçamento '" & _delName & "' excluído com sucesso.")
)`;

    const clearFiltersFx = `Reset(s00_txtSearch);
Reset(s00_ddStage);
Set(varStatus, "Filtros da carteira limpos.")`;

    const filterSummaryFx = `With(
    {
        _fltPort: ${indentLines(galleryItemsFx, 8).trim()}
    },
    "Exibindo " & CountRows(_fltPort) & " de " & CountRows(colPortfolioLive) & " • " & Text(Coalesce(Sum(_fltPort, AverageHours), 0), "0.0") & " h • R$ " & Text(Coalesce(Sum(_fltPort, EstimatedPrice), 0), "#,##0.00", "pt-BR")
)`;

    const emptyVisibleFx = `CountRows(${indentLines(galleryItemsFx, 4).trim()}) = 0`;
    const gridVisibleFx = `CountRows(${indentLines(galleryItemsFx, 4).trim()}) > 0`;

    const emptyActionFx = `If(
    CountRows(colPortfolioLive) = 0,
    Set(varShowNewBudgetModal, true);
    Reset(s00_txtNewCode);
    Reset(s00_txtNewProjName);
    Reset(s00_txtNewClient);
    Reset(s00_dpRefDate),
    Reset(s00_txtSearch);
    Reset(s00_ddStage);
    Set(varStatus, "Filtros da carteira limpos.")
)`;

    const kpiCardsYaml = [
        renderPortfolioKpiCard("s00_cntKpi1", 20, 321, {
            titleText: "TOTAL EM CARTEIRA",
            valueFx: `CountRows(colPortfolioLive) & " orçamento(s)"`,
            subFx: `Text(Coalesce(Sum(colPortfolioLive, AverageHours), 0), "0.0") & " h estimadas"`,
            accentRgba: "RGBA(90, 23, 154, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi2", 355, 321, {
            titleText: "EM NEGOCIAÇÃO NO CLIENTE",
            valueFx: `CountRows(Filter(colPortfolioLive, Stage = "Enviada ao Cliente")) & " proposta(s)"`,
            subFx: `"R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Enviada ao Cliente"), EstimatedPrice), 0), "#,##0.00", "pt-BR")`,
            accentRgba: "RGBA(0, 118, 168, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi3", 690, 321, {
            titleText: "APROVADOS (GO)",
            valueFx: `CountRows(Filter(colPortfolioLive, Stage = "Go")) & " aprovado(s)"`,
            subFx: `"R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Go"), EstimatedPrice), 0), "#,##0.00", "pt-BR")`,
            borderRgba: "RGBA(183, 228, 199, 1)",
            accentRgba: "RGBA(16, 124, 65, 1)",
            titleColorRgba: "RGBA(16, 124, 65, 1)",
            valColorRgba: "RGBA(16, 124, 65, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi4", 1025, 321, {
            titleText: "VALOR TOTAL ESTIMADO",
            valueFx: `"R$ " & Text(Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0), "#,##0.00", "pt-BR")`,
            subFx: `"Portfólio Dynamics 365 & Power Platform"`,
            fillRgba: "RGBA(37, 8, 74, 1)",
            borderRgba: "RGBA(127, 240, 255, 1)",
            accentRgba: "RGBA(127, 240, 255, 1)",
            titleColorRgba: "RGBA(127, 240, 255, 1)",
            valColorRgba: "RGBA(127, 240, 255, 1)",
            subColorRgba: "RGBA(218, 206, 248, 1)",
            borderThickness: 2
        })
    ].join("\n\n");

    const bodyYaml = `    s00_btnSyncEngine As button:
        Height: =28
${yamlProp("OnSelect", fxRefreshAllFromDataverse("s00", "", false), 8)}
        Text: ="SyncEngine"
        Visible: =false
        Width: =80
        X: =20
        Y: =2

${kpiCardsYaml}

    s00_cntFilterCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =56
        Width: =1326
        X: =20
        Y: =164

        s00_txtSearch As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            HintText: ="Buscar por código, projeto, cliente, SDM ou destinatário..."
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9.5
            Width: =420
            X: =16
            Y: =12

        s00_ddStage As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: ="Todas as etapas"
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            Items: =colStageFilters
            Size: =9.5
            Value: =Value
            Width: =210
            X: =448
            Y: =12

        s00_btnClearFilters As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(251, 250, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", clearFiltersFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Limpar Filtros"
            Width: =112
            X: =670
            Y: =12

        s00_lblFilterSummary As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8.5
${yamlProp("Text", filterSummaryFx, 12)}
            Width: =516
            X: =794
            Y: =12

    s00_cntGridCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =520
        Width: =1326
        X: =20
        Y: =232

        s00_rectGridHeaderBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =1326
            X: =0
            Y: =0

        s00_lblColCode As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="CÓDIGO"
            Width: =106
            X: =16
            Y: =0

        s00_lblColProject As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="NOME DO PROJETO"
            Width: =278
            X: =128
            Y: =0

        s00_lblColClient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="CLIENTE"
            Width: =156
            X: =412
            Y: =0

        s00_lblColStage As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="ETAPA"
            Width: =138
            X: =574
            Y: =0

        s00_lblColSdm As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="SDM"
            Width: =126
            X: =718
            Y: =0

        s00_lblColRecipient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="DESTINATÁRIO"
            Width: =130
            X: =850
            Y: =0

        s00_lblColHours As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="HORAS MÉD."
            Width: =88
            X: =986
            Y: =0

        s00_lblColPrice As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="VALOR ESTIMADO"
            Width: =126
            X: =1080
            Y: =0

        s00_lblColAction As label:
            Align: =Align.Center
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8.5
            Text: ="AÇÕES"
            Width: =102
            X: =1212
            Y: =0

        s00_cntEmptyState As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            Fill: =RGBA(251, 250, 253, 1)
            Height: =480
${yamlProp("Visible", emptyVisibleFx, 12)}
            Width: =1326
            X: =0
            Y: =38

            s00_lblEmptyTitle As label:
                Align: =Align.Center
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =13
                Text: =If(CountRows(colPortfolioLive) = 0, "Nenhum orçamento cadastrado na carteira", "Nenhum orçamento encontrado para os filtros aplicados")
                Width: =760
                X: =283
                Y: =156

            s00_lblEmptySub As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Normal
                Height: =44
                Size: =9.5
                Text: =If(CountRows(colPortfolioLive) = 0, "Clique em '+ Novo Orçamento' para iniciar uma estimativa Fit-Gap em Dynamics 365 & Power Platform.", "Ajuste os termos de busca ou limpe os filtros para visualizar todos os orçamentos disponíveis.")
                Width: =760
                X: =283
                Y: =194

            s00_btnEmptyAction As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", emptyActionFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.5
                Text: =If(CountRows(colPortfolioLive) = 0, "+ Novo Orçamento", "Limpar Filtros")
                Width: =210
                X: =558
                Y: =254

        s00_galPortfolio As gallery.galleryVertical:
            Height: =480
${yamlProp("Items", galleryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(!IsBlank(varCurrentProjectId) && ThisItem.ProjectId = varCurrentProjectId, RGBA(243, 235, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =60
${yamlProp("Visible", gridVisibleFx, 12)}
            Width: =1326
            X: =0
            Y: =38

            s00_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1326
                X: =0
                Y: =59

            s00_lblRowCode As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
                Text: =ThisItem.ProposalCode
                Width: =106
                X: =16
                Y: =8

            s00_lblRowMargin As label:
                Color: =RGBA(110, 96, 145, 1)
                Height: =20
                OnSelect: =Select(s00_btnOpenProj)
                Size: =7.5
${yamlProp("Text", rowMarginFormula, 16)}
                Width: =106
                X: =16
                Y: =34

            s00_lblRowProject As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9.5
                Text: =ThisItem.Name
                Width: =278
                X: =128
                Y: =6

            s00_lblRowClient As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
                Text: =ThisItem.Client
                Width: =156
                X: =412
                Y: =6

            s00_btnRowStageBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
${yamlProp("Fill", rowStageFillFx, 16)}
                FontWeight: =FontWeight.Semibold
                Height: =26
                HoverColor: =RGBA(255, 255, 255, 1)
${yamlProp("HoverFill", rowStageFillFx, 16)}
                OnSelect: =Select(s00_btnOpenProj)
                RadiusBottomLeft: =13
                RadiusBottomRight: =13
                RadiusTopLeft: =13
                RadiusTopRight: =13
                Size: =7.8
                Text: =ThisItem.Stage
                Width: =130
                X: =578
                Y: =17

            s00_lblRowSdm As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =If(IsBlank(Trim(ThisItem.SdmName)), "—", ThisItem.SdmName)
                Width: =126
                X: =718
                Y: =6

            s00_lblRowRecipient As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =If(IsBlank(Trim(ThisItem.ClientRecipientName)), "—", ThisItem.ClientRecipientName)
                Width: =130
                X: =850
                Y: =6

            s00_lblRowHours As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9.5
                Text: =Text(Coalesce(ThisItem.AverageHours, 0), "0.0") & " h"
                Width: =88
                X: =986
                Y: =6

            s00_lblRowPrice As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9.5
${yamlProp("Text", rowPriceFormula, 16)}
                Width: =126
                X: =1080
                Y: =6

            s00_btnOpenProj As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openProjectFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Abrir"
                Width: =66
                X: =1212
                Y: =14

            s00_icoDeleteProj As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =24
                Icon: =Icon.Trash
${yamlProp("OnSelect", cascadeDeleteProjectFx, 16)}
                Width: =24
                X: =1286
                Y: =18`;

    const overlayYaml = `    s00_cntNewBudgetOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.58)
        Height: =768
        Visible: =varShowNewBudgetModal
        Width: =1366
        X: =0
        Y: =0

        s00_cntNewBudgetModal As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(255, 255, 255, 1)
            Height: =440
            Visible: =varShowNewBudgetModal
            Width: =580
            X: =393
            Y: =148

            s00_rectModalHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =48
                Width: =580
                X: =0
                Y: =0

            s00_icoAdd As icon.Add:
                Color: =RGBA(127, 240, 255, 1)
                Height: =22
                Icon: =Icon.Add
${yamlProp("OnSelect", createFromFormFx, 16)}
                Width: =22
                X: =20
                Y: =13

            s00_lblModalTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =11.5
                Text: ="Novo Orçamento"
                Width: =256
                X: =50
                Y: =8

            s00_btnModalTechBadge As button:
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
                Size: =7.5
                Text: ="Dynamics 365 & Power Platform"
                Width: =204
                X: =318
                Y: =12

            s00_btnCloseModalX As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
                OnSelect: =Set(varShowNewBudgetModal, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="✕"
                Width: =32
                X: =532
                Y: =9

            s00_lblModalSub As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Normal
                Height: =22
                Size: =8.5
                Text: ="Informe os dados iniciais para iniciar o mapeamento de escopo e Fit-Gap."
                Width: =532
                X: =24
                Y: =58

            s00_lblNewNameCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Nome do Projeto / Orçamento"
                Width: =532
                X: =24
                Y: =88

            s00_txtNewProjName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="Ex.: Implantação Dynamics 365 Sales & Customer Service"
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.5
                Width: =532
                X: =24
                Y: =110

            s00_lblNewClientCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Cliente"
                Width: =532
                X: =24
                Y: =158

            s00_txtNewClient As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="Nome da empresa cliente..."
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.5
                Width: =532
                X: =24
                Y: =180

            s00_lblNewCodeCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Código da Proposta"
                Width: =256
                X: =24
                Y: =228

            s00_txtNewCode As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="Ex.: AOD-2026 (opcional)"
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.5
                Width: =256
                X: =24
                Y: =250

            s00_lblRefDateCaption As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Data de Início Prevista"
                Width: =256
                X: =300
                Y: =228

            s00_dpRefDate As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Today()
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Size: =9.5
                Width: =256
                X: =300
                Y: =250

            s00_rectModalDefaultsBg As rectangle:
                Fill: =RGBA(246, 242, 255, 1)
                Height: =48
                Width: =532
                X: =24
                Y: =304

            s00_lblModalDefaultsInfo As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Normal
                Height: =40
                Size: =8
                Text: ="Premissas iniciais aplicadas: Segurança 40% • Margem 35% • Impostos 11,05% • Adicional 5% • 8h/dia (editáveis em Equipe & Premissas)."
                Width: =508
                X: =36
                Y: =308

            s00_rectModalFooterSep As rectangle:
                Fill: =RGBA(230, 222, 248, 1)
                Height: =1
                Width: =580
                X: =0
                Y: =370

            s00_btnCancelNewProj As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(251, 250, 253, 1)
                FontWeight: =FontWeight.Semibold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowNewBudgetModal, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="Cancelar"
                Width: =124
                X: =256
                Y: =386

            s00_btnCreateProj As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", createFromFormFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="Criar Orçamento"
                Width: =164
                X: =392
                Y: =386`;

    return renderHubShell("s00", "PORTFOLIO", {
        screenName: "ScrPortfolio",
        extraOnVisibleFx: fxInitialPortfolioAutoSync(),
        hubRefreshFx: refreshListFx,
        bodyYaml,
        overlayYaml
    });
}

module.exports = {
    buildScrPortfolio
};
