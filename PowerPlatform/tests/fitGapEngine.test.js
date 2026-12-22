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
            Taxes: [
                { Name: "PIS", Percent: 0.0065 },
                { Name: "COFINS", Percent: 0.03 },
                { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
            ]
        },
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
