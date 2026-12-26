"use strict";

/**
 * Tela 05 Propostas (ScrProposals) — 100% Nativa conectada ao Microsoft Dataverse.
 *
 * Controles nativos:
 *   - 3 subabas de seções ("OBJ_ESC", "FORA_PREM", "RESP_ENT_RIS_PAG")
 *   - 9 editores TextMode.MultiLine (Objective, Scope, OutOfScope, Assumptions,
 *     Responsibilities, Deliverables, Risks, PaymentTerms, BillingMilestones)
 *   - s05_txtValidityDays + s05_txtEstimatedDuration
 *   - "Salvar Textos da Proposta no Dataverse" (preserva CustomActivities, CustomProfiles,
 *     ProfessionalProfiles, ActivityAssignments, Taxes, Lifecycle, cachedSummary e ProposalDetails)
 *   - "Abrir Exportador Word Oficial (.docx)" + galeria comercial nativa s05_galCommercialSummary
 */

const { DOCX_EXPORT_BRIDGE_URL, yamlProp } = require("./constants");
const { renderShell } = require("./shell");
const { fxSaveCurrentProjectToDataverse } = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function renderProposalTabButton(name, x, width, code, labelText) {
    return `        ${name} As button:
            BorderColor: =If(varProposalTab = "${code}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varProposalTab = "${code}", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varProposalTab = "${code}", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varProposalTab, "${code}")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="${labelText}"
            Width: =${width}
            X: =${x}
            Y: =8`;
}

function renderMultilineEditor(ctrlName, varName, hintText, x, y, width, height) {
    return `        ${ctrlName} As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =${varName}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =${height}
            HintText: ="${hintText}"
            Mode: =TextMode.MultiLine
            OnChange: =Set(${varName}, Self.Text)
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =${width}
            X: =${x}
            Y: =${y}`;
}

function buildScrProposals() {
    const saveProposalFx = `If(!IsBlank(Trim(s05_txtValidityDays.Text)), Set(varValidityDays, Value(Trim(s05_txtValidityDays.Text))));
Set(varEstimatedDuration, s05_txtEstimatedDuration.Text);
Set(varObjective, s05_txtObjective.Text);
Set(varScope, s05_txtScope.Text);
Set(varOutOfScope, s05_txtOutOfScope.Text);
Set(varAssumptions, s05_txtAssumptions.Text);
Set(varResponsibilities, s05_txtResponsibilities.Text);
Set(varDeliverables, s05_txtDeliverables.Text);
Set(varRisks, s05_txtRisks.Text);
Set(varPaymentTerms, s05_txtPaymentTerms.Text);
Set(varBillingMilestones, s05_txtBillingMilestones.Text);
${stripSemi(fxSaveCurrentProjectToDataverse())};
Set(varStatus, "Textos executivos e condições comerciais da proposta salvos no Microsoft Dataverse.")`;

    const exportTechDocxFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Técnica (.docx)."),
    ${stripSemi(saveProposalFx)};
    Set(varStatus, "Gerando Proposta Técnica (.docx) no modelo oficial Semantix...");
    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=tech&projectId=" & Lower(Text(varCurrentProjectId))))
)`;

    const exportCommDocxFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Comercial (.docx)."),
    ${stripSemi(saveProposalFx)};
    Set(varStatus, "Gerando Proposta Comercial (.docx) no modelo oficial Semantix...");
    Launch("${DOCX_EXPORT_BRIDGE_URL}?data=" & EncodeUrl("mode=comm&projectId=" & Lower(Text(varCurrentProjectId))))
)`;

    const commercialSummaryItemsFx = `Table(
    {
        Metric: "Código & Etapa",
        Detail: If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)) & " • " & Coalesce(varStage, "Em Estimativa"),
        Highlight: false
    },
    {
        Metric: "Escopo Fit-Gap",
        Detail: CountRows(colProjReqs) & " RQs • " & CountRows(colProjItems) & " itens",
        Highlight: false
    },
    {
        Metric: "Cenário Otimista",
        Detail: Text(Coalesce(varOptRoundedHours, 0), "0.0") & " h • R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR"),
        Highlight: false
    },
    {
        Metric: "Cenário Médio",
        Detail: Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h • R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR"),
        Highlight: true
    },
    {
        Metric: "Cenário Pessimista",
        Detail: Text(Coalesce(varPessRoundedHours, 0), "0.0") & " h • R$ " & Text(Coalesce(varPessEstimatedPrice, 0), "#,##0.00", "pt-BR"),
        Highlight: false
    },
    {
        Metric: "Custo Ajustado (Média)",
        Detail: "R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR"),
        Highlight: false
    },
    {
        Metric: "Margem / Seg. / Adic.",
        Detail: Text(Round(varMarginPct, 1)) & "% / " & Text(Round(varSafetyPct, 1)) & "% / " & Text(Round(varAdditionalPct, 1)) & "%",
        Highlight: false
    },
    {
        Metric: "Tributos Gross-Up",
        Detail: Text(Round(varTaxPct, 2)) & "%",
        Highlight: false
    },
    {
        Metric: "Validade & Prazo",
        Detail: Text(Coalesce(varValidityDays, 30)) & " dias" & If(!IsBlank(Trim(varEstimatedDuration)), " • " & Trim(varEstimatedDuration), ""),
        Highlight: false
    }
)`;

    const subtabButtons = [
        renderProposalTabButton("s05_btnTabObjEsc", 12, 206, "OBJ_ESC", "1. Objetivo & Escopo"),
        renderProposalTabButton("s05_btnTabForaPrem", 226, 236, "FORA_PREM", "2. Fora do Escopo & Premissas"),
        renderProposalTabButton("s05_btnTabRespEnt", 470, 314, "RESP_ENT_RIS_PAG", "3. Resp., Entregas, Riscos & Pagto.")
    ].join("\n\n");

    const bodyYaml = `    s05_cntToolbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =88
        Width: =1118
        X: =234
        Y: =118

${subtabButtons}

        s05_btnSaveProposal As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveProposalFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Salvar Textos da Proposta no Dataverse"
            Width: =312
            X: =794
            Y: =7

        s05_lblValidityCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =24
            Size: =8
            Text: ="Validade (dias):"
            Width: =98
            X: =12
            Y: =52

        s05_txtValidityDays As text:
            Align: =Align.Right
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Text(Coalesce(varValidityDays, 30))
            Fill: =RGBA(251, 250, 253, 1)
            Format: =TextFormat.Number
            Height: =30
            OnChange: =If(!IsBlank(Trim(Self.Text)), Set(varValidityDays, Value(Trim(Self.Text))))
            Size: =9
            Width: =86
            X: =112
            Y: =49

        s05_lblDurationCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =24
            Size: =8
            Text: ="Prazo Estimado:"
            Width: =104
            X: =214
            Y: =52

        s05_txtEstimatedDuration As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varEstimatedDuration
            Fill: =RGBA(251, 250, 253, 1)
            Height: =30
            HintText: ="Ex.: 12 semanas / 3 meses"
            OnChange: =Set(varEstimatedDuration, Self.Text)
            Size: =9
            Width: =460
            X: =324
            Y: =49

        s05_btnExportTechDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportTechDocxFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Exportar Técnica (.docx)"
            Width: =152
            X: =794
            Y: =48

        s05_btnExportCommDocx As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", exportCommDocxFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8
            Text: ="Exportar Comercial (.docx)"
            Width: =152
            X: =954
            Y: =48

    s05_cntCommercialCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =542
        Width: =358
        X: =994
        Y: =214

        s05_rectCommHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =36
            Width: =358
            X: =0
            Y: =0

        s05_lblCommTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            Size: =9
            Text: ="Quadro Comercial Semantix"
            Width: =334
            X: =12
            Y: =0

        s05_galCommercialSummary As gallery.galleryVertical:
            Height: =504
${yamlProp("Items", commercialSummaryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.Highlight, RGBA(242, 235, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =54
            Width: =358
            X: =0
            Y: =36

            s05_rectCommSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =358
                X: =0
                Y: =53

            s05_lblCommMetric As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.5
                Text: =ThisItem.Metric
                Width: =334
                X: =12
                Y: =6

            s05_lblCommDetail As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =If(ThisItem.Highlight, FontWeight.Bold, FontWeight.Semibold)
                Height: =24
                Size: =9
                Text: =ThisItem.Detail
                Width: =334
                X: =12
                Y: =25

    s05_cntSecObjEsc As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =542
        Visible: =varProposalTab = "OBJ_ESC"
        Width: =748
        X: =234
        Y: =214

        s05_lblobjectivecap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.5
            Text: ="1. Objetivo Executivo (Dynamics 365 & Power Platform)"
            Width: =720
            X: =14
            Y: =8

${renderMultilineEditor("s05_txtObjective", "varObjective", "Descreva o objetivo estratégico da implementação Microsoft Dynamics 365 & Power Platform...", 14, 30, 720, 232)}

        s05_lblscopecap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.5
            Text: ="2. Escopo Contemplado"
            Width: =720
            X: =14
            Y: =272

${renderMultilineEditor("s05_txtScope", "varScope", "Detalhe os módulos Dynamics 365, entidades Dataverse, fluxos Power Automate e apps contemplados...", 14, 294, 720, 234)}

    s05_cntSecForaPrem As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =542
        Visible: =varProposalTab = "FORA_PREM"
        Width: =748
        X: =234
        Y: =214

        s05_lbloutofscopecap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.5
            Text: ="3. Fora do Escopo (Sistemas Legados Externos / Itens Não Contemplados)"
            Width: =720
            X: =14
            Y: =8

${renderMultilineEditor("s05_txtOutOfScope", "varOutOfScope", "Liste integrações externas, migrações legadas ou licenças não incluídas nesta proposta...", 14, 30, 720, 232)}

        s05_lblassumptionscap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.5
            Text: ="4. Premissas Técnicas e Organizacionais"
            Width: =720
            X: =14
            Y: =272

${renderMultilineEditor("s05_txtAssumptions", "varAssumptions", "Registre as premissas de ambientes, acessos, licenciamento Power Platform e disponibilidade do cliente...", 14, 294, 720, 234)}

    s05_cntSecRespEnt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =542
        Visible: =varProposalTab = "RESP_ENT_RIS_PAG"
        Width: =748
        X: =234
        Y: =214

        s05_lblrespcap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="5. Matriz de Responsabilidades"
            Width: =352
            X: =14
            Y: =8

${renderMultilineEditor("s05_txtResponsibilities", "varResponsibilities", "Responsabilidades Semantix e Cliente...", 14, 28, 352, 146)}

        s05_lbldelivcap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="6. Entregáveis Oficiais"
            Width: =352
            X: =382
            Y: =8

${renderMultilineEditor("s05_txtDeliverables", "varDeliverables", "Artefatos, soluções Dataverse e documentação...", 382, 28, 352, 146)}

        s05_lblriskscap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="7. Riscos e Mitigações"
            Width: =352
            X: =14
            Y: =182

${renderMultilineEditor("s05_txtRisks", "varRisks", "Riscos mapeados e planos de mitigação...", 14, 202, 352, 146)}

        s05_lblpaycap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="8. Condições de Pagamento"
            Width: =352
            X: =382
            Y: =182

${renderMultilineEditor("s05_txtPaymentTerms", "varPaymentTerms", "Faturamento, impostos, reajuste e condições comerciais...", 382, 202, 352, 146)}

        s05_lblmilestonescap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8
            Text: ="9. Marcos de Faturamento (Billing Milestones)"
            Width: =720
            X: =14
            Y: =356

${renderMultilineEditor("s05_txtBillingMilestones", "varBillingMilestones", "Descreva os percentuais e marcos de aceite/faturamento do projeto...", 14, 376, 720, 152)}`;

    const extraResetFx = [
        "Reset(s05_txtValidityDays);",
        "Reset(s05_txtEstimatedDuration);",
        "Reset(s05_txtObjective);",
        "Reset(s05_txtScope);",
        "Reset(s05_txtOutOfScope);",
        "Reset(s05_txtAssumptions);",
        "Reset(s05_txtResponsibilities);",
        "Reset(s05_txtDeliverables);",
        "Reset(s05_txtRisks);",
        "Reset(s05_txtPaymentTerms);",
        "Reset(s05_txtBillingMilestones);"
    ].join("\n");

    return renderShell("s05", 5, {
        screenName: "ScrProposals",
        bodyYaml,
        extraResetFx
    });
}

module.exports = {
    buildScrProposals
};
