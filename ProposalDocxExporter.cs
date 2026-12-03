using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;

namespace DynamicsFitGap;

public static class ProposalDocxExporter
{
    private static readonly XNamespace W =
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");
    private const string TemplateResourceName = "DynamicsFitGap.Templates.TechnicalProposalTemplate.docx";

    public static byte[] CreateTechnicalDocx(ProjectDocument project)
    {
        Estimator.ValidateProject(project);
        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        var schedule = ScheduleGenerator.Generate(project);
        var templateBytes = ReadTemplate();
        using var source = new MemoryStream(templateBytes);
        using var sourceArchive = new ZipArchive(source, ZipArchiveMode.Read);
        var documentEntry = sourceArchive.GetEntry("word/document.xml")
            ?? throw new InvalidOperationException("O modelo Word não contém word/document.xml.");
        var document = LoadXml(documentEntry);
        var body = document.Root?.Element(W + "body")
            ?? throw new InvalidOperationException("O modelo Word não contém o corpo do documento.");

        PopulateDocument(body, project, estimate, schedule);
        var documentXml = SerializeXml(document);
        var settingsEntry = sourceArchive.GetEntry("word/settings.xml");
        var settingsXml = settingsEntry is null
            ? null
            : SerializeXml(EnableFieldUpdates(LoadXml(settingsEntry)));

        using var output = new MemoryStream();
        using (var outputArchive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var entry in sourceArchive.Entries)
            {
                var target = outputArchive.CreateEntry(entry.FullName, CompressionLevel.Optimal);
                target.LastWriteTime = entry.LastWriteTime;
                using var targetStream = target.Open();
                if (entry.FullName.Equals("word/document.xml", StringComparison.OrdinalIgnoreCase))
                {
                    targetStream.Write(documentXml);
                }
                else if (entry.FullName.Equals("word/settings.xml", StringComparison.OrdinalIgnoreCase) &&
                         settingsXml is not null)
                {
                    targetStream.Write(settingsXml);
                }
                else
                {
                    using var entryStream = entry.Open();
                    entryStream.CopyTo(targetStream);
                }
            }
        }
        return output.ToArray();
    }

    private static byte[] ReadTemplate()
    {
        using var stream = typeof(ProposalDocxExporter).Assembly.GetManifestResourceStream(TemplateResourceName)
            ?? throw new InvalidOperationException("O modelo da proposta técnica não foi incluído na aplicação.");
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return buffer.ToArray();
    }

    private static void PopulateDocument(
        XElement body,
        ProjectDocument project,
        ScenarioResult estimate,
        ProjectSchedule schedule)
    {
        var coverTitle = FindParagraph(body, text =>
            text.Contains("AODXXXX.ANO", StringComparison.OrdinalIgnoreCase) &&
            text.Contains("Nome do Projeto", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(coverTitle, $"{project.ProposalCode} - {project.Name}".Trim(' ', '-'));

        var objectiveHeading = FindParagraph(body, text => text.Equals("Objetivo", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(NextTextParagraph(objectiveHeading), ProposalTemplates.Resolve(project, "Objective"));

        var solutionHeading = FindParagraph(body, text => text.Equals("Solução Técnica", StringComparison.OrdinalIgnoreCase));
        var objectiveBody = NextTextParagraph(objectiveHeading);
        var solutionBody = new XElement(objectiveBody);
        SetParagraphText(solutionBody, ProposalTemplates.Resolve(project, "Scope"));
        solutionHeading.AddAfterSelf(solutionBody);

        PopulateTechnicalDescription(body, project, estimate);
        var hoursTable = body.Elements(W + "tbl").FirstOrDefault()
            ?? throw new InvalidOperationException("O modelo Word não contém a tabela de distribuição de horas.");
        PopulateHoursTable(hoursTable, project, estimate);

        ReplaceBulletList(body, "Premissas e Considerações", "Matriz de Responsabilidades",
            Lines(ProposalTemplates.Resolve(project, "Assumptions")));
        ReplaceBulletList(body, "Responsabilidade do Cliente", "Responsabilidade Semantix",
            Lines(ProposalTemplates.Resolve(project, "Responsibilities")));
        ReplaceBulletList(body, "Riscos", "Prazo de Validade da Proposta",
            Lines(ProposalTemplates.Resolve(project, "Risks")));

        var client = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();
        var clientResponsibilitiesHeading = FindParagraph(body, text =>
            text.Equals("Responsabilidade do Cliente", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(clientResponsibilitiesHeading, $"Responsabilidade {client}");

        var macroSchedule = FindParagraph(body, text =>
            text.Equals("Cronograma Macro", StringComparison.OrdinalIgnoreCase));
        var deliverableLines = Lines(ProposalTemplates.Resolve(project, "Deliverables"));
        var macroTemplate = new XElement(macroSchedule);
        var deliverableAnchor = macroSchedule;
        if (deliverableLines.Count > 0)
        {
            SetParagraphText(macroSchedule, deliverableLines[0]);
            foreach (var line in deliverableLines.Skip(1))
            {
                var paragraph = new XElement(macroTemplate);
                SetParagraphText(paragraph, line);
                deliverableAnchor.AddAfterSelf(paragraph);
                deliverableAnchor = paragraph;
            }
        }

        var scheduleHeading = new XElement(macroTemplate);
        SetParagraphText(scheduleHeading, "Cronograma Macro");
        deliverableAnchor.AddAfterSelf(scheduleHeading);
        var scheduleTable = CreateScheduleTable(hoursTable, schedule);
        scheduleHeading.AddAfterSelf(scheduleTable);

        var validity = ProposalTemplates.ValidityDays(project);
        var validityParagraph = FindParagraph(body, text =>
            text.StartsWith("A presente Proposta é válida", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(validityParagraph, $"A presente Proposta é válida por {validity} dias.");

        var dateParagraph = FindParagraph(body, text => text.StartsWith("São Paulo,", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(dateParagraph, $"São Paulo, {DateTime.Today.ToString("d 'de' MMMM 'de' yyyy", PtBr)}.");

        var acceptanceParagraph = FindParagraph(body, text => text.Contains("Pela Semantix", StringComparison.Ordinal));
        SetParagraphText(acceptanceParagraph, $"Por {client}   Pela Semantix,");
    }

    private static void PopulateTechnicalDescription(
        XElement body,
        ProjectDocument project,
        ScenarioResult estimate)
    {
        var descriptionHeading = FindParagraph(body, text =>
            text.StartsWith("Descritivo Técnico", StringComparison.OrdinalIgnoreCase));
        var hoursHeading = FindParagraph(body, text =>
            text.Equals("Distribuição de Horas", StringComparison.OrdinalIgnoreCase));
        var headingParagraph = body.Elements(W + "p").FirstOrDefault(p =>
            ParagraphText(p).StartsWith("RQ-", StringComparison.OrdinalIgnoreCase))
            ?? NextTextParagraph(descriptionHeading);
        var detailParagraph = body.Elements(W + "p").FirstOrDefault(p =>
            p.Element(W + "pPr")?.Element(W + "pStyle")?.Attribute(W + "val")?.Value == "NormalWeb")
            ?? NextTextParagraph(headingParagraph);

        var children = body.Elements().ToList();
        var startIndex = children.IndexOf(descriptionHeading);
        var endIndex = children.IndexOf(hoursHeading);
        foreach (var element in children.Skip(startIndex + 1).Take(endIndex - startIndex - 1).ToList())
            element.Remove();

        var anchor = descriptionHeading;
        foreach (var requirement in project.Requirements)
        {
            var heading = new XElement(headingParagraph);
            SetParagraphText(heading, $"{requirement.Code}: {requirement.Name}");
            anchor.AddAfterSelf(heading);
            anchor = heading;

            var items = project.Items.Where(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase)).ToList();
            var contentLines = items.Select(x =>
                    string.Join(" — ", new[] { x.Description, x.PlatformOrFeature }.Where(value =>
                        !string.IsNullOrWhiteSpace(value))))
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .ToList();
            if (contentLines.Count == 0)
                contentLines.Add(requirement.Name);

            foreach (var activity in project.Settings.Activities)
            {
                var key = $"{requirement.Code}\0{activity.Name}";
                var hours = estimate.RequirementActivityHours.GetValueOrDefault(key);
                if (hours <= 0)
                    continue;
                var assignment = project.ActivityAssignments.FirstOrDefault(x =>
                    x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase) &&
                    x.ActivityName.Equals(activity.Name, StringComparison.OrdinalIgnoreCase));
                var profile = string.IsNullOrWhiteSpace(assignment?.ProfessionalProfile)
                    ? "A definir"
                    : assignment.ProfessionalProfile;
                contentLines.Add($"{activity.Name}: {FormatHours(hours)} — Perfil: {profile}");
            }

            foreach (var description in contentLines)
            {
                var detail = new XElement(detailParagraph);
                SetParagraphText(detail, description);
                anchor.AddAfterSelf(detail);
                anchor = detail;
            }
        }
    }

    private static void PopulateHoursTable(XElement table, ProjectDocument project, ScenarioResult estimate)
    {
        var rows = table.Elements(W + "tr").ToList();
        if (rows.Count < 3)
            throw new InvalidOperationException("A tabela de horas do modelo Word está incompleta.");

        var activityTemplate = new XElement(rows[1]);
        var safetyTemplate = new XElement(rows[^2]);
        var totalTemplate = new XElement(rows[^1]);
        foreach (var row in rows.Skip(1).ToList())
            row.Remove();

        var assignments = project.ActivityAssignments.ToDictionary(
            x => $"{x.RequirementCode}\0{x.ActivityName}", StringComparer.OrdinalIgnoreCase);
        foreach (var activity in project.Settings.Activities)
        {
            var groups = project.Requirements
                .Select(requirement =>
                {
                    var key = $"{requirement.Code}\0{activity.Name}";
                    var assignment = assignments.GetValueOrDefault(key);
                    return new
                    {
                        Profile = string.IsNullOrWhiteSpace(assignment?.ProfessionalProfile)
                            ? "A definir"
                            : assignment.ProfessionalProfile,
                        Hours = estimate.RequirementActivityHours.GetValueOrDefault(key)
                    };
                })
                .Where(x => x.Hours > 0)
                .GroupBy(x => x.Profile, StringComparer.CurrentCultureIgnoreCase)
                .OrderBy(x => x.Key, StringComparer.CurrentCultureIgnoreCase);

            foreach (var group in groups)
            {
                var row = new XElement(activityTemplate);
                SetRowCells(row, activity.Name, FormatHours(group.Sum(x => x.Hours)), group.Key, "A definir");
                table.Add(row);
            }
        }

        var safetyRow = new XElement(safetyTemplate);
        SetRowCells(safetyRow, "Coef. Segurança", FormatHours(estimate.SafetyHours), "Proporcional", "");
        table.Add(safetyRow);

        var totalRow = new XElement(totalTemplate);
        SetRowCells(totalRow, "TOTAL", FormatHours(estimate.RoundedTotalHours), "—", "—");
        table.Add(totalRow);
    }

    private static XElement CreateScheduleTable(XElement templateTable, ProjectSchedule schedule)
    {
        var table = new XElement(templateTable);
        var rows = table.Elements(W + "tr").ToList();
        var activityTemplate = new XElement(rows[1]);
        foreach (var row in rows.Skip(1).ToList())
            row.Remove();

        SetRowCells(rows[0], "RQ", "Atividade", "Início", "Término");
        foreach (var activity in schedule.Activities)
        {
            var row = new XElement(activityTemplate);
            SetRowCells(row, activity.RequirementCode, activity.ActivityName,
                activity.StartAt.ToString("dd/MM/yyyy", PtBr),
                activity.FinishAt.ToString("dd/MM/yyyy", PtBr));
            table.Add(row);
        }
        return table;
    }

    private static void ReplaceBulletList(
        XElement body,
        string startHeading,
        string endHeading,
        IReadOnlyList<string> values)
    {
        var start = FindParagraph(body, text => text.Equals(startHeading, StringComparison.OrdinalIgnoreCase));
        var end = FindParagraph(body, text => text.Equals(endHeading, StringComparison.OrdinalIgnoreCase));
        var children = body.Elements().ToList();
        var startIndex = children.IndexOf(start);
        var endIndex = children.IndexOf(end);
        var candidates = children.Skip(startIndex + 1).Take(endIndex - startIndex - 1)
            .OfType<XElement>()
            .Where(x => x.Name == W + "p" && !string.IsNullOrWhiteSpace(ParagraphText(x)))
            .ToList();
        var template = candidates.FirstOrDefault();
        foreach (var paragraph in candidates)
            paragraph.Remove();

        if (template is null || values.Count == 0)
            return;

        var anchor = start;
        foreach (var value in values)
        {
            var paragraph = new XElement(template);
            SetParagraphText(paragraph, $"•{value.Trim()}");
            anchor.AddAfterSelf(paragraph);
            anchor = paragraph;
        }
    }

    private static XDocument EnableFieldUpdates(XDocument settings)
    {
        var root = settings.Root
            ?? throw new InvalidOperationException("O arquivo de configurações do modelo Word está inválido.");
        root.Element(W + "updateFields")?.Remove();
        var update = new XElement(W + "updateFields", new XAttribute(W + "val", "true"));
        var shapeDefaults = root.Element(W + "hdrShapeDefaults");
        if (shapeDefaults is null)
            root.Add(update);
        else
            shapeDefaults.AddBeforeSelf(update);
        return settings;
    }

    private static XElement FindParagraph(XElement body, Func<string, bool> predicate) =>
        body.Elements(W + "p").FirstOrDefault(p => predicate(ParagraphText(p).Trim()))
        ?? throw new InvalidOperationException("Não foi possível localizar uma seção esperada no modelo Word.");

    private static XElement NextTextParagraph(XElement paragraph)
    {
        for (var next = paragraph.ElementsAfterSelf(W + "p").FirstOrDefault();
             next is not null;
             next = next.ElementsAfterSelf(W + "p").FirstOrDefault())
        {
            if (!string.IsNullOrWhiteSpace(ParagraphText(next)))
                return next;
        }
        throw new InvalidOperationException("O modelo Word não contém o parágrafo de conteúdo esperado.");
    }

    private static void SetRowCells(XElement row, params string[] values)
    {
        var cells = row.Elements(W + "tc").ToList();
        if (cells.Count != values.Length)
            throw new InvalidOperationException("A tabela do modelo Word possui uma estrutura inesperada.");
        for (var index = 0; index < cells.Count; index++)
        {
            var paragraph = cells[index].Elements(W + "p").FirstOrDefault()
                ?? throw new InvalidOperationException("Uma célula da tabela não contém parágrafo.");
            SetParagraphText(paragraph, values[index]);
            foreach (var extra in cells[index].Elements(W + "p").Skip(1).ToList())
                extra.Remove();
        }
    }

    private static void SetParagraphText(XElement paragraph, string value)
    {
        var run = paragraph.Descendants(W + "r").FirstOrDefault();
        if (run is null)
        {
            run = new XElement(W + "r");
            paragraph.Add(run);
        }

        foreach (var textElement in paragraph.Descendants(W + "t").ToList())
            textElement.Remove();
        foreach (var breakElement in paragraph.Descendants(W + "br").ToList())
            breakElement.Remove();

        var lines = (value ?? "").Replace("\r\n", "\n").Replace('\r', '\n').Split('\n');
        for (var index = 0; index < lines.Length; index++)
        {
            if (index > 0)
                run.Add(new XElement(W + "br"));
            run.Add(new XElement(W + "t",
                new XAttribute(XNamespace.Xml + "space", "preserve"),
                lines[index]));
        }
    }

    private static string ParagraphText(XElement paragraph) =>
        string.Concat(paragraph.Descendants(W + "t").Select(x => x.Value));

    private static List<string> Lines(string text) =>
        text.Split(["\r\n", "\n", "\r"], StringSplitOptions.RemoveEmptyEntries)
            .Select(x => x.Trim())
            .Where(x => x.Length > 0)
            .ToList();

    private static string FormatHours(decimal hours)
    {
        var minutes = decimal.ToInt32(decimal.Round(hours * 60, 0, MidpointRounding.AwayFromZero));
        return $"{minutes / 60:00}:{minutes % 60:00}";
    }

    private static XDocument LoadXml(ZipArchiveEntry entry)
    {
        using var stream = entry.Open();
        return XDocument.Load(stream, LoadOptions.PreserveWhitespace);
    }

    private static byte[] SerializeXml(XDocument document)
    {
        using var stream = new MemoryStream();
        using (var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false), leaveOpen: true))
            document.Save(writer, SaveOptions.DisableFormatting);
        return stream.ToArray();
    }
}
