using System.Globalization;
using System.Net;
using System.Text;

namespace DynamicsFitGap;

public static class ProposalExporter
{
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    public static string CreateTechnicalHtml(ProjectDocument project)
    {
        Estimator.ValidateProject(project);
        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        var schedule = ScheduleGenerator.Generate(project);
        var html = StartDocument($"Proposta Técnica - {project.ProposalCode}");
        html.Append(Cover(project, "PROPOSTA TÉCNICA"));
        html.Append(Section("1. Objetivo e solução", TextOrDefault(ProposalTemplates.Resolve(project, "Objective"))));
        html.Append(Section("2. Escopo", TextOrDefault(ProposalTemplates.Resolve(project, "Scope"))));

        html.Append("<h2>3. Requisitos e atividades</h2>");
        foreach (var requirement in project.Requirements)
        {
            html.Append("<h3>")
                .Append(E(requirement.Code))
                .Append(" — ")
                .Append(E(requirement.Name))
                .Append("</h3>");

            var items = project.Items.Where(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase)).ToList();
            if (items.Count > 0)
            {
                html.Append("<table><thead><tr><th>Detalhamento</th><th>Feature / tecnologia</th><th>Categoria</th><th>Complexidade</th></tr></thead><tbody>");
                foreach (var item in items)
                {
                    html.Append("<tr><td>").Append(E(item.Description))
                        .Append("</td><td>").Append(E(item.PlatformOrFeature))
                        .Append("</td><td>").Append(E(item.Category))
                        .Append("</td><td>").Append(E(item.Complexity)).Append("</td></tr>");
                }
                html.Append("</tbody></table>");
            }

            var requirementActivityHours = project.Settings.Activities.Sum(activity =>
                estimate.RequirementActivityHours.GetValueOrDefault($"{requirement.Code}\0{activity.Name}"));
            html.Append("<p><strong>Coeficiente de segurança do requisito:</strong> ")
                .Append(Percent(project.Settings.SafetyCoefficient))
                .Append(" (").Append(Hours(requirementActivityHours * project.Settings.SafetyCoefficient))
                .Append(" adicionais).</p>");
            html.Append("<table><thead><tr><th>Atividade</th><th>Perfil profissional</th><th>Horas médias</th></tr></thead><tbody>");
            foreach (var activity in project.Settings.Activities)
            {
                var assignment = FindAssignment(project, requirement.Code, activity.Name);
                var key = $"{requirement.Code}\0{activity.Name}";
                var hours = estimate.RequirementActivityHours.GetValueOrDefault(key);
                html.Append("<tr><td>").Append(E(activity.Name))
                    .Append("</td><td>").Append(E(assignment?.ProfessionalProfile ?? "A definir"))
                    .Append("</td><td class=\"number\">").Append(Hours(hours)).Append("</td></tr>");
            }
            html.Append("</tbody></table>");
        }

        html.Append(Section("4. Entregáveis", TextOrDefault(ProposalTemplates.Resolve(project, "Deliverables"))));
        html.Append(Section("5. Premissas", TextOrDefault(ProposalTemplates.Resolve(project, "Assumptions"))));
        html.Append(Section("6. Responsabilidades", TextOrDefault(ProposalTemplates.Resolve(project, "Responsibilities"))));
        html.Append(Section("7. Riscos e dependências", TextOrDefault(ProposalTemplates.Resolve(project, "Risks"))));
        html.Append(Section("8. Prazo estimado", TextOrDefault(ProposalTemplates.Resolve(project, "EstimatedDuration"))));
        html.Append("<h2>9. Cronograma preliminar</h2>");
        if (schedule.Activities.Count == 0)
        {
            html.Append("<p><em>Não há atividades com horas previstas para agendar.</em></p>");
        }
        else
        {
            var ganttPng = GanttChartView.RenderToPng(schedule);
            if (ganttPng.PngBytes.Length > 0)
            {
                html.Append("<div style=\"margin:12px 0 18px;\"><img alt=\"Cronograma Gantt\" style=\"max-width:100%;height:auto;border:1px solid #cbd5e1;\" src=\"data:image/png;base64,")
                    .Append(Convert.ToBase64String(ganttPng.PngBytes))
                    .Append("\"/></div>");
            }
            html.Append("<table><thead><tr><th>RQ</th><th>Atividade</th><th>Perfil</th><th>Horas</th><th>Início</th><th>Término</th></tr></thead><tbody>");
            foreach (var activity in schedule.Activities)
            {
                html.Append("<tr><td>").Append(E(activity.RequirementCode))
                    .Append("</td><td>").Append(E(activity.ActivityName))
                    .Append("</td><td>").Append(E(activity.ProfessionalProfile))
                    .Append("</td><td class=\"number\">").Append(Hours(activity.Hours))
                    .Append("</td><td>").Append(activity.StartAt.ToString("dd/MM/yyyy HH:mm", PtBr))
                    .Append("</td><td>").Append(activity.FinishAt.ToString("dd/MM/yyyy HH:mm", PtBr))
                    .Append("</td></tr>");
            }
            html.Append("</tbody></table>");
        }
        html.Append(Section("10. Validade", $"Esta proposta é válida por {ProposalTemplates.ValidityDays(project)} dias."));
        return FinishDocument(html);
    }

    public static string CreateCommercialHtml(ProjectDocument project)
    {
        Estimator.ValidateProject(project);
        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        var schedule = ScheduleGenerator.Generate(project);
        var safety = project.Settings.SafetyCoefficient;
        var additional = project.Settings.AdditionalChargePercent;
        var margin = project.Settings.MarginPercent;
        var tax = project.Settings.TaxPercent;
        var multiplierBeforeTax = (1 + safety) * (1 + additional) * (1 + margin);
        var priceBeforeTax = estimate.BaseCost * multiplierBeforeTax;
        var taxAmount = estimate.EstimatedPrice - priceBeforeTax;
        var html = StartDocument($"Proposta Comercial - {project.ProposalCode}");
        html.Append(Cover(project, "PROPOSTA COMERCIAL"));
        html.Append("<h2>1. Resumo financeiro</h2><table><tbody>");
        AddRow(html, "Horas estimadas (média)", Hours(estimate.SubtotalHours));
        AddRow(html, "Coeficiente de segurança", Percent(safety));
        AddRow(html, "Horas de segurança", Hours(estimate.SafetyHours));
        AddRow(html, "Margem", Percent(margin));
        AddRow(html, "Adicional", Percent(additional));
        AddRow(html, "Tributos", Percent(tax));
        AddRow(html, "Valor sem impostos", Money(priceBeforeTax));
        AddRow(html, "Valor dos impostos", Money(taxAmount));
        AddRow(html, "Valor total com impostos", Money(estimate.EstimatedPrice));
        AddRow(html, "Início previsto", schedule.StartAt.ToString("dd/MM/yyyy", PtBr));
        AddRow(html, "Conclusão prevista", schedule.FinishAt?.ToString("dd/MM/yyyy", PtBr) ?? "A definir");
        html.Append("</tbody></table>");

        html.Append("<h2>2. Composição por perfil profissional</h2><table><thead><tr>")
            .Append("<th>Perfil</th><th>Horas</th><th>Tarifa/hora</th><th>Custo base</th>")
            .Append("<th>Valor sem impostos</th><th>Impostos</th><th>Valor com impostos</th>")
            .Append("</tr></thead><tbody>");
        var profiles = project.Settings.ProfessionalProfiles.ToDictionary(x => x.Name, StringComparer.OrdinalIgnoreCase);
        foreach (var entry in estimate.ProfileHours.OrderBy(x => x.Key, StringComparer.CurrentCultureIgnoreCase))
        {
            var baseCost = estimate.ProfileCosts.GetValueOrDefault(entry.Key);
            var amountBeforeTax = baseCost * multiplierBeforeTax;
            var amountWithTax = tax < 1 ? amountBeforeTax / (1 - tax) : 0;
            var taxForProfile = amountWithTax - amountBeforeTax;
            var rate = entry.Value == 0 ? 0 : baseCost / entry.Value;
            if (profiles.TryGetValue(entry.Key, out var profile))
                rate = profile.HourlyRate;
            html.Append("<tr><td>").Append(E(entry.Key))
                .Append("</td><td class=\"number\">").Append(Hours(entry.Value))
                .Append("</td><td class=\"number\">").Append(Money(rate))
                .Append("</td><td class=\"number\">").Append(Money(baseCost))
                .Append("</td><td class=\"number\">").Append(Money(amountBeforeTax))
                .Append("</td><td class=\"number\">").Append(Money(taxForProfile))
                .Append("</td><td class=\"number\">").Append(Money(amountWithTax)).Append("</td></tr>");
        }
        html.Append("</tbody></table>");

        html.Append("<h2>3. Tributos considerados</h2><table><thead><tr><th>Imposto</th><th>Alíquota</th></tr></thead><tbody>");
        foreach (var taxParameter in project.Settings.Taxes)
        {
            html.Append("<tr><td>").Append(E(taxParameter.Name))
                .Append("</td><td class=\"number\">").Append(Percent(taxParameter.Percent)).Append("</td></tr>");
        }
        html.Append("</tbody></table>");
        html.Append(Section("4. Faturamento e parcelas", TextOrDefault(ProposalTemplates.Resolve(project, "BillingMilestones"))));
        html.Append(Section("5. Condições de pagamento", TextOrDefault(ProposalTemplates.Resolve(project, "PaymentTerms"))));
        html.Append(Section("6. Prazo e validade", TextOrDefault(ProposalTemplates.Resolve(project, "EstimatedDuration")) +
            $"<br>Validade da proposta: {ProposalTemplates.ValidityDays(project)} dias."));
        html.Append(Section("7. Premissas comerciais", "Os valores consideram os impostos, adicional, margem e coeficiente de segurança informados nos parâmetros desta estimativa."));
        return FinishDocument(html);
    }

    private static RequirementActivityAssignment? FindAssignment(
        ProjectDocument project,
        string requirementCode,
        string activityName) =>
        project.ActivityAssignments.FirstOrDefault(x =>
            x.RequirementCode.Equals(requirementCode, StringComparison.OrdinalIgnoreCase) &&
            x.ActivityName.Equals(activityName, StringComparison.OrdinalIgnoreCase));

    private static StringBuilder StartDocument(string title)
    {
        var html = new StringBuilder();
        html.Append("<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\">")
            .Append("<title>").Append(E(title)).Append("</title><style>")
            .Append("body{font:11pt 'Segoe UI',Arial,sans-serif;color:#243447;max-width:980px;margin:32px auto;line-height:1.45}")
            .Append("h1{font-size:25pt;color:#12243a;margin-bottom:8px}h2{font-size:16pt;color:#174e78;border-bottom:1px solid #ccd7e2;padding-bottom:5px;margin-top:28px}")
            .Append("h3{font-size:13pt;color:#245d86;margin-top:22px}table{width:100%;border-collapse:collapse;margin:12px 0 20px;font-size:10pt}")
            .Append("th,td{border:1px solid #cbd5df;padding:7px;text-align:left;vertical-align:top}th{background:#edf2f7}.number{text-align:right;white-space:nowrap}")
            .Append(".cover{border-bottom:4px solid #174e78;padding:35px 0;margin-bottom:30px}.meta{color:#5d6e80}.section-content{white-space:pre-wrap}")
            .Append("@media print{body{max-width:none;margin:15mm}h2,h3{break-after:avoid}tr{break-inside:avoid}table{break-inside:auto}}")
            .Append("</style></head><body>");
        return html;
    }

    private static string Cover(ProjectDocument project, string heading)
    {
        var html = new StringBuilder("<header class=\"cover\"><div class=\"meta\">");
        html.Append(E(project.ProposalCode)).Append("</div><h1>").Append(E(heading))
            .Append("</h1><div><strong>").Append(E(project.Name)).Append("</strong></div><div class=\"meta\">Cliente: ")
            .Append(E(project.Client)).Append("</div><div class=\"meta\">Emitida em ")
            .Append(DateTime.Now.ToString("dd/MM/yyyy", PtBr)).Append("</div></header>");
        return html.ToString();
    }

    private static string Section(string heading, string content) =>
        $"<h2>{E(heading)}</h2><div class=\"section-content\">{content}</div>";

    private static void AddRow(StringBuilder html, string label, string value) =>
        html.Append("<tr><th>").Append(E(label)).Append("</th><td class=\"number\">")
            .Append(E(value)).Append("</td></tr>");

    private static string TextOrDefault(string value) =>
        string.IsNullOrWhiteSpace(value) ? "<em>A definir</em>" : E(value).Replace("\r\n", "<br>").Replace("\n", "<br>");

    private static string FinishDocument(StringBuilder html) => html.Append("</body></html>").ToString();
    private static string E(string value) => WebUtility.HtmlEncode(value ?? "");
    private static string Hours(decimal value) => value.ToString("N1", PtBr) + " h";
    private static string Money(decimal value) => value.ToString("C2", PtBr);
    private static string Percent(decimal value) => (value * 100).ToString("N2", PtBr) + "%";
}
