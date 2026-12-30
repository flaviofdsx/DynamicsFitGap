using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Xml.Linq;

namespace DynamicsFitGap;

public static class CommercialProposalDocxExporter
{
    private static readonly XNamespace W =
        "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    private static readonly XNamespace Dc =
        "http://purl.org/dc/elements/1.1/";
    private static readonly XNamespace Dcterms =
        "http://purl.org/dc/terms/";
    private static readonly XNamespace Ep =
        "http://schemas.openxmlformats.org/officeDocument/2006/extended-properties";
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");
    private const string TemplateResourceName = "DynamicsFitGap.Templates.CommercialProposalTemplate.docx";
    private const string ExampleProposalCode = "AODXXXX.ANO";
    private const string ExampleProjectName = "Nome do Projeto";

    public static byte[] CreateCommercialDocx(ProjectDocument project)
    {
        Estimator.ValidateProject(project);
        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        var schedule = ScheduleGenerator.Generate(project);
        var templateBytes = ReadTemplate();
        using var source = new MemoryStream(templateBytes);
        using var sourceArchive = new ZipArchive(source, ZipArchiveMode.Read);
        var documentEntry = sourceArchive.GetEntry("word/document.xml")
            ?? throw new InvalidOperationException("O modelo comercial não contém word/document.xml.");
        var document = LoadXml(documentEntry);
        var body = document.Root?.Element(W + "body")
            ?? throw new InvalidOperationException("O modelo comercial não contém o corpo do documento.");

        PopulateDocument(body, project, estimate, schedule);
        StripSdtDataBindings(document);
        var documentXml = SerializeXml(document);
        var settingsEntry = sourceArchive.GetEntry("word/settings.xml");
        var settingsXml = settingsEntry is null
            ? null
            : SerializeXml(EnableFieldUpdates(LoadXml(settingsEntry)));
        var corePropertiesEntry = sourceArchive.GetEntry("docProps/core.xml");
        var corePropertiesXml = corePropertiesEntry is null
            ? null
            : SerializeXml(UpdateCoreProperties(LoadXml(corePropertiesEntry), project));
        var appPropertiesEntry = sourceArchive.GetEntry("docProps/app.xml");
        var appPropertiesXml = appPropertiesEntry is null
            ? null
            : SerializeXml(UpdateAppProperties(LoadXml(appPropertiesEntry), project));

        var effCode = string.IsNullOrWhiteSpace(project.ProposalCode) ? "S/C" : project.ProposalCode.Trim();
        var effName = string.IsNullOrWhiteSpace(project.Name) ? "Projeto" : project.Name.Trim();
        var effClient = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();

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
                else if (entry.FullName.Equals("docProps/core.xml", StringComparison.OrdinalIgnoreCase) &&
                         corePropertiesXml is not null)
                {
                    targetStream.Write(corePropertiesXml);
                }
                else if (entry.FullName.Equals("docProps/app.xml", StringComparison.OrdinalIgnoreCase) &&
                         appPropertiesXml is not null)
                {
                    targetStream.Write(appPropertiesXml);
                }
                else if ((entry.FullName.StartsWith("word/header", StringComparison.OrdinalIgnoreCase) ||
                          entry.FullName.StartsWith("word/footer", StringComparison.OrdinalIgnoreCase)) &&
                         entry.FullName.EndsWith(".xml", StringComparison.OrdinalIgnoreCase))
                {
                    var hfDoc = LoadXml(entry);
                    StripSdtDataBindings(hfDoc);
                    if (hfDoc.Root is not null)
                        ReplaceRemainingPlaceholders(hfDoc.Root, effCode, effName, effClient);
                    targetStream.Write(SerializeXml(hfDoc));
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
        using var stream = typeof(CommercialProposalDocxExporter).Assembly.GetManifestResourceStream(TemplateResourceName)
            ?? throw new InvalidOperationException("O modelo comercial não foi incluído na aplicação.");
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
        var code = string.IsNullOrWhiteSpace(project.ProposalCode) ? "S/C" : project.ProposalCode.Trim();
        var projectName = string.IsNullOrWhiteSpace(project.Name) ? "Projeto" : project.Name.Trim();
        var client = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();

        var coverSubtitle = FindParagraph(body, text =>
            text.StartsWith(ExampleProposalCode, StringComparison.OrdinalIgnoreCase));
        SetParagraphText(coverSubtitle, $"{code} - {projectName}");

        var scope = FindParagraph(body, text =>
            text.StartsWith("Todas as atividades descritas", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(scope,
            $"Esta proposta comercial apresenta os valores e condições dos serviços para o projeto {code} - {projectName}, destinado a {client}. " +
            $"O escopo considerado é: {ProposalTemplates.Resolve(project, "Scope")} " +
            "O detalhamento funcional e técnico está descrito na proposta técnica correspondente.");

        var validity = ProposalTemplates.ValidityDays(project);
        var validityParagraph = FindParagraph(body, text =>
            text.StartsWith("A presente proposta tem validade", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(validityParagraph,
            $"A presente proposta tem validade de {validity} dias a partir de sua emissão, podendo ser prorrogada mediante acordo por escrito entre as Partes.");

        var estimateText = FindParagraph(body, text =>
            text.StartsWith("Abaixo, temos um resumo dos valores", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(estimateText,
            $"A seguir, apresenta-se a estimativa comercial do projeto {code} - {projectName}, calculada com base no esforço e nos parâmetros desta estimativa.");

        var safety = project.Settings.SafetyCoefficient;
        var additional = project.Settings.AdditionalChargePercent;
        var margin = project.Settings.MarginPercent;
        var tax = project.Settings.TaxPercent;
        var multiplierBeforeTax = (1 + safety) * (1 + additional) * (1 + margin);
        var priceBeforeTax = estimate.BaseCost * multiplierBeforeTax;
        var taxAmount = estimate.EstimatedPrice - priceBeforeTax;

        var priceParagraph = FindParagraph(body, text =>
            text.StartsWith("Serviços profissionais (sem impostos", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(priceParagraph,
            $"Serviços profissionais (sem impostos, com segurança, adicional e margem): {Money(priceBeforeTax)}");

        var factorsParagraph = FindParagraph(body, text =>
            text.StartsWith("Composição financeira:", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(factorsParagraph,
            $"Esforço estimado: {Hours(estimate.SubtotalHours)} | Coeficiente de segurança: {Percent(safety)} | " +
            $"Adicional: {Percent(additional)} | Margem: {Percent(margin)} | Tributos: {Percent(tax)} ({Money(taxAmount)})");

        var totalParagraph = FindParagraph(body, text =>
            text.StartsWith("Total:", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(totalParagraph, $"Total dos serviços com impostos: {Money(estimate.EstimatedPrice)}");

        RemoveParagraph(body, text =>
            text.StartsWith("Sustentação de 12 meses", StringComparison.OrdinalIgnoreCase));

        var compositionIntro = FindParagraph(body, text =>
            text.StartsWith("Composição dos serviços por perfil", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(compositionIntro, "A composição dos serviços por perfil profissional está detalhada a seguir:");
        PopulateProfileTable(body, project, estimate, multiplierBeforeTax);

        var contractDuration = FindParagraph(body, text =>
            text.StartsWith("O prazo de duração do contrato", StringComparison.OrdinalIgnoreCase));
        var start = schedule.StartAt.ToString("dd/MM/yyyy", PtBr);
        var finish = schedule.FinishAt?.ToString("dd/MM/yyyy", PtBr) ?? "a definir";
        SetParagraphText(contractDuration,
            $"O prazo de duração do contrato considera o cronograma apresentado na proposta técnica, com início previsto em {start} " +
            $"e conclusão prevista em {finish}. A Semantix se reserva ao direito de iniciar o projeto após 30 dias da aprovação desta proposta comercial para a alocação do time necessário para tal.");

        var billing = FindParagraph(body, text =>
            text.StartsWith("O faturamento será realizado", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(billing, ProposalTemplates.Resolve(project, "BillingMilestones"));

        var payment = FindParagraph(body, text =>
            text.StartsWith("Os pagamentos deverão ser realizados", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(payment, ProposalTemplates.Resolve(project, "PaymentTerms"));

        var secondValidity = FindParagraph(body, text =>
            text.StartsWith("A presente Proposta é válida conforme disposições", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(secondValidity,
            $"A presente Proposta é válida por {validity} dias, conforme as condições comerciais e técnicas nela apresentadas.");

        var acceptanceDate = FindParagraph(body, text =>
            text.StartsWith("São Paulo,", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(acceptanceDate, $"São Paulo, {DateTime.Today.ToString("d 'de' MMMM 'de' yyyy", PtBr)}.");

        var acceptance = FindParagraph(body, text =>
            text.StartsWith("O Contrato será elaborado de acordo com a Proposta Técnica", StringComparison.OrdinalIgnoreCase));
        SetParagraphText(acceptance,
            $"O Contrato será elaborado de acordo com a Proposta Técnica \"{code} - {projectName} - Proposta Técnica\", " +
            $"Proposta Comercial \"{code} - {projectName} - Proposta Comercial\" e os Termos e Condições Gerais de Contratação, " +
            $"os quais integram a presente Carta de Aceite e foram apresentados à {client}.");
        ReplaceRemainingPlaceholders(body, code, projectName, client);
    }

    private static void StripSdtDataBindings(XDocument doc)
    {
        if (doc.Root is null) return;
        foreach (var sdtPr in doc.Root.Descendants(W + "sdtPr").ToList())
        {
            foreach (var el in sdtPr.Elements(W + "dataBinding")
                         .Concat(sdtPr.Elements(W + "placeholder"))
                         .ToList())
            {
                el.Remove();
            }
        }
    }

    private static void ReplaceRemainingPlaceholders(
        XElement container,
        string code,
        string projectName,
        string client)
    {
        var codeTitle = $"{code} - {projectName}";
        foreach (var paragraph in container.Descendants(W + "p").ToList())
        {
            var text = ParagraphText(paragraph);
            var replaced = text
                .Replace("AODXXXX.ANO \u2013 Nome do Projeto", codeTitle, StringComparison.Ordinal)
                .Replace("AODXXXX.ANO - Nome do Projeto", codeTitle, StringComparison.Ordinal)
                .Replace(ExampleProposalCode, code, StringComparison.Ordinal)
                .Replace(ExampleProjectName, projectName, StringComparison.Ordinal)
                .Replace("Por SEMANTIXPela Semantix,", $"Por {client}     Pela Semantix,", StringComparison.Ordinal)
                .Replace("SEMANTIX", client, StringComparison.Ordinal);
            if (!string.Equals(text, replaced, StringComparison.Ordinal))
                SetParagraphText(paragraph, replaced);
        }
    }

    private static void PopulateProfileTable(
        XElement body,
        ProjectDocument project,
        ScenarioResult estimate,
        decimal multiplierBeforeTax)
    {
        var table = body.Descendants(W + "tbl").LastOrDefault()
            ?? throw new InvalidOperationException("O modelo comercial não contém a tabela de composição de valores.");
        var rows = table.Elements(W + "tr").ToList();
        if (rows.Count < 2)
            throw new InvalidOperationException("A tabela de composição do modelo comercial está incompleta.");

        var header = rows[0];
        var rowTemplate = new XElement(rows[1]);
        SetRowCells(header, "Perfil", "Horas", "Tarifa/h", "Custo base", "Subtotal", "Impostos", "Total");
        foreach (var row in rows.Skip(1).ToList())
            row.Remove();

        var profiles = project.Settings.ProfessionalProfiles.ToDictionary(
            x => x.Name, StringComparer.OrdinalIgnoreCase);
        var profileEntries = estimate.ProfileHours
            .Where(x => x.Value > 0)
            .OrderBy(x => x.Key, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
        foreach (var entry in profileEntries)
        {
            var baseCost = estimate.ProfileCosts.GetValueOrDefault(entry.Key);
            var subtotal = baseCost * multiplierBeforeTax;
            var total = project.Settings.TaxPercent < 1
                ? subtotal / (1 - project.Settings.TaxPercent)
                : 0;
            var taxes = total - subtotal;
            var rate = entry.Value == 0 ? 0 : baseCost / entry.Value;
            if (profiles.TryGetValue(entry.Key, out var profile))
                rate = profile.HourlyRate;

            var row = new XElement(rowTemplate);
            SetRowCells(row, entry.Key, Hours(entry.Value), Money(rate), Money(baseCost),
                Money(subtotal), Money(taxes), Money(total));
            table.Add(row);
        }

        if (profileEntries.Count == 0)
        {
            var row = new XElement(rowTemplate);
            SetRowCells(row, "Sem esforço", Hours(0), Money(0), Money(0), Money(0), Money(0), Money(0));
            table.Add(row);
        }
    }

    private static void SetRowCells(XElement row, params string[] values)
    {
        var cells = row.Elements(W + "tc").ToList();
        if (cells.Count != values.Length)
            throw new InvalidOperationException("A tabela do modelo comercial possui uma estrutura inesperada.");
        for (var index = 0; index < cells.Count; index++)
        {
            var paragraph = cells[index].Elements(W + "p").FirstOrDefault()
                ?? throw new InvalidOperationException("Uma célula da tabela comercial não contém parágrafo.");
            SetParagraphText(paragraph, values[index]);
            foreach (var extra in cells[index].Elements(W + "p").Skip(1).ToList())
                extra.Remove();
        }
    }

    private static void RemoveParagraph(XElement body, Func<string, bool> predicate)
    {
        var paragraph = body.Descendants(W + "p").FirstOrDefault(p => predicate(ParagraphText(p).Trim()));
        paragraph?.Remove();
    }

    private static XElement FindParagraph(XElement body, Func<string, bool> predicate) =>
        body.Descendants(W + "p").FirstOrDefault(p => predicate(ParagraphText(p).Trim()))
        ?? throw new InvalidOperationException("Não foi possível localizar uma seção esperada no modelo comercial.");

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

    private static XDocument EnableFieldUpdates(XDocument settings)
    {
        var root = settings.Root
            ?? throw new InvalidOperationException("As configurações do modelo comercial estão inválidas.");
        root.Element(W + "updateFields")?.Remove();
        var update = new XElement(W + "updateFields", new XAttribute(W + "val", "true"));
        var shapeDefaults = root.Element(W + "hdrShapeDefaults");
        if (shapeDefaults is null)
            root.Add(update);
        else
            shapeDefaults.AddBeforeSelf(update);
        return settings;
    }

    private static XDocument UpdateCoreProperties(XDocument properties, ProjectDocument project)
    {
        var root = properties.Root
            ?? throw new InvalidOperationException("Os metadados do modelo comercial estão inválidos.");
        var code = string.IsNullOrWhiteSpace(project.ProposalCode) ? "S/C" : project.ProposalCode.Trim();
        var projectName = string.IsNullOrWhiteSpace(project.Name) ? "Projeto" : project.Name.Trim();
        var client = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();
        SetProperty(root, Dc + "title", $"Proposta Comercial - {code} - {projectName}");
        SetProperty(root, Dc + "subject", $"Proposta comercial para {client}");
        SetProperty(root, Dc + "creator", "Semantix");
        SetProperty(root, Dc + "description", $"Estimativa comercial do projeto {projectName} para {client}.");
        SetProperty(root, XName.Get("keywords", "http://schemas.openxmlformats.org/package/2006/metadata/core-properties"),
            "Semantix, CRM Dynamics, estimativa comercial");
        SetProperty(root, XName.Get("category", "http://schemas.openxmlformats.org/package/2006/metadata/core-properties"),
            $"{code} - {projectName}");
        SetProperty(root, XName.Get("lastModifiedBy", "http://schemas.openxmlformats.org/package/2006/metadata/core-properties"),
            "Semantix");
        var now = DateTimeOffset.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);
        SetProperty(root, Dcterms + "created", now);
        SetProperty(root, Dcterms + "modified", now);
        return properties;
    }

    private static XDocument UpdateAppProperties(XDocument appProperties, ProjectDocument project)
    {
        var root = appProperties.Root
            ?? throw new InvalidOperationException("As propriedades estendidas (app.xml) do modelo comercial estão inválidas.");
        var client = string.IsNullOrWhiteSpace(project.Client) ? "Cliente" : project.Client.Trim();
        var company = root.Elements().FirstOrDefault(x => x.Name.LocalName == "Company");
        if (company is null)
            root.Add(new XElement((root.Name.Namespace == XNamespace.None ? Ep : root.Name.Namespace) + "Company", client));
        else
            company.Value = client;
        return appProperties;
    }

    private static void SetProperty(XElement root, XName name, string value)
    {
        var element = root.Element(name);
        if (element is null)
            root.Add(new XElement(name, value));
        else
            element.Value = value;
    }

    private static string ParagraphText(XElement paragraph) =>
        string.Concat(paragraph.Descendants(W + "t").Select(x => x.Value));

    private static string Hours(decimal value) => value.ToString("N1", PtBr) + " h";
    private static string Money(decimal value) => value.ToString("C2", PtBr);
    private static string Percent(decimal value) => (value * 100).ToString("N2", PtBr) + "%";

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
