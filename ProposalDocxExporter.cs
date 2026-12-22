using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;

namespace DynamicsFitGap;

public static class ProposalDocxExporter
{
    private static readonly XNamespace W =
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    private static readonly XNamespace R =
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");
    private const string TemplateResourceName = "DynamicsFitGap.Templates.TechnicalProposalTemplate.docx";
    private const string GanttRelId = "rIdGantt";
    private const string GanttMediaEntryName = "word/media/gantt_schedule.png";
    private const string MacroRelId = "rIdMacro";
    private const string MacroMediaEntryName = "word/media/macro_schedule.png";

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

        var ganttPng = GanttChartView.RenderToPng(schedule);
        var macroPng = GanttChartView.RenderMacroToPng(project, schedule);
        PopulateDocument(body, project, estimate, ganttPng.Width, ganttPng.Height, macroPng.Width, macroPng.Height);
        var documentXml = SerializeXml(document);
        var settingsEntry = sourceArchive.GetEntry("word/settings.xml");
        var settingsXml = settingsEntry is null
            ? null
            : SerializeXml(EnableFieldUpdates(LoadXml(settingsEntry)));
        var relsEntry = sourceArchive.GetEntry("word/_rels/document.xml.rels");
        byte[]? relsXml = null;
        if (relsEntry is not null && (ganttPng.PngBytes.Length > 0 || macroPng.PngBytes.Length > 0))
        {
            var relsDoc = LoadXml(relsEntry);
            if (ganttPng.PngBytes.Length > 0)
                AddImageRelationship(relsDoc, GanttRelId, "media/gantt_schedule.png");
            if (macroPng.PngBytes.Length > 0)
                AddImageRelationship(relsDoc, MacroRelId, "media/macro_schedule.png");
            relsXml = SerializeXml(relsDoc);
        }

        using var output = new MemoryStream();
        using (var outputArchive = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var entry in sourceArchive.Entries)
            {
                if (entry.FullName.Equals(GanttMediaEntryName, StringComparison.OrdinalIgnoreCase) ||
                    entry.FullName.Equals(MacroMediaEntryName, StringComparison.OrdinalIgnoreCase))
                    continue;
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
                else if (entry.FullName.Equals("word/_rels/document.xml.rels", StringComparison.OrdinalIgnoreCase) &&
                         relsXml is not null)
                {
                    targetStream.Write(relsXml);
                }
                else
                {
                    using var entryStream = entry.Open();
                    entryStream.CopyTo(targetStream);
                }
            }

            if (ganttPng.PngBytes.Length > 0)
            {
                var mediaTarget = outputArchive.CreateEntry(GanttMediaEntryName, CompressionLevel.Optimal);
                using var mediaStream = mediaTarget.Open();
                mediaStream.Write(ganttPng.PngBytes);
            }

            if (macroPng.PngBytes.Length > 0)
            {
                var macroTarget = outputArchive.CreateEntry(MacroMediaEntryName, CompressionLevel.Optimal);
                using var macroStream = macroTarget.Open();
                macroStream.Write(macroPng.PngBytes);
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
        int ganttWidth,
        int ganttHeight,
        int macroWidth,
        int macroHeight)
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

        var hoursTable = body.Elements(W + "tbl").FirstOrDefault()
            ?? throw new InvalidOperationException("O modelo Word não contém a tabela de distribuição de horas.");
        PopulateTechnicalDescription(body, project, estimate);
        PopulateHoursTable(hoursTable, project, estimate);

        var client = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();
        ReplaceBulletList(body, "Fora do Escopo", "Premissas e Considerações",
            Lines(ProposalTemplates.Resolve(project, "OutOfScope")));
        ReplaceBulletList(body, "Premissas e Considerações", "Matriz de Responsabilidades",
            Lines(ProposalTemplates.Resolve(project, "Assumptions")));
        ReplaceBulletList(body, "Responsabilidade do Cliente", "Responsabilidade Semantix",
            Lines(ProposalTemplates.Resolve(project, "Responsibilities")));
        ReplaceBulletList(body, "Riscos", "Prazo de Validade da Proposta",
            Lines(ProposalTemplates.Resolve(project, "Risks")));

        var responsibilitiesMatrix = body.Elements(W + "tbl").Skip(1).FirstOrDefault(tbl =>
        {
            var firstRowText = string.Concat(tbl.Elements(W + "tr").FirstOrDefault()?.Descendants(W + "t").Select(t => t.Value) ?? []);
            return firstRowText.Contains("Semantix", StringComparison.OrdinalIgnoreCase);
        });
        if (responsibilitiesMatrix is not null)
        {
            var headerCells = responsibilitiesMatrix.Elements(W + "tr").First().Elements(W + "tc").ToList();
            if (headerCells.Count >= 3)
            {
                var clientHeaderParagraph = headerCells[2].Elements(W + "p").FirstOrDefault();
                if (clientHeaderParagraph is not null)
                    SetParagraphText(clientHeaderParagraph, client);
            }
        }

        var clientResponsibilitiesHeading = FindParagraph(body, text =>
            text.Equals("Responsabilidade do Cliente", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(clientResponsibilitiesHeading, $"Responsabilidade {client}");

        var macroSchedule = FindParagraph(body, text =>
            text.Equals("Cronograma Macro", StringComparison.OrdinalIgnoreCase));
        var risksHeading = FindParagraph(body, text =>
            text.Equals("Riscos", StringComparison.OrdinalIgnoreCase));
        var bodyChildren = body.Elements().ToList();
        var macroIndex = bodyChildren.IndexOf(macroSchedule);
        var risksIndex = bodyChildren.IndexOf(risksHeading);
        if (macroIndex >= 0 && risksIndex > macroIndex)
        {
            foreach (var staleNode in bodyChildren.Skip(macroIndex + 1).Take(risksIndex - macroIndex - 1).ToList())
                staleNode.Remove();
        }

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

        var ganttHeading = new XElement(macroTemplate);
        SetParagraphText(ganttHeading, "Cronograma de Atividades (Gantt)");
        deliverableAnchor.AddAfterSelf(ganttHeading);
        var scheduleAnchor = ganttHeading;
        if (ganttWidth > 0 && ganttHeight > 0)
        {
            var ganttParagraph = CreateGanttDrawingParagraph(GanttRelId, ganttWidth, ganttHeight, 901, "gantt_schedule.png");
            scheduleAnchor.AddAfterSelf(ganttParagraph);
            scheduleAnchor = ganttParagraph;
        }

        if (macroWidth > 0 && macroHeight > 0)
        {
            var macroHeading = new XElement(macroTemplate);
            SetParagraphText(macroHeading, "Cronograma Macro");
            scheduleAnchor.AddAfterSelf(macroHeading);
            scheduleAnchor = macroHeading;

            var macroParagraph = CreateGanttDrawingParagraph(MacroRelId, macroWidth, macroHeight, 902, "macro_schedule.png");
            scheduleAnchor.AddAfterSelf(macroParagraph);
        }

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
            SetParagraphText(heading, $"{requirement.Code} – {requirement.Name}");
            anchor.AddAfterSelf(heading);
            anchor = heading;

            var items = project.Items.Where(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase)).ToList();
            var contentLines = items.Select(x => x.Description?.Trim() ?? "")
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .ToList();
            if (contentLines.Count == 0)
                contentLines.Add(requirement.Name);

            foreach (var description in contentLines)
            {
                var detail = new XElement(detailParagraph);
                SetParagraphText(detail, $"• {description}");
                anchor.AddAfterSelf(detail);
                anchor = detail;
            }

            if (items.Count > 0)
            {
                var fitGapTable = CreateFitGapRequirementTable(requirement, items);
                anchor.AddAfterSelf(fitGapTable);
                anchor = fitGapTable;
            }
        }
    }

    private static XElement CreateFitGapRequirementTable(Requirement requirement, IReadOnlyList<FitGapItem> items)
    {
        var tbl = new XElement(W + "tbl",
            new XElement(W + "tblPr",
                new XElement(W + "tblW", new XAttribute(W + "w", "5000"), new XAttribute(W + "type", "pct")),
                new XElement(W + "tblBorders",
                    new XElement(W + "top", new XAttribute(W + "val", "single"), new XAttribute(W + "sz", "4"), new XAttribute(W + "color", "D9D9D9")),
                    new XElement(W + "bottom", new XAttribute(W + "val", "single"), new XAttribute(W + "sz", "6"), new XAttribute(W + "color", "25084A")),
                    new XElement(W + "insideH", new XAttribute(W + "val", "single"), new XAttribute(W + "sz", "4"), new XAttribute(W + "color", "E5E7EB")),
                    new XElement(W + "left", new XAttribute(W + "val", "none")),
                    new XElement(W + "right", new XAttribute(W + "val", "none")),
                    new XElement(W + "insideV", new XAttribute(W + "val", "none")))));

        XElement BuildCell(string text, int widthPct, string? fillHex, bool bold, string colorHex)
        {
            var tcPr = new XElement(W + "tcPr",
                new XElement(W + "tcW", new XAttribute(W + "w", widthPct.ToString()), new XAttribute(W + "type", "pct")),
                new XElement(W + "tcMar",
                    new XElement(W + "top", new XAttribute(W + "w", "80"), new XAttribute(W + "type", "dxa")),
                    new XElement(W + "bottom", new XAttribute(W + "w", "80"), new XAttribute(W + "type", "dxa")),
                    new XElement(W + "left", new XAttribute(W + "w", "100"), new XAttribute(W + "type", "dxa")),
                    new XElement(W + "right", new XAttribute(W + "w", "100"), new XAttribute(W + "type", "dxa"))));
            if (!string.IsNullOrEmpty(fillHex))
                tcPr.Add(new XElement(W + "shd", new XAttribute(W + "val", "clear"), new XAttribute(W + "fill", fillHex)));

            var rPr = new XElement(W + "rPr",
                new XElement(W + "rFonts", new XAttribute(W + "ascii", "Segoe UI"), new XAttribute(W + "hAnsi", "Segoe UI")),
                new XElement(W + "color", new XAttribute(W + "val", colorHex)),
                new XElement(W + "sz", new XAttribute(W + "val", "17")));
            if (bold)
                rPr.Add(new XElement(W + "b"));

            var run = new XElement(W + "r", rPr);
            var lines = (text ?? "").Replace("\r\n", "\n").Replace('\r', '\n').Split('\n');
            for (var i = 0; i < lines.Length; i++)
            {
                if (i > 0) run.Add(new XElement(W + "br"));
                run.Add(new XElement(W + "t", new XAttribute(XNamespace.Xml + "space", "preserve"), lines[i]));
            }

            return new XElement(W + "tc", tcPr, new XElement(W + "p", run));
        }

        tbl.Add(new XElement(W + "tr",
            BuildCell("SUB", 350, "1F4E79", true, "FFFFFF"),
            BuildCell(requirement.Code, 550, "1F4E79", true, "FFFFFF"),
            BuildCell("", 2900, "1F4E79", true, "FFFFFF"),
            BuildCell(requirement.Name, 1200, "1F4E79", true, "FFFFFF")));

        for (var idx = 0; idx < items.Count; idx++)
        {
            var item = items[idx];
            var rowFill = idx % 2 == 1 ? "F2F2F2" : "FFFFFF";
            var featureText = string.IsNullOrWhiteSpace(item.PlatformOrFeature)
                ? item.Category
                : item.PlatformOrFeature;
            tbl.Add(new XElement(W + "tr",
                BuildCell((idx + 1).ToString(), 350, rowFill, false, "16121F"),
                BuildCell(requirement.Code, 550, rowFill, false, "16121F"),
                BuildCell(item.Description, 2900, rowFill, false, "16121F"),
                BuildCell(featureText, 1200, rowFill, false, "16121F")));
        }

        return tbl;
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
                SetRowCells(row, activity.Name, FormatHours(group.Sum(x => x.Hours)), group.Key, "São Paulo");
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

    private static XDocument AddImageRelationship(XDocument relsDoc, string relId, string target)
    {
        var root = relsDoc.Root
            ?? throw new InvalidOperationException("O arquivo de relacionamentos do modelo Word está inválido.");
        var pkgRelNs = root.Name.Namespace;
        root.Elements(pkgRelNs + "Relationship")
            .Where(x => string.Equals((string?)x.Attribute("Id"), relId, StringComparison.OrdinalIgnoreCase))
            .Remove();
        root.Add(new XElement(
            pkgRelNs + "Relationship",
            new XAttribute("Id", relId),
            new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image"),
            new XAttribute("Target", target)));
        return relsDoc;
    }

    private static XElement CreateGanttDrawingParagraph(string relId, int pixelWidth, int pixelHeight, int docPrId = 901, string mediaName = "gantt_schedule.png")
    {
        XNamespace wp = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
        XNamespace a = "http://schemas.openxmlformats.org/drawingml/2006/main";
        XNamespace pic = "http://schemas.openxmlformats.org/drawingml/2006/picture";

        const long maxWidthEmu = 5550000L;
        var cx = Math.Min(maxWidthEmu, pixelWidth * 9525L);
        var cy = Math.Max(1L, (long)Math.Round((double)cx * pixelHeight / pixelWidth));

        return new XElement(W + "p",
            new XElement(W + "pPr",
                new XElement(W + "spacing", new XAttribute(W + "before", "120"), new XAttribute(W + "after", "160"))),
            new XElement(W + "r",
                new XElement(W + "drawing",
                    new XElement(wp + "inline",
                        new XAttribute("distT", "0"),
                        new XAttribute("distB", "0"),
                        new XAttribute("distL", "0"),
                        new XAttribute("distR", "0"),
                        new XElement(wp + "extent", new XAttribute("cx", cx), new XAttribute("cy", cy)),
                        new XElement(wp + "docPr", new XAttribute("id", docPrId.ToString()), new XAttribute("name", mediaName)),
                        new XElement(wp + "cNvGraphicFramePr",
                            new XElement(a + "graphicFrameLocks", new XAttribute("noChangeAspect", "1"))),
                        new XElement(a + "graphic",
                            new XElement(a + "graphicData",
                                new XAttribute("uri", "http://schemas.openxmlformats.org/drawingml/2006/picture"),
                                new XElement(pic + "pic",
                                    new XElement(pic + "nvPicPr",
                                        new XElement(pic + "cNvPr", new XAttribute("id", docPrId.ToString()), new XAttribute("name", mediaName)),
                                        new XElement(pic + "cNvPicPr")),
                                    new XElement(pic + "blipFill",
                                        new XElement(a + "blip", new XAttribute(R + "embed", relId)),
                                        new XElement(a + "stretch", new XElement(a + "fillRect"))),
                                    new XElement(pic + "spPr",
                                        new XElement(a + "xfrm",
                                            new XElement(a + "off", new XAttribute("x", "0"), new XAttribute("y", "0")),
                                            new XElement(a + "ext", new XAttribute("cx", cx), new XAttribute("cy", cy))),
                                        new XElement(a + "prstGeom",
                                            new XAttribute("prst", "rect"),
                                            new XElement(a + "avLst"))))))))));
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
