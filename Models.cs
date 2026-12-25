using System.Text.Json.Serialization;

namespace DynamicsFitGap;

public static class WorkCategories
{
    public const string Standard = "Recursos padrão";
    public const string Configuration = "Configuração";
    public const string Workflow = "Fluxo de trabalho";
    public const string Customization = "Personalização";
    public const string Development = "Desenvolvimento";
    public const string Installation = "Instalação / Manutenção";
    public const string Report = "Relatório";

    public static readonly string[] All =
    [
        Standard,
        Configuration,
        Workflow,
        Customization,
        Development,
        Installation,
        Report
    ];

    public static readonly string[] Complexities =
    [
        "Extremamente Simples",
        "Muito Simples",
        "Simples",
        "Média Baixa",
        "Média",
        "Média Alta",
        "Complexa",
        "Muito Complexa",
        "Extremamente Complexa"
    ];
}

public sealed class ProjectDocument
{
    public int SchemaVersion { get; set; } = 5;
    public string Name { get; set; } = "Nova estimativa";
    public string Client { get; set; } = "";
    public string ProposalCode { get; set; } = "";
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ScheduleStartDate { get; set; } = DateTime.Today;
    public ProjectSettings Settings { get; set; } = ProjectSettings.CreateDefaults();
    public List<Requirement> Requirements { get; set; } = [];
    public List<FitGapItem> Items { get; set; } = [];
    public List<RequirementActivityAssignment> ActivityAssignments { get; set; } = [];
    public ProjectLifecycle Lifecycle { get; set; } = new();
    public ProposalDetails ProposalDetails { get; set; } = new();
}

public static class LifecycleStages
{
    public const string Estimating = "Em Estimativa";
    public const string SdmReview = "Em Revisão SDM";
    public const string SentToClient = "Enviada ao Cliente";
    public const string Go = "Go";
    public const string NoGo = "No-Go";

    public static readonly string[] All =
    [
        Estimating,
        SdmReview,
        SentToClient,
        Go,
        NoGo
    ];

    public static void Transition(ProjectLifecycle lc, string nextStage, string? todayIso = null)
    {
        ArgumentNullException.ThrowIfNull(lc);
        var today = string.IsNullOrWhiteSpace(todayIso) ? DateTime.Today.ToString("yyyy-MM-dd") : todayIso;
        lc.Stage = nextStage;
        if (string.IsNullOrWhiteSpace(lc.EstimationStartedAt))
            lc.EstimationStartedAt = today;
        if (nextStage == SdmReview && string.IsNullOrWhiteSpace(lc.SentToSdmAt))
            lc.SentToSdmAt = today;
        if (nextStage == SentToClient)
        {
            if (string.IsNullOrWhiteSpace(lc.SentToSdmAt))
                lc.SentToSdmAt = today;
            if (string.IsNullOrWhiteSpace(lc.SentToClientAt))
                lc.SentToClientAt = today;
        }
        if ((nextStage == Go || nextStage == NoGo) && string.IsNullOrWhiteSpace(lc.DecisionAt))
            lc.DecisionAt = today;
    }
}

public sealed class ProjectLifecycle
{
    public string Stage { get; set; } = LifecycleStages.Estimating;
    public string EstimationStartedAt { get; set; } = "";
    public string SentToSdmAt { get; set; } = "";
    public string SdmName { get; set; } = "";
    public string SentToClientAt { get; set; } = "";
    public string ClientRecipientName { get; set; } = "";
    public string ClientRecipientRole { get; set; } = "";
    public string ClientRecipientEmail { get; set; } = "";
    public string DecisionAt { get; set; } = "";
    public string DecisionNotes { get; set; } = "";
}

public sealed class ProposalDetails
{
    public string Objective { get; set; } = "";
    public bool UseDefaultObjective { get; set; } = true;
    public string Scope { get; set; } = "";
    public bool UseDefaultScope { get; set; } = true;
    public string OutOfScope { get; set; } = "";
    public bool UseDefaultOutOfScope { get; set; } = true;
    public string Assumptions { get; set; } = "";
    public bool UseDefaultAssumptions { get; set; } = true;
    public string Responsibilities { get; set; } = "";
    public bool UseDefaultResponsibilities { get; set; } = true;
    public string Deliverables { get; set; } = "";
    public bool UseDefaultDeliverables { get; set; } = true;
    public string Risks { get; set; } = "";
    public bool UseDefaultRisks { get; set; } = true;
    public string EstimatedDuration { get; set; } = "";
    public bool UseDefaultEstimatedDuration { get; set; } = true;
    public string PaymentTerms { get; set; } = "";
    public bool UseDefaultPaymentTerms { get; set; } = true;
    public string BillingMilestones { get; set; } = "";
    public bool UseDefaultBillingMilestones { get; set; } = true;
    public int ValidityDays { get; set; } = 30;
    public bool UseDefaultValidityDays { get; set; } = true;
}

public sealed class RequirementActivityAssignment
{
    public string RequirementCode { get; set; } = "";
    public string ActivityName { get; set; } = "";
    public string ProfessionalProfile { get; set; } = "";
    public decimal? HoursOverride { get; set; }
}

public sealed class ProfessionalProfile
{
    public string Name { get; set; } = "";
    public decimal HourlyRate { get; set; }
    public int ParallelCapacity { get; set; } = 1;
}

public sealed class TaxParameter
{
    public string Name { get; set; } = "";
    public decimal Percent { get; set; }
}

public sealed class HolidayItem
{
    public DateTime Date { get; set; } = DateTime.Today;
    public string Name { get; set; } = "";
}

public sealed class Requirement
{
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
}

public sealed class FitGapItem
{
    public string RequirementCode { get; set; } = "";
    public string Description { get; set; } = "";
    public string PlatformOrFeature { get; set; } = FitGapPlatforms.Default;
    public string Category { get; set; } = WorkCategories.Development;
    public string Complexity { get; set; } = "Média";
    public decimal? MeasuredOptimisticHours { get; set; }
    public decimal? MeasuredPessimisticHours { get; set; }
}

public static class FitGapPlatforms
{
    public const string Default = "Dynamics 365 & Power Platform";

    public static readonly string[] All =
    [
        Default,
        "Dynamics 365 Sales",
        "Dynamics 365 Customer Service",
        "Dynamics 365 Customer Insights / Marketing",
        "Dynamics 365 Field Service",
        "Power Apps (Model-Driven)",
        "Power Apps (Canvas)",
        "Power Automate",
        "Microsoft Dataverse",
        "Power Pages",
        "Power BI",
        "Copilot Studio"
    ];
}

public sealed class ComplexityRate
{
    public string Category { get; set; } = "";
    public string Complexity { get; set; } = "";
    public decimal OptimisticHours { get; set; }
    public decimal PessimisticHours { get; set; }
}

public sealed class ActivityParameter
{
    public string Name { get; set; } = "";
    public decimal Coefficient { get; set; }
    public decimal HourlyRate { get; set; }
}

public sealed class ProjectSettings
{
    public decimal MarginPercent { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal AdditionalChargePercent { get; set; }
    public decimal SafetyCoefficient { get; set; }
    public decimal WorkHoursPerDay { get; set; } = 8m;
    public List<ActivityParameter> Activities { get; set; } = [];
    public List<ProfessionalProfile> ProfessionalProfiles { get; set; } = [];
    public List<TaxParameter> Taxes { get; set; } = [];
    public List<ComplexityRate> ComplexityRates { get; set; } = [];
    public List<HolidayItem> Holidays { get; set; } = [];

    public static ProjectSettings CreateDefaults()
    {
        return new ProjectSettings
        {
            MarginPercent = 0.35m,
            TaxPercent = 0.1105m,
            AdditionalChargePercent = 0.05m,
            SafetyCoefficient = 0.40m,
            Activities =
            [
                new() { Name = "Análise", Coefficient = 0.35m, HourlyRate = 115.68m },
                new() { Name = "Funcional", Coefficient = 0m, HourlyRate = 115.68m },
                new() { Name = "Desenvolvimento", Coefficient = 0m, HourlyRate = 65.32m },
                new() { Name = "Testes", Coefficient = 0.20m, HourlyRate = 65.32m },
                new() { Name = "Homologação", Coefficient = 0.30m, HourlyRate = 115.68m },
                new() { Name = "Documentação", Coefficient = 0.20m, HourlyRate = 65.32m },
                new() { Name = "Arquitetura", Coefficient = 0.20m, HourlyRate = 320.49m },
                new() { Name = "Gerenciamento do projeto", Coefficient = 0.20m, HourlyRate = 127.79m },
                new() { Name = "Instalação", Coefficient = 0m, HourlyRate = 65.32m }
            ],
            ProfessionalProfiles =
            [
                new() { Name = "Junior AD02", HourlyRate = 44.15m },
                new() { Name = "Pleno AD03", HourlyRate = 65.32m },
                new() { Name = "Senior AD04", HourlyRate = 115.68m },
                new() { Name = "Especialista AD05", HourlyRate = 190.11m },
                new() { Name = "Arquiteto ARC05", HourlyRate = 175.57m },
                new() { Name = "Arquiteto ARC06", HourlyRate = 320.49m },
                new() { Name = "Gerente de Projetos Senior PM04", HourlyRate = 127.79m },
                new() { Name = "Gerente de Projetos Especialista PM05", HourlyRate = 190.11m },
                new() { Name = "Gerente de Projetos Padrao PM06", HourlyRate = 271.08m }
            ],
            Taxes =
            [
                new() { Name = "PIS", Percent = 0.0065m },
                new() { Name = "COFINS", Percent = 0.03m },
                new() { Name = "Tributos adicionais não detalhados", Percent = 0.074m }
            ],
            ComplexityRates = CreateComplexityRates()
        };
    }

    private static List<ComplexityRate> CreateComplexityRates()
    {
        static ComplexityRate Rate(string category, string complexity, decimal optimistic, decimal pessimistic) =>
            new() { Category = category, Complexity = complexity, OptimisticHours = optimistic, PessimisticHours = pessimistic };

        return
        [
            Rate(WorkCategories.Standard, "Simples", 1, 2),
            Rate(WorkCategories.Standard, "Média", 3, 6),
            Rate(WorkCategories.Standard, "Complexa", 8, 12),

            Rate(WorkCategories.Configuration, "Muito Simples", 1, 2),
            Rate(WorkCategories.Configuration, "Simples", 2, 4),
            Rate(WorkCategories.Configuration, "Média", 4, 8),
            Rate(WorkCategories.Configuration, "Complexa", 8, 12),
            Rate(WorkCategories.Configuration, "Muito Complexa", 16, 24),

            Rate(WorkCategories.Workflow, "Muito Simples", 1, 2),
            Rate(WorkCategories.Workflow, "Simples", 2, 4),
            Rate(WorkCategories.Workflow, "Média", 4, 8),
            Rate(WorkCategories.Workflow, "Complexa", 8, 12),
            Rate(WorkCategories.Workflow, "Muito Complexa", 16, 24),

            Rate(WorkCategories.Customization, "Muito Simples", 1, 2),
            Rate(WorkCategories.Customization, "Simples", 4, 8),
            Rate(WorkCategories.Customization, "Média", 8, 12),
            Rate(WorkCategories.Customization, "Complexa", 16, 24),
            Rate(WorkCategories.Customization, "Muito Complexa", 24, 36),

            Rate(WorkCategories.Development, "Muito Simples", 2, 4),
            Rate(WorkCategories.Development, "Simples", 4, 8),
            Rate(WorkCategories.Development, "Média Baixa", 6, 12),
            Rate(WorkCategories.Development, "Média", 8, 16),
            Rate(WorkCategories.Development, "Complexa", 16, 24),
            Rate(WorkCategories.Development, "Muito Complexa", 24, 40),
            Rate(WorkCategories.Development, "Extremamente Complexa", 40, 80),

            Rate(WorkCategories.Installation, "Simples", 4, 8),
            Rate(WorkCategories.Installation, "Média", 8, 16),
            Rate(WorkCategories.Installation, "Complexa", 16, 32),

            Rate(WorkCategories.Report, "Simples", 4, 8),
            Rate(WorkCategories.Report, "Média", 8, 16),
            Rate(WorkCategories.Report, "Complexa", 16, 24),
            Rate(WorkCategories.Report, "Muito Complexa", 24, 40),
            Rate(WorkCategories.Report, "Extremamente Complexa", 40, 80)
        ];
    }

    public static List<HolidayItem> CreateNationalHolidays(int year)
    {
        var easter = CalculateEasterSunday(year);
        return
        [
            new() { Date = new DateTime(year, 1, 1), Name = "Confraternização Universal" },
            new() { Date = easter.AddDays(-48), Name = "Segunda-feira de Carnaval" },
            new() { Date = easter.AddDays(-47), Name = "Terça-feira de Carnaval" },
            new() { Date = easter.AddDays(-2), Name = "Sexta-feira Santa" },
            new() { Date = new DateTime(year, 4, 21), Name = "Tiradentes" },
            new() { Date = new DateTime(year, 5, 1), Name = "Dia do Trabalho" },
            new() { Date = easter.AddDays(60), Name = "Corpus Christi" },
            new() { Date = new DateTime(year, 9, 7), Name = "Independência do Brasil" },
            new() { Date = new DateTime(year, 10, 12), Name = "Nossa Senhora Aparecida" },
            new() { Date = new DateTime(year, 11, 2), Name = "Finados" },
            new() { Date = new DateTime(year, 11, 15), Name = "Proclamação da República" },
            new() { Date = new DateTime(year, 11, 20), Name = "Dia Nacional de Zumbi e da Consciência Negra" },
            new() { Date = new DateTime(year, 12, 25), Name = "Natal" }
        ];
    }

    private static DateTime CalculateEasterSunday(int year)
    {
        var a = year % 19;
        var b = year / 100;
        var c = year % 100;
        var d = b / 4;
        var e = b % 4;
        var f = (b + 8) / 25;
        var g = (b - f + 1) / 3;
        var h = (19 * a + b - d - g + 15) % 30;
        var i = c / 4;
        var k = c % 4;
        var l = (32 + 2 * e + 2 * i - h - k) % 7;
        var m = (a + 11 * h + 22 * l) / 451;
        var month = (h + l - 7 * m + 114) / 31;
        var day = (h + l - 7 * m + 114) % 31 + 1;
        return new DateTime(year, month, day);
    }
}

public enum EstimateScenario
{
    Optimistic,
    Average,
    Pessimistic
}

public sealed class ScenarioResult
{
    public EstimateScenario Scenario { get; init; }
    public decimal FunctionalHours { get; init; }
    public decimal DevelopmentHours { get; init; }
    public decimal InstallationHours { get; init; }
    public decimal SubtotalHours { get; init; }
    public decimal SafetyHours { get; init; }
    public decimal RawTotalHours { get; init; }
    public decimal RoundedTotalHours { get; init; }
    public decimal BaseCost { get; init; }
    public decimal EstimatedPrice { get; init; }
    public IReadOnlyDictionary<string, decimal> ActivityHours { get; init; } =
        new Dictionary<string, decimal>();
    public IReadOnlyDictionary<string, decimal> ActivityCosts { get; init; } =
        new Dictionary<string, decimal>();
    public IReadOnlyDictionary<string, decimal> RequirementActivityHours { get; init; } =
        new Dictionary<string, decimal>();
    public IReadOnlyDictionary<string, decimal> ProfileHours { get; init; } =
        new Dictionary<string, decimal>();
    public IReadOnlyDictionary<string, decimal> ProfileCosts { get; init; } =
        new Dictionary<string, decimal>();
}
