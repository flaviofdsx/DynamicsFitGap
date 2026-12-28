"use strict";

/**
 * Etapa 3 do Workspace — Tela Cronograma Gantt (ScrSchedule, prefixo "s06").
 *
 * Controles nativos em largura total (1326px):
 *   - renderWorkspaceShell("s06", 3, ...) + renderStep3SegmentedBar("s06", "SCHEDULE", exportTechFx, exportCommFx)
 *   - s06_cntToolbar (X=20, Y=164, Width=1326, Height=48): s06_dpStartDate, s06_ddReqFilter, s06_ddProfFilter,
 *     "Limpar Filtros" e s06_btnRecalcSchedule ("Recalcular Cronograma")
 *   - 3 Cards KPI (Y=220, Height=62, Width=432 em X=20, 467, 914)
 *   - s06_cntBottleneckCard (X=20, Y=290, Width=1326, Height=74): Mapa de Gargalo por Perfil (s06_galBottlenecks)
 *     + Simulador "+1 Capacidade no Gargalo" (s06_btnBoostBottleneck)
 *   - s06_cntGanttCard (X=20, Y=372, Width=1326, Height=384) + s06_galSchedule (Width=1326, Height=344)
 *     com trilha visual Gantt de 540px protegida por Max(1, varSchedSpanDays).
 */

const { fxBridgeUrlExpr, fxCanEditActiveProjectExpr, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell, renderStep3SegmentedBar } = require("./shell");
const {
    fxWithActionFeedback,
    fxSyncRequirementEstimatesUpsertOnly,
    fxReloadProjectEstimates,
    fxReloadProjectSchedule,
    fxComputeScheduleBottlenecks,
    fxSaveCurrentProjectToDataverse,
    fxBuildPortfolioLive
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function renderKpiCard(prefix, x, titleText, valueFx, subFx, accentRgba) {
    return `    ${prefix}_cnt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =62
        Width: =432
        X: =${x}
        Y: =220

        ${prefix}_rectAccent As rectangle:
            Fill: =${accentRgba}
            Height: =62
            Width: =5
            X: =0
            Y: =0

        ${prefix}_lblTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =16
            Size: =7.8
            Text: ="${titleText}"
            Width: =404
            X: =18
            Y: =4

        ${prefix}_lblVal As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =11.5
${yamlProp("Text", valueFx, 12)}
            Width: =404
            X: =18
            Y: =20

        ${prefix}_lblSub As label:
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =15
            Size: =7.5
${yamlProp("Text", subFx, 12)}
            Width: =404
            X: =18
            Y: =43`;
}

function buildScrSchedule() {
    const canEditProjFx = fxCanEditActiveProjectExpr();
    const editBtnModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.Disabled)`;
    const editInputModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.View)`;
    const exportTechFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Técnica (.docx)."),
    Set(varStatus, "Gerando Proposta Técnica (.docx) no modelo oficial Semantix...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=tech&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    const exportCommFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Comercial (.docx)."),
    Set(varStatus, "Gerando Proposta Comercial (.docx) no modelo oficial Semantix...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=comm&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    const reqFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todos os requisitos", ReqCode: "TODOS" }) },
        {
            Items: ForAll(
                colProjReqs As _rqS06,
                {
                    Value: Coalesce(_rqS06.'Código RQ', "RQ-1") & " — " & Coalesce(_rqS06.Título, ""),
                    ReqCode: Coalesce(_rqS06.'Código RQ', "RQ-1")
                }
            )
        }
    ),
    Items
)`;

    const profileFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todos os perfis" }) },
        {
            Items: ForAll(
                Sort(colEffectiveProfiles, Order, SortOrder.Ascending) As _pfS06,
                {
                    Value: _pfS06.Name
                }
            )
        }
    ),
    Items
)`;

    const clearFiltersFx = `Set(varSchedReqFilter, "Todos os requisitos");
Set(varSchedProfileFilter, "Todos os perfis");
Reset(s06_ddReqFilter);
Reset(s06_ddProfFilter)`;

    const recalcScheduleFx = `If(
    !IsBlank(varCurrentProjectId),
    Set(varScheduleStartDate, Coalesce(s06_dpStartDate.SelectedDate, varScheduleStartDate, varProjectStartDate, Today()));
    Set(varProjectStartDate, varScheduleStartDate);
    ForAll(
        colProjReqs As _rqSyncSched,
        ${indentLines(fxSyncRequirementEstimatesUpsertOnly("_rqSyncSched.ReqId"), 8)}
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    If(
        !IsBlank(LookUp(Projetos, Projeto = varCurrentProjectId).Projeto),
        Patch(
            Projetos,
            LookUp(Projetos, Projeto = varCurrentProjectId),
            {
                'Data de início': varScheduleStartDate
            }
        )
    );
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    Set(
        varStatus,
        "Cronograma recalculado com sucesso (" & CountRows(colProjSchedule) & " atividades planejadas)."
    ),
    Set(varStatus, "Selecione ou crie um orçamento antes de recalcular o cronograma.")
)`;

    const recalcScheduleBtnFx = `If(
    !IsBlank(varCurrentProjectId),
    ${indentLines(
        fxWithActionFeedback(
            "\"Recalculando cronograma Gantt...\"",
            "\"Cronograma atualizado com sucesso!\"",
            recalcScheduleFx
        ),
        4
    ).trimStart()},
    Set(varStatus, "Selecione ou crie um orçamento antes de recalcular o cronograma.")
)`;

    const boostBottleneckFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de simular capacidade no cronograma."),
    With(
        {
            _crit: First(Filter(colScheduleBottlenecks, IsCritical))
        },
        If(
            IsBlank(_crit.ProfileName),
            Set(varStatus, "Aloque horas nos requisitos antes de ampliar a capacidade do perfil gargalo."),
            Set(varActionModalTitle, "Ampliando capacidade do recurso gargalo...");
            Set(varActionModalDoneTitle, "Capacidade ampliada e cronograma recalculado!");
            Set(varActionDoneTick, false);
            Set(varActionModalPhase, "LOADING");
            With(
                {
                    _critName: _crit.ProfileName,
                    _newCap: Max(1, _crit.Capacity) + 1,
                    _estGainDays: _crit.DaysSaved,
                    _dvProfId: LookUp(
                        'Perfis Profissionais',
                        Lower(Trim('Nome do perfil')) = Lower(Trim(_crit.ProfileName))
                    ).'Perfil Profissional'
                },
                If(
                    !IsBlank(_dvProfId),
                    Patch(
                        'Perfis Profissionais',
                        LookUp('Perfis Profissionais', 'Perfil Profissional' = _dvProfId),
                        {
                            'Capacidade paralela': _newCap
                        }
                    );
                    Refresh('Perfis Profissionais')
                );
                If(
                    !IsBlank(LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_critName)))),
                    Patch(
                        colEffectiveProfiles,
                        LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_critName))),
                        {
                            Capacity: _newCap
                        }
                    )
                );
                If(
                    !IsBlank(LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_critName)))),
                    Patch(
                        colMasterProfiles,
                        LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_critName))),
                        {
                            Capacity: _newCap
                        }
                    )
                );
                ${indentLines(stripSemi(fxComputeScheduleBottlenecks()), 16)};
                ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 16)};
                ${indentLines(stripSemi(recalcScheduleFx), 16)};
                Set(
                    varStatus,
                    "Capacidade de '" & _critName & "' ampliada para " & Text(_newCap) & " recurso(s) • ganho estimado de -" & Text(_estGainDays) & "d úteis no gargalo."
                )
            );
            Set(varActionModalPhase, "DONE");
            Set(varActionDoneTick, true)
        )
    )
)`;

    const scheduleFilteredItemsFx = `Filter(
    colProjSchedule,
    (
        IsBlank(s06_ddReqFilter.Selected.ReqCode) ||
        s06_ddReqFilter.Selected.ReqCode = "TODOS" ||
        s06_ddReqFilter.Selected.Value = "Todos os requisitos" ||
        ReqCode = s06_ddReqFilter.Selected.ReqCode
    ) &&
    (
        IsBlank(s06_ddProfFilter.Selected.Value) ||
        s06_ddProfFilter.Selected.Value = "Todos os perfis" ||
        Lower(Trim(ProfileName)) = Lower(Trim(s06_ddProfFilter.Selected.Value))
    )
)`;

    const ganttBarFillFx = `Switch(
    Lower(Trim(ThisItem.ActivityName)),
    "gerenciamento do projeto", RGBA(37, 8, 74, 1),
    "análise", RGBA(90, 23, 154, 1),
    "analise", RGBA(90, 23, 154, 1),
    "funcional", RGBA(127, 53, 253, 1),
    "arquitetura", RGBA(0, 118, 168, 1),
    "desenvolvimento", RGBA(109, 40, 217, 1),
    "testes", RGBA(15, 118, 110, 1),
    "homologação", RGBA(147, 51, 234, 1),
    "homologacao", RGBA(147, 51, 234, 1),
    "documentação", RGBA(67, 56, 202, 1),
    "documentacao", RGBA(67, 56, 202, 1),
    "instalação", RGBA(16, 124, 65, 1),
    "instalacao", RGBA(16, 124, 65, 1),
    RGBA(90, 23, 154, 1)
)`;

    const ganttBarXFx = `Max(0, Min(512, Round(524 * DateDiff(varSchedMinDate, ThisItem.StartDate, TimeUnit.Days) / Max(1, varSchedSpanDays), 0)))`;

    const ganttBarWidthFx = `With(
    {
        _barX: Max(0, Min(512, Round(524 * DateDiff(varSchedMinDate, ThisItem.StartDate, TimeUnit.Days) / Max(1, varSchedSpanDays), 0)))
    },
    Max(12, Min(524 - _barX, Round(524 * (DateDiff(ThisItem.StartDate, ThisItem.EndDate, TimeUnit.Days) + 1) / Max(1, varSchedSpanDays), 0)))
)`;

    const kpiRowYaml = [
        renderKpiCard(
            "s06_kpiStart",
            20,
            "Início do Projeto",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedMinDate, "dd/mm/yyyy"), Text(Coalesce(varScheduleStartDate, Today()), "dd/mm/yyyy"))`,
            `"Calendário útil Semantix • " & CountRows(colProjHolidays) & " feriado(s) considerados"`,
            "RGBA(90, 23, 154, 1)"
        ),
        renderKpiCard(
            "s06_kpiEnd",
            467,
            "Término Previsto",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedMaxDate, "dd/mm/yyyy"), "—")`,
            `If(CountRows(colProjSchedule) > 0, "Calculado conforme capacidade e calendário útil", "Clique em 'Recalcular Cronograma' para gerar as datas")`,
            "RGBA(127, 53, 253, 1)"
        ),
        renderKpiCard(
            "s06_kpiSpan",
            914,
            "Prazo Corrido & Esforço",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedSpanDays) & " dias • " & Text(CountRows(colProjSchedule)) & " ativ.", "0 dias • 0 ativ.")`,
            `"Esforço total planejado: " & Text(Coalesce(Sum(colProjSchedule, Hours), 0), "0.0") & " h"`,
            "RGBA(0, 148, 198, 1)"
        )
    ].join("\n\n");

    const bodyYaml = `${renderStep3SegmentedBar("s06", "SCHEDULE", exportTechFx, exportCommFx)}

    s06_cntToolbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =48
        Width: =1326
        X: =20
        Y: =164

        s06_lblStartDateCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =8.2
            Text: ="Início:"
            Width: =48
            X: =12
            Y: =10

        s06_dpStartDate As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =Coalesce(varScheduleStartDate, Today())
            DisplayMode: =${editInputModeFx}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varScheduleStartDate, Self.SelectedDate))
            Size: =8.8
            Width: =148
            X: =62
            Y: =8

        s06_lblReqFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =8.2
            Text: ="RQ:"
            Width: =30
            X: =222
            Y: =10

        s06_ddReqFilter As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varSchedReqFilter
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
${yamlProp("Items", reqFilterItemsFx, 12)}
            OnChange: =Set(varSchedReqFilter, Self.Selected.Value)
            Size: =8.5
            Value: =Value
            Width: =304
            X: =254
            Y: =8

        s06_lblProfFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =8.2
            Text: ="Perfil:"
            Width: =44
            X: =570
            Y: =10

        s06_ddProfFilter As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varSchedProfileFilter
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
${yamlProp("Items", profileFilterItemsFx, 12)}
            OnChange: =Set(varSchedProfileFilter, Self.Selected.Value)
            Size: =8.5
            Value: =Value
            Width: =278
            X: =616
            Y: =8

        s06_btnClearFilters As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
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
            Width: =124
            X: =906
            Y: =8

        s06_btnRecalcSchedule As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            DisplayMode: =${editBtnModeFx}
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", recalcScheduleBtnFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.8
            Text: ="Recalcular Cronograma"
            Width: =270
            X: =1042
            Y: =7

${kpiRowYaml}

    s06_cntBottleneckCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =74
        Width: =1326
        X: =20
        Y: =290

        s06_rectBottleAccent As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =74
            Width: =5
            X: =0
            Y: =0

        s06_lblEmptyBottlenecks As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            Size: =8.5
            Text: ="Aloque horas nos requisitos para visualizar o mapa de gargalo por perfil profissional e simular ganhos de capacidade."
            Visible: =CountRows(colScheduleBottlenecks) = 0
            Width: =1068
            X: =18
            Y: =20

        s06_galBottlenecks As gallery.galleryHorizontal:
            Height: =66
            Items: =colScheduleBottlenecks
            Layout: =Layout.Horizontal
            TemplatePadding: =0
            TemplateSize: =248
            Visible: =CountRows(colScheduleBottlenecks) > 0
            Width: =1080
            X: =12
            Y: =4

            s06_cntBottleItem As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =If(ThisItem.IsCritical, RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =If(ThisItem.IsCritical, 2, 1)
                Fill: =If(ThisItem.IsCritical, RGBA(37, 8, 74, 1), RGBA(246, 242, 255, 1))
                Height: =62
                Width: =240
                X: =4
                Y: =2

                s06_lblBottleProf As label:
                    Color: =If(ThisItem.IsCritical, RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =18
                    Size: =7.8
                    Text: =ThisItem.ProfileName
                    Width: =158
                    X: =10
                    Y: =4

                s06_btnBottleTag As button:
                    BorderThickness: =0
                    Color: =If(ThisItem.IsCritical, RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.IsCritical, RGBA(127, 53, 253, 1), RGBA(225, 216, 245, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =18
                    RadiusBottomLeft: =9
                    RadiusBottomRight: =9
                    RadiusTopLeft: =9
                    RadiusTopRight: =9
                    Size: =6.8
                    Text: =If(ThisItem.IsCritical, "GARGALO", "ALOCADO")
                    Width: =62
                    X: =170
                    Y: =4

                s06_lblBottleMetrics As label:
                    Color: =If(ThisItem.IsCritical, RGBA(255, 255, 255, 1), RGBA(58, 46, 86, 1))
                    FontWeight: =FontWeight.Semibold
                    Height: =18
                    Size: =7.6
                    Text: =Text(ThisItem.TotalHours, "0.0") & "h • Cap. " & Text(ThisItem.Capacity) & " • ~" & Text(ThisItem.EstDays) & "d úteis"
                    Width: =222
                    X: =10
                    Y: =23

                s06_lblBottleGain As label:
                    Color: =If(ThisItem.IsCritical, RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =17
                    Size: =7.5
                    Text: ="Com +1 recurso: -" & Text(ThisItem.DaysSaved) & "d"
                    Width: =222
                    X: =10
                    Y: =41

        s06_btnBoostBottleneck As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(127, 240, 255, 1)
            DisplayMode: =${editBtnModeFx}
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =42
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", boostBottleneckFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8.2
            Text: ="+1 Capacidade no Gargalo"
            Width: =206
            X: =1108
            Y: =16

    s06_cntGanttCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =384
        Width: =1326
        X: =20
        Y: =372

        s06_rectGanttHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =1326
            X: =0
            Y: =0

        s06_lblColRq As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="RQ"
            Width: =68
            X: =12
            Y: =0

        s06_lblColAct As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="ATIVIDADE & ESCOPO DO REQUISITO"
            Width: =296
            X: =86
            Y: =0

        s06_lblColProf As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="PERFIL PROFISSIONAL"
            Width: =176
            X: =388
            Y: =0

        s06_lblColHrs As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="HORAS"
            Width: =62
            X: =570
            Y: =0

        s06_lblColWindow As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="INÍCIO → TÉRMINO"
            Width: =140
            X: =640
            Y: =0

        s06_lblColTimeline As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: ="LINHA DO TEMPO GANTT (" & Text(varSchedMinDate, "dd/mm/yyyy") & " → " & Text(varSchedMaxDate, "dd/mm/yyyy") & ")"
            Width: =524
            X: =788
            Y: =0

        s06_lblEmptySchedule As label:
            Align: =Align.Center
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =64
            Size: =9.5
            Text: ="Nenhuma atividade planejada para este filtro. Clique em 'Recalcular Cronograma' para gerar as datas."
${yamlProp("Visible", `CountRows(${scheduleFilteredItemsFx}) = 0`, 12)}
            Width: =960
            X: =183
            Y: =168

        s06_galSchedule As gallery.galleryVertical:
            Height: =344
${yamlProp("Items", scheduleFilteredItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =RGBA(255, 255, 255, 1)
            TemplatePadding: =0
            TemplateSize: =58
${yamlProp("Visible", `CountRows(${scheduleFilteredItemsFx}) > 0`, 12)}
            Width: =1326
            X: =0
            Y: =40

            s06_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1326
                X: =0
                Y: =57

            s06_btnRowRqBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.8
                Text: =ThisItem.ReqCode
                Width: =68
                X: =12
                Y: =17

            s06_lblRowActivity As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.6
                Text: =ThisItem.ActivityName
                Width: =296
                X: =86
                Y: =4

            s06_lblRowReqScope As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =30
                Size: =7.5
                Text: =If(!IsBlank(Trim(ThisItem.ReqTitle)), ThisItem.ReqTitle, ThisItem.ReqCode) & If(!IsBlank(Trim(ThisItem.ReqItemsSummary)), " — " & ThisItem.ReqItemsSummary, "")
                Width: =296
                X: =86
                Y: =24

            s06_lblRowProfile As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Normal
                Height: =36
                Size: =8.2
                Text: =ThisItem.ProfileName
                Width: =176
                X: =388
                Y: =11

            s06_lblRowHours As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
                Text: =Text(ThisItem.Hours, "0.0") & "h"
                Width: =62
                X: =570
                Y: =11

            s06_lblRowDates As label:
                Color: =RGBA(58, 46, 86, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8
                Text: =Text(ThisItem.StartDate, "dd/mm/yyyy") & " → " & Text(ThisItem.EndDate, "dd/mm/yyyy")
                Width: =140
                X: =640
                Y: =11

            s06_cntGanttTrack As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(246, 242, 255, 1)
                Height: =26
                Width: =524
                X: =788
                Y: =16

                s06_btnGanttBar As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =DisplayMode.View
${yamlProp("Fill", ganttBarFillFx, 20)}
                    FontWeight: =FontWeight.Bold
                    Height: =20
                    RadiusBottomLeft: =10
                    RadiusBottomRight: =10
                    RadiusTopLeft: =10
                    RadiusTopRight: =10
                    Size: =7
                    Text: =""
${yamlProp("Width", ganttBarWidthFx, 20)}
${yamlProp("X", ganttBarXFx, 20)}
                    Y: =2`;

    const extraResetFx = [
        "Set(varScheduleStartDate, Coalesce(varProjectStartDate, Today()))",
        "Reset(s06_dpStartDate)",
        "Reset(s06_ddReqFilter)",
        "Reset(s06_ddProfFilter)"
    ].join(";\n");

    const autoScheduleOnVisibleFx = `IfError(Refresh('Item de Cronogramas'), false);
${stripSemi(fxReloadProjectSchedule())};
If(
    !IsBlank(varCurrentProjectId) && CountRows(colProjEstimates) > 0 && CountRows(colProjSchedule) = 0 && ${canEditProjFx},
    ${indentLines(stripSemi(recalcScheduleFx), 4)}
)`;

    return renderWorkspaceShell("s06", 3, {
        screenName: "ScrSchedule",
        bodyYaml,
        extraResetFx,
        extraOnVisibleFx: autoScheduleOnVisibleFx
    });
}

module.exports = {
    buildScrSchedule
};
