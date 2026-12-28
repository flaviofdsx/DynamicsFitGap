"use strict";

/**
 * Etapa 3 do Workspace — Tela Textos da Proposta & Exportação Word (ScrProposals, prefixo "s05").
 *
 * Controles nativos em largura total (1326px):
 *   - renderWorkspaceShell("s05", 3, { ..., customSaveFx: saveProposalFx })
 *   - renderStep3SegmentedBar("s05", "PROPOSALS", saveAndExportTechFx, saveAndExportCommFx)
 *   - s05_cntToolbar (X=20, Y=164, Width=1326, Height=48): 3 pílulas de seção,
 *     s05_txtValidityDays, s05_txtEstimatedDuration e s05_btnSaveProposal ("Salvar Proposta")
 *   - Editores de seção (s05_cntSecObjEsc, s05_cntSecForaPrem, s05_cntSecRespEnt:
 *     X=20, Y=220, Width=924, Height=536)
 *   - s05_cntCommercialCard (X=958, Y=220, Width=388, Height=536 com s05_galCommercialSummary).
 */

const { fxBridgeUrlExpr, fxCanEditActiveProjectExpr, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell, renderStep3SegmentedBar } = require("./shell");
const {
    fxWithActionFeedback,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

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
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varProposalTab, "${code}")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =7.8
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
            DisplayMode: =If(${fxCanEditActiveProjectExpr()}, DisplayMode.Edit, DisplayMode.View)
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
    const canEditProjFx = fxCanEditActiveProjectExpr();
    const editBtnModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.Disabled)`;
    const editInputModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.View)`;
    const saveProposalCoreFx = `If(!IsBlank(Trim(s05_txtValidityDays.Text)), Set(varValidityDays, Value(Trim(s05_txtValidityDays.Text))));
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
If(
    !IsBlank(varCurrentProjectId),
    Set(varStatus, "Proposta salva com sucesso."),
    Set(varStatus, "Selecione ou crie um orçamento antes de salvar a proposta.")
)`;

    const saveProposalFx = fxWithActionFeedback(
        "\"Salvando textos da proposta...\"",
        "\"Proposta salva com sucesso!\"",
        saveProposalCoreFx
    );

    const saveAndExportTechFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Técnica (.docx)."),
    If(
        ${canEditProjFx},
        ${indentLines(stripSemi(saveProposalCoreFx), 8).trimStart()}
    );
    Set(varStatus, "Gerando Proposta Técnica (.docx) no modelo oficial Semantix...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=tech&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    const saveAndExportCommFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de exportar a Proposta Comercial (.docx)."),
    If(
        ${canEditProjFx},
        ${indentLines(stripSemi(saveProposalCoreFx), 8).trimStart()}
    );
    Set(varStatus, "Gerando Proposta Comercial (.docx) no modelo oficial Semantix...");
    Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=comm&projectId=" & Lower(Text(varCurrentProjectId))), {}, LaunchTarget.New)
)`;

    const autoDraftFx = `Set(varActionModalTitle, "Gerando rascunho executivo...");
Set(varActionModalDoneTitle, "Rascunho executivo gerado!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
Set(
    varObjective,
    "Esta proposta apresenta o planejamento técnico e executivo para implementação e evolução da iniciativa '" &
    If(IsBlank(Trim(varProjName)), "Transformação Digital CRM", Trim(varProjName)) &
    "'" &
    If(IsBlank(Trim(varClientName)), "", " junto à organização " & Trim(varClientName)) &
    ", utilizando as capacidades corporativas de Microsoft Dynamics 365 & Power Platform com foco em governança, escalabilidade, automação de processos e adoção pelas áreas de negócio."
);
Set(
    varScope,
    "Escopo funcional contemplado (" & Text(CountRows(colProjReqs)) & " requisito(s) e " & Text(CountRows(colProjItems)) & " item(ns) Fit-Gap mapeados em Dynamics 365 & Power Platform):" &
    Char(10) &
    If(
        CountRows(colProjReqs) > 0,
        Concat(
            Sort(colProjReqs, Ordem, SortOrder.Ascending),
            "• " & Coalesce('Código RQ', "RQ") & " — " & Coalesce(Título, "Requisito funcional"),
            Char(10)
        ),
        "• Requisitos funcionais em consolidação."
    ) &
    If(
        CountRows(colProjItems) > 0,
        Char(10) & Char(10) & "Resumo dos itens mapeados:" & Char(10) &
        Concat(
            colProjItems,
            "- [" & Coalesce(ReqCode, "RQ") & " | " & Coalesce(Platform, "Dynamics 365") & " • " & Coalesce(Category, "Configuração") & "] " & Coalesce(Title, "Item Fit-Gap"),
            Char(10)
        ),
        ""
    )
);
Set(
    varDeliverables,
    "1. Especificação funcional e desenho de arquitetura da solução em Dynamics 365 & Power Platform;" & Char(10) &
    "2. Configuração, parametrização e desenvolvimento dos " & Text(CountRows(colProjReqs)) & " requisito(s) de escopo (" & Text(CountRows(colProjItems)) & " entrega(s) mapeada(s));" & Char(10) &
    "3. Roteiros de testes integrados e acompanhamento de homologação assistida junto às áreas de negócio;" & Char(10) &
    "4. Pacote de implantação entre ambientes, documentação técnica/funcional e transferência de conhecimento."
);
Set(
    varAssumptions,
    "• Disponibilidade tempestiva dos ambientes de desenvolvimento, homologação e produção devidamente licenciados;" & Char(10) &
    "• Concessão de acessos técnicos e participação ativa dos pontos focais de negócio nas sessões de desenho e validação;" & Char(10) &
    "• Validação e aceite formal dos entregáveis dentro dos prazos previstos no cronograma do projeto (" & Text(Coalesce(varWorkHoursDay, 8)) & "h produtivas/dia)."
);
Set(
    varOutOfScope,
    "• Alterações, manutenções evolutivas ou reengenharia interna em sistemas legados externos fora da camada Microsoft Dynamics 365 & Power Platform;" & Char(10) &
    "• Aquisição de licenciamento de software, infraestrutura externa ou contratação de serviços de terceiros;" & Char(10) &
    "• Saneamento manual de bases históricas e itens não listados explicitamente nos requisitos desta proposta."
);
Reset(s05_txtObjective);
Reset(s05_txtScope);
Reset(s05_txtOutOfScope);
Reset(s05_txtAssumptions);
Reset(s05_txtDeliverables);
Set(varStatus, "Rascunho executivo gerado automaticamente a partir dos requisitos do escopo.");
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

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
        Detail: Text(Coalesce(varOptRoundedHours, 0), "0.0") & " h • " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varOptEstimatedPrice, 0), "#,##0.00", "pt-BR")),
        Highlight: false
    },
    {
        Metric: "Cenário Médio",
        Detail: Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h • " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")),
        Highlight: true
    },
    {
        Metric: "Cenário Pessimista",
        Detail: Text(Coalesce(varPessRoundedHours, 0), "0.0") & " h • " & If(varPrivacyMode, "R$ ••••••", "R$ " & Text(Coalesce(varPessEstimatedPrice, 0), "#,##0.00", "pt-BR")),
        Highlight: false
    },
    {
        Metric: "Custo Ajustado (Média)",
        Detail: If(varPrivacyMode, "[Oculto]", "R$ " & Text(Coalesce(varAvgAdjustedCost, 0), "#,##0.00", "pt-BR")),
        Highlight: false
    },
    {
        Metric: "Margem / Seg. / Adic.",
        Detail: If(varPrivacyMode, "[Oculto] / " & Text(Round(varSafetyPct, 1)) & "% / [Oculto]", Text(Round(varMarginPct, 1)) & "% / " & Text(Round(varSafetyPct, 1)) & "% / " & Text(Round(varAdditionalPct, 1)) & "%"),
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
        renderProposalTabButton("s05_btnTabObjEsc", 8, 152, "OBJ_ESC", "1. Objetivo & Escopo"),
        renderProposalTabButton("s05_btnTabForaPrem", 165, 194, "FORA_PREM", "2. Fora do Escopo & Premissas"),
        renderProposalTabButton("s05_btnTabRespEnt", 364, 226, "RESP_ENT_RIS_PAG", "3. Resp., Entregas, Riscos & Pagto.")
    ].join("\n\n");

    const bodyYaml = `${renderStep3SegmentedBar("s05", "PROPOSALS", saveAndExportTechFx, saveAndExportCommFx)}

    s05_cntToolbar As groupContainer.manualLayoutContainer:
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

${subtabButtons}

        s05_lblValidityCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =7.8
            Text: ="Validade (d):"
            Width: =74
            X: =598
            Y: =10

        s05_txtValidityDays As text:
            Align: =Align.Right
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Text(Coalesce(varValidityDays, 30))
            DisplayMode: =${editInputModeFx}
            Fill: =RGBA(251, 250, 253, 1)
            Format: =TextFormat.Number
            Height: =32
            OnChange: =If(!IsBlank(Trim(Self.Text)), Set(varValidityDays, Value(Trim(Self.Text))))
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8.5
            Width: =52
            X: =674
            Y: =8

        s05_lblDurationCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =28
            Size: =7.8
            Text: ="Prazo:"
            Width: =40
            X: =734
            Y: =10

        s05_txtEstimatedDuration As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varEstimatedDuration
            DisplayMode: =${editInputModeFx}
            Fill: =RGBA(251, 250, 253, 1)
            Height: =32
            HintText: ="Ex.: 12 semanas / 3 meses"
            OnChange: =Set(varEstimatedDuration, Self.Text)
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8.5
            Width: =178
            X: =776
            Y: =8

        s05_btnAutoDraft As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            DisplayMode: =${editBtnModeFx}
            Fill: =RGBA(127, 53, 253, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(127, 240, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", autoDraftFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Gerar Rascunho pelo Escopo"
            Width: =194
            X: =964
            Y: =7

        s05_btnSaveProposal As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            DisplayMode: =${editBtnModeFx}
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveProposalFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.8
            Text: ="Salvar Proposta"
            Width: =150
            X: =1166
            Y: =7

    s05_cntCommercialCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =536
        Width: =388
        X: =958
        Y: =220

        s05_rectCommHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =388
            X: =0
            Y: =0

        s05_lblCommTitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =9
            Text: ="Quadro Comercial Semantix"
            Width: =360
            X: =14
            Y: =0

        s05_galCommercialSummary As gallery.galleryVertical:
            Height: =498
${yamlProp("Items", commercialSummaryItemsFx, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.Highlight, RGBA(242, 235, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =54
            Width: =388
            X: =0
            Y: =38

            s05_rectCommSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =388
                X: =0
                Y: =53

            s05_lblCommMetric As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
                Text: =ThisItem.Metric
                Width: =360
                X: =14
                Y: =6

            s05_lblCommDetail As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =If(ThisItem.Highlight, FontWeight.Bold, FontWeight.Semibold)
                Height: =24
                Size: =9
                Text: =ThisItem.Detail
                Width: =360
                X: =14
                Y: =25

    s05_cntSecObjEsc As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =536
        Visible: =varProposalTab = "OBJ_ESC"
        Width: =924
        X: =20
        Y: =220

        s05_lblObjectiveCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.8
            Text: ="1. Objetivo Executivo (Dynamics 365 & Power Platform)"
            Width: =892
            X: =16
            Y: =10

${renderMultilineEditor("s05_txtObjective", "varObjective", "Descreva o objetivo estratégico da implementação Microsoft Dynamics 365 & Power Platform...", 16, 32, 892, 226)}

        s05_lblScopeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.8
            Text: ="2. Escopo Contemplado"
            Width: =892
            X: =16
            Y: =270

${renderMultilineEditor("s05_txtScope", "varScope", "Detalhe os módulos Dynamics 365, tabelas corporativas, fluxos Power Automate e aplicativos contemplados...", 16, 292, 892, 228)}

    s05_cntSecForaPrem As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =536
        Visible: =varProposalTab = "FORA_PREM"
        Width: =924
        X: =20
        Y: =220

        s05_lblOutOfScopeCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.8
            Text: ="3. Fora do Escopo (Sistemas Legados Externos / Itens Não Contemplados)"
            Width: =892
            X: =16
            Y: =10

${renderMultilineEditor("s05_txtOutOfScope", "varOutOfScope", "Liste integrações externas, migrações legadas ou licenças não incluídas nesta proposta...", 16, 32, 892, 226)}

        s05_lblAssumptionsCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =8.8
            Text: ="4. Premissas Técnicas e Organizacionais"
            Width: =892
            X: =16
            Y: =270

${renderMultilineEditor("s05_txtAssumptions", "varAssumptions", "Registre as premissas de ambientes, acessos, licenciamento Power Platform e disponibilidade da equipe cliente...", 16, 292, 892, 228)}

    s05_cntSecRespEnt As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =536
        Visible: =varProposalTab = "RESP_ENT_RIS_PAG"
        Width: =924
        X: =20
        Y: =220

        s05_lblRespCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="5. Matriz de Responsabilidades"
            Width: =438
            X: =16
            Y: =10

${renderMultilineEditor("s05_txtResponsibilities", "varResponsibilities", "Responsabilidades compartilhadas entre Semantix e Cliente...", 16, 30, 438, 144)}

        s05_lblDelivCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="6. Entregáveis Oficiais"
            Width: =438
            X: =470
            Y: =10

${renderMultilineEditor("s05_txtDeliverables", "varDeliverables", "Artefatos técnicos, soluções Power Platform, treinamentos e documentação...", 470, 30, 438, 144)}

        s05_lblRisksCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="7. Riscos e Mitigações"
            Width: =438
            X: =16
            Y: =182

${renderMultilineEditor("s05_txtRisks", "varRisks", "Riscos mapeados e planos de resposta/mitigação...", 16, 202, 438, 144)}

        s05_lblPayCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="8. Condições de Pagamento"
            Width: =438
            X: =470
            Y: =182

${renderMultilineEditor("s05_txtPaymentTerms", "varPaymentTerms", "Faturamento, impostos, reajuste anual e condições comerciais...", 470, 202, 438, 144)}

        s05_lblMilestonesCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="9. Marcos de Faturamento (Billing Milestones)"
            Width: =892
            X: =16
            Y: =354

${renderMultilineEditor("s05_txtBillingMilestones", "varBillingMilestones", "Descreva os percentuais e marcos de aceite e faturamento do projeto...", 16, 374, 892, 146)}`;

    const extraResetFx = [
        "Reset(s05_txtValidityDays)",
        "Reset(s05_txtEstimatedDuration)",
        "Reset(s05_txtObjective)",
        "Reset(s05_txtScope)",
        "Reset(s05_txtOutOfScope)",
        "Reset(s05_txtAssumptions)",
        "Reset(s05_txtResponsibilities)",
        "Reset(s05_txtDeliverables)",
        "Reset(s05_txtRisks)",
        "Reset(s05_txtPaymentTerms)",
        "Reset(s05_txtBillingMilestones)"
    ].join(";\n");

    return renderWorkspaceShell("s05", 3, {
        screenName: "ScrProposals",
        bodyYaml,
        extraResetFx,
        customSaveFx: saveProposalCoreFx
    });
}

module.exports = {
    buildScrProposals
};
