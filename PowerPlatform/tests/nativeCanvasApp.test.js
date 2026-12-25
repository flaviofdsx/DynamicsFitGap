"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const zlib = require("node:zlib");

const powerPlatformDir = path.resolve(__dirname, "..");
const nativeSrcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc");
const legacySrcDir = path.join(powerPlatformDir, "CanvasAppSrc");
const solutionSrcDir = path.join(powerPlatformDir, "DynamicsFitGapStudio", "src");
const canvasAppsDir = path.join(solutionSrcDir, "CanvasApps");

const EXPECTED_TABLES = [
    { displayName: "Projetos", logicalName: "atos_projeto", entitySetName: "atos_projetos" },
    { displayName: "Requisitos", logicalName: "atos_requisito", entitySetName: "atos_requisitos" },
    { displayName: "FitGap Items", logicalName: "atos_fitgapitem", entitySetName: "atos_fitgapitems" },
    { displayName: "Estimativas de Atividade", logicalName: "atos_estimativadeatividade", entitySetName: "atos_estimativadeatividades" },
    { displayName: "Perfis Profissionais", logicalName: "atos_perfilprofissional", entitySetName: "atos_perfilprofissionals" },
    { displayName: "Taxas de Complexidade", logicalName: "atos_taxadecomplexidade", entitySetName: "atos_taxadecomplexidades" },
    { displayName: "Feriados", logicalName: "atos_feriado", entitySetName: "atos_feriados" },
    { displayName: "Item de Cronogramas", logicalName: "atos_itemdecronograma", entitySetName: "atos_itemdecronogramas" }
];

const FORBIDDEN_PERSONA_PATTERNS = [
    /especialista-power-platform/i,
    /analista-testes-fitgap/i,
    /key-user-fitgap/i,
    /Especialista em Power Platform/i,
    /Analista de Testes/i,
    /\bKey User\b/i
];

function collectFilesRecursive(dir) {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            out.push(...collectFilesRecursive(full));
        } else {
            out.push(full);
        }
    }
    return out;
}

test("generateNativeDataSources exports reusable generator function and returns all 8 Dataverse table descriptors", () => {
    const mod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    assert.equal(typeof mod.generateNativeDataSources, "function");
    const result = mod.generateNativeDataSources();
    assert.ok(result && Array.isArray(result.tables));
    assert.equal(result.tables.length, 8);
});

test("generateNativeDataSources updates DatabaseReferences and CdsDependencies in place while preserving existing AppVersion, Description, and CommitMessage", () => {
    const mod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const originalMeta = fs.readFileSync(metaPath, "utf8");

    try {
        const mutatedMeta = originalMeta
            .replace(/<AppVersion>[^<]*<\/AppVersion>/, "<AppVersion>2026-12-31T23:59:59Z</AppVersion>")
            .replace(/<Description>[^<]*<\/Description>/, "<Description>Descrição customizada preservada.</Description>")
            .replace(/<CommitMessage>[^<]*<\/CommitMessage>/, "<CommitMessage>Mensagem de versão preservada.</CommitMessage>")
            .replace(/<DatabaseReferences>[\s\S]*?<\/DatabaseReferences>/, "<DatabaseReferences>{}</DatabaseReferences>");
        fs.writeFileSync(metaPath, mutatedMeta, "utf8");

        mod.generateNativeDataSources();

        const updatedMeta = fs.readFileSync(metaPath, "utf8");
        assert.match(updatedMeta, /<AppVersion>2026-12-31T23:59:59Z<\/AppVersion>/);
        assert.match(updatedMeta, /<Description>Descrição customizada preservada\.<\/Description>/);
        assert.match(updatedMeta, /<CommitMessage>Mensagem de versão preservada\.<\/CommitMessage>/);
        assert.doesNotMatch(updatedMeta, /<DatabaseReferences>\{\}<\/DatabaseReferences>/);
        assert.match(updatedMeta, /atos_projetos/);
    } finally {
        fs.writeFileSync(metaPath, originalMeta, "utf8");
    }
});

test("CanvasManifest.json declares unique app GUIDs, official display name, and all 8 Dataverse tables in LocalDatabaseReferences", () => {
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const legacyManifestPath = path.join(legacySrcDir, "CanvasManifest.json");
    assert.ok(fs.existsSync(manifestPath), "CanvasAppNativeSrc/CanvasManifest.json must exist");

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const legacyManifest = JSON.parse(fs.readFileSync(legacyManifestPath, "utf8"));

    assert.equal(manifest.FormatVersion, "0.30");
    assert.equal(manifest.Properties.Name, "Dynamics FitGap Studio — Nativo");
    assert.equal(manifest.PublishInfo.AppName, "Dynamics FitGap Studio — Nativo");
    assert.notEqual(manifest.Properties.Id, legacyManifest.Properties.Id);
    assert.notEqual(manifest.Properties.FileID, legacyManifest.Properties.FileID);
    assert.match(manifest.Properties.Id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    assert.ok(Array.isArray(manifest.ScreenOrder) && manifest.ScreenOrder.includes("ScrPortfolio"));

    assert.equal(typeof manifest.Properties.LocalDatabaseReferences, "string");
    assert.ok(manifest.Properties.LocalDatabaseReferences.length > 2, "LocalDatabaseReferences must not be empty");
    const dbRefs = JSON.parse(manifest.Properties.LocalDatabaseReferences);
    assert.ok(dbRefs["default.cds"] && dbRefs["default.cds"].dataSources, "default.cds.dataSources must exist");
    const ds = dbRefs["default.cds"].dataSources;

    for (const tbl of EXPECTED_TABLES) {
        const match = Object.entries(ds).find(([, v]) => v.logicalName === tbl.logicalName);
        assert.ok(match, `Missing ${tbl.logicalName} in LocalDatabaseReferences`);
        assert.equal(match[1].entitySetName, tbl.entitySetName);
    }
});

test("DataSources directory contains NativeCDSDataSourceInfo descriptors for all 8 Dataverse tables", () => {
    const dsDir = path.join(nativeSrcDir, "DataSources");
    assert.ok(fs.existsSync(dsDir), "CanvasAppNativeSrc/DataSources directory must exist");

    for (const tbl of EXPECTED_TABLES) {
        const filePath = path.join(dsDir, `${tbl.displayName}.json`);
        assert.ok(fs.existsSync(filePath), `Missing DataSources/${tbl.displayName}.json`);
        const entries = JSON.parse(fs.readFileSync(filePath, "utf8"));
        assert.ok(Array.isArray(entries) && entries.length >= 1);

        const nativeEntry = entries.find((e) => e.Type === "NativeCDSDataSourceInfo");
        assert.ok(nativeEntry, `Missing NativeCDSDataSourceInfo in ${tbl.displayName}.json`);
        assert.equal(nativeEntry.Name, tbl.displayName);
        assert.equal(nativeEntry.DatasetName, "default.cds");
        assert.equal(nativeEntry.LogicalName, tbl.logicalName);
        assert.equal(nativeEntry.EntitySetName, tbl.entitySetName);
        assert.equal(nativeEntry.IsWritable, true);
        assert.ok(
            nativeEntry.NativeCDSDataSourceInfoNameMapping &&
            Object.keys(nativeEntry.NativeCDSDataSourceInfoNameMapping).length > 0,
            `${tbl.displayName}.json must include NativeCDSDataSourceInfoNameMapping`
        );
    }
});

test("Solution.xml (v2.2.0) and atos_fitgapnativo_b8f42.meta.xml register new Canvas App while preserving atos_canvasapp_ed7e5", () => {
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const legacyMetaPath = path.join(canvasAppsDir, "atos_canvasapp_ed7e5.meta.xml");
    const identityPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_AdditionalUris0_identity.json");
    const legacyIdentityPath = path.join(canvasAppsDir, "atos_canvasapp_ed7e5_AdditionalUris0_identity.json");
    const bgPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_BackgroundImageUri");
    const solutionXmlPath = path.join(solutionSrcDir, "Other", "Solution.xml");

    assert.ok(fs.existsSync(metaPath), "atos_fitgapnativo_b8f42.meta.xml must exist");
    assert.ok(fs.existsSync(legacyMetaPath), "atos_canvasapp_ed7e5.meta.xml must remain intact");
    assert.ok(fs.existsSync(identityPath), "atos_fitgapnativo_b8f42_AdditionalUris0_identity.json must exist");
    assert.ok(fs.existsSync(bgPath) && fs.statSync(bgPath).size > 0, "atos_fitgapnativo_b8f42_BackgroundImageUri must exist");

    const metaXml = fs.readFileSync(metaPath, "utf8");
    assert.match(metaXml, /<Name>atos_fitgapnativo_b8f42<\/Name>/);
    assert.match(metaXml, /<DisplayName>Dynamics FitGap Studio — Nativo<\/DisplayName>/);

    const dbRefsMatch = metaXml.match(/<DatabaseReferences>([\s\S]*?)<\/DatabaseReferences>/);
    assert.ok(dbRefsMatch, "<DatabaseReferences> must exist in meta.xml");
    const unescapedDbRefs = dbRefsMatch[1]
        .replace(/&quot;/g, "\"")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
    const metaDbRefs = JSON.parse(unescapedDbRefs);
    assert.ok(metaDbRefs["default.cds"] && metaDbRefs["default.cds"].dataSources);
    for (const tbl of EXPECTED_TABLES) {
        assert.ok(
            Object.values(metaDbRefs["default.cds"].dataSources).some((x) => x.logicalName === tbl.logicalName),
            `meta.xml DatabaseReferences missing ${tbl.logicalName}`
        );
    }

    const cdsDepsMatch = metaXml.match(/<CdsDependencies>([\s\S]*?)<\/CdsDependencies>/);
    assert.ok(cdsDepsMatch, "<CdsDependencies> must exist in meta.xml");
    const cdsDeps = JSON.parse(cdsDepsMatch[1].replace(/&quot;/g, "\""));
    assert.ok(Array.isArray(cdsDeps.cdsdependencies));

    const newIdentity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
    const legacyIdentity = JSON.parse(fs.readFileSync(legacyIdentityPath, "utf8"));
    assert.notEqual(newIdentity.App, legacyIdentity.App);
    assert.notEqual(newIdentity.Host, legacyIdentity.Host);
    assert.ok(newIdentity.ScrPortfolio, "Identity file must assign GUID to ScrPortfolio");

    const solutionXml = fs.readFileSync(solutionXmlPath, "utf8");
    assert.match(solutionXml, /<Version>2\.2\.0<\/Version>/);
    assert.match(solutionXml, /<RootComponent type="300" schemaName="atos_canvasapp_ed7e5" behavior="0" \/>/);
    assert.match(solutionXml, /<RootComponent type="300" schemaName="atos_fitgapnativo_b8f42" behavior="0" \/>/);
});

test("CanvasAppNativeSrc has zero htmlViewer, zero session personas, unique control names, safe YAML hashes, and exercises all native controls on ScrPortfolio", () => {
    const allFiles = collectFilesRecursive(nativeSrcDir);
    assert.ok(allFiles.length > 0);

    for (const file of allFiles) {
        if (file.endsWith(".msapp") || file.endsWith(".png")) continue;
        const content = fs.readFileSync(file, "utf8");
        assert.ok(!/\bhtmlViewer\b/.test(content), `Forbidden htmlViewer found in ${path.relative(nativeSrcDir, file)}`);
        for (const pat of FORBIDDEN_PERSONA_PATTERNS) {
            assert.ok(!pat.test(content), `Forbidden persona reference (${pat}) in ${path.relative(nativeSrcDir, file)}`);
        }
    }

    const srcDir = path.join(nativeSrcDir, "Src");
    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    assert.ok(yamlFiles.includes("App.fx.yaml"));
    assert.ok(yamlFiles.includes("ScrPortfolio.fx.yaml"));

    const seenControlNames = new Set();
    for (const yml of yamlFiles) {
        const lines = fs.readFileSync(path.join(srcDir, yml), "utf8").split(/\r?\n/);
        let blockIndent = -1;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const trimmed = line.trim();
            if (!trimmed) continue;
            const indent = line.match(/^(\s*)/)[1].length;
            if (blockIndent >= 0 && indent > blockIndent) {
                continue;
            }
            blockIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(line)) {
                blockIndent = indent;
                continue;
            }
            assert.ok(!line.includes("#"), `Unescaped '#' outside '|-' block in ${yml}:${i + 1}: ${line}`);

            const ctrlMatch = line.match(/^\s*([A-Za-z0-9_']+)\s+As\s+([A-Za-z0-9_.]+):/);
            if (ctrlMatch) {
                const ctrlName = ctrlMatch[1];
                if (ctrlName !== "App" && ctrlName !== "Host") {
                    assert.ok(!seenControlNames.has(ctrlName), `Duplicate control name '${ctrlName}' in ${yml}`);
                    seenControlNames.add(ctrlName);
                }
            }
        }
    }

    const controlTemplates = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "ControlTemplates.json"), "utf8"));
    assert.ok(controlTemplates.gallery, "ControlTemplates.json must register gallery");
    assert.ok(controlTemplates.galleryTemplate, "ControlTemplates.json must register galleryTemplate");

    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    for (const requiredType of [
        "As screen:",
        "As groupContainer.manualLayoutContainer:",
        "As gallery.galleryVertical:",
        "As label:",
        "As button:",
        "As text:",
        "As dropdown:",
        "As datepicker:",
        "As rectangle:",
        "As icon.Add:",
        "As image:"
    ]) {
        assert.ok(scrPortfolio.includes(requiredType), `ScrPortfolio.fx.yaml missing native control '${requiredType}'`);
    }
    assert.ok(
        !scrPortfolio.includes("As galleryTemplate:"),
        "ScrPortfolio.fx.yaml (.fx.yaml v0.30) must let GalleryTemplateTransform synthesize galleryTemplate to avoid duplicate galleryTemplate in .msapp"
    );
    assert.ok(scrPortfolio.includes("data:image/svg+xml;utf8,"), "ScrPortfolio.fx.yaml must include Semantix SVG image");
    assert.match(scrPortfolio, /Filter\(\s*Projetos\b/, "ScrPortfolio.fx.yaml must read Proyectos via Filter(Projetos, ...)");
    assert.ok(
        !scrPortfolio.includes("Coalesce(ThisItem.'Margem (%)', 0) * 100") &&
        !scrPortfolio.includes("Coalesce(ThisItem.'Coeficiente de segurança (%)', 0) * 100"),
        "ScrPortfolio.fx.yaml must not multiply 0..100 Dataverse percentage columns unconditionally by 100"
    );
    assert.match(
        scrPortfolio,
        /If\(\s*Abs\(\s*mVal\s*\)\s*>\s*1\s*,\s*mVal\s*,\s*mVal\s*\*\s*100\s*\)/,
        "ScrPortfolio.fx.yaml must normalize Margem (%) with If(Abs(val) > 1, val, val * 100)"
    );
    assert.match(
        scrPortfolio,
        /If\(\s*Abs\(\s*sVal\s*\)\s*>\s*1\s*,\s*sVal\s*,\s*sVal\s*\*\s*100\s*\)/,
        "ScrPortfolio.fx.yaml must normalize Coeficiente de segurança (%) with If(Abs(val) > 1, val, val * 100)"
    );
});

test("Task 2: build-native-canvas-app.js exports modular generator and registers all 9 Semantix screens in ScreenOrder and EditorState", () => {
    const builderPath = path.join(powerPlatformDir, "scripts", "build-native-canvas-app.js");
    assert.ok(fs.existsSync(builderPath), "PowerPlatform/scripts/build-native-canvas-app.js must exist");

    const builder = require(builderPath);
    assert.equal(typeof builder.buildNativeCanvasApp, "function");
    assert.equal(typeof builder.renderShell, "function");
    assert.ok(Array.isArray(builder.SCREEN_DEFINITIONS) && builder.SCREEN_DEFINITIONS.length === 9);

    const expectedScreens = [
        "ScrPortfolio",
        "ScrOverview",
        "ScrFitGap",
        "ScrTeam",
        "ScrSettings",
        "ScrProposals",
        "ScrSchedule",
        "ScrLifecycle",
        "ScrNaturalSearch"
    ];

    const manifest = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "CanvasManifest.json"), "utf8"));
    assert.deepEqual(manifest.ScreenOrder, expectedScreens);

    const srcDir = path.join(nativeSrcDir, "Src");
    const editorStateDir = path.join(srcDir, "EditorState");
    for (let i = 0; i < expectedScreens.length; i++) {
        const scr = expectedScreens[i];
        const prefix = `s0${i}_`;
        const fxPath = path.join(srcDir, `${scr}.fx.yaml`);
        const esPath = path.join(editorStateDir, `${scr}.editorstate.json`);
        assert.ok(fs.existsSync(fxPath), `Missing ${scr}.fx.yaml`);
        assert.ok(fs.existsSync(esPath), `Missing EditorState/${scr}.editorstate.json`);

        const fxContent = fs.readFileSync(fxPath, "utf8");
        assert.match(fxContent, new RegExp(`^${scr} As screen:`));
        assert.ok(fxContent.includes(`${prefix}cntSidebar As groupContainer.manualLayoutContainer:`));
        assert.ok(fxContent.includes(`${prefix}cntTopbar As groupContainer.manualLayoutContainer:`));
        assert.ok(fxContent.includes(`${prefix}cntHeaderCard As groupContainer.manualLayoutContainer:`));
        assert.ok(fxContent.includes("\"FIT-GAP NATIVO\""));
        assert.ok(fxContent.includes("\"DYNAMICS 365 & POWER PLATFORM\""));
        assert.ok(fxContent.includes("\"Tecnologia Fit-Gap: Dynamics 365 & Power Platform\""));
        assert.ok(fxContent.includes("Launch(\"https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html\")"));

        for (let navIdx = 0; navIdx < expectedScreens.length; navIdx++) {
            assert.ok(
                fxContent.includes(`Navigate(${expectedScreens[navIdx]}, ScreenTransition.Fade)`),
                `${scr}.fx.yaml must include sidebar navigation target ${expectedScreens[navIdx]}`
            );
        }
    }
});

test("Task 2: App.fx.yaml implements dual-case ParseJSON reader, 11 Dynamics 365 & Power Platform options, and Semantix Fit-Gap math", () => {
    const appFx = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");

    for (const tblRef of [
        "Projetos",
        "Requisitos",
        "'FitGap Items'",
        "'Estimativas de Atividade'",
        "'Perfis Profissionais'",
        "'Taxas de Complexidade'",
        "Feriados",
        "'Item de Cronogramas'"
    ]) {
        assert.ok(appFx.includes(tblRef), `App.fx.yaml must reference Dataverse table ${tblRef}`);
    }

    // Dual-case ParseJSON checks
    assert.ok(appFx.includes("ProposalCode") && appFx.includes(".code"), "App.fx.yaml must read both ProposalCode and code");
    assert.ok(appFx.includes("Lifecycle") && appFx.includes("lifecycle"), "App.fx.yaml must read both Lifecycle and lifecycle");
    assert.ok(appFx.includes("CustomActivities") && appFx.includes("activities"), "App.fx.yaml must read both CustomActivities and activities");
    assert.ok(appFx.includes("ProposalDetails") && appFx.includes("details"), "App.fx.yaml must read both ProposalDetails and details");

    // Exact 11 Dynamics 365 & Power Platform options in colPlatforms
    const platformsMatch = appFx.match(/ClearCollect\(\s*colPlatforms,([\s\S]*?)\);/);
    assert.ok(platformsMatch, "App.fx.yaml must initialize colPlatforms");
    const platformValues = [...platformsMatch[1].matchAll(/Value:\s*"([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(platformValues, [
        "Dynamics 365 Sales",
        "Dynamics 365 Customer Service",
        "Dynamics 365 Customer Insights / Marketing",
        "Dynamics 365 Field Service",
        "Power Apps (Model-Driven)",
        "Power Apps (Canvas)",
        "Power Automate",
        "Microsoft Dataverse",
        "Power Pages",
        "Power BI",
        "Copilot Studio"
    ]);

    // Semantix half-hour rounding and gross-up pricing math
    assert.match(appFx, /Round\([\s\S]*?\*\s*2\s*,\s*0\s*\)\s*\/\s*2/, "App.fx.yaml must round scenario hours to 0.5h");
    assert.match(appFx, /Max\(\s*0\.01\s*,\s*1\s*-\s*_tFrac\s*\)/, "App.fx.yaml must apply gross-up tax denominator Max(0.01, 1 - _tFrac)");
});

test("Task 2: ScrPortfolio, ScrOverview, and ScrFitGap implement native galleries, cascade RemoveIf, and required FitGap Item Patch", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");

    // ScrPortfolio checks: colPortfolioLive stage filtering (no ntext delegation), Abrir -> ScrOverview, and bottom-up cascade RemoveIf
    assert.ok(scrPortfolio.includes("colPortfolioLive"), "ScrPortfolio must bind gallery to colPortfolioLive");
    assert.ok(scrPortfolio.includes("s00_ddStage.Selected.Value"), "ScrPortfolio must filter colPortfolioLive by s00_ddStage.Selected.Value");
    assert.ok(
        !/in\s+'Configurações da proposta'/.test(scrPortfolio),
        "ScrPortfolio must never delegate 'in' onto Dataverse ntext column 'Configurações da proposta'"
    );
    assert.ok(scrPortfolio.includes("As icon.Trash:"), "ScrPortfolio must include icon.Trash for cascade delete");
    for (const delTarget of [
        "RemoveIf('Item de Cronogramas'",
        "RemoveIf('Estimativas de Atividade'",
        "RemoveIf('FitGap Items'",
        "RemoveIf(Feriados",
        "RemoveIf(Requisitos",
        "Remove(Projetos"
    ]) {
        assert.ok(scrPortfolio.includes(delTarget), `ScrPortfolio cascade delete missing ${delTarget}`);
    }
    assert.ok(scrPortfolio.includes("Patch(Projetos, Defaults(Projetos)"), "ScrPortfolio must create new budgets via Patch(Projetos, Defaults(Projetos), ...)");

    // ScrOverview checks: 3 scenario containers + 2 side-by-side galleries
    assert.ok(scrOverview.includes("\"OTIMISTA\"") && scrOverview.includes("\"MÉDIA\"") && scrOverview.includes("\"PESSIMISTA\""));
    assert.ok(scrOverview.includes("s01_galActivities As gallery.galleryVertical:"));
    assert.ok(scrOverview.includes("s01_galReqSummary As gallery.galleryVertical:"));
    assert.ok(!scrOverview.includes("As galleryTemplate:"), "ScrOverview must not declare manual As galleryTemplate:");

    // ScrFitGap checks: Novo Requisito, spacious 2-row Novo Item Fit-Gap, required 'FitGap Item', estimates sync, master-detail galleries
    assert.ok(scrFitGap.includes("Patch(Requisitos, Defaults(Requisitos)"), "ScrFitGap must create requirements via Patch(Requisitos, Defaults(Requisitos), ...)");
    assert.match(
        scrFitGap,
        /Patch\(\s*'FitGap Items'[\s\S]*?'FitGap Item'\s*:/,
        "ScrFitGap Patch('FitGap Items', ...) must always populate required primary column 'FitGap Item'"
    );
    assert.ok(
        scrFitGap.includes("Patch('Estimativas de Atividade'"),
        "ScrFitGap must sync 'Estimativas de Atividade' when Fit-Gap items change"
    );
    assert.ok(scrFitGap.includes("s02_galReqs As gallery.galleryVertical:"));
    assert.ok(scrFitGap.includes("s02_galItems As gallery.galleryVertical:"));
    assert.ok(!scrFitGap.includes("As galleryTemplate:"), "ScrFitGap must not declare manual As galleryTemplate:");
    assert.ok(scrFitGap.includes("TextMode.MultiLine"), "ScrFitGap item description must use TextMode.MultiLine");
    const descMatch = scrFitGap.match(/s02_txtItemDesc As text:([\s\S]*?)(?:\n    [a-z0-9_]+ As |\n$)/);
    assert.ok(descMatch, "s02_txtItemDesc control must exist in ScrFitGap.fx.yaml");
    const widthMatch = descMatch[1].match(/Width:\s*=(\d+)/);
    const heightMatch = descMatch[1].match(/Height:\s*=(\d+)/);
    assert.ok(widthMatch && Number(widthMatch[1]) >= 1070, "s02_txtItemDesc Width must be >= 1070");
    assert.ok(heightMatch && Number(heightMatch[1]) >= 56, "s02_txtItemDesc Height must be >= 56");
});

function extractFormulasFromFxYaml(content) {
    const lines = content.split(/\r?\n/);
    const formulas = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const blockMatch = line.match(/^(\s*)([A-Za-z0-9_']+):\s*\|[-+]?\s*$/);
        if (blockMatch) {
            const baseIndent = blockMatch[1].length;
            const propName = blockMatch[2];
            const collected = [];
            let j = i + 1;
            while (j < lines.length) {
                const sub = lines[j];
                if (!sub.trim()) {
                    collected.push("");
                    j++;
                    continue;
                }
                const subIndent = sub.match(/^(\s*)/)[1].length;
                if (subIndent <= baseIndent) break;
                collected.push(sub.trim());
                j++;
            }
            const joined = collected.join("\n").trim();
            if (joined.startsWith("=")) {
                formulas.push({ propName, line: i + 1, expr: joined.slice(1) });
            }
            i = j - 1;
            continue;
        }
        const inlineMatch = line.match(/^\s*([A-Za-z0-9_']+):\s*=(.+)$/);
        if (inlineMatch) {
            formulas.push({ propName: inlineMatch[1], line: i + 1, expr: inlineMatch[2].trim() });
        }
    }
    return formulas;
}

function validatePowerFxSyntaxBalance(expr, ctxLabel) {
    let inStr = false;
    let inSingleQuote = false;
    const stack = [];

    for (let i = 0; i < expr.length; i++) {
        const ch = expr[i];
        if (inStr) {
            if (ch === "\"") {
                if (expr[i + 1] === "\"") {
                    i++;
                } else {
                    inStr = false;
                }
            }
            continue;
        }
        if (inSingleQuote) {
            if (ch === "'") {
                if (expr[i + 1] === "'") {
                    i++;
                } else {
                    inSingleQuote = false;
                }
            }
            continue;
        }
        if (ch === "\"") {
            inStr = true;
            continue;
        }
        if (ch === "'") {
            inSingleQuote = true;
            continue;
        }
        if (ch === "(" || ch === "{" || ch === "[") {
            stack.push(ch);
        } else if (ch === ")" || ch === "}" || ch === "]") {
            const expected = ch === ")" ? "(" : ch === "}" ? "{" : "[";
            const actual = stack.pop();
            assert.equal(actual, expected, `Unbalanced '${ch}' in ${ctxLabel}`);
        }
    }
    assert.equal(inStr, false, `Unterminated double-quoted string in ${ctxLabel}`);
    assert.equal(inSingleQuote, false, `Unterminated single-quoted identifier in ${ctxLabel}`);
    assert.equal(stack.length, 0, `Unclosed '${stack.join("")}' in ${ctxLabel}`);
    assert.ok(!/;\s*[,)]/.test(expr), `Forbidden trailing semicolon before ',' or ')' in ${ctxLabel}`);
    assert.ok(!/;\s*;/.test(expr), `Forbidden double semicolon ';;' in ${ctxLabel}`);
    assert.ok(!/\bNull\b/.test(expr), `Forbidden 'Null' (use Blank()) in ${ctxLabel}`);

    // Verify Set(), Clear(), and ClearCollect() are never called inside ForAll()
    let depth = 0;
    const forAllDepths = [];
    for (let i = 0; i < expr.length; i++) {
        const ch = expr[i];
        if (ch === "\"") {
            i++;
            while (i < expr.length && !(expr[i] === "\"" && expr[i + 1] !== "\"")) {
                if (expr[i] === "\"" && expr[i + 1] === "\"") i++;
                i++;
            }
            continue;
        }
        if (ch === "'") {
            i++;
            while (i < expr.length && !(expr[i] === "'" && expr[i + 1] !== "'")) {
                if (expr[i] === "'" && expr[i + 1] === "'") i++;
                i++;
            }
            continue;
        }
        const rest = expr.slice(i);
        const fnMatch = rest.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
        if (fnMatch && (i === 0 || !/[A-Za-z0-9_.]/.test(expr[i - 1]))) {
            const fnName = fnMatch[1];
            if (fnName === "ForAll") {
                forAllDepths.push(depth + 1);
            } else if (forAllDepths.length > 0 && (fnName === "Set" || fnName === "Clear" || fnName === "ClearCollect")) {
                assert.fail(`Forbidden '${fnName}(...)' inside ForAll(...) in ${ctxLabel}`);
            }
        }
        if (ch === "(") {
            depth++;
        } else if (ch === ")") {
            if (forAllDepths.length > 0 && forAllDepths[forAllDepths.length - 1] === depth) {
                forAllDepths.pop();
            }
            depth--;
        }
    }
}

function readZipEntries(zipPath) {
    const buf = fs.readFileSync(zipPath);
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= 0; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    assert.ok(eocdOffset >= 0, "Valid ZIP EOCD header must exist in .msapp");
    const cdCount = buf.readUInt16LE(eocdOffset + 10);
    let cdPos = buf.readUInt32LE(eocdOffset + 16);
    const entries = {};

    for (let idx = 0; idx < cdCount; idx++) {
        assert.equal(buf.readUInt32LE(cdPos), 0x02014b50);
        const method = buf.readUInt16LE(cdPos + 10);
        const compSize = buf.readUInt32LE(cdPos + 20);
        const nameLen = buf.readUInt16LE(cdPos + 28);
        const extraLen = buf.readUInt16LE(cdPos + 30);
        const commentLen = buf.readUInt16LE(cdPos + 32);
        const localHeaderOffset = buf.readUInt32LE(cdPos + 42);
        const fileName = buf.slice(cdPos + 46, cdPos + 46 + nameLen).toString("utf8").replace(/\\/g, "/");

        const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const compSlice = buf.slice(dataStart, dataStart + compSize);
        entries[fileName] = method === 0 ? compSlice : zlib.inflateRawSync(compSlice);

        cdPos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
}

test("Task 2: All Power Fx formulas balance cleanly and packed .msapp preserves 8 Dataverse tables and single galleryTemplate per gallery", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    assert.equal(yamlFiles.length, 10, "Expected App.fx.yaml + 9 screen .fx.yaml files");

    let checkedFormulas = 0;
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");
        const formulas = extractFormulasFromFxYaml(content);
        for (const f of formulas) {
            validatePowerFxSyntaxBalance(f.expr, `${yml}:${f.line} (${f.propName})`);
            checkedFormulas++;
        }
    }
    assert.ok(checkedFormulas > 250, `Expected >250 validated Power Fx formulas, got ${checkedFormulas}`);

    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    assert.ok(fs.existsSync(msappPath), "Packed atos_fitgapnativo_b8f42_DocumentUri.msapp must exist");
    const entries = readZipEntries(msappPath);
    assert.ok(entries["Properties.json"], "Properties.json must exist inside .msapp");

    const props = JSON.parse(entries["Properties.json"].toString("utf8"));
    const packedDbRefs = JSON.parse(props.LocalDatabaseReferences || "{}");
    assert.ok(packedDbRefs["default.cds"] && packedDbRefs["default.cds"].dataSources);
    assert.equal(Object.keys(packedDbRefs["default.cds"].dataSources).length, 8);

    const controlFiles = Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"));
    assert.equal(controlFiles.length, 10, "Expected 10 top-level control JSON files (App + 9 screens) inside .msapp");

    const foundGalleries = {};
    function walkControlNode(node) {
        if (!node || typeof node !== "object") return;
        if (node.Template && node.Template.Name === "gallery") {
            const tplChildren = (node.Children || []).filter((c) => c.Template && c.Template.Name === "galleryTemplate");
            foundGalleries[node.Name] = tplChildren.length;
        }
        for (const child of node.Children || []) {
            walkControlNode(child);
        }
    }
    for (const cf of controlFiles) {
        const parsed = JSON.parse(entries[cf].toString("utf8"));
        walkControlNode(parsed.TopParent);
    }

    assert.deepEqual(foundGalleries, {
        s00_galPortfolio: 1,
        s01_galActivities: 1,
        s01_galReqSummary: 1,
        s02_galReqs: 1,
        s02_galItems: 1,
        s03_galEstimates: 1,
        s04_galActCoeffs: 1,
        s04_galTaxes: 1,
        s04_galProfiles: 1,
        s04_galRates: 1,
        s04_galHolidays: 1,
        s05_galCommercialSummary: 1,
        s06_galGantt: 1,
        s07_galFunnel: 1,
        s08_galNlqResults: 1
    });
});

test("Task 2 Fix Round 1: ParseJSON safe Value() checks, lossless atos_detalhesproposta round-trip, unrounded intermediate hours, header OnVisible resets, and ScrFitGap edit invariants", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );

    // 1. Never use Coalesce(Value( on UntypedObject fields (Value(Blank()) = 0 in Power Fx!)
    assert.ok(
        !/Coalesce\(\s*Value\(/.test(appFx) && !/Coalesce\(\s*Value\(/.test(engineFormulasSrc),
        "Must never use Coalesce(Value(...) on ParseJSON UntypedObject fields; test !IsBlank(...) before Value(...)"
    );
    assert.ok(
        appFx.includes("!IsBlank(_cfg.CachedSummary.AverageHours)") &&
        appFx.includes("!IsBlank(_cfg.cachedSummary.averageHours)"),
        "App.fx.yaml must check !IsBlank before Value() for CachedSummary/cachedSummary"
    );
    assert.ok(
        appFx.includes("!IsBlank(_cfg.ValidityDays)") &&
        appFx.includes("!IsBlank(_cfg.validityDays)") &&
        appFx.includes("!IsBlank(_cfg.ProposalDetails.validityDays)"),
        "App.fx.yaml must check !IsBlank before Value() for all ValidityDays/validityDays paths"
    );

    // 2. Lossless round-trip of estimatedDuration, billingMilestones, assignments, and custom project profiles
    assert.ok(appFx.includes("colMasterProfiles"), "App.fx.yaml must maintain colMasterProfiles and overlay project profiles");
    assert.ok(appFx.includes("varEstimatedDuration") && appFx.includes("varBillingMilestones"), "App.fx.yaml must load varEstimatedDuration and varBillingMilestones");
    assert.ok(appFx.includes("colSavedAssignments"), "App.fx.yaml must load colSavedAssignments from ActivityAssignments/assignments");
    assert.ok(
        scrOverview.includes("estimatedDuration:") &&
        scrOverview.includes("EstimatedDuration:") &&
        scrOverview.includes("billingMilestones:") &&
        scrOverview.includes("BillingMilestones:") &&
        scrOverview.includes("assignments:") &&
        scrOverview.includes("ActivityAssignments:") &&
        scrOverview.includes("ProfessionalProfiles:"),
        "Recalcular & Salvar Dataverse must serialize estimatedDuration, billingMilestones, assignments/ActivityAssignments, and profiles/ProfessionalProfiles"
    );
    // Custom project profile rate must take precedence over global Dataverse profile rate in _resolvedRate
    const resolvedRateMatch = appFx.match(/_resolvedRate:\s*If\(([\s\S]*?_act\.DefaultRate\s*)\)/);
    assert.ok(resolvedRateMatch, "_resolvedRate block must exist in App.fx.yaml");
    const profLookupPos = resolvedRateMatch[1].indexOf("_profLookup.Rate");
    const dvProfSalePos = resolvedRateMatch[1].indexOf("_dvProfSale");
    assert.ok(
        profLookupPos >= 0 && dvProfSalePos > profLookupPos,
        "_resolvedRate must prioritize colEffectiveProfiles (_profLookup.Rate) ahead of _dvProfSale"
    );

    // 3. Unrounded intermediate hours in colProjItems, colReqDirectSummary, and colCalcMatrix
    const calcMatrixBlock = engineFormulasSrc.match(/ForAll\(\s*colReqDirectSummary As _rqSum,([\s\S]*?)With\(\s*\{\s*_sFrac:/);
    assert.ok(calcMatrixBlock, "colCalcMatrix block must exist in engineFormulas.js");
    assert.ok(
        !/Round\(/.test(calcMatrixBlock[1]),
        "colCalcMatrix must keep exact unrounded _rawO/_rawP/_rawM and OptHours/AvgHours/PessHours"
    );

    // 4. Every screen resets shared header inputs on OnVisible
    const expectedScreens = [
        "ScrPortfolio", "ScrOverview", "ScrFitGap", "ScrTeam", "ScrSettings",
        "ScrProposals", "ScrSchedule", "ScrLifecycle", "ScrNaturalSearch"
    ];
    for (let i = 0; i < expectedScreens.length; i++) {
        const fx = fs.readFileSync(path.join(srcDir, `${expectedScreens[i]}.fx.yaml`), "utf8");
        const p = `s0${i}_`;
        assert.ok(fx.includes("OnVisible:"), `${expectedScreens[i]}.fx.yaml must define OnVisible`);
        assert.ok(
            fx.includes(`Reset(${p}txtHdrProject)`) &&
            fx.includes(`Reset(${p}txtHdrClient)`) &&
            fx.includes(`Reset(${p}txtHdrCode)`),
            `${expectedScreens[i]}.fx.yaml OnVisible must reset ${p}txtHdrProject, ${p}txtHdrClient, and ${p}txtHdrCode`
        );
    }

    // 5. ScrFitGap s02_ddReq Default + Reset(...) on edit/clear + previous RQ sync + RowKey highlight
    const ddReqBlock = scrFitGap.match(/s02_ddReq As dropdown:([\s\S]*?)s02_lblItemPlatCap As label:/);
    assert.ok(ddReqBlock && ddReqBlock[1].includes("Default: =varDraftItemReqLabel"), "s02_ddReq must bind Default: =varDraftItemReqLabel");
    for (const resetCtrl of [
        "Reset(s02_ddReq)",
        "Reset(s02_ddPlatform)",
        "Reset(s02_ddCat)",
        "Reset(s02_ddComp)",
        "Reset(s02_txtItemDesc)"
    ]) {
        assert.ok(scrFitGap.includes(resetCtrl), `ScrFitGap must call ${resetCtrl} when selecting/clearing item edits`);
    }
    assert.ok(scrFitGap.includes("varEditingItemPrevReqId"), "ScrFitGap must track varEditingItemPrevReqId and sync previous RQ when item moves RQ");
    assert.ok(
        scrFitGap.includes("ThisItem.RowKey = varEditingItemKey"),
        "s02_galItems.TemplateFill must highlight using deterministic RowKey = varEditingItemKey"
    );
});

test("Task 3: screenTeam.js, screenSettings.js, and screenProposals.js export builders with zero Coalesce(Value(...) hazards", () => {
    const expectedModules = [
        { file: "screenTeam.js", fn: "buildScrTeam" },
        { file: "screenSettings.js", fn: "buildScrSettings" },
        { file: "screenProposals.js", fn: "buildScrProposals" }
    ];

    for (const { file, fn } of expectedModules) {
        const modPath = path.join(powerPlatformDir, "scripts", "native-canvas", file);
        assert.ok(fs.existsSync(modPath), `PowerPlatform/scripts/native-canvas/${file} must exist`);

        const modSrc = fs.readFileSync(modPath, "utf8");
        assert.ok(
            !/Coalesce\(\s*Value\(/.test(modSrc),
            `${file} must never use Coalesce(Value(...); check !IsBlank(...) before Value(...)`
        );

        const mod = require(modPath);
        assert.equal(typeof mod[fn], "function", `${file} must export ${fn}`);
    }
});

test("Task 3: ScrTeam (03 Equipe por RQ) implements RQ filter, regenerate standard activities, native profile dropdown, adjusted hours override, and Salvar Linha", () => {
    const scrTeam = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrTeam.fx.yaml"), "utf8");

    assert.ok(!scrTeam.includes("As galleryTemplate:"), "ScrTeam must not declare manual As galleryTemplate:");
    assert.ok(scrTeam.includes("s03_ddReqFilter As dropdown:"), "ScrTeam must include requirement filter dropdown s03_ddReqFilter");
    assert.ok(scrTeam.includes("\"Todos os requisitos\"") && scrTeam.includes("colProjReqs"), "s03_ddReqFilter must offer 'Todos os requisitos' + colProjReqs");
    assert.ok(
        scrTeam.includes("\"Regerar Atividades Padrão no Dataverse\""),
        "ScrTeam must include 'Regerar Atividades Padrão no Dataverse' button"
    );
    assert.ok(scrTeam.includes("s03_galEstimates As gallery.galleryVertical:"), "ScrTeam must include native gallery s03_galEstimates");
    assert.ok(scrTeam.includes("colProjEstimates"), "s03_galEstimates must operate over colProjEstimates");
    assert.ok(scrTeam.includes("'Código RQ'") && scrTeam.includes("'Nome da atividade'"), "s03_galEstimates must display Código RQ and Nome da atividade");
    assert.ok(scrTeam.includes("s03_ddRowProfile As dropdown:") && scrTeam.includes("'Perfis Profissionais'"), "s03_galEstimates must include native dropdown of 'Perfis Profissionais'");
    assert.ok(scrTeam.includes("s03_txtRowAdjHours As text:") && scrTeam.includes("'Horas ajustadas'"), "s03_galEstimates must include numeric text input for 'Horas ajustadas'");
    assert.ok(scrTeam.includes("\"Salvar Linha\""), "s03_galEstimates must include 'Salvar Linha' button");
    assert.match(
        scrTeam,
        /Patch\(\s*'Estimativas de Atividade'\s*,\s*LookUp\(\s*'Estimativas de Atividade'[\s\S]*?'Perfil Profissional'\s*:[\s\S]*?'Horas ajustadas'\s*:/,
        "Salvar Linha must Patch('Estimativas de Atividade', LookUp('Estimativas de Atividade', ...), { 'Perfil Profissional': ..., 'Horas ajustadas': ... })"
    );
    assert.ok(scrTeam.includes("Reset(s03_ddReqFilter)"), "ScrTeam OnVisible must Reset(s03_ddReqFilter)");
});

test("Task 3: ScrSettings (04 Parâmetros) implements 4 subtabs (FIN, PROF, COMP, HOL), 9 ARC/AD/PM Semantix tiers, Max(1,...) capacity, OrgOwned alternate-key rate upsert, and datepicker holidays", () => {
    const appFx = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrSettings.fx.yaml"), "utf8");

    assert.ok(!scrSettings.includes("As galleryTemplate:"), "ScrSettings must not declare manual As galleryTemplate:");

    // 4 subtabs
    for (const tabCode of ["\"FIN\"", "\"PROF\"", "\"COMP\"", "\"HOL\""]) {
        assert.ok(
            scrSettings.includes(`Set(varSettingsTab, ${tabCode})`),
            `ScrSettings must include subtab switcher button for varSettingsTab = ${tabCode}`
        );
    }

    // 1. FIN subtab
    for (const finCtrl of [
        "s04_txtMarginPct As text:",
        "s04_txtAdditionalPct As text:",
        "s04_txtSafetyPct As text:",
        "s04_txtTaxPct As text:",
        "s04_galActCoeffs As gallery.galleryVertical:",
        "s04_galTaxes As gallery.galleryVertical:"
    ]) {
        assert.ok(scrSettings.includes(finCtrl), `ScrSettings FIN subtab missing ${finCtrl}`);
    }
    assert.ok(scrSettings.includes("\"Salvar Parâmetros no Projeto\""), "ScrSettings FIN subtab must include 'Salvar Parâmetros no Projeto' button");
    assert.ok(scrSettings.includes("Patch(\n                Projetos") || scrSettings.includes("Patch(Projetos"), "ScrSettings must Patch(Projetos, ...) preserving atos_detalhesproposta");

    // 2. PROF subtab & 9 Semantix ARC/AD/PM rates
    assert.ok(
        scrSettings.includes("\"Sincronizar 9 Perfis Oficiais Semantix no Dataverse\""),
        "ScrSettings PROF subtab must include 'Sincronizar 9 Perfis Oficiais Semantix no Dataverse' button"
    );
    assert.ok(scrSettings.includes("s04_galProfiles As gallery.galleryVertical:"), "ScrSettings PROF subtab must include s04_galProfiles");
    const expectedProfiles = [
        ["Junior AD02", "44.15"],
        ["Pleno AD03", "65.32"],
        ["Senior AD04", "115.68"],
        ["Especialista AD05", "190.11"],
        ["Arquiteto ARC05", "175.57"],
        ["Arquiteto ARC06", "320.49"],
        ["Gerente de Projetos Senior PM04", "127.79"],
        ["Gerente de Projetos Especialista PM05", "190.11"],
        ["Gerente de Projetos Padrao PM06", "271.08"]
    ];
    for (const [profName, profRate] of expectedProfiles) {
        assert.ok(
            appFx.includes(`"${profName}"`) && appFx.includes(profRate),
            `App.fx.yaml colOfficialProfiles must define ${profName} (${profRate})`
        );
    }

    // Every Patch('Perfis Profissionais', ...) in ScrSettings must pass 'Capacidade paralela': Max(1, ...)
    const profPatchMatches = [...scrSettings.matchAll(/Patch\(\s*'Perfis Profissionais'[\s\S]*?\}\s*\)/g)];
    assert.ok(profPatchMatches.length >= 3, "ScrSettings must support syncing 9 profiles, adding a profile, and editing row profiles");
    for (const m of profPatchMatches) {
        assert.match(
            m[0],
            /'Capacidade paralela'\s*:\s*Max\(\s*1\s*,/,
            `Every Patch('Perfis Profissionais', ...) must enforce 'Capacidade paralela': Max(1, ...): ${m[0]}`
        );
    }

    // 3. COMP subtab: OrgOwned alternate key upsert with all 5 required columns
    assert.ok(scrSettings.includes("s04_ddCompCatFilter As dropdown:"), "ScrSettings COMP subtab must include category filter dropdown");
    assert.ok(scrSettings.includes("s04_galRates As gallery.galleryVertical:"), "ScrSettings COMP subtab must include s04_galRates");
    assert.ok(scrSettings.includes("\"Salvar Taxa\""), "ScrSettings COMP subtab must include 'Salvar Taxa' button");
    const ratePatchMatches = [...scrSettings.matchAll(/Patch\(\s*'Taxas de Complexidade'[\s\S]*?\}\s*\)/g)];
    assert.ok(ratePatchMatches.length >= 1, "ScrSettings must Patch('Taxas de Complexidade', ...)");
    for (const m of ratePatchMatches) {
        assert.match(
            m[0],
            /Coalesce\(\s*LookUp\(\s*'Taxas de Complexidade'\s*,\s*Categoria\s*=[\s\S]*?&&\s*Complexidade\s*=[\s\S]*?\)\s*,\s*Defaults\(\s*'Taxas de Complexidade'\s*\)\s*\)/,
            "Patch('Taxas de Complexidade', ...) must upsert via Coalesce(LookUp('Taxas de Complexidade', Categoria = ... && Complexidade = ...), Defaults('Taxas de Complexidade'))"
        );
        for (const reqCol of ["Name:", "Categoria:", "Complexidade:", "'Horas Otimistas':", "'Horas Pessimistas':"]) {
            assert.ok(m[0].includes(reqCol), `Patch('Taxas de Complexidade', ...) must populate required column ${reqCol}`);
        }
        assert.ok(!/Proprietário|ownerid/i.test(m[0]), "OrgOwned 'Taxas de Complexidade' must never set Proprietário/ownerid");
    }

    // 4. HOL subtab: lowercase datepicker, + Adicionar Feriado, Gerar Feriados Nacionais, s04_galHolidays with Trash icon
    assert.ok(scrSettings.includes("s04_dpHolidayDate As datepicker:"), "ScrSettings HOL subtab must include lowercase As datepicker: s04_dpHolidayDate");
    assert.ok(scrSettings.includes("s04_txtHolidayName As text:"), "ScrSettings HOL subtab must include s04_txtHolidayName");
    assert.ok(scrSettings.includes("\"+ Adicionar Feriado\""), "ScrSettings HOL subtab must include '+ Adicionar Feriado' button");
    assert.ok(scrSettings.includes("\"Gerar Feriados Nacionais\""), "ScrSettings HOL subtab must include 'Gerar Feriados Nacionais' button");
    assert.ok(scrSettings.includes("s04_galHolidays As gallery.galleryVertical:"), "ScrSettings HOL subtab must include s04_galHolidays");
    assert.ok(scrSettings.includes("s04_icoDelHoliday As icon.Trash:"), "s04_galHolidays must include delete icon s04_icoDelHoliday");
    assert.match(
        scrSettings,
        /Patch\(\s*Feriados\s*,\s*Defaults\(\s*Feriados\s*\)[\s\S]*?'Nome do feriado'\s*:[\s\S]*?'Data do feriado'\s*:[\s\S]*?'Projeto \(vazio = global\)'\s*:\s*varCurrentProject/,
        "+ Adicionar Feriado must Patch(Feriados, Defaults(Feriados), { 'Nome do feriado': ..., 'Data do feriado': ..., 'Projeto (vazio = global)': varCurrentProject })"
    );

    // OnVisible resets
    for (const resetCtrl of [
        "Reset(s04_txtMarginPct)",
        "Reset(s04_txtAdditionalPct)",
        "Reset(s04_txtSafetyPct)",
        "Reset(s04_txtTaxPct)",
        "Reset(s04_dpHolidayDate)",
        "Reset(s04_txtHolidayName)"
    ]) {
        assert.ok(scrSettings.includes(resetCtrl), `ScrSettings OnVisible must include ${resetCtrl}`);
    }
});

test("Task 3: ScrProposals (05 Propostas) implements 3 section subtabs, 8 multiline proposal editors + validity/duration/milestones, lossless atos_detalhesproposta save, and Word (.docx) exporter", () => {
    const scrProposals = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrProposals.fx.yaml"), "utf8");

    assert.ok(!scrProposals.includes("As galleryTemplate:"), "ScrProposals must not declare manual As galleryTemplate:");

    // 3 section subtabs
    for (const secTab of ["\"OBJ_ESC\"", "\"FORA_PREM\"", "\"RESP_ENT_RIS_PAG\""]) {
        assert.ok(
            scrProposals.includes(`Set(varProposalTab, ${secTab})`),
            `ScrProposals must include section subtab button for varProposalTab = ${secTab}`
        );
    }

    // All 8 proposal section multiline editors + ValidityDays + EstimatedDuration + BillingMilestones
    const multilineControls = [
        "s05_txtObjective",
        "s05_txtScope",
        "s05_txtOutOfScope",
        "s05_txtAssumptions",
        "s05_txtResponsibilities",
        "s05_txtDeliverables",
        "s05_txtRisks",
        "s05_txtPaymentTerms",
        "s05_txtBillingMilestones"
    ];
    for (const ctrl of multilineControls) {
        const blockMatch = scrProposals.match(new RegExp(`${ctrl} As text:([\\s\\S]*?)(?:\\n        [a-z0-9_]+ As |\\n    [a-z0-9_]+ As |\\n$)`));
        assert.ok(blockMatch, `ScrProposals missing editor ${ctrl}`);
        assert.ok(blockMatch[1].includes("Mode: =TextMode.MultiLine"), `${ctrl} must use Mode: =TextMode.MultiLine`);
        assert.ok(scrProposals.includes(`Reset(${ctrl})`), `ScrProposals OnVisible must Reset(${ctrl})`);
    }
    assert.ok(scrProposals.includes("s05_txtValidityDays As text:"), "ScrProposals must include Validade (dias) input s05_txtValidityDays");
    assert.ok(scrProposals.includes("s05_txtEstimatedDuration As text:"), "ScrProposals must include Prazo Estimado input s05_txtEstimatedDuration");
    assert.ok(scrProposals.includes("Reset(s05_txtValidityDays)") && scrProposals.includes("Reset(s05_txtEstimatedDuration)"), "ScrProposals OnVisible must reset validity and duration inputs");

    // Save button preserving CustomActivities, CustomProfiles, ProfessionalProfiles, Taxes, Lifecycle, cachedSummary
    assert.ok(
        scrProposals.includes("\"Salvar Textos da Proposta no Dataverse\""),
        "ScrProposals must include 'Salvar Textos da Proposta no Dataverse' button"
    );
    for (const preservedKey of [
        "CustomActivities:",
        "CustomProfiles:",
        "ProfessionalProfiles:",
        "ActivityAssignments:",
        "Taxes:",
        "taxes:",
        "Lifecycle:",
        "cachedSummary:",
        "ProposalDetails:"
    ]) {
        assert.ok(
            scrProposals.includes(preservedKey),
            `ScrProposals save formula must preserve ${preservedKey} when reconstructing atos_detalhesproposta`
        );
    }

    // Word exporter CTA + commercial summary gallery
    assert.ok(
        scrProposals.includes("\"Abrir Exportador Word Oficial (.docx)\"") &&
        scrProposals.includes("Launch(\"https://labce.crm2.dynamics.com/WebResources/atos_FitGapStudio.html\")"),
        "ScrProposals must include 'Abrir Exportador Word Oficial (.docx)' button launching atos_FitGapStudio.html"
    );
    assert.ok(
        scrProposals.includes("s05_galCommercialSummary As gallery.galleryVertical:"),
        "ScrProposals must include native commercial summary gallery s05_galCommercialSummary"
    );
});

test("Task 3 Fix Round 1: s03_ddRowProfile Value rule, unconditional /100 for UI % inputs, lossless CustomActivities & ActivityAssignments, RawOpt/RawAvg/RawPess hours, and ScrSettings OnChange/PROF/Reset", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const screenSettingsSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "screenSettings.js"),
        "utf8"
    );
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );

    // 1. Critical 1: s03_ddRowProfile projects Value and compiles a Value rule in packed .msapp
    assert.ok(
        scrTeam.includes("s03_ddRowProfile.Selected.ProfileId") &&
        scrTeam.includes("Value: Coalesce(_profOpt.'Nome do perfil'"),
        "s03_ddRowProfile must project { Value: Coalesce(_profOpt.'Nome do perfil', ...), ProfileId: ... }"
    );
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const entries = readZipEntries(msappPath);
    let ddRowProfileNode = null;
    function findControlByName(node, targetName) {
        if (!node || typeof node !== "object") return null;
        if (node.Name === targetName) return node;
        for (const child of node.Children || []) {
            const found = findControlByName(child, targetName);
            if (found) return found;
        }
        return null;
    }
    for (const cf of Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"))) {
        const parsed = JSON.parse(entries[cf].toString("utf8"));
        ddRowProfileNode = findControlByName(parsed.TopParent, "s03_ddRowProfile");
        if (ddRowProfileNode) break;
    }
    assert.ok(ddRowProfileNode, "s03_ddRowProfile must exist inside packed .msapp Controls JSON");
    assert.ok(
        (ddRowProfileNode.Rules || []).some((r) => r.Property === "Value"),
        "s03_ddRowProfile in packed .msapp must compile a Value rule so Default matches 'Nome do perfil'"
    );

    // 2. Critical 2: Unconditional /100 for UI percentage textboxes (never gate <=1% like PIS=0.65% on Abs(...) > 1)
    assert.ok(
        !screenSettingsSrc.includes("Abs(_cPctIn) > 1") &&
        !screenSettingsSrc.includes("Abs(_txPctIn) > 1") &&
        !screenSettingsSrc.includes("Abs(_rowPctIn) > 1"),
        "screenSettings.js must never gate 0..100 UI percentage inputs on Abs(...) > 1"
    );
    assert.ok(
        screenSettingsSrc.includes("Max(0, _cPctIn) / 100") &&
        screenSettingsSrc.includes("Max(0, _txPctIn) / 100") &&
        screenSettingsSrc.includes("Max(0, _rowPctIn) / 100"),
        "applyActCoeffFx, addTaxFx, and applyTaxRowFx must unconditionally divide 0..100 UI inputs by 100"
    );

    // 3. Important 1: Lossless 10th+ CustomActivities & empty-RQ ActivityAssignments preservation
    assert.match(
        appFx,
        /Collect\(\s*colActivityDefs\s*,/,
        "App.fx.yaml must Collect(colActivityDefs, ...) for custom 10th+ activities not in colDefaultActivityDefs"
    );
    assert.ok(
        engineFormulasSrc.includes("CountRows(colCalcMatrix) > 0") &&
        engineFormulasSrc.includes("colSavedAssignments As _saSer"),
        "fxSaveCurrentProjectToDataverse must preserve colSavedAssignments when CountRows(colCalcMatrix) = 0"
    );

    // 4. Important 2: RawOptHours / RawAvgHours / RawPessHours preserved alongside 'Horas ajustadas'
    assert.ok(
        appFx.includes("RawOptHours: _rawO") &&
        appFx.includes("RawAvgHours: _rawM") &&
        appFx.includes("RawPessHours: _rawP"),
        "colCalcMatrix must expose RawOptHours, RawAvgHours, and RawPessHours"
    );
    assert.ok(
        scrTeam.includes("_cmRow.RawOptHours") &&
        scrTeam.includes("_cmRow.RawAvgHours") &&
        scrTeam.includes("_cmRow.RawPessHours") &&
        scrTeam.includes("ReqId = ThisItem.Requisito.Requisito"),
        "ScrTeam must resolve _cmRow by ReqId (with ReqCode fallback) and display RawOptHours / RawAvgHours / RawPessHours"
    );
    assert.ok(
        engineFormulasSrc.includes("Round(_cm.RawOptHours, 2)") &&
        engineFormulasSrc.includes("Round(_cm.RawAvgHours, 2)") &&
        engineFormulasSrc.includes("Round(_cm.RawPessHours, 2)") &&
        engineFormulasSrc.includes("Round(_cmGen.RawOptHours, 2)"),
        "Dataverse 'Esforço otimista/provável/pessimista (h)' must persist RawOptHours/RawAvgHours/RawPessHours separate from 'Horas ajustadas'"
    );

    // 5. Important 3: ScrSettings financial OnChange recalculation, PROF snapshot sync, and draft Reset(...)
    for (const finInput of ["s04_txtMarginPct", "s04_txtAdditionalPct", "s04_txtSafetyPct", "s04_txtTaxPct"]) {
        const blk = scrSettings.match(new RegExp(`${finInput} As text:([\\s\\S]*?)(?:\\n            s04_)`));
        assert.ok(blk && blk[1].includes("Set(varTotalDirectAvgHours"), `${finInput}.OnChange must trigger fxRecalculateMemory()`);
    }
    const scrSettingsProjectPatches = [...scrSettings.matchAll(/Patch\(\s*Projetos/g)];
    assert.ok(
        scrSettingsProjectPatches.length >= 4,
        "ScrSettings must persist project snapshot (CustomProfiles) after FIN save, sync 9 profiles, add profile, and save profile row"
    );
    for (const draftReset of [
        "Reset(s04_txtNewTaxName)",
        "Reset(s04_txtNewTaxPct)",
        "Reset(s04_txtNewProfName)",
        "Reset(s04_txtNewProfCost)",
        "Reset(s04_txtNewProfSale)",
        "Reset(s04_txtNewProfCap)"
    ]) {
        assert.ok(scrSettings.includes(draftReset), `ScrSettings OnVisible/extraResetFx must include ${draftReset}`);
    }
});



test("Task 4: All 9 screens in ScreenOrder are full native implementations (zero placeholder shells) and Task 4 modules have zero Coalesce(Value(...) hazards", () => {
    const expectedModules = [
        { file: "screenSchedule.js", fn: "buildScrSchedule" },
        { file: "screenLifecycle.js", fn: "buildScrLifecycle" },
        { file: "screenNaturalSearch.js", fn: "buildScrNaturalSearch" }
    ];

    for (const { file, fn } of expectedModules) {
        const modPath = path.join(powerPlatformDir, "scripts", "native-canvas", file);
        assert.ok(fs.existsSync(modPath), `PowerPlatform/scripts/native-canvas/${file} must exist`);

        const modSrc = fs.readFileSync(modPath, "utf8");
        assert.ok(
            !/Coalesce\(\s*Value\(/.test(modSrc),
            `${file} must never use Coalesce(Value(...); check !IsBlank(...) before Value(...)`
        );

        const mod = require(modPath);
        assert.equal(typeof mod[fn], "function", `${file} must export ${fn}`);
    }

    const manifest = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "CanvasManifest.json"), "utf8"));
    const expectedScreens = [
        "ScrPortfolio",
        "ScrOverview",
        "ScrFitGap",
        "ScrTeam",
        "ScrSettings",
        "ScrProposals",
        "ScrSchedule",
        "ScrLifecycle",
        "ScrNaturalSearch"
    ];
    assert.deepEqual(manifest.ScreenOrder, expectedScreens);

    const srcDir = path.join(nativeSrcDir, "Src");
    for (const scr of expectedScreens) {
        const fx = fs.readFileSync(path.join(srcDir, `${scr}.fx.yaml`), "utf8");
        assert.ok(
            !fx.includes("_cntModuleShellCard"),
            `${scr}.fx.yaml must be a full native screen implementation, not a _cntModuleShellCard stub`
        );
        assert.ok(
            fx.includes("As gallery.galleryVertical:"),
            `${scr}.fx.yaml must contain at least one native gallery.galleryVertical`
        );
        assert.ok(
            !fx.includes("As galleryTemplate:"),
            `${scr}.fx.yaml must never declare manual As galleryTemplate:`
        );
    }
});

test("Task 4: ScrSchedule (06 Cronograma) integrates with ScheduleRecalculationPlugin, filters FITGAP| items, guards varSchedSpanDays with Max(1,...), and compiles dropdown Value rules", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");

    // Top controls & resets
    assert.ok(scrSchedule.includes("s06_dpStartDate As datepicker:"), "ScrSchedule must include s06_dpStartDate As datepicker");
    assert.ok(scrSchedule.includes("s06_ddReqFilter As dropdown:"), "ScrSchedule must include s06_ddReqFilter As dropdown");
    assert.ok(scrSchedule.includes("s06_ddProfileFilter As dropdown:"), "ScrSchedule must include s06_ddProfileFilter As dropdown");
    assert.ok(
        scrSchedule.includes("\"Atualizar / Recalcular Cronograma no Dataverse\""),
        "ScrSchedule must include 'Atualizar / Recalcular Cronograma no Dataverse' button"
    );
    for (const resetCtrl of [
        "Reset(s06_dpStartDate)",
        "Reset(s06_ddReqFilter)",
        "Reset(s06_ddProfileFilter)"
    ]) {
        assert.ok(scrSchedule.includes(resetCtrl), `ScrSchedule OnVisible/extraResetFx must include ${resetCtrl}`);
    }

    // Triggers server-side ScheduleRecalculationPlugin via Patch(Projetos, LookUp(Projetos, ...), { 'Data de início': varScheduleStartDate }) + Refresh('Item de Cronogramas') + FITGAP| filter
    assert.match(
        scrSchedule,
        /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProject\.Projeto\s*\)\s*,\s*\{\s*'Data de início'\s*:\s*varScheduleStartDate\s*\}\s*\)/,
        "ScrSchedule must Patch(Projetos, LookUp(Projetos, Projeto = varCurrentProject.Projeto), { 'Data de início': varScheduleStartDate }) to trigger ScheduleRecalculationPlugin"
    );
    assert.ok(
        scrSchedule.includes("Refresh('Item de Cronogramas')"),
        "ScrSchedule must call Refresh('Item de Cronogramas')"
    );
    assert.ok(
        scrSchedule.includes("StartsWith('Identificador da Linha', \"FITGAP|\")") &&
        appFx.includes("StartsWith('Identificador da Linha', \"FITGAP|\")"),
        "Schedule loader must filter 'Item de Cronogramas' using StartsWith('Identificador da Linha', \"FITGAP|\")"
    );

    // 3 KPI cards
    for (const kpiLabel of ["\"Início do Projeto\"", "\"Término Previsto\"", "\"Dias Corridos / Atividades\""]) {
        assert.ok(scrSchedule.includes(kpiLabel), `ScrSchedule must include KPI card ${kpiLabel}`);
    }

    // Native Gantt gallery + 520px timeline track + zero-division guard Max(1, varSchedSpanDays)
    assert.ok(scrSchedule.includes("s06_galGantt As gallery.galleryVertical:"), "ScrSchedule must include s06_galGantt");
    assert.ok(scrSchedule.includes("Width: =520"), "ScrSchedule Gantt timeline track must be 520px wide");
    assert.match(
        scrSchedule,
        /Max\(\s*0\s*,\s*Min\(\s*508\s*,\s*Round\(\s*520\s*\*\s*DateDiff\(\s*varSchedMinDate\s*,\s*ThisItem\.StartDate\s*,\s*TimeUnit\.Days\s*\)\s*\/\s*Max\(\s*1\s*,\s*varSchedSpanDays\s*\)\s*,\s*0\s*\)\s*\)\s*\)/,
        "Gantt bar X must use exact formula guarded by Max(1, varSchedSpanDays)"
    );
    assert.match(
        scrSchedule,
        /Max\(\s*12\s*,\s*Min\(\s*520\s*,\s*Round\(\s*520\s*\*\s*\(\s*DateDiff\(\s*ThisItem\.StartDate\s*,\s*ThisItem\.EndDate\s*,\s*TimeUnit\.Days\s*\)\s*\+\s*1\s*\)\s*\/\s*Max\(\s*1\s*,\s*varSchedSpanDays\s*\)\s*,\s*0\s*\)\s*\)\s*\)/,
        "Gantt bar Width must use exact formula guarded by Max(1, varSchedSpanDays)"
    );

    // Dropdown Value rules inside packed .msapp
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const entries = readZipEntries(msappPath);
    function findCtrl(node, targetName) {
        if (!node || typeof node !== "object") return null;
        if (node.Name === targetName) return node;
        for (const child of node.Children || []) {
            const found = findCtrl(child, targetName);
            if (found) return found;
        }
        return null;
    }
    for (const ddName of ["s06_ddReqFilter", "s06_ddProfileFilter"]) {
        let ddNode = null;
        for (const cf of Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"))) {
            const parsed = JSON.parse(entries[cf].toString("utf8"));
            ddNode = findCtrl(parsed.TopParent, ddName);
            if (ddNode) break;
        }
        assert.ok(ddNode, `${ddName} must exist inside packed .msapp Controls JSON`);
        assert.ok(
            (ddNode.Rules || []).some((r) => r.Property === "Value"),
            `${ddName} inside packed .msapp must compile a Value rule`
        );
    }
});

test("Task 4: ScrLifecycle (07 Fluxo & Funil) implements 5 stage steppers (auto-filling dates only when blank), SDM/Client inputs, safe GO conversion %, and s07_galFunnel", () => {
    const scrLifecycle = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrLifecycle.fx.yaml"), "utf8");

    // 5 stage steppers setting varLcStage and auto-filling Today() ONLY when blank
    for (const st of ["\"Em Estimativa\"", "\"Em Revisão SDM\"", "\"Enviada ao Cliente\"", "\"Go\"", "\"No-Go\""]) {
        assert.ok(
            scrLifecycle.includes(`Set(varLcStage, ${st})`),
            `ScrLifecycle must include stepper button setting varLcStage = ${st}`
        );
    }
    assert.match(
        scrLifecycle,
        /If\(\s*IsBlank\(\s*Trim\(\s*varLcSentSdmAt\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Em Revisão SDM must auto-fill varLcSentSdmAt with Today() ONLY when blank"
    );
    assert.match(
        scrLifecycle,
        /If\(\s*IsBlank\(\s*Trim\(\s*varLcSentClientAt\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Enviada ao Cliente must auto-fill varLcSentClientAt with Today() ONLY when blank"
    );
    assert.match(
        scrLifecycle,
        /If\(\s*IsBlank\(\s*Trim\(\s*varLcDecisionAt\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Go/No-Go must auto-fill varLcDecisionAt with Today() ONLY when blank"
    );

    // Exact required controls & OnVisible resets
    const requiredControls = [
        ["s07_dpEstStart", "datepicker"],
        ["s07_txtSdmName", "text"],
        ["s07_dpSentSdm", "datepicker"],
        ["s07_txtClientName", "text"],
        ["s07_txtClientRole", "text"],
        ["s07_txtClientEmail", "text"],
        ["s07_dpSentClient", "datepicker"],
        ["s07_dpDecision", "datepicker"],
        ["s07_txtDecisionNotes", "text"]
    ];
    for (const [ctrlName, ctrlType] of requiredControls) {
        assert.ok(
            scrLifecycle.includes(`${ctrlName} As ${ctrlType}:`),
            `ScrLifecycle must declare ${ctrlName} As ${ctrlType}:`
        );
        assert.ok(
            scrLifecycle.includes(`Reset(${ctrlName})`),
            `ScrLifecycle OnVisible/extraResetFx must Reset(${ctrlName})`
        );
    }
    assert.ok(
        scrLifecycle.includes("\"Salvar Fluxo no Dataverse\""),
        "ScrLifecycle must include 'Salvar Fluxo no Dataverse' button"
    );
    assert.ok(
        scrLifecycle.includes("Patch(\n                Projetos") || scrLifecycle.includes("Patch(Projetos"),
        "Salvar Fluxo no Dataverse must Patch(Projetos, ...) updating atos_detalhesproposta"
    );

    // Lower Card: 4 Funnel KPIs + safe Go/No-Go conversion + s07_galFunnel + proportional 420px bar
    for (const kpiTitle of [
        "\"Total na Carteira\"",
        "\"Aguardando Cliente\"",
        "\"Aprovados em GO\"",
        "\"Taxa de Conversão GO %\""
    ]) {
        assert.ok(scrLifecycle.includes(kpiTitle), `ScrLifecycle must include KPI card ${kpiTitle}`);
    }
    assert.match(
        scrLifecycle,
        /If\(\s*CountRows\(\s*Filter\(\s*colPortfolioLive\s*,\s*Stage\s*=\s*"Go"\s*\|\|\s*Stage\s*=\s*"No-Go"\s*\)\s*\)\s*=\s*0\s*,\s*0\s*,/,
        "ScrLifecycle GO conversion KPI must guard zero division when Go + No-Go count is 0"
    );
    assert.ok(scrLifecycle.includes("s07_galFunnel As gallery.galleryVertical:"), "ScrLifecycle must include s07_galFunnel");
    assert.match(
        scrLifecycle,
        /Max\(\s*8\s*,\s*Round\(\s*420\s*\*\s*ThisItem\.StageValue\s*\/\s*Max\(\s*1\s*,\s*varFunnelMaxStageValue\s*\)\s*,\s*0\s*\)\s*\)/,
        "s07_galFunnel proportional bar Width must use Max(8, Round(420 * ThisItem.StageValue / Max(1, varFunnelMaxStageValue), 0))"
    );
});

test("Task 4: ScrNaturalSearch (08 Busca Natural) implements s08_txtQuery, Perguntar, 5 quick chips, PT-BR semantic evaluator, answer banner, and s08_galNlqResults", () => {
    const scrNaturalSearch = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrNaturalSearch.fx.yaml"), "utf8");

    assert.ok(scrNaturalSearch.includes("s08_txtQuery As text:"), "ScrNaturalSearch must include s08_txtQuery As text");
    assert.ok(scrNaturalSearch.includes("Reset(s08_txtQuery)"), "ScrNaturalSearch OnVisible/extraResetFx must Reset(s08_txtQuery)");
    assert.ok(scrNaturalSearch.includes("\"Perguntar\""), "ScrNaturalSearch must include 'Perguntar' button");

    const expectedChips = [
        "\"Resumo do funil\"",
        "\"Enviados ao cliente\"",
        "\"Quem recebeu cada proposta?\"",
        "\"Tabela oficial de custos ARC/AD/PM\"",
        "\"Requisitos do orçamento ativo\""
    ];
    for (const chipLabel of expectedChips) {
        assert.ok(
            scrNaturalSearch.includes(chipLabel),
            `ScrNaturalSearch must include quick-chip button ${chipLabel}`
        );
    }

    // Answer banner + structured results gallery
    assert.ok(scrNaturalSearch.includes("varNlqAnswer"), "ScrNaturalSearch must bind answer banner to varNlqAnswer");
    assert.ok(scrNaturalSearch.includes("colNlqRows"), "ScrNaturalSearch must populate and display colNlqRows");
    assert.ok(
        scrNaturalSearch.includes("s08_galNlqResults As gallery.galleryVertical:"),
        "ScrNaturalSearch must include s08_galNlqResults As gallery.galleryVertical"
    );

    // Live data sources & PT-BR semantic rules (accent normalization, No-Go before Go, graceful empty stage message)
    for (const ds of ["colPortfolioLive", "colProjReqs", "colProjItems", "colGlobalProfiles"]) {
        assert.ok(
            scrNaturalSearch.includes(ds),
            `ScrNaturalSearch evaluator must query live ${ds}`
        );
    }
    assert.ok(
        scrNaturalSearch.includes("Substitute(") && scrNaturalSearch.includes("\"ç\", \"c\""),
        "ScrNaturalSearch evaluator must normalize accents via Substitute(...)"
    );
    const noGoIdx = scrNaturalSearch.indexOf("\"no-go\" in _q");
    const goIdx = scrNaturalSearch.indexOf("\"aprovad\" in _q");
    assert.ok(noGoIdx >= 0 && goIdx > noGoIdx, "ScrNaturalSearch must evaluate No-Go stage intent before Go stage intent");
    assert.ok(
        scrNaturalSearch.includes("Nenhum orçamento encontrado atualmente na etapa"),
        "ScrNaturalSearch must display graceful Portuguese message when a queried stage is empty"
    );
});

test("Task 4 Fix Round 1: ScrNaturalSearch routes 'Em Revisão SDM' without recipient shadowing, re-evaluates unconditionally on OnVisible, and ScrLifecycle optional datepickers default to Blank() + Reset on Limpar", () => {
    const scrLifecycle = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrLifecycle.fx.yaml"), "utf8");
    const scrNaturalSearch = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrNaturalSearch.fx.yaml"), "utf8");

    // 1a. ScrNaturalSearch: SDM stage phrases ("revisao sdm", "em revisao", "com sdm", "no sdm") must NOT be swallowed by _isRecipientIntent
    assert.ok(
        scrNaturalSearch.includes("_isSdmStagePhrase") &&
        scrNaturalSearch.includes("!_isSdmStagePhrase") &&
        scrNaturalSearch.includes("\"quem e o sdm\" in _q"),
        "ScrNaturalSearch must distinguish SDM stage-filter phrases (_isSdmStagePhrase -> 'Em Revisão SDM') from SDM recipient queries ('quem e o sdm' / !_isSdmStagePhrase)"
    );

    // 1b. ScrNaturalSearch: OnVisible must re-evaluate unconditionally (never gated on IsBlank(Trim(varNlqAnswer)))
    assert.ok(
        !scrNaturalSearch.includes("IsBlank(Trim(varNlqAnswer))"),
        "ScrNaturalSearch OnVisible must re-evaluate unconditionally so portfolio/stage/RQ edits never show stale NLQ answers"
    );
    assert.ok(
        scrNaturalSearch.includes("If(IsBlank(Trim(varNlqQuery)), \"Resumo do funil\", varNlqQuery)"),
        "ScrNaturalSearch OnVisible/extraResetFx must evaluate If(IsBlank(Trim(varNlqQuery)), \"Resumo do funil\", varNlqQuery)"
    );

    // 2a. ScrLifecycle: Optional milestone datepickers must default to Blank() (never Today()) when milestone string is empty
    for (const [dpCtrl, lcVar] of [
        ["s07_dpSentSdm", "varLcSentSdmAt"],
        ["s07_dpSentClient", "varLcSentClientAt"],
        ["s07_dpDecision", "varLcDecisionAt"]
    ]) {
        const dpMatch = scrLifecycle.match(new RegExp(`${dpCtrl} As datepicker:([\\s\\S]*?)(?:\\n        s07_)`));
        assert.ok(dpMatch, `${dpCtrl} block must exist in ScrLifecycle.fx.yaml`);
        assert.ok(
            !dpMatch[1].includes("Today()"),
            `${dpCtrl}.DefaultDate must never fall back to Today() when ${lcVar} is blank`
        );
        assert.match(
            dpMatch[1],
            new RegExp(`DefaultDate:\\s*=If\\(\\s*!IsBlank\\(\\s*Trim\\(\\s*${lcVar}\\s*\\)\\s*\\)\\s*,\\s*IfError\\(\\s*DateValue\\(\\s*${lcVar}\\s*\\)\\s*,\\s*Blank\\(\\)\\s*\\)\\s*,\\s*Blank\\(\\)\\s*\\)`),
            `${dpCtrl}.DefaultDate must evaluate to Blank() when ${lcVar} is empty`
        );
        assert.ok(
            dpMatch[1].includes("InputTextPlaceholder: =\"Pendente\""),
            `${dpCtrl} must set InputTextPlaceholder: =\"Pendente\"`
        );
    }

    // 2b. ScrLifecycle: All 3 'Limpar' buttons must call Reset(...) on their corresponding optional datepicker
    for (const [clearBtn, dpCtrl] of [
        ["s07_btnClearSentSdm", "s07_dpSentSdm"],
        ["s07_btnClearSentClient", "s07_dpSentClient"],
        ["s07_btnClearDecision", "s07_dpDecision"]
    ]) {
        const btnMatch = scrLifecycle.match(new RegExp(`${clearBtn} As button:([\\s\\S]*?)(?:\\n        s07_)`));
        assert.ok(btnMatch, `${clearBtn} block must exist in ScrLifecycle.fx.yaml`);
        assert.ok(
            btnMatch[1].includes(`Reset(${dpCtrl})`),
            `${clearBtn}.OnSelect must call Reset(${dpCtrl}) after clearing the milestone date variable`
        );
    }
});

test("Final Review Fix Wave: Every dropdown compiles a Value rule in Controls/*.json, ScrFitGap CRUD persists cachedSummary in Projetos, ScrSchedule guards Patch(Projetos, LookUp(...)), and ScrNaturalSearch normalizes profile accents", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");
    const scrNaturalSearch = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");

    // 1. Important #1: Every dropdown control across Controls/*.json in packed .msapp compiles Property === "Value"
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const entries = readZipEntries(msappPath);
    const dropdownControls = [];
    function collectDropdowns(node) {
        if (!node || typeof node !== "object") return;
        if (node.Template && node.Template.Name === "dropdown") {
            dropdownControls.push({
                name: node.Name,
                hasValueRule: (node.Rules || []).some((r) => r.Property === "Value")
            });
        }
        for (const child of node.Children || []) {
            collectDropdowns(child);
        }
    }
    for (const cf of Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"))) {
        const parsed = JSON.parse(entries[cf].toString("utf8"));
        collectDropdowns(parsed.TopParent);
    }
    const expectedDropdownNames = [
        "s00_ddStage",
        "s02_ddReq",
        "s02_ddPlatform",
        "s02_ddCat",
        "s02_ddComp",
        "s03_ddReqFilter",
        "s03_ddRowProfile",
        "s04_ddCompCatFilter",
        "s06_ddReqFilter",
        "s06_ddProfileFilter"
    ];
    assert.deepEqual(
        dropdownControls.map((d) => d.name).sort(),
        [...expectedDropdownNames].sort(),
        "Controls/*.json inside packed .msapp must contain all 10 expected dropdown controls"
    );
    for (const dd of dropdownControls) {
        assert.equal(
            dd.hasValueRule,
            true,
            `Dropdown '${dd.name}' inside packed .msapp Controls/*.json must compile a Property === 'Value' rule`
        );
    }

    // 2. Important #2: ScrFitGap CRUD (saveReqFx, saveItemFx, cascadeDeleteReqFx, deleteItemFx) + shell topbar button persist Projetos.'Configurações da proposta'
    const fitGapProjectPatches = [
        ...scrFitGap.matchAll(
            /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProject\.Projeto\s*\)[\s\S]*?'Configurações da proposta'\s*:\s*_serializedCfg/g
        )
    ];
    assert.equal(
        fitGapProjectPatches.length,
        5,
        "ScrFitGap must persist Projetos.'Configurações da proposta' in topbar Recalcular & Salvar + all 4 RQ/Item CRUD handlers (saveReqFx, saveItemFx, cascadeDeleteReqFx, deleteItemFx)"
    );

    // 3. Important #3: ScrSchedule recalc button guards Patch(Projetos, ...) with LookUp(Projetos, Projeto = varCurrentProject.Projeto) and varScheduleStartDate
    const btnRecalcMatch = scrSchedule.match(/s06_btnRecalcSchedule As button:([\s\S]*?)(?:\n    s06_)/);
    assert.ok(btnRecalcMatch, "s06_btnRecalcSchedule block must exist in ScrSchedule.fx.yaml");
    assert.match(
        btnRecalcMatch[1],
        /Set\(\s*varCurrentProject\s*,\s*Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProject\.Projeto\s*\)\s*,\s*\{\s*'Data de início'\s*:\s*varScheduleStartDate\s*\}\s*\)\s*\)/,
        "s06_btnRecalcSchedule must Set(varCurrentProject, Patch(Projetos, LookUp(Projetos, Projeto = varCurrentProject.Projeto), { 'Data de início': varScheduleStartDate }))"
    );
    assert.ok(
        !btnRecalcMatch[1].includes("'Data de início': s06_dpStartDate.SelectedDate"),
        "s06_btnRecalcSchedule must never pass unguarded s06_dpStartDate.SelectedDate to Patch(Projetos, ...)"
    );

    // 4. Quick Polish: ScrNaturalSearch _isCostIntent strips accents from profile Name so 'Sênior', 'Júnior', and 'Padrão' match accent-insensitive queries
    assert.ok(
        scrNaturalSearch.includes("_normProfName:") &&
        scrNaturalSearch.includes("\"senior\" in _q && \"senior\" in _normProfName") &&
        scrNaturalSearch.includes("\"junior\" in _q && \"junior\" in _normProfName") &&
        scrNaturalSearch.includes("\"padrao\" in _q && \"padrao\" in _normProfName"),
        "ScrNaturalSearch _isCostIntent must match normalized _normProfName (stripAccentsFx(Name)) for accented Dataverse profile names"
    );
});
