"use strict";

/**
 * Tela 03 Equipe por RQ (ScrTeam) — 100% Nativa conectada ao Microsoft Dataverse.
 *
 * Controles nativos:
 *   - s03_ddReqFilter (dropdown "Todos os requisitos" + colProjReqs)
 *   - s03_btnRegenActivities ("Regerar Atividades Padrão no Dataverse")
 *   - s03_galEstimates (gallery.galleryVertical sobre colProjEstimates, sem galleryTemplate manual)
 *   - s03_ddRowProfile (dropdown sobre 'Perfis Profissionais')
 *   - s03_txtRowAdjHours (text numérico para 'Horas ajustadas'; vazio restaura cálculo automático)
 *   - s03_btnSaveRow ("Salvar Linha" -> Patch('Estimativas de Atividade', LookUp(...), ...))
 */

const { BLANK_NUMBER_FX, yamlProp, indentLines } = require("./constants");
const { renderShell } = require("./shell");
const {
    fxReloadProjectEstimates,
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

    const kpiSummaryFx = `"Atividades estimadas: " & CountRows(colProjEstimates) & " • Horas Médias: " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h • Preço Médio: R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")`;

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

    const rowCalcOmpFx = `With(
    {
        _cmRow: Coalesce(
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
    Text(If(!IsBlank(_cmRow), _cmRow.RawOptHours, Coalesce(ThisItem.'Esforço otimista (h)', 0)), "0.0") & " / " &
    Text(If(!IsBlank(_cmRow), _cmRow.RawAvgHours, Coalesce(ThisItem.'Esforço provável (h)', 0)), "0.0") & " / " &
    Text(If(!IsBlank(_cmRow), _cmRow.RawPessHours, Coalesce(ThisItem.'Esforço pessimista (h)', 0)), "0.0") & " h"
)`;

    const rowProfileItemsFx = `ForAll(
    Sort('Perfis Profissionais', 'Nome do perfil', SortOrder.Ascending) As _profOpt,
    {
        Value: Coalesce(_profOpt.'Nome do perfil', ""),
        ProfileId: _profOpt.'Perfil Profissional',
        SaleRate: _profOpt.'Valor de venda por hora',
        CostRate: _profOpt.'Custo por hora'
    }
)`;

    const rowProfileDefaultFx = `Coalesce(
    If(!IsBlank(Trim(ThisItem.ProfileName)), ThisItem.ProfileName, Blank()),
    LookUp(colActivityDefs, Lower(Trim(Name)) = Lower(Trim(Coalesce(ThisItem.'Nome da atividade', "")))).DefaultProfile,
    "Senior AD04"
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
            Lower(Trim(Name)) = Lower(Trim(Coalesce(s03_ddRowProfile.Selected.Value, "")))
        )
    },
    With(
        {
            _selRate: If(
                !IsBlank(_selProfLookup) && _selProfLookup.Rate > 0,
                _selProfLookup.Rate,
                !IsBlank(s03_ddRowProfile.Selected) && !IsBlank(s03_ddRowProfile.Selected.SaleRate) && Value(s03_ddRowProfile.Selected.SaleRate) > 0,
                Value(s03_ddRowProfile.Selected.SaleRate),
                !IsBlank(s03_ddRowProfile.Selected) && !IsBlank(s03_ddRowProfile.Selected.CostRate) && Value(s03_ddRowProfile.Selected.CostRate) > 0,
                Value(s03_ddRowProfile.Selected.CostRate),
                115.68
            ),
            _effHrs: If(
                !IsBlank(Trim(s03_txtRowAdjHours.Text)),
                Value(Trim(s03_txtRowAdjHours.Text)),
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
        _selProfId: s03_ddRowProfile.Selected.ProfileId,
        _hasAdjTxt: !IsBlank(Trim(s03_txtRowAdjHours.Text)),
        _adjHoursVal: If(!IsBlank(Trim(s03_txtRowAdjHours.Text)), Value(Trim(s03_txtRowAdjHours.Text)), ${BLANK_NUMBER_FX}),
        _estId: ThisItem.EstimateId,
        _rqCodeRow: Coalesce(ThisItem.'Código RQ', "RQ"),
        _actNameRow: Coalesce(ThisItem.'Nome da atividade', "Atividade")
    },
    Patch(
        'Estimativas de Atividade',
        LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _estId),
        {
            'Perfil Profissional': LookUp('Perfis Profissionais', 'Perfil Profissional' = _selProfId),
            'Horas ajustadas': _adjHoursVal
        }
    );
    If(
        !_hasAdjTxt,
        RemoveIf(
            colSavedAssignments,
            Lower(Trim(RequirementCode)) = Lower(Trim(_rqCodeRow)) && Lower(Trim(ActivityName)) = Lower(Trim(_actNameRow))
        )
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Reset(s03_ddRowProfile);
    Reset(s03_txtRowAdjHours);
    Set(varStatus, "Linha salva em 'Estimativas de Atividade' (" & _rqCodeRow & " • " & _actNameRow & ").")
)`;

    const bodyYaml = `    s03_cntToolbar As groupContainer.manualLayoutContainer:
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

        s03_lblReqFilterCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =8
            Text: ="Filtrar por Requisito (RQ)"
            Width: =320
            X: =14
            Y: =6

        s03_ddReqFilter As dropdown:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varTeamReqFilter
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
${yamlProp("Items", reqFilterItemsFx, 12)}
            OnChange: =Set(varTeamReqFilter, Self.Selected.Value)
            Size: =9
            Value: =Value
            Width: =340
            X: =14
            Y: =24

        s03_lblTeamSummary As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =9
${yamlProp("Text", kpiSummaryFx, 12)}
            Width: =448
            X: =368
            Y: =18

        s03_btnRegenActivities As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", stripSemi(fxSyncAllEstimatesToDataverse()), 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Regerar Atividades Padrão no Dataverse"
            Width: =278
            X: =826
            Y: =16

    s03_cntEstimatesCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =566
        Width: =1118
        X: =234
        Y: =190

        s03_rectEstHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =36
            Width: =1118
            X: =0
            Y: =0

        s03_lblColRq As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="CÓD. RQ"
            Width: =82
            X: =12
            Y: =0

        s03_lblColAct As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="NOME DA ATIVIDADE"
            Width: =236
            X: =98
            Y: =0

        s03_lblColOmp As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="HORAS O / M / P"
            Width: =156
            X: =338
            Y: =0

        s03_lblColProfile As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="PERFIL PROFISSIONAL (ARC / AD / PM)"
            Width: =284
            X: =508
            Y: =0

        s03_lblColAdj As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="AJUSTADAS (H)"
            Width: =104
            X: =800
            Y: =0

        s03_lblColSubCost As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="CUSTO MÉDIO"
            Width: =98
            X: =908
            Y: =0

        s03_lblColAction As label:
            Align: =Align.Center
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =8
            Text: ="AÇÃO"
            Width: =96
            X: =1012
            Y: =0

        s03_galEstimates As gallery.galleryVertical:
            Height: =528
${yamlProp("Items", galleryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.HasAdjustedHours, RGBA(246, 241, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =52
            Width: =1118
            X: =0
            Y: =36

            s03_rectRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1118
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
                Size: =8
                Text: =Coalesce(ThisItem.'Código RQ', "RQ-01")
                Width: =74
                X: =12
                Y: =13

            s03_lblRowActivity As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =9
                Text: =Coalesce(ThisItem.'Nome da atividade', ThisItem.'Tipo de atividade', "Atividade")
                Width: =236
                X: =98
                Y: =8

            s03_lblRowCalcOmp As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowCalcOmpFx, 16)}
                Width: =156
                X: =338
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
                Value: =Value
                Width: =284
                X: =508
                Y: =10

            s03_txtRowAdjHours As text:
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
                Size: =9
                Width: =96
                X: =800
                Y: =10

            s03_lblRowCost As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
${yamlProp("Text", rowCostPreviewFx, 16)}
                Width: =98
                X: =908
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
                Width: =92
                X: =1014
                Y: =10`;

    return renderShell("s03", 3, {
        screenName: "ScrTeam",
        bodyYaml,
        extraResetFx: "Reset(s03_ddReqFilter);"
    });
}

module.exports = {
    buildScrTeam
};
