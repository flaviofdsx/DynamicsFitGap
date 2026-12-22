namespace DynamicsFitGap;

public sealed class ScheduledActivity
{
    public string RequirementCode { get; init; } = "";
    public string RequirementName { get; init; } = "";
    public string ActivityName { get; init; } = "";
    public string ProfessionalProfile { get; init; } = "";
    public decimal Hours { get; init; }
    public DateTime StartAt { get; init; }
    public DateTime FinishAt { get; init; }
    public decimal WorkingDays { get; init; }
}

public sealed class ProjectSchedule
{
    public DateTime StartAt { get; init; }
    public DateTime? FinishAt { get; init; }
    public int ElapsedBusinessDays { get; init; }
    public decimal WorkHoursPerDay { get; init; } = 8m;
    public IReadOnlyList<ScheduledActivity> Activities { get; init; } = [];
    public IReadOnlySet<DateTime> Holidays { get; init; } = new HashSet<DateTime>();
}

public static class ScheduleGenerator
{
    private static readonly TimeSpan WorkdayStart = TimeSpan.FromHours(9);

    public static ProjectSchedule Generate(ProjectDocument project)
    {
        Estimator.ValidateProject(project);

        var estimate = Estimator.Calculate(project, EstimateScenario.Average);
        var holidays = (project.Settings.Holidays ?? [])
            .Select(x => x.Date.Date)
            .ToHashSet();
        var startAt = NextWorkingTime(project.ScheduleStartDate.Date, project.Settings.WorkHoursPerDay, holidays);
        var profiles = project.Settings.ProfessionalProfiles.ToDictionary(x => x.Name, StringComparer.OrdinalIgnoreCase);
        var assignments = project.ActivityAssignments.ToDictionary(
            x => $"{x.RequirementCode}\0{x.ActivityName}", StringComparer.OrdinalIgnoreCase);
        var nodes = new List<TaskNode>();
        var requirementIndices = project.Requirements
            .Select((requirement, index) => (requirement.Code, index))
            .ToDictionary(x => x.Code, x => x.index, StringComparer.OrdinalIgnoreCase);
        var activityIndices = project.Settings.Activities
            .Select((activity, index) => (activity.Name, index))
            .ToDictionary(x => x.Name, x => x.index, StringComparer.OrdinalIgnoreCase);

        foreach (var requirement in project.Requirements)
        {
            foreach (var activity in project.Settings.Activities)
            {
                var key = $"{requirement.Code}\0{activity.Name}";
                var hours = estimate.RequirementActivityHours.GetValueOrDefault(key);
                if (hours <= 0)
                    continue;

                var assignment = assignments.GetValueOrDefault(key);
                var profileName = string.IsNullOrWhiteSpace(assignment?.ProfessionalProfile)
                    ? activity.Name
                    : assignment.ProfessionalProfile;
                var capacity = profiles.TryGetValue(profileName, out var profile)
                    ? profile.ParallelCapacity
                    : 1;
                nodes.Add(new TaskNode
                {
                    RequirementCode = requirement.Code,
                    RequirementName = requirement.Name,
                    ActivityName = activity.Name,
                    ProfileName = profileName,
                    Hours = hours,
                    RequirementIndex = requirementIndices[requirement.Code],
                    ActivityIndex = activityIndices[activity.Name],
                    Phase = GetPhase(activity.Name),
                    Capacity = capacity
                });
            }
        }

        AddRequirementDependencies(nodes);
        var resourceAvailability = new Dictionary<string, List<DateTime>>(StringComparer.OrdinalIgnoreCase);
        var scheduled = new List<ScheduledActivity>(nodes.Count);
        var remaining = new HashSet<TaskNode>(nodes);

        while (remaining.Count > 0)
        {
            var ready = remaining
                .Where(x => x.Dependencies.All(d => d.Scheduled is not null))
                .Select(x => CreateCandidate(x, startAt, project.Settings.WorkHoursPerDay, resourceAvailability, holidays))
                .OrderBy(x => x.StartAt)
                .ThenBy(x => x.Node.RequirementIndex)
                .ThenBy(x => x.Node.Phase)
                .ThenBy(x => x.Node.ActivityIndex)
                .FirstOrDefault();

            if (ready is null)
                throw new InvalidOperationException("Não foi possível resolver as dependências do cronograma.");

            var node = ready.Node;
            var finishAt = AddWorkingHours(ready.StartAt, node.Hours, project.Settings.WorkHoursPerDay, holidays);
            node.Scheduled = new ScheduledActivity
            {
                RequirementCode = node.RequirementCode,
                RequirementName = node.RequirementName,
                ActivityName = node.ActivityName,
                ProfessionalProfile = node.ProfileName,
                Hours = node.Hours,
                StartAt = ready.StartAt,
                FinishAt = finishAt,
                WorkingDays = node.Hours / project.Settings.WorkHoursPerDay
            };
            resourceAvailability[node.ProfileName][ready.ResourceIndex] = finishAt;
            scheduled.Add(node.Scheduled);
            remaining.Remove(node);
        }

        var ordered = scheduled
            .OrderBy(x => x.StartAt)
            .ThenBy(x => requirementIndices[x.RequirementCode])
            .ThenBy(x => x.ActivityName, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
        var finish = ordered.Count == 0 ? (DateTime?)null : ordered.Max(x => x.FinishAt);

        return new ProjectSchedule
        {
            StartAt = startAt,
            FinishAt = finish,
            ElapsedBusinessDays = finish is DateTime last ? CountBusinessDays(startAt.Date, last.Date, holidays) : 0,
            WorkHoursPerDay = project.Settings.WorkHoursPerDay,
            Activities = ordered,
            Holidays = holidays
        };
    }

    private static Candidate CreateCandidate(
        TaskNode node,
        DateTime projectStart,
        decimal workHoursPerDay,
        IDictionary<string, List<DateTime>> availability,
        IReadOnlySet<DateTime> holidays)
    {
        if (!availability.TryGetValue(node.ProfileName, out var slots))
        {
            slots = Enumerable.Repeat(projectStart, node.Capacity).ToList();
            availability.Add(node.ProfileName, slots);
        }

        var resourceIndex = 0;
        for (var index = 1; index < slots.Count; index++)
        {
            if (slots[index] < slots[resourceIndex])
                resourceIndex = index;
        }

        var earliestDependencyFinish = node.Dependencies
            .Select(x => x.Scheduled!.FinishAt)
            .DefaultIfEmpty(projectStart)
            .Max();
        var start = NextWorkingTime(
            slots[resourceIndex] > earliestDependencyFinish ? slots[resourceIndex] : earliestDependencyFinish,
            workHoursPerDay,
            holidays);
        return new Candidate(node, resourceIndex, start);
    }

    private static void AddRequirementDependencies(IEnumerable<TaskNode> nodes)
    {
        foreach (var requirementTasks in nodes.GroupBy(x => x.RequirementCode, StringComparer.OrdinalIgnoreCase))
        {
            TaskNode? previous = null;
            foreach (var node in requirementTasks
                         .Where(x => !x.ActivityName.Equals("Gerenciamento do projeto", StringComparison.OrdinalIgnoreCase))
                         .OrderBy(x => x.Phase)
                         .ThenBy(x => x.ActivityIndex))
            {
                if (previous is not null)
                    node.Dependencies.Add(previous);
                previous = node;
            }
        }
    }

    private static int GetPhase(string activityName) =>
        activityName switch
        {
            "Análise" => 0,
            "Funcional" => 1,
            "Arquitetura" => 2,
            "Desenvolvimento" => 3,
            "Testes" => 4,
            "Homologação" => 5,
            "Documentação" => 6,
            "Instalação" => 8,
            "Gerenciamento do projeto" => -1,
            _ => 7
        };

    private static bool IsNonWorkingDay(DateTime date, IReadOnlySet<DateTime> holidays) =>
        date.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday || holidays.Contains(date.Date);

    private static DateTime NextWorkingTime(DateTime value, decimal workHoursPerDay, IReadOnlySet<DateTime> holidays)
    {
        var endOfWorkday = WorkdayStart.Add(TimeSpan.FromHours((double)workHoursPerDay));
        var current = value;
        while (true)
        {
            if (IsNonWorkingDay(current, holidays))
            {
                current = current.Date.AddDays(1).Add(WorkdayStart);
                continue;
            }

            var dayStart = current.Date.Add(WorkdayStart);
            var dayEnd = current.Date.Add(endOfWorkday);
            if (current < dayStart)
                return dayStart;
            if (current >= dayEnd)
            {
                current = current.Date.AddDays(1).Add(WorkdayStart);
                continue;
            }
            return current;
        }
    }

    private static DateTime AddWorkingHours(DateTime start, decimal hours, decimal workHoursPerDay, IReadOnlySet<DateTime> holidays)
    {
        var current = NextWorkingTime(start, workHoursPerDay, holidays);
        var remaining = hours;
        var workdayEnd = WorkdayStart.Add(TimeSpan.FromHours((double)workHoursPerDay));

        while (remaining > 0)
        {
            var endOfDay = current.Date.Add(workdayEnd);
            var available = (decimal)(endOfDay - current).TotalHours;
            if (remaining <= available)
                return current.AddHours((double)remaining);

            remaining -= available;
            current = NextWorkingTime(endOfDay, workHoursPerDay, holidays);
        }

        return current;
    }

    private static int CountBusinessDays(DateTime start, DateTime finish, IReadOnlySet<DateTime> holidays)
    {
        var count = 0;
        for (var date = start.Date; date <= finish.Date; date = date.AddDays(1))
        {
            if (!IsNonWorkingDay(date, holidays))
                count++;
        }
        return count;
    }

    private sealed class TaskNode
    {
        public string RequirementCode { get; init; } = "";
        public string RequirementName { get; init; } = "";
        public string ActivityName { get; init; } = "";
        public string ProfileName { get; init; } = "";
        public decimal Hours { get; init; }
        public int RequirementIndex { get; init; }
        public int ActivityIndex { get; init; }
        public int Phase { get; init; }
        public int Capacity { get; init; }
        public List<TaskNode> Dependencies { get; } = [];
        public ScheduledActivity? Scheduled { get; set; }
    }

    private sealed record Candidate(TaskNode Node, int ResourceIndex, DateTime StartAt);
}
