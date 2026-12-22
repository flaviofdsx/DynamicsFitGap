namespace DynamicsFitGap;

public static class ProposalTemplates
{
    public static string DefaultValue(ProjectDocument project, string fieldName) =>
        fieldName switch
        {
            "Objective" =>
                $"Esta proposta apresenta os serviços e estimativas em Microsoft Dynamics 365 e Power Platform do projeto '{ProjectName(project)}' para '{ClientName(project)}', com base nos requisitos Fit-Gap cadastrados.",
            "Scope" =>
                "O escopo compreende os itens Fit-Gap em Dynamics 365 e Power Platform e as atividades estimadas por requisito neste projeto. Solicitações não cadastradas devem ser avaliadas como mudança de escopo.",
            "OutOfScope" =>
                "Qualquer outra solicitação/alteração que não esteja descrita nesta proposta;\n" +
                "Caso a alternativa de solução seja diferente da apresentada nesta proposta, a estimativa de esforço deverá ser revista;\n" +
                "Gerar massa de dados com finalidade de testes;\n" +
                "Atuação em feriados e finais de semana;\n" +
                "Jornada estendida e/ou alteração de jornada;\n" +
                "Viagens e/ou deslocamento para atendimento presencial;\n" +
                "Disponibilização de recursos de infraestrutura pela Semantix;\n" +
                "Qualquer tecnologia fora do ecossistema Microsoft Dynamics 365 e Power Platform (como SAP ou legados externos) não indicada expressamente neste documento.",
            "Assumptions" =>
                "A estimativa considera os requisitos, categorias, complexidades, horas medidas, perfis e parâmetros registrados neste projeto. Mudanças nessas informações podem alterar esforço, prazo e preço.",
            "Responsibilities" =>
                "Contratante: fornecer acessos, informações e disponibilidade para validações. Fornecedor: executar as atividades previstas, comunicar impedimentos e apresentar os entregáveis para aceite.",
            "Deliverables" =>
                "Os entregáveis correspondem às atividades e requisitos descritos na proposta técnica, sujeitos aos critérios de aceite acordados entre as partes.",
            "Risks" =>
                "Atrasos no fornecimento de acessos, dados ou validações podem impactar a sequência das atividades e a data de conclusão estimada.",
            "EstimatedDuration" =>
                "Prazo e datas são calculados automaticamente na aba Cronograma com base no esforço, nas dependências entre atividades e na capacidade dos perfis.",
            "PaymentTerms" =>
                "Condições e prazo de pagamento: a definir e formalizar entre as partes antes da contratação.",
            "BillingMilestones" =>
                "Parcelas, percentuais e marcos de faturamento: a definir e formalizar entre as partes.",
            "ValidityDays" => "30",
            _ => throw new ArgumentOutOfRangeException(nameof(fieldName), fieldName, "Variável de proposta desconhecida.")
        };

    public static string Resolve(ProjectDocument project, string fieldName) =>
        UsesDefault(project.ProposalDetails, fieldName)
            ? DefaultValue(project, fieldName)
            : CustomValue(project.ProposalDetails, fieldName);

    public static int ValidityDays(ProjectDocument project) =>
        UsesDefault(project.ProposalDetails, "ValidityDays")
            ? 30
            : project.ProposalDetails.ValidityDays;

    public static bool UsesDefault(ProposalDetails details, string fieldName) =>
        fieldName switch
        {
            "Objective" => details.UseDefaultObjective,
            "Scope" => details.UseDefaultScope,
            "OutOfScope" => details.UseDefaultOutOfScope,
            "Assumptions" => details.UseDefaultAssumptions,
            "Responsibilities" => details.UseDefaultResponsibilities,
            "Deliverables" => details.UseDefaultDeliverables,
            "Risks" => details.UseDefaultRisks,
            "EstimatedDuration" => details.UseDefaultEstimatedDuration,
            "PaymentTerms" => details.UseDefaultPaymentTerms,
            "BillingMilestones" => details.UseDefaultBillingMilestones,
            "ValidityDays" => details.UseDefaultValidityDays,
            _ => throw new ArgumentOutOfRangeException(nameof(fieldName), fieldName, "Variável de proposta desconhecida.")
        };

    public static void SetUseDefault(ProposalDetails details, string fieldName, bool value)
    {
        switch (fieldName)
        {
            case "Objective": details.UseDefaultObjective = value; break;
            case "Scope": details.UseDefaultScope = value; break;
            case "OutOfScope": details.UseDefaultOutOfScope = value; break;
            case "Assumptions": details.UseDefaultAssumptions = value; break;
            case "Responsibilities": details.UseDefaultResponsibilities = value; break;
            case "Deliverables": details.UseDefaultDeliverables = value; break;
            case "Risks": details.UseDefaultRisks = value; break;
            case "EstimatedDuration": details.UseDefaultEstimatedDuration = value; break;
            case "PaymentTerms": details.UseDefaultPaymentTerms = value; break;
            case "BillingMilestones": details.UseDefaultBillingMilestones = value; break;
            case "ValidityDays": details.UseDefaultValidityDays = value; break;
            default: throw new ArgumentOutOfRangeException(nameof(fieldName), fieldName, "Variável de proposta desconhecida.");
        }
    }

    public static string CustomValue(ProposalDetails details, string fieldName) =>
        fieldName switch
        {
            "Objective" => details.Objective,
            "Scope" => details.Scope,
            "OutOfScope" => details.OutOfScope,
            "Assumptions" => details.Assumptions,
            "Responsibilities" => details.Responsibilities,
            "Deliverables" => details.Deliverables,
            "Risks" => details.Risks,
            "EstimatedDuration" => details.EstimatedDuration,
            "PaymentTerms" => details.PaymentTerms,
            "BillingMilestones" => details.BillingMilestones,
            "ValidityDays" => details.ValidityDays.ToString(),
            _ => throw new ArgumentOutOfRangeException(nameof(fieldName), fieldName, "Variável de proposta desconhecida.")
        };

    public static void SetCustomValue(ProposalDetails details, string fieldName, string value)
    {
        switch (fieldName)
        {
            case "Objective": details.Objective = value; break;
            case "Scope": details.Scope = value; break;
            case "OutOfScope": details.OutOfScope = value; break;
            case "Assumptions": details.Assumptions = value; break;
            case "Responsibilities": details.Responsibilities = value; break;
            case "Deliverables": details.Deliverables = value; break;
            case "Risks": details.Risks = value; break;
            case "EstimatedDuration": details.EstimatedDuration = value; break;
            case "PaymentTerms": details.PaymentTerms = value; break;
            case "BillingMilestones": details.BillingMilestones = value; break;
            case "ValidityDays":
                if (int.TryParse(value, out var days))
                    details.ValidityDays = days;
                break;
            default: throw new ArgumentOutOfRangeException(nameof(fieldName), fieldName, "Variável de proposta desconhecida.");
        }
    }

    private static string ProjectName(ProjectDocument project) =>
        string.IsNullOrWhiteSpace(project.Name) ? "novo projeto" : project.Name.Trim();

    private static string ClientName(ProjectDocument project) =>
        string.IsNullOrWhiteSpace(project.Client) ? "cliente" : project.Client.Trim();
}
