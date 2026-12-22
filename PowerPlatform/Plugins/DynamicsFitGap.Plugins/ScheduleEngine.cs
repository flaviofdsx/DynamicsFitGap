using System;
using System.Collections.Generic;
using System.Linq;

namespace DynamicsFitGap.Plugins
{
    public sealed class PluginTaskInput
    {
        public Guid EstimateId { get; set; }
        public Guid RequirementId { get; set; }
        public string RequirementCode { get; set; } = "";
        public int RequirementOrder { get; set; }
        public string ActivityName { get; set; } = "";
        public int? ActivityChoiceValue { get; set; }
        public int ActivityOrder { get; set; }
        public string ResourceKey { get; set; } = "";
        public int Capacity { get; set; } = 1;
        public decimal DailyHours { get; set; } = 8m;
        public decimal Hours { get; set; }
    }

    public sealed class PluginScheduledItem
    {
        public PluginTaskInput Task { get; set; } = new PluginTaskInput();
        public DateTime StartAt { get; set; }
        public DateTime FinishAt { get; set; }
        public int ParallelGroup { get; set; }
    }

    public static class ScheduleEngine
    {
        private const int WorkdayStartHour = 9;
        private const decimal DefaultWorkHoursPerDay = 8m;

        public static List<PluginScheduledItem> CalculateSchedule(
            DateTime projectStart,
            IList<PluginTaskInput> tasks,
            ISet<DateTime> holidays)
        {
            var holidayDates = new HashSet<DateTime>(
                (holidays ?? new HashSet<DateTime>()).Select(d => d.Date));
            var startAt = NextWorkingTime(projectStart, DefaultWorkHoursPerDay, holidayDates);

            var nodes = tasks
                .Where(t => t != null && t.Hours > 0)
                .Select((task, idx) => new TaskNode { Task = task, Index = idx })
                .ToList();

            foreach (var group in nodes.GroupBy(n =>
                         n.Task.RequirementId != Guid.Empty
                             ? n.Task.RequirementId.ToString("N")
                             : (n.Task.RequirementCode ?? "")))
            {
                TaskNode previous = null;
                foreach (var node in group
                             .Where(n => !IsProjectManagement(n.Task.ActivityName))
                             .OrderBy(n => n, TaskNodeComparer.Instance))
                {
                    if (previous != null)
                        node.Dependencies.Add(previous);
                    previous = node;
                }
            }

            var availability = new Dictionary<string, List<DateTime>>(StringComparer.OrdinalIgnoreCase);
            var remaining = new List<TaskNode>(nodes);

            while (remaining.Count > 0)
            {
                Candidate best = null;
                foreach (var node in remaining)
                {
                    if (!node.Dependencies.All(d => d.Scheduled != null))
                        continue;

                    var candidate = CreateCandidate(node, startAt, availability, holidayDates);
                    if (best == null ||
                        candidate.StartAt < best.StartAt ||
                        (candidate.StartAt == best.StartAt &&
                         TaskNodeComparer.Instance.Compare(candidate.Node, best.Node) < 0))
                    {
                        best = candidate;
                    }
                }

                if (best == null)
                    throw new InvalidOperationException("Não foi possível resolver as dependências do cronograma.");

                var dailyHours = best.Node.Task.DailyHours > 0 && best.Node.Task.DailyHours <= 12
                    ? best.Node.Task.DailyHours
                    : DefaultWorkHoursPerDay;
                var finishAt = AddWorkingHours(best.StartAt, best.Node.Task.Hours, dailyHours, holidayDates);
                best.Node.Scheduled = new PluginScheduledItem
                {
                    Task = best.Node.Task,
                    StartAt = best.StartAt,
                    FinishAt = finishAt,
                    ParallelGroup = best.ResourceIndex + 1
                };
                availability[best.ResourceKey][best.ResourceIndex] = finishAt;
                remaining.Remove(best.Node);
            }

            return nodes
                .Select(n => n.Scheduled)
                .OrderBy(s => s.StartAt)
                .ThenBy(s => s.Task.RequirementOrder)
                .ThenBy(s => s.Task.ActivityOrder)
                .ToList();
        }

        public static DateTime NextWorkingTime(DateTime value, decimal dailyHours, ISet<DateTime> holidays)
        {
            var current = value;
            while (true)
            {
                if (IsNonWorkingDay(current.Date, holidays))
                {
                    current = current.Date.AddDays(1).AddHours(WorkdayStartHour);
                    continue;
                }

                var dayStart = current.Date.AddHours(WorkdayStartHour);
                var dayEnd = dayStart.AddHours((double)dailyHours);
                if (current < dayStart)
                    return dayStart;
                if (current >= dayEnd)
                {
                    current = current.Date.AddDays(1).AddHours(WorkdayStartHour);
                    continue;
                }
                return current;
            }
        }

        public static DateTime AddWorkingHours(DateTime startAt, decimal hours, decimal dailyHours, ISet<DateTime> holidays)
        {
            var current = NextWorkingTime(startAt, dailyHours, holidays);
            var remaining = hours;
            while (remaining > 0)
            {
                var startOfDay = current.Date.AddHours(WorkdayStartHour);
                var endOfDay = startOfDay.AddHours((double)dailyHours);
                var available = (decimal)(endOfDay - current).TotalHours;
                if (remaining <= available)
                    return current.AddHours((double)remaining);

                remaining -= available;
                current = NextWorkingTime(endOfDay, dailyHours, holidays);
            }
            return current;
        }

        private static bool IsNonWorkingDay(DateTime date, ISet<DateTime> holidays) =>
            date.DayOfWeek == DayOfWeek.Saturday ||
            date.DayOfWeek == DayOfWeek.Sunday ||
            (holidays != null && holidays.Contains(date.Date));

        private static Candidate CreateCandidate(
            TaskNode node,
            DateTime projectStart,
            IDictionary<string, List<DateTime>> availability,
            ISet<DateTime> holidays)
        {
            var task = node.Task;
            var key = !string.IsNullOrWhiteSpace(task.ResourceKey)
                ? task.ResourceKey
                : "unassigned|" + task.EstimateId.ToString("N");
            var capacity = Math.Max(1, Math.Min(1000, task.Capacity));

            if (!availability.TryGetValue(key, out var slots))
            {
                slots = Enumerable.Repeat(projectStart, capacity).ToList();
                availability[key] = slots;
            }

            var resourceIndex = 0;
            for (var i = 1; i < slots.Count; i++)
            {
                if (slots[i] < slots[resourceIndex])
                    resourceIndex = i;
            }

            var dependencyFinish = node.Dependencies.Count == 0
                ? projectStart
                : node.Dependencies.Max(d => d.Scheduled.FinishAt);
            var availableAt = slots[resourceIndex] > dependencyFinish
                ? slots[resourceIndex]
                : dependencyFinish;
            var dailyHours = task.DailyHours > 0 && task.DailyHours <= 12
                ? task.DailyHours
                : DefaultWorkHoursPerDay;

            return new Candidate
            {
                Node = node,
                ResourceKey = key,
                ResourceIndex = resourceIndex,
                StartAt = NextWorkingTime(availableAt, dailyHours, holidays)
            };
        }

        private static bool IsProjectManagement(string activityName) =>
            string.Equals((activityName ?? "").Trim(), "Gerenciamento do projeto", StringComparison.OrdinalIgnoreCase);

        public static int GetPhase(string activityName)
        {
            var normalized = (activityName ?? "").Trim().ToLowerInvariant();
            switch (normalized)
            {
                case "gerenciamento do projeto": return -1;
                case "análise":
                case "analise": return 0;
                case "funcional": return 1;
                case "arquitetura": return 2;
                case "desenvolvimento": return 3;
                case "testes": return 4;
                case "homologação":
                case "homologacao": return 5;
                case "documentação":
                case "documentacao": return 6;
                case "instalação":
                case "instalacao": return 8;
                default: return 7;
            }
        }

        private sealed class TaskNode
        {
            public PluginTaskInput Task { get; set; }
            public int Index { get; set; }
            public List<TaskNode> Dependencies { get; } = new List<TaskNode>();
            public PluginScheduledItem Scheduled { get; set; }
        }

        private sealed class Candidate
        {
            public TaskNode Node { get; set; }
            public string ResourceKey { get; set; }
            public int ResourceIndex { get; set; }
            public DateTime StartAt { get; set; }
        }

        private sealed class TaskNodeComparer : IComparer<TaskNode>
        {
            public static readonly TaskNodeComparer Instance = new TaskNodeComparer();

            public int Compare(TaskNode left, TaskNode right)
            {
                if (ReferenceEquals(left, right)) return 0;
                var c = left.Task.RequirementOrder.CompareTo(right.Task.RequirementOrder);
                if (c != 0) return c;
                c = GetPhase(left.Task.ActivityName).CompareTo(GetPhase(right.Task.ActivityName));
                if (c != 0) return c;
                c = left.Task.ActivityOrder.CompareTo(right.Task.ActivityOrder);
                if (c != 0) return c;
                return left.Task.EstimateId.CompareTo(right.Task.EstimateId);
            }
        }
    }
}
