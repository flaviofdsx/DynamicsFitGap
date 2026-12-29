"use strict";

// Hub Aba 5 — Execução Pós-Go (ScrDeliveryExec, prefixo "s12").
// 100% controles nativos Power Apps em 1366 x 768, sem sobreposição:
//   - Coluna esquerda (s12_cntProjList, X=20, Y=94, Width=356, Height=660): carteira em Go com filtro, farol e % ponderado
//   - Área direita (s12_cntExecWorkspace, X=390, Y=94, Width=956, Height=660): cabeçalho executivo + 3 sub-abas:
//     1. RQ_PROGRESS: Andamento por Requisito (RQ-1..N)
//     2. TEAM_ALLOC: Time Nominal Alocado com alerta de férias e sobrecarga >100%
//     3. GOVERNANCE_NOTES: Riscos, Decisões & Plano de Ação

const { BLANK_GUID_FX, fxCanEditPostGoExpr, indentLines, yamlProp } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxRefreshCapacityAndKpis,
    fxRefreshDeliveryWorkspace,
    fxRecalcDeliveryWeightedPct
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function buildResetWorkspaceControlsFx() {
    return [
        "Reset(s12_ddExecStatus)",
        "Reset(s12_ddExecRag)",
        "Reset(s12_txtExecWbs)",
        "Reset(s12_ddProjAdoMode)",
        "Reset(s12_txtProjAdoTarget)",
        "Reset(s12_dpExecStart)",
        "Reset(s12_dpExecEnd)",
        "Reset(s12_txtRisks)",
        "Reset(s12_txtDecisions)",
        "Reset(s12_ddTeamUser)",
        "Reset(s12_txtTeamRole)",
        "Reset(s12_dpTeamStart)",
        "Reset(s12_dpTeamEnd)",
        "Reset(s12_ddTeamPct)",
        "Reset(s12_txtActItem)",
        "Reset(s12_txtActOwner)",
        "Reset(s12_dpActDue)",
        "Reset(s12_ddActStatus)"
    ].join(";\n");
}

function renderLeftProjList() {
    const refreshItemWsFx = stripSemi(fxRefreshDeliveryWorkspace("ThisItem.ProjectId"));
    const selectProjFx = fxWithActionFeedback(
        "\"Carregando acompanhamento do projeto...\"",
        "\"Projeto carregado com sucesso!\"",
        [
            "Set(varSelectedDeliveryProjId, ThisItem.ProjectId)",
            `Set(varEditingDelivAllocId, ${BLANK_GUID_FX})`,
            refreshItemWsFx,
            buildResetWorkspaceControlsFx()
        ].join(";\n")
    );

    const projItemsFx = `Filter(
    colGoProjectsDelivery,
    (Coalesce(varDelivProjStatusFilter, "Todos") = "Todos" || IsBlank(Trim(varDelivProjStatusFilter)) || ExecStatus = varDelivProjStatusFilter) &&
    (IsBlank(Trim(s12_txtProjSearch.Text)) || (Lower(Trim(s12_txtProjSearch.Text)) in Lower(ProposalCode & " " & WbsCode & " " & ProjectName & " " & ClientName)))
)`;

    const ragFillFx = `Switch(ThisItem.ExecRag, "Vermelho", RGBA(197, 48, 48, 1), "Amarelo", RGBA(180, 83, 9, 1), RGBA(16, 124, 65, 1))`;
    const cardBorderFx = `If(ThisItem.ProjectId = varSelectedDeliveryProjId, RGBA(127, 53, 253, 1), RGBA(218, 206, 248, 1))`;
    const cardBgFx = `If(ThisItem.ProjectId = varSelectedDeliveryProjId, RGBA(246, 242, 255, 1), RGBA(255, 255, 255, 1))`;

    return `    s12_cntProjList As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =660
        Width: =356
        X: =20
        Y: =94

        s12_rectProjListHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =356
            X: =0
            Y: =0

        s12_lblProjListTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =9.0
            Text: ="Projetos em Go (" & Text(CountRows(colGoProjectsDelivery)) & ")"
            Width: =236
            X: =12
            Y: =0

        s12_lblProjListHint As label:
            Align: =Align.Right
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =38
            Size: =7.6
            Text: ="Carteira Ativa"
            Width: =92
            X: =252
            Y: =0

        s12_txtProjSearch As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Buscar por código, projeto ou cliente..."
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8.2
            Width: =336
            X: =10
            Y: =46

        s12_lblProjStatusCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =7.8
            Text: ="Filtrar status:"
            Width: =92
            X: =10
            Y: =82

        s12_ddProjStatusFilter As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Coalesce(varDelivProjStatusFilter, "Todos")
            Fill: =RGBA(251, 250, 253, 1)
            Height: =28
            Items: =["Todos","Aguardando Kickoff","Em Desenvolvimento","Em Homologação","Concluído","Suspenso"]
            OnChange: =Set(varDelivProjStatusFilter, Coalesce(Self.Selected.Value, "Todos"))
            Size: =8.0
            Value: =Value
            Width: =240
            X: =106
            Y: =82

        s12_lblProjListEmpty As label:
            Align: =Align.Center
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =64
            Size: =8.5
            Text: ="Nenhum projeto aprovado em Go disponível na carteira no momento."
            Visible: =CountRows(colGoProjectsDelivery) = 0
            Width: =324
            X: =16
            Y: =250

        s12_galDeliveryProjs As gallery.galleryVertical:
            Height: =534
${yamlProp("Items", projItemsFx, 12)}
            Layout: =Layout.Vertical
            ShowScrollbar: =true
            TemplatePadding: =4
            TemplateSize: =94
            Visible: =CountRows(colGoProjectsDelivery) > 0
            Width: =344
            X: =6
            Y: =118

            s12_rectProjCardBg As rectangle:
${yamlProp("BorderColor", cardBorderFx, 16)}
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =If(ThisItem.ProjectId = varSelectedDeliveryProjId, 2, 1)
${yamlProp("Fill", cardBgFx, 16)}
                Height: =90
                Width: =336
                X: =0
                Y: =0

            s12_rectProjCardAccent As rectangle:
                Fill: =If(ThisItem.ProjectId = varSelectedDeliveryProjId, RGBA(127, 240, 255, 1), RGBA(127, 53, 253, 1))
                Height: =90
                Width: =5
                X: =0
                Y: =0

            s12_lblCardPropCode As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
${yamlProp("OnSelect", selectProjFx, 16)}
                Size: =7.6
                Text: =ThisItem.ProposalCode & If(!IsBlank(Trim(ThisItem.WbsCode)), " • WBS: " & Trim(ThisItem.WbsCode), " • Sem WBS")
                Width: =222
                X: =12
                Y: =6

            s12_btnCardRagPill As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", ragFillFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =20
                PaddingBottom: =0
                PaddingLeft: =4
                PaddingRight: =4
                PaddingTop: =0
                RadiusBottomLeft: =10
                RadiusBottomRight: =10
                RadiusTopLeft: =10
                RadiusTopRight: =10
                Size: =7.2
                Text: =ThisItem.ExecRag
                Width: =88
                X: =240
                Y: =5

            s12_lblCardProjName As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
${yamlProp("OnSelect", selectProjFx, 16)}
                Size: =8.6
                Text: =ThisItem.ProjectName
                Width: =316
                X: =12
                Y: =26

            s12_lblCardCliStatus As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
${yamlProp("OnSelect", selectProjFx, 16)}
                Size: =7.6
                Text: =ThisItem.ClientName & " • " & ThisItem.ExecStatus
                Width: =246
                X: =12
                Y: =47

            s12_lblCardPctVal As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
${yamlProp("OnSelect", selectProjFx, 16)}
                Size: =8.0
                Text: =Text(Round(Coalesce(ThisItem.ExecWeightedPct, 0), 1)) & "%"
                Width: =66
                X: =262
                Y: =47

            s12_rectCardProgTrack As rectangle:
                Fill: =RGBA(236, 230, 248, 1)
                Height: =8
                Width: =236
                X: =12
                Y: =70

            s12_rectCardProgFill As rectangle:
                Fill: =RGBA(127, 53, 253, 1)
                Height: =8
                Width: =Max(2, Round(236 * (Min(100, Max(0, Coalesce(ThisItem.ExecWeightedPct, 0))) / 100), 0))
                X: =12
                Y: =70

            s12_btnSelectDelivProj As button:
                BorderThickness: =0
                Color: =If(ThisItem.ProjectId = varSelectedDeliveryProjId, RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
                Fill: =If(ThisItem.ProjectId = varSelectedDeliveryProjId, RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =20
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", selectProjFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =4
                PaddingRight: =4
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.4
                Text: =If(ThisItem.ProjectId = varSelectedDeliveryProjId, "Ativo", "Abrir")
                Width: =72
                X: =256
                Y: =66`;
}

function renderExecHeaderAndSubTabs() {
    const canEditPostGoFx = fxCanEditPostGoExpr();
    const refreshCapFx = stripSemi(fxRefreshCapacityAndKpis());
    const saveHeaderFx = `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode editar a execução pós-Go."),
    IsBlank(varSelectedDeliveryProjId),
    Notify("Selecione um projeto em Go na coluna à esquerda antes de salvar o status.", NotificationType.Warning),
    Coalesce(s12_dpExecEnd.SelectedDate, Today()) < Coalesce(s12_dpExecStart.SelectedDate, Today()),
    Notify("A data prevista de término deve ser igual ou posterior à data de início.", NotificationType.Warning),
    ${indentLines(
        fxWithActionFeedback(
            "\"Salvando status executivo do projeto...\"",
            "\"Status executivo atualizado!\"",
            `With(
        {
            _wbsExecIn: Left(Trim(s12_txtExecWbs.Text), 95),
            _targetProj: LookUp(Projetos, Projeto = varSelectedDeliveryProjId),
            _prevDelivWbs: Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).WbsCode, "")
        },
        With(
            {
                _rawGovOrig: Trim(Coalesce(_targetProj.'Governança comercial', "")),
                _rawCfgOrig: Trim(Coalesce(_targetProj.'Configurações da proposta', "")),
                _q: Char(34),
                _newWbsJsonVal: JSON(_wbsExecIn, JSONFormat.Compact),
                _prevWbsJsonVal: JSON(_prevDelivWbs, JSONFormat.Compact)
            },
            With(
                {
                    _govObj: IfError(ParseJSON(If(IsBlank(_rawGovOrig), "{}", _rawGovOrig)), ParseJSON("{}")),
                    _cfgObj: IfError(ParseJSON(If(IsBlank(_rawCfgOrig), "{}", _rawCfgOrig)), ParseJSON("{}")),
                    _kWbsU: _q & "WbsCode" & _q & ":",
                    _kWbsL: _q & "wbsCode" & _q & ":"
                },
                With(
                    {
                        _oldGovUVal: JSON(Coalesce(IfError(Text(_govObj.WbsCode), Blank()), ""), JSONFormat.Compact),
                        _oldGovLVal: JSON(Coalesce(IfError(Text(_govObj.wbsCode), Blank()), ""), JSONFormat.Compact),
                        _oldCfgUVal: JSON(Coalesce(IfError(Text(_cfgObj.WbsCode), Blank()), ""), JSONFormat.Compact),
                        _oldCfgLVal: JSON(Coalesce(IfError(Text(_cfgObj.wbsCode), Blank()), ""), JSONFormat.Compact)
                    },
                    With(
                        {
                            _govSub: Substitute(
                                Substitute(
                                    Substitute(
                                        Substitute(
                                            Substitute(
                                                Substitute(
                                                    Substitute(
                                                        Substitute(
                                                            _rawGovOrig,
                                                            _kWbsU & _oldGovUVal,
                                                            _kWbsU & _newWbsJsonVal
                                                        ),
                                                        _kWbsU & " " & _oldGovUVal,
                                                        _kWbsU & _newWbsJsonVal
                                                    ),
                                                    _kWbsU & _prevWbsJsonVal,
                                                    _kWbsU & _newWbsJsonVal
                                                ),
                                                _kWbsU & "null",
                                                _kWbsU & _newWbsJsonVal
                                            ),
                                            _kWbsL & _oldGovLVal,
                                            _kWbsL & _newWbsJsonVal
                                        ),
                                        _kWbsL & " " & _oldGovLVal,
                                        _kWbsL & _newWbsJsonVal
                                    ),
                                    _kWbsL & _prevWbsJsonVal,
                                    _kWbsL & _newWbsJsonVal
                                ),
                                _kWbsL & "null",
                                _kWbsL & _newWbsJsonVal
                            ),
                            _cfgSub: Substitute(
                                Substitute(
                                    Substitute(
                                        Substitute(
                                            Substitute(
                                                Substitute(
                                                    Substitute(
                                                        Substitute(
                                                            _rawCfgOrig,
                                                            _kWbsU & _oldCfgUVal,
                                                            _kWbsU & _newWbsJsonVal
                                                        ),
                                                        _kWbsU & " " & _oldCfgUVal,
                                                        _kWbsU & _newWbsJsonVal
                                                    ),
                                                    _kWbsU & _prevWbsJsonVal,
                                                    _kWbsU & _newWbsJsonVal
                                                ),
                                                _kWbsU & "null",
                                                _kWbsU & _newWbsJsonVal
                                            ),
                                            _kWbsL & _oldCfgLVal,
                                            _kWbsL & _newWbsJsonVal
                                        ),
                                        _kWbsL & " " & _oldCfgLVal,
                                        _kWbsL & _newWbsJsonVal
                                    ),
                                    _kWbsL & _prevWbsJsonVal,
                                    _kWbsL & _newWbsJsonVal
                                ),
                                _kWbsL & "null",
                                _kWbsL & _newWbsJsonVal
                            )
                        },
                        With(
                            {
                                _nextGovJson: Left(
                                    If(
                                        IsBlank(_govSub) || _govSub = "{}",
                                        JSON(
                                            {
                                                Stage: Coalesce(If(!IsBlank(Trim(_targetProj.'Etapa comercial')), Trim(_targetProj.'Etapa comercial'), Blank()), "Go"),
                                                ProposalCode: Coalesce(If(!IsBlank(Trim(_targetProj.'Código da proposta')), Trim(_targetProj.'Código da proposta'), Blank()), ""),
                                                WbsCode: _wbsExecIn
                                            },
                                            JSONFormat.Compact
                                        ),
                                        StartsWith(_govSub, "{") && !(_kWbsU in _govSub) && !((_kWbsU & " ") in _govSub),
                                        "{" & _kWbsU & _newWbsJsonVal & "," & Mid(_govSub, 2),
                                        _govSub
                                    ),
                                    3990
                                ),
                                _nextCfgJson: If(
                                    IsBlank(_cfgSub) || _cfgSub = "{}",
                                    JSON(
                                        {
                                            wbsCode: _wbsExecIn,
                                            WbsCode: _wbsExecIn
                                        },
                                        JSONFormat.Compact
                                    ),
                                    StartsWith(_cfgSub, "{") && !(_kWbsU in _cfgSub) && !((_kWbsU & " ") in _cfgSub) && !(_kWbsL in _cfgSub) && !((_kWbsL & " ") in _cfgSub),
                                    "{" & _kWbsL & _newWbsJsonVal & "," & _kWbsU & _newWbsJsonVal & "," & Mid(_cfgSub, 2),
                                    _cfgSub
                                )
                            },
                            Patch(
                                Projetos,
                                _targetProj,
                                {
                                    'Código WBS': Left(Trim(s12_txtExecWbs.Text), 95),
                                    'Governança comercial': _nextGovJson,
                                    'Configurações da proposta': _nextCfgJson,
                                    'Status da execução': Coalesce(s12_ddExecStatus.Selected.Value, "Aguardando Kickoff"),
                                    'Farol da execução': Coalesce(s12_ddExecRag.Selected.Value, "Verde"),
                                    'Início da execução': Coalesce(s12_dpExecStart.SelectedDate, Today()),
                                    'Término da execução': Coalesce(s12_dpExecEnd.SelectedDate, Today()),
                                    'Percentual de execução': Round(Coalesce(varDeliveryWeightedPct, 0), 1)
                                }
                            );
                            If(varCurrentProjectId = varSelectedDeliveryProjId, Set(varWbsCode, _wbsExecIn));
                            If(
                                !IsBlank(LookUp(colPortfolioLive, ProjectId = varSelectedDeliveryProjId)),
                                Patch(
                                    colPortfolioLive,
                                    LookUp(colPortfolioLive, ProjectId = varSelectedDeliveryProjId),
                                    {
                                        WbsCode: _wbsExecIn
                                    }
                                )
                            )
                        )
                    )
                )
            )
        )
    );
    ${indentLines(refreshCapFx, 4).trimStart()};
    Reset(s12_txtExecWbs);
    Set(varStatus, If(IsBlank(Left(Trim(s12_txtExecWbs.Text), 95)), "Status, farol salvos e Código WBS limpo com sucesso.", "Status, farol e Código WBS de execução salvos com sucesso."))`
        ),
        4
    ).trimStart()}
)`;

    const projTitleFx = `With(
    { _selGp: LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId) },
    If(!IsBlank(_selGp), _selGp.ProposalCode & " — " & _selGp.ProjectName, "Selecione um projeto em Go na coluna à esquerda")
)`;
    const projSubFx = `With(
    { _selGp: LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId) },
    If(
        !IsBlank(_selGp),
        "Cliente: " & _selGp.ClientName & If(!IsBlank(Trim(_selGp.WbsCode)), " • WBS: " & Trim(_selGp.WbsCode), " • Sem WBS") & " • SDM: " & _selGp.SdmName & " • Horas vendidas: " & Text(Round(Coalesce(Sum(colDeliveryReqs, SoldHours), _selGp.SoldHoursTotal, 0), 1), "0.0", "pt-BR") & " h",
        "Acompanhamento executivo pós-aprovação comercial em Dynamics 365 & Power Platform"
    )
)`;

    return `        s12_cntExecHeader As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(218, 206, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =84
            Width: =956
            X: =0
            Y: =0

            s12_rectExecHdrTop As rectangle:
                Fill: =RGBA(90, 23, 154, 1)
                Height: =4
                Width: =956
                X: =0
                Y: =0

            s12_lblExecProjTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =10.0
${yamlProp("Text", projTitleFx, 16)}
                Width: =540
                X: =14
                Y: =6

            s12_lblExecProjClient As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =7.6
${yamlProp("Text", projSubFx, 16)}
                Width: =540
                X: =14
                Y: =28

            s12_btnWeightedBadge As button:
                BorderColor: =RGBA(127, 240, 255, 1)
                BorderThickness: =1
                Color: =RGBA(127, 240, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                RadiusBottomLeft: =15
                RadiusBottomRight: =15
                RadiusTopLeft: =15
                RadiusTopRight: =15
                Size: =8.6
                Text: =Text(Round(Coalesce(varDeliveryWeightedPct, 0), 1)) & "% concluído"
                Width: =224
                X: =566
                Y: =8

            s12_btnSaveExecHeader As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveHeaderFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="Salvar Status"
                Width: =142
                X: =800
                Y: =8

            s12_lblExecStCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.6
                Text: ="Status:"
                Width: =44
                X: =14
                Y: =52

            s12_ddExecStatus As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecStatus, "Aguardando Kickoff")
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =28
                Items: =["Aguardando Kickoff","Em Desenvolvimento","Em Homologação","Concluído","Suspenso"]
                Size: =7.8
                Value: =Value
                Width: =162
                X: =60
                Y: =48

            s12_lblExecRagCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.6
                Text: ="Farol:"
                Width: =36
                X: =230
                Y: =52

            s12_ddExecRag As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecRag, "Verde")
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =28
                Items: =["Verde","Amarelo","Vermelho"]
                Size: =7.8
                Value: =Value
                Width: =104
                X: =268
                Y: =48

            s12_lblExecWbsCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.6
                Text: ="WBS:"
                Width: =34
                X: =380
                Y: =52

            s12_txtExecWbs As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).WbsCode, "")
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =28
                HintText: ="Código WBS..."
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.8
                Width: =138
                X: =416
                Y: =48

            s12_lblExecStartCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.6
                Text: ="Início:"
                Width: =38
                X: =562
                Y: =52

            s12_dpExecStart As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecStartDate, Today())
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =28
                Size: =7.8
                Width: =136
                X: =602
                Y: =48

            s12_lblExecEndCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.6
                Text: ="Término:"
                Width: =52
                X: =746
                Y: =52

            s12_dpExecEnd As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecEndDate, DateAdd(Today(), 30, TimeUnit.Days))
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =28
                Size: =7.8
                Width: =142
                X: =800
                Y: =48

        s12_cntSubTabs As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =36
            Width: =956
            X: =0
            Y: =90

            s12_btnSubRq As button:
                BorderColor: =If(varDeliveryActiveTab = "RQ_PROGRESS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varDeliveryActiveTab = "RQ_PROGRESS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(varDeliveryActiveTab = "RQ_PROGRESS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varDeliveryActiveTab, "RQ_PROGRESS")
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.5
                Text: ="1. Andamento por Requisito (RQ)"
                Width: =236
                X: =6
                Y: =3

            s12_btnSubTeam As button:
                BorderColor: =If(varDeliveryActiveTab = "TEAM_ALLOC", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varDeliveryActiveTab = "TEAM_ALLOC", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(varDeliveryActiveTab = "TEAM_ALLOC", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varDeliveryActiveTab, "TEAM_ALLOC")
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.5
                Text: ="2. Time Nominal Alocado"
                Width: =196
                X: =248
                Y: =3

            s12_btnSubGov As button:
                BorderColor: =If(varDeliveryActiveTab = "GOVERNANCE_NOTES", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varDeliveryActiveTab = "GOVERNANCE_NOTES", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(varDeliveryActiveTab = "GOVERNANCE_NOTES", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varDeliveryActiveTab, "GOVERNANCE_NOTES")
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.5
                Text: ="3. Riscos, Decisões & Plano de Ação"
                Width: =264
                X: =450
                Y: =3

            s12_btnSubAdo As button:
                BorderColor: =If(varDeliveryActiveTab = "ADO_SYNC", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varDeliveryActiveTab = "ADO_SYNC", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(varDeliveryActiveTab = "ADO_SYNC", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varDeliveryActiveTab, "ADO_SYNC")
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =7.5
                Text: ="4. Azure DevOps Board"
                Width: =230
                X: =720
                Y: =3`;
}

function renderRqProgressTab() {
    const canEditPostGoFx = fxCanEditPostGoExpr();
    const recalcWeightedFx = stripSemi(fxRecalcDeliveryWeightedPct());

    const rqOwnerItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Não atribuído", UserName: "" }) },
        {
            Items: If(
                !IsBlank(Trim(ThisItem.DeliveryOwner)) &&
                Trim(ThisItem.DeliveryOwner) <> "Não atribuído" &&
                IsBlank(LookUp(colTeamUsersCapacity, Lower(Trim(UserName)) = Lower(Trim(ThisItem.DeliveryOwner)))),
                Table({ Value: Trim(ThisItem.DeliveryOwner), UserName: Trim(ThisItem.DeliveryOwner) }),
                Filter(Table({ Value: "", UserName: "" }), false)
            )
        },
        {
            Items: ForAll(
                colTeamUsersCapacity As _tuRq,
                {
                    Value: _tuRq.UserName,
                    UserName: _tuRq.UserName
                }
            )
        }
    ),
    Items
)`;

    const buildPersistRqRowFx = (pctExpr) => `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode editar o avanço dos requisitos."),
    ${indentLines(
        fxWithActionFeedback(
            "\"Salvando avanço do requisito...\"",
            "\"Avanço do requisito atualizado!\"",
            `With(
    {
        _targetReqId: ThisItem.ReqId,
        _clampedPct: Min(100, Max(0, Round(Coalesce(${pctExpr}, 0), 1))),
        _rawSt: Coalesce(s12_ddRqStatus.Selected.Value, ThisItem.DeliveryStatus, "Pendente"),
        _rawOwn: Coalesce(s12_ddRqOwner.Selected.Value, ThisItem.DeliveryOwner, "")
    },
    With(
        {
            _effSt: If(_clampedPct >= 100 && _rawSt = "Pendente", "Concluído", _rawSt),
            _effOwn: If(_rawOwn = "Não atribuído", "", Trim(_rawOwn))
        },
        Patch(
            Requisitos,
            LookUp(Requisitos, Requisito = _targetReqId),
            {
                'Percentual concluído': _clampedPct,
                'Status da entrega': _effSt,
                'Responsável pela entrega': Left(_effOwn, 195)
            }
        );
        Patch(
            colDeliveryReqs,
            ThisItem,
            {
                PctDone: _clampedPct,
                DeliveryStatus: _effSt,
                DeliveryOwner: _effOwn
            }
        );
        ${indentLines(recalcWeightedFx, 8).trimStart()};
        If(
            !IsBlank(varSelectedDeliveryProjId),
            Patch(
                Projetos,
                LookUp(Projetos, Projeto = varSelectedDeliveryProjId),
                {
                    'Percentual de execução': Round(Coalesce(varDeliveryWeightedPct, 0), 1)
                }
            );
            If(
                !IsBlank(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId)),
                Patch(
                    colGoProjectsDelivery,
                    LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId),
                    {
                        ExecWeightedPct: Round(Coalesce(varDeliveryWeightedPct, 0), 1)
                    }
                )
            )
        );
        Reset(s12_txtRqPct);
        Set(varStatus, ThisItem.ReqCode & " salvo (" & Text(_clampedPct) & "% • " & _effSt & ").")
    )
)`
        ),
        4
    ).trimStart()}
)`;

    const minus25Fx = buildPersistRqRowFx("ThisItem.PctDone - 25");
    const plus25Fx = buildPersistRqRowFx("ThisItem.PctDone + 25");
    const saveRowFx = buildPersistRqRowFx("If(!IsBlank(Trim(s12_txtRqPct.Text)), Value(Trim(s12_txtRqPct.Text)), ThisItem.PctDone)");

    return `        s12_cntTabRq As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =528
            Visible: =varDeliveryActiveTab = "RQ_PROGRESS"
            Width: =956
            X: =0
            Y: =132

            s12_rectRqHdrBg As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =956
                X: =0
                Y: =0

            s12_lblRqColCode As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="RQ"
                Width: =64
                X: =10
                Y: =0

            s12_lblRqColTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="Requisito & Horas Vendidas"
                Width: =256
                X: =80
                Y: =0

            s12_lblRqColOwner As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="Responsável Nominal"
                Width: =196
                X: =344
                Y: =0

            s12_lblRqColStatus As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="Status de Entrega"
                Width: =158
                X: =548
                Y: =0

            s12_lblRqColPct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="% Concluído"
                Width: =148
                X: =714
                Y: =0

            s12_lblRqColAction As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.0
                Text: ="Ação"
                Width: =80
                X: =868
                Y: =0

            s12_lblRqEmpty As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =56
                Size: =9.0
                Text: ="Nenhum requisito encontrado neste projeto para acompanhamento executivo de entrega."
                Visible: =CountRows(colDeliveryReqs) = 0
                Width: =908
                X: =24
                Y: =210

            s12_galDeliveryReqs As gallery.galleryVertical:
                Height: =490
                Items: =Sort(colDeliveryReqs, Order, SortOrder.Ascending)
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =64
                Visible: =CountRows(colDeliveryReqs) > 0
                Width: =956
                X: =0
                Y: =36

                s12_rectRqSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =956
                    X: =0
                    Y: =63

                s12_btnRqCodeBadge As button:
                    BorderThickness: =0
                    Color: =RGBA(127, 240, 255, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(37, 8, 74, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    PaddingBottom: =0
                    PaddingLeft: =4
                    PaddingRight: =4
                    PaddingTop: =0
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =7.8
                    Text: =ThisItem.ReqCode
                    Width: =64
                    X: =10
                    Y: =8

                s12_lblRqTitle As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    Size: =8.4
                    Text: =ThisItem.ReqTitle
                    Width: =256
                    X: =80
                    Y: =6

                s12_lblRqSoldHrs As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =22
                    Size: =7.6
                    Text: =Text(Round(Coalesce(ThisItem.SoldHours, 0), 1)) & " h vendidas"
                    Width: =256
                    X: =80
                    Y: =34

                s12_ddRqOwner As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =If(IsBlank(Trim(ThisItem.DeliveryOwner)), "Não atribuído", Trim(ThisItem.DeliveryOwner))
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(251, 250, 253, 1)
                    Height: =30
${yamlProp("Items", rqOwnerItemsFx, 20)}
                    Size: =7.8
                    Value: =Value
                    Width: =196
                    X: =344
                    Y: =16

                s12_ddRqStatus As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Coalesce(ThisItem.DeliveryStatus, "Pendente")
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(251, 250, 253, 1)
                    Height: =30
                    Items: =["Pendente","Em Desenvolvimento","Em Teste / UAT","Concluído","Bloqueado"]
                    Size: =7.8
                    Value: =Value
                    Width: =158
                    X: =548
                    Y: =16

                s12_btnRqMinus25 As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(246, 242, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", minus25Fx, 20)}
                    PaddingBottom: =0
                    PaddingLeft: =0
                    PaddingRight: =0
                    PaddingTop: =0
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =7.4
                    Text: ="-25"
                    Width: =38
                    X: =714
                    Y: =6

                s12_txtRqPct As text:
                    Align: =Align.Center
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(Coalesce(ThisItem.PctDone, 0), 0))
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Format: =TextFormat.Number
                    Height: =26
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.4
                    Width: =64
                    X: =756
                    Y: =6

                s12_btnRqPlus25 As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(246, 242, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", plus25Fx, 20)}
                    PaddingBottom: =0
                    PaddingLeft: =0
                    PaddingRight: =0
                    PaddingTop: =0
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =7.4
                    Text: ="+25"
                    Width: =38
                    X: =824
                    Y: =6

                s12_rectRqProgTrack As rectangle:
                    Fill: =RGBA(236, 230, 248, 1)
                    Height: =8
                    Width: =148
                    X: =714
                    Y: =42

                s12_rectRqProgFill As rectangle:
                    Fill: =If(ThisItem.PctDone >= 100, RGBA(16, 124, 65, 1), RGBA(127, 53, 253, 1))
                    Height: =8
                    Width: =Max(2, Round(148 * (Min(100, Max(0, Coalesce(ThisItem.PctDone, 0))) / 100), 0))
                    X: =714
                    Y: =42

                s12_btnSaveRqRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =34
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveRowFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8.0
                    Text: ="Salvar"
                    Width: =80
                    X: =868
                    Y: =14`;
}

function renderTeamAllocTab() {
    const canEditPostGoFx = fxCanEditPostGoExpr();
    const refreshCapFx = stripSemi(fxRefreshCapacityAndKpis());

    const resetTeamInputsFx = [
        "Reset(s12_ddTeamUser)",
        "Reset(s12_txtTeamRole)",
        "Reset(s12_dpTeamStart)",
        "Reset(s12_dpTeamEnd)",
        "Reset(s12_ddTeamPct)"
    ].join(";\n");

    const teamUserItemsFx = `ForAll(
    Filter(colTeamUsersCapacity, Active = "Sim") As _tuTm,
    {
        Value: _tuTm.UserName & If(!IsBlank(Trim(_tuTm.Tier)), " (" & _tuTm.Tier & ")", ""),
        UserId: _tuTm.UserId,
        UserEmail: _tuTm.UserEmail,
        UserName: _tuTm.UserName,
        Tier: _tuTm.Tier
    }
)`;

    const teamUserDefaultFx = `With(
    { _edAl: If(!IsBlank(varEditingDelivAllocId), LookUp(colNominalAllocations, AllocId = varEditingDelivAllocId), Blank()) },
    With(
        {
            _mU: If(
                !IsBlank(_edAl) && !IsBlank(Trim(_edAl.UserEmail)),
                LookUp(colTeamUsersCapacity, Lower(Trim(UserEmail)) = Lower(Trim(_edAl.UserEmail))),
                First(Filter(colTeamUsersCapacity, Active = "Sim"))
            )
        },
        If(!IsBlank(_mU), _mU.UserName & If(!IsBlank(Trim(_mU.Tier)), " (" & _mU.Tier & ")", ""), "")
    )
)`;

    const teamRoleDefaultFx = `With(
    { _edAlR: If(!IsBlank(varEditingDelivAllocId), LookUp(colNominalAllocations, AllocId = varEditingDelivAllocId), Blank()) },
    If(!IsBlank(_edAlR) && !IsBlank(Trim(_edAlR.RoleInProject)), _edAlR.RoleInProject, "Consultor Dynamics 365 & Power Platform")
)`;

    const teamStartDefaultFx = `With(
    { _edAlS: If(!IsBlank(varEditingDelivAllocId), LookUp(colNominalAllocations, AllocId = varEditingDelivAllocId), Blank()) },
    If(
        !IsBlank(_edAlS) && !IsBlank(_edAlS.StartDate),
        _edAlS.StartDate,
        Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecStartDate, Today())
    )
)`;

    const teamEndDefaultFx = `With(
    { _edAlE: If(!IsBlank(varEditingDelivAllocId), LookUp(colNominalAllocations, AllocId = varEditingDelivAllocId), Blank()) },
    If(
        !IsBlank(_edAlE) && !IsBlank(_edAlE.EndDate),
        _edAlE.EndDate,
        Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).ExecEndDate, DateAdd(Today(), 30, TimeUnit.Days))
    )
)`;

    const teamPctItemsFx = `Table(
    { Value: "10%", Pct: 10 },
    { Value: "20%", Pct: 20 },
    { Value: "25%", Pct: 25 },
    { Value: "30%", Pct: 30 },
    { Value: "40%", Pct: 40 },
    { Value: "50%", Pct: 50 },
    { Value: "60%", Pct: 60 },
    { Value: "70%", Pct: 70 },
    { Value: "75%", Pct: 75 },
    { Value: "80%", Pct: 80 },
    { Value: "90%", Pct: 90 },
    { Value: "100%", Pct: 100 }
)`;

    const teamPctDefaultFx = `With(
    { _edAlP: If(!IsBlank(varEditingDelivAllocId), LookUp(colNominalAllocations, AllocId = varEditingDelivAllocId), Blank()) },
    If(!IsBlank(_edAlP) && _edAlP.AllocPct > 0, Text(Round(_edAlP.AllocPct, 0)) & "%", "100%")
)`;

    const conflictVisibleFx = `With(
    {
        _cMail: Lower(Trim(Coalesce(s12_ddTeamUser.Selected.UserEmail, ""))),
        _cSt: Coalesce(s12_dpTeamStart.SelectedDate, Today()),
        _cEn: Coalesce(s12_dpTeamEnd.SelectedDate, Today())
    },
    !IsBlank(_cMail) &&
    (
        CountRows(Filter(colTeamVacations, Lower(Trim(UserEmail)) = _cMail && StartDate <= _cEn && EndDate >= _cSt)) > 0 ||
        Coalesce(LookUp(colCapacityMonthlyGrid, Lower(Trim(UserEmail)) = _cMail).UtilPct, 0) > 100
    )
)`;

    const conflictWarnTextFx = `With(
    {
        _wMail: Lower(Trim(Coalesce(s12_ddTeamUser.Selected.UserEmail, ""))),
        _wSt: Coalesce(s12_dpTeamStart.SelectedDate, Today()),
        _wEn: Coalesce(s12_dpTeamEnd.SelectedDate, Today())
    },
    With(
        {
            _vacCnt: CountRows(Filter(colTeamVacations, Lower(Trim(UserEmail)) = _wMail && StartDate <= _wEn && EndDate >= _wSt)),
            _capRec: LookUp(colCapacityMonthlyGrid, Lower(Trim(UserEmail)) = _wMail)
        },
        If(
            _vacCnt > 0 && !IsBlank(_capRec) && _capRec.UtilPct > 100,
            "⚠ Conflito duplo: profissional possui " & Text(_vacCnt) & " ausência/férias nesta janela e já opera em sobrecarga (" & Text(_capRec.UtilPct) & "% no mês).",
            _vacCnt > 0,
            "🏖 Atenção: profissional possui " & Text(_vacCnt) & " período(s) de férias/ausência sobreposto(s) à janela informada.",
            "⚠ Alerta de sobrecarga: profissional já está com " & Text(Coalesce(_capRec.UtilPct, 0)) & "% de ocupação mensal em Capacity."
        )
    )
)`;

    const saveTeamAllocFx = `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode alterar o time nominal do projeto."),
    With(
    {
        _tUserId: s12_ddTeamUser.Selected.UserId,
        _tUserMail: Lower(Trim(Coalesce(s12_ddTeamUser.Selected.UserEmail, ""))),
        _tUserName: Trim(Coalesce(s12_ddTeamUser.Selected.UserName, "")),
        _tUserTier: Upper(Trim(Coalesce(s12_ddTeamUser.Selected.Tier, ""))),
        _tProjRec: LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId),
        _tRole: If(IsBlank(Trim(s12_txtTeamRole.Text)), "Consultor Dynamics 365 & Power Platform", Trim(s12_txtTeamRole.Text)),
        _tStart: Coalesce(s12_dpTeamStart.SelectedDate, Today()),
        _tEnd: Coalesce(s12_dpTeamEnd.SelectedDate, Today()),
        _tPct: Min(100, Max(10, Coalesce(s12_ddTeamPct.Selected.Pct, 100)))
    },
    If(
        IsBlank(varSelectedDeliveryProjId),
        Notify("Selecione um projeto em Go na coluna à esquerda antes de alocar profissionais.", NotificationType.Warning),
        IsBlank(_tUserId) || IsBlank(_tUserMail),
        Notify("Selecione um funcionário da equipe antes de salvar a alocação.", NotificationType.Warning),
        _tEnd < _tStart,
        Notify("A data de término da alocação deve ser igual ou posterior à data de início.", NotificationType.Warning),
        ${indentLines(
            fxWithActionFeedback(
                "\"Gravando alocação nominal no projeto...\"",
                "\"Time nominal atualizado com sucesso!\"",
                `With(
            {
                _spanD: Max(1, Min(366, DateDiff(_tStart, _tEnd, TimeUnit.Days) + 1))
            },
            With(
                {
                    _bizD: CountRows(
                        Filter(
                            ForAll(
                                Sequence(_spanD, 0, 1) As _dIx,
                                { IsWk: Weekday(DateAdd(_tStart, _dIx.Value, TimeUnit.Days), StartOfWeek.Monday) <= 5 }
                            ),
                            IsWk
                        )
                    )
                },
                Patch(
                    'Alocações Nominais',
                    If(
                        !IsBlank(varEditingDelivAllocId),
                        LookUp('Alocações Nominais', 'Alocação Nominal' = varEditingDelivAllocId),
                        Defaults('Alocações Nominais')
                    ),
                    {
                        'Identificação da alocação': Left(_tUserName & " • " & Coalesce(_tProjRec.ProposalCode, "S/C") & " (" & Text(_tPct) & "%)", 195),
                        Projeto: LookUp(Projetos, Projeto = varSelectedDeliveryProjId),
                        Funcionário: LookUp('Usuários FitGap', 'Usuário FitGap' = _tUserId),
                        'E-mail do profissional': Left(_tUserMail, 195),
                        'Nome do profissional': Left(_tUserName, 195),
                        'Cargo / Nível': Left(_tUserTier, 48),
                        'Papel no projeto': Left(_tRole, 118),
                        'Data de início': _tStart,
                        'Data de término': _tEnd,
                        'Percentual de alocação (%)': _tPct,
                        'Horas planejadas': Round(_bizD * 8 * (_tPct / 100), 1)
                    }
                )
            )
        );
        Set(varEditingDelivAllocId, ${BLANK_GUID_FX});
        ${indentLines(refreshCapFx, 8).trimStart()};
        ${indentLines(resetTeamInputsFx, 8).trimStart()};
        Set(varStatus, "Alocação nominal salva para " & _tUserName & " (" & Text(_tPct) & "%).")`
            ),
            8
        ).trimStart()}
    )
)
)`;

    const editProjAllocFx = `If(
    ${canEditPostGoFx},
    Set(varEditingDelivAllocId, ThisItem.AllocId);
    ${indentLines(resetTeamInputsFx, 4).trimStart()},
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode editar alocações nominais.")
)`;

    const cancelEditAllocFx = [
        `Set(varEditingDelivAllocId, ${BLANK_GUID_FX})`,
        resetTeamInputsFx
    ].join(";\n");

    const delProjAllocFx = `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode remover alocações nominais."),
    With(
    {
        _rmAlId: ThisItem.AllocId,
        _rmAlUser: ThisItem.UserName
    },
    ${indentLines(
        fxWithActionFeedback(
            "\"Removendo profissional do projeto...\"",
            "\"Alocação removida e capacity recalculado!\"",
            `RemoveIf('Alocações Nominais', 'Alocação Nominal' = _rmAlId);
If(varEditingDelivAllocId = _rmAlId, Set(varEditingDelivAllocId, ${BLANK_GUID_FX}));
${refreshCapFx};
Set(varStatus, "Alocação nominal removida de " & _rmAlUser & ".")`
        ),
        4
    ).trimStart()}
)
)`;

    return `        s12_cntTabTeam As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =528
            Visible: =varDeliveryActiveTab = "TEAM_ALLOC"
            Width: =956
            X: =0
            Y: =132

            s12_cntTeamForm As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(218, 206, 248, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(251, 250, 253, 1)
                Height: =122
                Width: =956
                X: =0
                Y: =0

                s12_lblTeamUserCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.6
                    Text: ="Funcionário"
                    Width: =228
                    X: =12
                    Y: =6

                s12_lblTeamRoleCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.6
                    Text: ="Papel no Projeto"
                    Width: =204
                    X: =248
                    Y: =6

                s12_lblTeamStartCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.6
                    Text: ="Início"
                    Width: =126
                    X: =460
                    Y: =6

                s12_lblTeamEndCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.6
                    Text: ="Término"
                    Width: =126
                    X: =594
                    Y: =6

                s12_lblTeamPctCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.6
                    Text: ="% Dedicação"
                    Width: =86
                    X: =728
                    Y: =6

                s12_ddTeamUser As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", teamUserDefaultFx, 20)}
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
${yamlProp("Items", teamUserItemsFx, 20)}
                    Size: =8.0
                    Value: =Value
                    Width: =228
                    X: =12
                    Y: =24

                s12_txtTeamRole As text:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", teamRoleDefaultFx, 20)}
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    HintText: ="Papel no projeto..."
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.0
                    Width: =204
                    X: =248
                    Y: =24

                s12_dpTeamStart As datepicker:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", teamStartDefaultFx, 20)}
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    Size: =8.0
                    Width: =126
                    X: =460
                    Y: =24

                s12_dpTeamEnd As datepicker:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", teamEndDefaultFx, 20)}
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    Size: =8.0
                    Width: =126
                    X: =594
                    Y: =24

                s12_ddTeamPct As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", teamPctDefaultFx, 20)}
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
${yamlProp("Items", teamPctItemsFx, 20)}
                    Size: =8.0
                    Value: =Value
                    Width: =86
                    X: =728
                    Y: =24

                s12_btnSaveTeamAlloc As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveTeamAllocFx, 20)}
                    PaddingBottom: =0
                    PaddingLeft: =4
                    PaddingRight: =4
                    PaddingTop: =0
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =7.8
                    Text: =If(!IsBlank(varEditingDelivAllocId), "Salvar Edição", "+ Alocar no Projeto")
                    Width: =124
                    X: =822
                    Y: =24

                s12_cntConflictBanner As groupContainer.manualLayoutContainer:
                    LayoutDirection: =LayoutDirection.Horizontal
                    LayoutMode: =LayoutMode.Manual
                    BorderColor: =RGBA(248, 113, 113, 1)
                    BorderStyle: =BorderStyle.Solid
                    BorderThickness: =1
                    Fill: =RGBA(254, 242, 242, 1)
                    Height: =48
${yamlProp("Visible", conflictVisibleFx, 20)}
                    Width: =790
                    X: =12
                    Y: =62

                    s12_rectConflictAccent As rectangle:
                        Fill: =RGBA(197, 48, 48, 1)
                        Height: =48
                        Width: =5
                        X: =0
                        Y: =0

                    s12_lblConflictWarn As label:
                        Color: =RGBA(153, 27, 27, 1)
                        FontWeight: =FontWeight.Bold
                        Height: =40
                        Size: =7.8
${yamlProp("Text", conflictWarnTextFx, 24)}
                        Width: =764
                        X: =14
                        Y: =4

                s12_btnCancelTeamEdit As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    Fill: =RGBA(246, 242, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", cancelEditAllocFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =7.8
                    Text: ="Cancelar Edição"
                    Visible: =!IsBlank(varEditingDelivAllocId)
                    Width: =134
                    X: =812
                    Y: =70

            s12_rectAllocHdrBg As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =32
                Width: =956
                X: =0
                Y: =128

            s12_lblAlColName As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.0
                Text: ="Profissional • Cargo"
                Width: =236
                X: =12
                Y: =128

            s12_lblAlColRole As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.0
                Text: ="Papel no Projeto"
                Width: =216
                X: =256
                Y: =128

            s12_lblAlColWindow As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.0
                Text: ="Período Alocado"
                Width: =196
                X: =480
                Y: =128

            s12_lblAlColPct As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.0
                Text: ="Dedicação / Horas"
                Width: =112
                X: =684
                Y: =128

            s12_lblAlColAct As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.0
                Text: ="Ações"
                Width: =142
                X: =804
                Y: =128

            s12_lblAllocEmpty As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =56
                Size: =8.8
                Text: ="Nenhum profissional alocado nominalmente neste projeto ainda. Utilize o formulário acima."
                Visible: =CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) = 0
                Width: =908
                X: =24
                Y: =290

            s12_galProjAllocations As gallery.galleryVertical:
                Height: =364
                Items: =Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =52
                Visible: =CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0
                Width: =956
                X: =0
                Y: =162

                s12_rectAllocRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =956
                    X: =0
                    Y: =51

                s12_lblRowAlUser As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8.4
                    Text: =ThisItem.UserName & If(!IsBlank(Trim(ThisItem.CargoSigla)), " (" & ThisItem.CargoSigla & ")", "")
                    Width: =236
                    X: =12
                    Y: =8

                s12_lblRowAlRole As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =36
                    Size: =8.0
                    Text: =ThisItem.RoleInProject & If(!IsBlank(Trim(ThisItem.WbsCode)), " • WBS: " & Trim(ThisItem.WbsCode), "")
                    Width: =216
                    X: =256
                    Y: =8

                s12_lblRowAlDates As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =36
                    Size: =8.0
                    Text: =Text(ThisItem.StartDate, "dd/mm/yyyy") & " → " & Text(ThisItem.EndDate, "dd/mm/yyyy")
                    Width: =196
                    X: =480
                    Y: =8

                s12_lblRowAlPct As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =36
                    Size: =8.2
                    Text: =Text(Round(ThisItem.AllocPct, 0)) & "% • " & Text(Round(ThisItem.PlannedHrs, 1)) & "h"
                    Width: =112
                    X: =684
                    Y: =8

                s12_btnEditProjAlloc As button:
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(246, 242, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", editProjAllocFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.6
                    Text: ="Editar"
                    Width: =66
                    X: =804
                    Y: =11

                s12_btnDelProjAlloc As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(197, 48, 48, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(153, 27, 27, 1)
${yamlProp("OnSelect", delProjAllocFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.6
                    Text: ="Remover"
                    Width: =70
                    X: =876
                    Y: =11`;
}


function renderAdoBoardTab() {
    const canEditPostGoFx = fxCanEditPostGoExpr();
    const isReadyFx = `${canEditPostGoFx} && !IsBlank(varSelectedDeliveryProjId) && CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) > 0 && !IsBlank(Trim(varParamAdoOrgUrl)) && varParamHasAdoPat && !IsBlank(Trim(s12_txtProjAdoTarget.Text))`;
    const launchFx = `With({ _modeCode: If(s12_ddProjAdoMode.Selected.Value = "Projeto Existente (Criar Ãrea & Board)", "PROJETO_EXISTENTE", "CRIAR_NOVO_PROJETO") }, Launch(varParamEnvBaseUrl & "/WebResources/atos_AzureDevOpsBridge.html?data=" & EncodeUrl("mode=sync&projectId=" & Lower(Text(varSelectedDeliveryProjId)) & "&provMode=" & _modeCode & "&targetProject=" & Trim(s12_txtProjAdoTarget.Text)), {}, LaunchTarget.New))`;
    return `        s12_cntTabAdo As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            Height: =528
            Visible: =varDeliveryActiveTab = "ADO_SYNC"
            Width: =956
            X: =0
            Y: =132

            s12_rectAdoStatusCard As rectangle:
                Fill: =RGBA(251, 250, 253, 1)
                Height: =86
                Width: =956
                X: =0
                Y: =0

            s12_lblAdoStatusTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.0
                Text: =If(!IsBlank(Trim(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).AdoBoardUrl)), "Azure DevOps Board sincronizado", "Azure DevOps Board nÃ£o sincronizado")
                Width: =600
                X: =14
                Y: =10

            s12_lblAdoStatusDesc As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =7.8
                Text: =Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).AdoSyncSummary, "Ainda nÃ£o hÃ¡ sincronizaÃ§Ã£o registrada para este projeto.")
                Width: =600
                X: =14
                Y: =34

            s12_btnOpenAdoBoard As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =If(!IsBlank(Trim(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).AdoBoardUrl)), DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Launch(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).AdoBoardUrl, {}, LaunchTarget.New)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="Abrir Board no Azure DevOps"
                Width: =240
                X: =700
                Y: =26

            s12_lblAdoConfigTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.0
                Text: ="ConfiguraÃ§Ã£o de Destino"
                Width: =926
                X: =14
                Y: =96

            s12_ddProjAdoMode As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =If(Coalesce(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).AdoSavedMode, varParamAdoDefaultMode) = "CRIAR_NOVO_PROJETO", "Criar Novo Projeto (Team Project)", "Projeto Existente (Criar Ãrea & Board)")
                DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Items: =["Projeto Existente (Criar Ãrea & Board)", "Criar Novo Projeto (Team Project)"]
                Size: =8.0
                Value: =Value
                Width: =300
                X: =14
                Y: =130

            s12_txtProjAdoTarget As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =With({ _sel: LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId) }, If(!IsBlank(Trim(_sel.AdoSavedTarget)), _sel.AdoSavedTarget, If(s12_ddProjAdoMode.Selected.Value = "Criar Novo Projeto (Team Project)", Substitute(Substitute(Substitute(_sel.ProposalCode & " - " & _sel.ProjectName, " ", "-"), "(", ""), ")", ""), varParamAdoDefaultProject)))
                DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Nome do projeto no Azure DevOps..."
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.0
                Width: =300
                X: =326
                Y: =130

            s12_lblAdoReadiness As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =34
                Size: =7.8
                Text: =If(IsBlank(Trim(varParamAdoOrgUrl)) || !varParamHasAdoPat, "Admin: parametrize URL e PAT do Azure DevOps primeiro.", CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)) = 0, "Aloque profissionais na aba 2. Time Nominal Alocado primeiro.", IsBlank(Trim(s12_txtProjAdoTarget.Text)), "Informe o nome do projeto destino.", "Pronto para sincronizar: 1 Epic â€¢ " & Text(CountRows(colDeliveryReqs)) & " Feature(s) (RQs) â€¢ " & Text(CountRows(Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId))) & " profissional(is) alocado(s)")
                Width: =926
                X: =14
                Y: =174

            s12_lblAdoPreviewTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.0
                Text: ="PrÃ©via de AlocaÃ§Ã£o"
                Width: =926
                X: =14
                Y: =228

            s12_galAdoPreview As gallery.galleryVertical:
                DelayItemLoading: =true
                Height: =180
                Items: =colDeliveryReqs
                Layout: =Layout.Vertical
                LoadingSpinner: =LoadingSpinner.Data
                TemplateSize: =46
                Width: =926
                X: =14
                Y: =260

                s12_rectAdoReqBg As rectangle:
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =42
                    OnSelect: =Select(Parent)
                    Width: =926
                    X: =0
                    Y: =2

                s12_lblAdoReqCode As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =24
                    OnSelect: =Select(Parent)
                    Size: =8.2
                    Text: =ThisItem.ReqCode
                    Width: =120
                    X: =10
                    Y: =9

                s12_lblAdoReqTitle As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =24
                    OnSelect: =Select(Parent)
                    Size: =7.8
                    Text: =ThisItem.ReqTitle
                    Width: =360
                    X: =140
                    Y: =9

                s12_lblAdoReqHours As label:
                    Color: =RGBA(98, 86, 132, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =24
                    OnSelect: =Select(Parent)
                    Size: =7.8
                    Text: =Text(ThisItem.SoldHours, "0 h")
                    Width: =80
                    X: =510
                    Y: =9

                s12_lblAdoReqOwner As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =24
                    OnSelect: =Select(Parent)
                    Size: =7.8
                    Text: =With({ _owner: LookUp(colNominalAllocations, ProjectId = varSelectedDeliveryProjId && ReqCode = ThisItem.ReqCode) }, If(!IsBlank(_owner.UserEmail), _owner.UserName, "Sem alocaÃ§Ã£o (serÃ¡ criado sem responsÃ¡vel)"))
                    Width: =300
                    X: =600
                    Y: =9

            s12_btnGenerateAdoBoard As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =If(${isReadyFx}, DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =${launchFx}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.4
                Text: ="Gerar / Sincronizar Board no Azure DevOps"
                Width: =300
                X: =640
                Y: =468`;
}

function renderGovernanceNotesTab() {
    const canEditPostGoFx = fxCanEditPostGoExpr();
    const addActionFx = `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode alterar o plano de ação."),
    IsBlank(Trim(s12_txtActItem.Text)),
    Notify("Informe a descrição do item da ação antes de adicionar.", NotificationType.Warning),
    With(
        {
            _nextActNum: CountRows(colDeliveryActionPlan) + 1,
            _nowActDt: Now()
        },
        Collect(
            colDeliveryActionPlan,
            {
                ActionId: "ACT-" & Text(Year(_nowActDt), "0000") & Right("0" & Text(Month(_nowActDt)), 2) & Right("0" & Text(Day(_nowActDt)), 2) & Right("0" & Text(Hour(_nowActDt)), 2) & Right("0" & Text(Minute(_nowActDt)), 2) & Right("0" & Text(Second(_nowActDt)), 2) & "-" & Text(_nextActNum),
                ItemText: Left(Trim(s12_txtActItem.Text), 350),
                OwnerName: Left(
                    If(
                        IsBlank(Trim(s12_txtActOwner.Text)),
                        Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), "Equipe"),
                        Trim(s12_txtActOwner.Text)
                    ),
                    160
                ),
                DueDateText: Text(Coalesce(s12_dpActDue.SelectedDate, Today()), "dd/mm/yyyy"),
                StatusText: Coalesce(s12_ddActStatus.Selected.Value, "Aberto")
            }
        )
    );
    Reset(s12_txtActItem);
    Reset(s12_txtActOwner);
    Reset(s12_ddActStatus);
    Set(varStatus, "Item adicionado ao plano de ação. Clique em Salvar Acompanhamento Executivo para gravar.")
)`;

    const toggleApStatusFx = `If(
    ${canEditPostGoFx},
    Patch(
        colDeliveryActionPlan,
        ThisItem,
        {
            StatusText: Switch(
                ThisItem.StatusText,
                "Aberto", "Em Andamento",
                "Em Andamento", "Concluído",
                "Aberto"
            )
        }
    )
)`;

    const delApRowFx = `If(${canEditPostGoFx}, RemoveIf(colDeliveryActionPlan, ActionId = ThisItem.ActionId))`;

    const saveGovNotesFx = `If(
    !(${canEditPostGoFx}),
    Set(varStatus, "Acesso somente leitura: apenas PM, Arquiteto ou Administrador pode salvar o acompanhamento executivo."),
    IsBlank(varSelectedDeliveryProjId),
    Notify("Selecione um projeto em Go na coluna à esquerda antes de salvar o acompanhamento.", NotificationType.Warning),
    ${indentLines(
        fxWithActionFeedback(
            "\"Salvando acompanhamento executivo...\"",
            "\"Acompanhamento executivo gravado!\"",
            `Set(varDelivRisksText, Coalesce(s12_txtRisks.Text, ""));
    Set(varDelivDecisionsText, Coalesce(s12_txtDecisions.Text, ""));
    Patch(
        Projetos,
        LookUp(Projetos, Projeto = varSelectedDeliveryProjId),
        {
            'Notas da execução': Left(
                JSON(
                    {
                        risks: Coalesce(s12_txtRisks.Text, ""),
                        decisions: Coalesce(s12_txtDecisions.Text, ""),
                        actions: ForAll(
                            colDeliveryActionPlan As _apSer,
                            {
                                id: _apSer.ActionId,
                                item: _apSer.ItemText,
                                owner: _apSer.OwnerName,
                                dueDate: _apSer.DueDateText,
                                status: _apSer.StatusText
                            }
                        )
                    },
                    JSONFormat.Compact
                ),
                35000
            )
        }
    );
    Refresh(Projetos);
    Set(varStatus, "Riscos, decisões e plano de ação salvos com sucesso.")`
        ),
        4
    ).trimStart()}
)`;

    const apStatusFillFx = `Switch(ThisItem.StatusText, "Concluído", RGBA(16, 124, 65, 1), "Em Andamento", RGBA(2, 132, 199, 1), RGBA(90, 23, 154, 1))`;

    return `        s12_cntTabGov As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =528
            Visible: =varDeliveryActiveTab = "GOVERNANCE_NOTES"
            Width: =956
            X: =0
            Y: =132

            s12_lblRisksCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.2
                Text: ="Riscos e Impedimentos"
                Width: =460
                X: =10
                Y: =4

            s12_lblDecisionsCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.2
                Text: ="Decisões Tomadas"
                Width: =460
                X: =486
                Y: =4

            s12_txtRisks As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDelivRisksText
                DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =148
                HintText: ="Registre riscos técnicos, dependências externas ou impedimentos ativos..."
                Mode: =TextMode.MultiLine
                OnChange: =If(${canEditPostGoFx}, Set(varDelivRisksText, Self.Text))
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.2
                Width: =460
                X: =10
                Y: =26

            s12_txtDecisions As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDelivDecisionsText
                DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =148
                HintText: ="Registre decisões de escopo, arquitetura e governança acordadas em comitê..."
                Mode: =TextMode.MultiLine
                OnChange: =If(${canEditPostGoFx}, Set(varDelivDecisionsText, Self.Text))
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.2
                Width: =460
                X: =486
                Y: =26

            s12_cntActAddBar As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(218, 206, 248, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(251, 250, 253, 1)
                Height: =64
                Width: =936
                X: =10
                Y: =182

                s12_lblActItemCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.4
                    Text: ="Item da Ação"
                    Width: =330
                    X: =10
                    Y: =4

                s12_lblActOwnerCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.4
                    Text: ="Responsável"
                    Width: =186
                    X: =348
                    Y: =4

                s12_lblActDueCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.4
                    Text: ="Prazo"
                    Width: =130
                    X: =542
                    Y: =4

                s12_lblActStCap As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =16
                    Size: =7.4
                    Text: ="Status"
                    Width: =132
                    X: =680
                    Y: =4

                s12_txtActItem As text:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =""
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    HintText: ="Descreva a ação executiva..."
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.0
                    Width: =330
                    X: =10
                    Y: =24

                s12_txtActOwner As text:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =""
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    HintText: ="Responsável..."
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.0
                    Width: =186
                    X: =348
                    Y: =24

                s12_dpActDue As datepicker:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    DefaultDate: =DateAdd(Today(), 7, TimeUnit.Days)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.View)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    Size: =8.0
                    Width: =130
                    X: =542
                    Y: =24

                s12_ddActStatus As dropdown:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: ="Aberto"
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(255, 255, 255, 1)
                    Height: =30
                    Items: =["Aberto","Em Andamento","Concluído"]
                    Size: =8.0
                    Value: =Value
                    Width: =132
                    X: =680
                    Y: =24

                s12_btnAddActItem As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(18, 4, 42, 1)
                    HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", addActionFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8.0
                    Text: ="+ Adicionar"
                    Width: =106
                    X: =820
                    Y: =24

            s12_rectActHdrBg As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =28
                Width: =936
                X: =10
                Y: =252

            s12_lblApColItem As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =7.8
                Text: ="Plano de Ação (" & Text(CountRows(colDeliveryActionPlan)) & ")"
                Width: =388
                X: =20
                Y: =252

            s12_lblApColOwner As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =7.8
                Text: ="Responsável"
                Width: =186
                X: =416
                Y: =252

            s12_lblApColDue As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =7.8
                Text: ="Prazo"
                Width: =106
                X: =610
                Y: =252

            s12_lblApColStatus As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =7.8
                Text: ="Status & Ações"
                Width: =212
                X: =724
                Y: =252

            s12_lblActionEmpty As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =44
                Size: =8.4
                Text: ="Nenhum item no plano de ação deste projeto. Utilize a barra acima para adicionar."
                Visible: =CountRows(colDeliveryActionPlan) = 0
                Width: =908
                X: =24
                Y: =340

            s12_galActionPlan As gallery.galleryVertical:
                Height: =192
                Items: =colDeliveryActionPlan
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =44
                Visible: =CountRows(colDeliveryActionPlan) > 0
                Width: =936
                X: =10
                Y: =282

                s12_rectApSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =936
                    X: =0
                    Y: =43

                s12_lblRowApItem As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =32
                    Size: =8.2
                    Text: =ThisItem.ItemText
                    Width: =388
                    X: =10
                    Y: =6

                s12_lblRowApOwner As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =32
                    Size: =8.0
                    Text: =ThisItem.OwnerName
                    Width: =186
                    X: =406
                    Y: =6

                s12_lblRowApDue As label:
                    Color: =RGBA(55, 45, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =32
                    Size: =8.0
                    Text: =ThisItem.DueDateText
                    Width: =106
                    X: =600
                    Y: =6

                s12_btnToggleApStatus As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
${yamlProp("Fill", apStatusFillFx, 20)}
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    HoverColor: =RGBA(18, 4, 42, 1)
                    HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", toggleApStatusFx, 20)}
                    RadiusBottomLeft: =14
                    RadiusBottomRight: =14
                    RadiusTopLeft: =14
                    RadiusTopRight: =14
                    Size: =7.6
                    Text: =ThisItem.StatusText
                    Width: =136
                    X: =714
                    Y: =8

                s12_btnDelApRow As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =If(${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                    Fill: =RGBA(197, 48, 48, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(153, 27, 27, 1)
${yamlProp("OnSelect", delApRowFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.4
                    Text: ="Excluir"
                    Width: =68
                    X: =858
                    Y: =8

            s12_lblGovHint As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =30
                Size: =7.8
                Text: ="Clique em Salvar Acompanhamento Executivo para gravar riscos, decisões e o plano de ação no projeto."
                Width: =630
                X: =10
                Y: =486

            s12_btnSaveGovNotes As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =If(!IsBlank(varSelectedDeliveryProjId) && ${canEditPostGoFx}, DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveGovNotesFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.4
                Text: ="Salvar Acompanhamento Executivo"
                Width: =290
                X: =656
                Y: =484`;
}

function buildScrDeliveryExec() {
    const refreshCapFx = stripSemi(fxRefreshCapacityAndKpis());
    const refreshSelWsFx = stripSemi(fxRefreshDeliveryWorkspace("varSelectedDeliveryProjId"));

    const extraResetFx = [
        `Set(varEditingDelivAllocId, ${BLANK_GUID_FX})`,
        "If(IsBlank(varDeliveryActiveTab), Set(varDeliveryActiveTab, \"RQ_PROGRESS\"))"
    ].join(";\n");

    const extraOnVisibleFx = [
        refreshCapFx,
        `If((IsBlank(varSelectedDeliveryProjId) || IsBlank(LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId))) && CountRows(colGoProjectsDelivery) > 0, Set(varSelectedDeliveryProjId, First(colGoProjectsDelivery).ProjectId))`,
        `If(!IsBlank(varSelectedDeliveryProjId), ${refreshSelWsFx})`,
        buildResetWorkspaceControlsFx()
    ].join(";\n");

    const bodyYaml = [
        renderLeftProjList(),
        `    s12_cntExecWorkspace As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =660
        Width: =956
        X: =390
        Y: =94`,
        renderExecHeaderAndSubTabs(),
        renderRqProgressTab(),
        renderTeamAllocTab(),
        renderGovernanceNotesTab(),
        renderAdoBoardTab()
    ].join("\n\n");

    return renderHubShell("s12", "DELIVERY", {
        screenName: "ScrDeliveryExec",
        extraResetFx,
        extraOnVisibleFx,
        bodyYaml
    });
}

module.exports = {
    buildScrDeliveryExec
};
