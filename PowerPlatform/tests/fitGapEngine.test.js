const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const enginePath = path.join(
    __dirname,
    "..",
    "DynamicsFitGapStudio",
    "src",
    "WebResources",
    "atos_FitGapEngine.js"
);
const source = fs.readFileSync(enginePath, "utf8");
const browser = { DynamicsFitGap: {} };
vm.runInNewContext(source, { window: browser, Set, Array, Date, Math, Number, String, Object, JSON });
const engine = browser.DynamicsFitGap.Engine;

test("calculateRequirementActivities derives standard activities from category and complexity", () => {
    const acts = engine.calculateRequirementActivities([
        { category: "Desenvolvimento", complexity: "Complexa" } // Opt 16, Pess 24, Avg 20
    ]);

    const byName = Object.fromEntries(acts.map((a) => [a.activityName, a]));
    assert.equal(byName["Desenvolvimento"].probableHours, 20);
    assert.equal(byName["Análise"].probableHours, 7); // 20 * 0.35
    assert.equal(byName["Testes"].probableHours, 4);  // 20 * 0.20
    assert.equal(byName["Homologação"].probableHours, 6); // 20 * 0.30
    assert.equal(byName["Funcional"].probableHours, 0);
});

test("buildDesktopJsonFromBundle creates valid SchemaVersion 5 ProjectDocument JSON", () => {
    const doc = engine.buildDesktopJsonFromBundle({
        project: {
            name: "Projeto Portal",
            client: "Acme",
            startDate: "2026-12-07",
            safety: 0.4,
            margin: 0.35,
            additional: 0.05
        },
        proposal: {
            code: "PROP-2026",
            validityDays: 45,
            details: {
                objective: "Objetivo salvo no Dataverse",
                paymentTerms: "30/60 dias"
            }
        },
        requirements: [{ code: "RQ-01", title: "Login SSO" }],
        items: [{ requirementCode: "RQ-01", description: "Entra ID SSO", category: "Desenvolvimento", complexity: "Média" }],
        estimates: [{ requirementCode: "RQ-01", activityName: "Desenvolvimento", profileName: "Desenvolvedor", hours: 14, adjustedHours: 14 }],
        holidays: [{ date: "2026-12-25", name: "Natal" }]
    });

    assert.equal(doc.SchemaVersion, 5);
    assert.equal(doc.Name, "Projeto Portal");
    assert.equal(doc.ProposalCode, "PROP-2026");
    assert.equal(doc.Settings.Holidays.length, 1);
    assert.equal(doc.Settings.Holidays[0].Name, "Natal");
    assert.equal(doc.ProposalDetails.Objective, "Objetivo salvo no Dataverse");
    assert.equal(doc.ProposalDetails.UseDefaultObjective, false);
    assert.equal(doc.ProposalDetails.ValidityDays, 45);
    const devAssign = doc.ActivityAssignments.find((a) => a.RequirementCode === "RQ-01" && a.ActivityName === "Desenvolvimento");
    assert.equal(devAssign.HoursOverride, 14);
});

test("calculateProjectScenarios matches Windows Marketing.json totals to the exact cent", () => {
    const marketingDoc = {
        Name: "Marketing",
        Client: "Volkwagen",
        ProposalCode: "19998",
        Settings: {
            MarginPercent: 0.35,
            TaxPercent: 0.1105,
            AdditionalChargePercent: 0.05,
            SafetyCoefficient: 0.40,
            WorkHoursPerDay: 8,
            Activities: [
                { Name: "Análise", Coefficient: 0.35, HourlyRate: 132.30 },
                { Name: "Funcional", Coefficient: 0.00, HourlyRate: 132.30 },
                { Name: "Arquitetura", Coefficient: 0.20, HourlyRate: 320.49 },
                { Name: "Desenvolvimento", Coefficient: 0.00, HourlyRate: 132.30 },
                { Name: "Testes", Coefficient: 0.20, HourlyRate: 132.30 },
                { Name: "Homologação", Coefficient: 0.30, HourlyRate: 132.30 },
                { Name: "Documentação", Coefficient: 0.20, HourlyRate: 132.30 },
                { Name: "Gerenciamento do projeto", Coefficient: 0.20, HourlyRate: 245.64 },
                { Name: "Instalação", Coefficient: 0.00, HourlyRate: 132.30 }
            ],
            ProfessionalProfiles: [
                { Name: "Analista", HourlyRate: 132.30, ParallelCapacity: 1 },
                { Name: "Consultor funcional", HourlyRate: 132.30, ParallelCapacity: 1 },
                { Name: "Desenvolvedor", HourlyRate: 132.30, ParallelCapacity: 1 },
                { Name: "Analista de testes", HourlyRate: 132.30, ParallelCapacity: 1 },
                { Name: "Arquiteto", HourlyRate: 320.49, ParallelCapacity: 1 },
                { Name: "Gerente de projeto", HourlyRate: 245.64, ParallelCapacity: 1 },
                { Name: "Especialista de implantação", HourlyRate: 132.30, ParallelCapacity: 1 }
            ],
            Taxes: [
                { Name: "PIS", Percent: 0.0065 },
                { Name: "COFINS", Percent: 0.03 },
                { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
            ]
        },
        ActivityAssignments: ["RQ-01", "RQ-02", "RQ-03"].flatMap((rq) => [
            { RequirementCode: rq, ActivityName: "Análise", ProfessionalProfile: "Analista", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Funcional", ProfessionalProfile: "Consultor funcional", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Arquitetura", ProfessionalProfile: "Arquiteto", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Desenvolvimento", ProfessionalProfile: "Desenvolvedor", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Testes", ProfessionalProfile: "Analista de testes", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Homologação", ProfessionalProfile: "Consultor funcional", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Documentação", ProfessionalProfile: "Analista", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Gerenciamento do projeto", ProfessionalProfile: "Gerente de projeto", HoursOverride: null },
            { RequirementCode: rq, ActivityName: "Instalação", ProfessionalProfile: "Especialista de implantação", HoursOverride: null }
        ]),
        Requirements: [
            { Code: "RQ-01", Name: "Setup" },
            { Code: "RQ-02", Name: "Levantamento" },
            { Code: "RQ-03", Name: "Oferta dev" }
        ],
        Items: [
            { RequirementCode: "RQ-01", Description: "Corrigir App", Category: "Recursos padrão", Complexity: "Média" },
            { RequirementCode: "RQ-01", Description: "Implementar novo site map", Category: "Recursos padrão", Complexity: "Simples" },
            { RequirementCode: "RQ-01", Description: "Dashboards", Category: "Relatório", Complexity: "Média" },
            { RequirementCode: "RQ-02", Description: "Regra de Negocios", Category: "Fluxo de trabalho", Complexity: "Média" },
            { RequirementCode: "RQ-02", Description: "Implementacap de movos forms", Category: "Personalização", Complexity: "Complexa" },
            { RequirementCode: "RQ-03", Description: "Criacao das entidades", Category: "Personalização", Complexity: "Simples" },
            { RequirementCode: "RQ-03", Description: "Implementacao de integracao", Category: "Desenvolvimento", Complexity: "Extremamente Complexa" }
        ]
    };

    const result = engine.calculateProjectScenarios(marketingDoc);
    assert.equal(result.optimistic.roundedTotalHours, 260.5);
    assert.equal(result.average.roundedTotalHours, 377.5);
    assert.equal(result.pessimistic.roundedTotalHours, 494.0);
    assert.equal(result.optimistic.estimatedPrice.toFixed(2), "65185.12");
    assert.equal(result.average.adjustedCost.toFixed(2), "62164.11");
    assert.equal(result.average.estimatedPrice.toFixed(2), "94346.88");
    assert.equal(result.pessimistic.estimatedPrice.toFixed(2), "123508.64");

    assert.equal(result.summaryRequirements[0].averageHours, 18);
    assert.equal(result.summaryRequirements[1].averageHours, 26);
    assert.equal(result.summaryRequirements[2].averageHours, 66);
});

test("importDesktopJsonToDataverse uses exact case-sensitive NavigationPropertyNames and string atos_tipodeatividade", async () => {
    const VALID_NAV_PROPS = new Set([
        "atos_Projeto@odata.bind",
        "atos_Requisito@odata.bind",
        "atos_PerfilProfissional@odata.bind",
        "atos_EstimativadeAtividade@odata.bind"
    ]);
    let seq = 1;
    const createdRecords = [];
    const mockXrm = {
        WebApi: {
            retrieveMultipleRecords: async () => ({ entities: [] }),
            createRecord: async (entityName, payload) => {
                for (const key of Object.keys(payload)) {
                    if (key.endsWith("@odata.bind")) {
                        assert.ok(
                            VALID_NAV_PROPS.has(key),
                            `Invalid case-sensitive OData navigation property '${key}' on '${entityName}'`
                        );
                    }
                }
                if (entityName === "atos_estimativadeatividade" && payload.atos_tipodeatividade !== undefined) {
                    assert.equal(typeof payload.atos_tipodeatividade, "string");
                }
                createdRecords.push({ entityName, payload });
                const id = `00000000-0000-0000-0000-${String(seq++).padStart(12, "0")}`;
                return { id };
            },
            updateRecord: async (entityName, id, payload) => ({ id, entityType: entityName }),
            deleteRecord: async (entityName, id) => ({ id, entityType: entityName })
        },
        Utility: {
            getEntityMetadata: async (entityName) => ({
                LogicalName: entityName,
                EntitySetName: entityName + "s"
            })
        }
    };

    const doc = engine.ensureProjectDefaults({
        Name: "Marketing",
        Client: "Volkwagen",
        ProposalCode: "19998",
        Requirements: [{ Code: "RQ-01", Name: "Setup" }],
        Items: [{ RequirementCode: "RQ-01", Description: "Corrigir App", Category: "Recursos padrão", Complexity: "Média" }],
        Settings: {
            Holidays: [{ Date: "2026-12-25T00:00:00", Name: "Natal" }]
        }
    });

    const res = await engine.importDesktopJsonToDataverse(mockXrm, doc, "");
    assert.equal(res.requirementCount, 1);
    assert.ok(createdRecords.some((r) => r.entityName === "atos_requisito" && r.payload["atos_Projeto@odata.bind"]));
    assert.ok(createdRecords.some((r) => r.entityName === "atos_fitgapitem" && r.payload["atos_Requisito@odata.bind"]));
    assert.ok(createdRecords.some((r) => r.entityName === "atos_estimativadeatividade" && r.payload["atos_PerfilProfissional@odata.bind"]));
});

test("buildDesktopJsonFromBundle preserves custom activity coefficients without spurious HoursOverride", () => {
    const customActivities = [
        { Name: "Análise", Coefficient: 0.15, HourlyRate: 115.68 },
        { Name: "Funcional", Coefficient: 0.00, HourlyRate: 115.68 },
        { Name: "Desenvolvimento", Coefficient: 0.00, HourlyRate: 82.91 },
        { Name: "Testes", Coefficient: 0.20, HourlyRate: 82.91 },
        { Name: "Homologação", Coefficient: 0.10, HourlyRate: 82.91 },
        { Name: "Documentação", Coefficient: 0.20, HourlyRate: 82.91 },
        { Name: "Arquitetura", Coefficient: 0.15, HourlyRate: 320.49 },
        { Name: "Gerenciamento do projeto", Coefficient: 0.20, HourlyRate: 127.79 },
        { Name: "Instalação", Coefficient: 0.00, HourlyRate: 82.91 }
    ];
    const customProfiles = [
        { Name: "Analista SR", HourlyRate: 115.68, ParallelCapacity: 1 },
        { Name: "Analista 1 PL", HourlyRate: 82.91, ParallelCapacity: 1 },
        { Name: "Arquiteto", HourlyRate: 320.49, ParallelCapacity: 1 },
        { Name: "PM", HourlyRate: 127.79, ParallelCapacity: 1 }
    ];
    // RQ-01 has 1.5h Personalização + 40h Desenvolvimento = 41.5h probable direct effort
    const doc = engine.buildDesktopJsonFromBundle({
        project: {
            name: "ONE Dynamics - Cancelamento de IC",
            client: "VWCO",
            startDate: "2026-11-04",
            safety: 0.40,
            margin: 0.35,
            additional: 0.05
        },
        proposal: {
            code: "AOD1922.26",
            validityDays: 30,
            activities: customActivities,
            profiles: customProfiles,
            assignments: customActivities.map((a) => ({
                RequirementCode: "RQ-01",
                ActivityName: a.Name,
                ProfessionalProfile: a.Name === "Análise" || a.Name === "Funcional"
                    ? "Analista SR"
                    : (a.Name === "Arquitetura" ? "Arquiteto" : (a.Name === "Gerenciamento do projeto" ? "PM" : "Analista 1 PL")),
                HoursOverride: null
            }))
        },
        requirements: [{ code: "RQ-01", title: "IC pertence à equipe responsável" }],
        items: [
            { requirementCode: "RQ-01", description: "Campo Equipe de Origem", category: "Personalização", complexity: "Muito Simples" },
            { requirementCode: "RQ-01", description: "DefineProprietarioCriacaoIc", category: "Desenvolvimento", complexity: "Complexa" },
            { requirementCode: "RQ-01", description: "DefineProprietarioAtualizacaoBpf", category: "Desenvolvimento", complexity: "Complexa" }
        ],
        estimates: [
            { requirementCode: "RQ-01", activityName: "Análise", profileName: "Analista SR", hours: 6.23, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Funcional", profileName: "Analista SR", hours: 1.50, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Desenvolvimento", profileName: "Analista 1 PL", hours: 40.00, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Testes", profileName: "Analista 1 PL", hours: 8.30, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Homologação", profileName: "Analista 1 PL", hours: 4.15, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Documentação", profileName: "Analista 1 PL", hours: 8.30, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Arquitetura", profileName: "Arquiteto", hours: 6.23, adjustedHours: null },
            { requirementCode: "RQ-01", activityName: "Gerenciamento do projeto", profileName: "PM", hours: 8.30, adjustedHours: null }
        ]
    });

    for (const asg of doc.ActivityAssignments) {
        assert.equal(asg.HoursOverride, null, `Expected null HoursOverride for ${asg.ActivityName}`);
    }
    const instAsg = doc.ActivityAssignments.find((a) => a.ActivityName === "Instalação");
    assert.equal(instAsg.ProfessionalProfile, "Analista 1 PL");
});

test("PLATFORMS enforces Microsoft Dynamics 365 & Power Platform ecosystem without exposing personas in the app engine", () => {
    assert.equal(engine.PERSONAS, undefined);
    assert.ok(engine.PLATFORMS.includes("Dynamics 365 & Power Platform"));
    assert.ok(engine.PLATFORMS.includes("Microsoft Dataverse"));
    assert.ok(engine.PLATFORMS.includes("Power Apps (Canvas)"));
    const { normalizeRqCode, sanitizeDocumentForKeyUser } = require("../scripts/key-user-publish-project.js");
    assert.equal(normalizeRqCode("RQ-3"), "RQ-03");
    assert.equal(normalizeRqCode("rq 1"), "RQ-01");
    const sanitized = sanitizeDocumentForKeyUser({
        Name: "Teste Sanitização",
        Requirements: [{ Code: "RQ-3", Name: "Cancelar IC" }],
        Items: [{ RequirementCode: "RQ-3", Description: "Grid button", PlatformOrFeature: "ERP Externo", Category: "Desenvolvimento", Complexity: "Complexa" }]
    }, engine);
    assert.equal(sanitized.doc.Requirements[0].Code, "RQ-03");
    assert.equal(sanitized.doc.Items[0].RequirementCode, "RQ-03");
    assert.equal(sanitized.doc.Items[0].PlatformOrFeature, "Dynamics 365 & Power Platform");
    assert.ok(sanitized.fixes.length >= 2);
});

test("DEFAULT_PROFILES contains the 9 official Semantix ARC/AD/PM cost tiers and Lifecycle round-trips cleanly", () => {
    assert.equal(engine.DEFAULT_PROFILES.length, 9);
    const rateByProfile = Object.fromEntries(
        Array.from(engine.DEFAULT_PROFILES, (p) => [p.name, p.hourlyRate])
    );
    assert.equal(rateByProfile["Junior AD02"], 44.15);
    assert.equal(rateByProfile["Pleno AD03"], 65.32);
    assert.equal(rateByProfile["Senior AD04"], 115.68);
    assert.equal(rateByProfile["Especialista AD05"], 190.11);
    assert.equal(rateByProfile["Arquiteto ARC05"], 175.57);
    assert.equal(rateByProfile["Arquiteto ARC06"], 320.49);
    assert.equal(rateByProfile["Gerente de Projetos Senior PM04"], 127.79);
    assert.equal(rateByProfile["Gerente de Projetos Especialista PM05"], 190.11);
    assert.equal(rateByProfile["Gerente de Projetos Padrao PM06"], 271.08);

    const legacyDoc = engine.ensureProjectDefaults({
        Name: "Orçamento Legado",
        ScheduleStartDate: "2026-11-04T00:00:00",
        Requirements: [{ Code: "RQ-01", Name: "Fluxo" }]
    });
    assert.equal(legacyDoc.Lifecycle.Stage, "Em Estimativa");
    assert.equal(legacyDoc.Lifecycle.EstimationStartedAt, "2026-11-04");

    const bundleDoc = engine.buildDesktopJsonFromBundle({
        project: { name: "Cancelamento IC", client: "VWCO", startDate: "2026-11-04" },
        proposal: {
            code: "AOD1922.26",
            lifecycle: {
                Stage: "Enviada ao Cliente",
                EstimationStartedAt: "2026-11-01",
                SentToSdmAt: "2026-11-03",
                SdmName: "Carlos Mendes",
                SentToClientAt: "2026-11-04",
                ClientRecipientName: "Mariana Costa",
                ClientRecipientRole: "Gerente Vendas Domésticas",
                ClientRecipientEmail: "mariana.costa@vwco.com.br",
                DecisionAt: "",
                DecisionNotes: ""
            }
        },
        requirements: [{ code: "RQ-01", title: "IC pertence à equipe" }],
        items: [{ requirementCode: "RQ-01", description: "Campo Equipe", category: "Desenvolvimento", complexity: "Complexa" }]
    });
    assert.equal(bundleDoc.Lifecycle.Stage, "Enviada ao Cliente");
    assert.equal(bundleDoc.Lifecycle.SdmName, "Carlos Mendes");
    assert.equal(bundleDoc.Lifecycle.ClientRecipientName, "Mariana Costa");
    assert.equal(bundleDoc.Lifecycle.ClientRecipientEmail, "mariana.costa@vwco.com.br");
});

test("v4.1.0 Task 3: exportProjectToDesktopJson and ensureProjectDefaults preserve item Order and hierarchical RQ-k.m ItemCode while keeping Marketing.json parity", async () => {
    const fetchQueries = [];
    const mockXrm = {
        WebApi: {
            retrieveRecord: async () => ({
                atos_nomedoprojeto: "Projeto Hierarquia RQ",
                atos_cliente: "Semantix Corp",
                atos_datadeinicio: "2026-12-28",
                atos_coeficientedeseguranca: 40,
                atos_margem: 35,
                atos_impostos: 11.05,
                atos_adicional: 5,
                atos_detalhesproposta: JSON.stringify({ code: "PROP-410" })
            }),
            retrieveMultipleRecords: async (entityName, query) => {
                const decoded = decodeURIComponent(query);
                fetchQueries.push({ entityName, decoded });
                if (entityName === "atos_requisito") {
                    return {
                        entities: [
                            { atos_requisitoid: "11111111-1111-1111-1111-111111111111", atos_codigorq: "RQ-1", atos_titulo: "Gestão Comercial", atos_ordem: 1 },
                            { atos_requisitoid: "22222222-2222-2222-2222-222222222222", atos_codigorq: "RQ-2", atos_titulo: "Atendimento Omnichannel", atos_ordem: 2 }
                        ]
                    };
                }
                if (entityName === "atos_fitgapitem") {
                    return {
                        entities: [
                            {
                                "rq.atos_codigorq": "RQ-1",
                                atos_fitgapitem: "Aprovação de desconto",
                                atos_descricao: "Fluxo de aprovação de alçada comercial",
                                atos_plataformaourecurso: "Power Automate",
                                atos_categoria: "Fluxo de trabalho",
                                atos_complexidade: "Média",
                                atos_ordem: 2,
                                atos_codigoitem: "RQ-3.2" // stale prefix before left-grid RQ reorder — must normalize to RQ-1.2!
                            },
                            {
                                "rq.atos_codigorq": "RQ-1",
                                atos_fitgapitem: "Regra de qualificação",
                                atos_descricao: "Regra automática de qualificação de Lead",
                                atos_plataformaourecurso: "Dynamics 365 Sales",
                                atos_categoria: "Desenvolvimento",
                                atos_complexidade: "Simples",
                                atos_ordem: 1,
                                atos_codigoitem: "RQ-3.1"
                            },
                            {
                                "rq.atos_codigorq": "RQ-2",
                                atos_fitgapitem: "Roteamento SLA",
                                atos_descricao: "Fila omnichannel com SLA de atendimento",
                                atos_plataformaourecurso: "Dynamics 365 Customer Service",
                                atos_categoria: "Configuração",
                                atos_complexidade: "Complexa",
                                atos_ordem: 1,
                                atos_codigoitem: "RQ-2.1"
                            }
                        ]
                    };
                }
                if (entityName === "atos_taxadecomplexidade") {
                    return {
                        entities: [
                            { atos_taxadecomplexidadeid: "33333333-3333-3333-3333-333333333333", atos_categoria: "Desenvolvimento", atos_complexidade: "Simples", atos_horasotimistas: 4, atos_horaspessimistas: 8 },
                            { atos_taxadecomplexidadeid: "44444444-4444-4444-4444-444444444444", atos_categoria: "Fluxo de trabalho", atos_complexidade: "Média", atos_horasotimistas: 4, atos_horaspessimistas: 8 },
                            { atos_taxadecomplexidadeid: "55555555-5555-5555-5555-555555555555", atos_categoria: "Configuração", atos_complexidade: "Complexa", atos_horasotimistas: 8, atos_horaspessimistas: 12 }
                        ]
                    };
                }
                return { entities: [] };
            }
        }
    };

    const exported = await engine.exportProjectToDesktopJson(mockXrm, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    const fgQuery = fetchQueries.find((q) => q.entityName === "atos_fitgapitem");
    assert.ok(fgQuery, "exportProjectToDesktopJson must query atos_fitgapitem");
    assert.match(fgQuery.decoded, /<attribute name='atos_ordem'\/>/);
    assert.match(fgQuery.decoded, /<attribute name='atos_codigoitem'\/>/);
    assert.match(fgQuery.decoded, /<order attribute='atos_ordem'\/>/);

    assert.deepEqual(
        Array.from(exported.Requirements, (r) => r.Code),
        ["RQ-1", "RQ-2"]
    );
    assert.deepEqual(
        Array.from(exported.Items, (it) => ({ code: it.ItemCode, order: it.Order, desc: it.Description })),
        [
            { code: "RQ-1.1", order: 1, desc: "Regra automática de qualificação de Lead" },
            { code: "RQ-1.2", order: 2, desc: "Fluxo de aprovação de alçada comercial" },
            { code: "RQ-2.1", order: 1, desc: "Fila omnichannel com SLA de atendimento" }
        ]
    );

    const defaulted = engine.ensureProjectDefaults({
        Name: "Teste Ordem",
        Requirements: [{ Code: "RQ-1", Name: "Vendas" }],
        Items: [
            { RequirementCode: "RQ-1", Order: 2, Description: "Item B", Category: "Desenvolvimento", Complexity: "Média" },
            { RequirementCode: "RQ-1", Order: 1, Description: "Item A", Category: "Configuração", Complexity: "Simples" }
        ]
    });
    assert.deepEqual(
        Array.from(defaulted.Items, (i) => ({ code: i.ItemCode, order: i.Order, desc: i.Description })),
        [
            { code: "RQ-1.1", order: 1, desc: "Item A" },
            { code: "RQ-1.2", order: 2, desc: "Item B" }
        ]
    );
});

