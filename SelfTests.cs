using System.IO.Compression;
using System.Runtime.Versioning;
using System.Xml.Linq;

namespace DynamicsFitGap;

public static class SelfTests
{
    public static void Run()
    {
        var project = CreateCalculationFixture();
        var optimistic = Estimator.Calculate(project, EstimateScenario.Optimistic);
        var average = Estimator.Calculate(project, EstimateScenario.Average);
        var pessimistic = Estimator.Calculate(project, EstimateScenario.Pessimistic);

        AssertEqual(248m, optimistic.FunctionalHours + optimistic.DevelopmentHours, "Fit-Gap otimista");
        AssertEqual(460m, pessimistic.FunctionalHours + pessimistic.DevelopmentHours, "Fit-Gap pessimista");
        AssertEqual(354m, average.FunctionalHours + average.DevelopmentHours, "Fit-Gap médio");
        AssertEqual(850.64m, optimistic.RawTotalHours, "Total otimista sem arredondamento");
        AssertEqual(1214.22m, average.RawTotalHours, "Total médio sem arredondamento");
        AssertEqual(1577.8m, pessimistic.RawTotalHours, "Total pessimista sem arredondamento");
        AssertEqual(850.5m, optimistic.RoundedTotalHours, "Arredondamento otimista");
        AssertEqual(1214m, average.RoundedTotalHours, "Arredondamento médio");
        AssertEqual(1578m, pessimistic.RoundedTotalHours, "Arredondamento pessimista");

        var measured = new FitGapItem
        {
            RequirementCode = "RQ-01",
            Category = WorkCategories.Development,
            Complexity = "Complexa",
            MeasuredOptimisticHours = 20,
            MeasuredPessimisticHours = 30
        };
        AssertEqual(18m, Estimator.GetItemHours(project.Settings, measured, EstimateScenario.Optimistic),
            "Medição customizada otimista");
        AssertEqual(27m, Estimator.GetItemHours(project.Settings, measured, EstimateScenario.Pessimistic),
            "Medição customizada pessimista");
        AssertEqual(22.5m, Estimator.GetItemHours(project.Settings, measured, EstimateScenario.Average),
            "Medição customizada média");

        var invalidTaxProject = ProjectFactory.CreateNew();
        invalidTaxProject.Settings.TaxPercent = 1;
        AssertThrows<InvalidOperationException>(
            () => Estimator.Calculate(invalidTaxProject, EstimateScenario.Average),
            "Validação de imposto");

        VerifyRequirementActivityProfiles();
        VerifyProposalExports();
        VerifyLegacyProjectDefaults();
        VerifyParallelScheduling();
        VerifySchedulePhaseAndWeekendRules();
        VerifyHolidaysAndBatchGeneration();
        VerifyOfficialProfilesLifecycleAndNaturalSearch();
        VerifyPortfolioExamplesLoadCleanly();

        Console.WriteLine("Todos os testes do motor de estimativa passaram.");
    }

    private static void VerifyRequirementActivityProfiles()
    {
        var project = ProjectFactory.CreateNew();
        project.Requirements.Add(new Requirement { Code = "RQ-01", Name = "Desenvolvimento" });
        project.Items.Add(new FitGapItem
        {
            RequirementCode = "RQ-01",
            Category = WorkCategories.Development,
            Complexity = "Média"
        });
        ProjectFactory.EnsureDefaults(project);
        var development = project.ActivityAssignments.Single(x =>
            x.RequirementCode == "RQ-01" && x.ActivityName == "Desenvolvimento");
        development.ProfessionalProfile = "Arquiteto ARC05";
        project.Settings.ProfessionalProfiles.Single(x => x.Name == "Arquiteto ARC05").HourlyRate = 250m;

        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        AssertEqual(12m, estimate.RequirementActivityHours["RQ-01\0Desenvolvimento"],
            "Horas de desenvolvimento por requisito");
        AssertEqual(12m, estimate.ProfileHours["Arquiteto ARC05"], "Horas por perfil");
        AssertEqual(3000m, estimate.ProfileCosts["Arquiteto ARC05"], "Custo pelo perfil designado");

        development.HoursOverride = 14m;
        estimate = Estimator.Calculate(project, EstimateScenario.Average);
        AssertEqual(31.4m, estimate.SubtotalHours, "Ajuste manual de horas da atividade");
        AssertEqual(3500m, estimate.ProfileCosts["Arquiteto ARC05"], "Custo após ajuste de horas");
    }

    private static void VerifyProposalExports()
    {
        var project = ProjectFactory.CreateNew();
        project.Name = "Projeto & Cliente";
        project.Client = "Cliente";
        project.ProposalCode = "PROP-01";
        project.ProposalDetails.BillingMilestones = "Faturamento em três parcelas.";
        project.ProposalDetails.UseDefaultBillingMilestones = false;
        project.ProposalDetails.PaymentTerms = "Pagamento em 30 dias.";
        project.ProposalDetails.UseDefaultPaymentTerms = false;
        project.Requirements.Add(new Requirement { Code = "RQ-01", Name = "Requisito de teste" });
        project.Items.Add(new FitGapItem
        {
            RequirementCode = "RQ-01",
            Description = "Integração & validação",
            Category = WorkCategories.Development,
            Complexity = "Média"
        });
        ProjectFactory.EnsureDefaults(project);

        var technical = ProposalExporter.CreateTechnicalHtml(project);
        var commercial = ProposalExporter.CreateCommercialHtml(project);
        var docx = ProposalDocxExporter.CreateTechnicalDocx(project);
        var commercialDocx = CommercialProposalDocxExporter.CreateCommercialDocx(project);
        if (!technical.Contains("Integra", StringComparison.Ordinal) ||
            !technical.Contains("&amp;", StringComparison.Ordinal))
            throw new InvalidOperationException("A proposta técnica deve escapar conteúdo do requisito em HTML.");
        if (!technical.Contains("Perfil profissional", StringComparison.Ordinal))
            throw new InvalidOperationException("A proposta técnica deve exportar os perfis profissionais.");
        if (!technical.Contains("Cronograma preliminar", StringComparison.Ordinal) ||
            !technical.Contains("data:image/png;base64,", StringComparison.Ordinal))
            throw new InvalidOperationException("A proposta técnica deve incluir o cronograma gerado e imagem PNG do Gantt.");
        if (!commercial.Contains("seguran", StringComparison.Ordinal) ||
            !commercial.Contains("PIS", StringComparison.Ordinal) ||
            !commercial.Contains("Valor total com impostos", StringComparison.Ordinal))
            throw new InvalidOperationException("A proposta comercial deve apresentar fatores financeiros e impostos.");
        using var documentStream = new MemoryStream(docx);
        using var archive = new ZipArchive(documentStream, ZipArchiveMode.Read);
        var documentEntry = archive.GetEntry("word/document.xml")
            ?? throw new InvalidOperationException("A proposta técnica Word deve conter o documento principal.");
        using var xmlStream = documentEntry.Open();
        var document = XDocument.Load(xmlStream);
        XNamespace word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
        var documentText = string.Concat(document.Descendants(word + "t").Select(x => x.Value));
        if (!documentText.Contains("Proposta Técnica", StringComparison.Ordinal) ||
            !documentText.Contains("Requisito de teste", StringComparison.Ordinal) ||
            !documentText.Contains("Integração & validação", StringComparison.Ordinal) ||
            !documentText.Contains("São Paulo", StringComparison.Ordinal))
            throw new InvalidOperationException("O DOCX deve manter o modelo e preencher o conteúdo do projeto.");
        if (archive.GetEntry("word/media/image1.png") is null ||
            archive.GetEntry("word/media/gantt_schedule.png") is null ||
            archive.GetEntry("word/media/macro_schedule.png") is null ||
            archive.GetEntry("word/header1.xml") is null ||
            archive.GetEntry("word/footer1.xml") is null)
            throw new InvalidOperationException("O DOCX exportado deve preservar os elementos visuais do modelo e embutir os 2 gráficos PNG de cronograma (Gantt e Macro).");
        if (document.ToString().Contains("rId26", StringComparison.Ordinal))
            throw new InvalidOperationException("O DOCX técnico não deve manter a terceira imagem fixa de cronograma do modelo em Entregáveis.");
        using var relsStream = (archive.GetEntry("word/_rels/document.xml.rels")
            ?? throw new InvalidOperationException("O DOCX técnico deve conter relacionamentos.")).Open();
        var relsXml = new StreamReader(relsStream).ReadToEnd();
        if (!relsXml.Contains("rIdGantt", StringComparison.Ordinal) ||
            !relsXml.Contains("rIdMacro", StringComparison.Ordinal))
            throw new InvalidOperationException("O DOCX técnico deve registrar os relacionamentos dos 2 gráficos de cronograma (Gantt e Macro).");
        using var commercialStream = new MemoryStream(commercialDocx);
        using var commercialArchive = new ZipArchive(commercialStream, ZipArchiveMode.Read);
        var commercialEntry = commercialArchive.GetEntry("word/document.xml")
            ?? throw new InvalidOperationException("A proposta comercial Word deve conter o documento principal.");
        using var commercialXmlStream = commercialEntry.Open();
        var commercialDocument = XDocument.Load(commercialXmlStream);
        var commercialText = string.Concat(commercialDocument.Descendants(word + "t").Select(x => x.Value));
        if (!commercialText.Contains("PROP-01 - Projeto & Cliente", StringComparison.Ordinal) ||
            !commercialText.Contains("Total dos serviços com impostos", StringComparison.Ordinal) ||
            !commercialText.Contains("Coeficiente de segurança", StringComparison.Ordinal) ||
            !commercialText.Contains("Faturamento em três parcelas.", StringComparison.Ordinal) ||
            !commercialText.Contains("Pagamento em 30 dias.", StringComparison.Ordinal) ||
            commercialText.Contains("AODXXXX.ANO", StringComparison.Ordinal) ||
            commercialText.Contains("Nome do Projeto", StringComparison.Ordinal) ||
            commercialText.Contains("291.550,18", StringComparison.Ordinal))
            throw new InvalidOperationException("O DOCX comercial deve usar o modelo visual com os dados do projeto, sem valores do exemplo.");
        if (commercialArchive.GetEntry("word/media/image1.png") is null ||
            commercialArchive.GetEntry("word/header1.xml") is null ||
            commercialArchive.GetEntry("word/footer1.xml") is null)
            throw new InvalidOperationException("O DOCX comercial deve preservar os elementos visuais do modelo.");
        if (commercialDocument.Descendants(word + "dataBinding").Any() ||
            commercialDocument.Descendants(word + "sdtPr").Elements(word + "placeholder").Any())
            throw new InvalidOperationException("O DOCX comercial não deve manter bindings SDT legados (<w:dataBinding> / <w:placeholder>) que sobrescrevem capa e aceite no Word.");
        var propertiesEntry = commercialArchive.GetEntry("docProps/core.xml")
            ?? throw new InvalidOperationException("A proposta comercial deve conter metadados atualizados.");
        using var propertiesStream = propertiesEntry.Open();
        var propertiesDocument = XDocument.Load(propertiesStream);
        var propertiesText = string.Concat(propertiesDocument.DescendantNodes().OfType<XText>().Select(x => x.Value));
        if (!propertiesText.Contains("Proposta Comercial - PROP-01 - Projeto & Cliente", StringComparison.Ordinal) ||
            !propertiesText.Contains("PROP-01 - Projeto & Cliente", StringComparison.Ordinal) ||
            propertiesText.Contains("AODXXXX.ANO", StringComparison.Ordinal) ||
            propertiesText.Contains("Nome do Projeto", StringComparison.Ordinal))
            throw new InvalidOperationException("Os metadados da proposta comercial não podem manter dados do documento de exemplo.");
        var appPropertiesEntry = commercialArchive.GetEntry("docProps/app.xml")
            ?? throw new InvalidOperationException("A proposta comercial deve conter docProps/app.xml.");
        using var appPropertiesStream = appPropertiesEntry.Open();
        var appPropertiesDocument = XDocument.Load(appPropertiesStream);
        var companyElement = appPropertiesDocument.Descendants().FirstOrDefault(x => x.Name.LocalName == "Company")
            ?? throw new InvalidOperationException("docProps/app.xml deve conter a propriedade <Company>.");
        if (!string.Equals(companyElement.Value, "Cliente", StringComparison.Ordinal))
            throw new InvalidOperationException($"docProps/app.xml <Company> deve refletir o cliente do projeto ('Cliente'), mas retornou '{companyElement.Value}'.");
        using var noEffortStream = new MemoryStream(
            CommercialProposalDocxExporter.CreateCommercialDocx(ProjectFactory.CreateNew()));
        using var noEffortArchive = new ZipArchive(noEffortStream, ZipArchiveMode.Read);
        using var noEffortXmlStream = (noEffortArchive.GetEntry("word/document.xml")
            ?? throw new InvalidOperationException("A proposta comercial sem esforço deve conter o documento principal."))
            .Open();
        var noEffortDocument = XDocument.Load(noEffortXmlStream);
        var noEffortText = string.Concat(noEffortDocument.Descendants(word + "t").Select(x => x.Value));
        if (!noEffortText.Contains("Sem esforço", StringComparison.Ordinal) ||
            noEffortText.Contains("AODXXXX.ANO", StringComparison.Ordinal))
            throw new InvalidOperationException("A tabela comercial deve indicar quando não há esforço alocado e não manter AODXXXX.ANO.");
        if (OperatingSystem.IsWindows() &&
            Environment.GetEnvironmentVariable("DYNAMICS_FITGAP_TEST_WORD_PDF") == "1")
            VerifyWordPdfExport(docx, commercialDocx);

        var defaultsProject = ProjectFactory.CreateNew();
        defaultsProject.Name = "Projeto padrão";
        defaultsProject.Client = "Cliente padrão";
        var defaultObjective = ProposalTemplates.Resolve(defaultsProject, "Objective");
        if (!defaultObjective.Contains("Projeto padrão", StringComparison.Ordinal) ||
            !defaultObjective.Contains("Cliente padrão", StringComparison.Ordinal))
            throw new InvalidOperationException("A variável padrão deve refletir o projeto e o cliente.");
        defaultsProject.ProposalDetails.Objective = "Objetivo personalizado";
        defaultsProject.ProposalDetails.UseDefaultObjective = false;
        if (ProposalTemplates.Resolve(defaultsProject, "Objective") != "Objetivo personalizado")
            throw new InvalidOperationException("A proposta deve respeitar valores personalizados.");
    }

    [SupportedOSPlatform("windows")]
    private static void VerifyWordPdfExport(byte[] technicalDocx, byte[] commercialDocx)
    {
        var id = Guid.NewGuid().ToString("N");
        var technicalSource = Path.Combine(Path.GetTempPath(), $"DynamicsFitGap-{id}.docx");
        var commercialSource = Path.Combine(Path.GetTempPath(), $"DynamicsFitGap-{id}-commercial.docx");
        var technicalPdf = Path.Combine(Path.GetTempPath(), $"DynamicsFitGap-{id}-technical.pdf");
        var commercialPdf = Path.Combine(Path.GetTempPath(), $"DynamicsFitGap-{id}-commercial.pdf");
        try
        {
            File.WriteAllBytes(technicalSource, technicalDocx);
            File.WriteAllBytes(commercialSource, commercialDocx);
            WordPdfExporter.ConvertToPdf(technicalSource, technicalPdf);
            WordPdfExporter.ConvertToPdf(commercialSource, commercialPdf);
            foreach (var pdf in new[] { technicalPdf, commercialPdf })
            {
                var header = File.ReadAllBytes(pdf).Take(5).ToArray();
                if (!header.SequenceEqual("%PDF-"u8.ToArray()))
                    throw new InvalidOperationException("A exportação pelo Word deve gerar um PDF válido.");
            }
        }
        finally
        {
            foreach (var path in new[] { technicalSource, commercialSource, technicalPdf, commercialPdf })
                File.Delete(path);
        }
    }

    private static void VerifyLegacyProjectDefaults()
    {
        var project = ProjectFactory.CreateNew();
        project.Settings.TaxPercent = 0.17m;
        project.Settings.Activities.Single(x => x.Name == "Desenvolvimento").HourlyRate = 200m;
        project.Settings.ProfessionalProfiles.Clear();
        project.Settings.Taxes.Clear();
        project.Requirements.Add(new Requirement { Code = "RQ-01", Name = "Requisito antigo" });

        ProjectFactory.EnsureDefaults(project);
        AssertEqual(0.17m, project.Settings.Taxes.Sum(x => x.Percent), "Migração do imposto total legado");
        AssertEqual(200m, project.Settings.ProfessionalProfiles.Single(x => x.Name == "Pleno AD03").HourlyRate,
            "Preservação da tarifa de atividade legada");
        _ = Estimator.Calculate(project, EstimateScenario.Average);
    }

    private static void VerifyParallelScheduling()
    {
        var project = CreateScheduleFixture("RQ-01", "RQ-02");
        foreach (var requirement in project.Requirements)
        {
            var analysis = project.ActivityAssignments.Single(x =>
                x.RequirementCode == requirement.Code && x.ActivityName == "Análise");
            analysis.HoursOverride = 4m;
        }

        var analyst = project.Settings.ProfessionalProfiles.Single(x => x.Name == "Senior AD04");
        var schedule = ScheduleGenerator.Generate(project);
        AssertEqual(9m, (decimal)schedule.Activities[0].StartAt.TimeOfDay.TotalHours,
            "Horário de início do cronograma");
        AssertEqual(13m, (decimal)schedule.Activities[1].StartAt.TimeOfDay.TotalHours,
            "Capacidade de um profissional por perfil");

        analyst.ParallelCapacity = 2;
        schedule = ScheduleGenerator.Generate(project);
        AssertEqual(9m, (decimal)schedule.Activities[0].StartAt.TimeOfDay.TotalHours,
            "Início do primeiro profissional em paralelo");
        AssertEqual(9m, (decimal)schedule.Activities[1].StartAt.TimeOfDay.TotalHours,
            "Início do segundo profissional em paralelo");
    }

    private static void VerifySchedulePhaseAndWeekendRules()
    {
        var project = CreateScheduleFixture("RQ-01");
        project.ActivityAssignments.Single(x =>
            x.RequirementCode == "RQ-01" && x.ActivityName == "Análise").HoursOverride = 2m;
        project.ActivityAssignments.Single(x =>
            x.RequirementCode == "RQ-01" && x.ActivityName == "Desenvolvimento").HoursOverride = 2m;

        var schedule = ScheduleGenerator.Generate(project);
        var analysis = schedule.Activities.Single(x => x.ActivityName == "Análise");
        var development = schedule.Activities.Single(x => x.ActivityName == "Desenvolvimento");
        if (analysis.FinishAt > development.StartAt)
            throw new InvalidOperationException("O desenvolvimento deve aguardar o término da análise do RQ.");

        project.ActivityAssignments.RemoveAll(x => x.ActivityName != "Análise");
        project.ActivityAssignments.Single().HoursOverride = 16m;
        schedule = ScheduleGenerator.Generate(project);
        var longTask = schedule.Activities.Single();
        if (longTask.FinishAt.DayOfWeek != DayOfWeek.Monday ||
            longTask.FinishAt.Date != new DateTime(2026, 12, 7))
            throw new InvalidOperationException("O cronograma deve pular o fim de semana.");
        AssertEqual(2m, schedule.ElapsedBusinessDays, "Duração em dias úteis cruzando fim de semana");
    }

    private static void VerifyHolidaysAndBatchGeneration()
    {
        var national2026 = ProjectSettings.CreateNationalHolidays(2026);
        if (national2026.Count < 12 || !national2026.Any(h => h.Date == new DateTime(2026, 12, 25)))
            throw new InvalidOperationException("Os feriados nacionais devem incluir Natal e datas móveis.");

        var project = CreateScheduleFixture("RQ-01");
        project.ActivityAssignments.RemoveAll(x => x.ActivityName != "Análise");
        project.ActivityAssignments.Single().HoursOverride = 16m;
        project.Settings.Holidays.Add(new HolidayItem
        {
            Date = new DateTime(2026, 12, 7),
            Name = "Feriado Municipal"
        });

        var schedule = ScheduleGenerator.Generate(project);
        var task = schedule.Activities.Single();
        if (task.FinishAt.Date != new DateTime(2026, 12, 8))
            throw new InvalidOperationException("O cronograma deve pular feriados cadastrados além do fim de semana.");
        AssertEqual(2m, schedule.ElapsedBusinessDays, "Dias úteis descontando feriado na segunda-feira");

        var batchProject = ProjectFactory.CreateNew();
        batchProject.Requirements.Add(new Requirement { Code = "RQ-10", Name = "Integração ERP" });
        batchProject.Requirements.Add(new Requirement { Code = "RQ-11", Name = "Portal Cliente" });
        var created = ProjectFactory.GenerateStandardItemsForRequirements(
            batchProject, WorkCategories.Development, "Complexa");
        AssertEqual(2m, created, "Geração automática de itens por categoria e complexidade");
        var batchEstimate = Estimator.Calculate(batchProject, EstimateScenario.Average);
        if (batchEstimate.SubtotalHours <= 0)
            throw new InvalidOperationException("A geração em lote deve calcular horas das atividades derivadas.");
    }

    private static void VerifyOfficialProfilesLifecycleAndNaturalSearch()
    {
        var defaults = ProjectSettings.CreateDefaults();
        AssertEqual(9m, defaults.ProfessionalProfiles.Count, "Quantidade oficial de perfis Semantix ARC/AD/PM");
        var rates = defaults.ProfessionalProfiles.ToDictionary(x => x.Name, x => x.HourlyRate);
        AssertEqual(44.15m, rates["Junior AD02"], "Custo Junior AD02");
        AssertEqual(65.32m, rates["Pleno AD03"], "Custo Pleno AD03");
        AssertEqual(115.68m, rates["Senior AD04"], "Custo Senior AD04");
        AssertEqual(190.11m, rates["Especialista AD05"], "Custo Especialista AD05");
        AssertEqual(175.57m, rates["Arquiteto ARC05"], "Custo Arquiteto ARC05");
        AssertEqual(320.49m, rates["Arquiteto ARC06"], "Custo Arquiteto ARC06");
        AssertEqual(127.79m, rates["Gerente de Projetos Senior PM04"], "Custo PM04");
        AssertEqual(190.11m, rates["Gerente de Projetos Especialista PM05"], "Custo PM05");
        AssertEqual(271.08m, rates["Gerente de Projetos Padrao PM06"], "Custo PM06");

        var project = ProjectFactory.CreateNew();
        project.Name = "Cancelamento de IC";
        project.Client = "VWCO";
        project.ProposalCode = "AOD1922.26";
        project.Lifecycle.Stage = LifecycleStages.SentToClient;
        project.Lifecycle.SdmName = "Carlos Mendes";
        project.Lifecycle.ClientRecipientName = "Mariana Costa";
        project.Lifecycle.ClientRecipientEmail = "mariana.costa@vwco.com.br";
        project.Requirements.Add(new Requirement { Code = "RQ-01", Name = "IC pertence à equipe" });
        project.Items.Add(new FitGapItem { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Complexa" });
        ProjectFactory.EnsureDefaults(project);

        var portfolio = new List<PortfolioSummaryItem>
        {
            new("", "AOD1922.26", "Cancelamento de IC", "VWCO", LifecycleStages.SentToClient, "Carlos Mendes", "Mariana Costa", "2026-11-01", "2026-11-04", 227m, 39135.68m),
            new("", "19998", "Marketing", "Volkswagen", LifecycleStages.Estimating, "Fernanda Lima", "Roberto Alves", "2026-12-03", "", 377.5m, 94346.88m)
        };

        var funnel = NaturalSearchEngine.ComputeFunnel(portfolio);
        AssertEqual(2m, funnel.TotalCount, "Total de orçamentos no funil");
        AssertEqual(1m, funnel.WaitingClientCount, "Aguardando cliente");
        AssertEqual(0m, funnel.ConversionRatePercent, "Conversão zero sem NaN");

        var recAnswer = NaturalSearchEngine.Answer("quem recebeu a proposta aod1922.26?", portfolio, project);
        if (!recAnswer.AnswerText.Contains("Mariana Costa", StringComparison.Ordinal))
            throw new InvalidOperationException("A busca natural deve retornar o destinatário no cliente.");

        var costAnswer = NaturalSearchEngine.Answer("quais os custos de arquiteto e gerente pm06?", portfolio, project);
        if (costAnswer.Rows.Count < 2)
            throw new InvalidOperationException("A busca natural deve listar os perfis filtrados de custo.");

        var lcTransition = new ProjectLifecycle();
        LifecycleStages.Transition(lcTransition, LifecycleStages.SdmReview, "2026-09-15");
        AssertStringEqual(LifecycleStages.SdmReview, lcTransition.Stage, "Etapa após transição para SDM");
        AssertStringEqual("2026-09-15", lcTransition.EstimationStartedAt, "Preenchimento automático de início da estimativa");
        AssertStringEqual("2026-09-15", lcTransition.SentToSdmAt, "Preenchimento automático de envio ao SDM");
        AssertStringEqual("", lcTransition.SentToClientAt, "Envio ao cliente permanece vazio na revisão SDM");

        var lcPreserved = new ProjectLifecycle { SentToSdmAt = "2026-10-01" };
        LifecycleStages.Transition(lcPreserved, LifecycleStages.SentToClient, "2026-10-10");
        AssertStringEqual(LifecycleStages.SentToClient, lcPreserved.Stage, "Etapa após transição para Enviada ao Cliente");
        AssertStringEqual("2026-10-01", lcPreserved.SentToSdmAt, "Preservação de SentToSdmAt já preenchido");
        AssertStringEqual("2026-10-10", lcPreserved.SentToClientAt, "Preenchimento de SentToClientAt");
        AssertStringEqual("2026-10-10", lcPreserved.EstimationStartedAt, "Preenchimento de EstimationStartedAt quando vazio");

        LifecycleStages.Transition(lcPreserved, LifecycleStages.Go, "2026-10-20");
        AssertStringEqual(LifecycleStages.Go, lcPreserved.Stage, "Etapa após transição para Go");
        AssertStringEqual("2026-10-20", lcPreserved.DecisionAt, "Preenchimento de DecisionAt em Go");

        LifecycleStages.Transition(lcPreserved, LifecycleStages.NoGo, "2026-10-28");
        AssertStringEqual(LifecycleStages.NoGo, lcPreserved.Stage, "Etapa após transição para No-Go");
        AssertStringEqual("2026-10-20", lcPreserved.DecisionAt, "Preservação idempotente de DecisionAt já preenchido");
        AssertStringEqual("2026-10-01", lcPreserved.SentToSdmAt, "Preservação idempotente de SentToSdmAt após decisão");
        AssertStringEqual("2026-10-10", lcPreserved.SentToClientAt, "Preservação idempotente de SentToClientAt após decisão");
    }

    private static void AssertStringEqual(string expected, string actual, string name)
    {
        if (!string.Equals(expected, actual, StringComparison.Ordinal))
            throw new InvalidOperationException($"{name}: esperado '{expected}', obtido '{actual}'.");
    }

    private static ProjectDocument CreateScheduleFixture(params string[] requirementCodes)
    {
        var project = ProjectFactory.CreateNew();
        if (project.ScheduleStartDate.Date != DateTime.Today)
            throw new InvalidOperationException("A data inicial padrão do cronograma deve ser hoje.");
        project.ScheduleStartDate = new DateTime(2026, 12, 4);
        foreach (var activity in project.Settings.Activities)
            activity.Coefficient = 0;
        foreach (var code in requirementCodes)
            project.Requirements.Add(new Requirement { Code = code, Name = $"Requisito {code}" });
        ProjectFactory.EnsureDefaults(project);
        return project;
    }

    private static ProjectDocument CreateCalculationFixture()
    {
        return new ProjectDocument
        {
            Name = "Teste de cenários",
            Settings = ProjectSettings.CreateDefaults(),
            Requirements =
            [
                new() { Code = "RQ-01", Name = "Requisito de teste" }
            ],
            Items =
            [
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Customization, Complexity = "Média" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Extremamente Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Extremamente Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Customization, Complexity = "Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Muito Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Extremamente Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Muito Complexa" },
                new() { RequirementCode = "RQ-01", Category = WorkCategories.Development, Complexity = "Extremamente Complexa" }
            ]
        };
    }

    private static void AssertEqual(decimal expected, decimal actual, string name)
    {
        if (expected != actual)
            throw new InvalidOperationException($"{name}: esperado {expected}, obtido {actual}.");
    }

    private static void VerifyPortfolioExamplesLoadCleanly()
    {
        var baseDir = Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "Exemplos");
        if (!Directory.Exists(baseDir)) return;

        var phxPath = Path.Combine(baseDir, "AODXXXX.26_VWBR_Automacoes_Phoenix.json");
        if (File.Exists(phxPath))
        {
            var phx = System.Text.Json.JsonSerializer.Deserialize<ProjectDocument>(File.ReadAllText(phxPath))!;
            ProjectFactory.EnsureDefaults(phx);
            var avg = Estimator.Calculate(phx, EstimateScenario.Average);
            AssertEqual(3691.0m, avg.RoundedTotalHours, "Phoenix Automações horas médias");
            AssertEqual(639148.59m, Math.Round(avg.EstimatedPrice, 2), "Phoenix Automações preço médio");
        }
    }

    private static void AssertThrows<TException>(Action action, string name) where TException : Exception
    {
        try
        {
            action();
        }
        catch (TException)
        {
            return;
        }

        throw new InvalidOperationException($"{name}: era esperada uma exceção {typeof(TException).Name}.");
    }
}
