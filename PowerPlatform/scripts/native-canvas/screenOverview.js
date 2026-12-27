"use strict";

/**
 * Etapa 4 do Orçamento — Aprovação & Resumo Executivo (ScrOverview, 1366x768)
 *
 * Sub-visões integradas no renderWorkspaceShell("s01", 4):
 *   - Barra superior s01_cntApprovalBar: alternância "Resumo & Cenários" / "Governança & Go/No-Go" / "Simulador E-Se"
 *     + Stepper comercial ao vivo de 5 etapas com preenchimento automático de datas em branco.
 *   - Sub-visão RESUMO: 3 cards executivos (Otimista, Média em destaque, Pessimista),
 *     faixa resumo de governança (s01_cntFlowSummary com exportação direta Planilha .xlsx) e matrizes consolidadas
 *     por atividade (s01_galActivities) e por requisito (s01_galReqDirect), com suporte integral ao Modo Reunião.
 *   - Sub-visão APROVACAO: formulário completo de governança comercial (s01_cntGovCard)
 *     com SDM, destinatário no cliente, datas com limpeza tipada e parecer Go/No-Go.
 *   - Sub-visão SIMULADOR: Simulador Executivo "E-Se" (s01_cntSimCard) comparando em tempo real
 *     Orçamento Atual Salvo vs. Cenário Simulado vs. Impacto / Variação (Δ).
 */

const { BLANK_DATE_FX, DOCX_EXPORT_BRIDGE_URL, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell } = require("./shell");
const {
    fxRecalculateMemory,
    fxSaveCurrentProjectToDataverse,
    fxRefreshFunnelSummary
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function renderSimParamCard(cfg) {
    const {
        suffix,
        x,
        accentRgba,
        titleText,
        subFx,
        varName,
        minVal,
        maxVal,
        activeCaptionFx,
        maskWhenPrivacy
    } = cfg;

    const minusFx = `Set(${varName}, Max(${minVal}, Round(Coalesce(${varName}, 0) - 5, 1)));\nReset(s01_txtSim${suffix})`;
    const plusFx = `Set(${varName}, Min(${maxVal}, Round(Coalesce(${varName}, 0) + 5, 1)));\nReset(s01_txtSim${suffix})`;
    const changeFx = `If(!IsBlank(Trim(Self.Text)), Set(${varName}, Max(${minVal}, Min(${maxVal}, Value(Trim(Self.Text))))))`;

    const maskedInputOverlay = maskWhenPrivacy
        ? `

            s01_lblSimMasked${suffix} As label:
                Align: =Align.Center
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =9
                Text: ="[Oculto]"
                Visible: =varPrivacyMode
                Width: =131
                X: =90
                Y: =56`
        : "";

    const txtVisibleLine = maskWhenPrivacy ? `\n                Visible: =!varPrivacyMode` : "";

    return `        s01_cntSimParam${suffix} As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(218, 206, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =132
            Width: =311
            X: =${x}
            Y: =58

            s01_rectSimParamTop${suffix} As rectangle:
                Fill: =${accentRgba}
                Height: =4
                Width: =311
                X: =0
                Y: =0

            s01_lblSimParamTitle${suffix} As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.6
                Text: ="${titleText}"
                Width: =283
                X: =14
                Y: =10

            s01_lblSimParamSub${suffix} As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.5
${yamlProp("Text", subFx, 16)}
                Width: =283
                X: =14
                Y: =30

            s01_btnSimMinus${suffix} As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", minusFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.8
                Text: ="-5%"
                Width: =68
                X: =14
                Y: =56

            s01_txtSim${suffix} As text:
                Align: =Align.Center
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Round(Coalesce(${varName}, 0), 1))
                Fill: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Format: =TextFormat.Number
                Height: =36
${yamlProp("OnChange", changeFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =10.5${txtVisibleLine}
                Width: =131
                X: =90
                Y: =56${maskedInputOverlay}

            s01_btnSimPlus${suffix} As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", plusFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.8
                Text: ="+5%"
                Width: =68
                X: =229
                Y: =56

            s01_lblSimActive${suffix} As label:
                Align: =Align.Center
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =7.8
${yamlProp("Text", activeCaptionFx, 16)}
                Width: =283
                X: =14
                Y: =100`;
}

function renderStageButton(name, x, width, stageName, displayLabel, activeFillRgba, inactiveFillRgba, inactiveTextRgba, autoDateFx) {
    const onSelectFx = [
        `Set(varStage, "${stageName}");`,
        `Set(varLcStage, "${stageName}");`,
        autoDateFx ? `${stripSemi(autoDateFx)};` : "",
        `${stripSemi(fxSaveCurrentProjectToDataverse())};`,
        `${stripSemi(fxRefreshFunnelSummary())};`,
        `Set(varStatus, "Etapa comercial atualizada para '${stageName}'.")`
    ].filter(Boolean).join("\n");

    return `        ${name} As button:
            BorderColor: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", 2, 1)
            Color: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", RGBA(255, 255, 255, 1), ${inactiveTextRgba})
            Fill: =If(Coalesce(varStage, "Em Estimativa") = "${stageName}", ${activeFillRgba}, ${inactiveFillRgba})
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =${activeFillRgba}
${yamlProp("OnSelect", onSelectFx, 12)}
            RadiusBottomLeft: =16
            RadiusBottomRight: =16
            RadiusTopLeft: =16
            RadiusTopRight: =16
            Size: =8
            Text: ="${displayLabel}"
            Width: =${width}
            X: =${x}
            Y: =10`;
}

function buildScrOverview() {
    const optPriceFx = `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR"))`;
    const optCostFx = `If(varPrivacyMode, "Custo ajustado: [Oculto]", "Custo ajustado: R$ " & Text(Coalesce(varOptAdjustedCost, 0), "#,##0.00", "pt-BR"))`;
    const avgPriceFx = `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR"))`;
    const avgCostFx = `If(varPrivacyMode, "Custo ajustado: [Oculto]", "Custo ajustado: R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR"))`;
    const pessPriceFx = `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varPessEstimatedPrice, 0), "#,##0.00", "pt-BR"))`;
    const pessCostFx = `If(varPrivacyMode, "Custo ajustado: [Oculto]", "Custo ajustado: R$ " & Text(Coalesce(varPessAdjustedCost, 0), "#,##0.00", "pt-BR"))`;

    const actRateFx = `If(varPrivacyMode, "[Oculto]", ThisItem.Rate > 0, "R$ " & Text(ThisItem.Rate, "#,##0.00", "pt-BR"), "—")`;
    const actCostFx = `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(ThisItem.AvgCost, 0), "#,##0.00", "pt-BR"))`;
    const rqEstPriceFx = `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0) * (Min(100, Max(0, ThisItem.SharePct)) / 100), "#,##0.00", "pt-BR"))`;

    const exportXlsxFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Planilha (.xlsx)."),
    Set(varStatus, "Gerando Planilha de Estimativa (.xlsx)...");
    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=xlsx&projectId=" & Lower(Text(varCurrentProjectId))))
)`;

    const openSimulatorTabFx = [
        `Set(varOverviewTab, "SIMULADOR");`,
        `Reset(s01_txtSimScope);`,
        `Reset(s01_txtSimSafety);`,
        `Reset(s01_txtSimMargin);`,
        `Reset(s01_txtSimDiscount)`
    ].join("\n");

    const simScaleExpr = `((Max(0, Coalesce(varSimScopeFactorPct, 100)) / 100) * ((1 + (Max(0, Coalesce(varSimSafetyPct, 0)) / 100)) / Max(0.01, 1 + (Coalesce(varSafetyPct, 0) / 100))))`;
    const simOptHoursExpr = `(Round((Coalesce(varOptRoundedHours, 0) * ${simScaleExpr} + 0.000001) * 2, 0) / 2)`;
    const simAvgHoursExpr = `(Round((Coalesce(varAvgRoundedHours, 0) * ${simScaleExpr} + 0.000001) * 2, 0) / 2)`;
    const simPessHoursExpr = `(Round((Coalesce(varPessRoundedHours, 0) * ${simScaleExpr} + 0.000001) * 2, 0) / 2)`;
    const simAdjCostExpr = `(Coalesce(varAvgBaseCost, 0) * (Max(0, Coalesce(varSimScopeFactorPct, 100)) / 100) * (1 + (Max(0, Coalesce(varSimSafetyPct, 0)) / 100)) * (1 + If(Abs(Coalesce(varAdditionalPct, 0)) > 1, Coalesce(varAdditionalPct, 0) / 100, Coalesce(varAdditionalPct, 0))))`;
    const simAvgPriceExpr = `((((${simAdjCostExpr}) * (1 + (Max(0, Coalesce(varSimMarginPct, 0)) / 100))) / Max(0.01, 1 - If(Abs(Coalesce(varTaxPct, 0)) > 1, Coalesce(varTaxPct, 0) / 100, Coalesce(varTaxPct, 0)))) * Max(0, 1 - (Max(0, Coalesce(varSimDiscountPct, 0)) / 100)))`;

    const simResetFx = [
        `Set(varSimScopeFactorPct, 100);`,
        `Set(varSimDiscountPct, 0);`,
        `Set(varSimSafetyPct, varSafetyPct);`,
        `Set(varSimMarginPct, varMarginPct);`,
        `Reset(s01_txtSimScope);`,
        `Reset(s01_txtSimSafety);`,
        `Reset(s01_txtSimMargin);`,
        `Reset(s01_txtSimDiscount);`,
        `Set(varStatus, "Simulador restaurado para os parâmetros base do orçamento.")`
    ].join("\n");

    const simApplyFx = [
        `Set(varSafetyPct, varSimSafetyPct);`,
        `Set(varMarginPct, varSimMarginPct);`,
        `${stripSemi(fxRecalculateMemory())};`,
        `${stripSemi(fxSaveCurrentProjectToDataverse())};`,
        `Set(varOverviewTab, "RESUMO");`,
        `If(!IsBlank(varCurrentProjectId), Set(varStatus, "Segurança e margem simuladas aplicadas ao orçamento com sucesso."), Set(varStatus, "Parâmetros aplicados na sessão. Salve o orçamento para gravar."))`
    ].join("\n");

    const simParamCardsYaml = [
        renderSimParamCard({
            suffix: "Scope",
            x: 20,
            accentRgba: "RGBA(127, 53, 253, 1)",
            titleText: "1. Fator de Escopo (%)",
            subFx: `"Padrão: 100% (ex.: 80% = corte de 20%)"`,
            varName: "varSimScopeFactorPct",
            minVal: 10,
            maxVal: 250,
            activeCaptionFx: `"Escopo simulado: " & Text(Round(Coalesce(varSimScopeFactorPct, 100), 1)) & "%"`,
            maskWhenPrivacy: false
        }),
        renderSimParamCard({
            suffix: "Safety",
            x: 345,
            accentRgba: "RGBA(90, 23, 154, 1)",
            titleText: "2. Segurança Simulada (%)",
            subFx: `"Base salva no orçamento: " & Text(Round(Coalesce(varSafetyPct, 0), 1)) & "%"`,
            varName: "varSimSafetyPct",
            minVal: 0,
            maxVal: 200,
            activeCaptionFx: `"Segurança simulada: " & Text(Round(Coalesce(varSimSafetyPct, 0), 1)) & "%"`,
            maskWhenPrivacy: false
        }),
        renderSimParamCard({
            suffix: "Margin",
            x: 670,
            accentRgba: "RGBA(0, 148, 198, 1)",
            titleText: "3. Margem Simulada (%)",
            subFx: `If(varPrivacyMode, "Base salva no orçamento: [Oculto]", "Base salva no orçamento: " & Text(Round(Coalesce(varMarginPct, 0), 1)) & "%")`,
            varName: "varSimMarginPct",
            minVal: 0,
            maxVal: 200,
            activeCaptionFx: `If(varPrivacyMode, "Margem simulada: [Oculto]", "Margem simulada: " & Text(Round(Coalesce(varSimMarginPct, 0), 1)) & "%")`,
            maskWhenPrivacy: true
        }),
        renderSimParamCard({
            suffix: "Discount",
            x: 995,
            accentRgba: "RGBA(16, 124, 65, 1)",
            titleText: "4. Desconto Comercial Direto (%)",
            subFx: `"Padrão: 0% aplicado sobre o preço final"`,
            varName: "varSimDiscountPct",
            minVal: 0,
            maxVal: 80,
            activeCaptionFx: `"Desconto simulado: " & Text(Round(Coalesce(varSimDiscountPct, 0), 1)) & "%"`,
            maskWhenPrivacy: false
        })
    ].join("\n\n");

    const flowMetaSummaryFx = `"SDM: " & If(IsBlank(Trim(varSdmName)) || Trim(varSdmName) = "-", "A definir", Trim(varSdmName)) &
"   •   Destinatário: " & If(
    IsBlank(Trim(varClientRecipientName)) || Trim(varClientRecipientName) = "-",
    "A definir",
    Trim(varClientRecipientName) & If(IsBlank(Trim(varClientRecipientRole)), "", " (" & Trim(varClientRecipientRole) & ")")
) &
"   •   Envio Cliente: " & If(IsBlank(Trim(varSentClientDate)), "Pendente", varSentClientDate) &
If(IsBlank(Trim(varDecisionDate)), "   •   Decisão: Pendente", "   •   Decisão: " & varDecisionDate)`;

    const stageBadgeFillFx = `Switch(
    Coalesce(varStage, "Em Estimativa"),
    "Go", RGBA(16, 124, 65, 1),
    "No-Go", RGBA(180, 35, 24, 1),
    "Enviada ao Cliente", RGBA(0, 118, 168, 1),
    "Em Revisão SDM", RGBA(127, 53, 253, 1),
    RGBA(90, 23, 154, 1)
)`;

    const syncGovInputsFx = [
        `If(!IsBlank(s01_dpEstStart.SelectedDate), Set(varEstStartDate, Text(s01_dpEstStart.SelectedDate, "yyyy-mm-dd")));`,
        `Set(varSdmName, Trim(s01_txtSdmName.Text));`,
        `Set(varClientRecipientName, Trim(s01_txtClientRecName.Text));`,
        `Set(varClientRecipientRole, Trim(s01_txtClientRecRole.Text));`,
        `Set(varClientRecipientEmail, Trim(s01_txtClientRecEmail.Text));`,
        `Set(varDecisionNotes, s01_txtDecisionNotes.Text);`,
        `Set(varLcStage, Coalesce(varStage, "Em Estimativa"));`,
        `Set(varLcSentSdmAt, Coalesce(varSentSdmDate, ""));`,
        `Set(varLcSentClientAt, Coalesce(varSentClientDate, ""));`,
        `Set(varLcDecisionAt, Coalesce(varDecisionDate, ""))`
    ].join("\n");

    const saveGovFx = [
        `${syncGovInputsFx};`,
        `${stripSemi(fxSaveCurrentProjectToDataverse())};`,
        `${stripSemi(fxRefreshFunnelSummary())};`,
        `Set(varStatus, "Governança comercial salva com sucesso.")`
    ].join("\n");

    const topSaveFx = [
        `If(`,
        `    varOverviewTab = "APROVACAO",`,
        `${indentLines(syncGovInputsFx, 4)}`,
        `);`,
        `${stripSemi(fxSaveCurrentProjectToDataverse())};`,
        `${stripSemi(fxRefreshFunnelSummary())}`
    ].join("\n");

    const stageButtonsYaml = [
        renderStageButton(
            "s01_btnStage1",
            550,
            148,
            "Em Estimativa",
            "1. Em Estimativa",
            "RGBA(90, 23, 154, 1)",
            "RGBA(244, 239, 255, 1)",
            "RGBA(90, 23, 154, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpEstStart))`
        ),
        renderStageButton(
            "s01_btnStage2",
            704,
            158,
            "Em Revisão SDM",
            "2. Em Revisão SDM",
            "RGBA(127, 53, 253, 1)",
            "RGBA(244, 239, 255, 1)",
            "RGBA(90, 23, 154, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpEstStart));\nIf(IsBlank(Trim(varSentSdmDate)), Set(varSentSdmDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentSdmAt, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpSentSdm))`
        ),
        renderStageButton(
            "s01_btnStage3",
            868,
            168,
            "Enviada ao Cliente",
            "3. Enviada ao Cliente",
            "RGBA(0, 118, 168, 1)",
            "RGBA(240, 249, 255, 1)",
            "RGBA(0, 118, 168, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpEstStart));\nIf(IsBlank(Trim(varSentSdmDate)), Set(varSentSdmDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentSdmAt, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpSentSdm));\nIf(IsBlank(Trim(varSentClientDate)), Set(varSentClientDate, Text(Today(), "yyyy-mm-dd")); Set(varLcSentClientAt, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpSentClient))`
        ),
        renderStageButton(
            "s01_btnStage4",
            1042,
            130,
            "Go",
            "4. Go",
            "RGBA(16, 124, 65, 1)",
            "RGBA(236, 253, 243, 1)",
            "RGBA(16, 124, 65, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpEstStart));\nIf(IsBlank(Trim(varDecisionDate)), Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpDecision))`
        ),
        renderStageButton(
            "s01_btnStage5",
            1178,
            140,
            "No-Go",
            "5. No-Go",
            "RGBA(180, 35, 24, 1)",
            "RGBA(254, 243, 242, 1)",
            "RGBA(180, 35, 24, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpEstStart));\nIf(IsBlank(Trim(varDecisionDate)), Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")); Reset(s01_dpDecision))`
        )
    ].join("\n\n");

    const sentSdmDefaultDateFx = `If(!IsBlank(Trim(varSentSdmDate)), IfError(DateValue(varSentSdmDate), ${BLANK_DATE_FX}), ${BLANK_DATE_FX})`;
    const sentClientDefaultDateFx = `If(!IsBlank(Trim(varSentClientDate)), IfError(DateValue(varSentClientDate), ${BLANK_DATE_FX}), ${BLANK_DATE_FX})`;
    const decisionDefaultDateFx = `If(!IsBlank(Trim(varDecisionDate)), IfError(DateValue(varDecisionDate), ${BLANK_DATE_FX}), ${BLANK_DATE_FX})`;

    const recapSummaryFx = `"Proposta: " & If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)) &
Char(10) & "Cliente: " & If(IsBlank(Trim(varClientName)), "A definir", Trim(varClientName)) &
Char(10) & "Cenário Média: " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h  •  " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")) &
Char(10) & "Validade comercial: " & Coalesce(varValidityDays, 30) & " dias"`;

    const bodyYaml = `    s01_cntApprovalBar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =52
        Width: =1326
        X: =20
        Y: =112

        s01_btnTabResumo As button:
            BorderColor: =If(varOverviewTab = "RESUMO", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varOverviewTab = "RESUMO", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varOverviewTab = "RESUMO", RGBA(37, 8, 74, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
            OnSelect: =Set(varOverviewTab, "RESUMO")
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8
            Text: ="Resumo & Cenários"
            Width: =152
            X: =8
            Y: =10

        s01_btnTabAprovacao As button:
            BorderColor: =If(varOverviewTab = "APROVACAO", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varOverviewTab = "APROVACAO", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varOverviewTab = "APROVACAO", RGBA(37, 8, 74, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
            OnSelect: =Set(varOverviewTab, "APROVACAO")
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8
            Text: ="Governança & Go/No-Go"
            Width: =174
            X: =166
            Y: =10

        s01_btnTabSim As button:
            BorderColor: =If(varOverviewTab = "SIMULADOR", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varOverviewTab = "SIMULADOR", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varOverviewTab = "SIMULADOR", RGBA(37, 8, 74, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openSimulatorTabFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8
            Text: ="Simulador E-Se"
            Width: =132
            X: =346
            Y: =10

        s01_rectBarDivider As rectangle:
            Fill: =RGBA(232, 224, 248, 1)
            Height: =28
            Width: =1
            X: =486
            Y: =12

        s01_lblStagePrompt As label:
            Align: =Align.Right
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =7.5
            Text: ="ETAPA:"
            Width: =52
            X: =492
            Y: =10

${stageButtonsYaml}

    s01_cntCardOpt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(218, 206, 248, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =118
        Visible: =varOverviewTab = "RESUMO"
        Width: =432
        X: =20
        Y: =174

        s01_rectOptTop As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =4
            Width: =432
            X: =0
            Y: =0

        s01_lblOptTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =9.5
            Text: ="OTIMISTA"
            Width: =200
            X: =18
            Y: =10

        s01_lblOptHours As label:
            Align: =Align.Right
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11.5
            Text: =Text(Coalesce(varOptRoundedHours, 0), "0.0") & " h"
            Width: =180
            X: =234
            Y: =10

        s01_lblOptPrice As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =18
${yamlProp("Text", optPriceFx, 12)}
            Width: =396
            X: =18
            Y: =38

        s01_lblOptCost As label:
            Color: =RGBA(98, 86, 132, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", optCostFx, 12)}
            Width: =396
            X: =18
            Y: =84

    s01_cntCardAvg As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 240, 255, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(37, 8, 74, 1)
        Height: =118
        Visible: =varOverviewTab = "RESUMO"
        Width: =432
        X: =467
        Y: =174

        s01_rectAvgTop As rectangle:
            Fill: =RGBA(127, 240, 255, 1)
            Height: =4
            Width: =432
            X: =0
            Y: =0

        s01_lblAvgTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =10
            Text: ="MÉDIA"
            Width: =200
            X: =18
            Y: =10

        s01_lblAvgHours As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =12
            Text: =Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h"
            Width: =180
            X: =234
            Y: =10

        s01_lblAvgPrice As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =18.5
${yamlProp("Text", avgPriceFx, 12)}
            Width: =396
            X: =18
            Y: =38

        s01_lblAvgCost As label:
            Color: =RGBA(225, 216, 245, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", avgCostFx, 12)}
            Width: =396
            X: =18
            Y: =84

    s01_cntCardPess As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(218, 206, 248, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =118
        Visible: =varOverviewTab = "RESUMO"
        Width: =432
        X: =914
        Y: =174

        s01_rectPessTop As rectangle:
            Fill: =RGBA(90, 23, 154, 1)
            Height: =4
            Width: =432
            X: =0
            Y: =0

        s01_lblPessTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =9.5
            Text: ="PESSIMISTA"
            Width: =200
            X: =18
            Y: =10

        s01_lblPessHours As label:
            Align: =Align.Right
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11.5
            Text: =Text(Coalesce(varPessRoundedHours, 0), "0.0") & " h"
            Width: =180
            X: =234
            Y: =10

        s01_lblPessPrice As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =18
${yamlProp("Text", pessPriceFx, 12)}
            Width: =396
            X: =18
            Y: =38

        s01_lblPessCost As label:
            Color: =RGBA(98, 86, 132, 1)
            FontWeight: =FontWeight.Semibold
            Height: =22
            Size: =8.5
${yamlProp("Text", pessCostFx, 12)}
            Width: =396
            X: =18
            Y: =84

    s01_cntFlowSummary As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =36
        Visible: =varOverviewTab = "RESUMO"
        Width: =1326
        X: =20
        Y: =302

        s01_rectFlowSumAccent As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =36
            Width: =4
            X: =0
            Y: =0

        s01_lblFlowSummary As label:
            Color: =RGBA(55, 45, 82, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =8.5
${yamlProp("Text", flowMetaSummaryFx, 12)}
            Width: =912
            X: =16
            Y: =0

        s01_btnExportXlsx As button:
            BorderColor: =RGBA(16, 124, 65, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(16, 124, 65, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportXlsxFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Planilha (.xlsx)"
            Width: =152
            X: =938
            Y: =5

        s01_btnEditGov As button:
            BorderThickness: =0
            Color: =RGBA(127, 240, 255, 1)
            Fill: =RGBA(37, 8, 74, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
            OnSelect: =Set(varOverviewTab, "APROVACAO")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Editar SDM & Destinatário →"
            Width: =214
            X: =1100
            Y: =5

    s01_cntActivitiesCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =408
        Visible: =varOverviewTab = "RESUMO"
        Width: =688
        X: =20
        Y: =348

        s01_lblActSectionTitle As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =10
            Text: ="Esforço e Custo por Atividade"
            Width: =460
            X: =14
            Y: =4

        s01_rectActHdrBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =30
            Width: =688
            X: =0
            Y: =34

        s01_lblActColName As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Atividade"
            Width: =230
            X: =14
            Y: =34

        s01_lblActColOpt As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Otim."
            Width: =68
            X: =248
            Y: =34

        s01_lblActColAvg As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Média"
            Width: =68
            X: =320
            Y: =34

        s01_lblActColPess As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Pess."
            Width: =68
            X: =392
            Y: =34

        s01_lblActColRate As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Tarifa/h"
            Width: =96
            X: =464
            Y: =34

        s01_lblActColCost As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Custo Médio"
            Width: =110
            X: =564
            Y: =34

        s01_galActivities As gallery.galleryVertical:
            Height: =342
            Items: =colOverviewActivities
            Layout: =Layout.Vertical
            TemplateFill: =Switch(ThisItem.RowKind, "TOTAL", RGBA(37, 8, 74, 1), "SAFETY", RGBA(244, 239, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =34
            Width: =688
            X: =0
            Y: =64

            s01_rectActSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =688
                X: =0
                Y: =33

            s01_lblRowActName As label:
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Semibold, FontWeight.Bold)
                Height: =30
                Size: =8.5
                Text: =ThisItem.ActivityName
                Width: =230
                X: =14
                Y: =2

            s01_lblRowActOpt As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(255, 255, 255, 1), RGBA(55, 45, 82, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Normal, FontWeight.Bold)
                Height: =30
                Size: =8.5
                Text: =Text(ThisItem.Opt, "0.0")
                Width: =68
                X: =248
                Y: =2

            s01_lblRowActAvg As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =8.5
                Text: =Text(ThisItem.Avg, "0.0")
                Width: =68
                X: =320
                Y: =2

            s01_lblRowActPess As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(255, 255, 255, 1), RGBA(55, 45, 82, 1))
                FontWeight: =If(ThisItem.RowKind = "ACTIVITY", FontWeight.Normal, FontWeight.Bold)
                Height: =30
                Size: =8.5
                Text: =Text(ThisItem.Pess, "0.0")
                Width: =68
                X: =392
                Y: =2

            s01_lblRowActRate As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(218, 206, 248, 1), RGBA(98, 86, 132, 1))
                Height: =30
                Size: =8
${yamlProp("Text", actRateFx, 16)}
                Width: =96
                X: =464
                Y: =2

            s01_lblRowActCost As label:
                Align: =Align.Right
                Color: =If(ThisItem.RowKind = "TOTAL", RGBA(127, 240, 255, 1), RGBA(18, 4, 42, 1))
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =8.5
${yamlProp("Text", actCostFx, 16)}
                Width: =110
                X: =564
                Y: =2

    s01_cntReqsCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =408
        Visible: =varOverviewTab = "RESUMO"
        Width: =624
        X: =722
        Y: =348

        s01_lblReqSectionTitle As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =10
            Text: ="Esforço Direto por Requisito"
            Width: =460
            X: =14
            Y: =4

        s01_rectReqHdrBg As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =30
            Width: =624
            X: =0
            Y: =34

        s01_lblReqColCode As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="RQ"
            Width: =58
            X: =12
            Y: =34

        s01_lblReqColTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Título"
            Width: =194
            X: =74
            Y: =34

        s01_lblReqColOpt As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Otim."
            Width: =46
            X: =272
            Y: =34

        s01_lblReqColAvg As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Média"
            Width: =48
            X: =322
            Y: =34

        s01_lblReqColPess As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Pess."
            Width: =46
            X: =374
            Y: =34

        s01_lblReqColShare As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="% Esforço"
            Width: =82
            X: =424
            Y: =34

        s01_lblReqColPrice As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =8
            Text: ="Preço Est."
            Width: =102
            X: =510
            Y: =34

        s01_galReqDirect As gallery.galleryVertical:
            Height: =342
            Items: =colReqDirectSummary
            Layout: =Layout.Vertical
            TemplateFill: =RGBA(255, 255, 255, 1)
            TemplatePadding: =0
            TemplateSize: =42
            Width: =624
            X: =0
            Y: =64

            s01_rectReqSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =624
                X: =0
                Y: =41

            s01_lblRowRqCode As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: =ThisItem.Code
                Width: =58
                X: =12
                Y: =3

            s01_lblRowRqTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8
                Text: =ThisItem.Title
                Width: =194
                X: =74
                Y: =3

            s01_lblRowRqOpt As label:
                Align: =Align.Right
                Color: =RGBA(55, 45, 82, 1)
                Height: =36
                Size: =8
                Text: =Text(ThisItem.Opt, "0.0")
                Width: =46
                X: =272
                Y: =3

            s01_lblRowRqAvg As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: =Text(ThisItem.Avg, "0.0")
                Width: =48
                X: =322
                Y: =3

            s01_lblRowRqPess As label:
                Align: =Align.Right
                Color: =RGBA(55, 45, 82, 1)
                Height: =36
                Size: =8
                Text: =Text(ThisItem.Pess, "0.0")
                Width: =46
                X: =374
                Y: =3

            s01_lblRowRqShare As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.5
                Text: =Text(ThisItem.SharePct, "0.0") & "%"
                Width: =82
                X: =424
                Y: =4

            s01_rectReqBarTrack As rectangle:
                Fill: =RGBA(236, 230, 248, 1)
                Height: =6
                Width: =76
                X: =430
                Y: =26

            s01_rectReqBarFill As rectangle:
                Fill: =RGBA(127, 53, 253, 1)
                Height: =6
                Width: =Max(2, Round(76 * (Min(100, Max(0, ThisItem.SharePct)) / 100), 0))
                X: =430
                Y: =26

            s01_lblRowRqPrice As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
${yamlProp("Text", rqEstPriceFx, 16)}
                Width: =102
                X: =510
                Y: =3

    s01_cntGovCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =582
        Visible: =varOverviewTab = "APROVACAO"
        Width: =1326
        X: =20
        Y: =174

        s01_rectGovHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =44
            Width: =1326
            X: =0
            Y: =0

        s01_lblGovTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =44
            Size: =10
            Text: ="Governança Comercial, Revisão SDM & Decisão Go / No-Go"
            Width: =780
            X: =20
            Y: =0

        s01_btnGovStageBadge As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            DisplayMode: =DisplayMode.View
${yamlProp("Fill", stageBadgeFillFx, 12)}
            FontWeight: =FontWeight.Bold
            Height: =28
            RadiusBottomLeft: =14
            RadiusBottomRight: =14
            RadiusTopLeft: =14
            RadiusTopRight: =14
            Size: =8
            Text: ="Etapa: " & Coalesce(varStage, "Em Estimativa")
            Width: =204
            X: =876
            Y: =8

        s01_btnSaveGov As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveGovFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9
            Text: ="Salvar Governança"
            Width: =210
            X: =1094
            Y: =6

        s01_lblSecInternal As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =9
            Text: ="1. Ciclo Interno & Revisão Técnica (SDM)"
            Width: =600
            X: =24
            Y: =58

        s01_rectSecIntLine As rectangle:
            Fill: =RGBA(232, 224, 248, 1)
            Height: =1
            Width: =1278
            X: =24
            Y: =82

        s01_lblEstStartCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="Início da Estimativa"
            Width: =240
            X: =24
            Y: =94

        s01_dpEstStart As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =If(!IsBlank(Trim(varEstStartDate)), IfError(DateValue(varEstStartDate), Today()), Today())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varEstStartDate, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =9
            Width: =240
            X: =24
            Y: =114

        s01_lblSdmNameCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="Service Delivery Manager — SDM"
            Width: =580
            X: =288
            Y: =94

        s01_txtSdmName As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varSdmName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            HintText: ="Nome do Service Delivery Manager responsável..."
            OnChange: =Set(varSdmName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =580
            X: =288
            Y: =114

        s01_lblSentSdmCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: =If(IsBlank(Trim(varSentSdmDate)), "Envio para SDM (pendente)", "Envio para SDM (" & varSentSdmDate & ")")
            Width: =410
            X: =892
            Y: =94

        s01_dpSentSdm As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", sentSdmDefaultDateFx, 12)}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varSentSdmDate, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varLcSentSdmAt, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =9
            Width: =332
            X: =892
            Y: =114

        s01_btnClearSentSdm As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varSentSdmDate, ""); Set(varLcSentSdmAt, ""); Reset(s01_dpSentSdm)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8
            Text: ="Limpar"
            Width: =70
            X: =1232
            Y: =114

        s01_lblSecClient As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =9
            Text: ="2. Destinatário Comercial & Envio ao Cliente"
            Width: =600
            X: =24
            Y: =168

        s01_rectSecCliLine As rectangle:
            Fill: =RGBA(232, 224, 248, 1)
            Height: =1
            Width: =1278
            X: =24
            Y: =192

        s01_lblClientRecNameCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="Quem recebe no Cliente"
            Width: =340
            X: =24
            Y: =204

        s01_txtClientRecName As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            HintText: ="Nome do executivo ou ponto focal..."
            OnChange: =Set(varClientRecipientName, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =340
            X: =24
            Y: =224

        s01_lblClientRecRoleCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="Cargo / Área"
            Width: =256
            X: =384
            Y: =204

        s01_txtClientRecRole As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientRole
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            HintText: ="Ex.: Diretor de TI / Gerente CRM"
            OnChange: =Set(varClientRecipientRole, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =256
            X: =384
            Y: =224

        s01_lblClientRecEmailCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="E-mail Corporativo"
            Width: =292
            X: =660
            Y: =204

        s01_txtClientRecEmail As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientEmail
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            HintText: ="contato@empresa.com.br"
            OnChange: =Set(varClientRecipientEmail, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =292
            X: =660
            Y: =224

        s01_lblSentClientCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: =If(IsBlank(Trim(varSentClientDate)), "Envio ao Cliente (pendente)", "Enviada ao Cliente (" & varSentClientDate & ")")
            Width: =330
            X: =972
            Y: =204

        s01_dpSentClient As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", sentClientDefaultDateFx, 12)}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varSentClientDate, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varLcSentClientAt, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =9
            Width: =252
            X: =972
            Y: =224

        s01_btnClearSentClient As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varSentClientDate, ""); Set(varLcSentClientAt, ""); Reset(s01_dpSentClient)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8
            Text: ="Limpar"
            Width: =70
            X: =1232
            Y: =224

        s01_lblSecDecision As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =9
            Text: ="3. Decisão Executiva Go / No-Go & Condições Comerciais"
            Width: =680
            X: =24
            Y: =278

        s01_rectSecDecLine As rectangle:
            Fill: =RGBA(232, 224, 248, 1)
            Height: =1
            Width: =1278
            X: =24
            Y: =302

        s01_lblDecisionCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: =If(IsBlank(Trim(varDecisionDate)), "Data da Decisão (pendente)", "Decisão registrada (" & varDecisionDate & ")")
            Width: =340
            X: =24
            Y: =314

        s01_dpDecision As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
${yamlProp("DefaultDate", decisionDefaultDateFx, 12)}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =34
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varDecisionDate, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varLcDecisionAt, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =9
            Width: =262
            X: =24
            Y: =334

        s01_btnClearDecision As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varDecisionDate, ""); Set(varLcDecisionAt, ""); Reset(s01_dpDecision)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8
            Text: ="Limpar"
            Width: =70
            X: =294
            Y: =334

        s01_cntGovQuickRecap As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =124
            Width: =340
            X: =24
            Y: =384

            s01_rectRecapStrip As rectangle:
                Fill: =RGBA(90, 23, 154, 1)
                Height: =124
                Width: =4
                X: =0
                Y: =0

            s01_lblRecapTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8
                Text: ="SÍNTESE DO ORÇAMENTO ATIVO"
                Width: =312
                X: =14
                Y: =8

            s01_lblRecapBody As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =84
                Size: =8
${yamlProp("Text", recapSummaryFx, 16)}
                Width: =312
                X: =14
                Y: =30

        s01_lblDecisionNotesCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =18
            Size: =8
            Text: ="Parecer / Condições do Go ou Motivo do No-Go"
            Width: =918
            X: =384
            Y: =314

        s01_txtDecisionNotes As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDecisionNotes
            Fill: =RGBA(251, 250, 253, 1)
            Height: =174
            HintText: ="Registre condições comerciais aprovadas, ressalvas técnicas, próximos passos ou motivo do No-Go..."
            Mode: =TextMode.MultiLine
            OnChange: =Set(varDecisionNotes, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =9
            Width: =918
            X: =384
            Y: =334

        s01_lblGovFooterHint As label:
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Normal
            Height: =28
            Size: =8
            Text: ="Use os botões de etapa comercial no topo para registrar transições rápidas ou clique em Salvar Governança para gravar todos os dados."
            Width: =980
            X: =24
            Y: =530

        s01_btnBackToResumo As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varOverviewTab, "RESUMO")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="← Voltar para Resumo & Cenários"
            Width: =282
            X: =1020
            Y: =528

    s01_cntSimCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =582
        Visible: =varOverviewTab = "SIMULADOR"
        Width: =1326
        X: =20
        Y: =172

        s01_rectSimHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =44
            Width: =1326
            X: =0
            Y: =0

        s01_lblSimTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =44
            Size: =10
            Text: ="Simulador Executivo E-Se — Escopo, Segurança, Margem & Desconto Comercial"
            Width: =760
            X: =20
            Y: =0

        s01_lblSimSubBadge As label:
            Align: =Align.Right
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Semibold
            Height: =44
            Size: =8
            Text: ="Simulação interativa em tempo real • o orçamento salvo só muda se você aplicar"
            Width: =516
            X: =790
            Y: =0

${simParamCardsYaml}

        s01_cntSimColBase As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(218, 206, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =302
            Width: =418
            X: =20
            Y: =204

            s01_rectSimBaseTop As rectangle:
                Fill: =RGBA(90, 23, 154, 1)
                Height: =5
                Width: =418
                X: =0
                Y: =0

            s01_lblSimBaseTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =9.5
                Text: ="ORÇAMENTO ATUAL SALVO"
                Width: =378
                X: =20
                Y: =14

            s01_lblSimBaseSub As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
${yamlProp("Text", `If(varPrivacyMode, "Escopo 100% • Seg. " & Text(Round(Coalesce(varSafetyPct, 0), 1)) & "% • Margem [Oculto]", "Escopo 100% • Seg. " & Text(Round(Coalesce(varSafetyPct, 0), 1)) & "% • Margem " & Text(Round(Coalesce(varMarginPct, 0), 1)) & "%")`, 16)}
                Width: =378
                X: =20
                Y: =36

            s01_lblSimBasePriceCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="INVESTIMENTO MÉDIO SALVO"
                Width: =378
                X: =20
                Y: =64

            s01_lblSimBasePriceVal As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =40
                Size: =19
${yamlProp("Text", `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR"))`, 16)}
                Width: =378
                X: =20
                Y: =82

            s01_lblSimBaseCostVal As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.2
${yamlProp("Text", `If(varPrivacyMode, "Custo ajustado salvo: [Oculto]", "Custo ajustado salvo: R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR"))`, 16)}
                Width: =378
                X: =20
                Y: =124

            s01_rectSimBaseDiv As rectangle:
                Fill: =RGBA(225, 216, 245, 1)
                Height: =1
                Width: =378
                X: =20
                Y: =154

            s01_lblSimBaseHrsCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="ESFORÇO SALVO (ARREDONDADO 0,5h)"
                Width: =378
                X: =20
                Y: =164

            s01_lblSimBaseAvgH As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =14
                Text: ="Média: " & Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h"
                Width: =378
                X: =20
                Y: =184

            s01_lblSimBaseOptH As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
                Text: ="Cenário Otimista: " & Text(Coalesce(varOptRoundedHours, 0), "0.0") & " h"
                Width: =378
                X: =20
                Y: =222

            s01_lblSimBasePessH As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
                Text: ="Cenário Pessimista: " & Text(Coalesce(varPessRoundedHours, 0), "0.0") & " h"
                Width: =378
                X: =20
                Y: =250

        s01_cntSimColWhatIf As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(37, 8, 74, 1)
            Height: =302
            Width: =418
            X: =454
            Y: =204

            s01_rectSimWhatTop As rectangle:
                Fill: =RGBA(127, 240, 255, 1)
                Height: =5
                Width: =418
                X: =0
                Y: =0

            s01_lblSimWhatTitle As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =9.5
                Text: ="CENÁRIO SIMULADO (E-SE)"
                Width: =378
                X: =20
                Y: =14

            s01_lblSimWhatSub As label:
                Color: =RGBA(218, 206, 248, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.6
${yamlProp("Text", `If(varPrivacyMode, "Escopo " & Text(Round(Coalesce(varSimScopeFactorPct, 100), 1)) & "% • Seg. " & Text(Round(Coalesce(varSimSafetyPct, 0), 1)) & "% • Desc. " & Text(Round(Coalesce(varSimDiscountPct, 0), 1)) & "%", "Escopo " & Text(Round(Coalesce(varSimScopeFactorPct, 100), 1)) & "% • Seg. " & Text(Round(Coalesce(varSimSafetyPct, 0), 1)) & "% • Margem " & Text(Round(Coalesce(varSimMarginPct, 0), 1)) & "% • Desc. " & Text(Round(Coalesce(varSimDiscountPct, 0), 1)) & "%")`, 16)}
                Width: =378
                X: =20
                Y: =36

            s01_lblSimWhatPriceCap As label:
                Color: =RGBA(201, 169, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="INVESTIMENTO MÉDIO SIMULADO"
                Width: =378
                X: =20
                Y: =64

            s01_lblSimWhatPriceVal As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =40
                Size: =19.5
${yamlProp("Text", `If(varPrivacyMode, "R$ ••••••", "R$ " & Text(${simAvgPriceExpr}, "#,##0.00", "pt-BR"))`, 16)}
                Width: =378
                X: =20
                Y: =82

            s01_lblSimWhatCostVal As label:
                Color: =RGBA(225, 216, 245, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.2
${yamlProp("Text", `If(varPrivacyMode, "Custo ajustado simulado: [Oculto]", "Custo ajustado simulado: R$ " & Text(${simAdjCostExpr}, "#,##0.00", "pt-BR"))`, 16)}
                Width: =378
                X: =20
                Y: =124

            s01_rectSimWhatDiv As rectangle:
                Fill: =RGBA(90, 23, 154, 1)
                Height: =1
                Width: =378
                X: =20
                Y: =154

            s01_lblSimWhatHrsCap As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="ESFORÇO SIMULADO (ARREDONDADO 0,5h)"
                Width: =378
                X: =20
                Y: =164

            s01_lblSimWhatAvgH As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =14
${yamlProp("Text", `"Média: " & Text(${simAvgHoursExpr}, "0.0") & " h"`, 16)}
                Width: =378
                X: =20
                Y: =184

            s01_lblSimWhatOptH As label:
                Color: =RGBA(225, 216, 245, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
${yamlProp("Text", `"Cenário Otimista: " & Text(${simOptHoursExpr}, "0.0") & " h"`, 16)}
                Width: =378
                X: =20
                Y: =222

            s01_lblSimWhatPessH As label:
                Color: =RGBA(225, 216, 245, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
${yamlProp("Text", `"Cenário Pessimista: " & Text(${simPessHoursExpr}, "0.0") & " h"`, 16)}
                Width: =378
                X: =20
                Y: =250

        s01_cntSimColDelta As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =302
            Width: =418
            X: =888
            Y: =204

            s01_rectSimDeltaTop As rectangle:
                Fill: =RGBA(127, 53, 253, 1)
                Height: =5
                Width: =418
                X: =0
                Y: =0

            s01_lblSimDeltaTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =9.5
                Text: ="IMPACTO / VARIAÇÃO (Δ)"
                Width: =378
                X: =20
                Y: =14

            s01_lblSimDeltaSub As label:
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
                Text: ="Diferença direta sobre o orçamento salvo"
                Width: =378
                X: =20
                Y: =36

            s01_lblSimDeltaPriceCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="VARIAÇÃO EM INVESTIMENTO (Δ R$ & Δ %)"
                Width: =378
                X: =20
                Y: =64

            s01_lblSimDeltaPriceVal As label:
${yamlProp("Color", `With({ _dpCol: (${simAvgPriceExpr}) - Coalesce(varAvgEstimatedPrice, 0) }, If(varPrivacyMode, RGBA(90, 23, 154, 1), _dpCol < -0.005, RGBA(16, 124, 65, 1), _dpCol > 0.005, RGBA(127, 53, 253, 1), RGBA(18, 4, 42, 1)))`, 16)}
                FontWeight: =FontWeight.Bold
                Height: =40
                Size: =18.5
${yamlProp("Text", `With({ _dpVal: (${simAvgPriceExpr}) - Coalesce(varAvgEstimatedPrice, 0) }, If(varPrivacyMode, "R$ ••••••", If(_dpVal > 0.005, "+R$ ", _dpVal < -0.005, "-R$ ", "R$ ") & Text(Abs(_dpVal), "#,##0.00", "pt-BR")))`, 16)}
                Width: =378
                X: =20
                Y: =82

            s01_lblSimDeltaPricePct As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.5
${yamlProp("Text", `With({ _dpPct: (${simAvgPriceExpr}) - Coalesce(varAvgEstimatedPrice, 0), _basePrice: Coalesce(varAvgEstimatedPrice, 0) }, With({ _pctVal: If(_basePrice > 0, (_dpPct / _basePrice) * 100, 0) }, If(varPrivacyMode, "Variação comercial: [Oculto]", "Δ Investimento: " & If(_pctVal > 0.01, "+", "") & Text(_pctVal, "0.0") & "% vs. orçamento salvo")))`, 16)}
                Width: =378
                X: =20
                Y: =124

            s01_rectSimDeltaDiv As rectangle:
                Fill: =RGBA(225, 216, 245, 1)
                Height: =1
                Width: =378
                X: =20
                Y: =154

            s01_lblSimDeltaHrsCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =7.8
                Text: ="VARIAÇÃO EM HORAS (Δ h)"
                Width: =378
                X: =20
                Y: =164

            s01_lblSimDeltaAvgH As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =13.5
${yamlProp("Text", `With({ _dhAvg: (${simAvgHoursExpr}) - Coalesce(varAvgRoundedHours, 0), _baseHrs: Coalesce(varAvgRoundedHours, 0) }, With({ _pctHrs: If(_baseHrs > 0, (_dhAvg / _baseHrs) * 100, 0) }, "Δ Média: " & If(_dhAvg > 0.01, "+", "") & Text(_dhAvg, "0.0") & " h (" & If(_pctHrs > 0.01, "+", "") & Text(_pctHrs, "0.0") & "%)"))`, 16)}
                Width: =378
                X: =20
                Y: =184

            s01_lblSimDeltaOptH As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
${yamlProp("Text", `With({ _dhOpt: (${simOptHoursExpr}) - Coalesce(varOptRoundedHours, 0) }, "Δ Otimista: " & If(_dhOpt > 0.01, "+", "") & Text(_dhOpt, "0.0") & " h")`, 16)}
                Width: =378
                X: =20
                Y: =222

            s01_lblSimDeltaPessH As label:
                Color: =RGBA(55, 45, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =9
${yamlProp("Text", `With({ _dhPess: (${simPessHoursExpr}) - Coalesce(varPessRoundedHours, 0) }, "Δ Pessimista: " & If(_dhPess > 0.01, "+", "") & Text(_dhPess, "0.0") & " h")`, 16)}
                Width: =378
                X: =20
                Y: =250

        s01_lblSimFooterHint As label:
            Color: =RGBA(98, 86, 132, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =7.8
            Text: ="Escopo e Desconto apoiam simulações executivas em reunião. Segurança e Margem podem ser aplicadas diretamente ao orçamento."
            Width: =676
            X: =20
            Y: =524

        s01_btnSimReset As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", simResetFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8.8
            Text: ="Restaurar Base"
            Width: =196
            X: =710
            Y: =522

        s01_btnSimApply As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", simApplyFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =8.8
            Text: ="Aplicar Segurança & Margem ao Orçamento"
            Width: =388
            X: =918
            Y: =522`;

    const extraResetFx = [
        `Set(varLcStage, Coalesce(varStage, "Em Estimativa"));`,
        `Set(varLcSentSdmAt, Coalesce(varSentSdmDate, ""));`,
        `Set(varLcSentClientAt, Coalesce(varSentClientDate, ""));`,
        `Set(varLcDecisionAt, Coalesce(varDecisionDate, ""));`,
        `Reset(s01_dpEstStart);`,
        `Reset(s01_txtSdmName);`,
        `Reset(s01_dpSentSdm);`,
        `Reset(s01_txtClientRecName);`,
        `Reset(s01_txtClientRecRole);`,
        `Reset(s01_txtClientRecEmail);`,
        `Reset(s01_dpSentClient);`,
        `Reset(s01_dpDecision);`,
        `Reset(s01_txtDecisionNotes);`,
        `Reset(s01_txtSimScope);`,
        `Reset(s01_txtSimSafety);`,
        `Reset(s01_txtSimMargin);`,
        `Reset(s01_txtSimDiscount);`
    ].join("\n");

    const extraOnVisibleFx = `If(IsBlank(varOverviewTab), Set(varOverviewTab, "RESUMO"))`;

    return renderWorkspaceShell("s01", 4, {
        screenName: "ScrOverview",
        extraResetFx,
        extraOnVisibleFx,
        customSaveFx: topSaveFx,
        bodyYaml
    });
}

module.exports = {
    buildScrOverview
};
