"use strict";

/**
 * Tela 07 Fluxo & Funil (ScrLifecycle) — Governança Comercial SDM/Cliente/Go-NoGo e Funil Nativo.
 *
 * Controles nativos:
 *   - 5 botões stepper de etapa ("Em Estimativa", "Em Revisão SDM", "Enviada ao Cliente", "Go", "No-Go")
 *     preenchendo datas de marco com Today() APENAS quando em branco
 *   - s07_dpEstStart, s07_txtSdmName, s07_dpSentSdm, s07_txtClientName, s07_txtClientRole,
 *     s07_txtClientEmail, s07_dpSentClient, s07_dpDecision, s07_txtDecisionNotes
 *   - s07_btnSaveLifecycle ("Salvar Fluxo no Dataverse" -> Patch(Projetos, ...) + colPortfolioLive)
 *   - 4 KPIs do Funil ("Total na Carteira", "Aguardando Cliente", "Aprovados em GO", "Taxa de Conversão GO %")
 *   - s07_galFunnel (gallery.galleryVertical sobre as 5 etapas com barra proporcional de 420px)
 */

const { yamlProp, indentLines } = require("./constants");
const { renderShell } = require("./shell");
const {
    fxRefreshFunnelSummary,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function renderStepperButton(name, x, width, stageName, displayLabel, activeFillRgba, extraAutoDateFx) {
    const onSelectLines = [
        `Set(varLcStage, "${stageName}");`,
        `Set(varStage, "${stageName}")`
    ];
    if (extraAutoDateFx) {
        onSelectLines[1] = `Set(varStage, "${stageName}");`;
        onSelectLines.push(extraAutoDateFx);
    }
    return `        ${name} As button:
            BorderColor: =If(varLcStage = "${stageName}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =If(varLcStage = "${stageName}", 2, 1)
            Color: =If(varLcStage = "${stageName}", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varLcStage = "${stageName}", ${activeFillRgba}, RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =${activeFillRgba}
${yamlProp("OnSelect", onSelectLines.join("\n"), 12)}
            RadiusBottomLeft: =16
            RadiusBottomRight: =16
            RadiusTopLeft: =16
            RadiusTopRight: =16
            Size: =8
            Text: ="${displayLabel}"
            Width: =${width}
            X: =${x}
            Y: =42`;
}

function renderFunnelKpiCard(prefix, x, width, titleText, valueFx, subFx, accentRgba) {
    return `    ${prefix}_cnt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =64
        Width: =${width}
        X: =${x}
        Y: =408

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
            Size: =7.5
            Text: ="${titleText}"
            Width: =${width - 22}
            X: =14
            Y: =4

        ${prefix}_lblVal As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =11.5
${yamlProp("Text", valueFx, 12)}
            Width: =${width - 22}
            X: =14
            Y: =21

        ${prefix}_lblSub As label:
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
${yamlProp("Text", subFx, 12)}
            Width: =${width - 22}
            X: =14
            Y: =44`;
}

function buildScrLifecycle() {
    const steppersYaml = [
        renderStepperButton(
            "s07_btnStepEst",
            14,
            208,
            "Em Estimativa",
            "1. Em Estimativa",
            "RGBA(90, 23, 154, 1)",
            `If(IsBlank(Trim(varEstStartDate)), Set(varEstStartDate, Text(Today(), "yyyy-mm-dd")); Reset(s07_dpEstStart))`
        ),
        renderStepperButton(
            "s07_btnStepSdm",
            232,
            212,
            "Em Revisão SDM",
            "2. Em Revisão SDM",
            "RGBA(127, 53, 253, 1)",
            `If(IsBlank(Trim(varLcSentSdmAt)), Set(varLcSentSdmAt, Text(Today(), "yyyy-mm-dd")); Set(varSentSdmDate, Text(Today(), "yyyy-mm-dd")); Reset(s07_dpSentSdm))`
        ),
        renderStepperButton(
            "s07_btnStepClient",
            454,
            220,
            "Enviada ao Cliente",
            "3. Enviada ao Cliente",
            "RGBA(0, 118, 168, 1)",
            `If(IsBlank(Trim(varLcSentClientAt)), Set(varLcSentClientAt, Text(Today(), "yyyy-mm-dd")); Set(varSentClientDate, Text(Today(), "yyyy-mm-dd")); Reset(s07_dpSentClient))`
        ),
        renderStepperButton(
            "s07_btnStepGo",
            684,
            204,
            "Go",
            "4. Go",
            "RGBA(16, 124, 65, 1)",
            `If(IsBlank(Trim(varLcDecisionAt)), Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")); Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Reset(s07_dpDecision))`
        ),
        renderStepperButton(
            "s07_btnStepNoGo",
            898,
            206,
            "No-Go",
            "5. No-Go",
            "RGBA(180, 35, 24, 1)",
            `If(IsBlank(Trim(varLcDecisionAt)), Set(varLcDecisionAt, Text(Today(), "yyyy-mm-dd")); Set(varDecisionDate, Text(Today(), "yyyy-mm-dd")); Reset(s07_dpDecision))`
        )
    ].join("\n\n");

    const saveLifecycleFx = `Set(varStage, Coalesce(varLcStage, "Em Estimativa"));
If(!IsBlank(s07_dpEstStart.SelectedDate), Set(varEstStartDate, Text(s07_dpEstStart.SelectedDate, "yyyy-mm-dd")));
Set(varSdmName, s07_txtSdmName.Text);
Set(varSentSdmDate, Coalesce(varLcSentSdmAt, ""));
Set(varClientRecipientName, s07_txtClientName.Text);
Set(varClientRecipientRole, s07_txtClientRole.Text);
Set(varClientRecipientEmail, s07_txtClientEmail.Text);
Set(varSentClientDate, Coalesce(varLcSentClientAt, ""));
Set(varDecisionDate, Coalesce(varLcDecisionAt, ""));
Set(varDecisionNotes, s07_txtDecisionNotes.Text);
${stripSemi(fxSaveCurrentProjectToDataverse())};
${stripSemi(fxRefreshFunnelSummary())};
Set(varStatus, "Fluxo comercial (" & Coalesce(varLcStage, "Em Estimativa") & ") salvo em atos_detalhesproposta no Dataverse.")`;

    const conversionKpiFx = `Text(
    If(
        CountRows(Filter(colPortfolioLive, Stage = "Go" || Stage = "No-Go")) = 0,
        0,
        Round(
            (CountRows(Filter(colPortfolioLive, Stage = "Go")) / CountRows(Filter(colPortfolioLive, Stage = "Go" || Stage = "No-Go"))) * 100,
            1
        )
    ),
    "0.0"
) & "%"`;

    const funnelRowStageFillFx = `Switch(
    ThisItem.Stage,
    "Go", RGBA(16, 124, 65, 1),
    "No-Go", RGBA(180, 35, 24, 1),
    "Enviada ao Cliente", RGBA(0, 118, 168, 1),
    "Em Revisão SDM", RGBA(127, 53, 253, 1),
    RGBA(90, 23, 154, 1)
)`;

    const funnelBarWidthFx = `Max(8, Round(420 * ThisItem.StageValue / Max(1, varFunnelMaxStageValue), 0))`;

    const kpiRowYaml = [
        renderFunnelKpiCard(
            "s07_kpiTotal",
            234,
            270,
            "Total na Carteira",
            `CountRows(colPortfolioLive) & " orçamento(s)"`,
            `"R$ " & Text(Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0), "#,##0.00", "pt-BR") & " • " & Text(Coalesce(Sum(colPortfolioLive, AverageHours), 0), "0.0") & "h"`,
            "RGBA(90, 23, 154, 1)"
        ),
        renderFunnelKpiCard(
            "s07_kpiWaiting",
            516,
            270,
            "Aguardando Cliente",
            `CountRows(Filter(colPortfolioLive, Stage = "Enviada ao Cliente")) & " proposta(s)"`,
            `"R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Enviada ao Cliente"), EstimatedPrice), 0), "#,##0.00", "pt-BR")`,
            "RGBA(0, 118, 168, 1)"
        ),
        renderFunnelKpiCard(
            "s07_kpiGo",
            798,
            270,
            "Aprovados em GO",
            `CountRows(Filter(colPortfolioLive, Stage = "Go")) & " aprovado(s)"`,
            `"R$ " & Text(Coalesce(Sum(Filter(colPortfolioLive, Stage = "Go"), EstimatedPrice), 0), "#,##0.00", "pt-BR")`,
            "RGBA(16, 124, 65, 1)"
        ),
        renderFunnelKpiCard(
            "s07_kpiConv",
            1080,
            272,
            "Taxa de Conversão GO %",
            conversionKpiFx,
            `CountRows(Filter(colPortfolioLive, Stage = "Go")) & " Go • " & CountRows(Filter(colPortfolioLive, Stage = "No-Go")) & " No-Go"`,
            "RGBA(127, 53, 253, 1)"
        )
    ].join("\n\n");

    const bodyYaml = `    s07_cntFlowCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =282
        Width: =1118
        X: =234
        Y: =118

        s07_rectFlowHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =1118
            X: =0
            Y: =0

        s07_lblFlowTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =9
            Text: ="Governança Comercial do Orçamento Ativo (SDM • Cliente • Go / No-Go)"
            Width: =780
            X: =14
            Y: =0

        s07_btnSaveLifecycle As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveLifecycleFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =8
            Text: ="Salvar Fluxo no Dataverse"
            Width: =236
            X: =868
            Y: =4

${steppersYaml}

        s07_lblEstStartCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="Início da Estimativa"
            Width: =176
            X: =14
            Y: =82

        s07_dpEstStart As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =If(!IsBlank(Trim(varEstStartDate)), IfError(DateValue(varEstStartDate), Today()), Today())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varEstStartDate, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =8.5
            Width: =176
            X: =14
            Y: =100

        s07_lblSdmCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="SDM Responsável"
            Width: =320
            X: =204
            Y: =82

        s07_txtSdmName As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varSdmName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Nome do Service Delivery Manager..."
            OnChange: =Set(varSdmName, Self.Text)
            Size: =8.5
            Width: =320
            X: =204
            Y: =100

        s07_lblSentSdmCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: =If(IsBlank(Trim(varLcSentSdmAt)), "Envio p/ SDM (pendente)", "Envio p/ SDM (" & varLcSentSdmAt & ")")
            Width: =272
            X: =538
            Y: =82

        s07_dpSentSdm As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =If(!IsBlank(Trim(varLcSentSdmAt)), IfError(DateValue(varLcSentSdmAt), Blank()), Blank())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varLcSentSdmAt, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varSentSdmDate, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =8.5
            Width: =208
            X: =538
            Y: =100

        s07_btnClearSentSdm As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            OnSelect: =Set(varLcSentSdmAt, ""); Set(varSentSdmDate, ""); Reset(s07_dpSentSdm)
            Size: =7.5
            Text: ="Limpar"
            Width: =60
            X: =750
            Y: =100

        s07_lblSentClientCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: =If(IsBlank(Trim(varLcSentClientAt)), "Envio ao Cliente (pendente)", "Envio Cliente (" & varLcSentClientAt & ")")
            Width: =280
            X: =824
            Y: =82

        s07_dpSentClient As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =If(!IsBlank(Trim(varLcSentClientAt)), IfError(DateValue(varLcSentClientAt), Blank()), Blank())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varLcSentClientAt, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varSentClientDate, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =8.5
            Width: =216
            X: =824
            Y: =100

        s07_btnClearSentClient As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            OnSelect: =Set(varLcSentClientAt, ""); Set(varSentClientDate, ""); Reset(s07_dpSentClient)
            Size: =7.5
            Text: ="Limpar"
            Width: =60
            X: =1044
            Y: =100

        s07_lblClientNameCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="Quem recebe no Cliente"
            Width: =356
            X: =14
            Y: =138

        s07_txtClientName As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Nome do destinatário no cliente..."
            OnChange: =Set(varClientRecipientName, Self.Text)
            Size: =8.5
            Width: =356
            X: =14
            Y: =156

        s07_lblClientRoleCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="Cargo do Destinatário"
            Width: =340
            X: =384
            Y: =138

        s07_txtClientRole As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientRole
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Ex.: Gerente de CRM / Diretor de TI"
            OnChange: =Set(varClientRecipientRole, Self.Text)
            Size: =8.5
            Width: =340
            X: =384
            Y: =156

        s07_lblClientEmailCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="E-mail no Cliente"
            Width: =366
            X: =738
            Y: =138

        s07_txtClientEmail As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varClientRecipientEmail
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="destinatario@cliente.com.br"
            OnChange: =Set(varClientRecipientEmail, Self.Text)
            Size: =8.5
            Width: =366
            X: =738
            Y: =156

        s07_lblDecisionCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: =If(IsBlank(Trim(varLcDecisionAt)), "Data da Decisão (pendente)", "Decisão (" & varLcDecisionAt & ")")
            Width: =260
            X: =14
            Y: =196

        s07_dpDecision As datepicker:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            DefaultDate: =If(!IsBlank(Trim(varLcDecisionAt)), IfError(DateValue(varLcDecisionAt), Blank()), Blank())
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            InputTextPlaceholder: ="Pendente"
            OnChange: =If(!IsBlank(Self.SelectedDate), Set(varLcDecisionAt, Text(Self.SelectedDate, "yyyy-mm-dd")); Set(varDecisionDate, Text(Self.SelectedDate, "yyyy-mm-dd")))
            Size: =8.5
            Width: =196
            X: =14
            Y: =214

        s07_btnClearDecision As button:
            BorderColor: =RGBA(214, 198, 245, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(246, 242, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =30
            OnSelect: =Set(varLcDecisionAt, ""); Set(varDecisionDate, ""); Reset(s07_dpDecision)
            Size: =7.5
            Text: ="Limpar"
            Width: =60
            X: =214
            Y: =214

        s07_lblDecisionNotesCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =16
            Size: =7.5
            Text: ="Observações da Decisão Go / No-Go"
            Width: =816
            X: =288
            Y: =196

        s07_txtDecisionNotes As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varDecisionNotes
            Fill: =RGBA(251, 250, 253, 1)
            Height: =58
            HintText: ="Registre motivos do Go/No-Go, condições de aceite ou próximos passos..."
            Mode: =TextMode.MultiLine
            OnChange: =Set(varDecisionNotes, Self.Text)
            Size: =8.5
            Width: =816
            X: =288
            Y: =214

${kpiRowYaml}

    s07_cntFunnelCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =278
        Width: =1118
        X: =234
        Y: =478

        s07_rectFunnelHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =34
            Width: =1118
            X: =0
            Y: =0

        s07_lblFunColStage As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="ETAPA DO FUNIL"
            Width: =184
            X: =12
            Y: =0

        s07_lblFunColQty As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="QTD ORÇAMENTOS"
            Width: =118
            X: =204
            Y: =0

        s07_lblFunColHrs As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="HORAS MÉDIAS"
            Width: =114
            X: =330
            Y: =0

        s07_lblFunColVal As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="VALOR TOTAL (R$)"
            Width: =142
            X: =452
            Y: =0

        s07_lblFunColPct As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="% CARTEIRA"
            Width: =74
            X: =600
            Y: =0

        s07_lblFunColBar As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            Size: =8
            Text: ="VOLUME PROPORCIONAL POR ETAPA (420px)"
            Width: =420
            X: =686
            Y: =0

        s07_galFunnel As gallery.galleryVertical:
            Height: =242
            Items: =colFunnelStages
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.Stage = varLcStage, RGBA(246, 242, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =46
            Width: =1118
            X: =0
            Y: =34

            s07_rectFunRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1118
                X: =0
                Y: =45

            s07_btnFunStageBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
${yamlProp("Fill", funnelRowStageFillFx, 16)}
                FontWeight: =FontWeight.Bold
                Height: =26
                RadiusBottomLeft: =13
                RadiusBottomRight: =13
                RadiusTopLeft: =13
                RadiusTopRight: =13
                Size: =8
                Text: =ThisItem.Stage
                Width: =176
                X: =12
                Y: =10

            s07_lblFunRowQty As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =9
                Text: =Text(ThisItem.StageCount)
                Width: =118
                X: =204
                Y: =6

            s07_lblFunRowHrs As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =34
                Size: =8.5
                Text: =Text(ThisItem.StageHours, "0.0") & " h"
                Width: =114
                X: =330
                Y: =6

            s07_lblFunRowVal As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
${yamlProp("Text", '"R$ " & Text(ThisItem.StageValue, "#,##0.00", "pt-BR")', 16)}
                Width: =142
                X: =452
                Y: =6

            s07_lblFunRowPct As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
                Text: =Text(ThisItem.SharePct, "0.0") & "%"
                Width: =74
                X: =600
                Y: =6

            s07_cntFunnelTrack As groupContainer.manualLayoutContainer:
                LayoutDirection: =LayoutDirection.Horizontal
                LayoutMode: =LayoutMode.Manual
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(246, 242, 255, 1)
                Height: =24
                Width: =420
                X: =686
                Y: =11

                s07_btnFunnelBar As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =DisplayMode.View
${yamlProp("Fill", funnelRowStageFillFx, 20)}
                    Height: =18
                    RadiusBottomLeft: =9
                    RadiusBottomRight: =9
                    RadiusTopLeft: =9
                    RadiusTopRight: =9
                    Text: =""
${yamlProp("Width", funnelBarWidthFx, 20)}
                    X: =0
                    Y: =2`;

    const extraResetFx = [
        "Set(varLcStage, Coalesce(varStage, \"Em Estimativa\"));",
        "Set(varLcSentSdmAt, Coalesce(varSentSdmDate, \"\"));",
        "Set(varLcSentClientAt, Coalesce(varSentClientDate, \"\"));",
        "Set(varLcDecisionAt, Coalesce(varDecisionDate, \"\"));",
        "Reset(s07_dpEstStart);",
        "Reset(s07_txtSdmName);",
        "Reset(s07_dpSentSdm);",
        "Reset(s07_txtClientName);",
        "Reset(s07_txtClientRole);",
        "Reset(s07_txtClientEmail);",
        "Reset(s07_dpSentClient);",
        "Reset(s07_dpDecision);",
        "Reset(s07_txtDecisionNotes);"
    ].join("\n");

    return renderShell("s07", 7, {
        screenName: "ScrLifecycle",
        bodyYaml,
        extraResetFx,
        extraOnVisibleFx: stripSemi(fxRefreshFunnelSummary())
    });
}

module.exports = {
    buildScrLifecycle
};
