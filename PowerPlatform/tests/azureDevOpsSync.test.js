const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const syncJsPath = path.join(__dirname, "../DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsSync.js");
require(syncJsPath);
const bridgeHtmlPath = path.join(__dirname, "../DynamicsFitGapStudio/src/WebResources/atos_AzureDevOpsBridge.html");

test("Task 3: atos_AzureDevOpsSync.js exports", () => {
    assert.ok(globalThis.DynamicsFitGap.AzureDevOpsSync, "Should expose DynamicsFitGap.AzureDevOpsSync");
    assert.ok(globalThis.DynamicsFitGap.AzureDevOpsSync.normalizeOrgUrl, "Should expose normalizeOrgUrl");
    assert.ok(globalThis.DynamicsFitGap.AzureDevOpsSync.sanitizeAdoName, "Should expose sanitizeAdoName");
    assert.ok(globalThis.DynamicsFitGap.AzureDevOpsSync.testConnection, "Should expose testConnection");
    assert.ok(globalThis.DynamicsFitGap.AzureDevOpsSync.syncProjectToAzureDevOps, "Should expose syncProjectToAzureDevOps");
});

test("Task 3: normalizeOrgUrl", () => {
    const sync = globalThis.DynamicsFitGap.AzureDevOpsSync;
    assert.strictEqual(sync.normalizeOrgUrl("semantix"), "https://dev.azure.com/semantix");
    assert.strictEqual(sync.normalizeOrgUrl("https://dev.azure.com/org/"), "https://dev.azure.com/org");
    assert.strictEqual(sync.normalizeOrgUrl("https://org.visualstudio.com/"), "https://org.visualstudio.com");
});

test("Task 3: sanitizeAdoName", () => {
    const sync = globalThis.DynamicsFitGap.AzureDevOpsSync;
    assert.strictEqual(sync.sanitizeAdoName("Project / \\ : * ? \" < > | Name . "), "Project                   Name");
});

test("Task 3: azureDevOpsSync testConnection", async () => {
    const sync = globalThis.DynamicsFitGap.AzureDevOpsSync;
    const fetchFn = async (url, options) => {
        if (url.includes("_apis/projects")) return { ok: true, json: async () => ({ value: [{ name: "TestProject" }] }) };
        if (url.includes("_apis/process/processes")) return { ok: true, json: async () => ({ value: [{ name: "Agile" }] }) };
        return { ok: false, status: 404 };
    };
    const xrm = {
        WebApi: {
            retrieveMultipleRecords: async (entity, options) => {
                return { entities: [{ atos_adoorgurl: "org", atos_adopat: "pat" }] };
            }
        }
    };
    const res = await sync.testConnection(xrm, fetchFn, null);
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.orgUrl, "https://dev.azure.com/org");
    assert.strictEqual(res.projects.length, 1);
});

test("Task 3: WebResources exist and Solution XML is 5.2.0.0", () => {
    const solPath = path.join(__dirname, "../DynamicsFitGapStudio/src/Other/Solution.xml");
    const solXml = fs.readFileSync(solPath, "utf8");
    assert.match(solXml, /<Version>5\.2\.0\.0<\/Version>/);
    assert.match(solXml, /atos_AzureDevOpsBridge\.html/);
    assert.match(solXml, /atos_AzureDevOpsSync\.js/);
    assert.ok(fs.existsSync(bridgeHtmlPath));
    assert.ok(fs.existsSync(syncJsPath));
});
