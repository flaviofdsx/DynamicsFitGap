const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const sourcePath = path.join(
    __dirname,
    "..",
    "DynamicsFitGapStudio",
    "src",
    "WebResources",
    "atos_ProposalExport.js"
);
const source = fs.readFileSync(sourcePath, "utf8");
const browser = { DynamicsFitGap: {} };
vm.runInNewContext(source, { window: browser, TextEncoder, Uint8Array, DataView });
const proposals = browser.DynamicsFitGap.Proposals;

function sampleData(overrides = {}) {
    return {
        project: {
            id: "project-id",
            name: "Projeto Exemplo",
            client: "Cliente Exemplo",
            startDate: "2026-12-01",
            safety: 0.4,
            margin: 0.35,
            tax: 0.1105,
            ...overrides.project
        },
        requirements: [
            { id: "rq-1", code: "RQ01", title: "Requisito 1", order: 1 },
            { id: "rq-2", code: "RQ02", title: "Requisito 2", order: 2 }
        ],
        estimates: [
            {
                id: "estimate-1",
                requirementId: "rq-1",
                requirementCode: "RQ01",
                activityName: "Análise",
                activityType: "Análise",
                activityOrder: 1,
                optimisticHours: 8,
                probableHours: 10,
                pessimisticHours: 12,
                hours: 10,
                profileId: "profile-1",
                profileName: "Analista",
                costRate: 50,
                saleRate: 100
            },
            {
                id: "estimate-2",
                requirementId: "rq-2",
                requirementCode: "RQ02",
                activityName: "Desenvolvimento",
                activityType: "Desenvolvimento",
                activityOrder: 2,
                optimisticHours: 4,
                probableHours: 5,
                pessimisticHours: 6,
                hours: 5,
                profileId: "profile-1",
                profileName: "Analista",
                costRate: 50,
                saleRate: 100
            }
        ],
        schedule: [],
        ...overrides
    };
}

test("interprets percent values from either decimal fractions or percent input", () => {
    assert.equal(proposals.percentValue(40), 0.4);
    assert.equal(proposals.percentValue(0.4), 0.4);
});

test("commercial calculation applies safety, margin, and tax to sale rates", () => {
    const data = sampleData();
    const totals = proposals.calculateCommercialTotals(data);

    assert.equal(totals.base, 1500);
    assert.equal(totals.safety, 600);
    assert.equal(totals.margin, 735);
    assert.equal(totals.preTax, 2835);
    assert.equal(totals.total, 2835 / (1 - 0.1105));
    assert.equal(totals.profileRows[0].hours, 15);
});

test("commercial totals remain pending when an estimated profile has no sale rate", () => {
    const data = sampleData();
    data.estimates[0].saleRate = 0;
    data.estimates[1].saleRate = 0;
    const totals = proposals.calculateCommercialTotals(data);

    assert.equal(totals.valid, false);
    assert.equal(totals.total, null);
    assert.equal(Array.from(totals.missingProfiles).join(","), "Analista");
});

test("technical proposal applies the safety coefficient separately to each requirement", () => {
    const blocks = proposals.buildTechnicalDocument(sampleData(), {
        code: "AOD1931.26",
        version: "1.0",
        validityDays: 30,
        issueDate: new Date(2026, 11, 1)
    });
    const requirementTables = blocks.filter(function (block) {
        return block.type === "table" &&
            block.headers[0] === "Composição do requisito";
    });

    assert.equal(requirementTables.length, 2);
    assert.equal(requirementTables[0].rows[1][1], "4,0");
    assert.equal(requirementTables[1].rows[1][1], "2,0");
});

test("creates a DOCX ZIP package from document blocks", () => {
    const blocks = proposals.buildTechnicalDocument(sampleData(), {
        code: "AOD1931.26",
        version: "1.0",
        validityDays: 30,
        issueDate: new Date(2026, 11, 1)
    });
    const bytes = proposals.createDocxBytes(blocks);
    const contents = Buffer.from(bytes).toString("utf8");

    assert.equal(Buffer.from(bytes.slice(0, 4)).readUInt32LE(0), 0x04034b50);
    assert.match(contents, /word\/document\.xml/);
    assert.match(contents, /AOD1931\.26/);
    assert.match(contents, /RQ01/);
    assert.match(contents, /Coeficiente de seguran/);
});

test("custom proposal details override default objective, scope, and payment terms", () => {
    const customDetails = {
        objective: "Objetivo personalizado do projeto.",
        scope: "Escopo personalizado comercial.",
        paymentTerms: "50% na assinatura e 50% na entrega."
    };
    const techBlocks = proposals.buildTechnicalDocument(sampleData(), {
        code: "AOD1931.26",
        version: "1.0",
        validityDays: 30,
        issueDate: new Date(2026, 11, 1),
        details: customDetails
    });
    const commBlocks = proposals.buildCommercialDocument(sampleData(), {
        code: "AOD1931.26",
        version: "1.0",
        validityDays: 30,
        issueDate: new Date(2026, 11, 1),
        details: customDetails
    });

    assert.ok(techBlocks.some((b) => b.text === "Objetivo personalizado do projeto."));
    assert.ok(commBlocks.some((b) => b.text === "Escopo personalizado comercial."));
    assert.ok(commBlocks.some((b) => b.text === "50% na assinatura e 50% na entrega."));
});

test("technical proposal embeds PNG Gantt image in DOCX and PDF when schedule exists", () => {
    const data = sampleData({
        schedule: [
            {
                requirementCode: "RQ01",
                activityName: "Análise",
                profileName: "Analista",
                hours: 10,
                startDate: "2026-12-07",
                endDate: "2026-12-08",
                parallelGroup: 1
            },
            {
                requirementCode: "RQ02",
                activityName: "Desenvolvimento",
                profileName: "Dev",
                hours: 5,
                startDate: "2026-12-09",
                endDate: "2026-12-09",
                parallelGroup: 1
            }
        ],
        holidays: ["2026-12-08"]
    });
    const blocks = proposals.buildTechnicalDocument(data, {
        code: "AOD1931.26",
        version: "1.0",
        validityDays: 30,
        issueDate: new Date(2026, 11, 1)
    });

    assert.ok(blocks.some((b) => b.type === "gantt"));

    const pdfDef = proposals.buildPdfDefinition(blocks);
    assert.ok(pdfDef.content.some((c) => typeof c.image === "string" && c.image.startsWith("data:image/png;base64,")));

    const bytes = proposals.createDocxBytes(blocks);
    const docxText = Buffer.from(bytes).toString("latin1");
    assert.match(docxText, /word\/media\/gantt\.png/);
    assert.match(docxText, /rIdGantt/);
    assert.match(docxText, /\x89PNG/);
});
