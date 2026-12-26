"use strict";

/**
 * Implementação 100% Nativa das Telas:
 *   - ScrPortfolio (00 Orçamentos)
 *   - ScrOverview  (01 Visão geral)
 *   - ScrFitGap    (02 Fit-Gap)
 */

const { BLANK_GUID_FX, yamlProp, indentLines } = require("./constants");
const { renderShell } = require("./shell");
const {
    fxRefreshMasterCatalogs,
    fxBuildPortfolioLive,
    fxRefreshFunnelSummary,
    fxReloadProjectReqs,
    fxReloadProjectItemsRaw,
    fxReloadProjectEstimates,
    fxRecalculateMemory,
    fxLoadProjectAndRecalc,
    fxSyncRequirementEstimatesUpsertOnly,
    fxSyncRequirementEstimates,
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxInitialPortfolioAutoSync
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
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
    Refresh(Projetos);
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varNewProjId")), 4)};
    Reset(s00_txtHdrProject);
    Reset(s00_txtHdrClient);
    Reset(s00_txtHdrCode);
    Set(varStatus, "Orçamento '" & _codeIn & " — " & _nameIn & "' criado no Dataverse.")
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
Reset(s00_txtHdrProject);
Reset(s00_txtHdrClient);
Reset(s00_txtHdrCode);
Set(varStatus, "Lista de orçamentos atualizada diretamente da tabela Projetos.")`;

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
Set(varStatus, "Orçamento carregado: " & ThisItem.Name);
Navigate(ScrOverview, ScreenTransition.Fade)`;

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
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos).Projeto")), 8)};
        Reset(s00_txtHdrProject);
        Reset(s00_txtHdrClient);
        Reset(s00_txtHdrCode)
    );
    Set(varStatus, "Orçamento '" & _delName & "' e registros filhos removidos em cascata do Dataverse.")
)`;

    const clearFiltersFx = `Reset(s00_txtSearch);
Reset(s00_ddStage);
Set(varStatus, "Filtros da carteira limpos.")`;

    const filterSummaryFx = `With(
    {
        _fltPort: ${indentLines(galleryItemsFx, 8).trim()}
    },
    "Exibindo " & CountRows(_fltPort) & " de " & CountRows(colPortfolioLive) & " • Total filtrado: " & Text(Coalesce(Sum(_fltPort, AverageHours), 0), "0.0") & " h • R$ " & Text(Coalesce(Sum(_fltPort, EstimatedPrice), 0), "#,##0.00", "pt-BR")
)`;

    const bodyYaml = `    s00_btnSyncEngine As button:
        Height: =28
${yamlProp("OnSelect", fxRefreshAllFromDataverse("s00"), 8)}
        Text: ="SyncEngine"
        Visible: =false
        Width: =80
        X: =224
        Y: =2

    s00_cntFilterCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =112
        Width: =1118
        X: =234
        Y: =118

        s00_lblSearchCaption As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8.5
            Text: ="Busca Multicoluna na Carteira"
            Width: =308
            X: =14
            Y: =4

        s00_txtSearch As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Proposta, projeto, cliente, SDM ou destinatário..."
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =308
            X: =14
            Y: =22

        s00_lblStageCaption As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8.5
            Text: ="Etapa Comercial"
            Width: =176
            X: =332
            Y: =4

        s00_ddStage As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: ="Todas as etapas"
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            Items: =colStageFilters
            Size: =9.5
            Value: =Value
            Width: =176
            X: =332
            Y: =22

        s00_btnClearFilters As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(251, 250, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", clearFiltersFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8
            Text: ="Limpar Filtros"
            Width: =102
            X: =516
            Y: =22

        s00_lblRefDateCaption As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8.5
            Text: ="Data de Início"
            Width: =142
            X: =628
            Y: =4

        s00_dpRefDate As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =Today()
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            Size: =9.5
            Width: =142
            X: =628
            Y: =22

        s00_icoAdd As icon.Add:
            Color: =RGBA(90, 23, 154, 1)
            Height: =20
            Icon: =Icon.Add
${yamlProp("OnSelect", createFromFormFx, 12)}
            Width: =20
            X: =780
            Y: =27

        s00_btnCreateProj As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", createFromFormFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.5
            Text: ="+ Criar Orçamento no Dataverse"
            Width: =192
            X: =806
            Y: =22

        s00_btnRefreshList As button:
            BorderColor: =RGBA(90, 23, 154, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", refreshListFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.5
            Text: ="Atualizar Lista"
            Width: =98
            X: =1006
            Y: =22

        s00_lblNewCodeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Novo Código"
            Width: =180
            X: =14
            Y: =58

        s00_txtNewCode As text:
            BorderColor: =RGBA(215, 204, 242, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =28
            HintText: ="Ex.: AOD-2026"
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =180
            X: =14
            Y: =76

        s00_lblNewNameCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Nome do Novo Orçamento"
            Width: =496
            X: =206
            Y: =58

        s00_txtNewProjName As text:
            BorderColor: =RGBA(215, 204, 242, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =28
            HintText: ="Ex.: Implantação Dynamics 365 Sales & Customer Service"
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =496
            X: =206
            Y: =76

        s00_lblNewClientCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Cliente"
            Width: =390
            X: =714
            Y: =58

        s00_txtNewClient As text:
            BorderColor: =RGBA(215, 204, 242, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =28
            HintText: ="Nome da empresa cliente..."
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =390
            X: =714
            Y: =76

    s00_cntGridCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =518
        Width: =1118
        X: =234
        Y: =238

        s00_rectFilterSummaryBg As rectangle:
            Fill: =RGBA(246, 242, 255, 1)
            Height: =28
            Width: =1118
            X: =0
            Y: =0

        s00_lblFilterSummary As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =8.5
${yamlProp("Text", filterSummaryFx, 12)}
            Width: =1094
            X: =12
            Y: =0

        s00_rectGridHeaderBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =1118
            X: =0
            Y: =28

        s00_lblColCode As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="CÓDIGO"
            Width: =96
            X: =10
            Y: =28

        s00_lblColProject As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="NOME DO PROJETO"
            Width: =222
            X: =110
            Y: =28

        s00_lblColClient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="CLIENTE"
            Width: =124
            X: =336
            Y: =28

        s00_lblColStage As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="ETAPA"
            Width: =120
            X: =464
            Y: =28

        s00_lblColSdm As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="SDM"
            Width: =106
            X: =588
            Y: =28

        s00_lblColRecipient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="DESTINATÁRIO"
            Width: =112
            X: =698
            Y: =28

        s00_lblColHours As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="HORAS MÉD."
            Width: =82
            X: =814
            Y: =28

        s00_lblColPrice As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="VALOR ESTIMADO"
            Width: =114
            X: =900
            Y: =28

        s00_lblColAction As label:
            Align: =Align.Center
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8.5
            Text: ="AÇÕES"
            Width: =96
            X: =1018
            Y: =28

        s00_galPortfolio As gallery.galleryVertical:
            Height: =454
${yamlProp("Items", galleryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(!IsBlank(varCurrentProjectId) && ThisItem.ProjectId = varCurrentProjectId, RGBA(243, 235, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =58
            Width: =1118
            X: =0
            Y: =62

            s00_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1118
                X: =0
                Y: =57

            s00_lblRowCode As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =ThisItem.ProposalCode
                Width: =96
                X: =10
                Y: =6

            s00_lblRowMargin As label:
                Color: =RGBA(110, 96, 145, 1)
                Height: =20
                OnSelect: =Select(s00_btnOpenProj)
                Size: =7.5
${yamlProp("Text", rowMarginFormula, 16)}
                Width: =96
                X: =10
                Y: =33

            s00_lblRowProject As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
                Text: =ThisItem.Name
                Width: =222
                X: =110
                Y: =6

            s00_lblRowClient As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =ThisItem.Client
                Width: =124
                X: =336
                Y: =6

            s00_btnRowStageBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", rowStageFillFx, 16)}
                FontWeight: =FontWeight.Semibold
                Height: =26
                RadiusBottomLeft: =12
                RadiusBottomRight: =12
                RadiusTopLeft: =12
                RadiusTopRight: =12
                Size: =7.5
                Text: =ThisItem.Stage
                Width: =116
                X: =466
                Y: =16

            s00_lblRowSdm As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =ThisItem.SdmName
                Width: =106
                X: =588
                Y: =6

            s00_lblRowRecipient As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =ThisItem.ClientRecipientName
                Width: =112
                X: =698
                Y: =6

            s00_lblRowHours As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
                Text: =Text(Coalesce(ThisItem.AverageHours, 0), "0.0") & " h"
                Width: =82
                X: =814
                Y: =6

            s00_lblRowPrice As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =46
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
${yamlProp("Text", rowPriceFormula, 16)}
                Width: =114
                X: =900
                Y: =6

            s00_btnOpenProj As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openProjectFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Text: ="Abrir"
                Width: =58
                X: =1020
                Y: =14

            s00_icoTrash As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =24
                Icon: =Icon.Trash
${yamlProp("OnSelect", cascadeDeleteProjectFx, 16)}
                Width: =24
                X: =1084
                Y: =17`;

    return renderShell("s00", 0, {
        screenName: "ScrPortfolio",
        bodyYaml,
        extraOnVisibleFx: fxInitialPortfolioAutoSync()
    });
}

function renderOverviewQuickStageBtn(name, x, width, stageName, displayLabel, activeFillRgba, inactiveFillRgba, inactiveTextRgba, autoDateFx) {
    const onSelectFx = [
        `Set(varStage, "${stageName}");`,
        `Set(varLcStage, "${stageName}");`,
        autoDateFx ? `${stripSemi(autoDateFx)};` : "",
        `${stripSemi(fxSaveCurrentProjectToDataverse())};`,
        `${stripSemi(fxRefreshFunnelSummary())};`,
        `Set(varStatus, "Etapa comercial atualizada para '${stageName}' e salva no Dataverse.")`
    ].filter(Boolean).join("\n");

    return `        ${name} As button:
            BorderColor: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", RGBA(255, 255, 255, 1), ${inactiveTextRgba})
            Fill: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", ${activeFillRgba}, ${inactiveFillRgba})
            FontWeight: =FontWeight.Bold
            Height: =28
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =${activeFillRgba}
${yamlProp("OnSelect", onSelectFx, 12)}
            RadiusBottomLeft: =14
            RadiusBottomRight: =14
            RadiusTopLeft: =14
            RadiusTopRight: =14
            Size: =8
            Text: ="${displayLabel}"
            Width: =${width}
            X: =${x}
            Y: =6`;
}

function buildScrOverview() {
    const optPriceFx = `"R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR")`;
    const optCostFx = `"Custo ajustado: R$ " & Text(Coalesce(varOptAdjustedCost, 0), "#,##0.00", "pt-BR")`;
    const avgPriceFx = `"R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")`;
    const avgCostFx = `"Custo ajustado: R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR")`;
    const pessPriceFx = `"R$ " & Text(Coalesce(varPessEstimatedPrice, 0), "#,##0.00", "pt-BR")`;
    const pessCostFx = `"Custo ajustado: R$ " & Text(Coalesce(varPessAdjustedCost, 0), "#,##0.00", "pt-BR")`;

    const actRateFx = `If(ThisItem.Rate > 0, "R$ " & Text(ThisItem.Rate, "#,##0.00", "pt-BR"), "—")`;
    const actCostFx = `"R$ " & Text(Coalesce(ThisItem.AvgCost, 0), "#,##0.00", "pt-BR")`;
    const rqEstPriceFx = `"R$ " & Text(Coalesce(varAvgEstimatedPrice, 0) * (Min(100, Max(0, ThisItem.SharePct)) / 100), "#,##0.00", "pt-BR")`;

    const flowMetaSummaryFx = `"SDM Responsável: " & If(IsBlank(Trim(varSdmName)) || Trim(varSdmName) = "-", "A definir", Trim(varSdmName)) &
"   •   Destinatário no Cliente: " & If(
    IsBlank(Trim(varClientRecipientName)) || Trim(varClientRecipientName) = "-",
    "A definir",
    Trim(varClientRecipientName) & If(IsBlank(Trim(varClientRecipientRole)), "", " (" & Trim(varClientRecipientRole) & ")")
) &
"   •   Enviada Cliente: " & If(IsBlank(Trim(varSentClientDate)), "Pendente", varSentClientDate) &
If(IsBlank(Trim(varDecisionDate)), "", "   •   Decisão: " & varDecisionDate)`;

    const quickStageButtonsYaml = [
        renderOverviewQuickStageBtn(
            "s01_btnQuickStage1",
            132,
            146,
            "Em Estimativa",
            "1. Em Estimativa",
            "RGBA(90, 23, 154, 1)",
            "RGBA(244, 239, 255, 1)",
            "RGBA(90, 23, 154, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")))`
        ),
        renderOverviewQuickStageBtn(
            "s01_btnQuickStage2",
            284,
            156,
            "Em Revisão SDM",
            "2. Em Revisão SDM",
            "RGBA(127, 53, 253, 1)",
            "RGBA(244, 239, 255, 1)",
            "RGBA(90, 23, 154, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")));\nIf(IsBlank(Trim(varSentSdmDate)), Set(varSentSdmDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentSdmAt, Text(Today(), "yyyy-mm-dd")))`
        ),
        renderOverviewQuickStageBtn(
            "s01_btnQuickStage3",
            446,
            166,
            "Enviada ao Cliente",
            "3. Enviada ao Cliente",
            "RGBA(0, 118, 168, 1)",
            "RGBA(240, 249, 255, 1)",
            "RGBA(0, 118, 168, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")));\nIf(IsBlank(Trim(varSentSdmDate)), Set(varSentSdmDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentSdmAt, Text(Today(), "yyyy-mm-dd")));\nIf(IsBlank(Trim(varSentClientDate)), Set(varSentClientDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentClientAt, Text(Today(), "yyyy-mm-dd")))`
        ),
        renderOverviewQuickStageBtn(
            "s01_btnQuickStage4",
            618,
            96,
            "Go",
            "4. Go",
            "RGBA(16, 124, 65, 1)",
            "RGBA(236, 253, 243, 1)",
            "RGBA(16, 124, 65, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")));\nIf(IsBlank(Trim(varDecisionDate)), Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")))`
        ),
        renderOverviewQuickStageBtn(
            "s01_btnQuickStage5",
            720,
            108,
            "No-Go",
            "5. No-Go",
            "RGBA(180, 35, 24, 1)",
            "RGBA(254, 243, 242, 1)",
            "RGBA(180, 35, 24, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")));\nIf(IsBlank(Trim(varDecisionDate)), Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")))`
        )
    ].join("\n\n");

    const bodyYaml = `    s01_cntQuickFlowBar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =62
        Width: =1118
        X: =234
        Y: =118

        s01_rectFlowAccent As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =62
            Width: =4
            X: =0
            Y: =0

        s01_lblFlowTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =8
            Text: ="FLUXO COMERCIAL"
            Width: =114
            X: =14
            Y: =6

${quickStageButtonsYaml}

        s01_btnOpenFunnelTab As button:
            BorderThickness: =0
            Color: =RGBA(127, 240, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
            OnSelect: =Navigate(ScrLifecycle, ScreenTransition.Fade)
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8
            Text: ="Detalhes & Funil ->"
            Width: =158
            X: =946
            Y: =6

        s01_lblFlowMetaSummary As label:
            Color: =RGBA(55, 45, 82, 1)
            FontWeight: =FontWeight.Semibold
            Height: =20
            Size: =8
${yamlProp("Text", flowMetaSummaryFx, 12)}
            Width: =1090
            X: =14
            Y: =37

    s01_cntCardOpt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(218, 206, 248, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =114
        Width: =362
        X: =234
        Y: =188

        s01_rectOptTop As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =4
            Width: =362
            X: =0
            Y: =0

        s01_lblOptTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =9.5
            Text: ="OTIMISTA"
            Width: =180
            X: =16
            Y: =8

        s01_lblOptHours As label:
            Align: =Align.Right
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11
            Text: =Text(Coalesce(varOptRoundedHours, 0), "0.0") & " h"
            Width: =140
            X: =206
            Y: =7

        s01_lblOptPrice As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =17.5
${yamlProp("Text", optPriceFx, 12)}
            Width: =330
            X: =16
            Y: =34

        s01_lblOptCost As label:
            Color: =RGBA(98, 86, 132, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", optCostFx, 12)}
            Width: =330
            X: =16
            Y: =80

    s01_cntCardAvg As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 240, 255, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(37, 8, 74, 1)
        Height: =114
        Width: =362
        X: =612
        Y: =188

        s01_rectAvgTop As rectangle:
            Fill: =RGBA(127, 240, 255, 1)
            Height: =4
            Width: =362
            X: =0
            Y: =0

        s01_lblAvgTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =10
            Text: ="MÉDIA"
            Width: =180
            X: =16
            Y: =8

        s01_lblAvgHours As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11.5
            Text: =Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h"
            Width: =140
            X: =206
            Y: =7

        s01_lblAvgPrice As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =17.5
${yamlProp("Text", avgPriceFx, 12)}
            Width: =330
            X: =16
            Y: =34

        s01_lblAvgCost As label:
            Color: =RGBA(225, 216, 245, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", avgCostFx, 12)}
            Width: =330
            X: =16
            Y: =80

    s01_cntCardPess As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(218, 206, 248, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =114
        Width: =362
        X: =990
        Y: =188

        s01_rectPessTop As rectangle:
            Fill: =RGBA(90, 23, 154, 1)
            Height: =4
            Width: =362
            X: =0
            Y: =0

        s01_lblPessTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =9.5
            Text: ="PESSIMISTA"
            Width: =180
            X: =16
            Y: =8

        s01_lblPessHours As label:
            Align: =Align.Right
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11
            Text: =Text(Coalesce(varPessRoundedHours, 0), "0.0") & " h"
            Width: =140
            X: =206
            Y: =7

        s01_lblPessPrice As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =17.5
${yamlProp("Text", pessPriceFx, 12)}
            Width: =330
            X: =16
            Y: =34

        s01_lblPessCost As label:
            Color: =RGBA(98, 86, 132, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", pessCostFx, 12)}
            Width: =330
            X: =16
            Y: =80

    s01_cntActivitiesCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =444
        Width: =588
        X: =234
        Y: =312

        s01_lblActSectionTitle As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =10.5
            Text: ="Esforço e Custo por Atividade"
            Width: =420
            X: =14
            Y: =6

        s01_rectActHdrBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =32
            Width: =588
            X: =0
            Y: =36

        s01_lblActColName As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Atividade"
            Width: =190
            X: =12
            Y: =36

        s01_lblActColOpt As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Otim."
            Width: =58
            X: =206
            Y: =36

        s01_lblActColAvg As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Média"
            Width: =58
            X: =268
            Y: =36

        s01_lblActColPess As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Pess."
            Width: =58
            X: =330
            Y: =36

        s01_lblActColRate As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Tarifa/h"
            Width: =82
            X: =392
            Y: =36

        s01_lblActColCost As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Custo Médio"
            Width: =98
            X: =478
            Y: =36

        s01_galActivities As gallery.galleryVertical:
            Height: =372
            Items: =colOverviewActivities
            Layout: =Layout.Vertical
            TemplateFill: =Switch(ThisItem.RowKind, "TOTAL", RGBA(37, 8, 74, 1), "SAFETY", RGBA(244, 239, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =38
            Width: =588
            X: =0
            Y: =68

            s01_rectActSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =588
                X: =0
                Y: =37

            s01_lblRowActName As label:
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Semibold, FontWeight.Bold)
                Height: =34
                Size: =8.5
                Text: =ThisItem.ActivityName
                Width: =190
                X: =12
                Y: =2

            s01_lblRowActOpt As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(255, 255, 255, 1), RGBA(55, 45, 82, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Normal, FontWeight.Bold)
                Height: =34
                Size: =8.5
                Text: =Text(ThisItem.Opt, "0.0")
                Width: =58
                X: =206
                Y: =2

            s01_lblRowActAvg As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
                Text: =Text(ThisItem.Avg, "0.0")
                Width: =58
                X: =268
                Y: =2

            s01_lblRowActPess As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(255, 255, 255, 1), RGBA(55, 45, 82, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Normal, FontWeight.Bold)
                Height: =34
                Size: =8.5
                Text: =Text(ThisItem.Pess, "0.0")
                Width: =58
                X: =330
                Y: =2

            s01_lblRowActRate As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(218, 206, 248, 1), RGBA(98, 86, 132, 1))
                Height: =34
                Size: =8
${yamlProp("Text", actRateFx, 16)}
                Width: =82
                X: =392
                Y: =2

            s01_lblRowActCost As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
${yamlProp("Text", actCostFx, 16)}
                Width: =98
                X: =478
                Y: =2

    s01_cntReqSummaryCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =444
        Width: =518
        X: =834
        Y: =312

        s01_lblReqSectionTitle As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =10.5
            Text: ="Esforço Direto por Requisito"
            Width: =420
            X: =14
            Y: =6

        s01_rectReqHdrBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =32
            Width: =518
            X: =0
            Y: =36

        s01_lblReqColCode As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="RQ"
            Width: =54
            X: =8
            Y: =36

        s01_lblReqColTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Título"
            Width: =136
            X: =64
            Y: =36

        s01_lblReqColOpt As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Otim."
            Width: =38
            X: =202
            Y: =36

        s01_lblReqColAvg As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Média"
            Width: =40
            X: =242
            Y: =36

        s01_lblReqColPess As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Pess."
            Width: =38
            X: =284
            Y: =36

        s01_lblReqColShare As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="% Esforço"
            Width: =74
            X: =326
            Y: =36

        s01_lblReqColPrice As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8
            Text: ="Preço Est."
            Width: =104
            X: =404
            Y: =36

        s01_galReqSummary As gallery.galleryVertical:
            Height: =372
            Items: =colReqDirectSummary
            Layout: =Layout.Vertical
            TemplateFill: =RGBA(255, 255, 255, 1)
            TemplatePadding: =0
            TemplateSize: =44
            Width: =518
            X: =0
            Y: =68

            s01_rectReqSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =518
                X: =0
                Y: =43

            s01_lblRowRqCode As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =8
                Text: =ThisItem.Code
                Width: =54
                X: =8
                Y: =3

            s01_lblRowRqTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =38
                Size: =8
                Text: =ThisItem.Title
                Width: =136
                X: =64
                Y: =3

            s01_lblRowRqOpt As label:
                Align: =Align.Right
                Color: =RGBA(55, 45, 82, 1)
                Height: =38
                Size: =8
                Text: =Text(ThisItem.Opt, "0.0")
                Width: =38
                X: =202
                Y: =3

            s01_lblRowRqAvg As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =8
                Text: =Text(ThisItem.Avg, "0.0")
                Width: =40
                X: =242
                Y: =3

            s01_lblRowRqPess As label:
                Align: =Align.Right
                Color: =RGBA(55, 45, 82, 1)
                Height: =38
                Size: =8
                Text: =Text(ThisItem.Pess, "0.0")
                Width: =38
                X: =284
                Y: =3

            s01_lblRowRqShare As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.5
                Text: =Text(ThisItem.SharePct, "0.0") & "%"
                Width: =74
                X: =326
                Y: =4

            s01_rectReqBarTrack As rectangle:
                Fill: =RGBA(236, 230, 248, 1)
                Height: =6
                Width: =70
                X: =330
                Y: =27

            s01_rectReqBarFill As rectangle:
                Fill: =RGBA(127, 53, 253, 1)
                Height: =6
                Width: =Max(2, Round(70 * (Min(100, Max(0, ThisItem.SharePct)) / 100), 0))
                X: =330
                Y: =27

            s01_lblRowRqPrice As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =8
${yamlProp("Text", rqEstPriceFx, 16)}
                Width: =104
                X: =404
                Y: =3`;

    return renderShell("s01", 1, { screenName: "ScrOverview", bodyYaml });
}

function buildScrFitGap() {
    const saveReqFx = `If(
    !IsBlank(varCurrentProjectId),
    With(
        {
            _codeIn: If(
                IsBlank(Trim(s02_txtReqCode.Text)),
                "RQ-" & Text(CountRows(colProjReqs) + 1, "00"),
                Upper(Trim(s02_txtReqCode.Text))
            ),
            _titleIn: If(
                IsBlank(Trim(s02_txtReqTitle.Text)),
                "Novo Requisito Funcional Dynamics 365",
                Trim(s02_txtReqTitle.Text)
            ),
            _ordIn: CountRows(colProjReqs) + 1
        },
        Patch(Requisitos, Defaults(Requisitos), {
            'Código RQ': _codeIn,
            Título: _titleIn,
            Ordem: _ordIn,
            'Tipo Fit-Gap': "Gap",
            Projeto: LookUp(Projetos, Projeto = varCurrentProjectId)
        });
        Refresh(Requisitos);
        ${indentLines(stripSemi(fxReloadProjectReqs()), 8)};
        Set(varDraftItemReqLabel, _codeIn & " — " & _titleIn);
        Reset(s02_ddReq);
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Reset(s02_txtReqCode);
        Reset(s02_txtReqTitle);
        Set(varStatus, "Requisito '" & _codeIn & " — " & _titleIn & "' gravado na tabela Requisitos.")
    )
)`;

    const ddReqItemsFx = `ForAll(
    colProjReqs As _rqOpt,
    {
        Value: Coalesce(_rqOpt.'Código RQ', "RQ-01") & " — " & Coalesce(_rqOpt.Título, ""),
        ReqId: _rqOpt.ReqId,
        ReqCode: Coalesce(_rqOpt.'Código RQ', "RQ-01")
    }
)`;

    const ddPlatformItemsFx = `If(
    !IsBlank(Trim(varDraftItemPlatform)) && IsBlank(LookUp(colPlatforms, Value = varDraftItemPlatform)),
    Ungroup(
        Table(
            { Items: Table({ Value: varDraftItemPlatform }) },
            { Items: colPlatforms }
        ),
        Items
    ),
    colPlatforms
)`;

    const ddCompItemsFx = `ForAll(
    Filter(colEffectiveRates, Lower(Trim(Category)) = Lower(Trim(s02_ddCat.Selected.Value))) As _rtOpt,
    {
        Value: _rtOpt.Complexity,
        Opt: _rtOpt.Opt,
        Pess: _rtOpt.Pess
    }
)`;

    const saveItemFx = `If(
    !IsBlank(varCurrentProjectId) && !IsBlank(s02_ddReq.Selected.ReqId),
    With(
        {
            _targetReqId: s02_ddReq.Selected.ReqId,
            _targetReqCode: Coalesce(s02_ddReq.Selected.ReqCode, "RQ"),
            _prevReqId: varEditingItemPrevReqId,
            _descClean: If(
                IsBlank(Trim(s02_txtItemDesc.Text)),
                s02_ddCat.Selected.Value & " em " & s02_ddPlatform.Selected.Value,
                Trim(s02_txtItemDesc.Text)
            ),
            _platVal: Coalesce(s02_ddPlatform.Selected.Value, "Dynamics 365 Sales"),
            _catVal: Coalesce(s02_ddCat.Selected.Value, "Desenvolvimento"),
            _compVal: Coalesce(s02_ddComp.Selected.Value, "Média")
        },
        If(
            IsBlank(varEditingItemId),
            Patch('FitGap Items', Defaults('FitGap Items'), {
                'FitGap Item (atos_fitgapitem)': Left(_descClean, 800),
                Descrição: _descClean,
                'Plataforma ou recurso': _platVal,
                Categoria: _catVal,
                Complexidade: _compVal,
                Requisito: LookUp(Requisitos, Requisito = _targetReqId)
            }),
            Patch(
                'FitGap Items',
                LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = varEditingItemId),
                {
                    'FitGap Item (atos_fitgapitem)': Left(_descClean, 800),
                    Descrição: _descClean,
                    'Plataforma ou recurso': _platVal,
                    Categoria: _catVal,
                    Complexidade: _compVal,
                    Requisito: LookUp(Requisitos, Requisito = _targetReqId)
                }
            )
        );
        Refresh('FitGap Items');
        ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_targetReqId")), 8)};
        If(
            !IsBlank(_prevReqId) && _prevReqId <> _targetReqId,
            If(
                !IsBlank(LookUp(Requisitos, Requisito = _prevReqId).Requisito),
                If(
                    CountRows(Filter(colProjItems, ReqId = _prevReqId)) = 0,
                    ForAll(
                        ForAll(
                            Filter('Estimativas de Atividade', Requisito.Requisito = _prevReqId) As _oldEst0,
                            { EstId: _oldEst0.'Estimativa de Atividade' }
                        ) As _oldEst,
                        RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _oldEst.EstId)
                    );
                    RemoveIf('Estimativas de Atividade', Requisito.Requisito = _prevReqId),
                    ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_prevReqId")), 20)}
                )
            )
        );
        Refresh('Estimativas de Atividade');
        ${indentLines(stripSemi(fxReloadProjectEstimates()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
        Set(varDraftItemDesc, "");
        Set(varDraftItemPlatform, "Dynamics 365 Sales");
        Set(varDraftItemCat, "Desenvolvimento");
        Set(varDraftItemComp, "Média");
        Reset(s02_ddPlatform);
        Reset(s02_ddCat);
        Reset(s02_ddComp);
        Reset(s02_txtItemDesc);
        Set(varStatus, "Item Fit-Gap gravado e Estimativas de Atividade atualizadas para " & _targetReqCode & ".")
    )
)`;

    const clearItemEditFx = `Set(varEditingItemId, ${BLANK_GUID_FX});
Set(varEditingItemKey, "");
Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
Set(varDraftItemDesc, "");
Set(varDraftItemPlatform, "Dynamics 365 Sales");
Set(varDraftItemCat, "Desenvolvimento");
Set(varDraftItemComp, "Média");
Reset(s02_ddReq);
Reset(s02_ddPlatform);
Reset(s02_ddCat);
Reset(s02_ddComp);
Reset(s02_txtItemDesc);
Set(varStatus, "Formulário de item Fit-Gap limpo para novo lançamento.")`;

    const cascadeDeleteReqFx = `With(
    {
        _delRqId: ThisItem.ReqId,
        _delRqCode: ThisItem.Code
    },
    ForAll(
        ForAll(
            Filter('Estimativas de Atividade', Requisito.Requisito = _delRqId) As _estDel0,
            { EstId: _estDel0.'Estimativa de Atividade' }
        ) As _estDel,
        RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _estDel.EstId)
    );
    RemoveIf('Estimativas de Atividade', Requisito.Requisito = _delRqId);
    RemoveIf('FitGap Items', Requisito.Requisito = _delRqId);
    RemoveIf(Requisitos, Requisito = _delRqId);
    If(varSelectedReqId = _delRqId, Set(varSelectedReqId, ${BLANK_GUID_FX}));
    If(
        varEditingItemPrevReqId = _delRqId,
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX})
    );
    Refresh(Requisitos);
    Refresh('FitGap Items');
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectReqs()), 4)};
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-01") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Reset(s02_ddReq);
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Requisito " & _delRqCode & " e seus itens/estimativas foram removidos em cascata.")
)`;

    const editItemSelectFx = `Set(varEditingItemId, ThisItem.ItemId);
Set(varEditingItemKey, ThisItem.RowKey);
Set(varEditingItemPrevReqId, ThisItem.ReqId);
Set(varDraftItemReqLabel, ThisItem.ReqCode & " — " & ThisItem.ReqTitle);
Set(varDraftItemDesc, ThisItem.Description);
Set(varDraftItemPlatform, ThisItem.Platform);
Set(varDraftItemCat, ThisItem.Category);
Set(varDraftItemComp, ThisItem.Complexity);
Set(varSelectedReqId, ThisItem.ReqId);
Reset(s02_ddReq);
Reset(s02_ddPlatform);
Reset(s02_ddCat);
Reset(s02_ddComp);
Reset(s02_txtItemDesc);
Set(varStatus, "Editando item Fit-Gap de " & ThisItem.ReqCode & ".")`;

    const deleteItemFx = `With(
    {
        _itemId: ThisItem.ItemId,
        _itemReqId: ThisItem.ReqId,
        _itemReqCode: ThisItem.ReqCode,
        _deletedRowKey: ThisItem.RowKey
    },
    RemoveIf('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _itemId);
    If(
        varEditingItemKey = _deletedRowKey,
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX})
    );
    Refresh('FitGap Items');
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    If(
        !IsBlank(LookUp(Requisitos, Requisito = _itemReqId).Requisito),
        If(
            CountRows(Filter(colProjItems, ReqId = _itemReqId)) = 0,
            ForAll(
                ForAll(
                    Filter('Estimativas de Atividade', Requisito.Requisito = _itemReqId) As _delZeroEst0,
                    { EstId: _delZeroEst0.'Estimativa de Atividade' }
                ) As _delZeroEst,
                RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _delZeroEst.EstId)
            );
            RemoveIf('Estimativas de Atividade', Requisito.Requisito = _itemReqId);
            Refresh('Estimativas de Atividade');
            ${indentLines(stripSemi(fxReloadProjectEstimates()), 12)},
            ${indentLines(stripSemi(fxSyncRequirementEstimates("_itemReqId")), 12)}
        )
    );
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Item Fit-Gap removido e estimativas recalculadas para " & _itemReqCode & ".")
)`;

    const bodyYaml = `    s02_cntNewReqCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =58
        Width: =1118
        X: =234
        Y: =118

        s02_lblReqCodeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Código RQ"
            Width: =132
            X: =14
            Y: =4

        s02_txtReqCode As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: ="RQ-" & Text(CountRows(colProjReqs) + 1, "00")
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="RQ-01"
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =132
            X: =14
            Y: =22

        s02_lblReqTitleCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Título do Requisito"
            Width: =744
            X: =158
            Y: =4

        s02_txtReqTitle As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Descreva o requisito funcional/técnico avaliado em Dynamics 365 & Power Platform..."
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =744
            X: =158
            Y: =22

        s02_btnSaveReq As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveReqFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.5
            Text: ="+ Gravar Requisito"
            Width: =190
            X: =914
            Y: =20

    s02_cntNewItemCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =138
        Width: =1118
        X: =234
        Y: =182

        s02_lblItemReqCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Requisito (RQ)"
            Width: =232
            X: =16
            Y: =4

        s02_ddReq As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDraftItemReqLabel
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
${yamlProp("Items", ddReqItemsFx, 12)}
            Size: =9
            Value: =Value
            Width: =232
            X: =16
            Y: =22

        s02_lblItemPlatCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Tecnologia Dynamics 365 / Power Platform"
            Width: =256
            X: =258
            Y: =4

        s02_ddPlatform As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDraftItemPlatform
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
${yamlProp("Items", ddPlatformItemsFx, 12)}
            Size: =9
            Value: =Value
            Width: =256
            X: =258
            Y: =22

        s02_lblItemCatCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Categoria Fit-Gap"
            Width: =184
            X: =524
            Y: =4

        s02_ddCat As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDraftItemCat
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            Items: =colCategories
            Size: =9
            Value: =Value
            Width: =184
            X: =524
            Y: =22

        s02_lblItemCompCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Complexidade"
            Width: =170
            X: =718
            Y: =4

        s02_ddComp As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDraftItemComp
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
${yamlProp("Items", ddCompItemsFx, 12)}
            Size: =9
            Value: =Value
            Width: =170
            X: =718
            Y: =22

        s02_btnSaveItem As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveItemFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.5
            Text: =If(IsBlank(varEditingItemId), "+ Gravar Item", "Salvar Item")
            Width: =136
            X: =898
            Y: =22

        s02_btnClearItem As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(251, 250, 253, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
${yamlProp("OnSelect", clearItemEditFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8
            Text: ="Limpar"
            Width: =62
            X: =1040
            Y: =22

        s02_lblItemDescCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Descrição Técnica e Funcional do Item Fit-Gap (sem truncamento)"
            Width: =616
            X: =16
            Y: =54

        s02_lblItemHoursPreview As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="Prévia (" & Coalesce(s02_ddCat.Selected.Value, "-") & " / " & Coalesce(s02_ddComp.Selected.Value, "-") & "): Otim. " & Text(Coalesce(s02_ddComp.Selected.Opt, 0), "0.0") & "h • Média " & Text((Coalesce(s02_ddComp.Selected.Opt, 0) + Coalesce(s02_ddComp.Selected.Pess, 0)) / 2, "0.0") & "h • Pess. " & Text(Coalesce(s02_ddComp.Selected.Pess, 0), "0.0") & "h"
            Width: =462
            X: =640
            Y: =53

        s02_txtItemDesc As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDraftItemDesc
            Fill: =RGBA(251, 250, 253, 1)
            Height: =58
            HintText: ="Detalhe a entrega, entidade Dataverse, automação, formulário ou integração avaliada neste item..."
            Mode: =TextMode.MultiLine
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9.5
            Width: =1086
            X: =16
            Y: =72

    s02_cntMasterReqs As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =430
        Width: =344
        X: =234
        Y: =326

        s02_rectMasterHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =344
            X: =0
            Y: =0

        s02_lblMasterTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =9
            Text: ="Requisitos (" & CountRows(colProjReqs) & ")"
            Width: =200
            X: =12
            Y: =0

        s02_btnShowAllReqs As button:
            BorderThickness: =0
            Color: =If(IsBlank(varSelectedReqId), RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
            Fill: =If(IsBlank(varSelectedReqId), RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            FontWeight: =FontWeight.Bold
            Height: =24
${yamlProp("OnSelect", `Set(varSelectedReqId, ${BLANK_GUID_FX})`, 12)}
            RadiusBottomLeft: =10
            RadiusBottomRight: =10
            RadiusTopLeft: =10
            RadiusTopRight: =10
            Size: =7.5
            Text: ="Todos (" & CountRows(colProjItems) & ")"
            Width: =108
            X: =226
            Y: =5

        s02_galReqs As gallery.galleryVertical:
            Height: =394
            Items: =colReqDirectSummary
            Layout: =Layout.Vertical
            TemplateFill: =If(varSelectedReqId = ThisItem.ReqId, RGBA(243, 237, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =58
            Width: =344
            X: =0
            Y: =34

            s02_rectMasterSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =344
                X: =0
                Y: =57

            s02_btnSelectReq As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =If(varSelectedReqId = ThisItem.ReqId, RGBA(127, 53, 253, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =24
                OnSelect: |-
                    =Set(varSelectedReqId, If(varSelectedReqId = ThisItem.ReqId, ${BLANK_GUID_FX}, ThisItem.ReqId));
                    Set(varDraftItemReqLabel, ThisItem.Code & " — " & ThisItem.Title);
                    Reset(s02_ddReq)
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: =ThisItem.Code
                Width: =64
                X: =10
                Y: =8

            s02_lblMasterReqMeta As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.5
                Text: =ThisItem.ItemCount & " it. • " & Text(ThisItem.Avg, "0.0") & "h"
                Width: =72
                X: =10
                Y: =35

            s02_lblMasterReqTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =46
                OnSelect: |-
                    =Set(varSelectedReqId, If(varSelectedReqId = ThisItem.ReqId, ${BLANK_GUID_FX}, ThisItem.ReqId));
                    Set(varDraftItemReqLabel, ThisItem.Code & " — " & ThisItem.Title);
                    Reset(s02_ddReq)
                Size: =8.5
                Text: =ThisItem.Title
                Width: =222
                X: =82
                Y: =6

            s02_icoTrashReq As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =20
                Icon: =Icon.Trash
${yamlProp("OnSelect", cascadeDeleteReqFx, 16)}
                Width: =20
                X: =312
                Y: =18

    s02_cntDetailItems As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =430
        Width: =762
        X: =590
        Y: =326

        s02_rectDetailHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =762
            X: =0
            Y: =0

        s02_lblDetailTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =9
            Text: ="Itens Fit-Gap (" & CountRows(Filter(colProjItems, IsBlank(varSelectedReqId) || ReqId = varSelectedReqId)) & ")"
            Width: =420
            X: =12
            Y: =0

        s02_lblDetailHoursHdr As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="HORAS O / M / P   |   AÇÕES"
            Width: =260
            X: =488
            Y: =0

        s02_galItems As gallery.galleryVertical:
            Height: =394
            Items: =Filter(colProjItems, IsBlank(varSelectedReqId) || ReqId = varSelectedReqId)
            Layout: =Layout.Vertical
            TemplateFill: =If(!IsBlank(varEditingItemKey) && ThisItem.RowKey = varEditingItemKey, RGBA(243, 237, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =80
            Width: =762
            X: =0
            Y: =34

            s02_rectItemSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =762
                X: =0
                Y: =79

            s02_btnItemRqBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.5
                Text: =ThisItem.ReqCode
                Width: =56
                X: =10
                Y: =6

            s02_btnItemPlatBadge As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.5
                Text: =ThisItem.Platform
                Width: =228
                X: =72
                Y: =6

            s02_btnItemCatBadge As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.5
                Text: =ThisItem.Category & " • " & ThisItem.Complexity
                Width: =238
                X: =306
                Y: =6

            s02_lblItemDescRow As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Normal
                Height: =46
                Size: =8.5
                Text: =ThisItem.Description
                Width: =536
                X: =10
                Y: =29

            s02_lblItemOmp As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
                Text: =Text(ThisItem.Opt, "0.0") & " / " & Text(ThisItem.Avg, "0.0") & " / " & Text(ThisItem.Pess, "0.0") & " h"
                Width: =132
                X: =554
                Y: =22

            s02_icoEditItem As icon.Edit:
                Color: =RGBA(90, 23, 154, 1)
                Height: =22
                Icon: =Icon.Edit
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Width: =22
                X: =698
                Y: =28

            s02_icoTrashItem As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =22
                Icon: =Icon.Trash
${yamlProp("OnSelect", deleteItemFx, 16)}
                Width: =22
                X: =728
                Y: =28`;

    return renderShell("s02", 2, {
        screenName: "ScrFitGap",
        bodyYaml,
        extraResetFx: [
            "Reset(s02_txtReqCode);",
            "Reset(s02_txtReqTitle);",
            "Reset(s02_ddReq);",
            "Reset(s02_ddPlatform);",
            "Reset(s02_ddCat);",
            "Reset(s02_ddComp);",
            "Reset(s02_txtItemDesc);"
        ].join("\n")
    });
}

module.exports = {
    buildScrPortfolio,
    buildScrOverview,
    buildScrFitGap
};
