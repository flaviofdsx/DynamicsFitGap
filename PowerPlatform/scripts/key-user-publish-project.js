#!/usr/bin/env node
"use strict";

/**
 * Automação Oficial da Persona Key User (key-user-fitgap)
 * Uso:
 *   node PowerPlatform/scripts/key-user-publish-project.js <caminho-json> [--offline-only] [--pack-and-publish]
 *
 * Responsabilidades:
 * 1. Normaliza códigos RQ inconsistentes (ex.: "RQ-3" -> "RQ-03") e garante tecnologia Microsoft Dynamics 365 & Power Platform.
 * 2. Calcula e audita os 3 cenários (Otimista, Média e Pessimista) pelo motor oficial atos_FitGapEngine.js.
 * 3. Atualiza os blocos do Canvas App (App.fx.yaml e Screen1.fx.yaml) para que o usuário valide imediatamente no Canvas App.
 * 4. Salva/atualiza o projeto completo e cronograma no Dataverse (https://labce.crm2.dynamics.com/) e opcionalmente empacota/publica a solução.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { execSync } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..", "..");
const webResDir = path.join(repoRoot, "PowerPlatform", "DynamicsFitGapStudio", "src", "WebResources");
const appYamlPath = path.join(repoRoot, "PowerPlatform", "CanvasAppSrc", "Src", "App.fx.yaml");
const screenYamlPath = path.join(repoRoot, "PowerPlatform", "CanvasAppSrc", "Src", "Screen1.fx.yaml");

function normalizeRqCode(code) {
    const raw = String(code || "").trim().toUpperCase();
    const m = raw.match(/^RQ[-_\s]*(\d+)$/i);
    if (!m) return raw || "RQ-01";
    const num = parseInt(m[1], 10);
    return "RQ-" + String(num).padStart(2, "0");
}

function fxStr(text) {
    const clean = String(text || "").replace(/\r?\n/g, " • ").replace(/\s+/g, " ").trim();
    return "\"" + clean.replace(/"/g, "\"\"") + "\"";
}

function loadEngine(authedFetch) {
    const schedSrc = fs.readFileSync(path.join(webResDir, "atos_ScheduleAutomation.js"), "utf8");
    const engineSrc = fs.readFileSync(path.join(webResDir, "atos_FitGapEngine.js"), "utf8");
    const windowObj = {
        location: {
            origin: "https://labce.crm2.dynamics.com",
            pathname: "/WebResources/atos_FitGapStudio.html",
            search: ""
        },
        fetch: authedFetch,
        DynamicsFitGap: {}
    };
    const ctx = vm.createContext({
        window: windowObj,
        fetch: authedFetch,
        URLSearchParams, Set, Map, Array, Date, Math, Number, String, Boolean, Object, JSON, Promise, RegExp, Error,
        encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, console
    });
    vm.runInContext(schedSrc, ctx);
    vm.runInContext(engineSrc, ctx);
    return windowObj.DynamicsFitGap;
}

function sanitizeDocumentForKeyUser(rawDoc, engine) {
    const fixes = [];
    const validPlatforms = new Set(engine.PLATFORMS.map((p) => p.toLowerCase()));

    (rawDoc.Requirements || []).forEach((r) => {
        const norm = normalizeRqCode(r.Code);
        if (norm !== r.Code) {
            fixes.push(`Requisito '${r.Code}' normalizado para '${norm}'`);
            r.Code = norm;
        }
    });

    (rawDoc.Items || []).forEach((it, idx) => {
        const norm = normalizeRqCode(it.RequirementCode);
        if (norm !== it.RequirementCode) {
            fixes.push(`Item #${idx + 1} ('${it.RequirementCode}') normalizado para '${norm}'`);
            it.RequirementCode = norm;
        }
        const plat = String(it.PlatformOrFeature || "").trim();
        if (!plat || !validPlatforms.has(plat.toLowerCase())) {
            it.PlatformOrFeature = "Dynamics 365 & Power Platform";
        }
    });

    (rawDoc.ActivityAssignments || []).forEach((asg) => {
        asg.RequirementCode = normalizeRqCode(asg.RequirementCode);
    });

    return { doc: engine.ensureProjectDefaults(rawDoc), fixes };
}

function updateCanvasAppSources(doc, engine) {
    const settings = doc.Settings;
    const details = doc.ProposalDetails || {};
    const ratesNorm = settings.ComplexityRates.map((r) => ({
        category: r.Category,
        complexity: r.Complexity,
        optimisticHours: r.OptimisticHours,
        pessimisticHours: r.PessimisticHours
    }));

    const firstReq = (doc.Requirements[0] && doc.Requirements[0].Code) || "RQ-01";
    const profileForAct = (actName) => {
        const found = (doc.ActivityAssignments || []).find(
            (a) => a.RequirementCode === firstReq && a.ActivityName.toLowerCase() === actName.toLowerCase()
        );
        return (found && found.ProfessionalProfile) || actName;
    };

    const actLines = settings.Activities.map((a, idx) => {
        const lower = a.Name.toLowerCase();
        const kind = lower === "funcional" ? "FUNC"
            : (lower === "desenvolvimento" ? "DEV"
                : (lower === "instalação" || lower === "instalacao" ? "INST" : "DERIVED"));
        return `            { Order: ${idx + 1}, Name: ${fxStr(a.Name)}, Coeff: ${Number(a.Coefficient).toFixed(2)}, Profile: ${fxStr(profileForAct(a.Name))}, Rate: ${Number(a.HourlyRate).toFixed(2)}, Kind: "${kind}" }`;
    }).join(",\n");

    const reqLines = doc.Requirements.map((r) =>
        `            { Code: ${fxStr(r.Code)}, Title: ${fxStr(r.Name)} }`
    ).join(",\n");

    const itemLines = doc.Items.map((it) => {
        const sc = engine.getItemScenarioHours(ratesNorm, {
            category: it.Category,
            complexity: it.Complexity,
            measuredOptimisticHours: it.MeasuredOptimisticHours,
            measuredPessimisticHours: it.MeasuredPessimisticHours
        });
        const catLow = String(it.Category || "").toLowerCase();
        const bucket = catLow === "desenvolvimento" ? "DEV"
            : (catLow.includes("instala") ? "INST" : "FUNC");
        const shortDesc = String(it.Description || "").length > 140
            ? String(it.Description).substring(0, 137) + "..."
            : String(it.Description || "");
        return `            { ReqCode: ${fxStr(it.RequirementCode)}, Description: ${fxStr(shortDesc)}, Feature: ${fxStr(it.PlatformOrFeature || "Dynamics 365 & Power Platform")}, Category: ${fxStr(it.Category)}, Complexity: ${fxStr(it.Complexity)}, Opt: ${sc.optimistic}, Avg: ${sc.probable}, Pess: ${sc.pessimistic}, Bucket: "${bucket}" }`;
    }).join(",\n");

    const appHeaderBlock = [
        "        // BEGIN_KEYUSER_PROJECT",
        `        Set(varSeedCode, ${fxStr(doc.ProposalCode || "PROJETO")});`,
        `        Set(varProjName, ${fxStr(doc.Name)});`,
        `        Set(varClientName, ${fxStr(doc.Client)});`,
        `        Set(varProposalCode, ${fxStr(doc.ProposalCode)});`,
        `        Set(varValidityDays, ${Number(details.ValidityDays || 30)});`,
        `        Set(varSafetyPct, ${Number((settings.SafetyCoefficient * 100).toFixed(2))});`,
        `        Set(varMarginPct, ${Number((settings.MarginPercent * 100).toFixed(2))});`,
        `        Set(varAdditionalPct, ${Number((settings.AdditionalChargePercent * 100).toFixed(2))});`,
        `        Set(varTaxPct, ${Number((settings.TaxPercent * 100).toFixed(2))});`,
        `        Set(varWorkHoursDay, ${Number(settings.WorkHoursPerDay || 8)});`,
        `        Set(varObjective, ${fxStr(details.Objective || engine.defaultProposalText(doc, "Objective"))});`,
        `        Set(varScope, ${fxStr(details.Scope || engine.defaultProposalText(doc, "Scope"))});`,
        `        Set(varOutOfScope, ${fxStr(details.OutOfScope || engine.defaultProposalText(doc, "OutOfScope"))});`,
        `        Set(varAssumptions, ${fxStr(details.Assumptions || engine.defaultProposalText(doc, "Assumptions"))});`,
        `        Set(varResponsibilities, ${fxStr(details.Responsibilities || engine.defaultProposalText(doc, "Responsibilities"))});`,
        `        Set(varDeliverables, ${fxStr(details.Deliverables || engine.defaultProposalText(doc, "Deliverables"))});`,
        `        Set(varRisks, ${fxStr(details.Risks || engine.defaultProposalText(doc, "Risks"))});`,
        `        Set(varPaymentTerms, ${fxStr(details.PaymentTerms || engine.defaultProposalText(doc, "PaymentTerms"))});`,
        "        // END_KEYUSER_PROJECT"
    ].join("\n");

    const appColBlock = [
        "        // BEGIN_KEYUSER_COLLECTIONS",
        "        ClearCollect(",
        "            colActivityDefs,",
        actLines,
        "        );",
        "        ClearCollect(",
        "            colHolidays,",
        "            { DateStr: Text(Year(Today())) & \"-01-01\", Name: \"Confraternização Universal\" },",
        "            { DateStr: Text(Year(Today())) & \"-04-21\", Name: \"Tiradentes\" },",
        "            { DateStr: Text(Year(Today())) & \"-05-01\", Name: \"Dia do Trabalho\" },",
        "            { DateStr: Text(Year(Today())) & \"-09-07\", Name: \"Independência do Brasil\" },",
        "            { DateStr: Text(Year(Today())) & \"-10-12\", Name: \"Nossa Senhora Aparecida\" },",
        "            { DateStr: Text(Year(Today())) & \"-11-02\", Name: \"Finados\" },",
        "            { DateStr: Text(Year(Today())) & \"-11-15\", Name: \"Proclamação da República\" },",
        "            { DateStr: Text(Year(Today())) & \"-11-20\", Name: \"Consciência Negra\" },",
        "            { DateStr: Text(Year(Today())) & \"-12-25\", Name: \"Natal\" }",
        "        );",
        "        ClearCollect(",
        "            colRequirements,",
        reqLines,
        "        );",
        "        ClearCollect(",
        "            colItems,",
        itemLines,
        "        );",
        "        // END_KEYUSER_COLLECTIONS"
    ].join("\n");

    let appYaml = fs.readFileSync(appYamlPath, "utf8");
    if (appYaml.includes("// END_KEYUSER_PROJECT")) {
        appYaml = appYaml.replace(/ {8}\/\/ BEGIN_KEYUSER_PROJECT[\s\S]*? {8}\/\/ END_KEYUSER_PROJECT/, appHeaderBlock);
    } else {
        appYaml = appYaml.replace(/ {8}\/\/ BEGIN_KEYUSER_PROJECT[\s\S]*?Set\(varPaymentTerms, [^\n]+\);/, appHeaderBlock);
    }
    appYaml = appYaml.replace(/ {8}\/\/ BEGIN_KEYUSER_COLLECTIONS[\s\S]*? {8}\/\/ END_KEYUSER_COLLECTIONS/, appColBlock);
    fs.writeFileSync(appYamlPath, appYaml, "utf8");

    const indentScreen = (s) => s.split("\n").map((l) => "    " + l).join("\n");
    const btnBlock = [
        "            =// BEGIN_KEYUSER_BTN_LOAD",
        `            Set(varProjName, ${fxStr(doc.Name)});`,
        `            Set(varClientName, ${fxStr(doc.Client)});`,
        `            Set(varProposalCode, ${fxStr(doc.ProposalCode)});`,
        `            Set(varSafetyPct, ${Number((settings.SafetyCoefficient * 100).toFixed(2))});`,
        `            Set(varMarginPct, ${Number((settings.MarginPercent * 100).toFixed(2))});`,
        `            Set(varAdditionalPct, ${Number((settings.AdditionalChargePercent * 100).toFixed(2))});`,
        `            Set(varTaxPct, ${Number((settings.TaxPercent * 100).toFixed(2))});`,
        "            ClearCollect(",
        "                colActivityDefs,",
        indentScreen(actLines),
        "            );",
        "            ClearCollect(",
        "                colRequirements,",
        indentScreen(reqLines),
        "            );",
        "            ClearCollect(",
        "                colItems,",
        indentScreen(itemLines),
        "            );",
        "            Set(varTab, \"OVERVIEW\");",
        "            Set(varPersona, \"KEY_USER\");",
        `            Set(varStatus, ${fxStr(`Projeto ${doc.ProposalCode || doc.Name} (${doc.Client}) carregado pelo Key User.`)})`,
        "            // END_KEYUSER_BTN_LOAD"
    ].join("\n");

    let screenYaml = fs.readFileSync(screenYamlPath, "utf8");
    screenYaml = screenYaml.replace(/ {12}=\/\/ BEGIN_KEYUSER_BTN_LOAD[\s\S]*? {12}\/\/ END_KEYUSER_BTN_LOAD/, btnBlock);
    fs.writeFileSync(screenYamlPath, screenYaml, "utf8");
}

async function main() {
    const args = process.argv.slice(2);
    const jsonArg = args.find((a) => !a.startsWith("--"));
    if (!jsonArg) {
        throw new Error("Informe o caminho do arquivo JSON do projeto. Ex.: node PowerPlatform/scripts/key-user-publish-project.js Exemplos/AOD1922.26_VWCO_Cancelamento_IC.json");
    }
    const offlineOnly = args.includes("--offline-only");
    const packAndPublish = args.includes("--pack-and-publish");

    const absJsonPath = path.resolve(process.cwd(), jsonArg);
    const rawDoc = JSON.parse(fs.readFileSync(absJsonPath, "utf8"));

    let token = "";
    if (!offlineOnly) {
        token = (process.env.DATAVERSE_TOKEN || "").trim();
        if (!token) {
            token = execSync("az account get-access-token --resource https://labce.crm2.dynamics.com/ --query accessToken -o tsv", {
                encoding: "utf8"
            }).trim();
        }
    }

    const authedFetch = async (url, init = {}) => {
        const headers = Object.assign({}, init.headers || {}, token ? { "Authorization": "Bearer " + token } : {});
        return fetch(url, Object.assign({}, init, { headers }));
    };

    const DFG = loadEngine(authedFetch);
    const { doc, fixes } = sanitizeDocumentForKeyUser(rawDoc, DFG.Engine);
    const calc = DFG.Engine.calculateProjectScenarios(doc);

    fs.writeFileSync(absJsonPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
    updateCanvasAppSources(doc, DFG.Engine);

    let projectId = "";
    if (!offlineOnly) {
        const xrm = DFG.getXrm();
        const existingRes = await xrm.WebApi.retrieveMultipleRecords(
            "atos_projeto",
            "?$select=atos_projetoid,atos_nomedoprojeto,atos_detalhesproposta&$filter=statecode eq 0&$top=500"
        );
        for (const p of existingRes.entities || []) {
            const pName = String(p.atos_nomedoprojeto || "");
            const pDet = String(p.atos_detalhesproposta || "");
            if ((doc.ProposalCode && pDet.includes(doc.ProposalCode)) || pName === doc.Name) {
                projectId = String(p.atos_projetoid || "").replace(/[{}]/g, "").toLowerCase();
                break;
            }
        }
        const saved = await DFG.Engine.importDesktopJsonToDataverse(xrm, doc, projectId);
        projectId = saved.projectId;
        const verifyReload = await DFG.Engine.exportProjectToDesktopJson(xrm, projectId);
        const verifyCalc = DFG.Engine.calculateProjectScenarios(verifyReload);
        assert.equal(verifyCalc.average.roundedTotalHours, calc.average.roundedTotalHours);
        assert.equal(verifyCalc.average.estimatedPrice.toFixed(2), calc.average.estimatedPrice.toFixed(2));
    }

    if (packAndPublish) {
        const canvasSrc = path.join(repoRoot, "PowerPlatform", "CanvasAppSrc");
        const msappOut = path.join(repoRoot, "PowerPlatform", "DynamicsFitGapStudio", "src", "CanvasApps", "atos_canvasapp_ed7e5_DocumentUri.msapp");
        const solSrc = path.join(repoRoot, "PowerPlatform", "DynamicsFitGapStudio", "src");
        const solZip = path.join(repoRoot, "PowerPlatform", "artifacts", "DynamicsFitGapStudio_unmanaged.zip");

        execSync(`pac canvas pack --sources "${canvasSrc}" --msapp "${msappOut}" --overwrite`, { stdio: "inherit" });
        execSync(`pac solution pack --zipfile "${solZip}" --folder "${solSrc}" --packagetype Unmanaged --allowWrite`, { stdio: "inherit" });
        if (!offlineOnly) {
            execSync(`pac solution import --path "${solZip}" --force-overwrite --publish-changes --async`, { stdio: "inherit" });
        }
    }

    console.log(JSON.stringify({
        persona: "key-user-fitgap",
        projectId: projectId || "(offline-only)",
        proposalCode: doc.ProposalCode,
        name: doc.Name,
        client: doc.Client,
        fixesApplied: fixes,
        requirementsCount: doc.Requirements.length,
        itemsCount: doc.Items.length,
        optimistic: { hours: calc.optimistic.roundedTotalHours, price: Number(calc.optimistic.estimatedPrice.toFixed(2)) },
        average: { hours: calc.average.roundedTotalHours, price: Number(calc.average.estimatedPrice.toFixed(2)) },
        pessimistic: { hours: calc.pessimistic.roundedTotalHours, price: Number(calc.pessimistic.estimatedPrice.toFixed(2)) },
        canvasAppSynced: true
    }, null, 2));
}

if (require.main === module) {
    main().catch((err) => {
        console.error("KEY USER PUBLISH ERROR:", err);
        process.exit(1);
    });
}

module.exports = { normalizeRqCode, sanitizeDocumentForKeyUser };
