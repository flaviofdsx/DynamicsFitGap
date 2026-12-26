"use strict";

/**
 * Tela 06 Cronograma (ScrSchedule) — Gantt 100% Nativo integrado ao ScheduleRecalculationPlugin.
 *
 * Controles nativos:
 *   - s06_dpStartDate (datepicker vinculado à data de início do projeto)
 *   - s06_ddReqFilter e s06_ddProfileFilter (dropdowns com Value explícito)
 *   - s06_btnRecalcSchedule ("Atualizar / Recalcular Cronograma no Dataverse")
 *   - 3 cartões KPI ("Início do Projeto", "Término Previsto", "Dias Corridos / Atividades")
 *   - s06_galGantt (gallery.galleryVertical) + trilha de 520px (groupContainer.manualLayoutContainer)
 *     com barra horizontal arredondada (button DisplayMode.View) protegida por Max(1, varSchedSpanDays)
 */

const { yamlProp, indentLines } = require("./constants");
const { renderShell } = require("./shell");
const {
    fxSyncRequirementEstimatesUpsertOnly,
    fxReloadProjectEstimates,
    fxReloadProjectSchedule,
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
        Height: =64
        Width: =364
        X: =${x}
        Y: =188

        ${prefix}_rectAccent As rectangle:
            Fill: =${accentRgba}
            Height: =64
            Width: =5
            X: =0
            Y: =0

        ${prefix}_lblTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="${titleText}"
            Width: =340
            X: =16
            Y: =4

        ${prefix}_lblVal As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =12
${yamlProp("Text", valueFx, 12)}
            Width: =340
            X: =16
            Y: =21

        ${prefix}_lblSub As label:
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
${yamlProp("Text", subFx, 12)}
            Width: =340
            X: =16
            Y: =44`;
}

function buildScrSchedule() {
    const reqFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todos os requisitos", ReqCode: "TODOS" }) },
        {
            Items: ForAll(
                colProjReqs As _rqS06,
                {
                    Value: Coalesce(_rqS06.'Código RQ', "RQ-01") & " — " & Coalesce(_rqS06.Título, ""),
                    ReqCode: Coalesce(_rqS06.'Código RQ', "RQ-01")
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
    Patch(
        Projetos,
        LookUp(Projetos, Projeto = varCurrentProjectId),
        {
            'Data de início': varScheduleStartDate
        }
    );
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    Set(
        varStatus,
        "Cronograma recalculado pelo servidor Dataverse (" & CountRows(colProjSchedule) & " itens FITGAP| sincronizados)."
    )
)`;

    const ganttItemsFx = `Filter(
    colProjSchedule,
    (
        IsBlank(s06_ddReqFilter.Selected.ReqCode) ||
        s06_ddReqFilter.Selected.ReqCode = "TODOS" ||
        s06_ddReqFilter.Selected.Value = "Todos os requisitos" ||
        ReqCode = s06_ddReqFilter.Selected.ReqCode
    ) &&
    (
        IsBlank(s06_ddProfileFilter.Selected.Value) ||
        s06_ddProfileFilter.Selected.Value = "Todos os perfis" ||
        Lower(Trim(ProfileName)) = Lower(Trim(s06_ddProfileFilter.Selected.Value))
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

    const ganttBarXFx = `Max(0, Min(508, Round(520 * DateDiff(varSchedMinDate, ThisItem.StartDate, TimeUnit.Days) / Max(1, varSchedSpanDays), 0)))`;
    const ganttBarWidthFx = `Max(12, Min(520, Round(520 * (DateDiff(ThisItem.StartDate, ThisItem.EndDate, TimeUnit.Days) + 1) / Max(1, varSchedSpanDays), 0)))`;

    const kpiRowYaml = [
        renderKpiCard(
            "s06_kpiStart",
            234,
            "Início do Projeto",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedMinDate, "dd/mm/yyyy"), Text(Coalesce(varScheduleStartDate, Today()), "dd/mm/yyyy"))`,
            `"Calendário útil Semantix • " & CountRows(colProjHolidays) & " feriado(s) considerados"`,
            "RGBA(90, 23, 154, 1)"
        ),
        renderKpiCard(
            "s06_kpiEnd",
            611,
            "Término Previsto",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedMaxDate, "dd/mm/yyyy"), "—")`,
            `If(CountRows(colProjSchedule) > 0, "Calculado via ScheduleRecalculationPlugin", "Clique em Atualizar / Recalcular Cronograma")`,
            "RGBA(127, 53, 253, 1)"
        ),
        renderKpiCard(
            "s06_kpiSpan",
            988,
            "Dias Corridos / Atividades",
            `If(CountRows(colProjSchedule) > 0, Text(varSchedSpanDays) & " dias • " & Text(CountRows(colProjSchedule)) & " ativ.", "0 dias • 0 ativ.")`,
            `"Esforço total cronogramado: " & Text(Coalesce(Sum(colProjSchedule, Hours), 0), "0.0") & " h"`,
            "RGBA(0, 148, 198, 1)"
        )
    ].join("\n\n");

    const bodyYaml = `    s06_cntToolbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =64
        Width: =1118
        X: =234
        Y: =118

        s06_lblStartDateCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Data de Início do Projeto"
            Width: =164
            X: =14
            Y: =6

        s06_dpStartDate As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =Coalesce(varScheduleStartDate, Today())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varScheduleStartDate, Self.SelectedDate))
            Size: =9
            Width: =164
            X: =14
            Y: =24

        s06_lblReqFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Filtrar por RQ"
            Width: =278
            X: =192
            Y: =6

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
            Width: =278
            X: =192
            Y: =24

        s06_lblProfileFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Filtrar por Perfil"
            Width: =258
            X: =484
            Y: =6

        s06_ddProfileFilter As dropdown:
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
            Width: =258
            X: =484
            Y: =24

        s06_btnRecalcSchedule As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", recalcScheduleFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Atualizar / Recalcular Cronograma no Dataverse"
            Width: =348
            X: =756
            Y: =20

${kpiRowYaml}

    s06_cntGanttCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =498
        Width: =1118
        X: =234
        Y: =258

        s06_rectGanttHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =36
            Width: =1118
            X: =0
            Y: =0

        s06_lblColRq As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="RQ"
            Width: =68
            X: =10
            Y: =0

        s06_lblColAct As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="ATIVIDADE"
            Width: =156
            X: =84
            Y: =0

        s06_lblColProf As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="PERFIL"
            Width: =148
            X: =244
            Y: =0

        s06_lblColHrs As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="HORAS"
            Width: =58
            X: =396
            Y: =0

        s06_lblColWindow As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="INÍCIO -> TÉRMINO"
            Width: =124
            X: =458
            Y: =0

        s06_lblColTimeline As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="LINHA DO TEMPO GANTT (520px • " & Text(varSchedMinDate, "dd/mm/yyyy") & " -> " & Text(varSchedMaxDate, "dd/mm/yyyy") & ")"
            Width: =520
            X: =586
            Y: =0

        s06_lblEmptySchedule As label:
            Align: =Align.Center
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =64
            Size: =9.5
            Text: ="Nenhum item FITGAP| de cronograma encontrado para o filtro atual. Clique em 'Atualizar / Recalcular Cronograma no Dataverse' para acionar o ScheduleRecalculationPlugin no servidor."
            Visible: =CountRows(colProjSchedule) = 0
            Width: =960
            X: =79
            Y: =196

        s06_galGantt As gallery.galleryVertical:
            Height: =460
${yamlProp("Items", ganttItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =RGBA(255, 255, 255, 1)
            TemplatePadding: =0
            TemplateSize: =48
            Visible: =CountRows(colProjSchedule) > 0
            Width: =1118
            X: =0
            Y: =36

            s06_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1118
                X: =0
                Y: =47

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
                Size: =7.5
                Text: =ThisItem.ReqCode
                Width: =68
                X: =10
                Y: =12

            s06_lblRowActivity As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
                Text: =ThisItem.ActivityName
                Width: =156
                X: =84
                Y: =6

            s06_lblRowProfile As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Normal
                Height: =36
                Size: =8
                Text: =ThisItem.ProfileName
                Width: =148
                X: =244
                Y: =6

            s06_lblRowHours As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
                Text: =Text(ThisItem.Hours, "0.0") & "h"
                Width: =58
                X: =396
                Y: =6

            s06_lblRowDates As label:
                Color: =RGBA(58, 46, 86, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8
                Text: =Text(ThisItem.StartDate, "dd/mm") & " -> " & Text(ThisItem.EndDate, "dd/mm")
                Width: =124
                X: =458
                Y: =6

            s06_cntGanttTrack As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(246, 242, 255, 1)
                Height: =26
                Width: =520
                X: =586
                Y: =11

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
        "Set(varScheduleStartDate, Coalesce(varProjectStartDate, Today()));",
        "Reset(s06_dpStartDate);",
        "Reset(s06_ddReqFilter);",
        "Reset(s06_ddProfileFilter);"
    ].join("\n");

    return renderShell("s06", 6, {
        screenName: "ScrSchedule",
        bodyYaml,
        extraResetFx,
        extraOnVisibleFx: stripSemi(fxReloadProjectSchedule())
    });
}

module.exports = {
    buildScrSchedule
};
