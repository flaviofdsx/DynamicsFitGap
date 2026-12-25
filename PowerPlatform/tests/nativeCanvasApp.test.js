"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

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
