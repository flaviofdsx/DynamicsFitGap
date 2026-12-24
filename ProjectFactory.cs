namespace DynamicsFitGap;

public static class ProjectFactory
{
    public static ProjectDocument CreateNew()
    {
        return new ProjectDocument
        {
            Name = "",
            Settings = ProjectSettings.CreateDefaults()
        };
    }

    public static void EnsureActivityAssignments(ProjectDocument project, string requirementCode)
    {
        var existing = project.ActivityAssignments
            .Where(x => x.RequirementCode.Equals(requirementCode, StringComparison.OrdinalIgnoreCase))
            .Select(x => x.ActivityName)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (var activity in project.Settings.Activities)
        {
            if (existing.Contains(activity.Name))
                continue;

            var roleName = DefaultProfileName(activity.Name);
            var activitySpecificName = roleName.Length == 0 ? "" : $"{roleName} ({activity.Name})";
            var profileName = project.Settings.ProfessionalProfiles.Any(x =>
                x.Name.Equals(activitySpecificName, StringComparison.OrdinalIgnoreCase))
                ? activitySpecificName
                : roleName;
            if (profileName.Length > 0 && !project.Settings.ProfessionalProfiles.Any(x =>
                    x.Name.Equals(profileName, StringComparison.OrdinalIgnoreCase)))
                profileName = project.Settings.ProfessionalProfiles.FirstOrDefault()?.Name ?? "";

            project.ActivityAssignments.Add(new RequirementActivityAssignment
            {
                RequirementCode = requirementCode,
                ActivityName = activity.Name,
                ProfessionalProfile = profileName
            });
        }
    }

    public static void EnsureDefaults(ProjectDocument project)
    {
        ArgumentNullException.ThrowIfNull(project);
        if (project.Settings is null)
            throw new InvalidOperationException("O projeto não contém parâmetros.");
        if (project.Requirements is null)
            throw new InvalidOperationException("O projeto não contém a lista de requisitos.");
        if (project.Items is null)
            throw new InvalidOperationException("O projeto não contém a lista de itens.");
        var previousSchemaVersion = project.SchemaVersion;
        project.SchemaVersion = Math.Max(project.SchemaVersion, 5);
        if (project.ScheduleStartDate == default)
            project.ScheduleStartDate = DateTime.Today;

        project.ActivityAssignments ??= [];
        project.Settings.ProfessionalProfiles ??= [];
        project.Settings.Taxes ??= [];
        project.Settings.Holidays ??= [];
        project.Lifecycle ??= new ProjectLifecycle();
        if (string.IsNullOrWhiteSpace(project.Lifecycle.Stage) ||
            !LifecycleStages.All.Any(s => s.Equals(project.Lifecycle.Stage, StringComparison.OrdinalIgnoreCase)))
        {
            project.Lifecycle.Stage = LifecycleStages.Estimating;
        }
        if (string.IsNullOrWhiteSpace(project.Lifecycle.EstimationStartedAt))
        {
            project.Lifecycle.EstimationStartedAt = project.ScheduleStartDate.ToString("yyyy-MM-dd");
        }
        project.ProposalDetails ??= new ProposalDetails();
        if (previousSchemaVersion < 4)
        {
            var details = project.ProposalDetails;
            if (!string.IsNullOrWhiteSpace(details.Objective)) details.UseDefaultObjective = false;
            if (!string.IsNullOrWhiteSpace(details.Scope)) details.UseDefaultScope = false;
            if (!string.IsNullOrWhiteSpace(details.Assumptions)) details.UseDefaultAssumptions = false;
            if (!string.IsNullOrWhiteSpace(details.Responsibilities)) details.UseDefaultResponsibilities = false;
            if (!string.IsNullOrWhiteSpace(details.Deliverables)) details.UseDefaultDeliverables = false;
            if (!string.IsNullOrWhiteSpace(details.Risks)) details.UseDefaultRisks = false;
            if (!string.IsNullOrWhiteSpace(details.EstimatedDuration)) details.UseDefaultEstimatedDuration = false;
            if (!string.IsNullOrWhiteSpace(details.PaymentTerms)) details.UseDefaultPaymentTerms = false;
            if (!string.IsNullOrWhiteSpace(details.BillingMilestones)) details.UseDefaultBillingMilestones = false;
            if (details.ValidityDays != 30) details.UseDefaultValidityDays = false;
        }
        project.Settings.Activities ??= ProjectSettings.CreateDefaults().Activities;
        project.Settings.ComplexityRates ??= ProjectSettings.CreateDefaults().ComplexityRates;

        if (project.Settings.ProfessionalProfiles.Count == 0)
        {
            var defaults = ProjectSettings.CreateDefaults().ProfessionalProfiles;
            foreach (var profile in defaults)
            {
                var matchingActivity = profile.Name switch
                {
                    "Senior AD04" => "Análise",
                    "Pleno AD03" => "Desenvolvimento",
                    "Arquiteto ARC06" => "Arquitetura",
                    "Gerente de Projetos Senior PM04" => "Gerenciamento do projeto",
                    _ => ""
                };
                var existingActivity = project.Settings.Activities.FirstOrDefault(x =>
                    x.Name.Equals(matchingActivity, StringComparison.OrdinalIgnoreCase));
                if (existingActivity is not null)
                    profile.HourlyRate = existingActivity.HourlyRate;
            }
            foreach (var activity in project.Settings.Activities)
            {
                var roleName = DefaultProfileName(activity.Name);
                var role = defaults.FirstOrDefault(x =>
                    x.Name.Equals(roleName, StringComparison.OrdinalIgnoreCase));
                if (role is null || role.HourlyRate == activity.HourlyRate)
                    continue;

                var specificName = $"{roleName} ({activity.Name})";
                if (!defaults.Any(x => x.Name.Equals(specificName, StringComparison.OrdinalIgnoreCase)))
                    defaults.Add(new ProfessionalProfile { Name = specificName, HourlyRate = activity.HourlyRate });
            }
            project.Settings.ProfessionalProfiles = defaults;
        }
        if (project.Settings.Taxes.Count == 0)
        {
            project.Settings.Taxes.Add(new TaxParameter
            {
                Name = "Impostos (total)",
                Percent = project.Settings.TaxPercent
            });
        }

        foreach (var requirement in project.Requirements)
            EnsureActivityAssignments(project, requirement.Code);
    }

    public static int GenerateStandardItemsForRequirements(
        ProjectDocument project,
        string category,
        string complexity,
        bool resetOverrides = false)
    {
        EnsureDefaults(project);
        var validRate = FindOrFallbackComplexity(project.Settings, category, complexity);
        var generated = 0;

        foreach (var requirement in project.Requirements)
        {
            var hasItems = project.Items.Any(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase));
            if (!hasItems)
            {
                project.Items.Add(new FitGapItem
                {
                    RequirementCode = requirement.Code,
                    Description = string.IsNullOrWhiteSpace(requirement.Name) ? requirement.Code : requirement.Name,
                    Category = validRate.Category,
                    Complexity = validRate.Complexity
                });
                generated++;
            }

            EnsureActivityAssignments(project, requirement.Code);
            if (resetOverrides)
            {
                foreach (var assignment in project.ActivityAssignments.Where(x =>
                             x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase)))
                {
                    assignment.HoursOverride = null;
                }
            }
        }

        return generated;
    }

    private static ComplexityRate FindOrFallbackComplexity(
        ProjectSettings settings,
        string category,
        string complexity)
    {
        var exact = settings.ComplexityRates.FirstOrDefault(x =>
            x.Category.Equals(category, StringComparison.OrdinalIgnoreCase) &&
            x.Complexity.Equals(complexity, StringComparison.OrdinalIgnoreCase));
        if (exact is not null)
            return exact;

        var sameCategory = settings.ComplexityRates.FirstOrDefault(x =>
            x.Category.Equals(category, StringComparison.OrdinalIgnoreCase));
        return sameCategory ?? settings.ComplexityRates.First();
    }

    private static string DefaultProfileName(string activityName) =>
        activityName switch
        {
            "Análise" or "Funcional" or "Homologação" => "Senior AD04",
            "Desenvolvimento" or "Testes" or "Documentação" or "Instalação" => "Pleno AD03",
            "Arquitetura" => "Arquiteto ARC06",
            "Gerenciamento do projeto" => "Gerente de Projetos Senior PM04",
            _ => "Senior AD04"
        };
}
