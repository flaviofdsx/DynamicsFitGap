"use strict";

// Hub Aba 4 — Capacity & KPIs (ScrCapacityKpis, prefixo "s11").
// 100% controles nativos Power Apps em 1366 x 768, sem sobreposição:
//   - Sub-aba 1 (CALENDARIO): 4 KPIs mensais, filtros por cargo/sobrecarga/bench, grade semanal Sem 1..Sem 5 e modal de Alocação Nominal
//   - Sub-aba 2 (ANALISTAS): 4 KPIs globais de pré-vendas e grade analítica de produtividade em horas úteis (8h/dia)
//   - Sub-aba 3 (FERIAS): Cadastro inline e listagem/exclusão de Férias & Ausências com recálculo imediato

const { BLANK_GUID_FX, fxBridgeUrlExpr, indentLines, yamlProp } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxRefreshCapacityAndKpis
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderCapKpiCard(prefix, x, width, opts) {
    const {
        titleText,
        valueFx,
        subFx,
        borderExpr = "RGBA(225, 216, 245, 1)",
        accentExpr = "RGBA(90, 23, 154, 1)",
        titleColExpr = "RGBA(90, 23, 154, 1)",
        valColExpr = "RGBA(18, 4, 42, 1)"
    } = opts;
    const innerW = width - 28;
    return `        ${prefix} As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =${borderExpr}
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =76
            Width: =${width}
            X: =${x}
            Y: =0

            ${prefix}_accent As rectangle:
                Fill: =${accentExpr}
                Height: =76
                Width: =5
                X: =0
                Y: =0

            ${prefix}_cap As label:
                Color: =${titleColExpr}
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.6
                Text: ="${titleText}"
                Width: =${innerW}
                X: =16
                Y: =6

            ${prefix}_val As label:
                Color: =${valColExpr}
                FontWeight: =FontWeight.Bold
                Height: =28
                Size: =13.5
${yamlProp("Text", valueFx, 16)}
                Width: =${innerW}
                X: =16
                Y: =24

            ${prefix}_sub As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.5
${yamlProp("Text", subFx, 16)}
                Width: =${innerW}
                X: =16
                Y: =52`;
}

function renderWeekHeatButton(weekNum, x) {
    const pctField = `ThisItem.S${weekNum}Pct`;
    const vacField = `ThisItem.S${weekNum}HasVac`;
    const fillFx = `If(${pctField} > 100, RGBA(254, 226, 226, 1), ${pctField} >= 70, RGBA(209, 250, 229, 1), ${pctField} >= 1, RGBA(237, 233, 254, 1), ${vacField}, RGBA(224, 242, 254, 1), RGBA(241, 245, 249, 1))`;
    const colFx = `If(${pctField} > 100, RGBA(185, 28, 28, 1), ${pctField} >= 70, RGBA(6, 95, 70, 1), ${pctField} >= 1, RGBA(90, 23, 154, 1), ${vacField}, RGBA(3, 105, 161, 1), RGBA(100, 116, 139, 1))`;
    const borderFx = `If(${pctField} > 100, RGBA(248, 113, 113, 1), ${pctField} >= 70, RGBA(52, 211, 153, 1), ${pctField} >= 1, RGBA(167, 139, 250, 1), ${vacField}, RGBA(125, 211, 252, 1), RGBA(203, 213, 225, 1))`;
    const textFx = `If(${pctField} >= 999, "Confl.", Text(${pctField}) & "%") & If(${vacField}, " 🏖", "")`;

    return `                s11_btnRowSem${weekNum} As button:
                    BorderColor: =${borderFx}
                    BorderThickness: =1
                    Color: =${colFx}
                    DisplayMode: =DisplayMode.View
                    Fill: =${fillFx}
                    FontWeight: =FontWeight.Bold
                    Height: =34
                    PaddingBottom: =0
                    PaddingLeft: =2
                    PaddingRight: =2
                    PaddingTop: =0
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.6
${yamlProp("Text", textFx, 20)}
                    Width: =64
                    X: =${x}
                    Y: =10`;
}

function buildScrCapacityKpis() {
    const refreshCapFx = stripSemi(fxRefreshCapacityAndKpis());

    const resetAllocModalInputsFx = [
        "Reset(s11_ddAllocUser)",
        "Reset(s11_ddAllocProj)",
        "Reset(s11_txtAllocRole)",
        "Reset(s11_dpAllocStart)",
        "Reset(s11_dpAllocEnd)",
        "Reset(s11_ddAllocPct)",
        "Reset(s11_txtAllocNotes)"
    ].join(";\n");

    const resetVacInputsFx = [
        "Reset(s11_ddVacUser)",
        "Reset(s11_ddVacType)",
        "Reset(s11_dpVacStart)",
        "Reset(s11_dpVacEnd)",
        "Reset(s11_txtVacNotes)"
    ].join(";\n");

    const extraResetFx = [
        "Set(varShowAllocModal, false)",
        "Reset(s11_ddTierFilter)",
        "Reset(s11_txtAnSearch)",
        resetAllocModalInputsFx,
        resetVacInputsFx
    ].join(";\n");

    const prevMonthFx = fxWithActionFeedback(
        "\"Atualizando calendário para o mês anterior...\"",
        "\"Calendário mensal atualizado!\"",
        `If(
    varCapRefMonth <= 1,
    Set(varCapRefMonth, 12);
    Set(varCapRefYear, varCapRefYear - 1),
    Set(varCapRefMonth, varCapRefMonth - 1)
);
${refreshCapFx}`
    );

    const nextMonthFx = fxWithActionFeedback(
        "\"Atualizando calendário para o próximo mês...\"",
        "\"Calendário mensal atualizado!\"",
        `If(
    varCapRefMonth >= 12,
    Set(varCapRefMonth, 1);
    Set(varCapRefYear, varCapRefYear + 1),
    Set(varCapRefMonth, varCapRefMonth + 1)
);
${refreshCapFx}`
    );

    const exportCapXlsxFx = `Set(varStatus, "Gerando planilha mensal de Capacity (.xlsx) para " & Right("0" & Text(varCapRefMonth), 2) & "/" & Text(varCapRefYear) & "...");
Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=capacity&year=" & Text(varCapRefYear) & "&month=" & Text(varCapRefMonth)), {}, LaunchTarget.New)`;

    const monthTitleFx = `Switch(
    varCapRefMonth,
    1, "Janeiro",
    2, "Fevereiro",
    3, "Março",
    4, "Abril",
    5, "Maio",
    6, "Junho",
    7, "Julho",
    8, "Agosto",
    9, "Setembro",
    10, "Outubro",
    11, "Novembro",
    12, "Dezembro",
    "Mês"
) & " / " & Text(varCapRefYear)`;

    const calFilteredItemsFx = `Filter(
    colCapacityMonthlyGrid,
    (Coalesce(varCapTierFilter, "Todos") = "Todos" || IsBlank(Trim(varCapTierFilter)) || Tier = varCapTierFilter) &&
    Switch(
        Coalesce(varCapStatusFilter, "Todos"),
        "Sobrecarga (>100%)", UtilPct > 100 || HasDailyConflict,
        "Com Saldo Livre (<85%)", UtilPct < 85 && FreeHrs > 0,
        true
    )
)`;

    const calFilterSummaryFx = `With(
    {
        _fltCap: ${indentLines(calFilteredItemsFx, 8).trim()}
    },
    "Exibindo " & Text(CountRows(_fltCap)) & " de " & Text(CountRows(colCapacityMonthlyGrid)) & " • Livre: " & Text(Round(Coalesce(Sum(_fltCap, FreeHrs), 0), 1), "0.0", "pt-BR") & "h"
)`;

    const openNewAllocModalFx = [
        `Set(varEditingAllocId, ${BLANK_GUID_FX})`,
        "Set(varAllocTargetUserEmail, \"\")",
        resetAllocModalInputsFx,
        "Set(varShowAllocModal, true)"
    ].join(";\n");

    const openRowManageAllocFx = [
        `Set(varEditingAllocId, ${BLANK_GUID_FX})`,
        "Set(varAllocTargetUserEmail, ThisItem.UserEmail)",
        resetAllocModalInputsFx,
        "Set(varShowAllocModal, true)"
    ].join(";\n");

    const allocUserItemsFx = `ForAll(
    Filter(colTeamUsersCapacity, Active = "Sim") As _tuOpt,
    {
        Value: _tuOpt.UserName & If(!IsBlank(Trim(_tuOpt.Tier)), " (" & _tuOpt.Tier & ")", ""),
        UserId: _tuOpt.UserId,
        UserEmail: _tuOpt.UserEmail,
        UserName: _tuOpt.UserName,
        Tier: _tuOpt.Tier
    }
)`;

    const allocUserDefaultFx = `With(
    {
        _editRowU: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank()),
        _targetMailU: Lower(Trim(Coalesce(varAllocTargetUserEmail, "")))
    },
    With(
        {
            _effMailU: If(!IsBlank(_editRowU) && !IsBlank(Trim(_editRowU.UserEmail)), Lower(Trim(_editRowU.UserEmail)), _targetMailU)
        },
        With(
            {
                _matchU: If(!IsBlank(_effMailU), LookUp(colTeamUsersCapacity, Lower(Trim(UserEmail)) = _effMailU), First(Filter(colTeamUsersCapacity, Active = "Sim")))
            },
            If(!IsBlank(_matchU), _matchU.UserName & If(!IsBlank(Trim(_matchU.Tier)), " (" & _matchU.Tier & ")", ""), "")
        )
    )
)`;

    const allocProjItemsFx = `ForAll(
    colGoProjectsDelivery As _gpOpt,
    {
        Value: _gpOpt.ProposalCode & If(!IsBlank(Trim(_gpOpt.WbsCode)), " [WBS: " & Trim(_gpOpt.WbsCode) & "]", "") & " — " & _gpOpt.ProjectName & " (" & _gpOpt.ClientName & ")",
        ProjectId: _gpOpt.ProjectId,
        ProposalCode: _gpOpt.ProposalCode,
        WbsCode: _gpOpt.WbsCode,
        ProjectName: _gpOpt.ProjectName,
        ClientName: _gpOpt.ClientName
    }
)`;

    const allocProjDefaultFx = `With(
    {
        _editRowP: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    With(
        {
            _matchP: If(!IsBlank(_editRowP), LookUp(colGoProjectsDelivery, ProjectId = _editRowP.ProjectId), First(colGoProjectsDelivery))
        },
        If(!IsBlank(_matchP), _matchP.ProposalCode & If(!IsBlank(Trim(_matchP.WbsCode)), " [WBS: " & Trim(_matchP.WbsCode) & "]", "") & " — " & _matchP.ProjectName & " (" & _matchP.ClientName & ")", "")
    )
)`;

    const allocPctItemsFx = `Table(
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

    const allocPctDefaultFx = `With(
    {
        _editRowPct: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    If(!IsBlank(_editRowPct) && _editRowPct.AllocPct > 0, Text(Round(_editRowPct.AllocPct, 0)) & "%", "100%")
)`;

    const allocRoleDefaultFx = `With(
    {
        _editRowRl: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    If(!IsBlank(_editRowRl) && !IsBlank(Trim(_editRowRl.RoleInProject)), _editRowRl.RoleInProject, "Consultor Dynamics 365 & Power Platform")
)`;

    const allocStartDefaultFx = `With(
    {
        _editRowSt: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    If(!IsBlank(_editRowSt) && !IsBlank(_editRowSt.StartDate), _editRowSt.StartDate, Date(varCapRefYear, varCapRefMonth, 1))
)`;

    const allocEndDefaultFx = `With(
    {
        _editRowEn: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    If(
        !IsBlank(_editRowEn) && !IsBlank(_editRowEn.EndDate),
        _editRowEn.EndDate,
        DateAdd(DateAdd(Date(varCapRefYear, varCapRefMonth, 1), 1, TimeUnit.Months), -1, TimeUnit.Days)
    )
)`;

    const allocNotesDefaultFx = `With(
    {
        _editRowNt: If(!IsBlank(varEditingAllocId), LookUp(colNominalAllocations, AllocId = varEditingAllocId), Blank())
    },
    If(!IsBlank(_editRowNt), _editRowNt.Notes, "")
)`;

    const allocLiveWarnFx = `With(
    {
        _selMailW: Lower(Trim(Coalesce(s11_ddAllocUser.Selected.UserEmail, varAllocTargetUserEmail, ""))),
        _selStW: Coalesce(s11_dpAllocStart.SelectedDate, Today()),
        _selEnW: Coalesce(s11_dpAllocEnd.SelectedDate, Today())
    },
    With(
        {
            _vacHits: Filter(
                colTeamVacations,
                !IsBlank(_selMailW) &&
                Lower(Trim(UserEmail)) = _selMailW &&
                StartDate <= _selEnW &&
                EndDate >= _selStW
            ),
            _capRowW: LookUp(colCapacityMonthlyGrid, Lower(Trim(UserEmail)) = _selMailW)
        },
        If(
            CountRows(colGoProjectsDelivery) = 0,
            "Nenhum projeto aprovado em Go disponível para alocação nominal no momento.",
            CountRows(_vacHits) > 0,
            "🏖 Atenção: profissional possui " & Text(CountRows(_vacHits)) & " período(s) de férias/ausência registrado(s) nesta janela (descontado automaticamente).",
            !IsBlank(_capRowW) && _capRowW.UtilPct >= 100,
            "⚠ Alerta: profissional já está com " & Text(_capRowW.UtilPct) & "% de ocupação no mês selecionado.",
            "Jornada 8h/dia útil • Férias e feriados são descontados automaticamente do cálculo."
        )
    )
)`;

    const saveAllocActionFx = `With(
    {
        _selUserId: s11_ddAllocUser.Selected.UserId,
        _selUserMail: Lower(Trim(Coalesce(s11_ddAllocUser.Selected.UserEmail, ""))),
        _selUserName: Trim(Coalesce(s11_ddAllocUser.Selected.UserName, "")),
        _selUserTier: Upper(Trim(Coalesce(s11_ddAllocUser.Selected.Tier, ""))),
        _selProjId: s11_ddAllocProj.Selected.ProjectId,
        _selProjCode: Trim(Coalesce(s11_ddAllocProj.Selected.ProposalCode, "S/C")),
        _selRole: If(IsBlank(Trim(s11_txtAllocRole.Text)), "Consultor Dynamics 365 & Power Platform", Trim(s11_txtAllocRole.Text)),
        _selStart: Coalesce(s11_dpAllocStart.SelectedDate, Date(varCapRefYear, varCapRefMonth, 1)),
        _selEndRaw: Coalesce(s11_dpAllocEnd.SelectedDate, Date(varCapRefYear, varCapRefMonth, 1)),
        _selPct: Min(100, Max(10, Coalesce(s11_ddAllocPct.Selected.Pct, 100))),
        _selNotes: Trim(Coalesce(s11_txtAllocNotes.Text, ""))
    },
    If(
        IsBlank(_selUserId) || IsBlank(_selUserMail),
        Notify("Selecione o profissional da equipe para registrar a alocação.", NotificationType.Warning),
        IsBlank(_selProjId),
        Notify("Selecione um projeto aprovado em Go antes de salvar a alocação.", NotificationType.Warning),
        _selEndRaw < _selStart,
        Notify("A data de término da alocação deve ser igual ou posterior à data de início.", NotificationType.Warning),
        ${indentLines(
            fxWithActionFeedback(
                "\"Salvando alocação nominal...\"",
                "\"Alocação nominal salva com sucesso!\"",
                `With(
            {
                _spanCalDays: Max(1, Min(366, DateDiff(_selStart, _selEndRaw, TimeUnit.Days) + 1))
            },
            With(
                {
                    _estBizDays: CountRows(
                        Filter(
                            ForAll(
                                Sequence(_spanCalDays, 0, 1) As _sdIdx,
                                {
                                    IsWkDay: Weekday(DateAdd(_selStart, _sdIdx.Value, TimeUnit.Days), StartOfWeek.Monday) <= 5
                                }
                            ),
                            IsWkDay
                        )
                    )
                },
                Patch(
                    'Alocações Nominais',
                    If(
                        !IsBlank(varEditingAllocId),
                        LookUp('Alocações Nominais', 'Alocação Nominal' = varEditingAllocId),
                        Defaults('Alocações Nominais')
                    ),
                    {
                        'Identificação da alocação': Left(_selUserName & " • " & _selProjCode & " (" & Text(_selPct) & "%)", 195),
                        Projeto: LookUp(Projetos, Projeto = _selProjId),
                        Funcionário: LookUp('Usuários FitGap', 'Usuário FitGap' = _selUserId),
                        'E-mail do profissional': Left(_selUserMail, 195),
                        'Nome do profissional': Left(_selUserName, 195),
                        'Cargo / Nível': Left(_selUserTier, 48),
                        'Papel no projeto': Left(_selRole, 118),
                        'Data de início': _selStart,
                        'Data de término': _selEndRaw,
                        'Percentual de alocação (%)': _selPct,
                        'Horas planejadas': Round(_estBizDays * 8 * (_selPct / 100), 1),
                        Observações: Left(_selNotes, 1900)
                    }
                )
            )
        );
        Set(varEditingAllocId, ${BLANK_GUID_FX});
        Set(varAllocTargetUserEmail, _selUserMail);
        ${indentLines(refreshCapFx, 8).trimStart()};
        ${indentLines(resetAllocModalInputsFx, 8).trimStart()};
        Set(varStatus, "Alocação nominal atualizada para " & _selUserName & " (" & Text(_selPct) & "%).")`
            ),
            8
        ).trimStart()}
    )
)`;

    const editAllocRowFx = [
        "Set(varEditingAllocId, ThisItem.AllocId)",
        "Set(varAllocTargetUserEmail, ThisItem.UserEmail)",
        resetAllocModalInputsFx
    ].join(";\n");

    const deleteAllocRowFx = `With(
    {
        _delAllocId: ThisItem.AllocId,
        _delAllocUser: ThisItem.UserName
    },
    ${indentLines(
        fxWithActionFeedback(
            "\"Removendo alocação nominal...\"",
            "\"Alocação nominal removida!\"",
            `RemoveIf('Alocações Nominais', 'Alocação Nominal' = _delAllocId);
If(varEditingAllocId = _delAllocId, Set(varEditingAllocId, ${BLANK_GUID_FX}));
${refreshCapFx};
Set(varStatus, "Alocação nominal removida de " & _delAllocUser & ".")`
        ),
        4
    ).trimStart()}
)`;

    const modalAllocsItemsFx = `Filter(
    colNominalAllocations,
    IsBlank(Trim(varAllocTargetUserEmail)) ||
    Lower(Trim(UserEmail)) = Lower(Trim(varAllocTargetUserEmail))
)`;

    const addVacationFx = `With(
    {
        _vUserId: s11_ddVacUser.Selected.UserId,
        _vUserMail: Lower(Trim(Coalesce(s11_ddVacUser.Selected.UserEmail, ""))),
        _vUserName: Trim(Coalesce(s11_ddVacUser.Selected.UserName, "")),
        _vType: Coalesce(s11_ddVacType.Selected.Value, "Férias"),
        _vStart: Coalesce(s11_dpVacStart.SelectedDate, Today()),
        _vEnd: Coalesce(s11_dpVacEnd.SelectedDate, Today()),
        _vNotes: Trim(Coalesce(s11_txtVacNotes.Text, ""))
    },
    If(
        IsBlank(_vUserId) || IsBlank(_vUserMail),
        Notify("Selecione o funcionário antes de registrar o período.", NotificationType.Warning),
        _vEnd < _vStart,
        Notify("A data de término deve ser igual ou posterior à data de início.", NotificationType.Warning),
        ${indentLines(
            fxWithActionFeedback(
                "\"Registrando período de férias / ausência...\"",
                "\"Período registrado e capacity recalculado!\"",
                `Patch(
            'Férias e Ausências',
            Defaults('Férias e Ausências'),
            {
                'Identificação da ausência': Left(_vType & " • " & _vUserName & " • " & Text(_vStart, "dd/mm/yyyy"), 195),
                Funcionário: LookUp('Usuários FitGap', 'Usuário FitGap' = _vUserId),
                'E-mail do profissional': Left(_vUserMail, 195),
                'Nome do profissional': Left(_vUserName, 195),
                'Tipo de ausência': Left(_vType, 58),
                'Data de início': _vStart,
                'Data de término': _vEnd,
                Observação: Left(_vNotes, 490)
            }
        );
        Reset(s11_txtVacNotes);
        ${indentLines(refreshCapFx, 8).trimStart()};
        Set(varStatus, _vType & " registrado(a) para " & _vUserName & " (" & Text(_vStart, "dd/mm/yyyy") & " a " & Text(_vEnd, "dd/mm/yyyy") & ").")`
            ),
            8
        ).trimStart()}
    )
)`;

    const deleteVacationFx = `With(
    {
        _delVacId: ThisItem.VacId,
        _delVacUser: ThisItem.UserName
    },
    ${indentLines(
        fxWithActionFeedback(
            "\"Excluindo período de ausência...\"",
            "\"Período removido e capacity atualizado!\"",
            `RemoveIf('Férias e Ausências', 'Férias e Ausência' = _delVacId);
${refreshCapFx};
Set(varStatus, "Período de ausência removido para " & _delVacUser & ".")`
        ),
        4
    ).trimStart()}
)`;

    const calKpisYaml = [
        renderCapKpiCard("s11_cntCalKpi1", 0, 320, {
            titleText: "CAPACIDADE LÍQUIDA NO MÊS",
            valueFx: `Text(Round(Coalesce(Sum(colCapacityMonthlyGrid, NetAvailHrs), 0), 1), "#,##0.0", "pt-BR") & " h"`,
            subFx: `Text(CountRows(colCapacityMonthlyGrid)) & " profissional(is) • descontando feriados e férias"`,
            accentExpr: "RGBA(90, 23, 154, 1)"
        }),
        renderCapKpiCard("s11_cntCalKpi2", 335, 320, {
            titleText: "HORAS ALOCADAS (PROJETOS GO)",
            valueFx: `Text(Round(Coalesce(Sum(colCapacityMonthlyGrid, AllocHrs), 0), 1), "#,##0.0", "pt-BR") & " h"`,
            subFx: `"Ocupação média: " & If(Coalesce(Sum(colCapacityMonthlyGrid, NetAvailHrs), 0) > 0, Text(Round((Coalesce(Sum(colCapacityMonthlyGrid, AllocHrs), 0) / Sum(colCapacityMonthlyGrid, NetAvailHrs)) * 100, 1), "0.0", "pt-BR") & "%", "0,0%")`,
            accentExpr: "RGBA(2, 132, 199, 1)",
            titleColExpr: "RGBA(2, 132, 199, 1)"
        }),
        renderCapKpiCard("s11_cntCalKpi3", 670, 320, {
            titleText: "SALDO LIVRE / BENCH DISPONÍVEL",
            valueFx: `Text(Round(Coalesce(Sum(colCapacityMonthlyGrid, FreeHrs), 0), 1), "#,##0.0", "pt-BR") & " h"`,
            subFx: `"AD: " & Text(Round(Coalesce(Sum(Filter(colCapacityMonthlyGrid, Left(Tier, 2) = "AD"), FreeHrs), 0), 0)) & "h • ARC: " & Text(Round(Coalesce(Sum(Filter(colCapacityMonthlyGrid, Left(Tier, 3) = "ARC"), FreeHrs), 0), 0)) & "h • PM: " & Text(Round(Coalesce(Sum(Filter(colCapacityMonthlyGrid, Left(Tier, 2) = "PM"), FreeHrs), 0), 0)) & "h"`,
            borderExpr: "RGBA(183, 228, 199, 1)",
            accentExpr: "RGBA(16, 124, 65, 1)",
            titleColExpr: "RGBA(16, 124, 65, 1)",
            valColExpr: "RGBA(16, 124, 65, 1)"
        }),
        renderCapKpiCard("s11_cntCalKpi4", 1006, 320, {
            titleText: "ALERTAS DE SOBRECARGA",
            valueFx: `Text(CountRows(Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict))) & " profissional(is)"`,
            subFx: `"Acima de 100% no mês ou conflito > 8h/dia"`,
            borderExpr: `If(CountRows(Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict)) > 0, RGBA(254, 202, 202, 1), RGBA(225, 216, 245, 1))`,
            accentExpr: `If(CountRows(Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict)) > 0, RGBA(197, 48, 48, 1), RGBA(16, 124, 65, 1))`,
            titleColExpr: `If(CountRows(Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict)) > 0, RGBA(197, 48, 48, 1), RGBA(90, 23, 154, 1))`,
            valColExpr: `If(CountRows(Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict)) > 0, RGBA(197, 48, 48, 1), RGBA(16, 124, 65, 1))`
        })
    ].join("\n\n");

    const weekHeatButtonsYaml = [
        renderWeekHeatButton(1, 534),
        renderWeekHeatButton(2, 604),
        renderWeekHeatButton(3, 674),
        renderWeekHeatButton(4, 744),
        renderWeekHeatButton(5, 814)
    ].join("\n\n");

    const analystKpiCardsYaml = [
        renderCapKpiCard("s11_cntAnKpi1", 0, 320, {
            titleText: "ORÇAMENTOS EM ESTIMATIVA AGORA",
            valueFx: `Text(CountRows(Filter(colPortfolioLive, Stage = "Em Estimativa"))) & " orçamento(s)"`,
            subFx: `Text(CountRows(Filter(colAnalystKpisGrid, ActiveInEstCount > 0))) & " analista(s) com estimativa em curso"`,
            accentExpr: "RGBA(127, 53, 253, 1)"
        }),
        renderCapKpiCard("s11_cntAnKpi2", 335, 320, {
            titleText: "TEMPO MÉDIO ÚTIL DE ESTIMATIVA",
            valueFx: `With({ _anWithMin: Filter(colAnalystKpisGrid, AvgEstBizMin > 0) }, If(CountRows(_anWithMin) > 0, Text(Round(Average(_anWithMin, AvgEstBizMin) / 60, 1), "0.0", "pt-BR") & " h úteis", "0,0 h úteis"))`,
            subFx: `"Jornada 8h/dia útil (seg–sex, sem almoço/feriados)"`,
            accentExpr: "RGBA(2, 132, 199, 1)",
            titleColExpr: "RGBA(2, 132, 199, 1)"
        }),
        renderCapKpiCard("s11_cntAnKpi3", 670, 320, {
            titleText: "% APROVAÇÃO DIRETA SEM REGRESSÃO",
            valueFx: `With({ _anDeliv: Filter(colAnalystKpisGrid, DeliveredCount > 0) }, If(CountRows(_anDeliv) > 0, Text(Round(Average(_anDeliv, FirstTimeRightPct), 0)) & "%", "100%"))`,
            subFx: `Text(Coalesce(Sum(colAnalystKpisGrid, DeliveredCount), 0)) & " estimativa(s) entregue(s) p/ validação"`,
            borderExpr: "RGBA(183, 228, 199, 1)",
            accentExpr: "RGBA(16, 124, 65, 1)",
            titleColExpr: "RGBA(16, 124, 65, 1)",
            valColExpr: "RGBA(16, 124, 65, 1)"
        }),
        renderCapKpiCard("s11_cntAnKpi4", 1006, 320, {
            titleText: "TAXA DE CONVERSÃO GO / NO-GO",
            valueFx: `With({ _gSum: Coalesce(Sum(colAnalystKpisGrid, GoCount), 0), _ngSum: Coalesce(Sum(colAnalystKpisGrid, NoGoCount), 0) }, If(_gSum + _ngSum > 0, Text(Round((_gSum / (_gSum + _ngSum)) * 100, 1), "0.0", "pt-BR") & "%", "0,0%"))`,
            subFx: `Text(Coalesce(Sum(colAnalystKpisGrid, GoCount), 0)) & " Go • " & Text(Coalesce(Sum(colAnalystKpisGrid, NoGoCount), 0)) & " No-Go consolidados"`,
            accentExpr: "RGBA(90, 23, 154, 1)"
        })
    ].join("\n\n");

    const analystGalleryItemsFx = `Filter(
    colAnalystKpisGrid,
    IsBlank(Trim(s11_txtAnSearch.Text)) ||
    (Lower(Trim(s11_txtAnSearch.Text)) in Lower(UserName & " " & UserEmail & " " & Tier))
)`;

    const bodyYaml = `    s11_cntSubTabBar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =40
        Width: =1326
        X: =20
        Y: =94

        s11_btnTabCal As button:
            BorderColor: =If(varCapActiveTab = "CALENDARIO", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varCapActiveTab = "CALENDARIO", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varCapActiveTab = "CALENDARIO", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varCapActiveTab, "CALENDARIO")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.0
            Text: ="Calendário de Capacity (Time)"
            Width: =226
            X: =8
            Y: =5

        s11_btnTabAnalysts As button:
            BorderColor: =If(varCapActiveTab = "ANALISTAS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varCapActiveTab = "ANALISTAS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varCapActiveTab = "ANALISTAS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varCapActiveTab, "ANALISTAS")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.0
            Text: ="KPIs de Analistas (Orçamentos)"
            Width: =234
            X: =240
            Y: =5

        s11_btnTabVacations As button:
            BorderColor: =If(varCapActiveTab = "FERIAS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varCapActiveTab = "FERIAS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varCapActiveTab = "FERIAS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varCapActiveTab, "FERIAS")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.0
            Text: ="Férias & Ausências"
            Width: =162
            X: =480
            Y: =5

        s11_btnExportCapXlsx As button:
            BorderColor: =RGBA(16, 124, 65, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(16, 124, 65, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportCapXlsxFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.0
            Text: ="Exportar Capacity (.xlsx)"
            Width: =194
            X: =650
            Y: =5

        s11_lblMonthRefCap As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =7.8
            Text: ="Competência Mensal:"
            Width: =140
            X: =852
            Y: =9

        s11_btnPrevMonth As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", prevMonthFx, 12)}
            PaddingBottom: =0
            PaddingLeft: =0
            PaddingRight: =0
            PaddingTop: =0
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="◀"
            Width: =38
            X: =1000
            Y: =5

        s11_lblMonthTitle As label:
            Align: =Align.Center
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =9.5
${yamlProp("Text", monthTitleFx, 12)}
            Width: =226
            X: =1046
            Y: =5

        s11_btnNextMonth As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", nextMonthFx, 12)}
            PaddingBottom: =0
            PaddingLeft: =0
            PaddingRight: =0
            PaddingTop: =0
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="▶"
            Width: =38
            X: =1280
            Y: =5

    s11_cntCalTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =612
        Visible: =varCapActiveTab = "CALENDARIO"
        Width: =1326
        X: =20
        Y: =142

${calKpisYaml}

        s11_cntCalFilterBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =40
            Width: =1326
            X: =0
            Y: =84

            s11_lblTierFilterCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8
                Text: ="Cargo / Senioridade:"
                Width: =130
                X: =12
                Y: =9

            s11_ddTierFilter As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(varCapTierFilter, "Todos")
                Fill: =RGBA(251, 250, 253, 1)
                Height: =30
                Items: =["Todos","ARC06","ARC05","AD05","AD04","AD03","AD02","PM06","PM05","PM04"]
                OnChange: =Set(varCapTierFilter, Coalesce(Self.Selected.Value, "Todos"))
                Size: =8.5
                Value: =Value
                Width: =134
                X: =148
                Y: =5

            s11_btnFltAll As button:
                BorderColor: =If(Coalesce(varCapStatusFilter, "Todos") = "Todos", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(Coalesce(varCapStatusFilter, "Todos") = "Todos", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(Coalesce(varCapStatusFilter, "Todos") = "Todos", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varCapStatusFilter, "Todos")
                RadiusBottomLeft: =14
                RadiusBottomRight: =14
                RadiusTopLeft: =14
                RadiusTopRight: =14
                Size: =7.8
                Text: ="Todos"
                Width: =86
                X: =294
                Y: =6

            s11_btnFltOver As button:
                BorderColor: =If(varCapStatusFilter = "Sobrecarga (>100%)", RGBA(248, 113, 113, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varCapStatusFilter = "Sobrecarga (>100%)", RGBA(255, 255, 255, 1), RGBA(185, 28, 28, 1))
                Fill: =If(varCapStatusFilter = "Sobrecarga (>100%)", RGBA(197, 48, 48, 1), RGBA(254, 242, 242, 1))
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(185, 28, 28, 1)
                OnSelect: =Set(varCapStatusFilter, "Sobrecarga (>100%)")
                RadiusBottomLeft: =14
                RadiusBottomRight: =14
                RadiusTopLeft: =14
                RadiusTopRight: =14
                Size: =7.8
                Text: ="Sobrecarga (>100%)"
                Width: =156
                X: =388
                Y: =6

            s11_btnFltFree As button:
                BorderColor: =If(varCapStatusFilter = "Com Saldo Livre (<85%)", RGBA(52, 211, 153, 1), RGBA(214, 198, 245, 1))
                BorderThickness: =1
                Color: =If(varCapStatusFilter = "Com Saldo Livre (<85%)", RGBA(255, 255, 255, 1), RGBA(6, 95, 70, 1))
                Fill: =If(varCapStatusFilter = "Com Saldo Livre (<85%)", RGBA(16, 124, 65, 1), RGBA(236, 253, 245, 1))
                FontWeight: =FontWeight.Bold
                Height: =28
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(13, 102, 53, 1)
                OnSelect: =Set(varCapStatusFilter, "Com Saldo Livre (<85%)")
                RadiusBottomLeft: =14
                RadiusBottomRight: =14
                RadiusTopLeft: =14
                RadiusTopRight: =14
                Size: =7.8
                Text: ="Com Saldo Livre (<85%)"
                Width: =178
                X: =552
                Y: =6

            s11_lblCalFilterSummary As label:
                Align: =Align.Right
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =7.8
${yamlProp("Text", calFilterSummaryFx, 16)}
                Width: =344
                X: =740
                Y: =8

            s11_btnNewAlloc As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openNewAllocModalFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="+ Nova Alocação Nominal"
                Width: =218
                X: =1096
                Y: =5

        s11_cntCalGridCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =480
            Width: =1326
            X: =0
            Y: =132

            s11_rectCalHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =38
                Width: =1326
                X: =0
                Y: =0

            s11_lblHdrUser As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="FUNCIONÁRIO & CARGO"
                Width: =216
                X: =12
                Y: =0

            s11_lblHdrNet As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="DISP. LÍQ."
                Width: =104
                X: =236
                Y: =0

            s11_lblHdrAlloc As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="ALOCADO"
                Width: =76
                X: =348
                Y: =0

            s11_lblHdrUtil As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="% OCUPAÇÃO"
                Width: =92
                X: =432
                Y: =0

            s11_lblHdrS1 As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.6
                Text: ="SEM 1"
                Width: =64
                X: =534
                Y: =0

            s11_lblHdrS2 As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.6
                Text: ="SEM 2"
                Width: =64
                X: =604
                Y: =0

            s11_lblHdrS3 As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.6
                Text: ="SEM 3"
                Width: =64
                X: =674
                Y: =0

            s11_lblHdrS4 As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.6
                Text: ="SEM 4"
                Width: =64
                X: =744
                Y: =0

            s11_lblHdrS5 As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.6
                Text: ="SEM 5"
                Width: =64
                X: =814
                Y: =0

            s11_lblHdrProjs As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="PROJETOS ATIVOS & LIBERAÇÃO"
                Width: =316
                X: =888
                Y: =0

            s11_lblHdrAct As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="AÇÃO"
                Width: =98
                X: =1214
                Y: =0

            s11_galCapacity As gallery.galleryVertical:
                Height: =442
${yamlProp("Items", calFilteredItemsFx, 16)}
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =If(ThisItem.UtilPct > 100 || ThisItem.HasDailyConflict, RGBA(255, 245, 245, 1), RGBA(255, 255, 255, 1))
                TemplatePadding: =0
                TemplateSize: =54
                Width: =1326
                X: =0
                Y: =38

                s11_rectCalRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =53

                s11_lblRowUserName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =8.8
                    Text: =ThisItem.UserName
                    Width: =216
                    X: =12
                    Y: =5

                s11_btnRowUserTier As button:
                    BorderThickness: =0
                    Color: =RGBA(127, 240, 255, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(37, 8, 74, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =20
                    PaddingBottom: =0
                    PaddingLeft: =6
                    PaddingRight: =6
                    PaddingTop: =0
                    RadiusBottomLeft: =10
                    RadiusBottomRight: =10
                    RadiusTopLeft: =10
                    RadiusTopRight: =10
                    Size: =7.2
                    Text: =If(IsBlank(Trim(ThisItem.Tier)), "EQUIPE", ThisItem.Tier) & If(ThisItem.BaseCapPct < 100, " • " & Text(ThisItem.BaseCapPct) & "%", "")
                    Width: =120
                    X: =12
                    Y: =28

                s11_lblRowNetHrs As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =20
                    Size: =8.6
                    Text: =Text(ThisItem.NetAvailHrs) & "h"
                    Width: =104
                    X: =236
                    Y: =5

                s11_btnRowVacBadge As button:
                    BorderColor: =RGBA(125, 211, 252, 1)
                    BorderThickness: =1
                    Color: =RGBA(3, 105, 161, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(224, 242, 254, 1)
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
                    Size: =7
                    Text: ="🏖 " & Text(ThisItem.VacDaysInMonth) & "d férias"
                    Visible: =ThisItem.VacDaysInMonth > 0
                    Width: =104
                    X: =236
                    Y: =27

                s11_lblRowAllocHrs As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =34
                    Size: =8.8
                    Text: =Text(ThisItem.AllocHrs) & "h"
                    Width: =76
                    X: =348
                    Y: =10

                s11_btnRowUtilPill As button:
                    BorderColor: =If(ThisItem.UtilPct > 100 || ThisItem.HasDailyConflict, RGBA(248, 113, 113, 1), ThisItem.UtilPct >= 70, RGBA(52, 211, 153, 1), ThisItem.UtilPct >= 1, RGBA(167, 139, 250, 1), RGBA(203, 213, 225, 1))
                    BorderThickness: =1
                    Color: =If(ThisItem.UtilPct > 100 || ThisItem.HasDailyConflict, RGBA(185, 28, 28, 1), ThisItem.UtilPct >= 70, RGBA(6, 95, 70, 1), ThisItem.UtilPct >= 1, RGBA(90, 23, 154, 1), RGBA(71, 85, 105, 1))
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.UtilPct > 100 || ThisItem.HasDailyConflict, RGBA(254, 226, 226, 1), ThisItem.UtilPct >= 70, RGBA(209, 250, 229, 1), ThisItem.UtilPct >= 1, RGBA(237, 233, 254, 1), RGBA(241, 245, 249, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    PaddingBottom: =0
                    PaddingLeft: =4
                    PaddingRight: =4
                    PaddingTop: =0
                    RadiusBottomLeft: =15
                    RadiusBottomRight: =15
                    RadiusTopLeft: =15
                    RadiusTopRight: =15
                    Size: =8
                    Text: =If(ThisItem.UtilPct >= 999, "Conflito", Text(ThisItem.UtilPct) & "%") & If(ThisItem.HasDailyConflict && ThisItem.UtilPct <= 100, " ⚠", "")
                    Width: =92
                    X: =432
                    Y: =12

${weekHeatButtonsYaml}

                s11_lblRowProjs As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =22
                    Size: =8
                    Text: =If(IsBlank(Trim(ThisItem.ProjectsSummary)), "Disponível p/ alocação", ThisItem.ProjectsSummary)
                    Width: =316
                    X: =888
                    Y: =5

                s11_lblRowRelease As label:
                    Color: =RGBA(110, 96, 145, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =20
                    Size: =7.6
                    Text: ="Libera: " & ThisItem.ReleaseDateLabel
                    Width: =316
                    X: =888
                    Y: =28

                s11_btnRowManageAlloc As button:
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openRowManageAllocFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8
                    Text: ="Gerenciar"
                    Width: =98
                    X: =1214
                    Y: =11

    s11_cntAnalystsTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =612
        Visible: =varCapActiveTab = "ANALISTAS"
        Width: =1326
        X: =20
        Y: =142

${analystKpiCardsYaml}

        s11_cntAnFilterBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =40
            Width: =1326
            X: =0
            Y: =84

            s11_lblAnSearchCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8.2
                Text: ="Filtrar Analista / Especialista:"
                Width: =196
                X: =14
                Y: =9

            s11_txtAnSearch As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =30
                HintText: ="Buscar por nome, e-mail ou nível (AD02..AD05, ARC05..06)..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Width: =460
                X: =218
                Y: =5

            s11_lblAnRuleNote As label:
                Align: =Align.Right
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =22
                Size: =8
                Text: ="Tempo líquido útil apurado em dias úteis (8h/dia, seg–sex, sem intervalo de almoço ou feriados)."
                Width: =620
                X: =690
                Y: =9

        s11_cntAnGridCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =480
            Width: =1326
            X: =0
            Y: =132

            s11_rectAnHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =38
                Width: =1326
                X: =0
                Y: =0

            s11_lblAnColUser As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="ANALISTA & CARGO"
                Width: =272
                X: =16
                Y: =0

            s11_lblAnColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="EM ESTIMATIVA AGORA"
                Width: =148
                X: =298
                Y: =0

            s11_lblAnColDeliv As label:
                Align: =Align.Center
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="ESTIMATIVAS ENTREGUES"
                Width: =156
                X: =456
                Y: =0

            s11_lblAnColHrs As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="HORAS ORÇADAS"
                Width: =136
                X: =622
                Y: =0

            s11_lblAnColTime As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="TEMPO MÉDIO ÚTIL (8H/D)"
                Width: =236
                X: =772
                Y: =0

            s11_lblAnColFtr As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="% SEM REGRESSÃO"
                Width: =134
                X: =1018
                Y: =0

            s11_lblAnColWin As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="GO / NO-GO (% WIN)"
                Width: =148
                X: =1162
                Y: =0

            s11_galAnalystKpis As gallery.galleryVertical:
                Height: =442
${yamlProp("Items", analystGalleryItemsFx, 16)}
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =If(ThisItem.ActiveInEstCount > 0, RGBA(250, 247, 255, 1), RGBA(255, 255, 255, 1))
                TemplatePadding: =0
                TemplateSize: =52
                Width: =1326
                X: =0
                Y: =38

                s11_rectAnRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =51

                s11_lblAnRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =8.8
                    Text: =ThisItem.UserName
                    Width: =272
                    X: =16
                    Y: =5

                s11_lblAnRowTier As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =20
                    Size: =7.6
                    Text: =If(IsBlank(Trim(ThisItem.Tier)), "ANALISTA", ThisItem.Tier) & " • " & ThisItem.UserEmail
                    Width: =272
                    X: =16
                    Y: =27

                s11_btnAnRowAct As button:
                    BorderThickness: =0
                    Color: =If(ThisItem.ActiveInEstCount > 0, RGBA(255, 255, 255, 1), RGBA(100, 116, 139, 1))
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.ActiveInEstCount > 0, RGBA(127, 53, 253, 1), RGBA(241, 245, 249, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    RadiusBottomLeft: =14
                    RadiusBottomRight: =14
                    RadiusTopLeft: =14
                    RadiusTopRight: =14
                    Size: =8.2
                    Text: =Text(ThisItem.ActiveInEstCount) & " ativa(s)"
                    Width: =116
                    X: =314
                    Y: =12

                s11_lblAnRowDeliv As label:
                    Align: =Align.Center
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    Size: =9
                    Text: =Text(ThisItem.DeliveredCount)
                    Width: =156
                    X: =456
                    Y: =10

                s11_lblAnRowHrs As label:
                    Align: =Align.Right
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    Size: =8.8
${yamlProp("Text", 'Text(ThisItem.TotalQuotedHrs, "#,##0.0", "pt-BR") & " h"', 20)}
                    Width: =136
                    X: =622
                    Y: =10

                s11_lblAnRowTime As label:
                    Color: =RGBA(48, 34, 82, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =32
                    Size: =8
                    Text: =ThisItem.AvgEstBizLabel
                    Width: =236
                    X: =772
                    Y: =10

                s11_btnAnRowFtr As button:
                    BorderColor: =If(ThisItem.FirstTimeRightPct >= 80, RGBA(52, 211, 153, 1), RGBA(251, 191, 36, 1))
                    BorderThickness: =1
                    Color: =If(ThisItem.FirstTimeRightPct >= 80, RGBA(6, 95, 70, 1), RGBA(146, 64, 14, 1))
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.FirstTimeRightPct >= 80, RGBA(209, 250, 229, 1), RGBA(254, 243, 199, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    RadiusBottomLeft: =14
                    RadiusBottomRight: =14
                    RadiusTopLeft: =14
                    RadiusTopRight: =14
                    Size: =8.2
                    Text: =Text(ThisItem.FirstTimeRightPct) & "%"
                    Width: =96
                    X: =1037
                    Y: =12

                s11_lblAnRowWin As label:
                    Align: =Align.Right
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    Size: =8.2
                    Text: =Text(ThisItem.GoCount) & " / " & Text(ThisItem.NoGoCount) & " (" & Text(ThisItem.WinRatePct) & "%)"
                    Width: =148
                    X: =1162
                    Y: =10

    s11_cntVacationsTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =612
        Visible: =varCapActiveTab = "FERIAS"
        Width: =1326
        X: =20
        Y: =142

        s11_cntVacFormCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =104
            Width: =1326
            X: =0
            Y: =0

            s11_rectVacFormHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =32
                Width: =1326
                X: =0
                Y: =0

            s11_lblVacFormTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.5
                Text: ="Programação de Férias, Licenças e Ausências da Equipe"
                Width: =720
                X: =14
                Y: =0

            s11_lblVacUserCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =7.8
                Text: ="Funcionário"
                Width: =276
                X: =14
                Y: =38

            s11_ddVacUser As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
${yamlProp("Items", allocUserItemsFx, 16)}
                Size: =8.5
                Value: =Value
                Width: =276
                X: =14
                Y: =56

            s11_lblVacTypeCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =7.8
                Text: ="Tipo"
                Width: =196
                X: =302
                Y: =38

            s11_ddVacType As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: ="Férias"
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Items: =["Férias","Ausência Programada","Licença","Treinamento"]
                Size: =8.5
                Value: =Value
                Width: =196
                X: =302
                Y: =56

            s11_lblVacStartCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =7.8
                Text: ="Data Início"
                Width: =148
                X: =510
                Y: =38

            s11_dpVacStart As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Date(varCapRefYear, varCapRefMonth, 1)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Size: =8.5
                Width: =148
                X: =510
                Y: =56

            s11_lblVacEndCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =7.8
                Text: ="Data Término"
                Width: =148
                X: =670
                Y: =38

            s11_dpVacEnd As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =DateAdd(Date(varCapRefYear, varCapRefMonth, 1), 9, TimeUnit.Days)
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                Size: =8.5
                Width: =148
                X: =670
                Y: =56

            s11_lblVacNotesCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =16
                Size: =7.8
                Text: ="Observação"
                Width: =286
                X: =830
                Y: =38

            s11_txtVacNotes As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Ex.: Férias coletivas, certificação Microsoft..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Width: =286
                X: =830
                Y: =56

            s11_btnAddVacation As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addVacationFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="+ Registrar Período"
                Width: =184
                X: =1128
                Y: =56

        s11_cntVacGridCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =498
            Width: =1326
            X: =0
            Y: =114

            s11_rectVacHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =38
                Width: =1326
                X: =0
                Y: =0

            s11_lblVacColUser As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="FUNCIONÁRIO"
                Width: =300
                X: =16
                Y: =0

            s11_lblVacColType As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="MODALIDADE"
                Width: =184
                X: =328
                Y: =0

            s11_lblVacColPeriod As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="PERÍODO PROGRAMADO"
                Width: =220
                X: =524
                Y: =0

            s11_lblVacColDays As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="DURAÇÃO"
                Width: =110
                X: =756
                Y: =0

            s11_lblVacColNotes As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="OBSERVAÇÃO"
                Width: =312
                X: =878
                Y: =0

            s11_lblVacColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                Size: =7.8
                Text: ="AÇÃO"
                Width: =108
                X: =1204
                Y: =0

            s11_galVacations As gallery.galleryVertical:
                Height: =460
                Items: =colTeamVacations
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =50
                Width: =1326
                X: =0
                Y: =38

                s11_rectVacRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =49

                s11_lblVacRowUser As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =8.8
                    Text: =ThisItem.UserName
                    Width: =300
                    X: =16
                    Y: =4

                s11_lblVacRowMail As label:
                    Color: =RGBA(110, 96, 145, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =18
                    Size: =7.5
                    Text: =ThisItem.UserEmail
                    Width: =300
                    X: =16
                    Y: =26

                s11_btnVacRowType As button:
                    BorderColor: =RGBA(125, 211, 252, 1)
                    BorderThickness: =1
                    Color: =RGBA(3, 105, 161, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(224, 242, 254, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    RadiusBottomLeft: =14
                    RadiusBottomRight: =14
                    RadiusTopLeft: =14
                    RadiusTopRight: =14
                    Size: =7.8
                    Text: ="🏖 " & ThisItem.AbsenceType
                    Width: =184
                    X: =328
                    Y: =11

                s11_lblVacRowPeriod As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =8.4
                    Text: =Text(ThisItem.StartDate, "dd/mm/yyyy") & " → " & Text(ThisItem.EndDate, "dd/mm/yyyy")
                    Width: =220
                    X: =524
                    Y: =10

                s11_lblVacRowDays As label:
                    Align: =Align.Center
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =8.4
                    Text: =Text(Max(1, DateDiff(ThisItem.StartDate, ThisItem.EndDate, TimeUnit.Days) + 1)) & " dia(s)"
                    Width: =110
                    X: =756
                    Y: =10

                s11_lblVacRowNotes As label:
                    Color: =RGBA(71, 85, 105, 1)
                    FontWeight: =FontWeight.Normal
                    Height: =30
                    Size: =8.2
                    Text: =If(IsBlank(Trim(ThisItem.Notes)), "—", ThisItem.Notes)
                    Width: =312
                    X: =878
                    Y: =10

                s11_btnDelVacation As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    Fill: =RGBA(197, 48, 48, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(166, 36, 36, 1)
${yamlProp("OnSelect", deleteVacationFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8
                    Text: ="Excluir"
                    Width: =108
                    X: =1204
                    Y: =10`;

    const overlayYaml = `    s11_cntAllocModalOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.58)
        Height: =768
        Visible: =Coalesce(varShowAllocModal, false)
        Width: =1366
        X: =0
        Y: =0

        s11_cntAllocModalCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(251, 250, 253, 1)
            Height: =640
            Width: =980
            X: =193
            Y: =64

            s11_rectAllocModalHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =46
                Width: =980
                X: =0
                Y: =0

            s11_lblAllocModalTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =10
                Text: =If(!IsBlank(varEditingAllocId), "Editar Alocação Nominal em Projeto Go", "Gerenciar Alocação Nominal (Projetos Go)")
                Width: =720
                X: =18
                Y: =8

            s11_btnCloseAllocModal As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowAllocModal, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="Fechar"
                Width: =100
                X: =862
                Y: =8

            s11_lblAllocUserCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Funcionário"
                Width: =310
                X: =18
                Y: =58

            s11_ddAllocUser As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", allocUserDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
${yamlProp("Items", allocUserItemsFx, 16)}
                OnChange: =Set(varAllocTargetUserEmail, Coalesce(Self.Selected.UserEmail, ""))
                Size: =8.5
                Value: =Value
                Width: =310
                X: =18
                Y: =78

            s11_lblAllocProjCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Projeto Go"
                Width: =370
                X: =340
                Y: =58

            s11_ddAllocProj As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", allocProjDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
${yamlProp("Items", allocProjItemsFx, 16)}
                Size: =8.5
                Value: =Value
                Width: =370
                X: =340
                Y: =78

            s11_lblAllocPctCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="% Dedicação (10..100%)"
                Width: =240
                X: =722
                Y: =58

            s11_ddAllocPct As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", allocPctDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
${yamlProp("Items", allocPctItemsFx, 16)}
                Size: =8.5
                Value: =Value
                Width: =240
                X: =722
                Y: =78

            s11_lblAllocRoleCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Papel no Projeto"
                Width: =310
                X: =18
                Y: =122

            s11_txtAllocRole As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", allocRoleDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
                HintText: ="Ex.: Líder Técnico Dynamics 365..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Width: =310
                X: =18
                Y: =142

            s11_lblAllocStartCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Início"
                Width: =178
                X: =340
                Y: =122

            s11_dpAllocStart As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", allocStartDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
                Size: =8.5
                Width: =178
                X: =340
                Y: =142

            s11_lblAllocEndCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Término"
                Width: =178
                X: =532
                Y: =122

            s11_dpAllocEnd As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", allocEndDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
                Size: =8.5
                Width: =178
                X: =532
                Y: =142

            s11_lblAllocNotesCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8
                Text: ="Observações"
                Width: =240
                X: =722
                Y: =122

            s11_txtAllocNotes As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", allocNotesDefaultFx, 16)}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =34
                HintText: ="Notas de alocação..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Width: =240
                X: =722
                Y: =142

            s11_lblAllocLiveWarn As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =7.8
${yamlProp("Text", allocLiveWarnFx, 16)}
                Width: =602
                X: =18
                Y: =188

            s11_btnClearAllocEdit As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: |-
                    =Set(varEditingAllocId, ${BLANK_GUID_FX});
                    ${indentLines(resetAllocModalInputsFx, 20).trimStart()}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8
                Text: ="Limpar Campos"
                Width: =136
                X: =632
                Y: =189

            s11_btnSaveAlloc As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveAllocActionFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.4
                Text: =If(!IsBlank(varEditingAllocId), "Atualizar Alocação", "Salvar Alocação")
                Width: =184
                X: =778
                Y: =189

            s11_rectModalListHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =944
                X: =18
                Y: =236

            s11_lblModalListTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.2
                Text: =If(!IsBlank(Trim(varAllocTargetUserEmail)), "Alocações Atuais Filtradas (" & varAllocTargetUserEmail & ")", "Alocações Nominais Registradas em Projetos Go")
                Width: =920
                X: =30
                Y: =236

            s11_galModalAllocs As gallery.galleryVertical:
                Height: =352
${yamlProp("Items", modalAllocsItemsFx, 16)}
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplateFill: =If(!IsBlank(varEditingAllocId) && ThisItem.AllocId = varEditingAllocId, RGBA(243, 235, 255, 1), RGBA(255, 255, 255, 1))
                TemplatePadding: =2
                TemplateSize: =48
                Width: =944
                X: =18
                Y: =272

                s11_rectModalRowBg As rectangle:
                    BorderColor: =RGBA(225, 216, 245, 1)
                    BorderThickness: =1
                    Fill: =RGBA(255, 255, 255, 0)
                    Height: =46
                    Width: =936
                    X: =0
                    Y: =0

                s11_lblModalRowUser As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =8.2
                    Text: =ThisItem.UserName & If(!IsBlank(Trim(ThisItem.CargoSigla)), " (" & ThisItem.CargoSigla & ")", "")
                    Width: =210
                    X: =10
                    Y: =8

                s11_lblModalRowProj As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =8
                    Text: =ThisItem.ProjectCode & If(!IsBlank(Trim(ThisItem.WbsCode)), " [WBS: " & Trim(ThisItem.WbsCode) & "]", "") & " — " & ThisItem.ProjectName & " • " & ThisItem.RoleInProject
                    Width: =248
                    X: =228
                    Y: =8

                s11_lblModalRowWindow As label:
                    Color: =RGBA(71, 85, 105, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =7.8
                    Text: =Text(ThisItem.StartDate, "dd/mm/yyyy") & " → " & Text(ThisItem.EndDate, "dd/mm/yyyy")
                    Width: =186
                    X: =484
                    Y: =8

                s11_btnModalRowPct As button:
                    BorderThickness: =0
                    Color: =RGBA(127, 240, 255, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(37, 8, 74, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    RadiusBottomLeft: =13
                    RadiusBottomRight: =13
                    RadiusTopLeft: =13
                    RadiusTopRight: =13
                    Size: =7.8
                    Text: =Text(Round(ThisItem.AllocPct, 0)) & "%"
                    Width: =74
                    X: =678
                    Y: =10

                s11_btnEditAllocRow As button:
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", editAllocRowFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.8
                    Text: ="Editar"
                    Width: =80
                    X: =762
                    Y: =9

                s11_btnDelAllocRow As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    Fill: =RGBA(197, 48, 48, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =28
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(166, 36, 36, 1)
${yamlProp("OnSelect", deleteAllocRowFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =7.8
                    Text: ="Excluir"
                    Width: =78
                    X: =850
                    Y: =9`;

    return renderHubShell("s11", "CAPACITY", {
        screenName: "ScrCapacityKpis",
        extraResetFx,
        extraOnVisibleFx: refreshCapFx,
        hubRefreshFx: refreshCapFx,
        bodyYaml,
        overlayYaml
    });
}

module.exports = {
    buildScrCapacityKpis
};
