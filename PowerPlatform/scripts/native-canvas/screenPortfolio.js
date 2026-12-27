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
    fxWithActionFeedback,
    fxFormatElapsedMinutes,
    fxBuildDecisionSummaryExpr,
    fxRefreshUsersAndParams,
    fxEnqueuePushNotification,
    fxRefreshMyPushNotifications,
    fxSaveAttachmentsFromControl,
    fxRefreshMasterCatalogs,
    fxBuildPortfolioLive,
    fxLoadProjectAndRecalc,
    fxCloneBudget,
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
    const createFromFormFx = `Set(varActionModalTitle, "Criando novo orçamento e anexos...");
Set(varActionModalDoneTitle, "Orçamento criado com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _codeIn: If(IsBlank(Trim(s00_txtNewCode.Text)), "PROP-" & Text(Now(), "yyyymmdd-hhmm"), Trim(s00_txtNewCode.Text)),
        _nameIn: If(IsBlank(Trim(s00_txtNewProjName.Text)), "Novo Orçamento Dynamics 365", Trim(s00_txtNewProjName.Text)),
        _cliIn: If(IsBlank(Trim(s00_txtNewClient.Text)), "Cliente Corporativo", Trim(s00_txtNewClient.Text)),
        _dtIn: Coalesce(s00_dpRefDate.SelectedDate, Today()),
        _estNameIn: Coalesce(s00_ddNewEstimator.Selected.FullName, ""),
        _estEmailIn: Coalesce(s00_ddNewEstimator.Selected.Email, "")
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
            'Criado por': Coalesce(varCurrentUserName, User().FullName),
            'Responsável pela estimativa': Coalesce(s00_ddNewEstimator.Selected.FullName, ""),
            'E-mail do responsável': Coalesce(s00_ddNewEstimator.Selected.Email, ""),
            'Início do ciclo atual': Text(Now(), "yyyy-mm-ddThh:nn:ss"),
            'Tempo de estimativa (min)': 0,
            'Etapa comercial': "Em Estimativa",
            'Código da proposta': _codeIn,
            'SDM responsável': "",
            'Destinatário no cliente': "",
            'Governança comercial': JSON(
                {
                    Stage: "Em Estimativa",
                    ProposalCode: _codeIn,
                    ValidityDays: 30,
                    EstimationStartedAt: Text(_dtIn, "yyyy-mm-dd"),
                    CreatedByPm: Coalesce(varCurrentUserName, User().FullName),
                    EstimatorName: _estNameIn,
                    EstimatorEmail: Lower(Trim(_estEmailIn)),
                    EstStartedIso: Text(Now(), "yyyy-mm-ddThh:nn:ss"),
                    EstElapsedMin: 0
                },
                JSONFormat.Compact
            ),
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
    Set(varCurrentProjectId, varNewProjId);
    Set(varProjGuidStr, Text(varNewProjId));
    Refresh(Projetos);
    ${indentLines(stripSemi(fxSaveAttachmentsFromControl("s00_attNewPmFiles", "Apoio PM")), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varNewProjId")), 4)};
    If(
        !IsBlank(Trim(_estEmailIn)),
        ${indentLines(
            stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"ATRIBUICAO_ESTIMATIVA\"",
                    stageExpr: "\"Em Estimativa\"",
                    targetRolesExpr: "\"ANALISTA\"",
                    requiresDecisionExpr: "\"Sim\"",
                    targetEmailsExpr: "Coalesce(s00_ddNewEstimator.Selected.Email, \"\")",
                    targetNamesExpr: "Coalesce(s00_ddNewEstimator.Selected.FullName, \"\")",
                    subjectExpr: "\"[Nova Estimativa Atribuída] \" & _codeIn & \" — \" & _nameIn",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Orçamento atribuído por \" & Coalesce(varCurrentUserName, User().FullName) & \" para elaboração da estimativa Fit-Gap em Dynamics 365 & Power Platform.\"",
                    projGuidStrExpr: "varProjGuidStr"
                })
            ),
            8
        )};
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)}
    );
    Reset(s00_txtNewCode);
    Reset(s00_txtNewProjName);
    Reset(s00_txtNewClient);
    Reset(s00_dpRefDate);
    Reset(s00_ddNewEstimator);
    Reset(s00_attNewPmFiles);
    Set(varShowNewBudgetModal, false);
    Set(varStatus, "Orçamento '" & _codeIn & " — " & _nameIn & "' criado com sucesso.");
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true);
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
IfError(Refresh('Anexos do Orçamento'), false);
${stripSemi(fxRefreshUsersAndParams())};
${stripSemi(fxRefreshMasterCatalogs())};
${stripSemi(fxBuildPortfolioLive())};
${stripSemi(fxRefreshMyPushNotifications())};
If(
    !IsBlank(varCurrentProjectId),
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varCurrentProjectId")), 4)}
);
Set(varStatus, "Dados atualizados com sucesso.")`;

    const galleryItemsFx = `Filter(
    colPortfolioLive,
    (!varShowOnlySlaAlerts || SlaStatus = "CRITICO" || SlaStatus = "ATENCAO") &&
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

    const rowSlaFillFx = `Switch(
    ThisItem.SlaStatus,
    "CRITICO", RGBA(180, 35, 24, 1),
    "ATENCAO", RGBA(180, 83, 9, 1),
    "CONCLUIDO", RGBA(110, 96, 145, 1),
    RGBA(16, 124, 65, 1)
)`;

    const rowMarginFormula = `If(
    varPrivacyMode,
    "Modo Reunião",
    With(
        {
            mVal: Coalesce(ThisItem.MarginPct, 0),
            sVal: Coalesce(ThisItem.SafetyPct, 0)
        },
        Text(Round(If(Abs(mVal) > 1, mVal, mVal * 100), 2)) & "% / " & Text(Round(If(Abs(sVal) > 1, sVal, sVal * 100), 2)) & "%"
    )
)`;

    const rowEstimatorFormula = `Coalesce(ThisItem.EstimatorName, "Não atribuído") & " • " & ${fxFormatElapsedMinutes("ThisItem.EstElapsedMin")}`;

    const rowPriceFormula = `If(
    varPrivacyMode,
    "R$ ••••••",
    "R$ " & Text(Coalesce(ThisItem.EstimatedPrice, 0), "#,##0.00", "pt-BR")
)`;

    const openProjectFx = `${stripSemi(fxLoadProjectAndRecalc("ThisItem.ProjectId"))};
Set(varShowNewBudgetModal, false);
Set(varShowCompareModal, false);
Set(varStatus, "Orçamento carregado: " & ThisItem.Name);
Navigate(ScrFitGap, ScreenTransition.Fade)`;

    const cloneProjectFx = `If(
    !Coalesce(varCanCreateBudget, false),
    Notify("Seu perfil não possui alçada para duplicar orçamentos.", NotificationType.Warning),
    Set(varActionModalTitle, "Duplicando orçamento completo...");
    Set(varActionModalDoneTitle, "Orçamento duplicado com sucesso!");
    Set(varActionDoneTick, false);
    Set(varActionModalPhase, "LOADING");
    ${indentLines(stripSemi(fxCloneBudget("ThisItem.ProjectId")), 4)};
    Set(varShowNewBudgetModal, false);
    Set(varShowCompareModal, false);
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true);
    Navigate(ScrFitGap, ScreenTransition.Fade)
)`;

    const cascadeDeleteProjectFx = `If(
    !Coalesce(varCanCreateBudget, false),
    Notify("Seu perfil não possui alçada para excluir orçamentos.", NotificationType.Warning),
    ${indentLines(
        fxWithActionFeedback(
            "\"Excluindo orçamento e itens vinculados...\"",
            "\"Orçamento excluído com sucesso!\"",
            `With(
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
        IfError(RemoveIf('Anexos do Orçamento', Projeto.Projeto = _delId), false);
        RemoveIf(Feriados, 'Projeto (vazio = global)'.Projeto = _delId);
        RemoveIf(Requisitos, Projeto.Projeto = _delId);
        Remove(Projetos, LookUp(Projetos, Projeto = _delId));
        Refresh(Projetos);
        ${indentLines(stripSemi(fxBuildPortfolioLive()), 8)};
        If(
            !IsBlank(varCurrentProjectId) && varCurrentProjectId = _delId,
            ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos).Projeto")), 12)}
        );
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)};
        Set(varStatus, "Orçamento '" & _delName & "' excluído com sucesso.")
    )`
        ),
        4
    )}
)`;

    const toggleSlaFilterFx = `Set(varShowOnlySlaAlerts, !varShowOnlySlaAlerts);
Set(varStatus, If(varShowOnlySlaAlerts, "Exibindo apenas orçamentos com alerta de SLA ou validade.", "Filtro de alertas SLA desativado."))`;

    const openCompareModalFx = `If(
    CountRows(colPortfolioLive) = 0,
    Set(varStatus, "Cadastre ao menos um orçamento na carteira para abrir o comparador."),
    If(
        IsBlank(Trim(varCompareCodeA)) ||
        IsBlank(LookUp(colPortfolioLive, (Coalesce(ProposalCode, "S/C") & " — " & Coalesce(Name, "Orçamento")) = varCompareCodeA)),
        With(
            {
                _cpFirst: First(colPortfolioLive)
            },
            Set(varCompareCodeA, Coalesce(_cpFirst.ProposalCode, "S/C") & " — " & Coalesce(_cpFirst.Name, "Orçamento"))
        )
    );
    If(
        IsBlank(Trim(varCompareCodeB)) ||
        IsBlank(LookUp(colPortfolioLive, (Coalesce(ProposalCode, "S/C") & " — " & Coalesce(Name, "Orçamento")) = varCompareCodeB)),
        With(
            {
                _cpSecond: If(CountRows(colPortfolioLive) >= 2, Index(colPortfolioLive, 2), First(colPortfolioLive))
            },
            Set(varCompareCodeB, Coalesce(_cpSecond.ProposalCode, "S/C") & " — " & Coalesce(_cpSecond.Name, "Orçamento"))
        )
    );
    Reset(s00_ddCompA);
    Reset(s00_ddCompB);
    Set(varShowNewBudgetModal, false);
    Set(varShowCompareModal, true)
)`;

    const compareDropdownItemsFx = `ForAll(
    colPortfolioLive As _cpOpt,
    {
        Value: Coalesce(_cpOpt.ProposalCode, "S/C") & " — " & Coalesce(_cpOpt.Name, "Orçamento"),
        ProjectId: _cpOpt.ProjectId,
        Name: _cpOpt.Name,
        Client: _cpOpt.Client,
        Stage: _cpOpt.Stage,
        AverageHours: _cpOpt.AverageHours,
        EstimatedPrice: _cpOpt.EstimatedPrice,
        SafetyPct: _cpOpt.SafetyPct,
        MarginPct: _cpOpt.MarginPct,
        SlaLabel: _cpOpt.SlaLabel
    }
)`;

    const clearFiltersFx = `Reset(s00_txtSearch);
Reset(s00_ddStage);
Set(varShowOnlySlaAlerts, false);
Set(varStatus, "Filtros da carteira limpos.")`;

    const filterSummaryFx = `With(
    {
        _fltPort: ${indentLines(galleryItemsFx, 8).trim()}
    },
    "Exibindo " & CountRows(_fltPort) & " de " & CountRows(colPortfolioLive) & " • " & Text(Coalesce(Sum(_fltPort, AverageHours), 0), "0.0") & " h • " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(_fltPort, EstimatedPrice), 0), "#,##0.00", "pt-BR"))
)`;

    const emptyVisibleFx = `CountRows(${indentLines(galleryItemsFx, 4).trim()}) = 0`;
    const gridVisibleFx = `CountRows(${indentLines(galleryItemsFx, 4).trim()}) > 0`;

    const emptyActionFx = `If(
    CountRows(colPortfolioLive) = 0,
    If(
        CountRows(colNonPmEstimators) = 0,
${indentLines(stripSemi(fxRefreshUsersAndParams()), 8)}
    );
    Set(varShowCompareModal, false);
    Set(varShowNewBudgetModal, true);
    Reset(s00_txtNewCode);
    Reset(s00_txtNewProjName);
    Reset(s00_txtNewClient);
    Reset(s00_dpRefDate);
    Reset(s00_ddNewEstimator);
    Reset(s00_attNewPmFiles),
    Reset(s00_txtSearch);
    Reset(s00_ddStage);
    Set(varShowOnlySlaAlerts, false);
    Set(varStatus, "Filtros da carteira limpos.")
)`;

    const kpiCardsYaml = [
        renderPortfolioKpiCard("s00_cntKpi1", 20, 321, {
            titleText: "TOTAL EM CARTEIRA",
            valueFx: `CountRows(colPortfolioLive) & " orçamento(s)"`,
            subFx: `Text(Coalesce(Sum(colPortfolioLive, AverageHours), 0), "0.0") & " h  •  Alertas SLA: " & CountRows(Filter(colPortfolioLive, SlaStatus = "CRITICO" || SlaStatus = "ATENCAO"))`,
            accentRgba: "RGBA(90, 23, 154, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi2", 355, 321, {
            titleText: "EM NEGOCIAÇÃO NO CLIENTE",
            valueFx: `CountRows(Filter(colPortfolioLive, Stage = "Enviada ao Cliente")) & " proposta(s)"`,
            subFx: `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Enviada ao Cliente"), EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            accentRgba: "RGBA(0, 118, 168, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi3", 690, 321, {
            titleText: "APROVADOS (GO)",
            valueFx: `CountRows(Filter(colPortfolioLive, Stage = "Go")) & " aprovado(s)"`,
            subFx: `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Go"), EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            borderRgba: "RGBA(183, 228, 199, 1)",
            accentRgba: "RGBA(16, 124, 65, 1)",
            titleColorRgba: "RGBA(16, 124, 65, 1)",
            valColorRgba: "RGBA(16, 124, 65, 1)"
        }),
        renderPortfolioKpiCard("s00_cntKpi4", 1025, 321, {
            titleText: "VALOR TOTAL ESTIMADO",
            valueFx: `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0), "#,##0.00", "pt-BR"))`,
            subFx: `If(varPrivacyMode, "Modo Reunião ativo", "Portfólio Dynamics 365 & Power Platform")`,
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
            Size: =9
            Width: =330
            X: =14
            Y: =12

        s00_ddStage As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: ="Todas as etapas"
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            Items: =colStageFilters
            Size: =9
            Value: =Value
            Width: =184
            X: =352
            Y: =12

        s00_btnSlaFilter As button:
            BorderColor: =If(varShowOnlySlaAlerts, RGBA(180, 35, 24, 1), RGBA(245, 158, 11, 1))
            BorderThickness: =1
            Color: =If(varShowOnlySlaAlerts, RGBA(255, 255, 255, 1), RGBA(180, 83, 9, 1))
            Fill: =If(varShowOnlySlaAlerts, RGBA(180, 35, 24, 1), RGBA(255, 244, 229, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(180, 35, 24, 1)
${yamlProp("OnSelect", toggleSlaFilterFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: =If(varShowOnlySlaAlerts, "Alertas SLA: ON", "Alertas SLA")
            Width: =126
            X: =544
            Y: =12

        s00_btnOpenCompare As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(243, 235, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openCompareModalFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Comparar"
            Width: =104
            X: =678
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
            Size: =8.2
            Text: ="Limpar Filtros"
            Width: =106
            X: =790
            Y: =12

        s00_lblFilterSummary As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8.2
${yamlProp("Text", filterSummaryFx, 12)}
            Width: =408
            X: =904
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
            Size: =8
            Text: ="CÓDIGO"
            Width: =96
            X: =14
            Y: =0

        s00_lblColProject As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="NOME DO PROJETO"
            Width: =216
            X: =116
            Y: =0

        s00_lblColClient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="CLIENTE"
            Width: =126
            X: =338
            Y: =0

        s00_lblColStage As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="ETAPA"
            Width: =122
            X: =470
            Y: =0

        s00_lblColSla As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="SLA / PRAZO"
            Width: =118
            X: =598
            Y: =0

        s00_lblColSdm As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="SDM"
            Width: =102
            X: =722
            Y: =0

        s00_lblColRecipient As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="DESTINATÁRIO"
            Width: =104
            X: =830
            Y: =0

        s00_lblColHours As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="HORAS MÉD."
            Width: =78
            X: =940
            Y: =0

        s00_lblColPrice As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="VALOR ESTIMADO"
            Width: =112
            X: =1024
            Y: =0

        s00_lblColAction As label:
            Align: =Align.Center
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="AÇÕES"
            Width: =170
            X: =1144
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
                DisplayMode: =If(CountRows(colPortfolioLive) = 0, If(Coalesce(varCanCreateBudget, true), DisplayMode.Edit, DisplayMode.Disabled), DisplayMode.Edit)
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
                Height: =24
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.8
                Text: =ThisItem.ProposalCode
                Width: =96
                X: =14
                Y: =8

            s00_lblRowMargin As label:
                Color: =RGBA(110, 96, 145, 1)
                Height: =20
                OnSelect: =Select(s00_btnOpenProj)
                Size: =7.3
${yamlProp("Text", rowMarginFormula, 16)}
                Width: =96
                X: =14
                Y: =33

            s00_lblRowProject As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =26
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.8
                Text: =ThisItem.Name
                Width: =216
                X: =116
                Y: =5

            s00_lblRowEstimator As label:
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                FontWeight: =FontWeight.Semibold
                Height: =22
                Size: =7.2
${yamlProp("Text", rowEstimatorFormula, 16)}
                Width: =216
                X: =116
                Y: =32

            s00_lblRowClient As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.5
                Text: =ThisItem.Client
                Width: =126
                X: =338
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
                Size: =7.5
                Text: =ThisItem.Stage
                Width: =118
                X: =472
                Y: =17

            s00_btnRowSla As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", rowSlaFillFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =26
                RadiusBottomLeft: =13
                RadiusBottomRight: =13
                RadiusTopLeft: =13
                RadiusTopRight: =13
                Size: =7.3
                Text: =Coalesce(ThisItem.SlaLabel, "No Prazo")
                Width: =114
                X: =600
                Y: =17

            s00_lblRowSdm As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.2
                Text: =If(IsBlank(Trim(ThisItem.SdmName)), "—", ThisItem.SdmName)
                Width: =102
                X: =722
                Y: =6

            s00_lblRowRecipient As label:
                Color: =RGBA(55, 45, 82, 1)
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =8.2
                Text: =If(IsBlank(Trim(ThisItem.ClientRecipientName)), "—", ThisItem.ClientRecipientName)
                Width: =104
                X: =830
                Y: =6

            s00_lblRowHours As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
                Text: =Text(Coalesce(ThisItem.AverageHours, 0), "0.0") & " h"
                Width: =78
                X: =940
                Y: =6

            s00_lblRowPrice As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =48
                OnSelect: =Select(s00_btnOpenProj)
                Size: =9
${yamlProp("Text", rowPriceFormula, 16)}
                Width: =112
                X: =1024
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
                Size: =8.2
                Text: ="Abrir"
                Width: =58
                X: =1144
                Y: =14

            s00_btnCloneRow As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =If(Coalesce(varCanCreateBudget, false), DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(243, 235, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", cloneProjectFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8
                Text: ="Duplicar"
                Width: =72
                X: =1208
                Y: =14

            s00_icoDeleteProj As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                DisplayMode: =If(Coalesce(varCanCreateBudget, false), DisplayMode.Edit, DisplayMode.Disabled)
                Height: =24
                Icon: =Icon.Trash
${yamlProp("OnSelect", cascadeDeleteProjectFx, 16)}
                Width: =24
                X: =1288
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

        s00_cntNewModal As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(255, 255, 255, 1)
            Height: =660
            Visible: =varShowNewBudgetModal
            Width: =720
            X: =323
            Y: =54

            s00_rectModalHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =48
                Width: =720
                X: =0
                Y: =0

            s00_icoAdd As icon.Add:
                Color: =RGBA(127, 240, 255, 1)
                DisplayMode: =If(Coalesce(varCanCreateBudget, true), DisplayMode.Edit, DisplayMode.Disabled)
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
                Width: =380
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
                Width: =212
                X: =448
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
                X: =670
                Y: =9

            s00_lblModalSub As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Normal
                Height: =20
                Size: =8.3
                Text: ="Informe os dados iniciais, o analista responsável e anexe documentos de apoio para iniciar a estimativa."
                Width: =672
                X: =24
                Y: =56

            s00_lblNewNameCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Nome do Orçamento"
                Width: =380
                X: =24
                Y: =82

            s00_txtNewProjName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Ex.: Implantação Dynamics 365 Sales & Customer Service"
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Width: =380
                X: =24
                Y: =102

            s00_lblNewClientCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Cliente"
                Width: =276
                X: =420
                Y: =82

            s00_txtNewClient As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Nome da empresa cliente..."
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Width: =276
                X: =420
                Y: =102

            s00_lblNewCodeCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Código da Proposta"
                Width: =328
                X: =24
                Y: =146

            s00_txtNewCode As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Ex.: AOD-2026 (opcional)"
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Width: =328
                X: =24
                Y: =166

            s00_lblRefDateCaption As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Data de Início Prevista"
                Width: =328
                X: =368
                Y: =146

            s00_dpRefDate As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Today()
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Size: =9
                Width: =328
                X: =368
                Y: =166

            s00_lblNewEstimatorCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Responsável pela Estimativa (Analista / Especialista)"
                Width: =672
                X: =24
                Y: =210

            s00_ddNewEstimator As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Items: |-
                    =Ungroup(
                        Table(
                            {
                                Items: Table({
                                    Value: "Selecione o Analista / Especialista...",
                                    FullName: "",
                                    Email: "",
                                    DisplayLabel: "Selecione o Analista / Especialista..."
                                })
                            },
                            {
                                Items: ForAll(
                                    colNonPmEstimators As _npe0,
                                    {
                                        Value: _npe0.DisplayLabel,
                                        FullName: _npe0.FullName,
                                        Email: _npe0.Email,
                                        DisplayLabel: _npe0.DisplayLabel
                                    }
                                )
                            }
                        ),
                        Items
                    )
                Size: =9
                Value: =Value
                Width: =672
                X: =24
                Y: =230

            s00_lblNewPmFilesCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =8.3
                Text: ="Arquivos de Suporte p/ Estimativa (RFP, Escopo, Planilhas)"
                Width: =672
                X: =24
                Y: =274

            s00_attNewPmFiles As attachments:
                AddAttachmentText: ="Anexar documento de apoio"
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =132
                MaxAttachments: =6
                MaxAttachmentSize: =7
                NoAttachmentsText: ="Nenhum arquivo de apoio anexado"
                Size: =8.5
                Width: =672
                X: =24
                Y: =294

            s00_rectModalDefaultsBg As rectangle:
                Fill: =RGBA(246, 242, 255, 1)
                Height: =44
                Width: =672
                X: =24
                Y: =438

            s00_lblModalDefaultsInfo As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Normal
                Height: =36
                Size: =8
                Text: ="Premissas iniciais aplicadas: Segurança 40% • Margem 35% • Impostos 11,05% • Adicional 5% • 8h/dia (editáveis em Equipe & Premissas)."
                Width: =648
                X: =36
                Y: =442

            s00_rectModalFooterSep As rectangle:
                Fill: =RGBA(230, 222, 248, 1)
                Height: =1
                Width: =720
                X: =0
                Y: =594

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
                Width: =128
                X: =388
                Y: =608

            s00_btnConfirmNew As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =If(Coalesce(varCanCreateBudget, true), DisplayMode.Edit, DisplayMode.Disabled)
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
                Width: =168
                X: =528
                Y: =608

    s00_cntCompareOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.62)
        Height: =768
        Visible: =varShowCompareModal
        Width: =1366
        X: =0
        Y: =0

        s00_cntCompareModal As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(255, 255, 255, 1)
            Height: =540
            Visible: =varShowCompareModal
            Width: =1040
            X: =163
            Y: =114

            s00_rectCompHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =48
                Width: =1040
                X: =0
                Y: =0

            s00_lblCompTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =11.5
                Text: ="Comparativo Lado a Lado de Orçamentos"
                Width: =480
                X: =20
                Y: =8

            s00_btnCompTechBadge As button:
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
                Width: =216
                X: =702
                Y: =12

            s00_btnCloseCompare As button:
                BorderColor: =RGBA(127, 240, 255, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
                OnSelect: =Set(varShowCompareModal, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Fechar"
                Width: =88
                X: =932
                Y: =9

            s00_cntCompSelBar As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(246, 242, 255, 1)
                Height: =68
                Width: =1000
                X: =20
                Y: =58

                s00_lblCompCapA As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =18
                    Size: =7.8
                    Text: ="ORÇAMENTO BASE (A)"
                    Width: =456
                    X: =16
                    Y: =6

                s00_ddCompA As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =varCompareCodeA
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =32
${yamlProp("Items", compareDropdownItemsFx, 20)}
                    OnChange: =Set(varCompareCodeA, Self.Selected.Value)
                    Size: =9
                    Value: =Value
                    Width: =456
                    X: =16
                    Y: =26

                s00_lblCompVs As label:
                    Align: =Align.Center
                    Color: =RGBA(127, 53, 253, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    Size: =9.5
                    Text: ="VS"
                    Width: =44
                    X: =478
                    Y: =26

                s00_lblCompCapB As label:
                    Color: =RGBA(0, 118, 168, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =18
                    Size: =7.8
                    Text: ="ORÇAMENTO COMPARADO (B)"
                    Width: =456
                    X: =528
                    Y: =6

                s00_ddCompB As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =varCompareCodeB
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =32
${yamlProp("Items", compareDropdownItemsFx, 20)}
                    OnChange: =Set(varCompareCodeB, Self.Selected.Value)
                    Size: =9
                    Value: =Value
                    Width: =456
                    X: =528
                    Y: =26

            s00_cntCompTable As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(255, 255, 255, 1)
                Height: =338
                Width: =1000
                X: =20
                Y: =138

                s00_rectCompTblHdr As rectangle:
                    Fill: =RGBA(37, 8, 74, 1)
                    Height: =36
                    Width: =1000
                    X: =0
                    Y: =0

                s00_lblCompColMetric As label:
                    Color: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8
                    Text: ="DIMENSÃO EXECUTIVA"
                    Width: =196
                    X: =16
                    Y: =0

                s00_lblCompColA As label:
                    Color: =RGBA(218, 206, 248, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8
                    Text: ="ORÇAMENTO A"
                    Width: =248
                    X: =224
                    Y: =0

                s00_lblCompColB As label:
                    Color: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8
                    Text: ="ORÇAMENTO B"
                    Width: =248
                    X: =484
                    Y: =0

                s00_lblCompColDelta As label:
                    Color: =RGBA(255, 255, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8
                    Text: ="VARIAÇÃO (B − A)"
                    Width: =240
                    X: =744
                    Y: =0

                s00_rectCompSep1 As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1000
                    X: =0
                    Y: =86

                s00_lblCompR1Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Cliente"
                    Width: =196
                    X: =16
                    Y: =37

                s00_lblCompR1A As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompA.Selected.Client, "—")
                    Width: =248
                    X: =224
                    Y: =37

                s00_lblCompR1B As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompB.Selected.Client, "—")
                    Width: =248
                    X: =484
                    Y: =37

                s00_lblCompR1Delta As label:
                    Color: =RGBA(110, 96, 145, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.5
                    Text: =If(Lower(Trim(Coalesce(s00_ddCompA.Selected.Client, ""))) = Lower(Trim(Coalesce(s00_ddCompB.Selected.Client, ""))), "Mesmo cliente", "Clientes distintos")
                    Width: =240
                    X: =744
                    Y: =37

                s00_rectCompSep2 As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1000
                    X: =0
                    Y: =136

                s00_lblCompR2Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Etapa Comercial"
                    Width: =196
                    X: =16
                    Y: =87

                s00_lblCompR2A As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompA.Selected.Stage, "—")
                    Width: =248
                    X: =224
                    Y: =87

                s00_lblCompR2B As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompB.Selected.Stage, "—")
                    Width: =248
                    X: =484
                    Y: =87

                s00_lblCompR2Delta As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.3
                    Text: =If(Coalesce(s00_ddCompA.Selected.Stage, "") = Coalesce(s00_ddCompB.Selected.Stage, ""), "Mesma etapa", Coalesce(s00_ddCompA.Selected.Stage, "—") & " → " & Coalesce(s00_ddCompB.Selected.Stage, "—"))
                    Width: =240
                    X: =744
                    Y: =87

                s00_rectCompSep3 As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1000
                    X: =0
                    Y: =186

                s00_lblCompR3Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Horas Médias (Δ h)"
                    Width: =196
                    X: =16
                    Y: =137

                s00_lblCompR3A As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =9.2
                    Text: =Text(Coalesce(s00_ddCompA.Selected.AverageHours, 0), "0.0") & " h"
                    Width: =248
                    X: =224
                    Y: =137

                s00_lblCompR3B As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =9.2
                    Text: =Text(Coalesce(s00_ddCompB.Selected.AverageHours, 0), "0.0") & " h"
                    Width: =248
                    X: =484
                    Y: =137

                s00_lblCompR3Delta As label:
                    Color: =If(Coalesce(s00_ddCompB.Selected.AverageHours, 0) > Coalesce(s00_ddCompA.Selected.AverageHours, 0), RGBA(180, 83, 9, 1), Coalesce(s00_ddCompB.Selected.AverageHours, 0) < Coalesce(s00_ddCompA.Selected.AverageHours, 0), RGBA(16, 124, 65, 1), RGBA(90, 23, 154, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.8
                    Text: |-
                        =With(
                            {
                                _hA: Coalesce(s00_ddCompA.Selected.AverageHours, 0),
                                _hB: Coalesce(s00_ddCompB.Selected.AverageHours, 0)
                            },
                            With(
                                {
                                    _dH: _hB - _hA
                                },
                                If(_dH > 0, "+", "") & Text(_dH, "0.0") & " h" & If(_hA > 0, " (" & If(_dH > 0, "+", "") & Text(Round((_dH / _hA) * 100, 1), "0.0") & "%)", "")
                            )
                        )
                    Width: =240
                    X: =744
                    Y: =137

                s00_rectCompSep4 As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1000
                    X: =0
                    Y: =236

                s00_lblCompR4Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Investimento Estimado"
                    Width: =196
                    X: =16
                    Y: =187

                s00_lblCompR4A As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =9.2
${yamlProp("Text", 'If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(s00_ddCompA.Selected.EstimatedPrice, 0), "#,##0.00", "pt-BR"))', 20)}
                    Width: =248
                    X: =224
                    Y: =187

                s00_lblCompR4B As label:
                    Color: =RGBA(0, 118, 168, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =9.2
${yamlProp("Text", 'If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(s00_ddCompB.Selected.EstimatedPrice, 0), "#,##0.00", "pt-BR"))', 20)}
                    Width: =248
                    X: =484
                    Y: =187

                s00_lblCompR4Delta As label:
                    Color: =If(varPrivacyMode, RGBA(110, 96, 145, 1), Coalesce(s00_ddCompB.Selected.EstimatedPrice, 0) > Coalesce(s00_ddCompA.Selected.EstimatedPrice, 0), RGBA(180, 83, 9, 1), Coalesce(s00_ddCompB.Selected.EstimatedPrice, 0) < Coalesce(s00_ddCompA.Selected.EstimatedPrice, 0), RGBA(16, 124, 65, 1), RGBA(90, 23, 154, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.6
                    Text: |-
                        =If(
                            varPrivacyMode,
                            "Modo Reunião (R$ ••••••)",
                            With(
                                {
                                    _pA: Coalesce(s00_ddCompA.Selected.EstimatedPrice, 0),
                                    _pB: Coalesce(s00_ddCompB.Selected.EstimatedPrice, 0)
                                },
                                With(
                                    {
                                        _dP: _pB - _pA
                                    },
                                    If(_dP > 0, "+R$ ", _dP < 0, "-R$ ", "R$ ") & Text(Abs(_dP), "#,##0.00", "pt-BR") & If(_pA > 0, " (" & If(_dP > 0, "+", "") & Text(Round((_dP / _pA) * 100, 1), "0.0") & "%)", "")
                                )
                            )
                        )
                    Width: =240
                    X: =744
                    Y: =187

                s00_rectCompSep5 As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1000
                    X: =0
                    Y: =286

                s00_lblCompR5Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Premissas (Seg. / Margem)"
                    Width: =196
                    X: =16
                    Y: =237

                s00_lblCompR5A As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.5
                    Text: =If(varPrivacyMode, "Modo Reunião", "Seg. " & Text(Round(Coalesce(s00_ddCompA.Selected.SafetyPct, 0), 2)) & "% • Marg. " & Text(Round(Coalesce(s00_ddCompA.Selected.MarginPct, 0), 2)) & "%")
                    Width: =248
                    X: =224
                    Y: =237

                s00_lblCompR5B As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.5
                    Text: =If(varPrivacyMode, "Modo Reunião", "Seg. " & Text(Round(Coalesce(s00_ddCompB.Selected.SafetyPct, 0), 2)) & "% • Marg. " & Text(Round(Coalesce(s00_ddCompB.Selected.MarginPct, 0), 2)) & "%")
                    Width: =248
                    X: =484
                    Y: =237

                s00_lblCompR5Delta As label:
                    Color: =RGBA(110, 96, 145, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.2
                    Text: |-
                        =If(
                            varPrivacyMode,
                            "Modo Reunião",
                            With(
                                {
                                    _dSaf: Round(Coalesce(s00_ddCompB.Selected.SafetyPct, 0) - Coalesce(s00_ddCompA.Selected.SafetyPct, 0), 2),
                                    _dMar: Round(Coalesce(s00_ddCompB.Selected.MarginPct, 0) - Coalesce(s00_ddCompA.Selected.MarginPct, 0), 2)
                                },
                                "Δ Seg. " & If(_dSaf > 0, "+", "") & Text(_dSaf) & " p.p. • Δ Marg. " & If(_dMar > 0, "+", "") & Text(_dMar) & " p.p."
                            )
                        )
                    Width: =240
                    X: =744
                    Y: =237

                s00_lblCompR6Cap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.5
                    Text: ="Status de SLA"
                    Width: =196
                    X: =16
                    Y: =287

                s00_lblCompR6A As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompA.Selected.SlaLabel, "No Prazo")
                    Width: =248
                    X: =224
                    Y: =287

                s00_lblCompR6B As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =48
                    Size: =8.8
                    Text: =Coalesce(s00_ddCompB.Selected.SlaLabel, "No Prazo")
                    Width: =248
                    X: =484
                    Y: =287

                s00_lblCompR6Delta As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =48
                    Size: =8.3
                    Text: =If(Coalesce(s00_ddCompA.Selected.SlaLabel, "") = Coalesce(s00_ddCompB.Selected.SlaLabel, ""), "Mesmo status SLA", Coalesce(s00_ddCompA.Selected.SlaLabel, "No Prazo") & " vs " & Coalesce(s00_ddCompB.Selected.SlaLabel, "No Prazo"))
                    Width: =240
                    X: =744
                    Y: =287

            s00_lblCompFooterHint As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Normal
                Height: =34
                Size: =8
                Text: =If(varPrivacyMode, "Modo Reunião ativo: investimentos e margens estão ocultos nesta comparação.", "Selecione dois orçamentos acima para comparar horas, investimento, premissas e SLA comercial.")
                Width: =610
                X: =20
                Y: =490

            s00_btnCompOpenA As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(243, 235, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", `If(\n    !IsBlank(s00_ddCompA.Selected.ProjectId),\n    ${indentLines(stripSemi(fxLoadProjectAndRecalc("s00_ddCompA.Selected.ProjectId")), 4)};\n    Set(varShowCompareModal, false);\n    Set(varStatus, "Orçamento carregado: " & s00_ddCompA.Selected.Name);\n    Navigate(ScrFitGap, ScreenTransition.Fade)\n)`, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.3
                Text: ="Abrir Orçamento A"
                Width: =184
                X: =640
                Y: =490

            s00_btnCompOpenB As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", `If(\n    !IsBlank(s00_ddCompB.Selected.ProjectId),\n    ${indentLines(stripSemi(fxLoadProjectAndRecalc("s00_ddCompB.Selected.ProjectId")), 4)};\n    Set(varShowCompareModal, false);\n    Set(varStatus, "Orçamento carregado: " & s00_ddCompB.Selected.Name);\n    Navigate(ScrFitGap, ScreenTransition.Fade)\n)`, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.3
                Text: ="Abrir Orçamento B"
                Width: =184
                X: =836
                Y: =490`;

    return renderHubShell("s00", "PORTFOLIO", {
        screenName: "ScrPortfolio",
        extraOnVisibleFx: `Set(varShowCompareModal, false);\n${fxInitialPortfolioAutoSync()}`,
        hubRefreshFx: refreshListFx,
        bodyYaml,
        overlayYaml
    });
}

module.exports = {
    buildScrPortfolio
};
