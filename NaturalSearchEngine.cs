using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace DynamicsFitGap;

public sealed record PortfolioSummaryItem(
    string FilePath,
    string ProposalCode,
    string Name,
    string Client,
    string Stage,
    string SdmName,
    string ClientRecipientName,
    string EstimationStartedAt,
    string SentToClientAt,
    decimal AverageHours,
    decimal EstimatedPrice);

public sealed record FunnelStageSummary(
    string Stage,
    int Count,
    decimal Hours,
    decimal Value,
    decimal SharePercent);

public sealed record PortfolioFunnelResult(
    int TotalCount,
    decimal TotalHours,
    decimal TotalValue,
    int WaitingClientCount,
    decimal WaitingClientValue,
    int GoCount,
    decimal GoValue,
    int NoGoCount,
    decimal NoGoValue,
    decimal ConversionRatePercent,
    IReadOnlyList<FunnelStageSummary> Stages);

public sealed record NaturalQueryAnswer(
    string MatchedIntent,
    string AnswerText,
    IReadOnlyList<string> Headers,
    IReadOnlyList<string[]> Rows);

public static class NaturalSearchEngine
{
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    public static PortfolioFunnelResult ComputeFunnel(IReadOnlyList<PortfolioSummaryItem> items)
    {
        var counts = LifecycleStages.All.ToDictionary(s => s, _ => 0, StringComparer.OrdinalIgnoreCase);
        var hours = LifecycleStages.All.ToDictionary(s => s, _ => 0m, StringComparer.OrdinalIgnoreCase);
        var values = LifecycleStages.All.ToDictionary(s => s, _ => 0m, StringComparer.OrdinalIgnoreCase);

        decimal totalHours = 0m;
        decimal totalValue = 0m;
        foreach (var item in items)
        {
            var st = LifecycleStages.All.FirstOrDefault(s =>
                s.Equals(item.Stage, StringComparison.OrdinalIgnoreCase)) ?? LifecycleStages.Estimating;
            counts[st]++;
            hours[st] += item.AverageHours;
            values[st] += item.EstimatedPrice;
            totalHours += item.AverageHours;
            totalValue += item.EstimatedPrice;
        }

        var stageRows = LifecycleStages.All.Select(st =>
        {
            var share = totalValue > 0
                ? Math.Round(values[st] / totalValue * 100m, 1)
                : (items.Count > 0 ? Math.Round((decimal)counts[st] / items.Count * 100m, 1) : 0m);
            return new FunnelStageSummary(st, counts[st], Math.Round(hours[st], 1), Math.Round(values[st], 2), share);
        }).ToList();

        var goCount = counts[LifecycleStages.Go];
        var noGoCount = counts[LifecycleStages.NoGo];
        var decided = goCount + noGoCount;
        var conv = decided > 0 ? Math.Round((decimal)goCount / decided * 100m, 1) : 0m;

        return new PortfolioFunnelResult(
            items.Count,
            Math.Round(totalHours, 1),
            Math.Round(totalValue, 2),
            counts[LifecycleStages.SentToClient],
            Math.Round(values[LifecycleStages.SentToClient], 2),
            goCount,
            Math.Round(values[LifecycleStages.Go], 2),
            noGoCount,
            Math.Round(values[LifecycleStages.NoGo], 2),
            conv,
            stageRows);
    }

    public static NaturalQueryAnswer Answer(
        string query,
        IReadOnlyList<PortfolioSummaryItem> portfolio,
        ProjectDocument activeProject)
    {
        ProjectFactory.EnsureDefaults(activeProject);
        var q = StripAccents(query);
        ScenarioResult? avg = null;
        try { avg = Estimator.Calculate(activeProject, EstimateScenario.Average); } catch { }

        var effectivePortfolio = portfolio.Count > 0
            ? portfolio
            : [new PortfolioSummaryItem(
                "",
                activeProject.ProposalCode,
                activeProject.Name,
                activeProject.Client,
                activeProject.Lifecycle.Stage,
                activeProject.Lifecycle.SdmName,
                activeProject.Lifecycle.ClientRecipientName,
                activeProject.Lifecycle.EstimationStartedAt,
                activeProject.Lifecycle.SentToClientAt,
                avg?.RoundedTotalHours ?? 0m,
                avg?.EstimatedPrice ?? 0m)];

        // 1. Official Cost Tiers / Profiles
        if (Regex.IsMatch(q, @"(custo|custos|tarifa|tarifas|valor hora|perfil|perfis|profissiona|arquiteto|arc0|ad0|pm0|junior|pleno|senior|especialista|gerente)") &&
            !Regex.IsMatch(q, @"(quem recebe|enviad|etapa|funil|\bgo\b|no-go|nogo)"))
        {
            var officialCatalog = ProjectSettings.CreateDefaults().ProfessionalProfiles.Take(9).ToList();
            var matched = officialCatalog.Where(p =>
            {
                var tokens = StripAccents(p.Name).Split(' ', StringSplitOptions.RemoveEmptyEntries);
                return tokens.Any(t => t.Length >= 3 && q.Contains(t, StringComparison.Ordinal));
            }).ToList();
            var selected = matched.Count > 0 ? matched : officialCatalog;
            var ansText = matched.Count > 0
                ? $"Encontrei {selected.Count} perfil(is) oficial(is) correspondente(s) na tabela de custos Semantix."
                : "Tabela oficial vigente dos 9 perfis profissionais (ARC05/06, AD02..05 e PM04..06).";
            return new NaturalQueryAnswer(
                "profile_costs",
                ansText,
                ["Perfil Profissional", "Código", "Custo / Hora"],
                selected.Select(p =>
                {
                    var m = Regex.Match(p.Name, @"(ARC\d+|AD\d+|PM\d+)", RegexOptions.IgnoreCase);
                    return new[] { p.Name, m.Success ? m.Value.ToUpperInvariant() : "—", p.HourlyRate.ToString("C2", PtBr) };
                }).ToList());
        }

        // 2. Recipient / SDM / Dates
        if (Regex.IsMatch(q, @"(quem recebe|destinatario|contato no cliente|pessoa no cliente|recebeu|sdm|service delivery|quando envi|quando inici|data de envio)"))
        {
            var targets = effectivePortfolio.Where(p =>
            {
                var code = StripAccents(p.ProposalCode);
                var client = StripAccents(p.Client);
                var name = StripAccents(p.Name);
                return (!string.IsNullOrWhiteSpace(code) && q.Contains(code, StringComparison.Ordinal)) ||
                       (!string.IsNullOrWhiteSpace(client) && q.Contains(client, StringComparison.Ordinal)) ||
                       (name.Length > 4 && q.Contains(name, StringComparison.Ordinal));
            }).ToList();
            var list = targets.Count > 0 ? targets : effectivePortfolio.ToList();
            var first = list[0];
            var recip = string.IsNullOrWhiteSpace(first.ClientRecipientName) ? "Não informado" : first.ClientRecipientName;
            var sdm = string.IsNullOrWhiteSpace(first.SdmName) ? "Não informado" : first.SdmName;
            var msg = list.Count == 1
                ? $"Proposta {first.ProposalCode} ({first.Name} — {first.Client}): destinatário no cliente é {recip} • SDM: {sdm} • Etapa: {first.Stage} (Início: {first.EstimationStartedAt}, Envio Cliente: {(string.IsNullOrWhiteSpace(first.SentToClientAt) ? "pendente" : first.SentToClientAt)})."
                : $"Relação de SDM, destinatários no cliente e datas dos {list.Count} orçamento(s) da carteira.";
            return new NaturalQueryAnswer(
                "recipient_and_dates",
                msg,
                ["Proposta", "Cliente", "Etapa", "SDM", "Destinatário no Cliente", "Envio Cliente"],
                list.Select(i => new[]
                {
                    string.IsNullOrWhiteSpace(i.ProposalCode) ? "—" : i.ProposalCode,
                    string.IsNullOrWhiteSpace(i.Client) ? "—" : i.Client,
                    i.Stage,
                    string.IsNullOrWhiteSpace(i.SdmName) ? "—" : i.SdmName,
                    string.IsNullOrWhiteSpace(i.ClientRecipientName) ? "Não informado" : i.ClientRecipientName,
                    string.IsNullOrWhiteSpace(i.SentToClientAt) ? "—" : i.SentToClientAt
                }).ToList());
        }

        // 3. Requirements / Effort
        if (Regex.IsMatch(q, @"(requisito|rq|maior esforco|mais horas|complex|homologacao)") && avg is not null)
        {
            var totalDirect = avg.FunctionalHours + avg.DevelopmentHours + avg.InstallationHours;
            var reqRows = activeProject.Requirements.Select(r =>
            {
                var rItems = activeProject.Items.Where(i => i.RequirementCode.Equals(r.Code, StringComparison.OrdinalIgnoreCase)).ToList();
                var rAvg = rItems.Sum(i => Estimator.GetItemHours(activeProject.Settings, i, EstimateScenario.Average));
                var share = totalDirect > 0 ? rAvg / totalDirect : 0m;
                return (r.Code, r.Name, Hours: rAvg, Price: avg.EstimatedPrice * share);
            }).OrderByDescending(x => x.Hours).ToList();

            var top = reqRows.FirstOrDefault();
            var text = reqRows.Count > 0
                ? $"No orçamento '{activeProject.Name}', o requisito de maior esforço direto é {top.Code} ({top.Name}) com {top.Hours.ToString("N1", PtBr)} h ({top.Price.ToString("C2", PtBr)})."
                : "O orçamento ativo ainda não possui requisitos cadastrados.";
            return new NaturalQueryAnswer(
                "project_requirements",
                text,
                ["RQ", "Requisito", "Horas Diretas (Média)", "Preço Estimado"],
                reqRows.Select(x => new[] { x.Code, x.Name, $"{x.Hours.ToString("N1", PtBr)} h", x.Price.ToString("C2", PtBr) }).ToList());
        }

        // 4. Stage filter
        string stageTarget = "";
        if (Regex.IsMatch(q, @"(no-go|nogo|no go|perdido|recusad|declinad)")) stageTarget = LifecycleStages.NoGo;
        else if (Regex.IsMatch(q, @"(\bgo\b|aprovad|fechad|ganh)")) stageTarget = LifecycleStages.Go;
        else if (Regex.IsMatch(q, @"(enviad|aguardando cliente|com o cliente|no cliente)")) stageTarget = LifecycleStages.SentToClient;
        else if (Regex.IsMatch(q, @"(revisao sdm|com sdm|no sdm)")) stageTarget = LifecycleStages.SdmReview;
        else if (Regex.IsMatch(q, @"(em estimativa|elaboracao|estimando)")) stageTarget = LifecycleStages.Estimating;

        if (stageTarget.Length > 0)
        {
            var filtered = effectivePortfolio
                .Where(p => StripAccents(p.Stage) == StripAccents(stageTarget))
                .ToList();
            var sumH = filtered.Sum(x => x.AverageHours);
            var sumV = filtered.Sum(x => x.EstimatedPrice);
            return new NaturalQueryAnswer(
                "stage_filter",
                filtered.Count > 0
                    ? $"Encontrei {filtered.Count} orçamento(s) na etapa '{stageTarget}', somando {sumH.ToString("N1", PtBr)} h e {sumV.ToString("C2", PtBr)}."
                    : $"Nenhum orçamento encontrado atualmente na etapa '{stageTarget}'.",
                ["Proposta", "Projeto / Orçamento", "Cliente", "Destinatário no Cliente", "Horas (Média)", "Valor Estimado"],
                filtered.Select(i => new[]
                {
                    string.IsNullOrWhiteSpace(i.ProposalCode) ? "—" : i.ProposalCode,
                    i.Name,
                    i.Client,
                    string.IsNullOrWhiteSpace(i.ClientRecipientName) ? "Não informado" : i.ClientRecipientName,
                    $"{i.AverageHours.ToString("N1", PtBr)} h",
                    i.EstimatedPrice.ToString("C2", PtBr)
                }).ToList());
        }

        // 5. Funnel overview
        var funnel = ComputeFunnel(effectivePortfolio);
        return new NaturalQueryAnswer(
            "portfolio_funnel",
            $"Resumo da carteira: {funnel.TotalCount} orçamento(s) totalizando {funnel.TotalHours.ToString("N1", PtBr)} h e {funnel.TotalValue.ToString("C2", PtBr)} • Aguardando cliente: {funnel.WaitingClientCount} ({funnel.WaitingClientValue.ToString("C2", PtBr)}) • Aprovados em Go: {funnel.GoCount} ({funnel.GoValue.ToString("C2", PtBr)}, conversão {funnel.ConversionRatePercent.ToString("N1", PtBr)}%).",
            ["Etapa do Funil", "Qtd Orçamentos", "Horas (Média)", "Valor Total", "% Carteira"],
            funnel.Stages.Select(s => new[]
            {
                s.Stage,
                s.Count.ToString(PtBr),
                $"{s.Hours.ToString("N1", PtBr)} h",
                s.Value.ToString("C2", PtBr),
                $"{s.SharePercent.ToString("N1", PtBr)}%"
            }).ToList());
    }

    private static string StripAccents(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return "";
        var normalized = input.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
                sb.Append(char.ToLowerInvariant(ch));
        }
        return sb.ToString().Normalize(NormalizationForm.FormC).Trim();
    }
}
