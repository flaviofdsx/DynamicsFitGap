"use strict";

/**
 * Etapa 2 do Workspace — Tela Equipe por Requisito (ScrTeam, prefixo "s03").
 *
 * Controles nativos em largura total (1326px):
 *   - renderWorkspaceShell("s03", 2, ...) + renderStep2SegmentedBar("s03", "TEAM")
 *   - s03_cntToolbar (X=20, Y=162, Width=1326, Height=48): s03_ddReqFilter, KPI resumo e s03_btnRegenerate
 *   - s03_cntGridCard (X=20, Y=218, Width=1326, Height=536) + s03_galEstimates (Width=1326, Height=498)
 *   - Colunas folgadas: RQ, ATIVIDADE, PERFIL PROFISSIONAL (s03_ddRowProfile Width=310, Value=Name),
 *     OTIM. (h), PROV. (h), PESS. (h), HORAS AJUSTADAS (s03_txtAdjHours), TARIFA/h, CUSTO MÉDIO,
 *     s03_btnSaveRow ("Salvar Linha") e s03_btnClearRow ("Limpar").
 */

const { BLANK_NUMBER_FX, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell, renderStep2SegmentedBar } = require("./shell");
const {
    fxSyncRequirementEstimates,
    fxSyncAllEstimatesToDataverse,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function buildScrTeam() {
    const reqFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todos os requisitos", ReqCode: "TODOS" }) },
        {
            Items: ForAll(
                colProjReqs As _rqFilter,
                {
                    Value: Coalesce(_rqFilter.'Código RQ', "RQ-01") & " — " & Coalesce(_rqFilter.Título, ""),
                    ReqCode: Coalesce(_rqFilter.'Código RQ', "RQ-01")
                }
            )
        }
    ),
    Items
)`;

    const kpiSummaryFx = `"Atividades: " & CountRows(colProjEstimates) & "  •  Esforço Médio: " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h  •  Custo Equipe (Média): R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR")`;

    const regenerateActivitiesFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de recalcular as atividades padrão."),
    ${indentLines(stripSemi(fxSyncAllEstimatesToDataverse()), 4)};
    Set(varStatus, "Atividades padrão recalculadas com sucesso.")
)`;

    const galleryItemsFx = `Sort(
    Sort(
        Filter(
            colProjEstimates,
            IsBlank(s03_ddReqFilter.Selected.ReqCode) ||
            s03_ddReqFilter.Selected.ReqCode = "TODOS" ||
            s03_ddReqFilter.Selected.Value = "Todos os requisitos" ||
            Coalesce('Código RQ', "") = s03_ddReqFilter.Selected.ReqCode
        ),
        Coalesce(Ordem, 99),
        SortOrder.Ascending
    ),
    Coalesce('Código RQ', ""),
    SortOrder.Ascending
)`;

    const rowOptHoursFx = `With(
    {
        _cmOpt: Coalesce(
            LookUp(
                colCalcMatrix,
                ReqId = ThisItem.ReqId &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            ),
            LookUp(
                colCalcMatrix,
                Lower(Trim(ReqCode)) = Lower(Trim(Coalesce(ThisItem.'Código RQ', ""))) &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            )
        )
    },
    Text(If(!IsBlank(_cmOpt), _cmOpt.RawOptHours, Coalesce(ThisItem.'Esforço otimista (h)', 0)), "0.0")
)`;

    const rowAvgHoursFx = `With(
    {
        _cmAvg: Coalesce(
            LookUp(
                colCalcMatrix,
                ReqId = ThisItem.ReqId &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            ),
            LookUp(
                colCalcMatrix,
                Lower(Trim(ReqCode)) = Lower(Trim(Coalesce(ThisItem.'Código RQ', ""))) &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            )
        )
    },
    Text(If(!IsBlank(_cmAvg), _cmAvg.RawAvgHours, Coalesce(ThisItem.'Esforço provável (h)', 0)), "0.0")
)`;

    const rowPessHoursFx = `With(
    {
        _cmPess: Coalesce(
            LookUp(
                colCalcMatrix,
                ReqId = ThisItem.ReqId &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            ),
            LookUp(
                colCalcMatrix,
                Lower(Trim(ReqCode)) = Lower(Trim(Coalesce(ThisItem.'Código RQ', ""))) &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            )
        )
    },
    Text(If(!IsBlank(_cmPess), _cmPess.RawPessHours, Coalesce(ThisItem.'Esforço pessimista (h)', 0)), "0.0")
)`;

    const rowProfileItemsFx = `Sort(colEffectiveProfiles, Order, SortOrder.Ascending)`;

    const rowProfileDefaultFx = `Coalesce(
    If(!IsBlank(Trim(ThisItem.ProfileName)), ThisItem.ProfileName, Blank()),
    LookUp(colActivityDefs, Lower(Trim(Name)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))).DefaultProfile,
    "Senior AD04"
)`;

    const rowRatePreviewFx = `With(
    {
        _selProfRateRec: LookUp(
            colEffectiveProfiles,
            Lower(Trim(Name)) = Lower(Trim(Coalesce(s03_ddRowProfile.Selected.Name, ThisItem.ProfileName, "")))
        )
    },
    With(
        {
            _unitRate: If(
                !IsBlank(_selProfRateRec) && _selProfRateRec.Rate > 0,
                _selProfRateRec.Rate,
                ThisItem.ProfileSaleRate > 0,
                ThisItem.ProfileSaleRate,
                ThisItem.ProfileCostRate > 0,
                ThisItem.ProfileCostRate,
                115.68
            )
        },
        "R$ " & Text(_unitRate, "#,##0.00", "pt-BR")
    )
)`;

    const rowCostPreviewFx = `With(
    {
        _cmRowCost: Coalesce(
            LookUp(
                colCalcMatrix,
                ReqId = ThisItem.ReqId &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            ),
            LookUp(
                colCalcMatrix,
                Lower(Trim(ReqCode)) = Lower(Trim(Coalesce(ThisItem.'Código RQ', ""))) &&
                Lower(Trim(ActivityName)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))
            )
        ),
        _selProfLookup: LookUp(
            colEffectiveProfiles,
            Lower(Trim(Name)) = Lower(Trim(Coalesce(s03_ddRowProfile.Selected.Name, ThisItem.ProfileName, "")))
        )
    },
    With(
        {
            _selRate: If(
                !IsBlank(_selProfLookup) && _selProfLookup.Rate > 0,
                _selProfLookup.Rate,
                ThisItem.ProfileSaleRate > 0,
                ThisItem.ProfileSaleRate,
                ThisItem.ProfileCostRate > 0,
                ThisItem.ProfileCostRate,
                115.68
            ),
            _effHrs: If(
                !IsBlank(Trim(s03_txtAdjHours.Text)),
                Value(Trim(s03_txtAdjHours.Text)),
                !IsBlank(_cmRowCost),
                _cmRowCost.RawAvgHours,
                Coalesce(ThisItem.'Esforço provável (h)', 0)
            )
        },
        "R$ " & Text(_effHrs * _selRate, "#,##0.00", "pt-BR")
    )
)`;

    const saveRowFx = `With(
    {
        _selProfName: Coalesce(s03_ddRowProfile.Selected.Name, ThisItem.ProfileName, "Senior AD04"),
        _selProfCode: Coalesce(s03_ddRowProfile.Selected.Code, "ARC/AD/PM"),
        _selProfRate: If(!IsBlank(s03_ddRowProfile.Selected.Rate) && s03_ddRowProfile.Selected.Rate > 0, s03_ddRowProfile.Selected.Rate, 115.68),
        _selProfCap: Max(1, Coalesce(s03_ddRowProfile.Selected.Capacity, 1)),
        _hasAdjTxt: !IsBlank(Trim(s03_txtAdjHours.Text)),
        _adjHoursVal: If(!IsBlank(Trim(s03_txtAdjHours.Text)), Value(Trim(s03_txtAdjHours.Text)), ${BLANK_NUMBER_FX}),
        _estId: ThisItem.EstimateId,
        _rqIdRow: ThisItem.ReqId,
        _rqCodeRow: Coalesce(ThisItem.'Código RQ', "RQ-01"),
        _actNameRow: Coalesce(ThisItem.'Nome da atividade', "Atividade")
    },
    If(
        !IsBlank(_selProfName) && IsBlank(LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_selProfName))).'Perfil Profissional'),
        Patch(
            'Perfis Profissionais',
            Defaults('Perfis Profissionais'),
            {
                'Nome do perfil': _selProfName,
                Especialidade: _selProfCode,
                'Custo por hora': _selProfRate,
                'Valor de venda por hora': _selProfRate,
                'Horas produtivas por dia': 8,
                'Capacidade paralela': _selProfCap
            }
        );
        Refresh('Perfis Profissionais')
    );
    Patch(
        'Estimativas de Atividade',
        LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _estId),
        {
            'Perfil Profissional': LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_selProfName))),
            'Horas ajustadas': _adjHoursVal
        }
    );
    RemoveIf(
        colSavedAssignments,
        Lower(Trim(RequirementCode)) = Lower(Trim(_rqCodeRow)) && Lower(Trim(ActivityName)) = Lower(Trim(_actNameRow))
    );
    Collect(
        colSavedAssignments,
        {
            RequirementCode: _rqCodeRow,
            ActivityName: _actNameRow,
            ProfessionalProfile: _selProfName,
            HasOverride: _hasAdjTxt,
            HoursOverride: If(_hasAdjTxt, Value(Trim(s03_txtAdjHours.Text)), 0)
        }
    );
    ${indentLines(stripSemi(fxSyncRequirementEstimates("_rqIdRow")), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Reset(s03_ddRowProfile);
    Reset(s03_txtAdjHours);
    Set(varStatus, "Alocação salva com sucesso (" & _rqCodeRow & " • " & _actNameRow & ").")
)`;

    const clearOverrideFx = `With(
    {
        _estIdClr: ThisItem.EstimateId,
        _rqIdClr: ThisItem.ReqId,
        _rqCodeClr: Coalesce(ThisItem.'Código RQ', "RQ-01"),
        _actNameClr: Coalesce(ThisItem.'Nome da atividade', "Atividade")
    },
    Patch(
        'Estimativas de Atividade',
        LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _estIdClr),
        {
            'Horas ajustadas': ${BLANK_NUMBER_FX}
        }
    );
    RemoveIf(
        colSavedAssignments,
        Lower(Trim(RequirementCode)) = Lower(Trim(_rqCodeClr)) && Lower(Trim(ActivityName)) = Lower(Trim(_actNameClr))
    );
    ${indentLines(stripSemi(fxSyncRequirementEstimates("_rqIdClr")), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Reset(s03_txtAdjHours);
    Set(varStatus, "Ajuste manual removido (" & _rqCodeClr & " • " & _actNameClr & ").")
)`;

    const bodyYaml = `${renderStep2SegmentedBar("s03", "TEAM")}

    s03_cntToolbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =48
        Width: =1326
        X: =20
        Y: =162

        s03_lblReqFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =8.5
            Text: ="Requisito:"
            Width: =74
            X: =14
            Y: =10

        s03_ddReqFilter As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varTeamReqFilter
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
${yamlProp("Items", reqFilterItemsFx, 12)}
            OnChange: =Set(varTeamReqFilter, Self.Selected.Value)
            Size: =8.5
            Value: =Value
            Width: =364
            X: =90
            Y: =8

        s03_lblTeamSummary As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =8.5
${yamlProp("Text", kpiSummaryFx, 12)}
            Width: =588
            X: =470
            Y: =8

        s03_btnRegenerate As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", regenerateActivitiesFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Recalcular Atividades Padrão"
            Width: =242
            X: =1070
            Y: =7

    s03_cntGridCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =536
        Width: =1326
        X: =20
        Y: =218

        s03_rectEstHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =1326
            X: =0
            Y: =0

        s03_lblColRq As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.8
            Text: ="RQ"
            Width: =64
            X: =10
            Y: =0

        s03_lblColAct As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.8
            Text: ="ATIVIDADE"
            Width: =194
            X: =82
            Y: =0

        s03_lblColProfile As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.8
            Text: ="PERFIL PROFISSIONAL"
            Width: =310
            X: =284
            Y: =0

        s03_lblColOpt As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="OTIM. (h)"
            Width: =66
            X: =602
            Y: =0

        s03_lblColAvg As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="PROV. (h)"
            Width: =66
            X: =672
            Y: =0

        s03_lblColPess As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="PESS. (h)"
            Width: =66
            X: =742
            Y: =0

        s03_lblColAdj As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="HORAS AJUSTADAS"
            Width: =110
            X: =816
            Y: =0

        s03_lblColRate As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="TARIFA/h"
            Width: =90
            X: =930
            Y: =0

        s03_lblColSubCost As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="CUSTO MÉDIO"
            Width: =112
            X: =1026
            Y: =0

        s03_lblColAction As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =7.5
            Text: ="AÇÃO"
            Width: =166
            X: =1148
            Y: =0

        s03_lblEmptyEstimates As label:
            Align: =Align.Center
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =60
            Size: =9.5
            Text: ="Nenhuma atividade estimada encontrada para este filtro. Clique em 'Recalcular Atividades Padrão' para gerar a matriz de esforço."
            Visible: =CountRows(colProjEstimates) = 0
            Width: =980
            X: =173
            Y: =220

        s03_galEstimates As gallery.galleryVertical:
            Height: =498
${yamlProp("Items", galleryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.HasAdjustedHours, RGBA(246, 241, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =52
            Visible: =CountRows(colProjEstimates) > 0
            Width: =1326
            X: =0
            Y: =38

            s03_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1326
                X: =0
                Y: =51

            s03_btnRowRqBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.8
                Text: =Coalesce(ThisItem.'Código RQ', "RQ-01")
                Width: =64
                X: =10
                Y: =13

            s03_lblRowActivity As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
                Text: =Coalesce(ThisItem.'Nome da atividade', ThisItem.'Tipo de atividade', "Atividade")
                Width: =194
                X: =82
                Y: =8

            s03_ddRowProfile As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
${yamlProp("Default", rowProfileDefaultFx, 16)}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
${yamlProp("Items", rowProfileItemsFx, 16)}
                Size: =8.5
                Value: =Name
                Width: =310
                X: =284
                Y: =10

            s03_lblRowOpt As label:
                Align: =Align.Right
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowOptHoursFx, 16)}
                Width: =66
                X: =602
                Y: =8

            s03_lblRowAvg As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowAvgHoursFx, 16)}
                Width: =66
                X: =672
                Y: =8

            s03_lblRowPess As label:
                Align: =Align.Right
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowPessHoursFx, 16)}
                Width: =66
                X: =742
                Y: =8

            s03_txtAdjHours As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =If(ThisItem.HasAdjustedHours, Text(ThisItem.'Horas ajustadas'), "")
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
                HintText: ="Auto"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Width: =102
                X: =816
                Y: =10

            s03_lblRowRate As label:
                Align: =Align.Right
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.2
${yamlProp("Text", rowRatePreviewFx, 16)}
                Width: =90
                X: =930
                Y: =8

            s03_lblRowCost As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowCostPreviewFx, 16)}
                Width: =112
                X: =1026
                Y: =8

            s03_btnSaveRow As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveRowFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8
                Text: ="Salvar Linha"
                Width: =96
                X: =1148
                Y: =10

            s03_btnClearRow As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =If(ThisItem.HasAdjustedHours || !IsBlank(Trim(s03_txtAdjHours.Text)), DisplayMode.Edit, DisplayMode.Disabled)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", clearOverrideFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =7.8
                Text: ="Limpar"
                Width: =64
                X: =1250
                Y: =10`;

    return renderWorkspaceShell("s03", 2, {
        screenName: "ScrTeam",
        bodyYaml,
        extraResetFx: "Reset(s03_ddReqFilter)"
    });
}

module.exports = {
    buildScrTeam
};
