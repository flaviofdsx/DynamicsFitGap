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
vm.runInNewContext(source, { window: browser, Set, Array, Date, Math, Number, String, Object, JSON, RegExp });
const engine = browser.DynamicsFitGap.Engine;

const samplePortfolio = [
    {
        id: "proj-1",
        proposalCode: "AOD1922.26",
        name: "ONE Dynamics - Cancelamento de IC",
        client: "VWCO",
        stage: "Enviada ao Cliente",
        sdmName: "Carlos Mendes",
        clientRecipientName: "Mariana Costa",
        clientRecipientRole: "Gerente Vendas Domésticas",
        clientRecipientEmail: "mariana.costa@vwco.com.br",
        estimationStartedAt: "2026-11-01",
        sentToSdmAt: "2026-11-03",
        sentToClientAt: "2026-11-04",
        decisionAt: "",
        averageHours: 227.0,
        estimatedPrice: 39135.68
    },
    {
        id: "proj-2",
        proposalCode: "19998",
        name: "Marketing",
        client: "Volkswagen",
        stage: "Em Estimativa",
        sdmName: "Fernanda Lima",
        clientRecipientName: "Roberto Alves",
        clientRecipientRole: "Head CRM",
        clientRecipientEmail: "roberto.alves@vw.com.br",
        estimationStartedAt: "2026-12-03",
        sentToSdmAt: "",
        sentToClientAt: "",
        decisionAt: "",
        averageHours: 377.5,
        estimatedPrice: 94346.88
    }
];

test("computePortfolioFunnel calculates stage totals and handles zero Go/No-Go conversion safely", () => {
    const funnel = engine.computePortfolioFunnel(samplePortfolio);
    assert.equal(funnel.totalCount, 2);
    assert.equal(funnel.waitingClientCount, 1);
    assert.equal(funnel.waitingClientValue.toFixed(2), "39135.68");
    assert.equal(funnel.goCount, 0);
    assert.equal(funnel.noGoCount, 0);
    assert.equal(funnel.conversionRatePercent, 0);
    assert.equal(funnel.stages.length, 5);

    const withDecision = engine.computePortfolioFunnel([
        ...samplePortfolio,
        { proposalCode: "AOD2001.26", name: "Portal Pós-Vendas", client: "VWCO", stage: "Go", averageHours: 120, estimatedPrice: 25000 },
        { proposalCode: "AOD2002.26", name: "Piloto", client: "Acme", stage: "No-Go", averageHours: 80, estimatedPrice: 15000 }
    ]);
    assert.equal(withDecision.goCount, 1);
    assert.equal(withDecision.noGoCount, 1);
    assert.equal(withDecision.conversionRatePercent, 50);
});

test("answerNaturalQuery answers recipient, funnel stage, profile costs, and empty stage queries in PT-BR", () => {
    const activeDoc = engine.ensureProjectDefaults({
        Name: "ONE Dynamics - Cancelamento de IC",
        Client: "VWCO",
        ProposalCode: "AOD1922.26",
        Lifecycle: {
            Stage: "Enviada ao Cliente",
            EstimationStartedAt: "2026-11-01",
            SentToSdmAt: "2026-11-03",
            SdmName: "Carlos Mendes",
            SentToClientAt: "2026-11-04",
            ClientRecipientName: "Mariana Costa",
            ClientRecipientRole: "Gerente Vendas Domésticas",
            ClientRecipientEmail: "mariana.costa@vwco.com.br"
        },
        Requirements: [
            { Code: "RQ-01", Name: "IC pertence à equipe responsável" },
            { Code: "RQ-02", Name: "Permissões das equipes" }
        ],
        Items: [
            { RequirementCode: "RQ-01", Description: "Plugin C#", Category: "Desenvolvimento", Complexity: "Complexa" },
            { RequirementCode: "RQ-02", Description: "Security Role", Category: "Configuração", Complexity: "Muito Simples" }
        ]
    });

    const recipientAns = engine.answerNaturalQuery("quem recebeu a proposta aod1922.26 no cliente?", samplePortfolio, activeDoc);
    assert.ok(recipientAns.answerText.includes("Mariana Costa"), recipientAns.answerText);
    assert.ok(!recipientAns.answerText.includes("undefined"));

    const stageAns = engine.answerNaturalQuery("QUAIS ORCAMENTOS ESTAO ENVIADOS AO CLIENTE", samplePortfolio, activeDoc);
    assert.equal(stageAns.rows.length, 1);
    assert.ok(stageAns.answerText.includes("AOD1922.26") || stageAns.rows[0].columns.join(" ").includes("AOD1922.26"));

    const emptyStageAns = engine.answerNaturalQuery("quais projetos estao em no-go?", samplePortfolio, activeDoc);
    assert.equal(emptyStageAns.rows.length, 0);
    assert.ok(emptyStageAns.answerText.toLowerCase().includes("nenhum"));

    const costAns = engine.answerNaturalQuery("quais sao os custos de arquiteto e gerente pm06?", samplePortfolio, activeDoc);
    assert.ok(costAns.rows.length >= 2);
    const joinedCosts = costAns.rows.map((r) => r.columns.join(" ")).join(" | ");
    assert.ok(joinedCosts.includes("ARC05"));
    assert.ok(joinedCosts.includes("PM06"));

    const reqAns = engine.answerNaturalQuery("qual requisito tem maior esforco?", samplePortfolio, activeDoc);
    assert.ok(reqAns.answerText.includes("RQ-01"));
});
