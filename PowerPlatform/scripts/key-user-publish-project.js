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
 * 3. Sincroniza toda a carteira de orçamentos (Exemplos/*.json) e os 9 perfis oficiais (ARC/AD/PM) para o Canvas App (App.fx.yaml).
 * 4. Salva/atualiza o projeto completo e os 9 perfis no Dataverse (https://labce.crm2.dynamics.com/) e opcionalmente empacota/publica a solução.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { execSync } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..", "..");
const webResDir = path.join(repoRoot, "PowerPlatform", "DynamicsFitGapStudio", "src", "WebResources");
const appYamlPath = path.join(repoRoot, "PowerPlatform", "CanvasAppSrc", "Src", "App.fx.yaml");
const exemplosDir = path.join(repoRoot, "Exemplos");

function normalizeRqCode(code) {
    const raw = String(code || "").trim().toUpperCase();
    const m = raw.match(/^RQ[-_\s]*(\d+)$/i);
    if (!m) return raw || "RQ-01";
    const num = parseInt(m[1], 10);
    return "RQ-" + String(num).padStart(2, "0");
}

function fxStr(text) {
    const clean = String(text == null ? "" : text)
        .replace(/\r?\n/g, " • ")
        .replace(/\s+/g, " ")
        .trim();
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
    const validPlatforms = new Set(Array.from(engine.PLATFORMS, (p) => p.toLowerCase()));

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
        const rawCat = String(it.Category || "").trim();
        if (/^relatorio$/i.test(rawCat)) {
            fixes.push(`Item #${idx + 1}: categoria '${rawCat}' normalizada para 'Relatório'`);
            it.Category = "Relatório";
        } else if (/^instalacao\s*\/\s*manutencao$/i.test(rawCat)) {
            fixes.push(`Item #${idx + 1}: categoria '${rawCat}' normalizada para 'Instalação / Manutenção'`);
            it.Category = "Instalação / Manutenção";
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

function loadAllPortfolioDocs(activeDoc, activePath, engine) {
    const docsWithKeys = [];
    const seenPaths = new Set();
    if (activePath) seenPaths.add(path.resolve(activePath).toLowerCase());
    docsWithKeys.push({ key: activeDoc.ProposalCode || "PROJ-1", doc: activeDoc });

    if (fs.existsSync(exemplosDir)) {
        const files = fs.readdirSync(exemplosDir).filter((f) => f.toLowerCase().endsWith(".json")).sort();
        files.forEach((f, idx) => {
            const full = path.resolve(exemplosDir, f);
            if (seenPaths.has(full.toLowerCase())) return;
            try {
                const parsed = JSON.parse(fs.readFileSync(full, "utf8"));
                const { doc } = sanitizeDocumentForKeyUser(parsed, engine);
                docsWithKeys.push({ key: doc.ProposalCode || `PROJ-${idx + 2}`, doc });
            } catch (_e) {}
        });
    }
    return docsWithKeys;
}

function buildAppFxYaml(activeDoc, portfolioList, engine) {
    const officialProfilesLines = Array.from(engine.DEFAULT_PROFILES).slice(0, 9).map((p, idx) => {
        const codeMatch = String(p.name).match(/(ARC\d+|AD\d+|PM\d+)/i);
        const code = codeMatch ? codeMatch[1].toUpperCase() : `P0${idx + 1}`;
        return `            { Order: ${idx + 1}, Code: ${fxStr(code)}, Name: ${fxStr(p.name)}, Rate: ${Number(p.hourlyRate).toFixed(2)} }`;
    }).join(",\n");

    const portfolioRows = [];
    const allActRows = [];
    const allReqRows = [];
    const allItemRows = [];

    portfolioList.forEach(({ key, doc }) => {
        const calc = engine.calculateProjectScenarios(doc);
        const s = doc.Settings;
        const d = doc.ProposalDetails || {};
        const lc = doc.Lifecycle || engine.normalizeLifecycle({}, doc.ScheduleStartDate);
        const disp = `${doc.ProposalCode || "S/C"} — ${doc.Name} (${doc.Client || "Cliente"})`;

        portfolioRows.push(
            `            { ProjectKey: ${fxStr(key)}, DisplayTitle: ${fxStr(disp)}, ProposalCode: ${fxStr(doc.ProposalCode || "—")}, Name: ${fxStr(doc.Name)}, Client: ${fxStr(doc.Client || "—")}, Stage: ${fxStr(lc.Stage)}, SdmName: ${fxStr(lc.SdmName)}, ClientRecipientName: ${fxStr(lc.ClientRecipientName)}, ClientRecipientRole: ${fxStr(lc.ClientRecipientRole)}, ClientRecipientEmail: ${fxStr(lc.ClientRecipientEmail)}, EstimationStartedAt: ${fxStr(lc.EstimationStartedAt)}, SentToSdmAt: ${fxStr(lc.SentToSdmAt)}, SentToClientAt: ${fxStr(lc.SentToClientAt)}, DecisionAt: ${fxStr(lc.DecisionAt)}, DecisionNotes: ${fxStr(lc.DecisionNotes)}, SafetyPct: ${Number((s.SafetyCoefficient * 100).toFixed(2))}, MarginPct: ${Number((s.MarginPercent * 100).toFixed(2))}, AdditionalPct: ${Number((s.AdditionalChargePercent * 100).toFixed(2))}, TaxPct: ${Number((s.TaxPercent * 100).toFixed(2))}, ValidityDays: ${Number(d.ValidityDays || 30)}, WorkHoursDay: ${Number(s.WorkHoursPerDay || 8)}, Objective: ${fxStr(d.Objective || engine.defaultProposalText(doc, "Objective"))}, Scope: ${fxStr(d.Scope || engine.defaultProposalText(doc, "Scope"))}, OutOfScope: ${fxStr(d.OutOfScope || engine.defaultProposalText(doc, "OutOfScope"))}, Assumptions: ${fxStr(d.Assumptions || engine.defaultProposalText(doc, "Assumptions"))}, Responsibilities: ${fxStr(d.Responsibilities || engine.defaultProposalText(doc, "Responsibilities"))}, Deliverables: ${fxStr(d.Deliverables || engine.defaultProposalText(doc, "Deliverables"))}, Risks: ${fxStr(d.Risks || engine.defaultProposalText(doc, "Risks"))}, PaymentTerms: ${fxStr(d.PaymentTerms || engine.defaultProposalText(doc, "PaymentTerms"))}, AverageHours: ${Number(calc.average.roundedTotalHours.toFixed(1))}, EstimatedPrice: ${Number(calc.average.estimatedPrice.toFixed(2))} }`
        );

        const firstReq = (doc.Requirements[0] && doc.Requirements[0].Code) || "RQ-01";
        s.Activities.forEach((a, idx) => {
            const lower = a.Name.toLowerCase();
            const kind = lower === "funcional" ? "FUNC"
                : (lower === "desenvolvimento" ? "DEV"
                    : (lower === "instalação" || lower === "instalacao" ? "INST" : "DERIVED"));
            const asg = (doc.ActivityAssignments || []).find(
                (x) => x.RequirementCode === firstReq && x.ActivityName.toLowerCase() === lower
            );
            const prof = (asg && asg.ProfessionalProfile) || a.Name;
            const actAvgHours = Number((calc.average.activityHours && calc.average.activityHours[a.Name]) || 0);
            const actAvgCost = Number((calc.average.activityCosts && calc.average.activityCosts[a.Name]) || 0);
            const effectiveRate = actAvgHours > 0 ? (actAvgCost / actAvgHours) : Number(a.HourlyRate || 0);
            allActRows.push(
                `            { ProjectKey: ${fxStr(key)}, Order: ${idx + 1}, Name: ${fxStr(a.Name)}, Coeff: ${Number(a.Coefficient).toFixed(2)}, Profile: ${fxStr(prof)}, Rate: ${Number(effectiveRate.toFixed(6))}, Kind: "${kind}" }`
            );
        });

        doc.Requirements.forEach((r) => {
            allReqRows.push(`            { ProjectKey: ${fxStr(key)}, Code: ${fxStr(r.Code)}, Title: ${fxStr(r.Name)} }`);
        });

        const ratesNorm = s.ComplexityRates.map((r) => ({
            category: r.Category,
            complexity: r.Complexity,
            optimisticHours: r.OptimisticHours,
            pessimisticHours: r.PessimisticHours
        }));
        doc.Items.forEach((it) => {
            const sc = engine.getItemScenarioHours(ratesNorm, {
                category: it.Category,
                complexity: it.Complexity,
                measuredOptimisticHours: it.MeasuredOptimisticHours,
                measuredPessimisticHours: it.MeasuredPessimisticHours
            });
            const catLow = String(it.Category || "").toLowerCase();
            const bucket = catLow === "desenvolvimento" ? "DEV" : (catLow.includes("instala") ? "INST" : "FUNC");
            allItemRows.push(
                `            { ProjectKey: ${fxStr(key)}, ReqCode: ${fxStr(it.RequirementCode)}, Description: ${fxStr(it.Description)}, Feature: ${fxStr(it.PlatformOrFeature || "Dynamics 365 & Power Platform")}, Category: ${fxStr(it.Category)}, Complexity: ${fxStr(it.Complexity)}, Opt: ${sc.optimistic}, Avg: ${sc.probable}, Pess: ${sc.pessimistic}, Bucket: "${bucket}" }`
            );
        });
    });

    const activeKey = portfolioList[0].key;
    const activeSettings = activeDoc.Settings;
    const activeDetails = activeDoc.ProposalDetails || {};
    const activeLc = activeDoc.Lifecycle || engine.normalizeLifecycle({}, activeDoc.ScheduleStartDate);

    return `App As appinfo:
    BackEnabled: =true
    OnStart: |-
        =Set(varTab, "OVERVIEW");
        Set(varPersona, "KEY_USER");
        Set(varStatus, "Key User: Orçamento ativo carregado. Acesse '00 Orçamentos' para selecionar qualquer projeto da carteira.");
        Set(varActiveProjectKey, ${fxStr(activeKey)});
        Set(varProjName, ${fxStr(activeDoc.Name)});
        Set(varClientName, ${fxStr(activeDoc.Client)});
        Set(varProposalCode, ${fxStr(activeDoc.ProposalCode)});
        Set(varValidityDays, ${Number(activeDetails.ValidityDays || 30)});
        Set(varSafetyPct, ${Number((activeSettings.SafetyCoefficient * 100).toFixed(2))});
        Set(varMarginPct, ${Number((activeSettings.MarginPercent * 100).toFixed(2))});
        Set(varAdditionalPct, ${Number((activeSettings.AdditionalChargePercent * 100).toFixed(2))});
        Set(varTaxPct, ${Number((activeSettings.TaxPercent * 100).toFixed(2))});
        Set(varWorkHoursDay, ${Number(activeSettings.WorkHoursPerDay || 8)});
        Set(varStage, ${fxStr(activeLc.Stage)});
        Set(varEstStartDate, ${fxStr(activeLc.EstimationStartedAt)});
        Set(varSdmName, ${fxStr(activeLc.SdmName)});
        Set(varSentSdmDate, ${fxStr(activeLc.SentToSdmAt)});
        Set(varClientRecipientName, ${fxStr(activeLc.ClientRecipientName)});
        Set(varClientRecipientRole, ${fxStr(activeLc.ClientRecipientRole)});
        Set(varClientRecipientEmail, ${fxStr(activeLc.ClientRecipientEmail)});
        Set(varSentClientDate, ${fxStr(activeLc.SentToClientAt)});
        Set(varDecisionDate, ${fxStr(activeLc.DecisionAt)});
        Set(varDecisionNotes, ${fxStr(activeLc.DecisionNotes)});
        Set(varObjective, ${fxStr(activeDetails.Objective || engine.defaultProposalText(activeDoc, "Objective"))});
        Set(varScope, ${fxStr(activeDetails.Scope || engine.defaultProposalText(activeDoc, "Scope"))});
        Set(varOutOfScope, ${fxStr(activeDetails.OutOfScope || engine.defaultProposalText(activeDoc, "OutOfScope"))});
        Set(varAssumptions, ${fxStr(activeDetails.Assumptions || engine.defaultProposalText(activeDoc, "Assumptions"))});
        Set(varResponsibilities, ${fxStr(activeDetails.Responsibilities || engine.defaultProposalText(activeDoc, "Responsibilities"))});
        Set(varDeliverables, ${fxStr(activeDetails.Deliverables || engine.defaultProposalText(activeDoc, "Deliverables"))});
        Set(varRisks, ${fxStr(activeDetails.Risks || engine.defaultProposalText(activeDoc, "Risks"))});
        Set(varPaymentTerms, ${fxStr(activeDetails.PaymentTerms || engine.defaultProposalText(activeDoc, "PaymentTerms"))});
        Set(varNlQuery, "Qual o resumo geral do funil de orçamentos?");
        Set(varJsonPayload, "");
        ClearCollect(
            colOfficialProfiles,
${officialProfilesLines}
        );
        ClearCollect(
            colComplexityRates,
            { Category: "Recursos padrão", Complexity: "Simples", Opt: 1, Pess: 2 },
            { Category: "Recursos padrão", Complexity: "Média", Opt: 3, Pess: 6 },
            { Category: "Recursos padrão", Complexity: "Complexa", Opt: 8, Pess: 12 },
            { Category: "Configuração", Complexity: "Muito Simples", Opt: 1, Pess: 2 },
            { Category: "Configuração", Complexity: "Simples", Opt: 2, Pess: 4 },
            { Category: "Configuração", Complexity: "Média", Opt: 4, Pess: 8 },
            { Category: "Configuração", Complexity: "Complexa", Opt: 8, Pess: 12 },
            { Category: "Configuração", Complexity: "Muito Complexa", Opt: 16, Pess: 24 },
            { Category: "Fluxo de trabalho", Complexity: "Muito Simples", Opt: 1, Pess: 2 },
            { Category: "Fluxo de trabalho", Complexity: "Simples", Opt: 2, Pess: 4 },
            { Category: "Fluxo de trabalho", Complexity: "Média", Opt: 4, Pess: 8 },
            { Category: "Fluxo de trabalho", Complexity: "Complexa", Opt: 8, Pess: 12 },
            { Category: "Fluxo de trabalho", Complexity: "Muito Complexa", Opt: 16, Pess: 24 },
            { Category: "Personalização", Complexity: "Muito Simples", Opt: 1, Pess: 2 },
            { Category: "Personalização", Complexity: "Simples", Opt: 4, Pess: 8 },
            { Category: "Personalização", Complexity: "Média", Opt: 8, Pess: 12 },
            { Category: "Personalização", Complexity: "Complexa", Opt: 16, Pess: 24 },
            { Category: "Personalização", Complexity: "Muito Complexa", Opt: 24, Pess: 36 },
            { Category: "Desenvolvimento", Complexity: "Muito Simples", Opt: 2, Pess: 4 },
            { Category: "Desenvolvimento", Complexity: "Simples", Opt: 4, Pess: 8 },
            { Category: "Desenvolvimento", Complexity: "Média Baixa", Opt: 6, Pess: 12 },
            { Category: "Desenvolvimento", Complexity: "Média", Opt: 8, Pess: 16 },
            { Category: "Desenvolvimento", Complexity: "Complexa", Opt: 16, Pess: 24 },
            { Category: "Desenvolvimento", Complexity: "Muito Complexa", Opt: 24, Pess: 40 },
            { Category: "Desenvolvimento", Complexity: "Extremamente Complexa", Opt: 40, Pess: 80 },
            { Category: "Instalação / Manutenção", Complexity: "Simples", Opt: 4, Pess: 8 },
            { Category: "Instalação / Manutenção", Complexity: "Média", Opt: 8, Pess: 16 },
            { Category: "Instalação / Manutenção", Complexity: "Complexa", Opt: 16, Pess: 32 },
            { Category: "Relatório", Complexity: "Simples", Opt: 4, Pess: 8 },
            { Category: "Relatório", Complexity: "Média", Opt: 8, Pess: 16 },
            { Category: "Relatório", Complexity: "Complexa", Opt: 16, Pess: 24 },
            { Category: "Relatório", Complexity: "Muito Complexa", Opt: 24, Pess: 40 },
            { Category: "Relatório", Complexity: "Extremamente Complexa", Opt: 40, Pess: 80 }
        );
        ClearCollect(
            colPortfolio,
${portfolioRows.join(",\n")}
        );
        ClearCollect(
            colAllActivities,
${allActRows.join(",\n")}
        );
        ClearCollect(
            colAllRequirements,
${allReqRows.join(",\n")}
        );
        ClearCollect(
            colAllItems,
${allItemRows.join(",\n")}
        );
        ClearCollect(colActivityDefs, Filter(colAllActivities, ProjectKey = varActiveProjectKey));
        ClearCollect(colRequirements, Filter(colAllRequirements, ProjectKey = varActiveProjectKey));
        ClearCollect(colItems, Filter(colAllItems, ProjectKey = varActiveProjectKey));
        ClearCollect(
            colHolidays,
            { DateStr: Text(Year(Today())) & "-01-01", Name: "Confraternização Universal" },
            { DateStr: Text(Year(Today())) & "-04-21", Name: "Tiradentes" },
            { DateStr: Text(Year(Today())) & "-05-01", Name: "Dia do Trabalho" },
            { DateStr: Text(Year(Today())) & "-09-07", Name: "Independência do Brasil" },
            { DateStr: Text(Year(Today())) & "-10-12", Name: "Nossa Senhora Aparecida" },
            { DateStr: Text(Year(Today())) & "-11-02", Name: "Finados" },
            { DateStr: Text(Year(Today())) & "-11-15", Name: "Proclamação da República" },
            { DateStr: Text(Year(Today())) & "-11-20", Name: "Consciência Negra" },
            { DateStr: Text(Year(Today())) & "-12-25", Name: "Natal" }
        );
    Theme: =PowerAppsTheme

    Host As hostControl.DefaultHostControlVariant:
        OnCancel: =false
        OnEdit: =false
        OnNew: =false
        OnSave: =false
        OnView: =false
`;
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

    const fetchTokenFromAz = () => execSync(
        "az account get-access-token --resource https://labce.crm2.dynamics.com/ --query accessToken -o tsv",
        { encoding: "utf8" }
    ).trim();

    let token = "";
    if (!offlineOnly) {
        token = (process.env.DATAVERSE_TOKEN || "").trim();
        if (!token) {
            token = fetchTokenFromAz();
        }
    }

    const authedFetch = async (url, init = {}) => {
        let lastErr;
        for (let attempt = 1; attempt <= 4; attempt++) {
            const headers = Object.assign({}, init.headers || {}, token ? { "Authorization": "Bearer " + token } : {});
            try {
                const res = await fetch(url, Object.assign({}, init, { headers }));
                if (res.status === 401 && !process.env.DATAVERSE_TOKEN && attempt < 4) {
                    token = fetchTokenFromAz();
                    continue;
                }
                return res;
            } catch (err) {
                lastErr = err;
                if (attempt === 4) throw err;
                await new Promise((r) => setTimeout(r, attempt * 600));
            }
        }
        throw lastErr;
    };

    const DFG = loadEngine(authedFetch);
    const { doc, fixes } = sanitizeDocumentForKeyUser(rawDoc, DFG.Engine);
    const calc = DFG.Engine.calculateProjectScenarios(doc);

    fs.writeFileSync(absJsonPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
    const portfolioList = loadAllPortfolioDocs(doc, absJsonPath, DFG.Engine);
    const appYamlContent = buildAppFxYaml(doc, portfolioList, DFG.Engine);
    fs.writeFileSync(appYamlPath, appYamlContent, "utf8");

    let projectId = "";
    if (!offlineOnly) {
        const xrm = DFG.getXrm();
        const existingRes = await xrm.WebApi.retrieveMultipleRecords(
            "atos_projeto",
            "?$select=atos_projetoid,atos_nomedoprojeto,atos_detalhesproposta&$filter=statecode eq 0&$top=500"
        );

        const syncAllPortfolio = args.includes("--sync-all-portfolio");
        // Sync official 9 cost profiles + active project (and any missing portfolio projects) into Dataverse
        for (const entry of portfolioList) {
            let matchId = "";
            let alreadyHasLifecycle = false;
            for (const p of existingRes.entities || []) {
                const pName = String(p.atos_nomedoprojeto || "");
                const pDet = String(p.atos_detalhesproposta || "");
                if ((entry.doc.ProposalCode && pDet.includes(entry.doc.ProposalCode)) || pName === entry.doc.Name) {
                    matchId = String(p.atos_projetoid || "").replace(/[{}]/g, "").toLowerCase();
                    alreadyHasLifecycle = pDet.includes("cachedSummary");
                    break;
                }
            }
            if (entry.doc !== doc && matchId && alreadyHasLifecycle && !syncAllPortfolio) {
                continue;
            }
            const savedEntry = await DFG.Engine.importDesktopJsonToDataverse(xrm, entry.doc, matchId);
            if (entry.doc === doc) {
                projectId = savedEntry.projectId;
            }
        }

        // Re-touch the primary doc last so modifiedon desc places it at #1 if desired
        if (projectId && portfolioList.length > 1) {
            await xrm.WebApi.updateRecord("atos_projeto", projectId, {
                atos_nomedoprojeto: doc.Name
            });
        }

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
        portfolioCount: portfolioList.length,
        proposalCode: doc.ProposalCode,
        name: doc.Name,
        client: doc.Client,
        stage: doc.Lifecycle.Stage,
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
