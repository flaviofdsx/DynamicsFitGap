namespace DynamicsFitGap;

public static class Estimator
{
    private const decimal RoundingIntervalHours = 0.5m;

    public static ScenarioResult Calculate(ProjectDocument project, EstimateScenario scenario)
    {
        ValidateProject(project);

        decimal functional = 0;
        decimal development = 0;
        decimal installation = 0;

        var requirementActivityHours = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        var profileHours = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        var profileCosts = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        var activityHours = project.Settings.Activities.ToDictionary(
            x => x.Name, _ => 0m, StringComparer.OrdinalIgnoreCase);
        var activityCosts = project.Settings.Activities.ToDictionary(
            x => x.Name, _ => 0m, StringComparer.OrdinalIgnoreCase);
        var baseCost = 0m;

        foreach (var item in project.Items)
        {
            var hours = GetItemHours(project.Settings, item, scenario);
            if (item.Category == WorkCategories.Development)
                development += hours;
            else if (item.Category == WorkCategories.Installation)
                installation += hours;
            else
                functional += hours;
        }

        var assignments = project.ActivityAssignments.ToDictionary(
            x => $"{x.RequirementCode}\0{x.ActivityName}", StringComparer.OrdinalIgnoreCase);
        var profiles = project.Settings.ProfessionalProfiles.ToDictionary(
            x => x.Name, StringComparer.OrdinalIgnoreCase);

        foreach (var requirement in project.Requirements)
        {
            var requirementItems = project.Items.Where(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase));
            var requirementFunctional = requirementItems
                .Where(x => x.Category != WorkCategories.Development && x.Category != WorkCategories.Installation)
                .Sum(x => GetItemHours(project.Settings, x, scenario));
            var requirementDevelopment = requirementItems
                .Where(x => x.Category == WorkCategories.Development)
                .Sum(x => GetItemHours(project.Settings, x, scenario));
            var requirementInstallation = requirementItems
                .Where(x => x.Category == WorkCategories.Installation)
                .Sum(x => GetItemHours(project.Settings, x, scenario));
            var directEffort = requirementFunctional + requirementDevelopment;

            foreach (var activity in project.Settings.Activities)
            {
                var hours = activity.Name switch
                {
                    "Funcional" => requirementFunctional,
                    "Desenvolvimento" => requirementDevelopment,
                    "Instalação" => requirementInstallation,
                    _ => directEffort * activity.Coefficient
                };
                var key = $"{requirement.Code}\0{activity.Name}";
                if (assignments.TryGetValue(key, out var assignment) && assignment.HoursOverride is decimal overrideHours)
                    hours = overrideHours;

                requirementActivityHours[key] = hours;
                activityHours[activity.Name] += hours;

                var profileName = assignments.TryGetValue(key, out assignment)
                    ? assignment.ProfessionalProfile
                    : "";
                var rate = !string.IsNullOrWhiteSpace(profileName) && profiles.TryGetValue(profileName, out var profile)
                    ? profile.HourlyRate
                    : activity.HourlyRate;
                var cost = hours * rate;
                baseCost += cost;
                activityCosts[activity.Name] += cost;

                var reportingName = string.IsNullOrWhiteSpace(profileName) ? activity.Name : profileName;
                profileHours[reportingName] = profileHours.GetValueOrDefault(reportingName) + hours;
                profileCosts[reportingName] = profileCosts.GetValueOrDefault(reportingName) + cost;
            }
        }

        var subtotalHours = activityHours.Values.Sum();
        var safetyHours = subtotalHours * project.Settings.SafetyCoefficient;
        var rawTotalHours = subtotalHours + safetyHours;

        var costWithSafety = baseCost * (1 + project.Settings.SafetyCoefficient);
        var adjustedCost = costWithSafety * (1 + project.Settings.AdditionalChargePercent);
        var marginValue = adjustedCost * (1 + project.Settings.MarginPercent);
        var estimatedPrice = marginValue / (1 - project.Settings.TaxPercent);

        return new ScenarioResult
        {
            Scenario = scenario,
            FunctionalHours = functional,
            DevelopmentHours = development,
            InstallationHours = installation,
            SubtotalHours = subtotalHours,
            SafetyHours = safetyHours,
            RawTotalHours = rawTotalHours,
            RoundedTotalHours = RoundToNearestHalfHour(rawTotalHours),
            BaseCost = baseCost,
            EstimatedPrice = estimatedPrice,
            ActivityHours = activityHours,
            ActivityCosts = activityCosts,
            RequirementActivityHours = requirementActivityHours,
            ProfileHours = profileHours,
            ProfileCosts = profileCosts
        };
    }

    public static decimal GetItemHours(ProjectSettings settings, FitGapItem item, EstimateScenario scenario)
    {
        var rate = settings.ComplexityRates.FirstOrDefault(x =>
            x.Category.Equals(item.Category, StringComparison.OrdinalIgnoreCase) &&
            x.Complexity.Equals(item.Complexity, StringComparison.OrdinalIgnoreCase));

        if (rate is null)
            throw new InvalidOperationException(
                $"Não há parâmetros para a categoria '{item.Category}' e complexidade '{item.Complexity}'.");

        var standardOptimistic = rate.OptimisticHours;
        var standardPessimistic = rate.PessimisticHours;
        var finalOptimistic = item.MeasuredOptimisticHours is decimal measuredOptimistic
            ? (standardOptimistic + measuredOptimistic) / 2
            : standardOptimistic;
        var finalPessimistic = item.MeasuredPessimisticHours is decimal measuredPessimistic
            ? (standardPessimistic + measuredPessimistic) / 2
            : standardPessimistic;

        return scenario switch
        {
            EstimateScenario.Optimistic => finalOptimistic,
            EstimateScenario.Pessimistic => finalPessimistic,
            EstimateScenario.Average => (finalOptimistic + finalPessimistic) / 2,
            _ => throw new ArgumentOutOfRangeException(nameof(scenario))
        };
    }

    public static decimal RoundToNearestHalfHour(decimal hours) =>
        Math.Round(hours / RoundingIntervalHours, MidpointRounding.AwayFromZero) * RoundingIntervalHours;

    public static void ValidateProject(ProjectDocument project)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(project.Settings);
        ArgumentNullException.ThrowIfNull(project.Requirements);
        ArgumentNullException.ThrowIfNull(project.Items);
        ArgumentNullException.ThrowIfNull(project.ActivityAssignments);
        ArgumentNullException.ThrowIfNull(project.Settings.ProfessionalProfiles);
        ArgumentNullException.ThrowIfNull(project.Settings.Taxes);
        ArgumentNullException.ThrowIfNull(project.Settings.Holidays);
        ArgumentNullException.ThrowIfNull(project.ProposalDetails);

        var requirementCodes = project.Requirements.Select(x => x.Code).ToHashSet(StringComparer.OrdinalIgnoreCase);
        if (project.Settings.TaxPercent < 0 || project.Settings.TaxPercent >= 1)
            throw new InvalidOperationException("O imposto deve ser maior ou igual a 0% e menor que 100%.");
        if (project.Settings.Taxes.Any(x => string.IsNullOrWhiteSpace(x.Name) || x.Percent < 0) ||
            project.Settings.Taxes.Sum(x => x.Percent) != project.Settings.TaxPercent)
            throw new InvalidOperationException("Revise os impostos: nomes devem estar preenchidos e a soma deve corresponder ao total.");
        if (ProposalTemplates.ValidityDays(project) < 1)
            throw new InvalidOperationException("A validade da proposta deve ser de pelo menos 1 dia.");
        if (project.Settings.MarginPercent < 0 || project.Settings.AdditionalChargePercent < 0 ||
            project.Settings.SafetyCoefficient < 0)
            throw new InvalidOperationException("Margem, adicional e coeficiente de segurança não podem ser negativos.");
        if (project.Settings.WorkHoursPerDay <= 0 || project.Settings.WorkHoursPerDay > 12)
            throw new InvalidOperationException("A jornada diária deve ser maior que zero e menor ou igual a 12 horas.");
        if (project.Settings.Activities.GroupBy(x => x.Name, StringComparer.OrdinalIgnoreCase).Any(x => x.Count() > 1))
            throw new InvalidOperationException("Há atividades duplicadas nos parâmetros do projeto.");
        if (project.Settings.ProfessionalProfiles.Any(x => string.IsNullOrWhiteSpace(x.Name)) ||
            project.Settings.ProfessionalProfiles.GroupBy(x => x.Name, StringComparer.OrdinalIgnoreCase).Any(x => x.Count() > 1))
            throw new InvalidOperationException("Os perfis profissionais precisam ter nomes únicos.");
        if (project.Settings.ProfessionalProfiles.Any(x =>
                x.HourlyRate < 0 || x.ParallelCapacity < 1 || x.ParallelCapacity > 1000))
            throw new InvalidOperationException(
                "Tarifas não podem ser negativas e a capacidade paralela do perfil deve estar entre 1 e 1.000.");
        if (project.ActivityAssignments
            .GroupBy(x => $"{x.RequirementCode}\0{x.ActivityName}", StringComparer.OrdinalIgnoreCase)
            .Any(x => x.Count() > 1))
            throw new InvalidOperationException("Há atividades duplicadas para o mesmo requisito.");
        var activityNames = project.Settings.Activities.Select(x => x.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var profileNames = project.Settings.ProfessionalProfiles.Select(x => x.Name).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var assignment in project.ActivityAssignments)
        {
            if (!requirementCodes.Contains(assignment.RequirementCode) ||
                !activityNames.Contains(assignment.ActivityName))
                throw new InvalidOperationException("Uma alocação referencia um requisito ou atividade inexistente.");
            if (!string.IsNullOrWhiteSpace(assignment.ProfessionalProfile) &&
                !profileNames.Contains(assignment.ProfessionalProfile))
                throw new InvalidOperationException(
                    $"O perfil profissional '{assignment.ProfessionalProfile}' não está configurado.");
            if (assignment.HoursOverride < 0)
                throw new InvalidOperationException("As horas ajustadas por atividade não podem ser negativas.");
        }
        if (project.Settings.ComplexityRates
            .GroupBy(x => $"{x.Category}\0{x.Complexity}", StringComparer.OrdinalIgnoreCase)
            .Any(x => x.Count() > 1))
            throw new InvalidOperationException("Há combinações duplicadas de categoria e complexidade.");
        if (project.Settings.Activities.Any(x => x.Coefficient < 0 || x.HourlyRate < 0))
            throw new InvalidOperationException("Coeficientes e tarifas não podem ser negativos.");
        if (project.Settings.ComplexityRates.Any(x =>
                x.OptimisticHours < 0 || x.PessimisticHours < x.OptimisticHours))
            throw new InvalidOperationException("As horas pessimistas devem ser maiores ou iguais às otimistas.");

        if (project.Requirements.Any(x => string.IsNullOrWhiteSpace(x.Code)))
            throw new InvalidOperationException("Todo requisito precisa ter um código.");
        if (project.Requirements.GroupBy(x => x.Code, StringComparer.OrdinalIgnoreCase).Any(x => x.Count() > 1))
            throw new InvalidOperationException("Há códigos de requisito duplicados.");
        foreach (var item in project.Items)
        {
            if (string.IsNullOrWhiteSpace(item.RequirementCode) || !requirementCodes.Contains(item.RequirementCode))
                throw new InvalidOperationException(
                    $"O item '{item.Description}' referencia um requisito inexistente: '{item.RequirementCode}'.");
            if (item.MeasuredOptimisticHours < 0 || item.MeasuredPessimisticHours < 0)
                throw new InvalidOperationException("As horas medidas não podem ser negativas.");
            if (item.MeasuredOptimisticHours is decimal optimistic &&
                item.MeasuredPessimisticHours is decimal pessimistic &&
                pessimistic < optimistic)
                throw new InvalidOperationException("A medição pessimista deve ser maior ou igual à otimista.");

            _ = GetItemHours(project.Settings, item, EstimateScenario.Optimistic);
            _ = GetItemHours(project.Settings, item, EstimateScenario.Pessimistic);
        }
    }

}
