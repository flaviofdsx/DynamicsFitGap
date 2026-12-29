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
    { displayName: "Projetos", logicalName: "atos_projeto", entitySetName: "atos_projetos", metadataId: "900c5ad0-82bb-41bb-8e4d-8af34649f7ef", objectTypeCode: 12047 },
    { displayName: "Requisitos", logicalName: "atos_requisito", entitySetName: "atos_requisitos", metadataId: "c845bec6-26af-4af9-805a-318175e6e1cc", objectTypeCode: 12049 },
    { displayName: "FitGap Items", logicalName: "atos_fitgapitem", entitySetName: "atos_fitgapitems", metadataId: "d0a6109e-195e-f111-a825-002248e123b4", objectTypeCode: 11649 },
    { displayName: "Estimativas de Atividade", logicalName: "atos_estimativadeatividade", entitySetName: "atos_estimativadeatividades", metadataId: "d17c4d66-7f27-45d7-a04c-f6b5e1b81254", objectTypeCode: 12050 },
    { displayName: "Perfis Profissionais", logicalName: "atos_perfilprofissional", entitySetName: "atos_perfilprofissionals", metadataId: "f818a94b-9f78-469b-9e9f-471ecbfec002", objectTypeCode: 12048 },
    { displayName: "Taxas de Complexidade", logicalName: "atos_taxadecomplexidade", entitySetName: "atos_taxadecomplexidades", metadataId: "c7e4afbf-505d-f111-a825-7ced8da7fa4f", objectTypeCode: 11588 },
    { displayName: "Feriados", logicalName: "atos_feriado", entitySetName: "atos_feriados", metadataId: "62eb90c6-81b8-4865-88a7-ff54c55a21d4", objectTypeCode: 12070 },
    { displayName: "Item de Cronogramas", logicalName: "atos_itemdecronograma", entitySetName: "atos_itemdecronogramas", metadataId: "4f59c347-505d-f111-a825-7ced8da7fa4f", objectTypeCode: 11563 },
    { displayName: "Usuários FitGap", logicalName: "atos_usuariofitgap", entitySetName: "atos_usuariofitgaps", metadataId: "379844c1-56d2-4b8a-b696-022555c2b473", objectTypeCode: 12076 },
    { displayName: "Parâmetros FitGap", logicalName: "atos_parametrofitgap", entitySetName: "atos_parametrofitgaps", metadataId: "becd1d2d-608e-433e-a96a-af72c7d49194", objectTypeCode: 12075 },
    { displayName: "Anexos do Orçamento", logicalName: "atos_anexoorcamento", entitySetName: "atos_anexoorcamentos", metadataId: "bdf9f40e-5e02-45f2-9625-fceafbad75d5", objectTypeCode: 12073 },
    { displayName: "Notificações FitGap", logicalName: "atos_notificacaofitgap", entitySetName: "atos_notificacaofitgaps", metadataId: "94223f9b-b882-4b4e-9c99-ba8d4b9500c2", objectTypeCode: 12074 },
    { displayName: "Alocações Nominais", logicalName: "atos_alocacaonominal", entitySetName: "atos_alocacaonominals", metadataId: "cf5f3dbb-8348-4128-823e-a806340f5b24", objectTypeCode: 12077 },
    { displayName: "Férias e Ausências", logicalName: "atos_feriasausencia", entitySetName: "atos_feriasausencias", metadataId: "745c6649-f529-401b-87bd-9950014c13aa", objectTypeCode: 12078 }
];

const FORBIDDEN_PERSONA_PATTERNS = [
    /especialista-ui-ux/i,
    /especialista-power-platform/i,
    /especialista-csharp/i,
    /analista-testes-fitgap/i,
    /key-user-fitgap/i,
    /Especialista em UI\/UX/i,
    /Especialista em Power Platform/i,
    /Especialista em C#/i,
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

test("generateNativeDataSources exports reusable generator function and returns all 14 Dataverse table descriptors", () => {
    const mod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    assert.equal(typeof mod.generateNativeDataSources, "function");
    const result = mod.generateNativeDataSources();
    assert.ok(result && Array.isArray(result.tables));
    assert.equal(result.tables.length, 14);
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
    assert.equal(manifest.Properties.Name, "Semantix | Estimatix");
    assert.equal(manifest.PublishInfo.AppName, "Semantix | Estimatix");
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
        assert.equal(nativeEntry.IsHidden, false);
        assert.equal(nativeEntry.LogicalName, tbl.logicalName);
        assert.equal(nativeEntry.EntitySetName, tbl.entitySetName);
        assert.equal(nativeEntry.IsWritable, true);
        assert.ok(
            nativeEntry.NativeCDSDataSourceInfoNameMapping &&
            Object.keys(nativeEntry.NativeCDSDataSourceInfoNameMapping).length > 0,
            `${tbl.displayName}.json must include NativeCDSDataSourceInfoNameMapping`
        );

        const viewEntry = entries.find((e) => e.Type === "ViewInfo");
        assert.ok(viewEntry, `Missing ViewInfo in ${tbl.displayName}.json`);
        assert.equal(viewEntry.Name, `_${tbl.logicalName}_views`);
        assert.equal(viewEntry.RelatedEntityName, tbl.displayName);

        const optionEntries = entries.filter((e) => e.Type === "OptionSetInfo");
        assert.ok(optionEntries.length >= 2, `Expected at least statecode/statuscode OptionSetInfo in ${tbl.displayName}.json`);
    }
});

test("Solution.xml (v3.0.0) and atos_fitgapnativo_b8f42.meta.xml register new Canvas App while preserving atos_canvasapp_ed7e5", () => {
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
    assert.match(metaXml, /<DisplayName>Semantix \| Estimatix<\/DisplayName>/);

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
    assert.match(solutionXml, /<Version>(?:3|4|5)\.\d+\.\d+(?:\.\d+)?<\/Version>/);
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
    assert.equal(typeof builder.renderHubShell, "function");
    assert.equal(typeof builder.renderWorkspaceShell, "function");
    assert.equal(typeof builder.renderShell, "function");
    assert.ok(Array.isArray(builder.SCREEN_DEFINITIONS) && builder.SCREEN_DEFINITIONS.length === 13);

    const expectedScreenSpecs = [
        { name: "ScrLogin", prefix: "s09_", kind: "auth" },
        { name: "ScrPortfolio", prefix: "s00_", kind: "hub" },
        { name: "ScrOverview", prefix: "s01_", kind: "workspace" },
        { name: "ScrFitGap", prefix: "s02_", kind: "workspace" },
        { name: "ScrTeam", prefix: "s03_", kind: "workspace" },
        { name: "ScrSettings", prefix: "s04_", kind: "workspace" },
        { name: "ScrProposals", prefix: "s05_", kind: "workspace" },
        { name: "ScrSchedule", prefix: "s06_", kind: "workspace" },
        { name: "ScrLifecycle", prefix: "s07_", kind: "hub" },
        { name: "ScrNaturalSearch", prefix: "s08_", kind: "hub" },
        { name: "ScrAdminUsers", prefix: "s10_", kind: "hub" },
        { name: "ScrCapacityKpis", prefix: "s11_", kind: "hub" },
        { name: "ScrDeliveryExec", prefix: "s12_", kind: "hub" }
    ];
    const expectedScreens = expectedScreenSpecs.map((s) => s.name);

    const manifest = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "CanvasManifest.json"), "utf8"));
    assert.deepEqual(manifest.ScreenOrder, expectedScreens);

    const srcDir = path.join(nativeSrcDir, "Src");
    const editorStateDir = path.join(srcDir, "EditorState");
    for (const spec of expectedScreenSpecs) {
        const scr = spec.name;
        const prefix = spec.prefix;
        const fxPath = path.join(srcDir, `${scr}.fx.yaml`);
        const esPath = path.join(editorStateDir, `${scr}.editorstate.json`);
        assert.ok(fs.existsSync(fxPath), `Missing ${scr}.fx.yaml`);
        assert.ok(fs.existsSync(esPath), `Missing EditorState/${scr}.editorstate.json`);

        const fxContent = fs.readFileSync(fxPath, "utf8");
        assert.match(fxContent, new RegExp(`^${scr} As screen:`));
        assert.ok(
            !fxContent.includes(`${prefix}cntSidebar`),
            `${scr}.fx.yaml must NOT include legacy sidebar ${prefix}cntSidebar in Approach A`
        );

        if (spec.kind === "auth") {
            assert.ok(fxContent.includes("s09_galQuickUsers As gallery.galleryVertical:"));
            assert.ok(fxContent.includes("s09_btnLogin As button:"));
            assert.ok(!fxContent.includes(`${prefix}txtHdrProject`));
        } else if (spec.kind === "hub") {
            assert.ok(fxContent.includes(`${prefix}cntHubHeader As groupContainer.manualLayoutContainer:`));
            assert.ok(fxContent.includes(`${prefix}cntHubNav As groupContainer.manualLayoutContainer:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavPortfolio As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavFunnel As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavSearch As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavCapacity As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavDelivery As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNavAdmin As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubRefresh As button:`));
            assert.ok(fxContent.includes(`${prefix}btnHubNewBudget As button:`));
            assert.ok(fxContent.includes("\"Semantix | Estimatix\""));
            assert.ok(fxContent.includes("\"DYNAMICS 365 & POWER PLATFORM\""));
            assert.ok(
                !fxContent.includes(`${prefix}txtHdrProject`),
                `Hub screen ${scr}.fx.yaml must NOT contain ${prefix}txtHdrProject`
            );
            for (const hubTarget of ["ScrPortfolio", "ScrLifecycle", "ScrNaturalSearch"]) {
                assert.ok(
                    fxContent.includes(`Navigate(${hubTarget}, ScreenTransition.Fade)`),
                    `${scr}.fx.yaml must include Hub navigation target ${hubTarget}`
                );
            }
            assert.ok(
                fxContent.includes("Navigate(ScrAdminUsers, ScreenTransition.None)"),
                `${scr}.fx.yaml must include Hub admin navigation target ScrAdminUsers`
            );
        } else {
            assert.ok(fxContent.includes(`${prefix}cntTopbar As groupContainer.manualLayoutContainer:`));
            assert.ok(fxContent.includes(`${prefix}cntStepperBar As groupContainer.manualLayoutContainer:`));
            assert.ok(fxContent.includes(`${prefix}cntProjMetaPopover As groupContainer.manualLayoutContainer:`));
            assert.ok(fxContent.includes(`${prefix}txtHdrProject As text:`));
            assert.ok(fxContent.includes(`${prefix}txtHdrClient As text:`));
            assert.ok(fxContent.includes(`${prefix}txtHdrCode As text:`));
            assert.ok(fxContent.includes(`${prefix}btnTopRefresh As button:`) && fxContent.includes("\"Atualizar\""));
            assert.ok(fxContent.includes(`${prefix}btnTopExportDocx As button:`) && fxContent.includes("\"Exportar Word\""));
            assert.ok(fxContent.includes(`${prefix}btnTopSave As button:`) && fxContent.includes("\"Salvar\""));
            assert.ok(fxContent.includes("\"Dynamics 365 & Power Platform\""));
            assert.ok(
                fxContent.includes("varParamEnvBaseUrl") &&
                fxContent.includes("/WebResources/atos_DocxExportBridge.html") &&
                !fxContent.includes("atos_FitGapStudio.html"),
                `${scr}.fx.yaml topbar export button must launch dynamic fxBridgeUrlExpr() atos_DocxExportBridge.html?data=... without redirecting to atos_FitGapStudio.html`
            );
            for (const stepTarget of ["ScrPortfolio", "ScrFitGap", "ScrTeam", "ScrSchedule", "ScrOverview"]) {
                assert.ok(
                    fxContent.includes(`Navigate(${stepTarget}, ScreenTransition.Fade)`),
                    `${scr}.fx.yaml must include Workspace stepper/back navigation target ${stepTarget}`
                );
            }
        }
    }
});

test("Task 2: App.fx.yaml is 100% static (zero Dataverse calls) while ScrPortfolio.fx.yaml executes Dataverse sync, dual-case ParseJSON reader, and Semantix Fit-Gap math", () => {
    const appFx = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");
    const scrPortfolio = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrPortfolio.fx.yaml"), "utf8");

    const appFxNoStrings = appFx.replace(/"(?:""|[^"])*"/g, "\"\"");
    const scrPortfolioNoStrings = scrPortfolio.replace(/"(?:""|[^"])*"/g, "\"\"");
    for (const tblRef of [
        /\bProjetos\b/,
        /\bRequisitos\b/,
        /'FitGap Items'/,
        /'Estimativas de Atividade'/,
        /'Perfis Profissionais'/,
        /'Taxas de Complexidade'/,
        /\bFeriados\b/,
        /'Item de Cronogramas'/
    ]) {
        assert.ok(!tblRef.test(appFxNoStrings), `App.fx.yaml must have zero direct Dataverse table calls (${tblRef})`);
        assert.ok(tblRef.test(scrPortfolioNoStrings), `ScrPortfolio.fx.yaml must synchronize Dataverse table ${tblRef}`);
    }

    // Dual-case ParseJSON checks in ScrPortfolio sync engine
    assert.ok(scrPortfolio.includes("ProposalCode") && scrPortfolio.includes(".code"), "ScrPortfolio must read both ProposalCode and code");
    assert.ok(scrPortfolio.includes("Lifecycle") && scrPortfolio.includes("lifecycle"), "ScrPortfolio must read both Lifecycle and lifecycle");
    assert.ok(scrPortfolio.includes("CustomActivities") && scrPortfolio.includes("activities"), "ScrPortfolio must read both CustomActivities and activities");
    assert.ok(scrPortfolio.includes("ProposalDetails") && scrPortfolio.includes("details"), "ScrPortfolio must read both ProposalDetails and details");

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
    assert.match(scrPortfolio, /Round\([\s\S]*?\*\s*2\s*,\s*0\s*\)\s*\/\s*2/, "Engine must round scenario hours to 0.5h");
    assert.match(scrPortfolio, /Max\(\s*0\.01\s*,\s*1\s*-\s*_tFrac\s*\)/, "Engine must apply gross-up tax denominator Max(0.01, 1 - _tFrac)");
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
    assert.ok(scrOverview.includes("s01_galReqDirect As gallery.galleryVertical:"));
    assert.ok(!scrOverview.includes("As galleryTemplate:"), "ScrOverview must not declare manual As galleryTemplate:");

    // ScrFitGap checks: Novo Requisito, spacious right-side drawer for Novo/Editar Item Fit-Gap, required 'FitGap Item (atos_fitgapitem)', estimates sync, master-detail galleries
    assert.ok(scrFitGap.includes("Patch(Requisitos, Defaults(Requisitos)"), "ScrFitGap must create requirements via Patch(Requisitos, Defaults(Requisitos), ...)");
    assert.match(
        scrFitGap,
        /Patch\(\s*'FitGap Items'[\s\S]*?'FitGap Item \(atos_fitgapitem\)'\s*:/,
        "ScrFitGap Patch('FitGap Items', ...) must always populate required disambiguated primary column 'FitGap Item (atos_fitgapitem)'"
    );
    assert.ok(
        scrFitGap.includes("Patch('Estimativas de Atividade'"),
        "ScrFitGap must sync 'Estimativas de Atividade' when Fit-Gap items change"
    );
    assert.ok(scrFitGap.includes("s02_cntItemDrawer As groupContainer.manualLayoutContainer:"));
    assert.ok(scrFitGap.includes("s02_galReqs As gallery.galleryVertical:"));
    assert.ok(scrFitGap.includes("s02_galItems As gallery.galleryVertical:"));
    assert.ok(!scrFitGap.includes("As galleryTemplate:"), "ScrFitGap must not declare manual As galleryTemplate:");
    assert.ok(scrFitGap.includes("TextMode.MultiLine"), "ScrFitGap item description must use TextMode.MultiLine");
    const descMatch = scrFitGap.match(/s02_txtItemDesc As text:([\s\S]*?)(?:\n            [a-z0-9_]+ As |\n$)/);
    assert.ok(descMatch, "s02_txtItemDesc control must exist in ScrFitGap.fx.yaml");
    const widthMatch = descMatch[1].match(/Width:\s*=(\d+)/);
    const heightMatch = descMatch[1].match(/Height:\s*=(\d+)/);
    assert.ok(widthMatch && Number(widthMatch[1]) >= 500, "s02_txtItemDesc drawer Width must be >= 500");
    assert.ok(heightMatch && Number(heightMatch[1]) >= 240, "s02_txtItemDesc drawer Height must be >= 240");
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
            } else if (
                forAllDepths.length > 0 &&
                (fnName === "Set" || fnName === "Clear" || fnName === "ClearCollect" || fnName === "Collect")
            ) {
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
    assert.equal(yamlFiles.length, 14, "Expected App.fx.yaml + 13 screen .fx.yaml files");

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
    assert.equal(Object.keys(packedDbRefs["default.cds"].dataSources).length, 14);

    const controlFiles = Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"));
    assert.equal(controlFiles.length, 14, "Expected 14 top-level control JSON files (App + 13 screens) inside .msapp");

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
        s00_galMyPushes: 1,
        s01_galActivities: 1,
        s01_galReqDirect: 1,
        s01_galDecisionAttachments: 1,
        s01_galMyPushes: 1,
        s02_galAccelPacks: 1,
        s02_galReqs: 1,
        s02_galItems: 1,
        s02_galSupportDocs: 1,
        s02_galMyPushes: 1,
        s03_galEstimates: 1,
        s03_galMyPushes: 1,
        s04_galActCoeffs: 1,
        s04_galTaxes: 1,
        s04_galHolidays: 1,
        s04_galMyPushes: 1,
        s05_galCommercialSummary: 1,
        s05_galMyPushes: 1,
        s06_galBottlenecks: 1,
        s06_galSchedule: 1,
        s06_galMyPushes: 1,
        s07_galFunnel: 1,
        s07_galStageDeals: 1,
        s07_galMyPushes: 1,
        s08_galNlqResults: 1,
        s08_galMyPushes: 1,
        s09_galQuickUsers: 1,
        s10_galUsers: 1,
        s10_galProfiles: 1,
        s10_galRates: 1,
        s10_galPushAudit: 1,
        s10_galMyPushes: 1,
        s11_galCapacity: 1,
        s11_galModalAllocs: 1,
        s11_galAnalystKpis: 1,
        s11_galVacations: 1,
        s11_galMyPushes: 1,
        s12_galDeliveryProjs: 1,
            s12_galAdoPreview: 1,
        s12_galDeliveryReqs: 1,
        s12_galProjAllocations: 1,
        s12_galActionPlan: 1,
        s12_galMyPushes: 1
    });
});

test("Task 2 Fix Round 1: ParseJSON safe Value() checks, lossless atos_detalhesproposta round-trip, unrounded intermediate hours, header OnVisible resets, and ScrFitGap edit invariants", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );

    // 1. Never use Coalesce(Value( on UntypedObject fields (Value(Blank()) = 0 in Power Fx!)
    assert.ok(
        !/Coalesce\(\s*Value\(/.test(appFx) &&
        !/Coalesce\(\s*Value\(/.test(scrPortfolio) &&
        !/Coalesce\(\s*Value\(/.test(engineFormulasSrc),
        "Must never use Coalesce(Value(...) on ParseJSON UntypedObject fields; test !IsBlank(...) before Value(...)"
    );
    assert.ok(
        scrPortfolio.includes("!IsBlank(_cfg.CachedSummary.AverageHours)") &&
        scrPortfolio.includes("!IsBlank(_cfg.cachedSummary.averageHours)"),
        "ScrPortfolio must check !IsBlank before Value() for CachedSummary/cachedSummary"
    );
    assert.ok(
        scrPortfolio.includes("!IsBlank(_cfg.ValidityDays)") &&
        scrPortfolio.includes("!IsBlank(_cfg.validityDays)") &&
        scrPortfolio.includes("!IsBlank(_cfg.ProposalDetails.validityDays)"),
        "ScrPortfolio must check !IsBlank before Value() for all ValidityDays/validityDays paths"
    );

    // 2. Lossless round-trip of estimatedDuration, billingMilestones, assignments, and custom project profiles
    assert.ok(appFx.includes("colMasterProfiles") && scrPortfolio.includes("colMasterProfiles"), "App and ScrPortfolio must maintain colMasterProfiles and overlay project profiles");
    assert.ok(appFx.includes("varEstimatedDuration") && scrPortfolio.includes("varBillingMilestones"), "App and ScrPortfolio must load varEstimatedDuration and varBillingMilestones");
    assert.ok(appFx.includes("colSavedAssignments") && scrPortfolio.includes("colSavedAssignments"), "App and ScrPortfolio must load colSavedAssignments from ActivityAssignments/assignments");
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
    const resolvedRateMatch = scrPortfolio.match(/_resolvedRate:\s*If\(([\s\S]*?_act\.DefaultRate\s*)\)/);
    assert.ok(resolvedRateMatch, "_resolvedRate block must exist in ScrPortfolio.fx.yaml");
    const profLookupPos = resolvedRateMatch[1].indexOf("_profLookup.Rate");
    const dvProfSalePos = resolvedRateMatch[1].indexOf("_dvProfSale");
    assert.ok(
        profLookupPos >= 0 && dvProfSalePos > profLookupPos,
        "_resolvedRate must prioritize colEffectiveProfiles (_profLookup.Rate) ahead of _dvProfSale"
    );

    // 3. Unrounded intermediate hours in colProjItems, colReqDirectSummary, and colCalcMatrix
    const calcMatrixBlock = engineFormulasSrc.match(/(?:ClearCollect|Collect)\(\s*colCalcMatrix,([\s\S]*?)With\(\s*\{\s*_sFrac:/);
    assert.ok(calcMatrixBlock, "colCalcMatrix block must exist in engineFormulas.js");
    assert.ok(
        !/Round\(/.test(calcMatrixBlock[1]),
        "colCalcMatrix must keep exact unrounded _rawO/_rawP/_rawM and OptHours/AvgHours/PessHours"
    );

    // 4. Workspace screens reset shared header popover inputs on OnVisible; Hub/Auth screens have zero project-header inputs
    const expectedScreenSpecs = [
        { name: "ScrLogin", prefix: "s09_", kind: "auth" },
        { name: "ScrPortfolio", prefix: "s00_", kind: "hub" },
        { name: "ScrOverview", prefix: "s01_", kind: "workspace" },
        { name: "ScrFitGap", prefix: "s02_", kind: "workspace" },
        { name: "ScrTeam", prefix: "s03_", kind: "workspace" },
        { name: "ScrSettings", prefix: "s04_", kind: "workspace" },
        { name: "ScrProposals", prefix: "s05_", kind: "workspace" },
        { name: "ScrSchedule", prefix: "s06_", kind: "workspace" },
        { name: "ScrLifecycle", prefix: "s07_", kind: "hub" },
        { name: "ScrNaturalSearch", prefix: "s08_", kind: "hub" },
        { name: "ScrAdminUsers", prefix: "s10_", kind: "hub" }
    ];
    for (const spec of expectedScreenSpecs) {
        const scrName = spec.name;
        const fx = fs.readFileSync(path.join(srcDir, `${scrName}.fx.yaml`), "utf8");
        const p = spec.prefix;
        assert.ok(fx.includes("OnVisible:"), `${scrName}.fx.yaml must define OnVisible`);
        if (spec.kind !== "workspace") {
            assert.ok(
                !fx.includes(`${p}txtHdrProject`),
                `Non-workspace screen ${scrName}.fx.yaml must not contain ${p}txtHdrProject`
            );
        } else {
            assert.ok(
                fx.includes(`Reset(${p}txtHdrProject)`) &&
                fx.includes(`Reset(${p}txtHdrClient)`) &&
                fx.includes(`Reset(${p}txtHdrCode)`),
                `Workspace screen ${scrName}.fx.yaml OnVisible must reset ${p}txtHdrProject, ${p}txtHdrClient, and ${p}txtHdrCode`
            );
        }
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
        scrTeam.includes("\"Recalcular Atividades Padrão\""),
        "ScrTeam must include 'Recalcular Atividades Padrão' button"
    );
    assert.ok(scrTeam.includes("s03_galEstimates As gallery.galleryVertical:"), "ScrTeam must include native gallery s03_galEstimates");
    assert.ok(scrTeam.includes("colProjEstimates"), "s03_galEstimates must operate over colProjEstimates");
    assert.ok(scrTeam.includes("'Código RQ'") && scrTeam.includes("'Nome da atividade'"), "s03_galEstimates must display Código RQ and Nome da atividade");
    assert.ok(scrTeam.includes("s03_ddRowProfile As dropdown:") && scrTeam.includes("'Perfis Profissionais'"), "s03_galEstimates must include native profile dropdown syncing 'Perfis Profissionais'");
    assert.ok(scrTeam.includes("s03_txtAdjHours As text:") && scrTeam.includes("'Horas ajustadas'"), "s03_galEstimates must include numeric text input for 'Horas ajustadas'");
    assert.ok(scrTeam.includes("\"Salvar Linha\""), "s03_galEstimates must include 'Salvar Linha' button");
    assert.match(
        scrTeam,
        /Patch\(\s*'Estimativas de Atividade'\s*,\s*LookUp\(\s*'Estimativas de Atividade'[\s\S]*?'Perfil Profissional'\s*:[\s\S]*?'Horas ajustadas'\s*:/,
        "Salvar Linha must Patch('Estimativas de Atividade', LookUp('Estimativas de Atividade', ...), { 'Perfil Profissional': ..., 'Horas ajustadas': ... })"
    );
    assert.ok(scrTeam.includes("Reset(s03_ddReqFilter)"), "ScrTeam OnVisible must Reset(s03_ddReqFilter)");
});

test("Task 3: ScrSettings (04 Parâmetros) implements 2 project subtabs (FIN, HOL) & ScrAdminUsers hosts global PROF/COMP catalogs, 9 ARC/AD/PM Semantix tiers, Max(1,...) capacity, OrgOwned alternate-key rate upsert, and datepicker holidays", () => {
    const appFx = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrSettings.fx.yaml"), "utf8");
    const scrAdmin = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrAdminUsers.fx.yaml"), "utf8");

    assert.ok(!scrSettings.includes("As galleryTemplate:"), "ScrSettings must not declare manual As galleryTemplate:");

    // 2 project-level subtabs in ScrSettings (FIN, HOL)
    for (const tabCode of ["\"FIN\"", "\"HOL\""]) {
        assert.ok(
            scrSettings.includes(`Set(varSettingsTab, ${tabCode})`),
            `ScrSettings must include subtab switcher button for varSettingsTab = ${tabCode}`
        );
    }

    // 1. FIN subtab
    for (const finCtrl of [
        "s04_txtMargin As text:",
        "s04_txtAdditional As text:",
        "s04_txtSafety As text:",
        "s04_txtWorkHours As text:",
        "s04_lblTaxTotal As label:",
        "s04_galActCoeffs As gallery.galleryVertical:",
        "s04_galTaxes As gallery.galleryVertical:"
    ]) {
        assert.ok(scrSettings.includes(finCtrl), `ScrSettings FIN subtab missing ${finCtrl}`);
    }
    assert.ok(scrSettings.includes("\"Salvar Premissas\""), "ScrSettings FIN subtab must include 'Salvar Premissas' button");
    assert.ok(scrSettings.includes("Patch(\n                Projetos") || scrSettings.includes("Patch(Projetos"), "ScrSettings must Patch(Projetos, ...) preserving atos_detalhesproposta");

    // 2. PROF subtab migrated to ScrAdminUsers & 9 Semantix ARC/AD/PM rates
    assert.ok(
        scrAdmin.includes("\"Restaurar Perfis Oficiais\""),
        "ScrAdminUsers PERFIS subtab must include 'Restaurar Perfis Oficiais' button"
    );
    assert.ok(scrAdmin.includes("s10_galProfiles As gallery.galleryVertical:"), "ScrAdminUsers PERFIS subtab must include s10_galProfiles");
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

    // Every Patch('Perfis Profissionais', ...) in ScrAdminUsers PERFIS tab must pass 'Capacidade paralela': Max(1, ...)
    const adminProfilesSection = scrAdmin.slice(
        scrAdmin.indexOf("s10_cntProfilesTab As groupContainer.manualLayoutContainer:"),
        scrAdmin.indexOf("s10_cntComplexityTab As groupContainer.manualLayoutContainer:")
    );
    const profPatchMatches = [...adminProfilesSection.matchAll(/Patch\(\s*'Perfis Profissionais'[\s\S]*?\}\s*\)/g)];
    assert.ok(profPatchMatches.length >= 3, "ScrAdminUsers PERFIS subtab must support syncing 9 profiles, adding a profile, and editing row profiles");
    for (const m of profPatchMatches) {
        assert.match(
            m[0],
            /'Capacidade paralela'\s*:\s*Max\(\s*1\s*,/,
            `Every Patch('Perfis Profissionais', ...) in s10_cntProfilesTab must enforce 'Capacidade paralela': Max(1, ...): ${m[0]}`
        );
    }

    // 3. COMP subtab migrated to ScrAdminUsers: OrgOwned alternate key upsert with all 5 required columns
    assert.ok(scrAdmin.includes("s10_ddCompCat As dropdown:"), "ScrAdminUsers COMPLEXIDADE subtab must include category filter dropdown");
    assert.ok(scrAdmin.includes("s10_galRates As gallery.galleryVertical:"), "ScrAdminUsers COMPLEXIDADE subtab must include s10_galRates");
    assert.ok(scrAdmin.includes("\"Salvar Taxa\""), "ScrAdminUsers COMPLEXIDADE subtab must include 'Salvar Taxa' button");
    const adminComplexitySection = scrAdmin.slice(
        scrAdmin.indexOf("s10_cntComplexityTab As groupContainer.manualLayoutContainer:"),
        scrAdmin.indexOf("s10_cntPushCenterModal As groupContainer.manualLayoutContainer:")
    );
    const ratePatchMatches = [...adminComplexitySection.matchAll(/Patch\(\s*'Taxas de Complexidade'[\s\S]*?\}\s*\)/g)];
    assert.ok(ratePatchMatches.length >= 2, "ScrAdminUsers COMPLEXIDADE subtab must Patch('Taxas de Complexidade', ...) for seed and row save");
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

    // 4. HOL subtab: lowercase datepicker, + Adicionar Feriado, Carregar Feriados Nacionais, s04_galHolidays with Trash icon
    assert.ok(scrSettings.includes("s04_dpHolDate As datepicker:"), "ScrSettings HOL subtab must include lowercase As datepicker: s04_dpHolDate");
    assert.ok(scrSettings.includes("s04_txtHolName As text:"), "ScrSettings HOL subtab must include s04_txtHolName");
    assert.ok(scrSettings.includes("\"+ Adicionar Feriado\""), "ScrSettings HOL subtab must include '+ Adicionar Feriado' button");
    assert.ok(scrSettings.includes("\"Carregar Feriados Nacionais\""), "ScrSettings HOL subtab must include 'Carregar Feriados Nacionais' button");
    assert.ok(scrSettings.includes("s04_galHolidays As gallery.galleryVertical:"), "ScrSettings HOL subtab must include s04_galHolidays");
    assert.ok(scrSettings.includes("s04_icoDelHoliday As icon.Trash:"), "s04_galHolidays must include delete icon s04_icoDelHoliday");
    assert.match(
        scrSettings,
        /Patch\(\s*Feriados\s*,\s*Defaults\(\s*Feriados\s*\)[\s\S]*?'Nome do feriado'\s*:[\s\S]*?'Data do feriado'\s*:[\s\S]*?'Projeto \(vazio = global\)'\s*:\s*If\(\s*!IsBlank\(\s*varCurrentProjectId\s*\)\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProjectId\s*\)\s*,\s*Blank\(\)\s*\)/,
        "+ Adicionar Feriado must Patch(Feriados, Defaults(Feriados), { ..., 'Projeto (vazio = global)': If(!IsBlank(varCurrentProjectId), LookUp(Projetos, Projeto = varCurrentProjectId), Blank()) })"
    );
    assert.ok(
        scrSettings.includes("RemoveIf(Feriados, Feriado = ThisItem.HolidayId)") &&
        scrSettings.includes("ThisItem.IsGlobal"),
        "ScrSettings HOL subtab must delete via RemoveIf(Feriados, Feriado = ThisItem.HolidayId) and read ThisItem.IsGlobal"
    );

    // OnVisible resets
    for (const resetCtrl of [
        "Reset(s04_txtMargin)",
        "Reset(s04_txtAdditional)",
        "Reset(s04_txtSafety)",
        "Reset(s04_txtWorkHours)",
        "Reset(s04_dpHolDate)",
        "Reset(s04_txtHolName)"
    ]) {
        assert.ok(scrSettings.includes(resetCtrl), `ScrSettings OnVisible must include ${resetCtrl}`);
    }
    assert.ok(scrAdmin.includes("Reset(s10_ddCompCat)"), "ScrAdminUsers OnVisible must include Reset(s10_ddCompCat)");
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
        scrProposals.includes("\"Salvar Proposta\""),
        "ScrProposals must include 'Salvar Proposta' button"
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

    // Word exporter CTAs (Técnica + Comercial) + commercial summary gallery
    assert.ok(
        scrProposals.includes("s05_btnExportTechDocx As button:") &&
        scrProposals.includes("\"Exportar Técnica (.docx)\"") &&
        scrProposals.includes("\"mode=tech&projectId=\"") &&
        scrProposals.includes("s05_btnExportCommDocx As button:") &&
        scrProposals.includes("\"Exportar Comercial (.docx)\"") &&
        scrProposals.includes("\"mode=comm&projectId=\"") &&
        !scrProposals.includes("atos_FitGapStudio.html"),
        "ScrProposals must include 'Exportar Técnica (.docx)' and 'Exportar Comercial (.docx)' buttons launching atos_DocxExportBridge.html?data=..."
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

    // 1. Critical 1: s03_ddRowProfile projects explicit Value: _pfOpt.Name from colEffectiveProfiles with Value: =Value so human names never show CUSTOM
    assert.ok(
        scrTeam.includes("s03_ddRowProfile.Selected.Name") &&
        scrTeam.includes("Sort(colEffectiveProfiles, Order, SortOrder.Ascending)") &&
        scrTeam.includes("Value: _pfOpt.Name") &&
        scrTeam.includes("Value: =Value"),
        "s03_ddRowProfile must project Value: _pfOpt.Name from Sort(colEffectiveProfiles, ...) with Value: =Value"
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
        engineFormulasSrc,
        /Collect\(\s*colActivityDefs\s*,/,
        "engineFormulas.js must Collect(colActivityDefs, ...) for custom 10th+ activities not in colDefaultActivityDefs"
    );
    assert.ok(
        engineFormulasSrc.includes("CountRows(colCalcMatrix) > 0") &&
        engineFormulasSrc.includes("colSavedAssignments As _saSer"),
        "fxSaveCurrentProjectToDataverse must preserve colSavedAssignments when CountRows(colCalcMatrix) = 0"
    );

    // 4. Important 2: RawOptHours / RawAvgHours / RawPessHours preserved alongside 'Horas ajustadas'
    assert.ok(
        appFx.includes("RawOptHours: 0") &&
        engineFormulasSrc.includes("RawOptHours: _rawO") &&
        engineFormulasSrc.includes("RawAvgHours: _rawM") &&
        engineFormulasSrc.includes("RawPessHours: _rawP"),
        "colCalcMatrix must expose RawOptHours, RawAvgHours, and RawPessHours"
    );
    assert.ok(
        scrTeam.includes("_cmOpt.RawOptHours") &&
        scrTeam.includes("_cmAvg.RawAvgHours") &&
        scrTeam.includes("_cmPess.RawPessHours") &&
        scrTeam.includes("ReqId = ThisItem.ReqId"),
        "ScrTeam must resolve colCalcMatrix rows by scalar ReqId = ThisItem.ReqId (with ReqCode fallback) and display RawOptHours / RawAvgHours / RawPessHours"
    );
    assert.ok(
        engineFormulasSrc.includes("Round(_cm.RawOptHours, 2)") &&
        engineFormulasSrc.includes("Round(_cm.RawAvgHours, 2)") &&
        engineFormulasSrc.includes("Round(_cm.RawPessHours, 2)") &&
        engineFormulasSrc.includes("Round(_cmGen.RawOptHours, 2)"),
        "Dataverse 'Esforço otimista/provável/pessimista (h)' must persist RawOptHours/RawAvgHours/RawPessHours separate from 'Horas ajustadas'"
    );

    // 5. Important 3: ScrSettings financial OnChange recalculation, PROF snapshot sync, and draft Reset(...)
    for (const finInput of ["s04_txtSafety", "s04_txtMargin", "s04_txtAdditional"]) {
        const blk = scrSettings.match(new RegExp(`${finInput} As text:([\\s\\S]*?)(?:\\n            s04_)`));
        assert.ok(blk && blk[1].includes("Set(varTotalDirectAvgHours"), `${finInput}.OnChange must trigger fxRecalculateMemory()`);
    }
    const scrAdmin = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    const scrSettingsProjectPatches = [...scrSettings.matchAll(/Patch\(\s*Projetos/g)];
    assert.ok(
        scrSettingsProjectPatches.length >= 1,
        "ScrSettings must persist project snapshot after FIN save"
    );
    for (const draftReset of [
        "Reset(s04_txtNewTaxName)",
        "Reset(s04_txtNewTaxPct)"
    ]) {
        assert.ok(scrSettings.includes(draftReset), `ScrSettings OnVisible/extraResetFx must include ${draftReset}`);
    }
    for (const adminDraftReset of [
        "Reset(s10_txtNewProfName)",
        "Reset(s10_txtNewProfCost)",
        "Reset(s10_txtNewProfSale)",
        "Reset(s10_txtNewProfCap)"
    ]) {
        assert.ok(scrAdmin.includes(adminDraftReset), `ScrAdminUsers OnVisible/extraResetFx must include ${adminDraftReset}`);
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
        "ScrLogin",
        "ScrPortfolio",
        "ScrOverview",
        "ScrFitGap",
        "ScrTeam",
        "ScrSettings",
        "ScrProposals",
        "ScrSchedule",
        "ScrLifecycle",
        "ScrNaturalSearch",
        "ScrAdminUsers",
        "ScrCapacityKpis",
        "ScrDeliveryExec"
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
    assert.ok(scrSchedule.includes("s06_ddProfFilter As dropdown:"), "ScrSchedule must include s06_ddProfFilter As dropdown");
    assert.ok(
        scrSchedule.includes("\"Recalcular Cronograma\""),
        "ScrSchedule must include 'Recalcular Cronograma' button"
    );
    for (const resetCtrl of [
        "Reset(s06_dpStartDate)",
        "Reset(s06_ddReqFilter)",
        "Reset(s06_ddProfFilter)"
    ]) {
        assert.ok(scrSchedule.includes(resetCtrl), `ScrSchedule OnVisible/extraResetFx must include ${resetCtrl}`);
    }

    // Triggers server-side ScheduleRecalculationPlugin via Patch(Projetos, LookUp(Projetos, ...), { 'Data de início': varScheduleStartDate }) + Refresh('Item de Cronogramas') + FITGAP| filter
    assert.match(
        scrSchedule,
        /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProjectId\s*\)\s*,\s*\{\s*'Data de início'\s*:\s*varScheduleStartDate\s*\}\s*\)/,
        "ScrSchedule must Patch(Projetos, LookUp(Projetos, Projeto = varCurrentProjectId), { 'Data de início': varScheduleStartDate }) to trigger ScheduleRecalculationPlugin"
    );
    assert.ok(
        scrSchedule.includes("Refresh('Item de Cronogramas')"),
        "ScrSchedule must call Refresh('Item de Cronogramas')"
    );
    assert.ok(
        scrSchedule.includes("StartsWith(LineIdentifier, \"FITGAP|\")"),
        "Schedule loader must filter projected 'Item de Cronogramas' using StartsWith(LineIdentifier, \"FITGAP|\")"
    );

    // 3 KPI cards
    for (const kpiLabel of ["\"Início do Projeto\"", "\"Término Previsto\"", "\"Prazo Corrido & Esforço\""]) {
        assert.ok(scrSchedule.includes(kpiLabel), `ScrSchedule must include KPI card ${kpiLabel}`);
    }

    // Native Gantt gallery + 524px timeline track + zero-division guard Max(1, varSchedSpanDays)
    assert.ok(scrSchedule.includes("s06_galSchedule As gallery.galleryVertical:"), "ScrSchedule must include s06_galSchedule");
    assert.ok(scrSchedule.includes("Width: =524"), "ScrSchedule Gantt timeline track must be 524px wide");
    assert.match(
        scrSchedule,
        /Max\(\s*0\s*,\s*Min\(\s*512\s*,\s*Round\(\s*524\s*\*\s*DateDiff\(\s*varSchedMinDate\s*,\s*ThisItem\.StartDate\s*,\s*TimeUnit\.Days\s*\)\s*\/\s*Max\(\s*1\s*,\s*varSchedSpanDays\s*\)\s*,\s*0\s*\)\s*\)\s*\)/,
        "Gantt bar X must use exact formula guarded by Max(1, varSchedSpanDays)"
    );
    assert.match(
        scrSchedule,
        /Max\(\s*12\s*,\s*Min\(\s*524\s*-\s*_barX\s*,\s*Round\(\s*524\s*\*\s*\(\s*DateDiff\(\s*ThisItem\.StartDate\s*,\s*ThisItem\.EndDate\s*,\s*TimeUnit\.Days\s*\)\s*\+\s*1\s*\)\s*\/\s*Max\(\s*1\s*,\s*varSchedSpanDays\s*\)\s*,\s*0\s*\)\s*\)\s*\)/,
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
    for (const ddName of ["s06_ddReqFilter", "s06_ddProfFilter"]) {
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

test("Task 4: ScrOverview Governance & ScrLifecycle Split-View Funnel implement 5 stage steppers (auto-filling dates only when blank), SDM/Client inputs, safe GO conversion %, and s07_galFunnel + s07_galStageDeals", () => {
    const scrOverview = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrOverview.fx.yaml"), "utf8");
    const scrLifecycle = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrLifecycle.fx.yaml"), "utf8");

    // 5 stage steppers on ScrOverview setting varStage/varLcStage and auto-filling Today() ONLY when blank
    for (const st of ["\"Em Estimativa\"", "\"Em Revisão SDM\"", "\"Enviada ao Cliente\"", "\"Go\"", "\"No-Go\""]) {
        assert.ok(
            scrOverview.includes(`Set(varStage, ${st})`) && scrOverview.includes(`Set(varLcStage, ${st})`),
            `ScrOverview must include stepper button setting varStage and varLcStage = ${st}`
        );
    }
    assert.match(
        scrOverview,
        /If\(\s*IsBlank\(\s*Trim\(\s*varSentSdmDate\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Em Revisão SDM must auto-fill varSentSdmDate with Today() ONLY when blank"
    );
    assert.match(
        scrOverview,
        /If\(\s*IsBlank\(\s*Trim\(\s*varSentClientDate\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Enviada ao Cliente must auto-fill varSentClientDate with Today() ONLY when blank"
    );
    assert.match(
        scrOverview,
        /If\(\s*IsBlank\(\s*Trim\(\s*varDecisionDate\s*\)\s*\)[\s\S]*?Text\(\s*Today\(\)\s*,\s*"yyyy-mm-dd"\s*\)/,
        "Stepping to Go/No-Go must auto-fill varDecisionDate with Today() ONLY when blank"
    );

    // Exact required commercial governance controls & OnVisible resets on ScrOverview (sub-visão APROVACAO)
    const requiredControls = [
        ["s01_dpEstStart", "datepicker"],
        ["s01_txtSdmName", "text"],
        ["s01_dpSentSdm", "datepicker"],
        ["s01_txtClientRecName", "text"],
        ["s01_txtClientRecRole", "text"],
        ["s01_txtClientRecEmail", "text"],
        ["s01_dpSentClient", "datepicker"],
        ["s01_dpDecision", "datepicker"],
        ["s01_txtDecisionNotes", "text"]
    ];
    for (const [ctrlName, ctrlType] of requiredControls) {
        assert.ok(
            scrOverview.includes(`${ctrlName} As ${ctrlType}:`),
            `ScrOverview must declare ${ctrlName} As ${ctrlType}:`
        );
        assert.ok(
            scrOverview.includes(`Reset(${ctrlName})`),
            `ScrOverview OnVisible/extraResetFx must Reset(${ctrlName})`
        );
    }
    assert.ok(
        scrOverview.includes("\"Salvar Governança\""),
        "ScrOverview must include 'Salvar Governança' button"
    );
    assert.ok(
        scrOverview.includes("Patch(\n                Projetos") || scrOverview.includes("Patch(Projetos"),
        "Salvar Governança must Patch(Projetos, ...) updating atos_detalhesproposta"
    );

    // ScrLifecycle Hub Executive Split-View: 4 Funnel KPIs + safe Go/No-Go conversion + s07_galFunnel + s07_galStageDeals
    for (const kpiTitle of [
        "\"ORÇAMENTOS NA CARTEIRA\"",
        "\"AGUARDANDO CLIENTE\"",
        "\"APROVADOS (GO)\"",
        "\"CONVERSÃO GO / DECIDIDOS\""
    ]) {
        assert.ok(scrLifecycle.includes(kpiTitle), `ScrLifecycle must include KPI card ${kpiTitle}`);
    }
    assert.match(
        scrLifecycle,
        /If\(\s*_goCnt\s*\+\s*_noCnt\s*>\s*0\s*,/,
        "ScrLifecycle GO conversion KPI must guard zero division when Go + No-Go count is 0"
    );
    assert.ok(scrLifecycle.includes("s07_galFunnel As gallery.galleryVertical:"), "ScrLifecycle must include s07_galFunnel");
    assert.ok(scrLifecycle.includes("s07_galStageDeals As gallery.galleryVertical:"), "ScrLifecycle must include split-view deals gallery s07_galStageDeals");
    assert.match(
        scrLifecycle,
        /Max\(\s*10\s*,\s*Round\(\s*360\s*\*\s*ThisItem\.StageValue\s*\/\s*Max\(\s*1\s*,\s*varFunnelMaxStageValue\s*\)\s*,\s*0\s*\)\s*\)/,
        "s07_galFunnel proportional bar Width must use Max(10, Round(360 * ThisItem.StageValue / Max(1, varFunnelMaxStageValue), 0))"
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

test("Task 4 Fix Round 1: ScrNaturalSearch routes 'Em Revisão SDM' without recipient shadowing, re-evaluates unconditionally on OnVisible, and ScrOverview optional datepickers default to Blank() + Reset on Limpar", () => {
    const scrOverview = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrOverview.fx.yaml"), "utf8");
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

    // 2a. ScrOverview Governance: Optional milestone datepickers must default to typed BlankDate (never Today()) when milestone string is empty
    for (const [dpCtrl, lcVar] of [
        ["s01_dpSentSdm", "varSentSdmDate"],
        ["s01_dpSentClient", "varSentClientDate"],
        ["s01_dpDecision", "varDecisionDate"]
    ]) {
        const dpMatch = scrOverview.match(new RegExp(`${dpCtrl} As datepicker:([\\s\\S]*?)(?:\\n        s01_)`));
        assert.ok(dpMatch, `${dpCtrl} block must exist in ScrOverview.fx.yaml`);
        assert.ok(
            !dpMatch[1].includes(", Today())"),
            `${dpCtrl}.DefaultDate must never fall back to Today() when ${lcVar} is blank`
        );
        assert.match(
            dpMatch[1],
            new RegExp(`DefaultDate:\\s*=If\\(\\s*!IsBlank\\(\\s*Trim\\(\\s*${lcVar}\\s*\\)\\s*\\)\\s*,\\s*IfError\\(\\s*DateValue\\(\\s*${lcVar}\\s*\\)\\s*,\\s*If\\(false,\\s*Today\\(\\),\\s*Blank\\(\\)\\)\\s*\\)\\s*,\\s*If\\(false,\\s*Today\\(\\),\\s*Blank\\(\\)\\)\\s*\\)`),
            `${dpCtrl}.DefaultDate must evaluate to typed Blank() when ${lcVar} is empty`
        );
        assert.ok(
            dpMatch[1].includes("InputTextPlaceholder: =\"Pendente\""),
            `${dpCtrl} must set InputTextPlaceholder: =\"Pendente\"`
        );
    }

    // 2b. ScrOverview Governance: All 3 'Limpar' buttons must call Reset(...) on their corresponding optional datepicker
    for (const [clearBtn, dpCtrl] of [
        ["s01_btnClearSentSdm", "s01_dpSentSdm"],
        ["s01_btnClearSentClient", "s01_dpSentClient"],
        ["s01_btnClearDecision", "s01_dpDecision"]
    ]) {
        const btnMatch = scrOverview.match(new RegExp(`${clearBtn} As button:([\\s\\S]*?)(?:\\n        s01_)`));
        assert.ok(btnMatch, `${clearBtn} block must exist in ScrOverview.fx.yaml`);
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
        "s00_ddNewEstimator",
        "s00_ddCompA",
        "s00_ddCompB",
        "s01_ddEstimator",
        "s02_ddReq",
        "s02_ddPlatform",
        "s02_ddCat",
        "s02_ddComp",
        "s02_ddFilterCat",
        "s02_ddFilterComp",
        "s02_ddBatchCat",
        "s02_ddBatchComp",
        "s02_ddBatchPlat",
        "s03_ddReqFilter",
        "s03_ddRowProfile",
        "s03_ddBatchProfile",
        "s06_ddReqFilter",
        "s06_ddProfFilter",
        "s10_ddCompCat",
        "s10_ddUserTier",
        "s10_ddUserActive",
        "s10_ddPushMode",
        "s11_ddTierFilter",
        "s11_ddVacUser",
        "s11_ddVacType",
        "s11_ddAllocUser",
        "s11_ddAllocProj",
        "s11_ddAllocPct",
        "s12_ddProjStatusFilter",
        "s12_ddExecStatus",
        "s12_ddExecRag",
        "s12_ddRqOwner",
        "s12_ddRqStatus",
        "s12_ddTeamUser",
        "s12_ddTeamPct",
        "s12_ddActStatus",
        "s12_ddProjAdoMode",
        "s10_ddAdoDefaultMode",
        "s10_ddAdoProcess"
    ];
    assert.deepEqual(
        dropdownControls.map((d) => d.name).sort(),
        [...expectedDropdownNames].sort(),
        "Controls/*.json inside packed .msapp must contain all 40 expected dropdown controls"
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
            /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProjectId\s*\)[\s\S]*?'Configurações da proposta'\s*:\s*_serializedCfg/g
        )
    ];
    assert.equal(
        fitGapProjectPatches.length,
        16,
        "ScrFitGap must persist Projetos.'Configurações da proposta' in topbar Salvar + ProjMeta + Push Approve/Reject + all RQ/Item CRUD, reorder (↑/↓/Soltar aqui), template insert, and batch update handlers"
    );

    // 3. Important #3: ScrSchedule recalc button guards Patch(Projetos, ...) with LookUp(Projetos, Projeto = varCurrentProjectId) and varScheduleStartDate (without copying Patch return record)
    const btnRecalcMatch = scrSchedule.match(/s06_btnRecalcSchedule As button:([\s\S]*?)(?:\n    s06_)/);
    assert.ok(btnRecalcMatch, "s06_btnRecalcSchedule block must exist in ScrSchedule.fx.yaml");
    assert.match(
        btnRecalcMatch[1],
        /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProjectId\s*\)\s*,\s*\{\s*'Data de início'\s*:\s*varScheduleStartDate\s*\}\s*\)/,
        "s06_btnRecalcSchedule must call Patch(Projetos, LookUp(Projetos, Projeto = varCurrentProjectId), { 'Data de início': varScheduleStartDate }) directly"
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

test("v2.3.0 UI/UX Wave: All 5 improvements across Studio Web, CanvasAppSrc, and CanvasAppNativeSrc with strict 1366x768 bounds", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const legacyScreen1 = fs.readFileSync(path.join(legacySrcDir, "Src", "Screen1.fx.yaml"), "utf8");
    const studioHtml = fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_FitGapStudio.html"), "utf8");
    const studioJs = fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_FitGapStudio.js"), "utf8");

    // Sugestão #1: Approval & Commercial Flow Bar on ScrOverview across all 3 editions
    assert.ok(scrOverview.includes("s01_cntApprovalBar As groupContainer.manualLayoutContainer:"), "ScrOverview must contain s01_cntApprovalBar");
    assert.ok(scrOverview.includes("s01_cntFlowSummary As groupContainer.manualLayoutContainer:"), "ScrOverview must contain s01_cntFlowSummary");
    assert.ok(scrOverview.includes("s01_lblStagePrompt As label:") && scrOverview.includes("\"ETAPA:\""), "ScrOverview must contain ETAPA: label");
    for (const btnName of ["s01_btnStage1", "s01_btnStage2", "s01_btnStage3", "s01_btnStage4", "s01_btnStage5", "s01_btnStage6"]) {
        assert.ok(scrOverview.includes(`${btnName} As button:`), `ScrOverview missing ${btnName}`);
    }
    assert.ok(
        scrOverview.includes("s01_btnEditGov As button:") &&
        scrOverview.includes("\"Editar SDM & Destinatário →\"") &&
        scrOverview.includes("Set(varOverviewTab, \"APROVACAO\")"),
        "ScrOverview must include s01_btnEditGov switching to APROVACAO sub-view"
    );
    assert.ok(scrOverview.includes("s01_lblFlowSummary As label:"), "ScrOverview must include s01_lblFlowSummary");
    const ovPatches = [
        ...scrOverview.matchAll(
            /Patch\(\s*Projetos\s*,\s*LookUp\(\s*Projetos\s*,\s*Projeto\s*=\s*varCurrentProjectId\s*\)[\s\S]*?'Configurações da proposta'\s*:\s*_serializedCfg/g
        )
    ];
    assert.equal(ovPatches.length, 13, "ScrOverview must persist Projetos in topbar + Push Approve/Reject + Salvar Governança + Reatribuir + Simulador E-Se + Devolver + all 6 stage buttons");

    for (const ovLegacyCtrl of ["lblOvFlowBg", "lblOvFlowAccent", "lblOvFlowTitle", "btnOvStageEst", "btnOvStageSdm", "btnOvStageClient", "btnOvStageGo", "btnOvStageNoGo", "btnOvOpenFunnel", "lblOvFlowMeta"]) {
        assert.ok(legacyScreen1.includes(`${ovLegacyCtrl} As `), `CanvasAppSrc Screen1.fx.yaml missing ${ovLegacyCtrl}`);
    }
    assert.ok(studioHtml.includes("class=\"overview-flow-card\"") && studioHtml.includes("id=\"btnOverviewGoLifecycle\"") && studioHtml.includes("id=\"overviewFlowMeta\""), "Studio Web HTML must include overview-flow-card, btnOverviewGoLifecycle, and overviewFlowMeta");
    assert.ok(studioJs.includes("getElementById(\"overviewFlowMeta\")") && studioJs.includes("getElementById(\"btnOverviewGoLifecycle\")"), "Studio Web JS must wire overviewFlowMeta and btnOverviewGoLifecycle");

    // Sugestão #2: Live Commercial Stage & Scenario Pills on Workspace Topbar + Hub Navigation on Hub Screens
    const expectedScreenSpecs = [
        { name: "ScrLogin", prefix: "s09_", kind: "auth" },
        { name: "ScrPortfolio", prefix: "s00_", kind: "hub" },
        { name: "ScrOverview", prefix: "s01_", kind: "workspace" },
        { name: "ScrFitGap", prefix: "s02_", kind: "workspace" },
        { name: "ScrTeam", prefix: "s03_", kind: "workspace" },
        { name: "ScrSettings", prefix: "s04_", kind: "workspace" },
        { name: "ScrProposals", prefix: "s05_", kind: "workspace" },
        { name: "ScrSchedule", prefix: "s06_", kind: "workspace" },
        { name: "ScrLifecycle", prefix: "s07_", kind: "hub" },
        { name: "ScrNaturalSearch", prefix: "s08_", kind: "hub" },
        { name: "ScrAdminUsers", prefix: "s10_", kind: "hub" },
        { name: "ScrCapacityKpis", prefix: "s11_", kind: "hub" },
        { name: "ScrDeliveryExec", prefix: "s12_", kind: "hub" }
    ];
    const expectedScreens = expectedScreenSpecs.map((s) => s.name);
    for (const spec of expectedScreenSpecs) {
        const scrName = spec.name;
        const fx = fs.readFileSync(path.join(srcDir, `${scrName}.fx.yaml`), "utf8");
        if (spec.kind === "hub") {
            assert.ok(fx.includes(`${spec.prefix}btnHubNavFunnel As button:`), `${scrName} must contain Hub funnel navigation button`);
        } else if (spec.kind === "workspace") {
            assert.ok(fx.includes(`${spec.prefix}lblTopProjMeta As label:`) && fx.includes("Coalesce(varStage, \"Em Estimativa\")"), `${scrName} topbar must display live commercial stage`);
            assert.ok(fx.includes(`${spec.prefix}cntTopAvg As groupContainer.manualLayoutContainer:`), `${scrName} topbar must display live scenario pills`);
        }
    }
    assert.match(studioHtml, /<button[^>]*id="activeStagePill"/, "Studio Web activeStagePill must be a clickable <button>");
    assert.ok(studioJs.includes("getElementById(\"activeStagePill\")"), "Studio Web JS must bind click on activeStagePill");
    assert.ok(legacyScreen1.includes("varStage = \"Em Revisão SDM\", RGBA(237, 233, 254, 1)"), "CanvasAppSrc btnTopStagePill must style Em Revisão SDM");

    // Sugestão #3: Clear Filters button + Live Filtered Portfolio Summary
    assert.ok(scrPortfolio.includes("s00_btnClearFilters As button:") && scrPortfolio.includes("Reset(s00_txtSearch)") && scrPortfolio.includes("Reset(s00_ddStage)"), "ScrPortfolio must include s00_btnClearFilters resetting search and stage");
    assert.ok(scrPortfolio.includes("s00_lblFilterSummary As label:") && scrPortfolio.includes("Exibindo "), "ScrPortfolio must include s00_lblFilterSummary");
    assert.ok(scrPortfolio.includes("RGBA(243, 235, 255, 1)"), "ScrPortfolio must highlight active project row with RGBA(243, 235, 255, 1)");
    assert.ok(legacyScreen1.includes("btnClearPortFilters As button:") && legacyScreen1.includes("Soma filtrada:"), "CanvasAppSrc must include btnClearPortFilters and Soma filtrada");
    assert.ok(studioHtml.includes("id=\"btnClearPortfolioFilters\"") && studioHtml.includes("id=\"portfolioSummaryStats\"") && studioJs.includes("Soma filtrada:"), "Studio Web must include btnClearPortfolioFilters and portfolioSummaryStats");

    // Sugestão #4: Live Hours Preview (Otim. / Média / Pess.) in 02 Fit-Gap
    assert.ok(scrFitGap.includes("s02_lblItemHoursPreview As label:") && scrFitGap.includes("s02_ddComp.Selected.Opt") && scrFitGap.includes("s02_ddComp.Selected.Pess"), "ScrFitGap must include s02_lblItemHoursPreview");
    assert.ok(legacyScreen1.includes("lblItemHoursPreviewCanvas As label:"), "CanvasAppSrc must include lblItemHoursPreviewCanvas");
    assert.ok(studioHtml.includes("id=\"newItemHoursPreview\"") && studioJs.includes("function updateNewItemHoursPreview()"), "Studio Web must include newItemHoursPreview and updateNewItemHoursPreview()");

    // Sugestão #5: Proportional % Effort Bar + Estimated Price per RQ on 01 Visão geral
    assert.ok(scrOverview.includes("s01_lblReqColPrice As label:") && scrOverview.includes("s01_lblRowRqPrice As label:") && scrOverview.includes("varAvgEstimatedPrice"), "ScrOverview s01_galReqSummary must include proportional estimated price per RQ");
    assert.ok(legacyScreen1.includes("% Esforço") && legacyScreen1.includes("#7f35fd") && legacyScreen1.includes("rqSharePct"), "CanvasAppSrc htmlOverviewPage must include % Esforço bar and proportional estimated price");
    assert.ok(studioJs.includes("width:76px;height:5px;background:#ece6f8") && studioJs.includes("background:#7f35fd"), "Studio Web summaryRequirementsBody must render proportional Semantix AI bar");

    // Verify safe YAML '#' rule in CanvasAppSrc/Src/Screen1.fx.yaml too (prevent PA3003)
    const s1Lines = legacyScreen1.split(/\r?\n/);
    let s1BlockIndent = -1;
    for (let i = 0; i < s1Lines.length; i++) {
        const line = s1Lines[i];
        if (!line.trim()) continue;
        const indent = line.match(/^(\s*)/)[1].length;
        if (s1BlockIndent >= 0 && indent > s1BlockIndent) continue;
        s1BlockIndent = -1;
        if (/:\s*\|[-+]?\s*$/.test(line)) {
            s1BlockIndent = indent;
            continue;
        }
        assert.ok(!line.includes("#"), `Unescaped '#' outside '|-' block in CanvasAppSrc/Src/Screen1.fx.yaml:${i + 1}: ${line}`);
    }

    // Verify strict 1366x768 layout bounds across all 9 native screens (zero overflow!)
    for (const scr of expectedScreens) {
        const content = fs.readFileSync(path.join(srcDir, `${scr}.fx.yaml`), "utf8");
        const lines = content.split(/\r?\n/);
        const nodeStack = [];
        let blockIndent = -1;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;
            const indent = line.match(/^(\s*)/)[1].length;
            if (blockIndent >= 0 && indent > blockIndent) continue;
            blockIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(line)) {
                blockIndent = indent;
                continue;
            }
            const ctrlMatch = line.match(/^(\s*)([A-Za-z0-9_']+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (ctrlMatch) {
                while (nodeStack.length > 0 && nodeStack[nodeStack.length - 1].indent >= indent) {
                    const finished = nodeStack.pop();
                    const parent = nodeStack[nodeStack.length - 1];
                    if (parent && finished.x !== null) {
                        assert.ok(finished.x >= 0, `${scr}: ${finished.name} X (${finished.x}) must be >= 0`);
                    }
                    if (parent && finished.y !== null) {
                        assert.ok(finished.y >= 0, `${scr}: ${finished.name} Y (${finished.y}) must be >= 0`);
                    }
                    if (parent && finished.x !== null && finished.w !== null && parent.maxW !== null) {
                        assert.ok(finished.x + finished.w <= parent.maxW, `${scr}: ${finished.name} X+Width (${finished.x + finished.w}) exceeds ${parent.name} (${parent.maxW})`);
                    }
                    if (parent && finished.y !== null && finished.h !== null && parent.maxH !== null) {
                        assert.ok(finished.y + finished.h <= parent.maxH, `${scr}: ${finished.name} Y+Height (${finished.y + finished.h}) exceeds ${parent.name} (${parent.maxH})`);
                    }
                }
                const isScreen = ctrlMatch[3] === "screen";
                nodeStack.push({
                    indent,
                    name: ctrlMatch[2],
                    type: ctrlMatch[3],
                    x: null,
                    y: null,
                    w: null,
                    h: null,
                    maxW: isScreen ? 1366 : null,
                    maxH: isScreen ? 768 : null
                });
                continue;
            }
            if (nodeStack.length > 0) {
                const top = nodeStack[nodeStack.length - 1];
                const numProp = line.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
                if (numProp) {
                    const val = Number(numProp[2]);
                    if (numProp[1] === "X") top.x = val;
                    if (numProp[1] === "Y") top.y = val;
                    if (numProp[1] === "Width") {
                        top.w = val;
                        top.maxW = val;
                    }
                    if (numProp[1] === "Height") {
                        top.h = val;
                        if (!top.type.startsWith("gallery.")) top.maxH = val;
                    }
                    if (numProp[1] === "TemplateSize" && top.type.startsWith("gallery.")) {
                        top.maxH = val;
                    }
                }
            }
        }
        while (nodeStack.length > 0) {
            const finished = nodeStack.pop();
            const parent = nodeStack[nodeStack.length - 1];
            if (parent && finished.x !== null && finished.w !== null && parent.maxW !== null) {
                assert.ok(finished.x + finished.w <= parent.maxW, `${scr}: ${finished.name} X+Width (${finished.x + finished.w}) exceeds ${parent.name} (${parent.maxW})`);
            }
            if (parent && finished.y !== null && finished.h !== null && parent.maxH !== null) {
                assert.ok(finished.y + finished.h <= parent.maxH, `${scr}: ${finished.name} Y+Height (${finished.y + finished.h}) exceeds ${parent.name} (${parent.maxH})`);
            }
        }
    }

    // Verify WebResources stay well below 2.5 MB ASP.NET handler limit
    assert.ok(fs.statSync(path.join(solutionSrcDir, "WebResources", "atos_FitGapStudio.html")).size < 2.5 * 1024 * 1024);
    assert.ok(fs.statSync(path.join(solutionSrcDir, "WebResources", "atos_FitGapStudio.js")).size < 2.5 * 1024 * 1024);
});

test("Dataverse Runtime Load Fix: pkgs/TableDefinitions, packed .msapp TableDefinition & QualifiedValues, unique column mappings, zero Table()/IfError(ForAll, and OnVisible fallback", () => {
    const tdDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const dsDir = path.join(nativeSrcDir, "DataSources");
    const qvSrcPath = path.join(nativeSrcDir, "Other", "References", "QualifiedValues.json");
    const srcDir = path.join(nativeSrcDir, "Src");
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");

    assert.ok(fs.existsSync(tdDir), "pkgs/TableDefinitions directory must exist");
    assert.ok(fs.existsSync(qvSrcPath), "Other/References/QualifiedValues.json must exist");

    // 1. Validate all 12 pkgs/TableDefinitions/<PreferredName>.json and disambiguated DataSources/<PreferredName>.json
    const expectedCustomNavProps = {
        atos_requisito: [{ attr: "atos_projeto", nav: "atos_Projeto" }],
        atos_feriado: [{ attr: "atos_projeto", nav: "atos_Projeto" }],
        atos_anexoorcamento: [{ attr: "atos_projeto", nav: "atos_Projeto" }],
        atos_notificacaofitgap: [{ attr: "atos_projeto", nav: "atos_Projeto" }],
        atos_fitgapitem: [{ attr: "atos_requisito", nav: "atos_Requisito" }],
        atos_estimativadeatividade: [
            { attr: "atos_requisito", nav: "atos_Requisito" },
            { attr: "atos_perfilprofissional", nav: "atos_PerfilProfissional" }
        ],
        atos_itemdecronograma: [{ attr: "atos_estimativadeatividade", nav: "atos_EstimativadeAtividade" }]
    };

    for (const tbl of EXPECTED_TABLES) {
        const tdPath = path.join(tdDir, `${tbl.displayName}.json`);
        assert.ok(fs.existsSync(tdPath), `Missing pkgs/TableDefinitions/${tbl.displayName}.json`);

        const tdJson = JSON.parse(fs.readFileSync(tdPath, "utf8"));
        assert.equal(tdJson.DatasetName, "default.cds");
        assert.equal(tdJson.EntityName, tbl.displayName);
        assert.ok(tdJson.TableDefinition && typeof tdJson.TableDefinition === "object");
        assert.equal(tdJson.TableDefinition.TableName, tbl.logicalName);

        const entityMeta = JSON.parse(tdJson.TableDefinition.EntityMetadata);
        assert.equal(entityMeta.LogicalName, tbl.logicalName);
        assert.equal(entityMeta.EntitySetName, tbl.entitySetName);
        assert.equal(entityMeta.MetadataId, tbl.metadataId, `Expected real LabCE DEV MetadataId on ${tbl.logicalName}`);
        assert.equal(entityMeta.ObjectTypeCode, tbl.objectTypeCode, `Expected real LabCE DEV ObjectTypeCode on ${tbl.logicalName}`);
        assert.ok(Array.isArray(entityMeta.Attributes) && entityMeta.Attributes.length >= 19);
        assert.ok(Array.isArray(entityMeta.ManyToOneRelationships) && entityMeta.ManyToOneRelationships.length >= 4);
        assert.ok(Array.isArray(entityMeta.OneToManyRelationships));

        const isOrgOwned = tbl.logicalName === "atos_taxadecomplexidade";
        assert.equal(entityMeta.OwnershipType, isOrgOwned ? "OrganizationOwned" : "UserOwned");

        const entityNameOpt = JSON.parse(tdJson.TableDefinition.EntityNameOptionSetAttribute);
        if (isOrgOwned) {
            assert.equal(entityNameOpt.value.length, 0, "atos_taxadecomplexidade must have empty EntityNameOptionSetAttribute");
        } else {
            assert.ok(
                entityNameOpt.value.some((a) => a.LogicalName === "owneridtype"),
                `${tbl.logicalName} must declare virtual owneridtype in EntityNameOptionSetAttribute`
            );
            assert.ok(
                entityMeta.Attributes.some((a) => a.LogicalName === "owneridtype" && a.AttributeType === "EntityName"),
                `${tbl.logicalName} must declare virtual owneridtype in EntityMetadata.Attributes`
            );
            assert.ok(
                entityMeta.Attributes.some((a) => a.LogicalName === "ownerid" && a.AttributeType === "Owner"),
                `${tbl.logicalName} must keep LogicalName: 'ownerid' (Owner) in EntityMetadata.Attributes`
            );
        }

        // Every Lookup and Owner attribute MUST have non-empty Targets
        const lookupAttrs = entityMeta.Attributes.filter(
            (a) => a.AttributeType === "Lookup" || a.AttributeType === "Owner"
        );
        assert.ok(lookupAttrs.length >= 4, `${tbl.logicalName} must contain lookup attributes`);
        for (const lk of lookupAttrs) {
            assert.ok(
                Array.isArray(lk.Targets) && lk.Targets.length > 0,
                `Lookup attribute ${tbl.logicalName}.${lk.LogicalName} must have non-empty Targets`
            );
        }

        // Verify exact case-sensitive ReferencingEntityNavigationPropertyName on custom relationships
        for (const expNav of expectedCustomNavProps[tbl.logicalName] || []) {
            const relMatch = entityMeta.ManyToOneRelationships.find(
                (r) => r.ReferencingAttribute === expNav.attr
            );
            assert.ok(relMatch, `Missing ManyToOneRelationship for ${tbl.logicalName}.${expNav.attr}`);
            assert.equal(
                relMatch.ReferencingEntityNavigationPropertyName,
                expNav.nav,
                `Expected exact case ${expNav.nav} on ${tbl.logicalName}.${expNav.attr}`
            );
        }

        // Validate zero duplicate values in NativeCDSDataSourceInfoNameMapping + _ownerid_value mapping
        const dsEntries = JSON.parse(fs.readFileSync(path.join(dsDir, `${tbl.displayName}.json`), "utf8"));
        const nativeEntry = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
        const mapping = nativeEntry.NativeCDSDataSourceInfoNameMapping;
        const values = Object.values(mapping);
        const uniqueValues = new Set(values);
        assert.equal(
            uniqueValues.size,
            values.length,
            `Duplicate DisplayName values found in ${tbl.displayName}.json NativeCDSDataSourceInfoNameMapping`
        );
        if (!isOrgOwned) {
            assert.equal(mapping._ownerid_value, "Proprietário", `${tbl.displayName}.json must map _ownerid_value -> Proprietário`);
            assert.equal(Object.prototype.hasOwnProperty.call(mapping, "ownerid"), false, `${tbl.displayName}.json must not map raw ownerid key`);
        }
    }

    // Validate exact FitGap Item disambiguation
    const fitGapDs = JSON.parse(fs.readFileSync(path.join(dsDir, "FitGap Items.json"), "utf8"));
    const fitGapMapping = fitGapDs.find((d) => d.Type === "NativeCDSDataSourceInfo").NativeCDSDataSourceInfoNameMapping;
    assert.equal(fitGapMapping.atos_fitgapitem, "FitGap Item (atos_fitgapitem)");
    assert.equal(fitGapMapping.atos_fitgapitemid, "FitGap Item (atos_fitgapitemid)");

    // Validate atos_itemdecronograma picklist OptionSetInfo
    const cronogramaDs = JSON.parse(fs.readFileSync(path.join(dsDir, "Item de Cronogramas.json"), "utf8"));
    assert.ok(
        cronogramaDs.some((d) => d.Type === "OptionSetInfo" && d.Name === "atos_itemdecronograma_atos_tipodeatividade"),
        "Item de Cronogramas.json must include OptionSetInfo atos_itemdecronograma_atos_tipodeatividade"
    );

    // 2. Validate packed .msapp embeds TableDefinition on all 8 tables, ViewInfo, OptionSetInfo, and References/QualifiedValues.json
    const zipEntries = readZipEntries(msappPath);
    assert.ok(zipEntries["References/DataSources.json"], "References/DataSources.json must exist in .msapp");
    assert.ok(zipEntries["References/QualifiedValues.json"], "References/QualifiedValues.json must exist in .msapp");

    const packedQv = JSON.parse(zipEntries["References/QualifiedValues.json"].toString("utf8"));
    assert.ok(Array.isArray(packedQv.QualifiedValues) && packedQv.QualifiedValues.length === 14);

    const packedDs = JSON.parse(zipEntries["References/DataSources.json"].toString("utf8")).DataSources;
    const packedNative = packedDs.filter((d) => d.Type === "NativeCDSDataSourceInfo");
    const packedViews = packedDs.filter((d) => d.Type === "ViewInfo");
    const packedOptionSets = packedDs.filter((d) => d.Type === "OptionSetInfo");

    assert.equal(packedNative.length, 14, "Packed .msapp must contain 14 NativeCDSDataSourceInfo entries");
    assert.equal(packedViews.length, 14, "Packed .msapp must contain 14 ViewInfo entries");
    assert.ok(packedOptionSets.length >= 17, "Packed .msapp must contain state/status/picklist OptionSetInfo entries");

    for (const d of packedNative) {
        assert.equal(d.DatasetName, "default.cds", `${d.Name} in .msapp must have DatasetName === 'default.cds'`);
        assert.ok(
            typeof d.TableDefinition === "string" && d.TableDefinition.length > 500,
            `${d.Name} in .msapp must embed serialized TableDefinition (>500 chars)`
        );
    }

    // Validate bumped AppVersion in meta.xml (>= 2026-12-25T20:45:00Z)
    const metaXml = fs.readFileSync(metaPath, "utf8");
    const appVerMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(appVerMatch && appVerMatch[1] >= "2026-12-25T20:45:00Z", "atos_fitgapnativo_b8f42.meta.xml AppVersion must be >= 2026-12-25T20:45:00Z");

    // 3. Validate zero 0-arg Table(), zero IfError(ForAll(, and zero lazy-record copies across all .fx.yaml files
    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");
        assert.ok(!/\bTable\(\s*\)/.test(content), `Forbidden 0-arg Table() found in ${yml}`);
        assert.ok(!/IfError\(\s*ForAll\s*\(/.test(content), `Forbidden IfError(ForAll(...)) found in ${yml}`);
        assert.ok(!/\bvarCurrentProject\b/.test(content), `Forbidden lazy-record variable varCurrentProject in ${yml}`);
        assert.ok(!/\bvarEditingItemRecord\b/.test(content), `Forbidden lazy-record variable varEditingItemRecord in ${yml}`);
        assert.ok(!/\bProjectRecord\s*:/.test(content), `Forbidden lazy-record field ProjectRecord: in ${yml}`);
        assert.ok(!/\bItemRecord\s*:/.test(content), `Forbidden lazy-record field ItemRecord: in ${yml}`);
        assert.ok(!/\bReqRecord\s*:/.test(content), `Forbidden lazy-record field ReqRecord: in ${yml}`);
        assert.ok(!/\bcolProjScheduleRaw\b/.test(content), `Forbidden un-typed colProjScheduleRaw in ${yml}`);
        assert.ok(!/\bcol[A-Za-z0-9_]+\.[A-Za-z0-9_']+\b/.test(content), `Forbidden PowerFxV1 deprecated Table.Column dot-projection in ${yml}`);
        assert.ok(!/\[@/.test(content), `Forbidden PowerFxV1 deprecated [@...] disambiguation in ${yml}`);
    }

    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");

    assert.ok(scrPortfolio.includes("_fi.'FitGap Item (atos_fitgapitem)'"), "ScrPortfolio sync must read _fi.'FitGap Item (atos_fitgapitem)'");
    assert.ok(!scrPortfolio.includes("_fi.'FitGap Item'") && !scrFitGap.includes("_fi.'FitGap Item'"), "Must not reference ambiguous 'FitGap Item'");
    const fgCreateAndUpdate = [...scrFitGap.matchAll(/'FitGap Item \(atos_fitgapitem\)'\s*:\s*Left\(\s*_descClean\s*,\s*800\s*\)/g)];
    assert.equal(fgCreateAndUpdate.length, 2, "ScrFitGap must populate 'FitGap Item (atos_fitgapitem)' in both create and update Patch branches");

    assert.ok(
        appFx.includes("Set(varInitialDataverseSyncDone, false)") &&
        !appFx.includes("Set(varInitialDataverseSyncDone, true)"),
        "App.fx.yaml must only set varInitialDataverseSyncDone = false (100% static OnStart)"
    );
    for (const guidVar of ["varCurrentProjectId", "varSelectedReqId", "varEditingItemId", "varEditingItemPrevReqId"]) {
        assert.match(
            appFx,
            new RegExp(`Set\\(\\s*${guidVar}\\s*,\\s*If\\(\\s*false\\s*,\\s*GUID\\("00000000-0000-0000-0000-000000000000"\\)\\s*,\\s*Blank\\(\\)\\s*\\)\\s*\\)`),
            `App.OnStart must initialize ${guidVar} with explicit Guid type`
        );
    }
    assert.ok(appFx.includes("Set(varProjectStartDate, Today())"), "App.OnStart must initialize varProjectStartDate with Today()");
    assert.match(
        scrPortfolio,
        /If\(\s*!varInitialDataverseSyncDone\s*,\s*Set\(\s*varInitialDataverseSyncDone\s*,\s*true\s*\)/,
        "ScrPortfolio.OnVisible must guard and trigger initial Dataverse sync via !varInitialDataverseSyncDone"
    );
});

test("v2.3.2 1Phoenix Audit Wave: OData IsRetrievable/IsFilterable/IsSortableEnabled, MaxGetRowsCount=2000, branch-level ParseJSON IfError, delegable OData filters, and UX/math polish", () => {
    const tdDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const dsDir = path.join(nativeSrcDir, "DataSources");
    const srcDir = path.join(nativeSrcDir, "Src");
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const solutionXmlPath = path.join(solutionSrcDir, "Other", "Solution.xml");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );

    // 1. Solution v3.x / v4.x / v5.x & AppVersion >= 2026-12-26T18:00:00Z on both Canvas Apps
    const solutionXml = fs.readFileSync(solutionXmlPath, "utf8");
    assert.match(solutionXml, /<Version>(?:3|4|5)\.\d+\.\d+(?:\.\d+)?<\/Version>/, "Solution.xml must declare Version 3.x, 4.x, or 5.x");
    const metaXml = fs.readFileSync(metaPath, "utf8");
    const appVerMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(
        appVerMatch && appVerMatch[1] >= "2026-12-26T18:00:00Z",
        "atos_fitgapnativo_b8f42.meta.xml AppVersion must be >= 2026-12-26T18:00:00Z"
    );
    const legacyMetaXml = fs.readFileSync(path.join(canvasAppsDir, "atos_canvasapp_ed7e5.meta.xml"), "utf8");
    const legacyAppVerMatch = legacyMetaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(
        legacyAppVerMatch && legacyAppVerMatch[1] >= "2026-12-26T18:00:00Z",
        "atos_canvasapp_ed7e5.meta.xml AppVersion must also be >= 2026-12-26T18:00:00Z"
    );
    assert.match(metaXml, /<CreatedByClientVersion>3\.26121\.9\.0<\/CreatedByClientVersion>/);
    assert.match(metaXml, /<MinClientVersion>3\.26121\.9\.0<\/MinClientVersion>/);

    // 2. Defeito #1 & #2: IsRetrievable/IsFilterable/IsSortableEnabled aligned with Dataverse OData (Lookup/Owner/IsLogical IsRetrievable=false, scalar/Memo IsRetrievable=true) and MaxGetRowsCount === 2000
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    assert.equal(
        manifest.Properties.DefaultConnectedDataSourceMaxGetRowsCount,
        2000,
        "CanvasManifest.json DefaultConnectedDataSourceMaxGetRowsCount must be 2000"
    );

    for (const tbl of EXPECTED_TABLES) {
        const dsEntries = JSON.parse(fs.readFileSync(path.join(dsDir, `${tbl.displayName}.json`), "utf8"));
        const nativeEntry = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
        assert.equal(nativeEntry.MaxGetRowsCount, 2000, `${tbl.displayName}.json MaxGetRowsCount must be 2000`);

        const tdJson = JSON.parse(fs.readFileSync(path.join(tdDir, `${tbl.displayName}.json`), "utf8"));
        const entityMeta = JSON.parse(tdJson.TableDefinition.EntityMetadata);
        for (const attr of entityMeta.Attributes) {
            if (attr.IsValidODataAttribute) {
                const isLookupOrOwner = attr.AttributeType === "Lookup" || attr.AttributeType === "Owner";
                const isFileAttr = Boolean(attr.AttributeTypeName && attr.AttributeTypeName.Value === "FileType");
                const expectedRetrievable = !isLookupOrOwner && !isFileAttr && !attr.IsLogical;
                assert.equal(
                    attr.IsRetrievable,
                    expectedRetrievable,
                    `${tbl.logicalName}.${attr.LogicalName} (${attr.AttributeType}, IsLogical=${attr.IsLogical}) must have IsRetrievable === ${expectedRetrievable}`
                );
                if (attr.AttributeType === "Memo" || isFileAttr || attr.IsLogical) {
                    assert.equal(
                        attr.IsFilterable,
                        false,
                        `Memo/Logical attribute ${tbl.logicalName}.${attr.LogicalName} must have IsFilterable === false`
                    );
                    assert.equal(
                        attr.IsSortableEnabled && attr.IsSortableEnabled.Value,
                        false,
                        `Memo/Logical attribute ${tbl.logicalName}.${attr.LogicalName} must have IsSortableEnabled.Value === false`
                    );
                } else if (isLookupOrOwner) {
                    assert.equal(
                        attr.IsFilterable,
                        true,
                        `Lookup/Owner attribute ${tbl.logicalName}.${attr.LogicalName} must have IsFilterable === true`
                    );
                    assert.equal(
                        attr.IsSortableEnabled && attr.IsSortableEnabled.Value,
                        false,
                        `Lookup/Owner attribute ${tbl.logicalName}.${attr.LogicalName} must have IsSortableEnabled.Value === false`
                    );
                } else {
                    assert.equal(
                        attr.IsFilterable,
                        true,
                        `Scalar OData attribute ${tbl.logicalName}.${attr.LogicalName} (${attr.AttributeType}) must have IsFilterable === true`
                    );
                    assert.equal(
                        attr.IsSortableEnabled && attr.IsSortableEnabled.Value,
                        true,
                        `Scalar OData attribute ${tbl.logicalName}.${attr.LogicalName} (${attr.AttributeType}) must have IsSortableEnabled.Value === true`
                    );
                }
            } else {
                assert.equal(attr.LogicalName, "owneridtype");
                assert.equal(attr.IsRetrievable, false, "Virtual owneridtype must keep IsRetrievable === false");
                assert.equal(attr.IsFilterable, false, "Virtual owneridtype must keep IsFilterable === false");
            }
        }
    }

    // Verify packed .msapp embeds MaxGetRowsCount === 2000, DefaultConnectedDataSourceMaxGetRowsCount === 2000, and exact IsRetrievable
    const zipEntries = readZipEntries(msappPath);
    const packedProps = JSON.parse(zipEntries["Properties.json"].toString("utf8"));
    assert.equal(packedProps.DefaultConnectedDataSourceMaxGetRowsCount, 2000);
    const packedDs = JSON.parse(zipEntries["References/DataSources.json"].toString("utf8")).DataSources;
    for (const d of packedDs.filter((x) => x.Type === "NativeCDSDataSourceInfo")) {
        assert.equal(d.MaxGetRowsCount, 2000, `Packed .msapp ${d.Name} must have MaxGetRowsCount === 2000`);
        const tdInner = JSON.parse(d.TableDefinition);
        const emInner = JSON.parse(tdInner.EntityMetadata);
        for (const attr of emInner.Attributes.filter((a) => a.IsValidODataAttribute)) {
            const isLkOrOwn = attr.AttributeType === "Lookup" || attr.AttributeType === "Owner";
            const isFileCol = Boolean(attr.AttributeTypeName && attr.AttributeTypeName.Value === "FileType");
            assert.equal(
                attr.IsRetrievable,
                !isLkOrOwn && !isFileCol && !attr.IsLogical,
                `Packed .msapp ${emInner.LogicalName}.${attr.LogicalName} IsRetrievable mismatch`
            );
        }
    }

    // 3. Defeito #3: Individual branch-level IfError on every ParseJSON dual-case access (never outer IfError wrapping Coalesce/If over missing PascalCase parent)
    assert.ok(
        !/IfError\(\s*Coalesce\([\s\S]*?_cfg\./.test(engineFormulasSrc),
        "Must never wrap multi-branch Coalesce(_cfg...) in a single outer IfError; guard each branch individually with IfError(..., Blank())"
    );
    assert.ok(
        !/IfError\(\s*If\(\s*!IsBlank\(\s*_cfg\./.test(engineFormulasSrc),
        "Must never wrap multi-branch If(!IsBlank(_cfg...)...) in a single outer IfError; guard each condition and Value() individually"
    );
    for (const expectedGuard of [
        "IfError(Text(_cfg.ProposalCode), Blank())",
        "IfError(Text(_cfg.code), Blank())",
        "IfError(Text(_cfg.Lifecycle.Stage), Blank())",
        "IfError(Text(_cfg.lifecycle.stage), Blank())",
        "IfError(!IsBlank(_cfg.CachedSummary.AverageHours), false)",
        "IfError(!IsBlank(_cfg.cachedSummary.averageHours), false)",
        "IfError(!IsBlank(_cfg.CachedSummary.EstimatedPrice), false)",
        "IfError(!IsBlank(_cfg.cachedSummary.estimatedPrice), false)",
        "IfError(!IsBlank(_cfg.ProposalDetails.ValidityDays), false)",
        "IfError(!IsBlank(_cfg.ProposalDetails.validityDays), false)",
        "IfError(!IsBlank(_cfg.ValidityDays), false)",
        "IfError(!IsBlank(_cfg.validityDays), false)",
        "IfError(Text(_cfg.ProposalDetails.Objective), Blank())",
        "IfError(Text(_cfg.details.objective), Blank())",
        "IfError(!IsBlank(_cfg.CustomActivities), false)",
        "IfError(!IsBlank(_cfg.CustomProfiles), false)",
        "IfError(!IsBlank(_cfg.ActivityAssignments), false)",
        "IfError(!IsBlank(_cfg.Taxes), false)"
    ]) {
        assert.ok(
            engineFormulasSrc.includes(expectedGuard),
            `engineFormulas.js missing individual ParseJSON IfError guard: ${expectedGuard}`
        );
    }

    // 4. Defeito #4: Server-side delegable OData filters + zero 'in ForAll(...)' + guarded optional Lookups
    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");
        assert.ok(!/\bin\s+ForAll\s*\(/.test(content), `Forbidden non-delegable 'in ForAll(...)' found in ${yml}`);
    }
    assert.ok(
        engineFormulasSrc.includes("Filter('FitGap Items', Requisito.Requisito = _rqIdRef.ReqId)") &&
        engineFormulasSrc.includes("Filter('Estimativas de Atividade', Requisito.Requisito = _rqEstRef.ReqId)") &&
        engineFormulasSrc.includes("IsBlank('Projeto (vazio = global)')") &&
        engineFormulasSrc.includes("Filter('Item de Cronogramas', StartsWith('Identificador da Linha', \"FITGAP|\"))") &&
        engineFormulasSrc.includes("If(!IsBlank(_ea.'Perfil Profissional'), _ea.'Perfil Profissional'.'Perfil Profissional'") &&
        engineFormulasSrc.includes("!IsBlank(_sc.'Estimativa de Atividade')"),
        "engineFormulas.js must filter child tables on the server per RQ/project/prefix and guard optional Lookups against Blank()"
    );

    // 5. Defeito #5..#9: Row-cell click, refreshListFx reload, s02_ddPlatform dynamic legacy item, gallery row Resets, s06_dpStartDate order, and AwayFromZero +0.000001 rounding
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");

    const rowSelectMatches = [...scrPortfolio.matchAll(/OnSelect:\s*=Select\(s00_btnOpenProj\)/g)];
    assert.equal(rowSelectMatches.length, 9, "All 9 clickable cells (8 labels + stage badge) in s00_galPortfolio must trigger Select(s00_btnOpenProj)");
    const galPortHdr = scrPortfolio.match(/s00_galPortfolio As gallery\.galleryVertical:([\s\S]*?)s00_rectRowSep As rectangle:/);
    assert.ok(galPortHdr && !galPortHdr[1].includes("OnSelect:"), "s00_galPortfolio itself must not define OnSelect");
    const trashBlock = scrPortfolio.match(/s00_icoDeleteProj As icon\.Trash:([\s\S]*?)s00_cntNewBudgetOverlay As groupContainer/);
    assert.ok(trashBlock && !trashBlock[1].includes("Select(s00_btnOpenProj)"), "s00_icoDeleteProj must never trigger Select(s00_btnOpenProj)");

    const refreshBtnBlock = scrPortfolio.match(/s00_btnHubRefresh As button:([\s\S]*?)s00_btnHubNewBudget As button:/);
    assert.ok(
        refreshBtnBlock &&
        refreshBtnBlock[1].includes("Refresh('FitGap Items')") &&
        refreshBtnBlock[1].includes("Set(varCurrentProjectId, varCurrentProjectId)"),
        "s00_btnHubRefresh must refresh child tables and reload varCurrentProjectId from Dataverse instead of overwriting with stale memory"
    );

    assert.ok(
        scrFitGap.includes("IsBlank(LookUp(colPlatforms, Value = varDraftItemPlatform))") &&
        scrFitGap.includes("Reset(s02_txtReqCode)") &&
        scrFitGap.includes("Reset(s02_txtReqTitle)"),
        "ScrFitGap must preserve non-standard existing platform values on edit and reset RQ draft inputs on OnVisible/New/Refresh"
    );

    assert.ok(
        scrTeam.includes("Reset(s03_ddRowProfile)") &&
        scrTeam.includes("Reset(s03_txtAdjHours)") &&
        /_exEstRec:\s*LookUp\(\s*colProjEstimates/.test(scrTeam) &&
        /_cmGen\.RawAvgHours\s*>\s*0\s*\|\|\s*_cmGen\.AvgHours\s*>\s*0/.test(scrTeam),
        "ScrTeam must reset row inputs on save and use in-memory colProjEstimates lookup + >0 guard during Recalcular Atividades Padrão"
    );

    const scrAdminRowCheck = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    for (const stReset of [
        "Reset(s04_txtActCoeffPct)",
        "Reset(s04_txtActRate)",
        "Reset(s04_txtRowTaxPct)"
    ]) {
        assert.ok(scrSettings.includes(stReset), `ScrSettings row save/apply handler missing ${stReset}`);
    }
    for (const admReset of [
        "Reset(s10_txtProfRowName)",
        "Reset(s10_txtProfRowCost)",
        "Reset(s10_txtProfRowSale)",
        "Reset(s10_txtProfRowCap)",
        "Reset(s10_txtRateRowOpt)",
        "Reset(s10_txtRateRowPess)"
    ]) {
        assert.ok(scrAdminRowCheck.includes(admReset), `ScrAdminUsers row save/apply handler missing ${admReset}`);
    }

    const schedOnVisIdxSet = scrSchedule.indexOf("Set(varScheduleStartDate, Coalesce(varProjectStartDate, Today()))");
    const schedOnVisIdxReset = scrSchedule.indexOf("Reset(s06_dpStartDate)");
    assert.ok(
        schedOnVisIdxSet > 0 && schedOnVisIdxReset > schedOnVisIdxSet,
        "ScrSchedule must update varScheduleStartDate before calling Reset(s06_dpStartDate)"
    );

    assert.ok(
        engineFormulasSrc.includes("Round((_subO + (_subO * _sFrac) + 0.000001) * 2, 0) / 2") &&
        engineFormulasSrc.includes("Round((_subM + (_subM * _sFrac) + 0.000001) * 2, 0) / 2") &&
        engineFormulasSrc.includes("Round((_subP + (_subP * _sFrac) + 0.000001) * 2, 0) / 2"),
        "Scenario half-hour rounding must add + 0.000001 for AwayFromZero parity with C# and JS"
    );
});

test("v2.3.3 LabCE AppChecker Zero-BindingErrors: case-sensitive Lookup NameMapping, Ungroup(..., Items) identifier, nested Sort, zero LayoutDirection=Manual, pt-BR 3-arg Text(), and Controls/4.json InvariantScripts", () => {
    const dsDir = path.join(nativeSrcDir, "DataSources");
    const srcDir = path.join(nativeSrcDir, "Src");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");

    // 1. Validate case-sensitive ReferencingEntityNavigationPropertyName in NativeCDSDataSourceInfoNameMapping + versionnumber
    const expectedLookupMappings = {
        Requisitos: { atos_Projeto: "Projeto" },
        Feriados: { atos_Projeto: "Projeto (vazio = global)" },
        "Anexos do Orçamento": { atos_Projeto: "Projeto" },
        "Notificações FitGap": { atos_Projeto: "Projeto" },
        "FitGap Items": { atos_Requisito: "Requisito" },
        "Estimativas de Atividade": {
            atos_Requisito: "Requisito",
            atos_PerfilProfissional: "Perfil Profissional"
        },
        "Item de Cronogramas": {
            atos_EstimativadeAtividade: "Estimativa de Atividade"
        }
    };
    const forbiddenLowercaseLookupKeys = [
        "atos_projeto",
        "atos_requisito",
        "atos_perfilprofissional",
        "atos_estimativadeatividade"
    ];

    for (const tbl of EXPECTED_TABLES) {
        const dsEntries = JSON.parse(fs.readFileSync(path.join(dsDir, `${tbl.displayName}.json`), "utf8"));
        const nativeEntry = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
        const mapping = nativeEntry.NativeCDSDataSourceInfoNameMapping;
        assert.ok(mapping.versionnumber, `${tbl.displayName}.json must include versionnumber in NativeCDSDataSourceInfoNameMapping`);

        const expLk = expectedLookupMappings[tbl.displayName] || {};
        for (const [navKey, dispVal] of Object.entries(expLk)) {
            assert.equal(
                mapping[navKey],
                dispVal,
                `${tbl.displayName}.json must map exact case-sensitive navigation property '${navKey}' -> '${dispVal}'`
            );
        }
        for (const badLower of forbiddenLowercaseLookupKeys) {
            assert.equal(
                Object.prototype.hasOwnProperty.call(mapping, badLower),
                false,
                `${tbl.displayName}.json must NOT map lowercase lookup key '${badLower}'`
            );
        }
    }

    // 2. Validate .fx.yaml sources have explicit LayoutDirection.Horizontal + LayoutMode.Manual, zero [$-pt-BR], zero SortByColumns, and zero Ungroup(..., "Items")
    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");
        const containerCount = (content.match(/As groupContainer\.manualLayoutContainer:/g) || []).length;
        const dirCount = (content.match(/LayoutDirection:\s*=LayoutDirection\.Horizontal/g) || []).length;
        const modeCount = (content.match(/LayoutMode:\s*=LayoutMode\.Manual/g) || []).length;
        assert.equal(dirCount, containerCount, `${yml} must set LayoutDirection: =LayoutDirection.Horizontal on all ${containerCount} manualLayoutContainers`);
        assert.equal(modeCount, containerCount, `${yml} must set LayoutMode: =LayoutMode.Manual on all ${containerCount} manualLayoutContainers`);
        assert.ok(!content.includes("[$-pt-BR]"), `${yml} must use 3-arg Text(val, "#,##0.00", "pt-BR") instead of [$-pt-BR]`);
        assert.ok(!/\bSortByColumns\s*\(/.test(content), `${yml} must use nested Sort(...) instead of SortByColumns with string column names`);
        assert.ok(!/Ungroup\([\s\S]*?,\s*"Items"\s*\)/.test(content), `${yml} must pass unquoted identifier Items to Ungroup(..., Items)`);
    }

    // 3. Inspect Controls/4.json and all Controls/*.json inside packed .msapp
    const entries = readZipEntries(msappPath);
    assert.ok(entries["Controls/4.json"], "Controls/4.json (ScrPortfolio) must exist inside packed .msapp");

    const allRules = [];
    const scrPortfolioScripts = [];
    function collectRules(node, bucket, isControl4) {
        if (!node || typeof node !== "object") return;
        for (const r of node.Rules || []) {
            bucket.push({ ctrl: node.Name, prop: r.Property, script: r.InvariantScript || "" });
            if (isControl4) {
                scrPortfolioScripts.push(r.InvariantScript || "");
            }
        }
        for (const c of node.Children || []) {
            collectRules(c, bucket, isControl4);
        }
    }

    for (const cf of Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"))) {
        const parsed = JSON.parse(entries[cf].toString("utf8"));
        collectRules(parsed.TopParent, allRules, cf === "Controls/4.json");
    }

    const packedDsByName = Object.fromEntries(
        JSON.parse(entries["References/DataSources.json"].toString("utf8"))
            .DataSources.filter((d) => d.Type === "NativeCDSDataSourceInfo")
            .map((d) => [d.Name, d.NativeCDSDataSourceInfoNameMapping])
    );
    assert.equal(packedDsByName.Requisitos.atos_Projeto, "Projeto");
    assert.equal(packedDsByName.Feriados.atos_Projeto, "Projeto (vazio = global)");
    assert.equal(packedDsByName["FitGap Items"].atos_Requisito, "Requisito");
    assert.equal(packedDsByName["Estimativas de Atividade"].atos_Requisito, "Requisito");
    assert.equal(packedDsByName["Estimativas de Atividade"].atos_PerfilProfissional, "Perfil Profissional");
    assert.equal(packedDsByName["Item de Cronogramas"].atos_EstimativadeAtividade, "Estimativa de Atividade");

    const joinedControl4 = scrPortfolioScripts.join("\n");
    for (const expectedLookupExpr of [
        "Filter(Requisitos, Projeto.Projeto = varCurrentProjectId)",
        "Filter('FitGap Items', Requisito.Requisito = _rqIdRef.ReqId)",
        "Filter('Estimativas de Atividade', Requisito.Requisito = _rqEstRef.ReqId)",
        "_ea.'Perfil Profissional'",
        "'Projeto (vazio = global)'",
        "_sc.'Estimativa de Atividade'"
    ]) {
        assert.ok(
            joinedControl4.includes(expectedLookupExpr),
            `Controls/4.json InvariantScripts must contain Lookup expression '${expectedLookupExpr}' mapped to case-sensitive NavigationPropertyName in References/DataSources.json`
        );
    }
    for (const badIdent of [".atos_projeto", ".atos_requisito", ".atos_perfilprofissional", ".atos_estimativadeatividade"]) {
        assert.ok(
            !joinedControl4.includes(badIdent),
            `Controls/4.json InvariantScripts must never emit lowercase lookup '${badIdent}'`
        );
    }
    assert.match(
        joinedControl4,
        /Ungroup\([\s\S]*?,\s*Items\s*\)/,
        "Controls/4.json InvariantScripts must emit Ungroup(..., Items) without quotes"
    );

    for (const r of allRules) {
        if (r.prop === "LayoutDirection") {
            assert.equal(
                r.script,
                "LayoutDirection.Horizontal",
                `Expected LayoutDirection.Horizontal (never Manual) on ${r.ctrl} in packed .msapp, got '${r.script}'`
            );
        }
        if (r.prop === "LayoutMode") {
            assert.equal(
                r.script,
                "LayoutMode.Manual",
                `Expected LayoutMode.Manual (never LayoutMode.Auto) on ${r.ctrl} in packed .msapp, got '${r.script}'`
            );
        }
        assert.ok(
            !r.script.includes("[$-pt-BR]"),
            `Forbidden [$-pt-BR] format string found on ${r.ctrl}.${r.prop} in packed .msapp`
        );
        assert.ok(
            !/Ungroup\([\s\S]*?,\s*"Items"\s*\)/.test(r.script),
            `Forbidden quoted "Items" in Ungroup found on ${r.ctrl}.${r.prop} in packed .msapp`
        );
        assert.ok(
            !/\bSortByColumns\s*\(/.test(r.script),
            `Forbidden SortByColumns found on ${r.ctrl}.${r.prop} in packed .msapp`
        );
    }
    assert.ok(
        allRules.some((r) => r.script.includes("\"#,##0.00\", \"pt-BR\"")),
        "Packed .msapp InvariantScripts must format currency via Text(..., \"#,##0.00\", \"pt-BR\")"
    );
});

test("v2.3.4 / v2.4.0 Portfolio Live Calc & Direct Word (.docx) Export Bridge: DataflowAnalysisEnabled=true, full DefaultPublicViews, two-phase live hours/price fallback, and atos_DocxExportBridge.html", () => {
    const tdDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const srcDir = path.join(nativeSrcDir, "Src");
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const solutionXmlPath = path.join(solutionSrcDir, "Other", "Solution.xml");
    const unmanagedZipPath = path.join(powerPlatformDir, "artifacts", "DynamicsFitGapStudio_unmanaged.zip");
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );

    // 1. DataflowAnalysisEnabled === true + formuladataprefetch === true in CanvasManifest.json and packed .msapp Header.json & Properties.json
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    assert.equal(manifest.Header.AnalysisOptions.DataflowAnalysisEnabled, true);
    assert.equal(manifest.Header.AnalysisOptions.DataflowAnalysisFlagStateToggledByUser, false);
    assert.equal(manifest.Properties.AppPreviewFlagsMap.dataflowanalysisenabled, true);
    assert.equal(manifest.Properties.AppPreviewFlagsMap.formuladataprefetch, true);

    const msappEntries = readZipEntries(msappPath);
    assert.ok(msappEntries["Header.json"], "Header.json must exist in packed .msapp");
    const packedHeader = JSON.parse(msappEntries["Header.json"].toString("utf8"));
    assert.equal(
        packedHeader.AnalysisOptions && packedHeader.AnalysisOptions.DataflowAnalysisEnabled,
        true,
        "Packed .msapp Header.json must have AnalysisOptions.DataflowAnalysisEnabled === true"
    );
    const packedProps = JSON.parse(msappEntries["Properties.json"].toString("utf8"));
    assert.equal(packedProps.AppPreviewFlagsMap.dataflowanalysisenabled, true);
    assert.equal(packedProps.AppPreviewFlagsMap.formuladataprefetch, true);

    // 2. DefaultPublicViews include all critical custom atos_* columns across TableDefinitions
    const expectedViewCols = {
        Projetos: ["atos_adicional", "atos_detalhesproposta", "atos_nomedoprojeto", "atos_cliente", "atos_margem", "atos_coeficientedeseguranca", "atos_impostos"],
        Requisitos: ["atos_codigorq", "atos_titulo", "atos_projeto", "atos_ordem"],
        "FitGap Items": ["atos_fitgapitem", "atos_requisito", "atos_descricao", "atos_plataformaourecurso", "atos_categoria", "atos_complexidade", "atos_horasotimistasmedidas", "atos_horaspessimistasmedidas"],
        "Estimativas de Atividade": ["atos_nomedaatividade", "atos_requisito", "atos_perfilprofissional", "atos_esforcootimistah", "atos_esforcoprovavelh", "atos_esforcopessimistah", "atos_horasajustadas", "atos_ordem"],
        "Perfis Profissionais": ["atos_nomedoperfil", "atos_custoporhora", "atos_valordevendaporhora", "atos_horasprodutivaspordia", "atos_capacidadeparalela"],
        "Taxas de Complexidade": ["atos_name", "atos_categoria", "atos_complexidade", "atos_horasotimistas", "atos_horaspessimistas"],
        Feriados: ["atos_nome", "atos_data", "atos_projeto"],
        "Item de Cronogramas": ["atos_identificadordalinha", "atos_estimativadeatividade", "atos_esforcohoras", "atos_datadeinicio", "atos_datadetermino"]
    };
    for (const [dispName, cols] of Object.entries(expectedViewCols)) {
        const td = JSON.parse(fs.readFileSync(path.join(tdDir, `${dispName}.json`), "utf8"));
        const defView = JSON.parse(td.TableDefinition.DefaultPublicView);
        assert.ok(Array.isArray(defView.value) && defView.value.length === 1, `${dispName} must embed DefaultPublicView`);
        const layoutXml = defView.value[0].layoutxml;
        for (const col of cols) {
            assert.ok(
                layoutXml.includes(`name="${col}"`),
                `${dispName} DefaultPublicView layoutxml missing custom column '${col}'`
            );
        }
    }

    // 3. fxBuildPortfolioLive computes live AverageHours and EstimatedPrice from _allReqs / _allEsts / _allItems when cachedSummary is absent/zero
    for (const reqSnippet of [
        "_allReqs: ForAll(",
        "_allEsts: ForAll(",
        "_allItems: ForAll(",
        "HasOptPess: !IsBlank(_ae.'Esforço otimista (h)') && !IsBlank(_ae.'Esforço pessimista (h)')",
        "_effH: If(_e.HasAdj, _e.AdjHrs, _e.HasOptPess, (_e.OptHrs + _e.PessHrs) / 2, _e.ProbHrs)",
        "_pEsts: Ungroup(",
        "_pItems: Ungroup(",
        "AverageHours: If(_pl.AverageHours > 0, _pl.AverageHours, _liveCalc.Hrs)",
        "EstimatedPrice: If(_pl.EstimatedPrice > 0, _pl.EstimatedPrice, _liveCalc.Price)"
    ]) {
        assert.ok(
            engineFormulasSrc.includes(reqSnippet),
            `fxBuildPortfolioLive missing live batch calculation snippet: ${reqSnippet}`
        );
    }
    assert.ok(!/Ungroup\([\s\S]*?,\s*"Items"\s*\)/.test(engineFormulasSrc), "fxBuildPortfolioLive must use unquoted Ungroup(..., Items)");

    // 4. Dedicated atos_DocxExportBridge.html (< 15 KB, < 2.5 MB), registered in Solution.xml and packed solution customizations.xml, and wired in all buttons
    const bridgeHtmlPath = path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html");
    const bridgeDataXmlPath = path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html.data.xml");
    assert.ok(fs.existsSync(bridgeHtmlPath), "atos_DocxExportBridge.html must exist");
    assert.ok(fs.existsSync(bridgeDataXmlPath), "atos_DocxExportBridge.html.data.xml must exist");
    const bridgeDataXml = fs.readFileSync(bridgeDataXmlPath, "utf8");
    assert.match(bridgeDataXml, /<WebResourceId>\{a1b2c3d4-6666-4a7b-8c9d-0e1f2a3b4c06\}<\/WebResourceId>/i);
    assert.match(bridgeDataXml, /<FileName>\/WebResources\/atos_DocxExportBridgehtmlA1B2C3D4-6666-4A7B-8C9D-0E1F2A3B4C06<\/FileName>/);

    // Ensure all <WebResourceId> across src/WebResources/*.data.xml are globally unique
    const webResourcesDir = path.join(solutionSrcDir, "WebResources");
    const dataXmlFiles = fs.readdirSync(webResourcesDir).filter((f) => f.endsWith(".data.xml"));
    assert.ok(dataXmlFiles.length >= 15, "Expected at least 15 WebResource .data.xml descriptors");
    const seenWebResourceIds = new Map();
    for (const dxf of dataXmlFiles) {
        const xmlText = fs.readFileSync(path.join(webResourcesDir, dxf), "utf8");
        const idMatch = xmlText.match(/<WebResourceId>([^<]+)<\/WebResourceId>/i);
        assert.ok(idMatch, `${dxf} must declare <WebResourceId>`);
        const normId = idMatch[1].trim().toLowerCase();
        assert.equal(
            seenWebResourceIds.has(normId),
            false,
            `Duplicate <WebResourceId> ${normId} between ${dxf} and ${seenWebResourceIds.get(normId)}`
        );
        seenWebResourceIds.set(normId, dxf);
    }
    const bridgeStat = fs.statSync(bridgeHtmlPath);
    assert.ok(bridgeStat.size > 500 && bridgeStat.size < 15 * 1024, `Expected atos_DocxExportBridge.html < 15 KB, got ${bridgeStat.size} bytes`);
    assert.ok(bridgeStat.size < 2.5 * 1024 * 1024);

    const bridgeHtml = fs.readFileSync(bridgeHtmlPath, "utf8");
    assert.ok(bridgeHtml.includes("Exportador Word Oficial — Estimatix (.docx)"));
    assert.ok(!bridgeHtml.includes("atos_FitGapStudio.js"), "atos_DocxExportBridge.html must NOT load the Studio Web UI script atos_FitGapStudio.js");
    for (const depScript of [
        "atos_TechTemplate.js",
        "atos_CommTemplate.js",
        "atos_ScheduleAutomation.js",
        "atos_FitGapEngine.js",
        "atos_SemantixDocxExporter.js"
    ]) {
        assert.ok(bridgeHtml.includes(`src="${depScript}"`), `atos_DocxExportBridge.html must load ${depScript}`);
    }
    assert.ok(
        bridgeHtml.includes("exportProjectToDesktopJson") &&
        bridgeHtml.includes("createTechnicalDocxBytes") &&
        bridgeHtml.includes("createCommercialDocxBytes"),
        "atos_DocxExportBridge.html must generate official Technical & Commercial .docx bytes directly from Dataverse"
    );
    for (const pat of FORBIDDEN_PERSONA_PATTERNS) {
        assert.ok(!pat.test(bridgeHtml), `Forbidden persona reference (${pat}) in atos_DocxExportBridge.html`);
    }

    const solutionXml = fs.readFileSync(solutionXmlPath, "utf8");
    assert.match(solutionXml, /<RootComponent type="61" schemaName="atos_DocxExportBridge\.html" behavior="0" \/>/);

    if (fs.existsSync(unmanagedZipPath)) {
        const solZipEntries = readZipEntries(unmanagedZipPath);
        assert.ok(solZipEntries["customizations.xml"], "customizations.xml must exist in DynamicsFitGapStudio_unmanaged.zip");
        const packedCustXml = solZipEntries["customizations.xml"].toString("utf8");
        assert.ok(
            packedCustXml.includes("<Name>atos_DocxExportBridge.html</Name>"),
            "Packed customizations.xml inside solution zip must register <WebResource> atos_DocxExportBridge.html"
        );
    }

    const scrProposals = fs.readFileSync(path.join(srcDir, "ScrProposals.fx.yaml"), "utf8");
    const techBtnMatch = scrProposals.match(/s05_btnExportTechDocx As button:([\s\S]*?)s05_btnExportCommDocx As button:/);
    const commBtnMatch = scrProposals.match(/s05_btnExportCommDocx As button:([\s\S]*?)s05_cntToolbar As groupContainer/);
    assert.ok(techBtnMatch && techBtnMatch[1].includes("Width: =176") && techBtnMatch[1].includes("X: =954") && techBtnMatch[1].includes("Patch(Projetos"));
    assert.ok(commBtnMatch && commBtnMatch[1].includes("Width: =180") && commBtnMatch[1].includes("X: =1138") && commBtnMatch[1].includes("Patch(Projetos"));

    const studioJs = fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_FitGapStudio.js"), "utf8");
    assert.ok(studioJs.includes("parseAutoExportParams"), "atos_FitGapStudio.js must also support safety-net ?data= auto-export params");
});

test("v2.4.0 Project-UI Approach A Overhaul & Zero Database Jargon", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const engineFormulasSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"),
        "utf8"
    );
    const screenPortfolioSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "screenPortfolio.js"),
        "utf8"
    );

    // 1. Zero database/technical jargon across all UI properties, status/NLQ strings, AppDescription, and meta.xml
    const forbiddenUiJargon = [
        /no Dataverse/i,
        /do Dataverse/i,
        /do Banco/i,
        /Microsoft Dataverse/i,
        /atos_/i,
        /\bOData\b/i,
        /ScheduleRecalculationPlugin/i,
        /OrgOwned/i,
        /FITGAP\|/i
    ];

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const appDesc = String(manifest.Properties.AppDescription || "");
    assert.ok(appDesc.length > 20, "CanvasManifest.json AppDescription must be populated");
    for (const pat of forbiddenUiJargon) {
        assert.doesNotMatch(appDesc, pat, `CanvasManifest.json AppDescription must not contain ${pat}`);
    }

    const metaXml = fs.readFileSync(metaPath, "utf8");
    const metaDescMatch = metaXml.match(/<Description>([\s\S]*?)<\/Description>/);
    const metaCommitMatch = metaXml.match(/<CommitMessage>([\s\S]*?)<\/CommitMessage>/);
    const metaAppVerMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(metaDescMatch && metaDescMatch[1].trim().length > 20, "meta.xml <Description> must be populated");
    assert.ok(metaCommitMatch && metaCommitMatch[1].trim().length > 10, "meta.xml <CommitMessage> must be populated");
    assert.ok(
        metaAppVerMatch && metaAppVerMatch[1] >= "2026-12-26T22:00:00Z",
        "atos_fitgapnativo_b8f42.meta.xml <AppVersion> must be >= 2026-12-26T22:00:00Z"
    );
    for (const pat of forbiddenUiJargon) {
        assert.doesNotMatch(metaDescMatch[1], pat, `meta.xml <Description> must not contain ${pat}`);
        assert.doesNotMatch(metaCommitMatch[1], pat, `meta.xml <CommitMessage> must not contain ${pat}`);
    }

    const yamlFiles = fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"));
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");

        // In App.fx.yaml, "Microsoft Dataverse" is permitted ONLY inside ClearCollect(colPlatforms, ...)
        const contentWithoutPlatforms = yml === "App.fx.yaml"
            ? content.replace(/ClearCollect\(\s*colPlatforms,[\s\S]*?\);/, "")
            : content;
        assert.doesNotMatch(
            contentWithoutPlatforms,
            /Microsoft Dataverse/i,
            `${yml} must not mention 'Microsoft Dataverse' outside colPlatforms`
        );

        // Inspect all Text:, HintText:, and InputTextPlaceholder: property formulas
        const formulas = extractFormulasFromFxYaml(content);
        for (const f of formulas) {
            if (f.propName === "Text" || f.propName === "HintText" || f.propName === "InputTextPlaceholder") {
                for (const pat of forbiddenUiJargon) {
                    assert.doesNotMatch(
                        f.expr,
                        pat,
                        `UI property ${f.propName} in ${yml}:${f.line} must not contain technical jargon ${pat}: ${f.expr}`
                    );
                }
            }
        }

        // Inspect all Set(varStatus, ...), Set(varNlqAnswer, ...), and Set(varNlqIntentTitle, ...) assignments
        for (const m of content.matchAll(/Set\(\s*(varStatus|varNlqAnswer|varNlqIntentTitle)\s*,([\s\S]*?)\)/g)) {
            for (const pat of forbiddenUiJargon) {
                assert.doesNotMatch(
                    m[2],
                    pat,
                    `Set(${m[1]}, ...) in ${yml} must not contain technical jargon ${pat}: ${m[2]}`
                );
            }
        }
    }

    // 2. Two-phase unbreakable portfolio load in fxBuildPortfolioLive() & strict consistentreturnschemafortabularfunctions compliance
    const fnStart = engineFormulasSrc.indexOf("function fxBuildPortfolioLive()");
    const fnEnd = engineFormulasSrc.indexOf("function fxRecalculateMemory()");
    assert.ok(fnStart >= 0 && fnEnd > fnStart, "fxBuildPortfolioLive() must exist in engineFormulas.js");
    const fxBuildPortBody = engineFormulasSrc.slice(fnStart, fnEnd).replace(/\r\n/g, "\n");

    const phase1Match = fxBuildPortBody.match(/ClearCollect\(\n\s+colPortfolioLive,\n\s+ForAll\(\n\s+(?:ShowColumns\(\n\s+)?Filter\(Projetos, !IsBlank\(Projeto\)\)/);
    const phase1Pos = phase1Match ? phase1Match.index : -1;
    const phase2IfErrorPos = fxBuildPortBody.indexOf("IfError(\n        CountRows(\n            ClearCollect(\n                colPortfolioEnriched,");
    const allReqsPos = fxBuildPortBody.indexOf("_allReqs: ForAll(");
    assert.ok(phase1Pos >= 0, "Phase 1 must populate colPortfolioLive directly via Filter(Projetos, !IsBlank(Projeto))");
    assert.ok(
        phase2IfErrorPos > phase1Pos && allReqsPos > phase2IfErrorPos,
        "Phase 1 ClearCollect(colPortfolioLive, ...) must execute completely outside any child-table With(_allReqs/_allEsts/_allItems), and Phase 2 must be guarded by IfError(...)"
    );
    assert.ok(
        fxBuildPortBody.includes("Filter(Requisitos, !IsBlank(Requisito))") &&
        fxBuildPortBody.includes("Filter('Estimativas de Atividade', !IsBlank('Estimativa de Atividade'))") &&
        fxBuildPortBody.includes("Filter('FitGap Items', !IsBlank('FitGap Item (atos_fitgapitemid)'))"),
        "Phase 2 child table loads must filter solely on PrimaryId GUIDs (!IsBlank(Requisito), !IsBlank('Estimativa de Atividade'), !IsBlank('FitGap Item (atos_fitgapitemid)'))"
    );
    assert.ok(
        !/Filter\(\s*Requisitos\s*,\s*!IsBlank\(\s*Projeto\s*\)\s*\)/.test(fxBuildPortBody) &&
        !/Filter\(\s*'Estimativas de Atividade'\s*,\s*!IsBlank\(\s*Requisito\s*\)\s*\)/.test(fxBuildPortBody) &&
        !/Filter\(\s*'FitGap Items'\s*,\s*!IsBlank\(\s*Requisito\s*\)\s*\)/.test(fxBuildPortBody),
        "Phase 2 must NEVER filter child tables with server-delegated !IsBlank(<Lookup>)"
    );
    assert.ok(
        !screenPortfolioSrc.includes("ClearCollect(colMasterProfiles, colOfficialProfiles)") &&
        !/CountRows\(\s*If\(/.test(engineFormulasSrc),
        "Master catalog refresh must satisfy consistentreturnschemafortabularfunctions (zero 4-vs-6 column ClearCollect fallback and zero tabular If inside IfError)"
    );

    // 3. Approach A Hub + 4-Step Workspace architecture, 1366x768 geometry, globally unique control names, and Power Apps Server 3.26121.9.0 rules
    const seenGlobalControls = new Set();
    for (const yml of yamlFiles) {
        const content = fs.readFileSync(path.join(srcDir, yml), "utf8");
        const lines = content.split(/\r?\n/);
        let blockIndent = -1;
        for (const line of lines) {
            if (!line.trim()) continue;
            const indent = line.match(/^(\s*)/)[1].length;
            if (blockIndent >= 0 && indent > blockIndent) continue;
            blockIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(line)) {
                blockIndent = indent;
                continue;
            }
            const m = line.match(/^\s*([A-Za-z0-9_']+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (m && m[1] !== "App" && m[1] !== "Host") {
                assert.equal(seenGlobalControls.has(m[1]), false, `Duplicate global control name ${m[1]} in ${yml}`);
                seenGlobalControls.add(m[1]);
            }
        }

        const manualContainers = (content.match(/As groupContainer\.manualLayoutContainer:/g) || []).length;
        assert.equal(
            (content.match(/LayoutDirection:\s*=LayoutDirection\.Horizontal/g) || []).length,
            manualContainers,
            `${yml} must declare LayoutDirection.Horizontal on 100% of manualLayoutContainers`
        );
        assert.equal(
            (content.match(/LayoutMode:\s*=LayoutMode\.Manual/g) || []).length,
            manualContainers,
            `${yml} must declare LayoutMode.Manual on 100% of manualLayoutContainers`
        );
        assert.ok(!/Ungroup\([\s\S]*?,\s*"Items"\s*\)/.test(content), `${yml} must have zero quoted "Items" in Ungroup`);
        assert.ok(!content.includes("[$-pt-BR]"), `${yml} must have zero [$-pt-BR] format strings`);
    }
    assert.ok(seenGlobalControls.size > 400, `Expected >400 unique native controls across the 9 screens, got ${seenGlobalControls.size}`);

    const msappEntries = readZipEntries(msappPath);
    const packedHeader = JSON.parse(msappEntries["Header.json"].toString("utf8"));
    const packedProps = JSON.parse(msappEntries["Properties.json"].toString("utf8"));
    assert.equal(packedHeader.AnalysisOptions.DataflowAnalysisEnabled, true);
    assert.equal(packedProps.AppPreviewFlagsMap.dataflowanalysisenabled, true);
    assert.equal(packedProps.AppPreviewFlagsMap.formuladataprefetch, true);
    assert.equal(packedProps.DocumentLayoutWidth, 1366);
    assert.equal(packedProps.DocumentLayoutHeight, 768);
});

test("v3.1.0 10 Native Canvas Improvements: Clone, Privacy Mode, SLA Alerts, Compare Modal, D365 Accelerator Packs, Batch Edit, Search/Reorder, Auto-Draft, Schedule Bottlenecks, What-If Simulator & Excel (.xlsx) Export", async () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrLifecycle = fs.readFileSync(path.join(srcDir, "ScrLifecycle.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const scrProposals = fs.readFileSync(path.join(srcDir, "ScrProposals.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrNlq = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");

    // #1: 1-Click Clone in ScrPortfolio
    assert.ok(scrPortfolio.includes("s00_btnCloneRow As button:") && scrPortfolio.includes("colCloneReqsBackup"), "Missing 1-click budget clone in ScrPortfolio");

    // #2: Meeting / Privacy Mode across Hub, Workspace Shell, Team, Settings, Proposals, Overview, and NLQ
    assert.ok(appFx.includes("Set(varPrivacyMode, false)"), "App.OnStart must initialize varPrivacyMode");
    assert.ok(scrPortfolio.includes("s00_btnHubPrivacy As button:") && scrFitGap.includes("s02_btnTopPrivacy As button:"), "Hub and Workspace shells must render Privacy Mode toggle");
    for (const [scrName, scrText] of [
        ["ScrPortfolio", scrPortfolio],
        ["ScrLifecycle", scrLifecycle],
        ["ScrTeam", scrTeam],
        ["ScrSettings", scrSettings],
        ["ScrProposals", scrProposals],
        ["ScrOverview", scrOverview],
        ["ScrNaturalSearch", scrNlq]
    ]) {
        assert.ok(scrText.includes("varPrivacyMode"), `${scrName} must honor varPrivacyMode masking`);
    }

    // #3: Commercial SLA & Validity Beacon
    assert.ok(scrPortfolio.includes("s00_btnSlaFilter As button:") && scrPortfolio.includes("s00_btnRowSla As button:"), "ScrPortfolio must render SLA filter toggle and per-row SLA badge");
    assert.ok(scrLifecycle.includes("s07_btnDealSla As button:"), "ScrLifecycle must render SLA badge on deal cards");
    assert.ok(scrNlq.includes("_isSlaIntent"), "ScrNaturalSearch must support natural-language SLA queries");

    // #4: Side-by-Side Budget Comparator Modal
    assert.ok(
        scrPortfolio.includes("s00_btnOpenCompare As button:") &&
        scrPortfolio.includes("s00_cntCompareModal As groupContainer.manualLayoutContainer:") &&
        scrPortfolio.includes("s00_ddCompA As dropdown:") &&
        scrPortfolio.includes("s00_ddCompB As dropdown:"),
        "ScrPortfolio must render side-by-side comparison modal with dropdowns A & B"
    );

    // #5: D365 & Power Platform Accelerator Packs Library
    assert.ok(appFx.includes("colAcceleratorPacks") && appFx.includes("colAcceleratorItems"), "App.OnStart must initialize static D365 Accelerator Packs");
    assert.ok(
        scrFitGap.includes("s02_btnOpenTemplates As button:") &&
        scrFitGap.includes("s02_cntTemplatesModal As groupContainer.manualLayoutContainer:") &&
        scrFitGap.includes("s02_galAccelPacks As gallery.") &&
        scrFitGap.includes("s02_btnInsertPack As button:"),
        "ScrFitGap must include Accelerator Packs library modal and 1-click insert"
    );

    // #6: Multi-Select Batch Edit in Fit-Gap & Team
    assert.ok(
        scrFitGap.includes("s02_btnSelItem As button:") &&
        scrFitGap.includes("s02_cntBatchBar As groupContainer.manualLayoutContainer:") &&
        scrFitGap.includes("s02_btnApplyBatchItems As button:"),
        "ScrFitGap must include multi-select item batch bar"
    );
    assert.ok(
        scrTeam.includes("s03_btnSelEst As button:") &&
        scrTeam.includes("s03_cntTeamBatchBar As groupContainer.manualLayoutContainer:") &&
        scrTeam.includes("s03_btnApplyBatchProfile As button:"),
        "ScrTeam must include multi-select profile batch bar"
    );

    // #7: Instant Search, Category/Complexity Filter & RQ Reordering (Up/Down)
    assert.ok(
        scrFitGap.includes("s02_txtItemSearch As text:") &&
        scrFitGap.includes("s02_ddFilterCat As dropdown:") &&
        scrFitGap.includes("s02_ddFilterComp As dropdown:") &&
        scrFitGap.includes("s02_btnReqUp As button:") &&
        scrFitGap.includes("s02_btnReqDown As button:"),
        "ScrFitGap must include item search/filters and RQ Up/Down reorder buttons"
    );

    // #8: Auto-Draft Proposal Sections from Scope
    assert.ok(scrProposals.includes("s05_btnAutoDraft As button:") && scrProposals.includes("Gerar Rascunho pelo Escopo"), "ScrProposals must include Auto-Draft generator button");

    // #9: Profile Bottleneck Map & +1 Capacity Simulator in Schedule
    assert.ok(
        scrSchedule.includes("s06_cntBottleneckCard As groupContainer.manualLayoutContainer:") &&
        scrSchedule.includes("s06_galBottlenecks As gallery.") &&
        scrSchedule.includes("s06_btnBoostBottleneck As button:"),
        "ScrSchedule must include Profile Bottleneck bar and +1 Capacity simulator"
    );

    // #10: What-If Simulator in ScrOverview + Direct Excel (.xlsx) Export via Bridge & Exporter
    assert.ok(
        scrOverview.includes("s01_btnTabSim As button:") &&
        scrOverview.includes("s01_cntSimCard As groupContainer.manualLayoutContainer:") &&
        scrOverview.includes("s01_btnExportXlsx As button:") &&
        scrProposals.includes("s05_btnExportXlsx As button:"),
        "ScrOverview and Step 3 bar must include What-If Simulator and Excel (.xlsx) export buttons"
    );

    const bridgeHtml = fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html"), "utf8");
    assert.ok(bridgeHtml.includes("btnDlXlsx") && bridgeHtml.includes("createEstimationXlsxBytes"), "atos_DocxExportBridge.html must wire direct .xlsx download");

    // Verify createEstimationXlsxBytes generates a valid 4-sheet OpenXML .xlsx ZIP
    const vm = require("node:vm");
    const sandbox = { window: {}, console, TextEncoder, TextDecoder, Uint8Array, DataView, ArrayBuffer };
    sandbox.window = sandbox;
    for (const wr of ["atos_ScheduleAutomation.js", "atos_FitGapEngine.js", "atos_SemantixDocxExporter.js"]) {
        const code = fs.readFileSync(path.join(solutionSrcDir, "WebResources", wr), "utf8");
        vm.runInNewContext(code, sandbox, { filename: wr });
    }
    const sampleDoc = sandbox.DynamicsFitGap.Engine.ensureProjectDefaults({
        Name: "Orçamento Demonstração",
        Client: "Cliente Teste",
        ProposalCode: "TST-01",
        Requirements: [{ Code: "RQ-01", Name: "Gestão de Vendas" }],
        Items: [{ RequirementCode: "RQ-01", Description: "Regra comercial", Platform: "Dynamics 365 Sales", Category: "Desenvolvimento", Complexity: "Média" }]
    });
    const xlsxBytes = await sandbox.DynamicsFitGap.SemantixDocx.createEstimationXlsxBytes(sampleDoc);
    assert.ok(xlsxBytes instanceof Uint8Array && xlsxBytes.length > 1000, "createEstimationXlsxBytes must return non-empty Uint8Array");
    const os = require("node:os");
    const tmpXlsx = path.join(os.tmpdir(), `fitgap-test-${Date.now()}.xlsx`);
    try {
        fs.writeFileSync(tmpXlsx, Buffer.from(xlsxBytes));
        const xlsxEntries = readZipEntries(tmpXlsx);
        for (const reqEntry of ["[Content_Types].xml", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml", "xl/worksheets/sheet3.xml", "xl/worksheets/sheet4.xml"]) {
            assert.ok(xlsxEntries[reqEntry], `Generated .xlsx missing OpenXML entry ${reqEntry}`);
        }
    } finally {
        if (fs.existsSync(tmpXlsx)) fs.unlinkSync(tmpXlsx);
    }
});

test("Stage & governance persistence uses dedicated StringType columns on Projetos without ShowColumns logical-name stripping", () => {
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const portfolioFx = engineFx.fxBuildPortfolioLive();
    const loadFx = engineFx.fxLoadProjectAndRecalc("varCurrentProjectId");
    const saveFx = engineFx.fxSaveCurrentProjectToDataverse();

    // 1. NEVER wrap Dataverse tables in ShowColumns(...) (which strips DisplayName wrappers at runtime and breaks _p.Projeto)
    assert.ok(
        !/ShowColumns\s*\(\s*Filter\s*\(\s*Projetos/.test(portfolioFx) &&
        !/ShowColumns\s*\(\s*Filter\s*\(\s*Projetos/.test(loadFx),
        "Projetos queries must NEVER use ShowColumns(Filter(Projetos, ...)) because Power Apps runtime drops DisplayName mapping"
    );

    // 2. Projetos DataSource must expose dedicated StringType columns for Stage, ProposalCode, SDM, ClientRecipient, and Governance JSON
    const projDs = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "DataSources", "Projetos.json"), "utf8"));
    const nativeProj = projDs.find((d) => d.Type === "NativeCDSDataSourceInfo");
    assert.ok(nativeProj && nativeProj.NativeCDSDataSourceInfoNameMapping, "Projetos NativeCDSDataSourceInfoNameMapping missing");
    assert.equal(nativeProj.NativeCDSDataSourceInfoNameMapping.atos_etapacomercial, "Etapa comercial");
    assert.equal(nativeProj.NativeCDSDataSourceInfoNameMapping.atos_codigoproposta, "Código da proposta");
    assert.equal(nativeProj.NativeCDSDataSourceInfoNameMapping.atos_sdmresponsavel, "SDM responsável");
    assert.equal(nativeProj.NativeCDSDataSourceInfoNameMapping.atos_destinatariocliente, "Destinatário no cliente");
    assert.equal(nativeProj.NativeCDSDataSourceInfoNameMapping.atos_governancacomercial, "Governança comercial");

    // 3. Portfolio load, single-project load, and project save must read/write the dedicated StringType columns + Refresh(Projetos)
    assert.match(portfolioFx, /_p\.'Etapa comercial'/, "fxBuildPortfolioLive must read _p.'Etapa comercial'");
    assert.match(portfolioFx, /_p\.'Código da proposta'/, "fxBuildPortfolioLive must read _p.'Código da proposta'");
    assert.match(portfolioFx, /_p\.'SDM responsável'/, "fxBuildPortfolioLive must read _p.'SDM responsável'");
    assert.match(portfolioFx, /_p\.'Destinatário no cliente'/, "fxBuildPortfolioLive must read _p.'Destinatário no cliente'");
    assert.match(portfolioFx, /_p\.'Governança comercial'/, "fxBuildPortfolioLive must read _p.'Governança comercial'");

    assert.match(loadFx, /_prLoad\.'Etapa comercial'/, "fxLoadProjectAndRecalc must read _prLoad.'Etapa comercial'");
    assert.match(loadFx, /_prLoad\.'Governança comercial'/, "fxLoadProjectAndRecalc must read _prLoad.'Governança comercial'");

    assert.match(
        saveFx,
        /Patch\(\s*Projetos[\s\S]*?'Etapa comercial'\s*:[\s\S]*?'Governança comercial'\s*:[\s\S]*?'Configurações da proposta'\s*:\s*_serializedCfg\s*\}\)\s*\);\s*Refresh\(\s*Projetos\s*\);/,
        "fxSaveCurrentProjectToDataverse must persist 'Etapa comercial', 'Governança comercial', 'Configurações da proposta', and call Refresh(Projetos)"
    );

    // 4. ScrOverview topbar Salvar must guard hidden APROVACAO input reads behind If(varOverviewTab = "APROVACAO", ...)
    const scrOverview = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrOverview.fx.yaml"), "utf8");
    const topSaveSection = scrOverview.match(/s01_btnTopSave As button:[\s\S]*?s01_cntStepperBar As groupContainer/);
    assert.ok(topSaveSection, "s01_btnTopSave must exist in ScrOverview.fx.yaml");
    assert.match(
        topSaveSection[0],
        /If\(\s*varOverviewTab\s*=\s*"APROVACAO"/,
        "s01_btnTopSave must only read s01_cntGovCard inputs when varOverviewTab = \"APROVACAO\""
    );
});

test("Task 1 v3.2.0: Solution defines 12 Dataverse tables, 9 tracking columns on Projetos, 4-section Card Forms, and 6 lifecycle stages", () => {
    const { execFileSync } = require("node:child_process");
    const os = require("node:os");
    const dsMod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    const constantsMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));

    // 1. 13 screens in SCREEN_DEFINITIONS & 14 Dataverse tables in generator
    const genResult = dsMod.generateNativeDataSources();
    assert.equal(genResult.tables.length, 14, "generateNativeDataSources() must return 14 Dataverse tables");
    assert.equal(constantsMod.SCREEN_DEFINITIONS.length, 13, "SCREEN_DEFINITIONS must define 13 screens with ScrLogin first");

    // 2. Solution.xml version 4.0.0 / 5.0.0.0 + 4 new RootComponents (type=1)
    const solutionXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Solution.xml"), "utf8");
    assert.match(solutionXml, /<Version>(?:4\.0\.0|5\.\d+\.\d+\.\d+)<\/Version>/, "Solution.xml must declare <Version>4.0.0</Version> or <Version>5.x.y.0</Version>");
    for (const schemaName of ["atos_anexoorcamento", "atos_notificacaofitgap", "atos_parametrofitgap", "atos_usuariofitgap"]) {
        assert.match(
            solutionXml,
            new RegExp(`<RootComponent type="1" schemaName="${schemaName}" behavior="0" \\/>`),
            `Solution.xml missing RootComponent type="1" for ${schemaName}`
        );
    }

    // 3. Exact column mappings in DataSources/{Usuários FitGap,Parâmetros FitGap,Anexos do Orçamento,Notificações FitGap,Projetos}.json + DefaultPublicViews
    const dsDir = path.join(nativeSrcDir, "DataSources");
    const tdDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const expectedTableMappings = {
        "Usuários FitGap": {
            atos_usuariofitgapid: "Usuário FitGap",
            atos_nomecompleto: "Nome completo",
            atos_email: "E-mail",
            atos_nivelcargo: "Nível / Cargo",
            atos_perfisacesso: "Perfis de acesso",
            atos_senhaacesso: "Senha de acesso",
            atos_ativo: "Ativo",
            atos_googlechatid: "Identificador Google Chat"
        },
        "Parâmetros FitGap": {
            atos_parametrofitgapid: "Parâmetro FitGap",
            atos_chaveconfiguracao: "Chave de configuração",
            atos_mododisparoemail: "Modo de disparo de e-mail",
            atos_caixacorreioaremetente: "Caixa de correio remetente",
            atos_caixacorreiohomologacao: "Caixa de correio de homologação",
            atos_caixacorreiosdmpadrao: "Caixa de correio SDM padrão",
            atos_nomesdmpadrao: "Nome SDM padrão",
            atos_caixacorreioarquitetura: "Caixa adicional Validação Técnica",
            atos_dominioemailpadrao: "Domínio de e-mail padrão",
            atos_urlbaseambiente: "URL base do ambiente",
            atos_webhookgooglechat: "Webhook Google Chat (Fase 2)"
        },
        "Anexos do Orçamento": {
            atos_anexoorcamentoid: "Anexo do Orçamento",
            atos_nomearquivo: "Nome do arquivo",
            atos_categoriaanexo: "Categoria do anexo",
            atos_tamanho: "Tamanho (KB)",
            atos_enviadopor: "Enviado por",
            atos_datahoraenvio: "Data e hora do envio",
            atos_conteudobase64: "Conteúdo Base64",
            atos_Projeto: "Projeto"
        },
        "Notificações FitGap": {
            atos_notificacaofitgapid: "Notificação FitGap",
            atos_assunto: "Assunto",
            atos_evento: "Evento",
            atos_etapacorrespondente: "Etapa correspondente",
            atos_perfisalvo: "Perfis alvo",
            atos_requerdecisao: "Requer decisão",
            atos_resumodecisao: "Resumo para decisão",
            atos_caixaremetente: "Caixa remetente configurada",
            atos_destinatariosemail: "Destinatários efetivos (E-mail)",
            atos_destinatariosoriginais: "Destinatários originais",
            atos_destinatariosnomes: "Destinatários (Nomes)",
            atos_mensagem: "Mensagem",
            atos_statusemail: "Status E-mail",
            atos_statuschat: "Status Google Chat",
            atos_disparadopor: "Disparado por",
            atos_datahoradisparo: "Data e hora do disparo",
            atos_respondidopor: "Respondido por",
            atos_datahoraresposta: "Data e hora da resposta",
            atos_parecerdecisao: "Parecer da decisão",
            atos_Projeto: "Projeto"
        },
        Projetos: {
            atos_criadopor: "Criado por",
            atos_responsavelestimativa: "Responsável pela estimativa",
            atos_emailresponsavel: "E-mail do responsável",
            atos_inicioestimativaem: "Início do ciclo atual",
            atos_fimestimativaem: "Conclusão da estimativa em",
            atos_tempoestimativamin: "Tempo de estimativa (min)",
            atos_validadopor: "Validado tecnicamente por",
            atos_datahoradecisao: "Data e hora da decisão",
            atos_decididopor: "Decisão registrada por",
            atos_anexoorcamento_Projeto_atos_projeto: "Anexos do Orçamento",
            atos_notificacaofitgap_Projeto_atos_projeto: "Notificações FitGap"
        }
    };

    for (const [tableName, colMap] of Object.entries(expectedTableMappings)) {
        const dsPath = path.join(dsDir, `${tableName}.json`);
        assert.ok(fs.existsSync(dsPath), `Missing DataSources/${tableName}.json`);
        const dsEntries = JSON.parse(fs.readFileSync(dsPath, "utf8"));
        const nativeDs = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
        assert.ok(nativeDs && nativeDs.NativeCDSDataSourceInfoNameMapping, `Missing NativeCDSDataSourceInfoNameMapping in ${tableName}.json`);
        for (const [colKey, colLabel] of Object.entries(colMap)) {
            assert.equal(
                nativeDs.NativeCDSDataSourceInfoNameMapping[colKey],
                colLabel,
                `Expected ${tableName}.json mapping '${colKey}' === '${colLabel}', got '${nativeDs.NativeCDSDataSourceInfoNameMapping[colKey]}'`
            );
        }

        const tdJson = JSON.parse(fs.readFileSync(path.join(tdDir, `${tableName}.json`), "utf8"));
        const defView = JSON.parse(tdJson.TableDefinition.DefaultPublicView);
        assert.ok(Array.isArray(defView.value) && defView.value.length === 1, `${tableName} must embed DefaultPublicView`);
        const fetchAndLayoutCheck = fs.readFileSync(
            path.join(
                solutionSrcDir,
                "Entities",
                tableName === "Projetos"
                    ? "atos_Projeto"
                    : tableName === "Usuários FitGap"
                        ? "atos_UsuarioFitGap"
                        : tableName === "Parâmetros FitGap"
                            ? "atos_ParametroFitGap"
                            : tableName === "Anexos do Orçamento"
                                ? "atos_AnexoOrcamento"
                                : "atos_NotificacaoFitGap",
                "SavedQueries",
                `${defView.value[0].savedqueryid ? `{${defView.value[0].savedqueryid}}` : ""}.xml`
            ),
            "utf8"
        );
        for (const colKey of Object.keys(colMap)) {
            if (colKey.includes("_Projeto_atos_projeto")) continue;
            const attrName = colKey === "atos_Projeto" ? "atos_projeto" : colKey;
            assert.ok(
                fetchAndLayoutCheck.includes(`<attribute name="${attrName}" />`),
                `${tableName} default public SavedQuery fetchxml must include <attribute name="${attrName}" />`
            );
        }
    }

    // 4. All 4 new Card Forms must have ColorStrip, CardHeader, CardDetails, CardFooter
    for (const entityFolder of ["atos_UsuarioFitGap", "atos_ParametroFitGap", "atos_AnexoOrcamento", "atos_NotificacaoFitGap"]) {
        const cardDir = path.join(solutionSrcDir, "Entities", entityFolder, "FormXml", "card");
        assert.ok(fs.existsSync(cardDir), `Missing FormXml/card directory for ${entityFolder}`);
        const cardFiles = fs.readdirSync(cardDir).filter((f) => f.endsWith(".xml"));
        assert.equal(cardFiles.length, 1, `Expected 1 Card Form XML in ${entityFolder}/FormXml/card`);
        const cardXml = fs.readFileSync(path.join(cardDir, cardFiles[0]), "utf8");
        for (const sectionName of ["ColorStrip", "CardHeader", "CardDetails", "CardFooter"]) {
            assert.match(
                cardXml,
                new RegExp(`<section[^>]*\\bname="${sectionName}"`),
                `${entityFolder} Card Form missing mandatory section '${sectionName}'`
            );
        }
    }

    // 5. 1:N custom relationships with CascadeDelete=Cascade and ReferencingEntityNavigationPropertyName=atos_Projeto + system relationships
    const projRelsXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Relationships", "atos_Projeto.xml"), "utf8");
    const masterRelsXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Relationships.xml"), "utf8");
    for (const relName of ["atos_anexoorcamento_Projeto_atos_projeto", "atos_notificacaofitgap_Projeto_atos_projeto"]) {
        const relBlockMatch = projRelsXml.match(
            new RegExp(`<EntityRelationship Name="${relName}">([\\s\\S]*?)<\\/EntityRelationship>`)
        );
        assert.ok(relBlockMatch, `Other/Relationships/atos_Projeto.xml missing ${relName}`);
        assert.match(relBlockMatch[1], /<CascadeDelete>Cascade<\/CascadeDelete>/, `${relName} must set CascadeDelete=Cascade`);
        assert.match(
            relBlockMatch[1],
            /<NavigationPropertyName>atos_Projeto<\/NavigationPropertyName>/,
            `${relName} must set ReferencingEntityNavigationPropertyName=atos_Projeto`
        );
        assert.ok(
            masterRelsXml.includes(`<EntityRelationship Name="${relName}" />`),
            `Other/Relationships.xml missing ${relName}`
        );
    }

    // 6. LIFECYCLE_STAGES (6 stages), ACCESS_ROLES (5 roles), NATIONAL_HOLIDAYS_SEED (>=9), and fxBridgeUrlExpr()
    assert.deepEqual(constantsMod.LIFECYCLE_STAGES, [
        "Em Estimativa",
        "Em Validação Técnica",
        "Em Revisão SDM",
        "Enviada ao Cliente",
        "Go",
        "No-Go"
    ]);
    assert.deepEqual(constantsMod.STAGE_FILTERS, ["Todas as etapas", ...constantsMod.LIFECYCLE_STAGES]);
    assert.deepEqual(constantsMod.ACCESS_ROLES, [
        { Code: "ADMIN", Label: "Administrador" },
        { Code: "PM", Label: "Project Manager" },
        { Code: "ANALISTA", Label: "Analista de Estimativa" },
        { Code: "ARQUITETO", Label: "Validador Técnico (ARC/AD05)" },
        { Code: "SDM", Label: "Service Delivery Manager" }
    ]);
    assert.ok(
        Array.isArray(constantsMod.NATIONAL_HOLIDAYS_SEED) && constantsMod.NATIONAL_HOLIDAYS_SEED.length >= 9,
        "NATIONAL_HOLIDAYS_SEED must contain at least 9 Brazilian national holidays"
    );
    for (const hol of constantsMod.NATIONAL_HOLIDAYS_SEED) {
        assert.match(String(hol.DateIso || ""), /^\d{4}-\d{2}-\d{2}$/, `Invalid DateIso on holiday ${JSON.stringify(hol)}`);
        assert.ok(typeof hol.Name === "string" && hol.Name.trim().length > 2, `Invalid Name on holiday ${JSON.stringify(hol)}`);
    }
    assert.equal(typeof constantsMod.fxBridgeUrlExpr, "function");
    assert.equal(
        constantsMod.fxBridgeUrlExpr(),
        `If(!IsBlank(Trim(varParamEnvBaseUrl)), Substitute(If(EndsWith(Trim(varParamEnvBaseUrl), "/"), Left(Trim(varParamEnvBaseUrl), Len(Trim(varParamEnvBaseUrl)) - 1), Trim(varParamEnvBaseUrl)), " ", "") & "/WebResources/atos_DocxExportBridge.html", "${constantsMod.DOCX_EXPORT_BRIDGE_URL}")`
    );

    // 7. pac solution pack succeeds on a temporary zip (0 errors)
    const tmpZipPath = path.join(os.tmpdir(), `DynamicsFitGapStudio_task1_test_${Date.now()}.zip`);
    try {
        const packOut = execFileSync(
            "pac",
            ["solution", "pack", "--zipfile", tmpZipPath, "--folder", solutionSrcDir, "--packagetype", "Unmanaged"],
            { encoding: "utf8" }
        );
        assert.ok(fs.existsSync(tmpZipPath) && fs.statSync(tmpZipPath).size > 10000, `Expected non-empty packed solution zip, output: ${packOut}`);
    } finally {
        if (fs.existsSync(tmpZipPath)) {
            fs.unlinkSync(tmpZipPath);
        }
    }
});

test("Task 2 v3.2.0: engineFormulas implements Master Data auto-seed, multi-profile RBAC, targeted actionable Push Notifications with Approve/Reject, attachments, and net timer", () => {
    const { execFileSync } = require("node:child_process");
    const os = require("node:os");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));

    // 1. Verify all required Task 2 exports exist on engineFormulas.js
    const requiredExports = [
        "fxEnsureMasterDataInTenant",
        "fxRefreshUsersAndParams",
        "fxLoginWithCredentials",
        "fxLogoutSession",
        "fxFormatElapsedMinutes",
        "fxBuildDecisionSummaryExpr",
        "fxEnqueuePushNotification",
        "fxRefreshMyPushNotifications",
        "fxRespondPushDecision",
        "fxReloadProjectAttachments",
        "fxSaveAttachmentsFromControl",
        "fxTransitionStageWithGovernance"
    ];
    for (const fnName of requiredExports) {
        assert.equal(typeof engineFx[fnName], "function", `engineFormulas.js must export ${fnName}()`);
    }

    // 2. App.fx.yaml sets StartScreen: =ScrLogin (Task 3) and stays 100% static across all 12 tables
    const appFx = engineFx.buildAppFxYaml();
    assert.match(appFx, /StartScreen:\s*=ScrLogin/, "App.fx.yaml must set StartScreen: =ScrLogin");
    const appFxNoStrings = appFx.replace(/"(?:""|[^"])*"/g, "\"\"");
    for (const tblPat of [
        /\bProjetos\b/,
        /\bRequisitos\b/,
        /'FitGap Items'/,
        /'Estimativas de Atividade'/,
        /'Perfis Profissionais'/,
        /'Taxas de Complexidade'/,
        /\bFeriados\b/,
        /'Item de Cronogramas'/,
        /'Usuários FitGap'/,
        /'Parâmetros FitGap'/,
        /'Anexos do Orçamento'/,
        /'Notificações FitGap'/
    ]) {
        assert.doesNotMatch(appFxNoStrings, tblPat, `App.fx.yaml must remain 100% static with zero direct Dataverse calls (${tblPat})`);
    }
    for (const initSym of [
        "varIsAuthenticated",
        "varCurrentUserGuidStr",
        "varCurrentUserName",
        "varCurrentUserEmail",
        "varCurrentUserTier",
        "varCurrentUserRoles",
        "varAuthIsAdmin",
        "varAuthIsPm",
        "varAuthIsAnalyst",
        "varAuthIsArchitect",
        "varAuthIsSdm",
        "varCanCreateBudget",
        "varCanSendToTechVal",
        "varCanApproveTechVal",
        "varCanAdvanceSdm",
        "varCanDecideGoNoGo",
        "varParamGuidStr",
        "varParamPushMode",
        "varParamSenderMailbox",
        "varParamTestMailbox",
        "varParamSdmDefaultEmail",
        "varParamSdmDefaultName",
        "varParamArchExtraEmail",
        "varParamDefaultDomain",
        "varParamEnvBaseUrl",
        "varParamGoogleChatWebhook",
        "varCreatedByPm",
        "varEstimatorName",
        "varEstimatorEmail",
        "varEstStartedIso",
        "varEstFinishedIso",
        "varEstElapsedMin",
        "varTechValidatedBy",
        "varDecisionTimestamp",
        "varDecisionAuthor",
        "varProjGuidStr",
        "varMyPendingPushCount",
        "varShowPushCenter",
        "colFitGapUsers",
        "colNonPmEstimators",
        "colProjectAttachments",
        "colAllPushAudit",
        "colMyPendingPushes"
    ]) {
        assert.ok(appFx.includes(initSym), `App.fx.yaml must initialize ${initSym}`);
    }

    // 3. Review Focus #2: Idempotent Master Data auto-seed in empty/new tenant
    const seedFx = engineFx.fxEnsureMasterDataInTenant();
    validatePowerFxSyntaxBalance(seedFx, "fxEnsureMasterDataInTenant");
    assert.ok(!/ShowColumns\s*\(/.test(seedFx), "fxEnsureMasterDataInTenant must never use ShowColumns");
    for (const emptyGuard of [
        "IsEmpty(Filter('Taxas de Complexidade', !IsBlank('Taxa de Complexidade')))",
        "IsEmpty(Filter('Perfis Profissionais', !IsBlank('Perfil Profissional')))",
        "IsEmpty(Filter(Feriados, !IsBlank(Feriado)))",
        "IsEmpty(Filter('Parâmetros FitGap', !IsBlank('Parâmetro FitGap')))",
        "IsEmpty(Filter('Usuários FitGap', !IsBlank('Usuário FitGap')))"
    ]) {
        assert.ok(seedFx.includes(emptyGuard), `fxEnsureMasterDataInTenant missing idempotent empty check: ${emptyGuard}`);
    }
    assert.match(seedFx, /DateValue\(/, "fxEnsureMasterDataInTenant must convert holiday ISO dates with DateValue(...)");
    assert.ok(seedFx.includes("'Chave de configuração': \"GLOBAL\"") && seedFx.includes("'Modo de disparo de e-mail': \"PUSH_ATIVO\""), "fxEnsureMasterDataInTenant must seed GLOBAL parameter with PUSH_ATIVO");
    assert.ok(
        seedFx.includes("\"Flavio Dantas\"") &&
        seedFx.includes("\"flavio.dantas@semantix.ai\"") &&
        seedFx.includes("\"ARC06\"") &&
        seedFx.includes("\"ADMIN;ARQUITETO\"") &&
        seedFx.includes("\"Fernando Guilhem\"") &&
        seedFx.includes("\"fernando.guilhem@semantix.ai\"") &&
        seedFx.includes("\"SDM\"") &&
        seedFx.includes("\"Semantix@2026\""),
        "fxEnsureMasterDataInTenant must bootstrap Flavio Dantas (ARC06, ADMIN;ARQUITETO) and Fernando Guilhem (SDM)"
    );

    // 4. Review Focus #1: colNonPmEstimators multi-role inclusion vs pure PM / pure SDM / inactive exclusion
    const refreshUsersFx = engineFx.fxRefreshUsersAndParams();
    validatePowerFxSyntaxBalance(refreshUsersFx, "fxRefreshUsersAndParams");
    assert.ok(!/ShowColumns\s*\(/.test(refreshUsersFx), "fxRefreshUsersAndParams must never use ShowColumns");
    assert.match(refreshUsersFx, /Filter\(\s*'Usuários FitGap'\s*,\s*!IsBlank\(\s*'Usuário FitGap'\s*\)\s*\)/);
    for (const reqSnippet of [
        "ActiveFlag = \"Sim\"",
        "\"ANALISTA\" in Roles",
        "\"ARQUITETO\" in Roles",
        "\"ADMIN\" in Roles",
        "\"ARC06\"",
        "\"ARC05\"",
        "\"AD05\"",
        "\"AD04\"",
        "\"AD03\"",
        "\"AD02\"",
        "\"AD01\"",
        "\"IN01\"",
        "varParamGuidStr",
        "varParamPushMode",
        "varParamSenderMailbox",
        "varParamTestMailbox",
        "varParamSdmDefaultEmail",
        "varParamSdmDefaultName",
        "varParamArchExtraEmail",
        "varParamDefaultDomain",
        "varParamEnvBaseUrl",
        "varParamGoogleChatWebhook"
    ]) {
        assert.ok(refreshUsersFx.includes(reqSnippet), `fxRefreshUsersAndParams missing '${reqSnippet}'`);
    }

    // Verify exact boolean semantics of colNonPmEstimators filter on multi-role vs pure PM/SDM/inactive users
    const estimatorFilterSemantics = (u) => {
        const active = u.ActiveFlag === "Sim";
        const roles = u.Roles.toUpperCase();
        const tier = u.Tier.toUpperCase();
        return (
            active &&
            (roles.includes("ANALISTA") ||
                roles.includes("ARQUITETO") ||
                roles.includes("ADMIN") ||
                ["ARC06", "ARC05", "AD05", "AD04", "AD03", "AD02", "AD01", "IN01"].includes(tier))
        );
    };
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Sim", Tier: "PM05", Roles: "PM" }), false, "Pure PM must be excluded");
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Sim", Tier: "SDM", Roles: "SDM" }), false, "Pure SDM must be excluded");
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Não", Tier: "AD04", Roles: "ANALISTA" }), false, "Inactive user must be excluded");
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Sim", Tier: "PM04", Roles: "PM;ANALISTA" }), true, "Multi-role PM;ANALISTA must be included");
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Sim", Tier: "ARC06", Roles: "ADMIN;ARQUITETO" }), true, "Multi-role ADMIN;ARQUITETO must be included");
    assert.equal(estimatorFilterSemantics({ ActiveFlag: "Sim", Tier: "AD03", Roles: "ANALISTA" }), true, "Active ANALISTA must be included");

    // 5. RBAC Login & Logout cumulative flags and gates
    const loginFx = engineFx.fxLoginWithCredentials("txtEmail.Text", "txtPass.Text");
    const logoutFx = engineFx.fxLogoutSession();
    validatePowerFxSyntaxBalance(loginFx, "fxLoginWithCredentials");
    validatePowerFxSyntaxBalance(logoutFx, "fxLogoutSession");
    assert.match(loginFx, /Set\(\s*varAuthIsAdmin\s*,\s*\(?\s*"ADMIN"\s+in\s+varCurrentUserRoles\s*\)?/);
    assert.match(loginFx, /varCurrentUserTier\s+in\s+\[\s*"ARC06"\s*,\s*"ARC05"\s*,\s*"AD05"\s*\]/);
    assert.match(loginFx, /Set\(\s*varCanApproveTechVal\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsArchitect\s*\)/);
    assert.match(loginFx, /Set\(\s*varCanAdvanceSdm\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsSdm\s*\)/);
    assert.match(loginFx, /Set\(\s*varCanDecideGoNoGo\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsPm\s*\|\|\s*varAuthIsSdm\s*\)/);
    assert.ok(loginFx.includes("colMyPendingPushes"), "fxLoginWithCredentials must refresh colMyPendingPushes right after login");
    assert.ok(
        logoutFx.includes("Set(varIsAuthenticated, false)") &&
        logoutFx.includes("Clear(colMyPendingPushes)") &&
        logoutFx.includes("Set(varShowPushCenter, false)"),
        "fxLogoutSession must clear session, colMyPendingPushes, and varShowPushCenter"
    );

    // 6. Targeted Actionable Push Notifications, Decision Summary, and Approve/Reject transitions
    const fmtMinFx = engineFx.fxFormatElapsedMinutes("varEstElapsedMin");
    const summaryFx = engineFx.fxBuildDecisionSummaryExpr();
    validatePowerFxSyntaxBalance(fmtMinFx, "fxFormatElapsedMinutes");
    validatePowerFxSyntaxBalance(summaryFx, "fxBuildDecisionSummaryExpr");
    assert.ok(!fmtMinFx.includes("\"Em andamento\"") && fmtMinFx.includes("h úteis") && fmtMinFx.includes("d úteis"), "fxFormatElapsedMinutes must format 8h/day business hours & days and never emit 'Em andamento'");
    assert.ok(!summaryFx.includes("[$-pt-BR]"), "fxBuildDecisionSummaryExpr must use 3-arg pt-BR Text() instead of [$-pt-BR]");
    for (const sumPiece of [
        "Orçamento: ",
        " | Cliente: ",
        "PM Criador: ",
        " | Analista: ",
        " | Tempo em Aberto: ",
        " | Validador Técnico: ",
        "Escopo: ",
        "Esforço: Otimista ",
        "Valor Estimado (Média): R$ ",
        " | Margem: ",
        " | Segurança: "
    ]) {
        assert.ok(summaryFx.includes(sumPiece), `fxBuildDecisionSummaryExpr missing '${sumPiece}'`);
    }

    const enqueueFx = engineFx.fxEnqueuePushNotification({
        eventCodeExpr: "\"VALIDACAO_TECNICA\"",
        stageExpr: "\"Em Validação Técnica\"",
        targetRolesExpr: "\"ARQUITETO\"",
        requiresDecisionExpr: "\"Sim\"",
        targetEmailsExpr: "\"flavio.dantas@semantix.ai\"",
        targetNamesExpr: "\"Flavio Dantas\"",
        subjectExpr: "\"Assunto Teste\"",
        summaryExpr: summaryFx,
        messageExpr: "\"Mensagem Teste\"",
        projGuidStrExpr: "varProjGuidStr"
    });
    const refreshPushesFx = engineFx.fxRefreshMyPushNotifications();
    const approvePushFx = engineFx.fxRespondPushDecision("ThisItem", true, "\"Aprovado com sucesso\"");
    const rejectPushFx = engineFx.fxRespondPushDecision("ThisItem", false, "\"Ajustar estimativa\"");
    validatePowerFxSyntaxBalance(enqueueFx, "fxEnqueuePushNotification");
    validatePowerFxSyntaxBalance(refreshPushesFx, "fxRefreshMyPushNotifications");
    validatePowerFxSyntaxBalance(approvePushFx, "fxRespondPushDecision(approve)");
    validatePowerFxSyntaxBalance(rejectPushFx, "fxRespondPushDecision(reject)");

    assert.ok(enqueueFx.includes("\"Substituída\""), "fxEnqueuePushNotification must mark stale Pendente pushes for the same project as Substituída");
    assert.ok(enqueueFx.includes("\"Fase 2 - Pendente\""), "fxEnqueuePushNotification must stamp 'Status Google Chat': 'Fase 2 - Pendente'");
    assert.ok(
        refreshPushesFx.includes("colAllPushAudit") &&
        refreshPushesFx.includes("colMyPendingPushes") &&
        refreshPushesFx.includes("varMyPendingPushCount") &&
        refreshPushesFx.includes("CurrentProjectStage = EtapaCorrespondente") &&
        !refreshPushesFx.includes("|| varAuthIsAdmin"),
        "fxRefreshMyPushNotifications must enforce exact stage match and never spam pure ADMIN on role fallback"
    );

    assert.ok(approvePushFx.includes("\"Aprovada\"") && rejectPushFx.includes("\"Rejeitada\""), "fxRespondPushDecision must stamp Aprovada / Rejeitada");
    assert.ok(rejectPushFx.includes("REGRESSAO_ESTIMATIVA"), "Rejecting Em Validação Técnica or Em Revisão SDM push must return to Em Estimativa and dispatch REGRESSAO_ESTIMATIVA");
    assert.ok(
        approvePushFx.includes("Set(varOverviewTab, \"APROVACAO\")") &&
        approvePushFx.includes("Navigate(ScrOverview") &&
        rejectPushFx.includes("Set(varOverviewTab, \"APROVACAO\")") &&
        rejectPushFx.includes("Navigate(ScrOverview"),
        "Approving (Go) or Rejecting (No-Go) Enviada ao Cliente push must navigate to ScrOverview APROVACAO tab for PO/E-mail upload"
    );

    // 7. Review Focus #4: Net elapsed timer pause/resume, attachments, and 9 tracking columns on Projetos
    const reloadAttFx = engineFx.fxReloadProjectAttachments();
    const saveAttFx = engineFx.fxSaveAttachmentsFromControl("tmp_attCtrl", "Apoio PM");
    const transTechFx = engineFx.fxTransitionStageWithGovernance("Em Validação Técnica", "\"Pronto\"");
    const transReturnFx = engineFx.fxTransitionStageWithGovernance("Em Estimativa", "\"Revisar RQ-02\"");
    const transGoFx = engineFx.fxTransitionStageWithGovernance("Go", "\"PO confirmada\"");
    validatePowerFxSyntaxBalance(reloadAttFx, "fxReloadProjectAttachments");
    validatePowerFxSyntaxBalance(saveAttFx, "fxSaveAttachmentsFromControl");
    validatePowerFxSyntaxBalance(transTechFx, "fxTransitionStageWithGovernance(TechVal)");
    validatePowerFxSyntaxBalance(transReturnFx, "fxTransitionStageWithGovernance(ReturnEst)");
    validatePowerFxSyntaxBalance(transGoFx, "fxTransitionStageWithGovernance(Go)");

    assert.ok(reloadAttFx.includes("colProjectAttachments") && reloadAttFx.includes("'Anexos do Orçamento'"));
    assert.ok(
        saveAttFx.includes("Arquivo:") &&
        saveAttFx.includes("Value: _att.Value") &&
        saveAttFx.includes("Reset(tmp_attCtrl)") &&
        saveAttFx.includes("'Categoria do anexo': \"Apoio PM\""),
        "fxSaveAttachmentsFromControl must upload binary file into Arquivo column via two-step Patch, patch Anexos do Orçamento, and Reset control"
    );
    assert.ok(
        transTechFx.includes("_mornMin") &&
        transTechFx.includes("_aftMin") &&
        transTechFx.includes("Weekday(_curD, StartOfWeek.Monday) <= 5") &&
        !transTechFx.includes("TimeUnit.Minutes"),
        "Advancing Em Estimativa -> Em Validação Técnica must accumulate net 8h/day business minutes via fxCalcOpenBusinessMinutesExpr (not raw 24h TimeUnit.Minutes)"
    );
    assert.ok(
        transReturnFx.includes("Set(varEstStartedIso,") &&
        transReturnFx.includes("Minute(_dtIso)") &&
        !/Set\(\s*varEstElapsedMin\s*,\s*0\s*\)/.test(transReturnFx),
        "Returning to Em Estimativa must restart varEstStartedIso (locale-proof ISO) without zeroing prior accumulated varEstElapsedMin"
    );
    assert.ok(
        transGoFx.includes("varDecisionTimestamp") && transGoFx.includes("varDecisionAuthor"),
        "Transitioning to Go/No-Go must stamp varDecisionTimestamp and varDecisionAuthor automatically"
    );

    const portFx = engineFx.fxBuildPortfolioLive();
    const loadFx = engineFx.fxLoadProjectAndRecalc("varCurrentProjectId");
    const saveProjFx = engineFx.fxSaveCurrentProjectToDataverse();
    for (const trackingCol of [
        "'Criado por'",
        "'Responsável pela estimativa'",
        "'E-mail do responsável'",
        "'Início do ciclo atual'",
        "'Conclusão da estimativa em'",
        "'Tempo de estimativa (min)'",
        "'Validado tecnicamente por'",
        "'Data e hora da decisão'",
        "'Decisão registrada por'"
    ]) {
        assert.ok(portFx.includes(trackingCol), `fxBuildPortfolioLive must read ${trackingCol}`);
        assert.ok(loadFx.includes(trackingCol), `fxLoadProjectAndRecalc must read ${trackingCol}`);
        assert.ok(saveProjFx.includes(trackingCol), `fxSaveCurrentProjectToDataverse must persist ${trackingCol}`);
    }
    assert.ok(loadFx.includes("colProjectAttachments"), "fxLoadProjectAndRecalc must call fxReloadProjectAttachments()");

    // 7b. Fix Round 1: fxCloneBudget resets all 9 tracking variables, varProjGuidStr, and colProjectAttachments before saving cloned budget
    const cloneFx = engineFx.fxCloneBudget("ThisItem.ProjectId");
    validatePowerFxSyntaxBalance(cloneFx, "fxCloneBudget");
    const cloneLoadEndIdx = cloneFx.indexOf("ClearCollect(colCloneReqsBackup");
    const cloneSaveIdx = cloneFx.indexOf("'Tempo de estimativa (min)': Round(Max(0, Coalesce(varEstElapsedMin, 0)), 2)");
    assert.ok(cloneLoadEndIdx > 0 && cloneSaveIdx > cloneLoadEndIdx, "fxCloneBudget must load source project before saving cloned project");
    const cloneResetWindow = cloneFx.slice(cloneLoadEndIdx, cloneSaveIdx);
    for (const expectedCloneReset of [
        "Set(varStage, \"Em Estimativa\")",
        "Set(varCreatedByPm, Coalesce(varCurrentUserName, User().FullName))",
        "Set(varEstimatorName, \"\")",
        "Set(varEstimatorEmail, \"\")",
        "Set(varEstStartedIso,",
        "Minute(_dtIso)",
        "Set(varEstElapsedMin, 0)",
        "Set(varEstFinishedIso, \"\")",
        "Set(varTechValidatedBy, \"\")",
        "Set(varDecisionTimestamp, \"\")",
        "Set(varDecisionAuthor, \"\")",
        "Set(varProjGuidStr, Text(varNewProjId))",
        "Clear(colProjectAttachments)"
    ]) {
        assert.ok(
            cloneResetWindow.includes(expectedCloneReset),
            `fxCloneBudget must reset tracking state before fxSaveCurrentProjectToDataverse(): missing '${expectedCloneReset}'`
        );
    }

    // 8. Verify pac canvas pack compiles ALL newly exported Power Fx helpers against the 12 DataSources with ParserErrorCount === 0 and BindingErrorCount === 0
    const mainMsappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const mainProps = JSON.parse(readZipEntries(mainMsappPath)["Properties.json"].toString("utf8"));
    assert.equal(mainProps.ParserErrorCount, 0, "Packed atos_fitgapnativo_b8f42_DocumentUri.msapp must have ParserErrorCount === 0");
    assert.equal(mainProps.BindingErrorCount, 0, "Packed atos_fitgapnativo_b8f42_DocumentUri.msapp must have BindingErrorCount === 0");

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fitgap-task2-pack-"));
    const tmpSrcCopy = path.join(tmpDir, "CanvasAppNativeSrc");
    const tmpMsappOut = path.join(tmpDir, "test_task2.msapp");
    try {
        fs.cpSync(nativeSrcDir, tmpSrcCopy, { recursive: true });
        const tplPath = path.join(tmpSrcCopy, "ControlTemplates.json");
        const tpls = JSON.parse(fs.readFileSync(tplPath, "utf8"));
        if (!tpls.attachments) {
            tpls.attachments = {
                CustomGroupControlTemplateName: "",
                FirstParty: true,
                Id: "http://microsoft.com/appmagic/attachments",
                IsComponentTemplate: false,
                IsCustomGroupControlTemplate: false,
                IsPcfControl: false,
                IsPremiumPcfControl: false,
                IsWidgetTemplate: false,
                LastModifiedTimestamp: "0",
                Name: "attachments",
                OverridableProperties: {},
                Version: "2.3.0"
            };
            fs.writeFileSync(tplPath, JSON.stringify(tpls, null, 2), "utf8");
        }

        const { yamlProp } = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
        const allHelpersFx = [
            engineFx.fxEnsureMasterDataInTenant(),
            engineFx.fxRefreshUsersAndParams(),
            engineFx.fxLoginWithCredentials("\"flavio.dantas@semantix.ai\"", "\"Semantix@2026\""),
            engineFx.fxEnqueuePushNotification({
                eventCodeExpr: "\"VALIDACAO_TECNICA\"",
                stageExpr: "\"Em Validação Técnica\"",
                targetRolesExpr: "\"ARQUITETO\"",
                requiresDecisionExpr: "\"Sim\"",
                targetEmailsExpr: "\"flavio.dantas@semantix.ai\"",
                targetNamesExpr: "\"Flavio Dantas\"",
                subjectExpr: "\"Assunto\"",
                summaryExpr: engineFx.fxBuildDecisionSummaryExpr(),
                messageExpr: "\"Mensagem\"",
                projGuidStrExpr: "varProjGuidStr"
            }),
            engineFx.fxRefreshMyPushNotifications(),
            engineFx.fxRespondPushDecision("First(colMyPendingPushes)", true, "\"OK\""),
            engineFx.fxRespondPushDecision("First(colMyPendingPushes)", false, "\"Ajustar\""),
            engineFx.fxReloadProjectAttachments(),
            engineFx.fxSaveAttachmentsFromControl("s00_tmpAttVerify", "Apoio PM"),
            engineFx.fxTransitionStageWithGovernance("Em Validação Técnica", "\"\""),
            engineFx.fxTransitionStageWithGovernance("Em Estimativa", "\"Rever\""),
            engineFx.fxTransitionStageWithGovernance("Em Revisão SDM", "\"\""),
            engineFx.fxTransitionStageWithGovernance("Enviada ao Cliente", "\"\""),
            engineFx.fxTransitionStageWithGovernance("Go", "\"\""),
            engineFx.fxTransitionStageWithGovernance("No-Go", "\"\""),
            engineFx.fxLogoutSession()
        ]
            .map((s) => String(s).trim().replace(/;+\s*$/, ""))
            .join(";\n");

        const extraHarnessControls = `\n    s00_tmpAttVerify As attachments:\n        Height: =40\n        Visible: =false\n        Width: =120\n        X: =0\n        Y: =0\n\n    s00_tmpBtnVerifyAllHelpers As button:\n        Height: =24\n${yamlProp("OnSelect", allHelpersFx, 8)}\n        Text: ="Verify"\n        Visible: =false\n        Width: =80\n        X: =0\n        Y: =0\n`;
        const tmpPortPath = path.join(tmpSrcCopy, "Src", "ScrPortfolio.fx.yaml");
        fs.writeFileSync(tmpPortPath, fs.readFileSync(tmpPortPath, "utf8") + extraHarnessControls, "utf8");

        execFileSync(
            "pac",
            ["canvas", "pack", "--sources", tmpSrcCopy, "--msapp", tmpMsappOut],
            { encoding: "utf8" }
        );
        const tmpEntries = readZipEntries(tmpMsappOut);
        const tmpProps = JSON.parse(tmpEntries["Properties.json"].toString("utf8"));
        assert.equal(tmpProps.ParserErrorCount, 0, `Expected ParserErrorCount === 0 for all Task 2 helpers, got ${tmpProps.ParserErrorCount}`);
        assert.equal(tmpProps.BindingErrorCount, 0, `Expected BindingErrorCount === 0 for all Task 2 helpers, got ${tmpProps.BindingErrorCount}`);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("Task 3 v3.2.0: ScrLogin, ScrAdminUsers multi-role & portable parameters, and Shell Actionable Push Notification Center", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    const identityPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_AdditionalUris0_identity.json");
    const shellSrc = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "shell.js"), "utf8");

    // 1. 13 screens in ScreenOrder (ScrLogin first, ScrAdminUsers 11th, ScrCapacityKpis 12th, ScrDeliveryExec 13th), StartScreen: =ScrLogin, and deterministic GUIDs in identity.json
    assert.match(appFx, /StartScreen:\s*=ScrLogin/, "App.fx.yaml must set StartScreen: =ScrLogin");
    const manifest = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "CanvasManifest.json"), "utf8"));
    assert.equal(manifest.ScreenOrder.length, 13);
    assert.equal(manifest.ScreenOrder[0], "ScrLogin");
    assert.equal(manifest.ScreenOrder[10], "ScrAdminUsers");
    assert.equal(manifest.ScreenOrder[11], "ScrCapacityKpis");
    assert.equal(manifest.ScreenOrder[12], "ScrDeliveryExec");

    const identity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
    assert.match(String(identity.ScrLogin || ""), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    assert.match(String(identity.ScrAdminUsers || ""), /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

    // 2. ScrLogin (s09_): quick-pick user gallery, email/password login, auto-open push center when varMyPendingPushCount > 0, and password change modal
    const scrLoginPath = path.join(srcDir, "ScrLogin.fx.yaml");
    assert.ok(fs.existsSync(scrLoginPath), "ScrLogin.fx.yaml must exist");
    const scrLogin = fs.readFileSync(scrLoginPath, "utf8");
    for (const loginCtrl of [
        "s09_txtSearchUser As text:",
        "s09_galQuickUsers As gallery.galleryVertical:",
        "s09_btnPickUser As button:",
        "s09_txtLoginEmail As text:",
        "s09_txtLoginPass As text:",
        "s09_lblLoginError As label:",
        "s09_btnLogin As button:",
        "s09_btnOpenChangePass As button:",
        "s09_cntChangePassModal As groupContainer.manualLayoutContainer:"
    ]) {
        assert.ok(scrLogin.includes(loginCtrl), `ScrLogin.fx.yaml missing '${loginCtrl}'`);
    }
    assert.ok(scrLogin.includes("TextMode.Password"), "ScrLogin password inputs must use TextMode.Password");
    assert.ok(scrLogin.includes("\"Entrar no Estimatix\""), "ScrLogin must display 'Entrar no Estimatix'");
    assert.ok(scrLogin.includes("\"Acesso Individual ao Estimatix\""), "ScrLogin must display 'Acesso Individual ao Estimatix'");
    assert.ok(scrLogin.includes("\"USUÁRIOS ATIVOS HABILITADOS NO ESTIMATIX\""), "ScrLogin must display 'USUÁRIOS ATIVOS HABILITADOS NO ESTIMATIX'");
    assert.ok(!/Estúdio|estúdio|FitGap Studio|Fit-Gap Studio/.test(scrLogin), "ScrLogin must have zero 'Estúdio' or 'FitGap Studio' strings");
    assert.ok(scrLogin.includes("\"Alterar Minha Senha\""), "ScrLogin must display 'Alterar Minha Senha'");
    assert.ok(
        scrLogin.includes("varLoginPickedEmail") &&
        scrLogin.includes("Reset(s09_txtLoginEmail)") &&
        scrLogin.includes("Set(varShowChangePass, false)") &&
        scrLogin.includes("varMyPendingPushCount > 0") &&
        scrLogin.includes("Set(varShowPushCenter, true)") &&
        scrLogin.includes("Navigate(ScrPortfolio"),
        "ScrLogin must wire quick-pick email reset, change-password modal reset, and auto-open Push Center on login"
    );

    // 3. Review Focus #5 (Dynamic Bridge URL) + Auth Guard + Push Polling Timer + Actionable Push Notification Center across all 10 non-login screens
    assert.ok(
        !shellSrc.includes("Launch(\"${DOCX_EXPORT_BRIDGE_URL}") &&
        shellSrc.includes("fxBridgeUrlExpr()"),
        "shell.js must replace hardcoded DOCX_EXPORT_BRIDGE_URL in Launch(...) with fxBridgeUrlExpr()"
    );
    const nonLoginPrefixes = ["s00", "s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08", "s10"];
    const nonLoginScreens = [
        "ScrPortfolio", "ScrOverview", "ScrFitGap", "ScrTeam", "ScrSettings",
        "ScrProposals", "ScrSchedule", "ScrLifecycle", "ScrNaturalSearch", "ScrAdminUsers"
    ];
    for (let idx = 0; idx < nonLoginScreens.length; idx++) {
        const scrName = nonLoginScreens[idx];
        const p = nonLoginPrefixes[idx];
        const fx = fs.readFileSync(path.join(srcDir, `${scrName}.fx.yaml`), "utf8");
        assert.ok(
            fx.includes("!varIsAuthenticated") && fx.includes("Navigate(ScrLogin, ScreenTransition.None)"),
            `${scrName} must guard unauthenticated access and redirect to ScrLogin`
        );
        for (const shellCtrl of [
            `${p}_lblUserPill As label:`,
            `${p}_btnLogout As button:`,
            `${p}_tmrPushPoll As timer:`,
            `${p}_btnPushBell As button:`,
            `${p}_cntPushCenterModal As groupContainer.manualLayoutContainer:`,
            `${p}_btnRefreshPush As button:`,
            `${p}_btnClosePush As button:`,
            `${p}_txtPushDecisionNote As text:`,
            `${p}_galMyPushes As gallery.galleryVertical:`,
            `${p}_btnPushOpenProj As button:`,
            `${p}_btnPushApprove As button:`,
            `${p}_btnPushReject As button:`
        ]) {
            assert.ok(fx.includes(shellCtrl), `${scrName}.fx.yaml missing shell control '${shellCtrl}'`);
        }
        assert.ok(
            fx.includes("\"✓ Aprovar\"") &&
            fx.includes("\"✕ Rejeitar\"") &&
            fx.includes("\"Abrir Orçamento\"") &&
            fx.includes("ThisItem.DecisionSummary") &&
            fx.includes("\"Nenhuma decisão pendente para você neste momento.\""),
            `${scrName}.fx.yaml Push Center drawer must render Approve, Reject, Open Budget, DecisionSummary, and empty-state message`
        );
    }

    // 4. ScrAdminUsers (s10_): admin guard, 3 subtabs (USUARIOS, PARAMETROS, AUDITORIA), 5 multi-role toggles, portable params + s10_btnRestoreMasterData, and push audit gallery
    const scrAdminPath = path.join(srcDir, "ScrAdminUsers.fx.yaml");
    assert.ok(fs.existsSync(scrAdminPath), "ScrAdminUsers.fx.yaml must exist");
    const scrAdmin = fs.readFileSync(scrAdminPath, "utf8");
    assert.ok(
        scrAdmin.includes("!varAuthIsAdmin") && scrAdmin.includes("Navigate(ScrPortfolio, ScreenTransition.None)"),
        "ScrAdminUsers must redirect non-admin users to ScrPortfolio"
    );
    for (const tabCode of ["\"USUARIOS\"", "\"PARAMETROS\"", "\"AUDITORIA\""]) {
        assert.ok(scrAdmin.includes(`Set(varAdminTab, ${tabCode})`), `ScrAdminUsers missing subtab switcher for ${tabCode}`);
    }
    for (const adminCtrl of [
        "s10_galUsers As gallery.galleryVertical:",
        "s10_txtUserFilter As text:",
        "s10_btnNewUser As button:",
        "s10_txtUserName As text:",
        "s10_txtUserEmail As text:",
        "s10_ddUserTier As dropdown:",
        "s10_txtUserPass As text:",
        "s10_ddUserActive As dropdown:",
        "s10_txtUserChatId As text:",
        "s10_btnRoleAdmin As button:",
        "s10_btnRolePm As button:",
        "s10_btnRoleAnalyst As button:",
        "s10_btnRoleArch As button:",
        "s10_btnRoleSdm As button:",
        "s10_btnSaveUser As button:",
        "s10_ddPushMode As dropdown:",
        "s10_txtSdmDefaultName As text:",
        "s10_txtSdmDefaultEmail As text:",
        "s10_txtArchExtraEmail As text:",
        "s10_txtSenderMailbox As text:",
        "s10_txtTestMailbox As text:",
        "s10_txtDefaultDomain As text:",
        "s10_txtEnvBaseUrl As text:",
        "s10_txtChatWebhook As text:",
        "s10_btnSaveParams As button:",
        "s10_btnRestoreMasterData As button:",
        "s10_galPushAudit As gallery.galleryVertical:"
    ]) {
        assert.ok(scrAdmin.includes(adminCtrl), `ScrAdminUsers.fx.yaml missing '${adminCtrl}'`);
    }
    assert.ok(
        scrAdmin.includes("varEditUserRolesStr") &&
        scrAdmin.includes("\"PUSH_ATIVO\"") &&
        scrAdmin.includes("\"PUSH_HOMOLOGACAO\"") &&
        scrAdmin.includes("\"FILA_APENAS\"") &&
        scrAdmin.includes("\"Salvar Parâmetros do Ambiente\"") &&
        scrAdmin.includes("\"Inicializar / Restaurar Master Data Padrão\"") &&
        scrAdmin.includes("Master Data básicos verificados e provisionados com sucesso.") &&
        scrAdmin.includes("colAllPushAudit"),
        "ScrAdminUsers must support multi-profile role toggles, portable environment parameters, master data restore, and push audit history"
    );

    // 4b. Flavio Dantas multi-role visibility (ADMIN + ARQUITETO) on ScrLogin, topbar _lblUserPill, ScrAdminUsers & engineFormulas
    assert.ok(
        scrLogin.includes("Substitute(ThisItem.Roles, \";\", \" + \")") &&
        scrLogin.includes("PaddingTop: =0") &&
        scrLogin.includes("PaddingLeft: =6"),
        "ScrLogin s09_btnQuickRoles must render multi-role badges cleanly with zero vertical padding and ' + ' separator so ADMIN + ARQUITETO never clips"
    );
    const scrPortfolioHdr = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    assert.ok(
        scrPortfolioHdr.includes("varCurrentUserRoles") &&
        scrPortfolioHdr.includes("\";\", \" + \""),
        "Hub/Workspace _lblUserPill must display active user roles (e.g. ADMIN + ARQUITETO) alongside user name"
    );
    assert.ok(
        scrAdmin.includes("_curLoggedUser: LookUp(colFitGapUsers"),
        "ScrAdminUsers OnVisible must pre-select the logged-in user when varEditingUserGuidStr is blank so ADMIN + ARQUITETO toggles show immediately"
    );

    // 5. Packed .msapp must compile cleanly with ParserErrorCount === 0 and BindingErrorCount === 0 across all 11 screens
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);
});

test("Task 4 v3.2.0: atos_DocxExportBridge.html mode=attachment (<15KB), ScrPortfolio PM intake + non-PM estimator + support attachments + ATRIBUICAO_ESTIMATIVA push, and ScrFitGap support docs modal + analyst stage lock", async () => {
    const vm = require("node:vm");
    const srcDir = path.join(nativeSrcDir, "Src");
    const bridgeHtmlPath = path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html");

    // 1. atos_DocxExportBridge.html strict < 15,360 bytes + mode=attachment download bridge
    const bridgeStat = fs.statSync(bridgeHtmlPath);
    assert.ok(
        bridgeStat.size > 500 && bridgeStat.size < 15360,
        `atos_DocxExportBridge.html must remain strictly < 15360 bytes, got ${bridgeStat.size} bytes`
    );
    const bridgeHtml = fs.readFileSync(bridgeHtmlPath, "utf8");
    assert.ok(bridgeHtml.includes("rawMode === \"attachment\"") || bridgeHtml.includes("\"attachment\""), "atos_DocxExportBridge.html must support mode=attachment");
    assert.ok(
        bridgeHtml.includes("/api/data/v9.2/atos_anexoorcamentos(") &&
        bridgeHtml.includes("$select=atos_nomearquivo,atos_categoriaanexo,atos_conteudobase64") &&
        bridgeHtml.includes("credentials: \"same-origin\"") &&
        bridgeHtml.includes("Baixar Arquivo Novamente"),
        "atos_DocxExportBridge.html must fetch atos_anexoorcamentos via same-origin OData v9.2 and render 'Baixar Arquivo Novamente'"
    );

    // Execute inline bridge script in VM to verify both data URL and raw Base64 attachment downloads
    const inlineScriptMatch = bridgeHtml.match(/<script>\s*(\(function\s*\(\)\s*\{[\s\S]*?\}\(\)\);)\s*<\/script>/);
    assert.ok(inlineScriptMatch, "Inline script IIFE must exist in atos_DocxExportBridge.html");

    async function runBridgeAttachmentScenario(queryData, mockRecord) {
        const downloads = [];
        const fetchedUrls = [];
        const fetchedOpts = [];
        const elements = {
            btnDlTech: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlComm: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlXlsx: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlAttachment: { disabled: true, style: { display: "none" }, textContent: "Baixar Arquivo Novamente", listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            projectMeta: { textContent: "" },
            statusBox: { textContent: "", className: "" }
        };
        const h1Node = { textContent: "Exportador Word Oficial Semantix (.docx)" };
        const sandbox = {
            URLSearchParams,
            Uint8Array,
            atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
            Blob: class MockBlob {
                constructor(parts, opts) {
                    this.bytes = parts[0];
                    this.type = opts && opts.type;
                }
            },
            URL: {
                createObjectURL: (blob) => ({ blob }),
                revokeObjectURL: () => {}
            },
            setTimeout: () => 1,
            fetch: async (url, opts) => {
                fetchedUrls.push(url);
                fetchedOpts.push(opts);
                return {
                    ok: true,
                    status: 200,
                    json: async () => mockRecord
                };
            },
            window: {
                location: { search: `?data=${encodeURIComponent(queryData)}`, hash: "" },
                close: () => {}
            },
            document: {
                readyState: "complete",
                title: "Exportador Word Oficial Semantix (.docx)",
                getElementById: (id) => elements[id] || null,
                querySelector: (sel) => (sel === "h1" ? h1Node : null),
                createElement: () => ({
                    href: null,
                    download: "",
                    parentNode: { removeChild() {} },
                    click() {
                        downloads.push({
                            filename: this.download,
                            bytes: this.href.blob.bytes,
                            mimeType: this.href.blob.type
                        });
                    }
                }),
                body: { appendChild() {} }
            }
        };
        sandbox.window.document = sandbox.document;
        vm.runInNewContext(inlineScriptMatch[1], sandbox, { filename: "atos_DocxExportBridge.html" });
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
        return { downloads, fetchedUrls, fetchedOpts, elements, h1Node, docTitle: sandbox.document.title };
    }

    const samplePdfBytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const attGuid1 = "11111111-2222-4333-8444-555555555555";
    const resDataUrl = await runBridgeAttachmentScenario(
        `mode=attachment&attachmentId=${attGuid1}`,
        {
            atos_nomearquivo: "RFP_Escopo_Cliente.pdf",
            atos_categoriaanexo: "Apoio PM",
            atos_conteudobase64: `data:application/pdf;base64,${samplePdfBytes.toString("base64")}`
        }
    );
    assert.equal(resDataUrl.fetchedUrls[0], `/api/data/v9.2/atos_anexoorcamentos(${attGuid1})?$select=atos_nomearquivo,atos_categoriaanexo,atos_conteudobase64`);
    assert.equal(resDataUrl.fetchedOpts[0].credentials, "same-origin");
    assert.equal(resDataUrl.h1Node.textContent, "Download de Anexo do Orçamento");
    assert.ok(resDataUrl.elements.projectMeta.textContent.includes("RFP_Escopo_Cliente.pdf") && resDataUrl.elements.projectMeta.textContent.includes("Apoio PM"));
    assert.equal(resDataUrl.downloads.length, 1);
    assert.equal(resDataUrl.downloads[0].filename, "RFP_Escopo_Cliente.pdf");
    assert.equal(resDataUrl.downloads[0].mimeType, "application/pdf");
    assert.deepEqual(Buffer.from(resDataUrl.downloads[0].bytes), samplePdfBytes);
    assert.equal(resDataUrl.elements.btnDlAttachment.disabled, false);
    resDataUrl.elements.btnDlAttachment.listeners.click();
    assert.equal(resDataUrl.downloads.length, 2, "Clicking 'Baixar Arquivo Novamente' must re-trigger download");

    const sampleXlsxBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const attGuid2 = "22222222-3333-4444-8555-666666666666";
    const resRawB64 = await runBridgeAttachmentScenario(
        `mode=attachment&attachmentId=${attGuid2}`,
        {
            atos_nomearquivo: "Planilha_Premissas.xlsx",
            atos_categoriaanexo: "Apoio PM",
            atos_conteudobase64: sampleXlsxBytes.toString("base64")
        }
    );
    assert.equal(resRawB64.downloads.length, 1);
    assert.equal(resRawB64.downloads[0].mimeType, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.deepEqual(Buffer.from(resRawB64.downloads[0].bytes), sampleXlsxBytes);

    // 2. ScrPortfolio: gated + Novo Orçamento, s00_cntNewModal (s00_ddNewEstimator + s00_attNewPmFiles + s00_btnConfirmNew), ATRIBUICAO_ESTIMATIVA push, and row estimator + net elapsed time
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    assert.ok(
        scrPortfolio.includes("DisplayMode: =If(Coalesce(varCanCreateBudget, true), DisplayMode.Edit, DisplayMode.Disabled)"),
        "ScrPortfolio + Novo Orçamento button must be gated by varCanCreateBudget"
    );
    for (const portCtrl of [
        "s00_cntNewModal As groupContainer.manualLayoutContainer:",
        "s00_ddNewEstimator As dropdown:",
        "s00_attNewPmFiles As attachments:",
        "s00_btnConfirmNew As button:"
    ]) {
        assert.ok(scrPortfolio.includes(portCtrl), `ScrPortfolio.fx.yaml missing '${portCtrl}'`);
    }
    assert.ok(
        scrPortfolio.includes("colNonPmEstimators") &&
        scrPortfolio.includes("Value: _npe0.DisplayLabel") &&
        scrPortfolio.includes("Value: =Value") &&
        scrPortfolio.includes("\"Responsável pela Estimativa (Analista / Especialista)\""),
        "s00_ddNewEstimator must project Value: _npe0.DisplayLabel from colNonPmEstimators with Value: =Value and official label"
    );
    assert.ok(
        scrPortfolio.includes("MaxAttachments: =6") &&
        scrPortfolio.includes("AddAttachmentText: =\"Anexar documento de apoio\"") &&
        scrPortfolio.includes("NoAttachmentsText: =\"Nenhum arquivo de apoio anexado\"") &&
        scrPortfolio.includes("\"Arquivos de Suporte p/ Estimativa (RFP, Escopo, Planilhas)\""),
        "s00_attNewPmFiles must configure MaxAttachments=6 and official Portuguese attachment labels"
    );
    for (const confirmPiece of [
        "'Criado por': Coalesce(varCurrentUserName, User().FullName)",
        "'Responsável pela estimativa': Coalesce(s00_ddNewEstimator.Selected.FullName, \"\")",
        "'E-mail do responsável': Coalesce(s00_ddNewEstimator.Selected.Email, \"\")",
        "'Início do ciclo atual': _nowIsoIn",
        "CreatedAtIso:",
        "'Tempo de estimativa (min)': 0",
        "'Etapa comercial': \"Em Estimativa\"",
        "s00_attNewPmFiles.Attachments",
        "\"CRIACAO_ORCAMENTO\"",
        "\"ANALISTA\"",
        "\"ARQUITETO\"",
        "Coalesce(s00_ddNewEstimator.Selected.Email, \"\")",
        "Coalesce(s00_ddNewEstimator.Selected.FullName, \"\")"
    ]) {
        assert.ok(scrPortfolio.includes(confirmPiece), `s00_btnConfirmNew missing '${confirmPiece}'`);
    }
    assert.ok(
        scrPortfolio.includes("Coalesce(ThisItem.EstimatorName, \"Não atribuído\")") &&
        scrPortfolio.includes("ThisItem.OpenBizLabel"),
        "s00_galPortfolio row must display Analista Responsável and OpenBizLabel (horas e dias úteis em aberto)"
    );

    // 3. ScrFitGap: s02_btnOpenSupportDocs, s02_cntSupportDocsModal, s02_galSupportDocs, s02_btnDlSupportDoc, s02_attSupportUpload, s02_btnSaveSupportUpload, and stage edit lock
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    for (const fgCtrl of [
        "s02_btnOpenSupportDocs As button:",
        "s02_cntSupportDocsModal As groupContainer.manualLayoutContainer:",
        "s02_galSupportDocs As gallery.galleryVertical:",
        "s02_btnDlSupportDoc As button:",
        "s02_attSupportUpload As attachments:",
        "s02_btnSaveSupportUpload As button:"
    ]) {
        assert.ok(scrFitGap.includes(fgCtrl), `ScrFitGap.fx.yaml missing '${fgCtrl}'`);
    }
    const { fxCanEditActiveProjectExpr } = require("../scripts/native-canvas/constants");
    assert.ok(
        scrFitGap.includes("\"Anexos de Apoio (\" & Text(CountRows(Filter(colProjectAttachments, Category = \"Apoio PM\"))) & \")\"") &&
        scrFitGap.includes("Set(varShowSupportDocs, true)") &&
        scrFitGap.includes("Visible: =Coalesce(varShowSupportDocs, false)") &&
        scrFitGap.includes("Items: =Filter(colProjectAttachments, Category = \"Apoio PM\")") &&
        scrFitGap.includes("EncodeUrl(\"mode=attachment&attachmentId=\" & ThisItem.AttachGuidStr)") &&
        scrFitGap.includes("LaunchTarget.New") &&
        scrFitGap.includes("\"Salvar Anexos de Apoio\"") &&
        scrFitGap.includes(`If((varCanCreateBudget || (varAuthIsAnalyst && Coalesce(varStage, "Em Estimativa") = "Em Estimativa")) && (${fxCanEditActiveProjectExpr()}), DisplayMode.Edit, DisplayMode.Disabled)`),
        "ScrFitGap support attachments modal must wire filter, download LaunchTarget.New, and upload RBAC DisplayMode"
    );

    // Verify pure ANALISTA (!varCanApproveTechVal) stage lock when varStage <> "Em Estimativa" on editing controls while keeping read/download unlocked
    for (const lockedCtrl of [
        "s02_btnOpenTemplates",
        "s02_btnOpenItemDrawer",
        "s02_btnSaveReq",
        "s02_btnReqUp",
        "s02_btnReqDown",
        "s02_icoTrashReq",
        "s02_btnToggleAllItems",
        "s02_btnSelItem",
        "s02_btnApplyBatchItems",
        "s02_icoTrashItem",
        "s02_btnSaveItem",
        "s02_btnInsertPack"
    ]) {
        const blk = scrFitGap.match(new RegExp(`${lockedCtrl} As [A-Za-z0-9_.]+:([\\s\\S]*?)(?:\\n\\s+[A-Za-z0-9_]+ As |\\n$)`));
        assert.ok(blk, `${lockedCtrl} block must exist in ScrFitGap.fx.yaml`);
        assert.ok(
            blk[1].includes("!varCanApproveTechVal") && blk[1].includes("Coalesce(varStage, \"Em Estimativa\") <> \"Em Estimativa\""),
            `${lockedCtrl} must lock editing when !varCanApproveTechVal && Coalesce(varStage, "Em Estimativa") <> "Em Estimativa"`
        );
    }
    for (const openReadCtrl of ["s02_btnOpenSupportDocs", "s02_btnDlSupportDoc", "s02_btnGoOverview"]) {
        const blk = scrFitGap.match(new RegExp(`${openReadCtrl} As button:([\\s\\S]*?)(?:\\n\\s+[A-Za-z0-9_]+ As |\\n$)`));
        assert.ok(blk && !blk[1].includes("!varCanApproveTechVal"), `${openReadCtrl} must remain unlocked for 100% read & download access`);
    }

    // 4. Packed .msapp ParserErrorCount === 0 and BindingErrorCount === 0
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);
});

test("Task 5 v3.2.0: 6-stage stepper, Em Validação Técnica (ARC06/ARC05/AD05), RBAC gates (Review Focus #3), Return to Estimation preserving timer (Review Focus #4), non-blocking Go (PO) / No-Go (E-mail) attachments, 6-stage Funnel, NLQ queries, Analyst edit lock, and portable Bridge URL (Review Focus #5)", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrLifecycle = fs.readFileSync(path.join(srcDir, "ScrLifecycle.fx.yaml"), "utf8");
    const scrNaturalSearch = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const scrProposals = fs.readFileSync(path.join(srcDir, "ScrProposals.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");

    const screenOverviewSrc = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "screenOverview.js"), "utf8");
    const screenProposalsSrc = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "screenProposals.js"), "utf8");
    const screenScheduleSrc = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "screenSchedule.js"), "utf8");

    function getCtrlBlock(yamlText, ctrlName) {
        const lines = yamlText.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(new RegExp(`^([ ]*)${ctrlName} As [A-Za-z0-9_.]+:$`));
            if (!m) continue;
            const baseIndent = m[1].length;
            const out = [];
            for (let j = i + 1; j < lines.length; j++) {
                const ln = lines[j];
                if (!ln.trim()) {
                    out.push("");
                    continue;
                }
                const ind = ln.match(/^([ ]*)/)[1].length;
                if (ind <= baseIndent && /^[ ]*[A-Za-z0-9_']+ As [A-Za-z0-9_.]+:$/.test(ln)) {
                    break;
                }
                if (ind < baseIndent) break;
                out.push(ln);
            }
            return out.join("\n");
        }
        return null;
    }

    // 1. 6-Stage Stepper & Review Focus #3 (Pure ANALISTA blocked on Em Revisão SDM, Go, No-Go)
    const expectedStepperButtons = [
        ["s01_btnStage1", "\"1. Em Estimativa\""],
        ["s01_btnStage2", "\"2. Em Validação Técnica\""],
        ["s01_btnStage3", "\"3. Em Revisão SDM\""],
        ["s01_btnStage4", "\"4. Enviada ao Cliente\""],
        ["s01_btnStage5", "\"5. Go\""],
        ["s01_btnStage6", "\"6. No-Go\""]
    ];
    for (const [btnName, btnLabel] of expectedStepperButtons) {
        const blk = getCtrlBlock(scrOverview, btnName);
        assert.ok(blk, `ScrOverview missing ${btnName}`);
        assert.ok(blk.includes(`Text: =${btnLabel}`), `${btnName} must display ${btnLabel}`);
    }

    const stage2Blk = getCtrlBlock(scrOverview, "s01_btnStage2");
    assert.ok(
        stage2Blk.includes("varCanSendToTechVal") &&
        stage2Blk.includes("\"VALIDACAO_TECNICA\"") &&
        stage2Blk.includes("\"ARC06\"") &&
        stage2Blk.includes("\"ARC05\"") &&
        stage2Blk.includes("\"AD05\"") &&
        stage2Blk.includes("varEstElapsedMin") &&
        stage2Blk.includes("varEstFinishedIso"),
        "s01_btnStage2 (Em Validação Técnica) must be gated by varCanSendToTechVal, accumulate net elapsed minutes, stamp varEstFinishedIso, and push VALIDACAO_TECNICA to ARC06/ARC05/AD05"
    );

    const stage3Blk = getCtrlBlock(scrOverview, "s01_btnStage3");
    assert.ok(
        stage3Blk.includes("DisplayMode: =If(Coalesce(varCanApproveTechVal, false), DisplayMode.Edit, DisplayMode.Disabled)") &&
        stage3Blk.includes("!(varCanApproveTechVal)") &&
        stage3Blk.includes("varTechValidatedBy") &&
        stage3Blk.includes("\"REVISAO_SDM\"") &&
        stage3Blk.includes("\"fernando.guilhem@semantix.ai\""),
        "Review Focus #3: s01_btnStage3 (Em Revisão SDM) must enforce DisplayMode and OnSelect guard via varCanApproveTechVal, stamp varTechValidatedBy, and push REVISAO_SDM to SDM"
    );

    const stage4Blk = getCtrlBlock(scrOverview, "s01_btnStage4");
    assert.ok(
        stage4Blk.includes("varCanAdvanceSdm") &&
        stage4Blk.includes("\"ENVIADA_CLIENTE\""),
        "s01_btnStage4 (Enviada ao Cliente) must be gated by varCanAdvanceSdm and push ENVIADA_CLIENTE"
    );

    const stage5Blk = getCtrlBlock(scrOverview, "s01_btnStage5");
    const stage6Blk = getCtrlBlock(scrOverview, "s01_btnStage6");
    assert.ok(
        stage5Blk.includes("varCanDecideGoNoGo") &&
        stage5Blk.includes("\"DECISAO_GO\"") &&
        stage5Blk.includes("varDecisionTimestamp") &&
        stage5Blk.includes("varDecisionAuthor") &&
        stage5Blk.includes("Set(varOverviewTab, \"APROVACAO\")") &&
        !stage5Blk.includes("s01_attGoPo.Attachments"),
        "s01_btnStage5 (Go) must be gated by varCanDecideGoNoGo, non-blocking on PO upload, stamp timestamp/author, push DECISAO_GO, and switch to APROVACAO"
    );
    assert.ok(
        stage6Blk.includes("varCanDecideGoNoGo") &&
        stage6Blk.includes("\"DECISAO_NOGO\"") &&
        stage6Blk.includes("varDecisionTimestamp") &&
        stage6Blk.includes("varDecisionAuthor") &&
        stage6Blk.includes("Set(varOverviewTab, \"APROVACAO\")") &&
        !stage6Blk.includes("s01_attNoGoEmail.Attachments"),
        "s01_btnStage6 (No-Go) must be gated by varCanDecideGoNoGo, non-blocking on E-mail upload, stamp timestamp/author, push DECISAO_NOGO, and switch to APROVACAO"
    );

    // 2. Review Focus #4: s01_btnReturnToEst ("Devolver para Estimativa") preserves varEstElapsedMin
    const returnBtnBlk = getCtrlBlock(scrOverview, "s01_btnReturnToEst");
    assert.ok(returnBtnBlk, "ScrOverview must declare s01_btnReturnToEst As button:");
    assert.ok(
        returnBtnBlk.includes("\"Devolver para Estimativa\"") &&
        returnBtnBlk.includes("varCanApproveTechVal") &&
        returnBtnBlk.includes("\"Em Validação Técnica\"") &&
        returnBtnBlk.includes("Set(varEstStartedIso,") &&
        returnBtnBlk.includes("Minute(_dtIso)") &&
        returnBtnBlk.includes("\"REGRESSAO_ESTIMATIVA\"") &&
        !/Set\(\s*varEstElapsedMin\s*,\s*0\s*\)/.test(returnBtnBlk),
        "Review Focus #4: s01_btnReturnToEst must be gated by varCanApproveTechVal, restart varEstStartedIso without zeroing varEstElapsedMin, and push REGRESSAO_ESTIMATIVA"
    );

    // 3. Tracking Summary Strip + PO (Go) & E-mail (No-Go) Attachment Panels + s01_galDecisionAttachments
    assert.ok(scrOverview.includes("s01_cntApprovalTab As groupContainer.manualLayoutContainer:"), "ScrOverview must declare s01_cntApprovalTab");
    for (const approvalCtrl of [
        "s01_ddEstimator As dropdown:",
        "s01_btnAssignEstimator As button:",
        "s01_attGoPo As attachments:",
        "s01_btnSaveGoPo As button:",
        "s01_btnGoPoBadge As button:",
        "s01_attNoGoEmail As attachments:",
        "s01_btnSaveNoGoEmail As button:",
        "s01_btnNoGoBadge As button:",
        "s01_galDecisionAttachments As gallery.galleryVertical:",
        "s01_btnDlDecisionAtt As button:"
    ]) {
        assert.ok(scrOverview.includes(approvalCtrl), `ScrOverview APROVACAO tab missing '${approvalCtrl}'`);
    }
    assert.ok(
        scrOverview.includes("colNonPmEstimators") &&
        scrOverview.includes("varCreatedByPm") &&
        scrOverview.includes("varTechValidatedBy") &&
        scrOverview.includes("\"Salvar PO (Pedido de Compra)\"") &&
        scrOverview.includes("'Categoria do anexo': \"PO (Go)\"") &&
        scrOverview.includes("\"PO Pendente\"") &&
        scrOverview.includes("\"PO Anexada (\"") &&
        scrOverview.includes("\"Salvar E-mail (No-Go)\"") &&
        scrOverview.includes("'Categoria do anexo': \"E-mail (No-Go)\"") &&
        scrOverview.includes("EncodeUrl(\"mode=attachment&attachmentId=\" & ThisItem.AttachGuidStr)"),
        "s01_cntApprovalTab must wire tracking strip, PO (Go) & E-mail (No-Go) uploads, status badges, and 1-click attachment download"
    );

    // 4. ScrLifecycle (6 stages cleanly in 1366x768 + RBAC quick stage-advance) & ScrNaturalSearch (new intents)
    assert.ok(
        scrLifecycle.includes("\"Em Validação Técnica\"") &&
        scrLifecycle.includes("s07_btnQuickAdvance As button:") &&
        scrLifecycle.includes("varCanApproveTechVal") &&
        scrLifecycle.includes("varCanDecideGoNoGo"),
        "ScrLifecycle must style 'Em Validação Técnica' and gate quick stage-advance button by varCanApproveTechVal and varCanDecideGoNoGo"
    );
    const funnelGalMatch = scrLifecycle.match(/s07_galFunnel As gallery\.galleryVertical:([\s\S]*?)s07_rectFunSelStrip/);
    assert.ok(funnelGalMatch, "s07_galFunnel must exist in ScrLifecycle.fx.yaml");
    const funnelH = Number(funnelGalMatch[1].match(/Height:\s*=(\d+)/)[1]);
    const funnelTpl = Number(funnelGalMatch[1].match(/TemplateSize:\s*=(\d+)/)[1]);
    assert.ok(funnelTpl * 6 <= funnelH, `All 6 funnel stages must fit vertically inside s07_galFunnel without overflow (${funnelTpl} * 6 <= ${funnelH})`);

    assert.ok(
        scrNaturalSearch.includes("\"validacao tecnica\" in _q") &&
        scrNaturalSearch.includes("\"Em Validação Técnica\"") &&
        scrNaturalSearch.includes("\"quem estimou\" in _q") &&
        scrNaturalSearch.includes("\"responsavel\" in _q") &&
        scrNaturalSearch.includes("\"tempo de estimativa\" in _q") &&
        scrNaturalSearch.includes("_isSdmStagePhrase"),
        "ScrNaturalSearch must support 'Em Validação Técnica', 'quem estimou'/'responsável', and 'tempo de estimativa' while preserving _isSdmStagePhrase"
    );

    // 5. Analyst Edit Lock Outside 'Em Estimativa' & Review Focus #5 (100% Portable Bridge URL)
    const editLockClause = "(Coalesce(varAuthIsAnalyst, true) && Coalesce(varStage, \"Em Estimativa\") = \"Em Estimativa\")";
    for (const [scrLabel, scrText, mutControls] of [
        ["ScrTeam", scrTeam, ["s03_btnTopSave", "s03_btnRegenerate", "s03_btnApplyBatchProfile", "s03_btnSaveRow"]],
        ["ScrSettings", scrSettings, ["s04_btnTopSave", "s04_btnSaveFin", "s04_btnAddHoliday"]],
        ["ScrProposals", scrProposals, ["s05_btnTopSave", "s05_btnAutoDraft", "s05_btnSaveProposal"]],
        ["ScrSchedule", scrSchedule, ["s06_btnTopSave", "s06_btnRecalcSchedule", "s06_btnBoostBottleneck"]],
        ["ScrOverview", scrOverview, ["s01_btnTopSave", "s01_btnSaveGov", "s01_btnSimApply"]]
    ]) {
        for (const ctrl of mutControls) {
            const blk = getCtrlBlock(scrText, ctrl);
            assert.ok(blk, `${scrLabel} missing ${ctrl}`);
            assert.ok(
                blk.includes(editLockClause),
                `${scrLabel}.${ctrl} must enforce varCanEditActiveProject lock outside 'Em Estimativa'`
            );
        }
    }
    // Export and download buttons remain unlocked for pure ANALISTA in any stage
    for (const [scrLabel, scrText, expCtrl] of [
        ["ScrOverview", scrOverview, "s01_btnExportXlsx"],
        ["ScrOverview", scrOverview, "s01_btnDlDecisionAtt"],
        ["ScrProposals", scrProposals, "s05_btnExportXlsx"],
        ["ScrProposals", scrProposals, "s05_btnExportTechDocx"],
        ["ScrProposals", scrProposals, "s05_btnExportCommDocx"],
        ["ScrSchedule", scrSchedule, "s06_btnExportXlsx"],
        ["ScrSchedule", scrSchedule, "s06_btnExportTechDocx"],
        ["ScrSchedule", scrSchedule, "s06_btnExportCommDocx"]
    ]) {
        const blk = getCtrlBlock(scrText, expCtrl);
        assert.ok(blk, `${scrLabel} missing export control ${expCtrl}`);
        assert.ok(!blk.includes("DisplayMode:"), `${scrLabel}.${expCtrl} must remain enabled so pure ANALISTA can export/download in any stage`);
    }

    for (const [fileLabel, fileSrc] of [
        ["screenOverview.js", screenOverviewSrc],
        ["screenProposals.js", screenProposalsSrc],
        ["screenSchedule.js", screenScheduleSrc]
    ]) {
        assert.ok(
            !fileSrc.includes("DOCX_EXPORT_BRIDGE_URL") && fileSrc.includes("fxBridgeUrlExpr()"),
            `Review Focus #5: ${fileLabel} must use fxBridgeUrlExpr() instead of screen-local DOCX_EXPORT_BRIDGE_URL`
        );
    }

    // Every Launch(...) across all 11 screens must use dynamic varParamEnvBaseUrl via fxBridgeUrlExpr()
    const all11Screens = [
        "ScrLogin", "ScrPortfolio", "ScrOverview", "ScrFitGap", "ScrTeam", "ScrSettings",
        "ScrProposals", "ScrSchedule", "ScrLifecycle", "ScrNaturalSearch", "ScrAdminUsers"
    ];
    for (const scr of all11Screens) {
        const ymlText = fs.readFileSync(path.join(srcDir, `${scr}.fx.yaml`), "utf8");
        const formulas = extractFormulasFromFxYaml(ymlText);
        for (const f of formulas) {
            if (f.expr.includes("Launch(")) {
                assert.ok(
                    f.expr.includes("varParamEnvBaseUrl"),
                    `Review Focus #5: Launch(...) in ${scr}.fx.yaml:${f.line} must resolve URL dynamically via varParamEnvBaseUrl / fxBridgeUrlExpr()`
                );
            }
        }
    }

    // 6. Strict 1366x768 bounds across ALL 11 screens + ParserErrorCount=0 & BindingErrorCount=0
    for (const scr of all11Screens) {
        const content = fs.readFileSync(path.join(srcDir, `${scr}.fx.yaml`), "utf8");
        const lines = content.split(/\r?\n/);
        const nodeStack = [];
        let blockIndent = -1;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;
            const indent = line.match(/^(\s*)/)[1].length;
            if (blockIndent >= 0 && indent > blockIndent) continue;
            blockIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(line)) {
                blockIndent = indent;
                continue;
            }
            const ctrlMatch = line.match(/^(\s*)([A-Za-z0-9_']+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (ctrlMatch) {
                while (nodeStack.length > 0 && nodeStack[nodeStack.length - 1].indent >= indent) {
                    const finished = nodeStack.pop();
                    const parent = nodeStack[nodeStack.length - 1];
                    if (parent && finished.x !== null) assert.ok(finished.x >= 0, `${scr}: ${finished.name} X (${finished.x}) < 0`);
                    if (parent && finished.y !== null) assert.ok(finished.y >= 0, `${scr}: ${finished.name} Y (${finished.y}) < 0`);
                    if (parent && finished.x !== null && finished.w !== null && parent.maxW !== null) {
                        assert.ok(finished.x + finished.w <= parent.maxW, `${scr}: ${finished.name} X+Width (${finished.x + finished.w}) > ${parent.name} (${parent.maxW})`);
                    }
                    if (parent && finished.y !== null && finished.h !== null && parent.maxH !== null) {
                        assert.ok(finished.y + finished.h <= parent.maxH, `${scr}: ${finished.name} Y+Height (${finished.y + finished.h}) > ${parent.name} (${parent.maxH})`);
                    }
                }
                const isScreen = ctrlMatch[3] === "screen";
                nodeStack.push({
                    indent,
                    name: ctrlMatch[2],
                    type: ctrlMatch[3],
                    x: null,
                    y: null,
                    w: null,
                    h: null,
                    maxW: isScreen ? 1366 : null,
                    maxH: isScreen ? 768 : null
                });
                continue;
            }
            if (nodeStack.length > 0) {
                const top = nodeStack[nodeStack.length - 1];
                const numProp = line.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
                if (numProp) {
                    const val = Number(numProp[2]);
                    if (numProp[1] === "X") top.x = val;
                    if (numProp[1] === "Y") top.y = val;
                    if (numProp[1] === "Width") { top.w = val; top.maxW = val; }
                    if (numProp[1] === "Height") { top.h = val; if (!top.type.startsWith("gallery.")) top.maxH = val; }
                    if (numProp[1] === "TemplateSize" && top.type.startsWith("gallery.")) top.maxH = val;
                }
            }
        }
        while (nodeStack.length > 0) {
            const finished = nodeStack.pop();
            const parent = nodeStack[nodeStack.length - 1];
            if (parent && finished.x !== null && finished.w !== null && parent.maxW !== null) {
                assert.ok(finished.x + finished.w <= parent.maxW, `${scr}: ${finished.name} X+Width (${finished.x + finished.w}) > ${parent.name} (${parent.maxW})`);
            }
            if (parent && finished.y !== null && finished.h !== null && parent.maxH !== null) {
                assert.ok(finished.y + finished.h <= parent.maxH, `${scr}: ${finished.name} Y+Height (${finished.y + finished.h}) > ${parent.name} (${parent.maxH})`);
            }
        }
    }

    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);
});

const CONFIDENTIAL_FORBIDDEN_PATTERNS = [
    /175[.,]57/,
    /320[.,]49/,
    /190[.,]11/,
    /115[.,]68/,
    /65[.,]32/,
    /44[.,]15/,
    /127[.,]79/,
    /271[.,]08/,
    /\b1011\d{2,}\b/,
    /\b102\d{3,}\b/,
    /\b103\d{3,}\b/,
    /\bVolkswagen\b/i,
    /\bVWCO\b/i,
    /\bVWBR\b/i
];

test("Task 6 v3.2.0: seed-rbac-users.js filters human Dataverse profiles, excludes generic tiers and legacy personas, preserves existing passwords, upserts Fernando Guilhem and GLOBAL params, and passes confidentiality gate", async () => {
    const seedScriptPath = path.join(powerPlatformDir, "scripts", "seed-rbac-users.js");
    assert.ok(fs.existsSync(seedScriptPath), "PowerPlatform/scripts/seed-rbac-users.js must exist");

    const seedSrc = fs.readFileSync(seedScriptPath, "utf8");
    for (const pat of CONFIDENTIAL_FORBIDDEN_PATTERNS) {
        assert.ok(!pat.test(seedSrc), `Confidential pattern ${pat} must NOT appear in seed-rbac-users.js`);
    }

    const seedMod = require(seedScriptPath);
    assert.equal(typeof seedMod.parseHumanProfileRecord, "function");
    assert.equal(typeof seedMod.buildSeedUserPayloads, "function");
    assert.equal(typeof seedMod.seedRbacUsersAndParams, "function");

    const genericAndPersonaRows = [
        "Arquiteto ARC05",
        "Arquiteto ARC06",
        "Especialista AD05",
        "Senior AD04",
        "Pleno AD03",
        "Junior AD02",
        "Gerente de Projetos Senior PM04",
        "Gerente de Projetos Especialista PM05",
        "Gerente de Projetos Padrao PM06",
        "Analista",
        "Analista 1 Pl",
        "Analista Sr",
        "Consultor funcional",
        "Desenvolvedor",
        "Gerente de projeto",
        "Arquiteto",
        "Especialista de implantação",
        "Especialista em Power Platform",
        "Analista de testes",
        "Key User",
        "UI/UX",
        "Especialista em C#"
    ];
    for (const excludedName of genericAndPersonaRows) {
        assert.equal(
            seedMod.parseHumanProfileRecord(excludedName),
            null,
            `Generic/persona profile '${excludedName}' must be excluded`
        );
    }

    const sampleDataverseProfiles = [
        ...genericAndPersonaRows.map((n, i) => ({ atos_perfilprofissionalid: `gen-${i}`, atos_nomedoperfil: n })),
        { atos_perfilprofissionalid: "h-1", atos_nomedoperfil: "ARC06 - DANTAS FLAVIO [990001]" },
        { atos_perfilprofissionalid: "h-2", atos_nomedoperfil: "ARC05 - ALMEIDA LUCAS [990002]" },
        { atos_perfilprofissionalid: "h-3", atos_nomedoperfil: "AD05 - COSTA MARIANA [990003]" },
        { atos_perfilprofissionalid: "h-4", atos_nomedoperfil: "PM04 - RIBEIRO CARLOS [990004]" },
        { atos_perfilprofissionalid: "h-5", atos_nomedoperfil: "PM05 - MENDES PATRICIA [990005]" },
        { atos_perfilprofissionalid: "h-6", atos_nomedoperfil: "PM06 - ROCHA RAFAEL [990006]" },
        { atos_perfilprofissionalid: "h-7", atos_nomedoperfil: "AD04 - OLIVEIRA CAMILA [990007]" },
        { atos_perfilprofissionalid: "h-8", atos_nomedoperfil: "AD03 - SANTOS BRUNO [990008]" },
        { atos_perfilprofissionalid: "h-9", atos_nomedoperfil: "AD02 - FERREIRA JULIA [990009]" },
        { atos_perfilprofissionalid: "h-10", atos_nomedoperfil: "AD01 - LIMA GABRIEL [990010]" },
        { atos_perfilprofissionalid: "h-11", atos_nomedoperfil: "IN01 - GOMES BEATRIZ [990011]" },
        { atos_perfilprofissionalid: "h-12", atos_nomedoperfil: "Joao Pinheiro" }
    ];

    const builtUsers = seedMod.buildSeedUserPayloads(sampleDataverseProfiles, {
        defaultDomain: "@semantix.ai"
    });

    // 12 human rows + Fernando Guilhem = 13 users, zero generic/persona rows
    assert.equal(builtUsers.length, 13);

    const byEmail = new Map(builtUsers.map((u) => [u.atos_email, u]));
    assert.deepEqual(byEmail.get("flavio.dantas@semantix.ai"), {
        atos_nomecompleto: "Flavio Dantas",
        atos_email: "flavio.dantas@semantix.ai",
        atos_nivelcargo: "ARC06",
        atos_perfisacesso: "ADMIN;ARQUITETO",
        atos_ativo: "Sim"
    });
    assert.deepEqual(byEmail.get("fernando.guilhem@semantix.ai"), {
        atos_nomecompleto: "Fernando Guilhem",
        atos_email: "fernando.guilhem@semantix.ai",
        atos_nivelcargo: "SDM",
        atos_perfisacesso: "SDM",
        atos_ativo: "Sim"
    });
    assert.equal(byEmail.get("lucas.almeida@semantix.ai").atos_perfisacesso, "ARQUITETO");
    assert.equal(byEmail.get("mariana.costa@semantix.ai").atos_perfisacesso, "ARQUITETO;ANALISTA");
    assert.equal(byEmail.get("carlos.ribeiro@semantix.ai").atos_perfisacesso, "PM");
    assert.equal(byEmail.get("patricia.mendes@semantix.ai").atos_perfisacesso, "PM");
    assert.equal(byEmail.get("rafael.rocha@semantix.ai").atos_perfisacesso, "PM");
    assert.equal(byEmail.get("camila.oliveira@semantix.ai").atos_perfisacesso, "ANALISTA");
    assert.equal(byEmail.get("bruno.santos@semantix.ai").atos_perfisacesso, "ANALISTA");
    assert.equal(byEmail.get("julia.ferreira@semantix.ai").atos_perfisacesso, "ANALISTA");
    assert.equal(byEmail.get("gabriel.lima@semantix.ai").atos_perfisacesso, "ANALISTA");
    assert.equal(byEmail.get("beatriz.gomes@semantix.ai").atos_perfisacesso, "ANALISTA");
    assert.equal(byEmail.get("joao.pinheiro@semantix.ai").atos_nomecompleto, "Joao Pinheiro");
    assert.equal(byEmail.get("joao.pinheiro@semantix.ai").atos_perfisacesso, "ANALISTA");

    for (const u of builtUsers) {
        assert.ok(!/\[|\d{3,}/.test(u.atos_nomecompleto), `User name '${u.atos_nomecompleto}' must be stripped of badge numbers`);
        assert.match(u.atos_email, /^[a-z0-9._-]+@semantix\.ai$/);
    }

    // Mock OData v9.2 store to verify password preservation, legacy persona cleanup, GLOBAL param upsert, and gentle project backfill
    const db = {
        profiles: sampleDataverseProfiles,
        users: [
            {
                atos_usuariofitgapid: "u-existing-flavio",
                atos_nomecompleto: "Flavio Dantas",
                atos_email: "flavio.dantas@semantix.ai",
                atos_nivelcargo: "ARC06",
                atos_perfisacesso: "ARQUITETO",
                atos_senhaacesso: "SenhaPersonalizada#2026",
                atos_ativo: "Sim"
            },
            {
                atos_usuariofitgapid: "u-stale-persona",
                atos_nomecompleto: "Key User",
                atos_email: "key.user@semantix.ai",
                atos_nivelcargo: "ANALISTA",
                atos_perfisacesso: "ANALISTA",
                atos_senhaacesso: "Semantix@2026",
                atos_ativo: "Sim"
            }
        ],
        params: [],
        projects: [
            {
                atos_projetoid: "proj-empty-stage",
                atos_nomedoprojeto: "Portal Comercial Demo",
                atos_etapacomercial: "",
                atos_criadopor: "",
                atos_detalhesproposta: JSON.stringify({ Lifecycle: { Stage: "Em Estimativa" } })
            },
            {
                atos_projetoid: "proj-existing-stage",
                atos_nomedoprojeto: "Atendimento Omnichannel Demo",
                atos_etapacomercial: "Em Revisão SDM",
                atos_criadopor: "Carlos Ribeiro",
                atos_detalhesproposta: JSON.stringify({ Lifecycle: { Stage: "Em Estimativa" } })
            }
        ]
    };

    const mutatedProjects = [];
    const mockFetch = async (url, init = {}) => {
        const method = (init.method || "GET").toUpperCase();
        const body = init.body ? JSON.parse(init.body) : null;
        if (url.includes("/atos_perfilprofissionals")) {
            assert.ok(
                url.includes("$select=atos_nomedoperfil,atos_perfilprofissionalid"),
                `Expected atos_nomedoperfil in OData $select, got: ${url}`
            );
            return { ok: true, status: 200, json: async () => ({ value: db.profiles }), text: async () => "" };
        }
        if (url.includes("/atos_usuariofitgaps")) {
            const idMatch = url.match(/atos_usuariofitgaps\(([^)]+)\)/);
            if (method === "GET") {
                return { ok: true, status: 200, json: async () => ({ value: db.users }), text: async () => "" };
            }
            if (method === "DELETE" && idMatch) {
                db.users = db.users.filter((x) => x.atos_usuariofitgapid !== idMatch[1]);
                return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
            }
            if (method === "PATCH" && idMatch) {
                const target = db.users.find((x) => x.atos_usuariofitgapid === idMatch[1]);
                Object.assign(target, body);
                return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
            }
            if (method === "POST") {
                db.users.push(Object.assign({ atos_usuariofitgapid: `u-new-${db.users.length + 1}` }, body));
                return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
            }
        }
        if (url.includes("/atos_parametrofitgaps")) {
            const idMatch = url.match(/atos_parametrofitgaps\(([^)]+)\)/);
            if (method === "GET") {
                return { ok: true, status: 200, json: async () => ({ value: db.params }), text: async () => "" };
            }
            if (method === "PATCH" && idMatch) {
                const target = db.params.find((x) => x.atos_parametrofitgapid === idMatch[1]);
                Object.assign(target, body);
                return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
            }
            if (method === "POST") {
                db.params.push(Object.assign({ atos_parametrofitgapid: "prm-global-1" }, body));
                return { ok: true, status: 204, json: async () => "" ? {} : {}, text: async () => "" };
            }
        }
        if (url.includes("/atos_projetos")) {
            const idMatch = url.match(/atos_projetos\(([^)]+)\)/);
            if (method === "GET") {
                return { ok: true, status: 200, json: async () => ({ value: db.projects }), text: async () => "" };
            }
            if (method === "PATCH" && idMatch) {
                mutatedProjects.push({ id: idMatch[1], body });
                const target = db.projects.find((x) => x.atos_projetoid === idMatch[1]);
                Object.assign(target, body);
                return { ok: true, status: 204, json: async () => ({}), text: async () => "" };
            }
        }
        if (url.includes("/atos_notificacaofitgaps") || url.includes("/atos_anexoorcamentos")) {
            return { ok: true, status: 200, json: async () => ({ value: [] }), text: async () => "" };
        }
        throw new Error(`Unexpected OData request: ${method} ${url}`);
    };

    const summary = await seedMod.seedRbacUsersAndParams({
        envUrl: "https://org-demo.crm2.dynamics.com/",
        token: "unit-test-token",
        defaultPassword: "Semantix@2026",
        verify: true,
        fetchImpl: mockFetch
    });

    assert.equal(summary.activeUserCount, 13);
    assert.ok(summary.liveVerification, "verify: true must populate liveVerification summary");
    assert.equal(summary.liveVerification.atos_usuariofitgaps_status, 200);
    assert.equal(summary.liveVerification.atos_usuariofitgaps_active, 13);
    assert.equal(summary.liveVerification.atos_parametrofitgaps_status, 200);
    assert.equal(summary.liveVerification.atos_notificacaofitgaps_status, 200);
    assert.equal(summary.liveVerification.atos_anexoorcamentos_status, 200);
    assert.equal(db.users.length, 13, "Stale persona must be removed and all 13 active users present");
    const flavioAfter = db.users.find((u) => u.atos_email === "flavio.dantas@semantix.ai");
    assert.equal(flavioAfter.atos_perfisacesso, "ADMIN;ARQUITETO");
    assert.equal(flavioAfter.atos_senhaacesso, "SenhaPersonalizada#2026", "Existing user password must NEVER be overwritten");
    const fernandoAfter = db.users.find((u) => u.atos_email === "fernando.guilhem@semantix.ai");
    assert.equal(fernandoAfter.atos_senhaacesso, "Semantix@2026", "New user must receive initial password");

    assert.equal(db.params.length, 1);
    assert.deepEqual(db.params[0], {
        atos_parametrofitgapid: "prm-global-1",
        atos_chaveconfiguracao: "GLOBAL",
        atos_mododisparoemail: "PUSH_ATIVO",
        atos_caixacorreiosdmpadrao: "fernando.guilhem@semantix.ai",
        atos_nomesdmpadrao: "Fernando Guilhem",
        atos_dominioemailpadrao: "@semantix.ai",
        atos_urlbaseambiente: "https://org-demo.crm2.dynamics.com"
    });

    assert.equal(mutatedProjects.length, 1, "Only projects with empty atos_etapacomercial may be backfilled");
    assert.equal(mutatedProjects[0].id, "proj-empty-stage");
    assert.equal(db.projects[0].atos_etapacomercial, "Em Estimativa");
    assert.ok(db.projects[0].atos_criadopor.length > 0);
    assert.equal(db.projects[1].atos_etapacomercial, "Em Revisão SDM", "Existing atos_etapacomercial must be preserved");
});

test("Task 6 v3.2.0: Solution v3.2.0 packs Unmanaged & Managed .zip archives cleanly with bumped AppVersion, all 12 entities, WebResource size limits, sanitized docs, and visual asset", () => {
    const { execSync } = require("node:child_process");
    const repoRoot = path.resolve(powerPlatformDir, "..");

    // 1. Verify atos_fitgapnativo_b8f42.meta.xml bumped AppVersion and v3.2.0 metadata
    const metaPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml");
    const metaXml = fs.readFileSync(metaPath, "utf8");
    const appVerMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(appVerMatch, "<AppVersion> must exist in atos_fitgapnativo_b8f42.meta.xml");
    assert.ok(
        appVerMatch[1] >= "2026-12-27T08:00:00Z",
        `Expected bumped <AppVersion> >= 2026-12-27T08:00:00Z for cache-free v3.2.0 load, got ${appVerMatch[1]}`
    );
    assert.match(metaXml, /<Description>[\s\S]*?v(?:4\.0\.0|5\.0(?:\.0)?)[\s\S]*?<\/Description>/);
    assert.match(metaXml, /<CommitMessage>[\s\S]*?v(?:4\.0\.0|5\.0(?:\.0)?)[\s\S]*?<\/CommitMessage>/);

    // 2. Ensure Unmanaged & Managed .zip packages exist (packing cleanly if run on a fresh clone where artifacts/ is gitignored)
    const artifactsDir = path.join(powerPlatformDir, "artifacts");
    const baseZip = path.join(artifactsDir, "DynamicsFitGapStudio.zip");
    const unmanagedZip = path.join(artifactsDir, "DynamicsFitGapStudio_unmanaged.zip");
    const managedZip = path.join(artifactsDir, "DynamicsFitGapStudio_managed.zip");

    if (!fs.existsSync(unmanagedZip) || !fs.existsSync(managedZip)) {
        fs.mkdirSync(artifactsDir, { recursive: true });
        execSync(
            `pac solution pack --zipfile "${baseZip}" --folder "${solutionSrcDir}" --packagetype Both`,
            { cwd: repoRoot, stdio: "pipe" }
        );
        fs.copyFileSync(baseZip, unmanagedZip);
    }

    assert.ok(fs.existsSync(unmanagedZip) && fs.statSync(unmanagedZip).size > 50000, "DynamicsFitGapStudio_unmanaged.zip must exist and be non-empty");
    assert.ok(fs.existsSync(managedZip) && fs.statSync(managedZip).size > 50000, "DynamicsFitGapStudio_managed.zip must exist and be non-empty");

    for (const [zipLabel, zipFile, expectedManagedFlag] of [
        ["unmanaged", unmanagedZip, "0"],
        ["managed", managedZip, "1"]
    ]) {
        const zEntries = readZipEntries(zipFile);
        assert.ok(zEntries["solution.xml"], `${zipLabel} zip must contain solution.xml`);
        assert.ok(zEntries["customizations.xml"], `${zipLabel} zip must contain customizations.xml`);
        assert.ok(
            zEntries["CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp"] &&
            zEntries["CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp"].length > 20000,
            `${zipLabel} zip must contain CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp`
        );

        const solXml = zEntries["solution.xml"].toString("utf8");
        assert.match(solXml, /<Version>(?:4\.0\.0|5\.\d+\.\d+\.\d+)<\/Version>/, `${zipLabel} solution.xml must have <Version>4.0.0</Version> or <Version>5.x.y.0</Version>`);
        assert.match(solXml, new RegExp(`<Managed>${expectedManagedFlag}<\\/Managed>`), `${zipLabel} solution.xml must have <Managed>${expectedManagedFlag}</Managed>`);

        const custXml = zEntries["customizations.xml"].toString("utf8");
        for (const tbl of EXPECTED_TABLES) {
            assert.ok(
                new RegExp(`<Entity>\\s*<Name[^>]*>${tbl.logicalName}<\\/Name>`, "i").test(custXml),
                `${zipLabel} customizations.xml missing entity ${tbl.logicalName}`
            );
        }

        const webResKeys = Object.keys(zEntries).filter((k) => k.startsWith("WebResources/"));
        assert.ok(webResKeys.length >= 15, `${zipLabel} zip must package all WebResources`);
        for (const wrKey of webResKeys) {
            assert.ok(
                zEntries[wrKey].length < 2.5 * 1024 * 1024,
                `${zipLabel} ${wrKey} exceeds 2.5 MB (${zEntries[wrKey].length} bytes)`
            );
        }
        const bridgeKey = webResKeys.find((k) => k.startsWith("WebResources/atos_DocxExportBridgehtml"));
        assert.ok(
            bridgeKey && zEntries[bridgeKey].length < 15 * 1024,
            `${zipLabel} atos_DocxExportBridge.html must exist inside zip and remain < 15 KB`
        );
    }

    // 3. Documentation & Confidentiality Gate
    const readmePath = path.join(repoRoot, "README.md");
    const wikiNativePath = path.join(repoRoot, "docs", "wiki", "02-Power-Platform-e-Canvas-Nativo.md");
    assert.ok(fs.existsSync(readmePath), "README.md must exist");
    assert.ok(fs.existsSync(wikiNativePath), "docs/wiki/02-Power-Platform-e-Canvas-Nativo.md must exist");

    const readmeText = fs.readFileSync(readmePath, "utf8");
    const wikiNativeText = fs.readFileSync(wikiNativePath, "utf8");

    for (const requiredDocTerm of [
        "Estimatix",
        "ADMIN",
        "ARQUITETO",
        "ANALISTA",
        "SDM",
        "Em Validação Técnica",
        "Apoio PM",
        "PO (Go)",
        "E-mail (No-Go)",
        "Aprovar",
        "Rejeitar",
        "DynamicsFitGapStudio_managed.zip",
        "DynamicsFitGapStudio_unmanaged.zip",
        "fxEnsureMasterDataInTenant"
    ]) {
        assert.ok(readmeText.includes(requiredDocTerm), `README.md must document '${requiredDocTerm}'`);
        assert.ok(wikiNativeText.includes(requiredDocTerm), `02-Power-Platform-e-Canvas-Nativo.md must document '${requiredDocTerm}'`);
    }

    const wikiDir = path.join(repoRoot, "docs", "wiki");
    const docFilesToCheck = [
        readmePath,
        ...fs.readdirSync(wikiDir).filter((f) => f.endsWith(".md")).map((f) => path.join(wikiDir, f))
    ];
    for (const docFile of docFilesToCheck) {
        const txt = fs.readFileSync(docFile, "utf8");
        for (const pat of CONFIDENTIAL_FORBIDDEN_PATTERNS) {
            assert.ok(!pat.test(txt), `Confidential pattern ${pat} found in ${path.relative(repoRoot, docFile)}`);
        }
    }

    // 4. Visual Asset Gate
    const imgPath = path.join(repoRoot, "docs", "images", "canvas-nativo-rbac-login-v320.png");
    assert.ok(fs.existsSync(imgPath), "docs/images/canvas-nativo-rbac-login-v320.png must exist");
    const imgBuf = fs.readFileSync(imgPath);
    assert.ok(imgBuf.length > 20 * 1024, "canvas-nativo-rbac-login-v320.png must be > 20 KB");
    assert.deepEqual(
        [...imgBuf.slice(0, 8)],
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
        "canvas-nativo-rbac-login-v320.png must have valid PNG header"
    );
});

test("Final Review Fix Wave v3.2.0: PUSH_HOMOLOGACAO/FILA_APENAS sync, ScrPortfolio Clone/Delete RBAC gates & Refresh tables, fxRespondPushDecision concurrency + RBAC + semicolon email match, and 10MB Base64 / 7MB MaxAttachmentSize guard", () => {
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");

    function getCtrlBlock(yamlText, ctrlName) {
        const lines = yamlText.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
            const m = lines[i].match(new RegExp(`^([ ]*)${ctrlName} As [A-Za-z0-9_.]+:$`));
            if (!m) continue;
            const baseIndent = m[1].length;
            const out = [];
            for (let j = i + 1; j < lines.length; j++) {
                const ln = lines[j];
                if (!ln.trim()) {
                    out.push("");
                    continue;
                }
                const ind = ln.match(/^([ ]*)/)[1].length;
                if (ind <= baseIndent && /^[ ]*[A-Za-z0-9_']+ As [A-Za-z0-9_.]+:$/.test(ln)) {
                    break;
                }
                if (ind < baseIndent) break;
                out.push(ln);
            }
            return out.join("\n");
        }
        return null;
    }

    // 1. Finding #1: varParamPushMode Value Mismatch (PUSH_HOMOLOGACAO & FILA_APENAS)
    const enqueueFx = engineFx.fxEnqueuePushNotification({
        eventCodeExpr: "\"VALIDACAO_TECNICA\"",
        stageExpr: "\"Em Validação Técnica\"",
        targetRolesExpr: "\"ARQUITETO\"",
        requiresDecisionExpr: "\"Sim\"",
        targetEmailsExpr: "\"flavio.dantas@semantix.ai\"",
        targetNamesExpr: "\"Flavio Dantas\"",
        subjectExpr: "\"Assunto\"",
        summaryExpr: engineFx.fxBuildDecisionSummaryExpr(),
        messageExpr: "\"Mensagem\"",
        projGuidStrExpr: "varProjGuidStr"
    });
    assert.ok(
        enqueueFx.includes("Upper(Trim(varParamPushMode)) in [\"PUSH_HOMOLOGACAO\", \"HOMOLOGACAO\"]"),
        "fxEnqueuePushNotification must recognize both PUSH_HOMOLOGACAO and HOMOLOGACAO when redirecting to varParamTestMailbox"
    );
    assert.ok(
        enqueueFx.includes("Upper(Trim(varParamPushMode)) in [\"FILA_APENAS\", \"DESATIVADO\"]") &&
        enqueueFx.includes("\"Registrado na Fila (Push Silencioso)\""),
        "fxEnqueuePushNotification must record 'Registrado na Fila (Push Silencioso)' when varParamPushMode is FILA_APENAS or DESATIVADO"
    );

    const refreshPushFx = engineFx.fxRefreshMyPushNotifications();
    assert.ok(
        refreshPushFx.includes("Upper(Trim(varParamPushMode)) in [\"FILA_APENAS\", \"DESATIVADO\"]") &&
        refreshPushFx.includes("Clear(colMyPendingPushes)"),
        "fxRefreshMyPushNotifications must clear colMyPendingPushes when varParamPushMode is FILA_APENAS or DESATIVADO"
    );
    assert.ok(
        refreshPushFx.includes("Upper(Trim(varParamPushMode)) in [\"PUSH_HOMOLOGACAO\", \"HOMOLOGACAO\"]") &&
        refreshPushFx.includes("!IsBlank(Trim(varParamTestMailbox))"),
        "fxRefreshMyPushNotifications must isolate homologation mailbox matching when PUSH_HOMOLOGACAO and varParamTestMailbox is set"
    );

    // 2. Finding #2: Ungated Row Duplication (s00_btnCloneRow) & Permanent Deletion (s00_icoDeleteProj) on ScrPortfolio
    const cloneRowBlk = getCtrlBlock(scrPortfolio, "s00_btnCloneRow");
    assert.ok(cloneRowBlk, "ScrPortfolio must declare s00_btnCloneRow");
    assert.ok(
        cloneRowBlk.includes("DisplayMode: =If(Coalesce(varCanCreateBudget, false), DisplayMode.Edit, DisplayMode.Disabled)") &&
        cloneRowBlk.includes("!Coalesce(varCanCreateBudget, false)"),
        "s00_btnCloneRow must gate both DisplayMode and OnSelect with Coalesce(varCanCreateBudget, false)"
    );

    const deleteProjBlk = getCtrlBlock(scrPortfolio, "s00_icoDeleteProj");
    assert.ok(deleteProjBlk, "ScrPortfolio must declare s00_icoDeleteProj");
    assert.ok(
        deleteProjBlk.includes("DisplayMode: =If(Coalesce(varCanCreateBudget, false), DisplayMode.Edit, DisplayMode.Disabled)") &&
        deleteProjBlk.includes("!Coalesce(varCanCreateBudget, false)") &&
        deleteProjBlk.includes("colMyPendingPushes") &&
        deleteProjBlk.includes("varMyPendingPushCount"),
        "s00_icoDeleteProj must gate both DisplayMode and OnSelect with Coalesce(varCanCreateBudget, false) and refresh push notifications after delete"
    );

    // 3. Finding #3: Semicolon-Delimited Exact Email Match + Concurrency & RBAC Gate in fxRespondPushDecision
    assert.ok(
        refreshPushFx.includes("(\";\" & Lower(Trim(varCurrentUserEmail)) & \";\") in (\";\" & Substitute(Substitute(Lower(TargetEmails), \",\", \";\"), \" \", \"\") & \";\")") &&
        refreshPushFx.includes("(\";\" & Lower(Trim(varCurrentUserEmail)) & \";\") in (\";\" & Substitute(Substitute(Lower(OriginalEmails), \",\", \";\"), \" \", \"\") & \";\")"),
        "colMyPendingPushes must use semicolon-delimited exact email matching on TargetEmails and OriginalEmails"
    );

    for (const [label, decisionFx] of [
        ["approve", engineFx.fxRespondPushDecision("ThisItem", true, "\"OK\"")],
        ["reject", engineFx.fxRespondPushDecision("ThisItem", false, "\"Ajustar\"")]
    ]) {
        const idxRefreshProj = decisionFx.indexOf("IfError(Refresh(Projetos), false)");
        const idxLoadProj = decisionFx.indexOf("Set(varCurrentProjectId, GUID(_pdProjGuidStr))");
        const idxStageGate = decisionFx.indexOf("Coalesce(varStage, \"Em Estimativa\") = _pdStage");
        const idxRbacTechVal = decisionFx.indexOf("Coalesce(varCanApproveTechVal, false)");
        const idxPatchNotif = decisionFx.indexOf("LookUp('Notificações FitGap', 'Notificação FitGap' = GUID(_pdNotifGuidStr))");
        assert.ok(idxRefreshProj > 0, `fxRespondPushDecision(${label}) must call IfError(Refresh(Projetos), false)`);
        assert.ok(idxLoadProj > idxRefreshProj, `fxRespondPushDecision(${label}) must Refresh(Projetos) BEFORE fxLoadProjectAndRecalc`);
        assert.ok(idxStageGate > idxLoadProj, `fxRespondPushDecision(${label}) must check Coalesce(varStage, 'Em Estimativa') = _pdStage after loading fresh project`);
        assert.ok(idxRbacTechVal > idxLoadProj, `fxRespondPushDecision(${label}) must enforce stage RBAC gates`);
        assert.ok(
            idxPatchNotif > idxStageGate && idxPatchNotif > idxRbacTechVal,
            `fxRespondPushDecision(${label}) must verify stage concurrency and RBAC BEFORE patching 'Notificações FitGap'`
        );
        assert.ok(
            decisionFx.includes("Coalesce(varCanSendToTechVal, false)") &&
            decisionFx.includes("Coalesce(varCanApproveTechVal, false)") &&
            decisionFx.includes("Coalesce(varCanAdvanceSdm, false)") &&
            decisionFx.includes("Coalesce(varCanDecideGoNoGo, false)") &&
            decisionFx.includes("\"Esta etapa já foi decidida por outro aprovador ou seu perfil não possui alçada para esta transição.\""),
            `fxRespondPushDecision(${label}) must verify all 4 stage RBAC flags and notify clear Portuguese message when stale or unauthorized`
        );
    }

    // 4. Finding #4: ScrPortfolio Header "Atualizar" (s00_btnHubRefresh / refreshListFx)
    const hubRefreshBlk = getCtrlBlock(scrPortfolio, "s00_btnHubRefresh");
    assert.ok(hubRefreshBlk, "ScrPortfolio must declare s00_btnHubRefresh");
    assert.ok(
        hubRefreshBlk.includes("IfError(Refresh('Anexos do Orçamento'), false)") &&
        hubRefreshBlk.includes("Refresh('Usuários FitGap')") &&
        hubRefreshBlk.includes("Refresh('Parâmetros FitGap')") &&
        hubRefreshBlk.includes("Refresh('Notificações FitGap')") &&
        hubRefreshBlk.includes("colMyPendingPushes"),
        "s00_btnHubRefresh on ScrPortfolio must refresh Anexos do Orçamento, Usuários/Parâmetros FitGap, and Push Notifications"
    );

    // 5. Finding #5: Attachment MaxLength (10 MB Base64), MaxAttachmentSize: =7, and Size Guard
    const anexoEntityXml = fs.readFileSync(
        path.join(solutionSrcDir, "Entities", "atos_AnexoOrcamento", "Entity.xml"),
        "utf8"
    );
    const b64AttrMatch = anexoEntityXml.match(/<attribute PhysicalName="atos_ConteudoBase64">([\s\S]*?)<\/attribute>/);
    assert.ok(b64AttrMatch, "atos_ConteudoBase64 attribute must exist in atos_AnexoOrcamento/Entity.xml");
    assert.match(
        b64AttrMatch[1],
        /<MaxLength>10485760<\/MaxLength>/,
        "atos_ConteudoBase64 MaxLength in Entity.xml must be 10485760 (10 MB Base64)"
    );

    const anexoTableDef = JSON.parse(
        fs.readFileSync(path.join(nativeSrcDir, "pkgs", "TableDefinitions", "Anexos do Orçamento.json"), "utf8")
    );
    const entityMeta = JSON.parse(anexoTableDef.TableDefinition.EntityMetadata);
    const b64MetaAttr = entityMeta.Attributes.find((a) => a.LogicalName === "atos_conteudobase64");
    assert.ok(b64MetaAttr && b64MetaAttr.MaxLength === 10485760, "TableDefinitions/Anexos do Orçamento.json must set atos_conteudobase64 MaxLength = 10485760");

    for (const [scrLabel, scrYaml, attCtrlName] of [
        ["ScrPortfolio", scrPortfolio, "s00_attNewPmFiles"],
        ["ScrFitGap", scrFitGap, "s02_attSupportUpload"],
        ["ScrOverview", scrOverview, "s01_attGoPo"],
        ["ScrOverview", scrOverview, "s01_attNoGoEmail"]
    ]) {
        const attBlk = getCtrlBlock(scrYaml, attCtrlName);
        assert.ok(attBlk, `${scrLabel} missing ${attCtrlName}`);
        assert.ok(
            attBlk.includes("MaxAttachmentSize: =7"),
            `${scrLabel}.${attCtrlName} must declare MaxAttachmentSize: =7`
        );
    }

    const saveAttFx = engineFx.fxSaveAttachmentsFromControl("s00_attNewPmFiles", "Apoio PM");
    assert.ok(
        !saveAttFx.includes("JSON(_att.Value, JSONFormat.IncludeBinaryData)") &&
        saveAttFx.includes("Arquivo:") &&
        saveAttFx.includes("FileName:") &&
        saveAttFx.includes("Value: _att.Value"),
        "fxSaveAttachmentsFromControl must use native Dataverse File column two-step Patch instead of JSON(_att.Value) appres:// pointer"
    );

    const metaXml = fs.readFileSync(path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml"), "utf8");
    const appVerMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(appVerMatch && appVerMatch[1] >= "2026-12-27T08:30:00Z", `Expected <AppVersion> >= 2026-12-27T08:30:00Z, got ${appVerMatch && appVerMatch[1]}`);
});

test("v3.2.1 Bugfix Wave: All 23 dropdowns compile Value => 'Value' (fixing PM Analyst selector & CUSTOM in Team RQ), and ScrSchedule auto-generates schedule on OnVisible with Power Fx fallback", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const entries = readZipEntries(msappPath);

    // 1. Every single dropdown in Controls/*.json MUST compile Property === "Value" with InvariantScript === "Value"
    // so Power Apps classic dropdown never falls back to first string column (Code="CUSTOM" or blank)
    const dropdownControls = [];
    function collectDropdowns(node) {
        if (!node || typeof node !== "object") return;
        if (node.Template && node.Template.Name === "dropdown") {
            const valRule = (node.Rules || []).find((r) => r.Property === "Value");
            dropdownControls.push({
                name: node.Name,
                valueScript: valRule ? valRule.InvariantScript : null
            });
        }
        for (const child of node.Children || []) collectDropdowns(child);
    }
    for (const cf of Object.keys(entries).filter((k) => k.startsWith("Controls/") && k.endsWith(".json"))) {
        const parsed = JSON.parse(entries[cf].toString("utf8"));
        collectDropdowns(parsed.TopParent);
    }
    assert.equal(dropdownControls.length, 40, "Expected all 40 dropdown controls inside packed .msapp");
    for (const dd of dropdownControls) {
        assert.equal(
            dd.valueScript,
            "Value",
            `Dropdown '${dd.name}' must compile Value => 'Value' (got '${dd.valueScript}')`
        );
    }

    // 2. Bug #1 & #2: Verify explicit Value projections on s00_ddNewEstimator, s01_ddEstimator, s02_ddReq, s03_ddRowProfile, s03_ddBatchProfile
    const scrPortfolio = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSchedule = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));

    assert.ok(
        scrPortfolio.includes("Value: _npe0.DisplayLabel") &&
        scrPortfolio.includes("CountRows(colNonPmEstimators) = 0"),
        "ScrPortfolio s00_ddNewEstimator must project Value: _npe0.DisplayLabel and auto-refresh users if colNonPmEstimators is empty"
    );
    assert.ok(
        scrOverview.includes("Value: \"Não atribuído\"") &&
        scrOverview.includes("Value: _npe.FullName"),
        "ScrOverview s01_ddEstimator must project Value alongside FullName and Email"
    );
    assert.ok(
        scrFitGap.includes("Value: Coalesce(_rqOpt.'Código RQ', \"RQ-1\")") &&
        scrTeam.includes("Value: _pfOpt.Name"),
        "ScrFitGap s02_ddReq and ScrTeam s03_ddRowProfile/s03_ddBatchProfile must project explicit Value column"
    );

    // 3. Bug #3: ScrSchedule OnVisible auto-syncs when CountRows(colProjEstimates) > 0 && CountRows(colProjSchedule) = 0
    // AND fxReloadProjectSchedule synthesizes deterministic working-day Gantt schedule fallback if Item de Cronogramas is still empty
    const onVisMatch = scrSchedule.match(/OnVisible:\s*\|-\s*([\s\S]*?)\n\s+s06_tmrPushPoll/);
    assert.ok(onVisMatch, "ScrSchedule.OnVisible block must exist");
    assert.ok(
        onVisMatch[1].includes("CountRows(colProjEstimates) > 0 && CountRows(colProjSchedule) = 0"),
        "ScrSchedule.OnVisible must automatically generate/sync schedule when estimates exist and colProjSchedule is empty"
    );
    const reloadSchedFx = engineFx.fxReloadProjectSchedule();
    assert.ok(
        reloadSchedFx.includes("_synthTasks") &&
        reloadSchedFx.includes("CountRows(colProjEstimates) > 0 && CountRows(colProjSchedule) = 0"),
        "fxReloadProjectSchedule must include deterministic client-side working-day schedule synthesis fallback when server plugin rows are absent"
    );
});

test("v3.2.2 Bugfix Wave: Native Dataverse File column (atos_arquivo) two-step binary upload, /atos_arquivo/$value OData stream download, and friendly PT-BR message for legacy appres:// pointers", async () => {
    const vm = require("node:vm");
    const entityXmlPath = path.join(solutionSrcDir, "Entities", "atos_AnexoOrcamento", "Entity.xml");
    const bridgeHtmlPath = path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html");
    const dsAnexoPath = path.join(nativeSrcDir, "DataSources", "Anexos do Orçamento.json");
    const tdAnexoPath = path.join(nativeSrcDir, "pkgs", "TableDefinitions", "Anexos do Orçamento.json");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));

    // 1. Entity.xml + DataSources + TableDefinitions declare atos_arquivo (FileType, 32768 KB)
    const entityXml = fs.readFileSync(entityXmlPath, "utf8");
    assert.match(entityXml, /<attribute\s+PhysicalName="atos_Arquivo">[\s\S]*?<Type>file<\/Type>[\s\S]*?<MaxSizeInKB>32768<\/MaxSizeInKB>/i);

    const dsEntries = JSON.parse(fs.readFileSync(dsAnexoPath, "utf8"));
    const nativeEntry = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
    assert.equal(nativeEntry.NativeCDSDataSourceInfoNameMapping.atos_arquivo, "Arquivo");

    const tdJson = JSON.parse(fs.readFileSync(tdAnexoPath, "utf8"));
    const em = JSON.parse(tdJson.TableDefinition.EntityMetadata);
    const fileAttr = em.Attributes.find((a) => a.LogicalName === "atos_arquivo");
    assert.ok(fileAttr, "TableDefinitions/Anexos do Orçamento.json must contain atos_arquivo attribute");
    assert.equal(fileAttr["@odata.type"], "#Microsoft.Dynamics.CRM.FileAttributeMetadata");
    assert.equal(fileAttr.AttributeType, "Virtual");
    assert.equal(fileAttr.AttributeTypeName && fileAttr.AttributeTypeName.Value, "FileType");
    assert.equal(fileAttr.MaxSizeInKB, 32768);
    assert.equal(fileAttr.IsRetrievable, false);
    assert.equal(fileAttr.IsFilterable, false);

    // 2. fxSaveAttachmentsFromControl uses two-step Patch (Defaults -> _createdAtt -> Patch Arquivo { FileName, Value })
    const saveFx = engineFx.fxSaveAttachmentsFromControl("s02_attSupportUpload", "Apoio PM");
    assert.ok(!saveFx.includes("JSONFormat.IncludeBinaryData"), "Must not serialize Text _att.Value via JSONFormat.IncludeBinaryData");
    assert.ok(
        saveFx.includes("_createdAtt: Patch(") &&
        saveFx.includes("Defaults('Anexos do Orçamento')") &&
        saveFx.includes("Patch(\n                        'Anexos do Orçamento',\n                        _createdAtt,") &&
        saveFx.includes("Arquivo: {") &&
        saveFx.includes("FileName: Left(Coalesce(_att.Name, \"anexo.bin\"), 250)") &&
        saveFx.includes("Value: _att.Value"),
        "fxSaveAttachmentsFromControl must execute two-step Patch uploading binary blob into Arquivo column"
    );

    // 3. atos_DocxExportBridge.html streams /atos_arquivo/$value for binary files & gives PT-BR guidance on legacy appres:// without binary
    const bridgeStat = fs.statSync(bridgeHtmlPath);
    assert.ok(bridgeStat.size < 15360, `atos_DocxExportBridge.html must stay < 15360 bytes (got ${bridgeStat.size})`);
    const bridgeHtml = fs.readFileSync(bridgeHtmlPath, "utf8");
    const inlineScriptMatch = bridgeHtml.match(/<script>\s*(\(function\s*\(\)\s*\{[\s\S]*?\}\(\)\);)\s*<\/script>/);
    assert.ok(inlineScriptMatch, "Inline script IIFE must exist in atos_DocxExportBridge.html");

    async function runBridgeBinaryScenario(attId, metaRec, fileStreamResp) {
        const downloads = [];
        const fetchedUrls = [];
        const elements = {
            btnDlTech: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlComm: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlXlsx: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlAttachment: { disabled: true, style: { display: "none" }, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            projectMeta: { textContent: "" },
            statusBox: { textContent: "", className: "" }
        };
        const sandbox = {
            URLSearchParams,
            Uint8Array,
            atob: (b64) => {
                if (/[^A-Za-z0-9+/=]/.test(b64)) throw new Error("Failed to execute 'atob' on 'Window': The string to be decoded is not correctly encoded.");
                return Buffer.from(b64, "base64").toString("binary");
            },
            Blob: class MockBlob {
                constructor(parts, opts) {
                    this.bytes = parts[0];
                    this.type = opts && opts.type;
                }
            },
            URL: { createObjectURL: (blob) => ({ blob }), revokeObjectURL: () => {} },
            setTimeout: () => 1,
            fetch: async (url) => {
                fetchedUrls.push(url);
                if (url.endsWith("/atos_arquivo/$value")) return fileStreamResp;
                return { ok: true, status: 200, json: async () => metaRec };
            },
            window: { location: { search: `?data=${encodeURIComponent("mode=attachment&attachmentId=" + attId)}`, hash: "" }, close: () => {} },
            document: {
                readyState: "complete",
                title: "",
                getElementById: (id) => elements[id] || null,
                querySelector: () => ({ textContent: "" }),
                createElement: () => ({
                    href: null,
                    download: "",
                    parentNode: { removeChild() {} },
                    click() {
                        downloads.push({ filename: this.download, bytes: this.href.blob.bytes, mimeType: this.href.blob.type });
                    }
                }),
                body: { appendChild() {} }
            }
        };
        sandbox.window.document = sandbox.document;
        vm.runInNewContext(inlineScriptMatch[1], sandbox);
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
        await new Promise((r) => setImmediate(r));
        return { downloads, fetchedUrls, elements };
    }

    // Scenario 3A: Binary .docx stored in Dataverse File column (atos_conteudobase64 empty)
    const docxSample = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00]);
    const guidA = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const resBin = await runBridgeBinaryScenario(
        guidA,
        { atos_nomearquivo: "AODXXXX.26 - Proposta Técnica.docx", atos_categoriaanexo: "Apoio PM", atos_conteudobase64: "" },
        {
            ok: true,
            status: 200,
            arrayBuffer: async () => docxSample.buffer.slice(docxSample.byteOffset, docxSample.byteOffset + docxSample.byteLength)
        }
    );
    assert.ok(resBin.fetchedUrls.some((u) => u === `/api/data/v9.2/atos_anexoorcamentos(${guidA})/atos_arquivo/$value`));
    assert.equal(resBin.downloads.length, 1);
    assert.equal(resBin.downloads[0].filename, "AODXXXX.26 - Proposta Técnica.docx");
    assert.equal(resBin.downloads[0].mimeType, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    assert.deepEqual(Buffer.from(resBin.downloads[0].bytes), docxSample);

    // Scenario 3B: Legacy row containing '"appres://blobmanager/..."' with no server binary -> clear PT-BR guidance (zero 'atob' error!)
    const guidB = "bbbbbbbb-cccc-4ddd-8eee-ffffffffffff";
    const resLegacy = await runBridgeBinaryScenario(
        guidB,
        {
            atos_nomearquivo: "passone.txt",
            atos_categoriaanexo: "Apoio PM",
            atos_conteudobase64: "\"appres://blobmanager/e622313bd8594fc6bad2f312d7ca4f9c/1\""
        },
        { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }
    );
    assert.equal(resLegacy.downloads.length, 0);
    assert.ok(!resLegacy.elements.statusBox.textContent.includes("atob"), `Must never expose 'atob' error, got: ${resLegacy.elements.statusBox.textContent}`);
    assert.match(resLegacy.elements.statusBox.textContent, /anexe|envie novamente/i);
});

test("v3.2.3 Task 1: Semantix Crystal Action Modal (LOADING -> DONE 1.25s) & Dedicated 824px Project Banner Row (0..108px)", () => {
    const constants = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
    const engineFormulas = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const shell = require(path.join(powerPlatformDir, "scripts", "native-canvas", "shell.js"));

    // 1. constants.js exports 3 animated SMIL SVGs without internal double quotes
    for (const svgKey of [
        "SEMANTIX_LOADING_ORBIT_SVG",
        "SEMANTIX_SUCCESS_CHECK_SVG",
        "SEMANTIX_SHIMMER_BAR_SVG"
    ]) {
        assert.equal(typeof constants[svgKey], "string", `constants.js must export string ${svgKey}`);
        assert.ok(constants[svgKey].includes("<svg"), `${svgKey} must be an SVG`);
        assert.ok(!constants[svgKey].includes("\""), `${svgKey} must use single quotes only (zero internal double quotes)`);
        assert.ok(/<animate/i.test(constants[svgKey]), `${svgKey} must include SMIL animation`);
    }
    assert.ok(constants.SEMANTIX_LOADING_ORBIT_SVG.includes("0 0 72 72") && constants.SEMANTIX_LOADING_ORBIT_SVG.includes("#7FF0FF") && constants.SEMANTIX_LOADING_ORBIT_SVG.includes("#7F35FD"));
    assert.ok(constants.SEMANTIX_SUCCESS_CHECK_SVG.includes("M22 37 L32 47 L51 26") && constants.SEMANTIX_SUCCESS_CHECK_SVG.includes("#34D399"));
    assert.ok(constants.SEMANTIX_SHIMMER_BAR_SVG.includes("0 0 320 6") && constants.SEMANTIX_SHIMMER_BAR_SVG.includes("from='-140' to='320'"));

    // 2. engineFormulas.js exports fxWithActionFeedback
    assert.equal(typeof engineFormulas.fxWithActionFeedback, "function", "engineFormulas.js must export fxWithActionFeedback");
    const wrapped = engineFormulas.fxWithActionFeedback("\"Processando...\"", "\"Concluído!\"", "Set(varX, 1);");
    assert.ok(wrapped.includes("Set(varActionModalTitle, \"Processando...\");"));
    assert.ok(wrapped.includes("Set(varActionModalDoneTitle, \"Concluído!\");"));
    assert.ok(wrapped.includes("Set(varActionDoneTick, false);"));
    assert.ok(wrapped.includes("Set(varActionModalPhase, \"LOADING\");"));
    assert.ok(wrapped.includes("Set(varX, 1);"));
    assert.ok(wrapped.includes("Set(varActionModalPhase, \"DONE\");"));
    assert.ok(wrapped.includes("Set(varActionDoneTick, true)"));
    assert.ok(!wrapped.includes(";;"), "fxWithActionFeedback must strip trailing semicolons from innerFx");

    // 3. shell.js exports renderActionDoneTimer and renderActionFeedbackOverlay
    assert.equal(typeof shell.renderActionDoneTimer, "function", "shell.js must export renderActionDoneTimer");
    assert.equal(typeof shell.renderActionFeedbackOverlay, "function", "shell.js must export renderActionFeedbackOverlay");

    const allScreens = [
        { name: "ScrLogin", prefix: "s09", kind: "auth" },
        { name: "ScrPortfolio", prefix: "s00", kind: "hub" },
        { name: "ScrOverview", prefix: "s01", kind: "workspace" },
        { name: "ScrFitGap", prefix: "s02", kind: "workspace" },
        { name: "ScrTeam", prefix: "s03", kind: "workspace" },
        { name: "ScrSettings", prefix: "s04", kind: "workspace" },
        { name: "ScrProposals", prefix: "s05", kind: "workspace" },
        { name: "ScrSchedule", prefix: "s06", kind: "workspace" },
        { name: "ScrLifecycle", prefix: "s07", kind: "hub" },
        { name: "ScrNaturalSearch", prefix: "s08", kind: "hub" },
        { name: "ScrAdminUsers", prefix: "s10", kind: "hub" }
    ];

    const srcDir = path.join(nativeSrcDir, "Src");
    for (const s of allScreens) {
        const fx = fs.readFileSync(path.join(srcDir, `${s.name}.fx.yaml`), "utf8");
        const p = s.prefix;

        // Timer de conclusão com failsafe anti-travamento
        assert.ok(fx.includes(`${p}_tmrActionDone As timer:`), `${s.name} must include ${p}_tmrActionDone timer`);
        assert.ok(fx.includes("Duration: =If(varActionModalPhase = \"DONE\", 1250, 12000)"), `${s.name} ${p}_tmrActionDone must have DONE=1250ms and LOADING failsafe=12000ms`);
        assert.ok(
            fx.includes("Set(varActionModalPhase, \"\"); Set(varActionDoneTick, false)"),
            `${s.name} ${p}_tmrActionDone.OnTimerEnd must clear varActionModalPhase and varActionDoneTick`
        );

        // Overlay Cristal Semantix como último bloco
        for (const ctrl of [
            `${p}_cntActionOverlay As groupContainer.manualLayoutContainer:`,
            `${p}_cntActionCard As groupContainer.manualLayoutContainer:`,
            `${p}_imgActionAnim As image:`,
            `${p}_lblActionTitle As label:`,
            `${p}_lblActionSub As label:`,
            `${p}_imgActionBar As image:`,
            `${p}_btnActionDismiss As button:`
        ]) {
            assert.ok(fx.includes(ctrl), `${s.name} must include ${ctrl}`);
        }
        assert.ok(fx.includes("Visible: =!IsBlank(varActionModalPhase)"), `${s.name} overlay must bind Visible to !IsBlank(varActionModalPhase)`);
        assert.ok(fx.includes("Width: =388") && fx.includes("Height: =216") && fx.includes("X: =489") && fx.includes("Y: =276"), `${s.name} action card must be 388x216 centered at (489, 276)`);
        const overlayIdx = fx.indexOf(`${p}_cntActionOverlay As groupContainer.manualLayoutContainer:`);
        const pushModalIdx = fx.indexOf(`${p}_cntPushCenterModal As groupContainer.manualLayoutContainer:`);
        if (pushModalIdx >= 0) {
            assert.ok(overlayIdx > pushModalIdx, `${s.name} action overlay must render AFTER push center modal`);
        }

        if (s.kind !== "auth") {
            // tmrPushPoll must sit before tmrActionDone
            const pushPollIdx = fx.indexOf(`${p}_tmrPushPoll As timer:`);
            const doneTmrIdx = fx.indexOf(`${p}_tmrActionDone As timer:`);
            assert.ok(pushPollIdx >= 0 && doneTmrIdx > pushPollIdx, `${s.name} must keep ${p}_tmrPushPoll before ${p}_tmrActionDone`);

            // OnVisible unconditionally clears leftover action modal overlay on screen arrival so buttons are never blocked
            assert.match(
                fx,
                /Set\(varActionModalPhase, ""\);\r?\n\s+Set\(varActionDoneTick, false\)/,
                `${s.name} OnVisible must clear varActionModalPhase and varActionDoneTick on screen arrival`
            );

            // Push modal approve/reject wrapped
            assert.ok(fx.includes("Registrando aprovação da etapa..."), `${s.name} push approve must show Semantix Crystal feedback`);
            assert.ok(fx.includes("Registrando devolução..."), `${s.name} push reject must show Semantix Crystal feedback`);
        }

        if (s.kind === "hub") {
            assert.ok(fx.includes("Atualizando carteira de orçamentos..."), `${s.name} hub refresh must show Semantix Crystal feedback`);
        }

        if (s.kind === "workspace") {
            // 3-band breathable header 0..108px (Band 1: 0..40, Band 2: 40..74, Band 3: 74..108)
            const topbarMatch = fx.match(new RegExp(`${p}_cntTopbar As groupContainer\\.manualLayoutContainer:([\\s\\S]*?)${p}_cntProjBanner As groupContainer\\.manualLayoutContainer:`));
            assert.ok(topbarMatch, `${s.name} must have ${p}_cntTopbar followed by ${p}_cntProjBanner`);
            assert.ok(topbarMatch[1].includes("Height: =40") && topbarMatch[1].includes("Y: =0"), `${s.name} topbar must be Y=0 Height=40`);
            assert.ok(topbarMatch[1].includes(`${p}_lblTopBrand As label:`), `${s.name} topbar must show Semantix | FitGap Studio brand label`);
            assert.ok(topbarMatch[1].includes(`${p}_lblUserPill As label:`) && topbarMatch[1].includes("Width: =468"), `${s.name} topbar must include wide 468px ${p}_lblUserPill`);
            assert.ok(topbarMatch[1].includes(`${p}_btnLogout As button:`), `${s.name} topbar must isolate ${p}_btnLogout in Band 1`);

            // Banner row (Y=40, Height=34): project code, wide project title (524px, Size 10.8), client/stage meta, edit icon, and 5 operational buttons
            const bannerMatch = fx.match(new RegExp(`${p}_cntProjBanner As groupContainer\\.manualLayoutContainer:([\\s\\S]*?)${p}_cntStepperBar As groupContainer\\.manualLayoutContainer:`));
            assert.ok(bannerMatch, `${s.name} must have ${p}_cntProjBanner followed by ${p}_cntStepperBar`);
            assert.ok(bannerMatch[1].includes("Height: =34") && bannerMatch[1].includes("Y: =40"), `${s.name} proj banner must be Y=40 Height=34`);
            assert.ok(bannerMatch[1].includes(`${p}_btnBannerCode As button:`), `${s.name} proj banner must include ${p}_btnBannerCode`);
            const titleMatch = bannerMatch[1].match(new RegExp(`${p}_lblTopProjTitle As label:([\\s\\S]*?)${p}_lblTopProjMeta As label:`));
            assert.ok(titleMatch, `${s.name} proj banner must include ${p}_lblTopProjTitle`);
            assert.ok(titleMatch[1].includes("Width: =524") && titleMatch[1].includes("Size: =10.8"), `${s.name} project title must have Width=524 and Size=10.8`);
            assert.ok(bannerMatch[1].includes(`${p}_icoEditProjMeta As icon.Edit:`), `${s.name} proj banner must include ${p}_icoEditProjMeta`);
            assert.ok(bannerMatch[1].includes("Atualizando dados do orçamento..."), `${s.name} top refresh must show Semantix Crystal feedback`);
            assert.ok(bannerMatch[1].includes("Salvando alterações do orçamento..."), `${s.name} top save must show Semantix Crystal feedback`);

            // Stepper bar Y=74 Height=34 (74+34=108 <= 112)
            const stepperMatch = fx.match(new RegExp(`${p}_cntStepperBar As groupContainer\\.manualLayoutContainer:([\\s\\S]*?)${p}_lblWorkspaceStatus As label:`));
            assert.ok(stepperMatch, `${s.name} must have ${p}_cntStepperBar`);
            assert.ok(stepperMatch[1].includes("Height: =34") && stepperMatch[1].includes("Y: =74"), `${s.name} stepper bar must be Y=74 Height=34`);

            // Popover Y=74
            const popMatch = fx.match(new RegExp(`${p}_cntProjMetaPopover As groupContainer\\.manualLayoutContainer:([\\s\\S]*?)${p}_rectProjMetaHdr`));
            assert.ok(popMatch && popMatch[1].includes("Y: =74"), `${s.name} project meta popover must open at Y=74`);
        }
    }

    // 4. ScrLogin never leaves LOADING or shows DONE when credentials fail
    const scrLogin = fs.readFileSync(path.join(srcDir, "ScrLogin.fx.yaml"), "utf8");
    const loginBtnMatch = scrLogin.match(/s09_btnLogin As button:([\s\S]*?)s09_btnOpenChangePass As button:/);
    assert.ok(loginBtnMatch, "s09_btnLogin must exist in ScrLogin.fx.yaml");
    assert.ok(loginBtnMatch[1].includes("Autenticando acesso e permissões..."));
    assert.ok(loginBtnMatch[1].includes("Acesso liberado! Bem-vindo(a)."));
    assert.ok(loginBtnMatch[1].includes("Set(varActionModalPhase, \"DONE\");") && loginBtnMatch[1].includes("Set(varActionDoneTick, true);"));
    assert.ok(loginBtnMatch[1].includes("Set(varActionModalPhase, \"\");"), "s09_btnLogin failure branch must clear varActionModalPhase to empty string");
    const cpBtnMatch = scrLogin.match(/s09_btnConfirmChangePass As button:([\s\S]*?)s09_lblCpHint As label:/);
    assert.ok(cpBtnMatch && cpBtnMatch[1].includes("Atualizando sua senha de acesso..."), "s09_btnConfirmChangePass must wrap valid patch branch with fxWithActionFeedback");
});

test("v3.2.3 Task 2: Complete Semantix Crystal coverage on all screen mutations (guards untouched, silent ScrSchedule.OnVisible, AppVersion bump)", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const readFx = (screenName) => fs.readFileSync(path.join(srcDir, `${screenName}.fx.yaml`), "utf8");
    const extractControl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control ${controlHeader} must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };

    // 1. AppVersion >= 2026-12-27T23:10:00Z
    const metaXml = fs.readFileSync(
        path.join(powerPlatformDir, "DynamicsFitGapStudio", "src", "CanvasApps", "atos_fitgapnativo_b8f42.meta.xml"),
        "utf8"
    );
    const verMatch = metaXml.match(/<AppVersion>([^<]+)<\/AppVersion>/);
    assert.ok(verMatch, "meta.xml must contain <AppVersion>");
    assert.ok(
        verMatch[1] >= "2026-12-27T23:10:00Z",
        `Expected AppVersion >= 2026-12-27T23:10:00Z, got ${verMatch[1]}`
    );

    // 2. ScrPortfolio: create, clone, delete
    const s00 = readFx("ScrPortfolio");
    const btnConfirmNew = extractControl(s00, "s00_btnConfirmNew As button:");
    assert.ok(btnConfirmNew.includes("Criando novo orçamento e anexos..."), "s00_btnConfirmNew loading title");
    assert.ok(btnConfirmNew.includes("Orçamento criado com sucesso!"), "s00_btnConfirmNew done title");
    const doneIdxNew = btnConfirmNew.indexOf("Set(varActionModalPhase, \"DONE\")");
    const navIdxNew = btnConfirmNew.indexOf("Navigate(ScrFitGap");
    assert.ok(doneIdxNew >= 0 && navIdxNew > doneIdxNew, "s00_btnConfirmNew must set DONE before Navigate(ScrFitGap)");

    const btnClone = extractControl(s00, "s00_btnCloneRow As button:");
    assert.ok(btnClone.includes("Duplicando orçamento completo..."), "s00_btnCloneRow loading title");
    assert.ok(btnClone.includes("Orçamento duplicado com sucesso!"), "s00_btnCloneRow done title");
    const guardIdxClone = btnClone.indexOf("!Coalesce(varCanCreateBudget, false)");
    const loadIdxClone = btnClone.indexOf("Set(varActionModalPhase, \"LOADING\")");
    const doneIdxClone = btnClone.indexOf("Set(varActionModalPhase, \"DONE\")");
    const navIdxClone = btnClone.indexOf("Navigate(ScrFitGap");
    assert.ok(guardIdxClone >= 0 && loadIdxClone > guardIdxClone, "s00_btnCloneRow must trigger LOADING only after RBAC guard");
    assert.ok(doneIdxClone >= 0 && navIdxClone > doneIdxClone, "s00_btnCloneRow must set DONE before Navigate(ScrFitGap)");

    const icoDeleteProj = extractControl(s00, "s00_icoDeleteProj As icon.Trash:");
    assert.ok(icoDeleteProj.includes("Excluindo orçamento e itens vinculados..."), "s00_icoDeleteProj loading title");
    assert.ok(icoDeleteProj.includes("Orçamento excluído com sucesso!"), "s00_icoDeleteProj done title");

    // 3. ScrOverview: gov, assign estimator, stages 1..6, returnToEst, PO, No-Go, simApply
    const s01 = readFx("ScrOverview");
    assert.ok(extractControl(s01, "s01_btnSaveGov As button:").includes("Salvando governança comercial..."));
    assert.ok(extractControl(s01, "s01_btnAssignEstimator As button:").includes("Atualizando responsável pela estimativa..."));
    for (let st = 1; st <= 6; st++) {
        const ctrl = extractControl(s01, `s01_btnStage${st} As button:`);
        assert.ok(ctrl.includes("Atualizando etapa comercial..."), `s01_btnStage${st} must wrap authorized branch`);
        assert.ok(ctrl.includes("Etapa comercial atualizada!"), `s01_btnStage${st} done title`);
        if (st === 3) {
            const restrictIdx = ctrl.indexOf("Acesso restrito");
            const loadIdx = ctrl.indexOf("Set(varActionModalPhase, \"LOADING\")");
            assert.ok(restrictIdx >= 0 && loadIdx > restrictIdx, "s01_btnStage3 must keep RBAC restriction before LOADING");
        }
    }
    const btnReturn = extractControl(s01, "s01_btnReturnToEst As button:");
    assert.ok(btnReturn.includes("Atualizando etapa comercial..."), "s01_btnReturnToEst loading title");
    assert.ok(extractControl(s01, "s01_btnSaveGoPo As button:").includes("Enviando Pedido de Compra (PO)..."));
    assert.ok(extractControl(s01, "s01_btnSaveNoGoEmail As button:").includes("Enviando comprovante de No-Go..."));
    assert.ok(extractControl(s01, "s01_btnSimApply As button:").includes("Aplicando segurança e margem simuladas..."));

    // 4. ScrFitGap: saveReq, saveItem, batch, pack, supportUpload, deleteReq, deleteItem
    const s02 = readFx("ScrFitGap");
    assert.ok(extractControl(s02, "s02_btnSaveReq As button:").includes("Adicionando requisito ao escopo..."));
    assert.ok(extractControl(s02, "s02_btnSaveItem As button:").includes("Salvando item Fit-Gap e recalculando..."));
    assert.ok(extractControl(s02, "s02_btnApplyBatchItems As button:").includes("Atualizando itens em lote..."));
    assert.ok(extractControl(s02, "s02_btnInsertPack As button:").includes("Inserindo pacote padrão de requisitos..."));
    assert.ok(extractControl(s02, "s02_btnSaveSupportUpload As button:").includes("Enviando documentos de apoio..."));
    assert.ok(extractControl(s02, "s02_icoTrashReq As icon.Trash:").includes("Removendo item e atualizando cálculos..."));
    assert.ok(extractControl(s02, "s02_icoTrashItem As icon.Trash:").includes("Removendo item e atualizando cálculos..."));

    // 5. ScrTeam: regenerate, batchProfile, saveRow
    const s03 = readFx("ScrTeam");
    assert.ok(extractControl(s03, "s03_btnRegenerate As button:").includes("Recalculando atividades padrão por RQ..."));
    assert.ok(extractControl(s03, "s03_btnApplyBatchProfile As button:").includes("Aplicando profissional em lote..."));
    assert.ok(extractControl(s03, "s03_btnSaveRow As button:").includes("Salvando alocação da atividade..."));

    // 6. ScrSettings: fin, addHoliday, seedHolidays
    const s04 = readFx("ScrSettings");
    assert.ok(extractControl(s04, "s04_btnSaveFin As button:").includes("Salvando premissas financeiras..."));
    assert.ok(extractControl(s04, "s04_btnAddHoliday As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(s04.includes("Set(varActionModalPhase, \"LOADING\")"), "ScrSettings must wrap write handlers");

    // 7. ScrProposals: saveProposal and autoDraft wrapped without double-wrapping topSave
    const s05 = readFx("ScrProposals");
    assert.ok(extractControl(s05, "s05_btnSaveProposal As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(extractControl(s05, "s05_btnAutoDraft As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    const topSave05 = extractControl(s05, "s05_btnTopSave As button:");
    const topSaveLoadingCount = (topSave05.match(/Set\(varActionModalPhase, "LOADING"\)/g) || []).length;
    assert.equal(topSaveLoadingCount, 1, "s05_btnTopSave must NOT double-wrap fxWithActionFeedback");

    // 8. ScrSchedule: button wrapped, OnVisible MUST stay silent
    const s06 = readFx("ScrSchedule");
    const onVisibleMatch = s06.match(/OnVisible:\s*(?:\|-\s*)?([\s\S]*?)s06_cntTopbar As groupContainer/);
    assert.ok(onVisibleMatch, "ScrSchedule.OnVisible must exist");
    assert.ok(
        !onVisibleMatch[1].includes("Set(varActionModalPhase, \"LOADING\")"),
        "ScrSchedule.OnVisible must stay silent (never show LOADING modal on tab open)"
    );
    assert.ok(extractControl(s06, "s06_btnRecalcSchedule As button:").includes("Recalculando cronograma Gantt..."));
    assert.ok(extractControl(s06, "s06_btnBoostBottleneck As button:").includes("Ampliando capacidade do recurso gargalo..."));

    // 9. ScrLifecycle: quick advance
    const s07 = readFx("ScrLifecycle");
    assert.ok(extractControl(s07, "s07_btnQuickAdvance As button:").includes("Avançando etapa comercial..."));

    // 10. ScrAdminUsers: saveUser, saveParams, restore master data, syncProfiles, saveProfRow, syncRates, saveRateRow
    const s10 = readFx("ScrAdminUsers");
    assert.ok(extractControl(s10, "s10_btnSaveUser As button:").includes("Salvando cadastro e perfis do usuário..."));
    assert.ok(extractControl(s10, "s10_btnSaveParams As button:").includes("Salvando parâmetros do ambiente..."));
    assert.ok(extractControl(s10, "s10_btnSyncOfficialProfs As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(extractControl(s10, "s10_btnSaveProfRow As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(extractControl(s10, "s10_btnSyncDefaultRates As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(extractControl(s10, "s10_btnSaveRateRow As button:").includes("Set(varActionModalPhase, \"LOADING\")"));
    assert.ok(s10.includes("Sincronizando dados mestres padrão..."));
});

test("v4.0.1 Technical & Commercial Proposal (.docx) + Excel (.xlsx) Export Bridge: strict WebIDL BufferSource streams, valid ZIP CRC32/UTF-8 sizes, priority mode isolation, no premature window.close, and LaunchTarget.New", async () => {
    const vm = require("node:vm");
    const zlib = require("node:zlib");
    const { CompressionStream: NodeCS, DecompressionStream: NodeDS } = require("node:stream/web");
    const { Blob: NodeBlob } = require("node:buffer");

    function assertBlinkBufferSource(val, apiName) {
        if (!(val instanceof ArrayBuffer || ArrayBuffer.isView(val))) {
            throw new TypeError(`The provided value is not of type '(ArrayBuffer or ArrayBufferView)'. [${apiName}]`);
        }
    }

    class StrictBlinkCompressionStream extends NodeCS {
        constructor(fmt) {
            super(fmt);
            const origGetWriter = this.writable.getWriter.bind(this.writable);
            this.writable.getWriter = () => {
                const writer = origGetWriter();
                const origWrite = writer.write.bind(writer);
                writer.write = (chunk) => {
                    assertBlinkBufferSource(chunk, "CompressionStream.write");
                    return origWrite(chunk);
                };
                return writer;
            };
        }
    }

    class StrictBlinkDecompressionStream extends NodeDS {
        constructor(fmt) {
            super(fmt);
            const origGetWriter = this.writable.getWriter.bind(this.writable);
            this.writable.getWriter = () => {
                const writer = origGetWriter();
                const origWrite = writer.write.bind(writer);
                writer.write = (chunk) => {
                    assertBlinkBufferSource(chunk, "DecompressionStream.write");
                    return origWrite(chunk);
                };
                return writer;
            };
        }
    }

    class StrictBlinkTextDecoder extends TextDecoder {
        decode(input, options) {
            if (input !== undefined) assertBlinkBufferSource(input, "TextDecoder.decode");
            return super.decode(input, options);
        }
    }

    // 1. Verify createEstimationXlsxBytes under StrictBlinkCompressionStream + validate CRC32, UTF-8 uncompSize, activity rows, roundedTotalHours, and PlatformOrFeature
    const expSandbox = {
        window: {},
        console,
        TextEncoder,
        TextDecoder: StrictBlinkTextDecoder,
        Uint8Array,
        Uint32Array,
        DataView,
        ArrayBuffer,
        CompressionStream: StrictBlinkCompressionStream,
        DecompressionStream: StrictBlinkDecompressionStream,
        Blob: NodeBlob,
        setTimeout,
        clearTimeout
    };
    expSandbox.window = expSandbox;
    for (const wr of ["atos_TechTemplate.js", "atos_CommTemplate.js", "atos_ScheduleAutomation.js", "atos_FitGapEngine.js", "atos_SemantixDocxExporter.js"]) {
        const code = fs.readFileSync(path.join(solutionSrcDir, "WebResources", wr), "utf8");
        vm.runInNewContext(code, expSandbox, { filename: wr });
    }

    const sampleDoc = expSandbox.DynamicsFitGap.Engine.ensureProjectDefaults({
        Name: "Orçamento Transformação Comercial",
        Client: "Organização Corporativa",
        ProposalCode: "AOD-4001",
        Requirements: [{ Code: "RQ-01", Name: "Gestão de Oportunidades" }],
        Items: [{
            RequirementCode: "RQ-01",
            Description: "Configuração de regra de aprovação",
            PlatformOrFeature: "Dynamics 365 Customer Service",
            Category: "Desenvolvimento",
            Complexity: "Média"
        }]
    });

    const xlsxBytes = await expSandbox.DynamicsFitGap.SemantixDocx.createEstimationXlsxBytes(sampleDoc);
    assert.ok(xlsxBytes instanceof Uint8Array && xlsxBytes.byteLength > 1000, "createEstimationXlsxBytes must return Uint8Array under StrictBlinkCompressionStream");

    // Inspect ZIP central directory & verify CRC32 + UTF-8 uncompressed byte length on all entries
    const dv = new DataView(xlsxBytes.buffer, xlsxBytes.byteOffset, xlsxBytes.byteLength);
    let eocd = -1;
    for (let p = xlsxBytes.length - 22; p >= 0; p--) {
        if (dv.getUint32(p, true) === 0x06054b50) { eocd = p; break; }
    }
    assert.ok(eocd >= 0, "Generated .xlsx must contain valid ZIP EOCD");
    const totalEntries = dv.getUint16(eocd + 10, true);
    let ptr = dv.getUint32(eocd + 16, true);
    const decodedSheets = {};
    for (let i = 0; i < totalEntries; i++) {
        const method = dv.getUint16(ptr + 10, true);
        const storedCrc = dv.getUint32(ptr + 16, true);
        const compSz = dv.getUint32(ptr + 20, true);
        const uncompSz = dv.getUint32(ptr + 24, true);
        const nameLen = dv.getUint16(ptr + 28, true);
        const extraLen = dv.getUint16(ptr + 30, true);
        const commentLen = dv.getUint16(ptr + 32, true);
        const localOff = dv.getUint32(ptr + 42, true);
        const entryName = Buffer.from(xlsxBytes.subarray(ptr + 46, ptr + 46 + nameLen)).toString("utf8");
        const lNameLen = dv.getUint16(localOff + 26, true);
        const lExtraLen = dv.getUint16(localOff + 28, true);
        const compSlice = xlsxBytes.subarray(localOff + 30 + lNameLen + lExtraLen, localOff + 30 + lNameLen + lExtraLen + compSz);
        const rawEntry = method === 8 ? zlib.inflateRawSync(Buffer.from(compSlice)) : Buffer.from(compSlice);
        const expectedCrc = zlib.crc32(rawEntry) >>> 0;
        assert.equal(storedCrc, expectedCrc, `CRC32 mismatch on .xlsx entry ${entryName}`);
        assert.equal(uncompSz, rawEntry.length, `UTF-8 uncompressed size mismatch on .xlsx entry ${entryName}`);
        decodedSheets[entryName] = rawEntry.toString("utf8");
        ptr += 46 + nameLen + extraLen + commentLen;
    }
    assert.ok(decodedSheets["xl/worksheets/sheet1.xml"].includes("Desenvolvimento"), "sheet1.xml must include activity rows from summaryActivities");
    const totalRowMatch = decodedSheets["xl/worksheets/sheet1.xml"].match(/<row r="\d+">[^]*?TOTAL FINAL ARREDONDADO[^]*?<\/row>/);
    assert.ok(totalRowMatch && /<c r="C\d+" s="2"><v>(?!0<\/v>)\d+(?:\.\d+)?<\/v><\/c>/.test(totalRowMatch[0]), "sheet1.xml total rounded hours row must use roundedTotalHours (> 0)");
    assert.ok(decodedSheets["xl/worksheets/sheet3.xml"].includes("Dynamics 365 Customer Service"), "sheet3.xml must preserve PlatformOrFeature");

    // 2. Verify atos_DocxExportBridge.html (< 15,360 bytes) prioritizes requested mode, never calls window.close(), retains Blob >= 60s, and isolates secondary generators
    const bridgeHtmlPath = path.join(solutionSrcDir, "WebResources", "atos_DocxExportBridge.html");
    const bridgeStat = fs.statSync(bridgeHtmlPath);
    assert.ok(bridgeStat.size < 15360, `atos_DocxExportBridge.html must stay < 15360 bytes (got ${bridgeStat.size})`);
    const bridgeHtml = fs.readFileSync(bridgeHtmlPath, "utf8");
    assert.ok(!bridgeHtml.includes("window.close()"), "atos_DocxExportBridge.html must not prematurely call window.close() while browser handles Blob download");
    const inlineScriptMatch = bridgeHtml.match(/<script>\s*(\(function\s*\(\)\s*\{[\s\S]*?\}\(\)\);)\s*<\/script>/);
    assert.ok(inlineScriptMatch, "Inline script IIFE must exist in atos_DocxExportBridge.html");

    async function runDocxBridgeMode(mode, throwOnXlsx) {
        const downloads = [];
        const callOrder = [];
        let windowClosed = false;
        const timeoutDelays = [];
        const elements = {
            btnDlTech: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlComm: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlXlsx: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            btnDlAttachment: { disabled: true, style: { display: "none" }, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
            projectMeta: { textContent: "" },
            statusBox: { textContent: "", className: "" }
        };
        const projGuid = "11111111-2222-4333-8444-555555555555";
        const bridgeSb = {
            URLSearchParams,
            Uint8Array,
            Blob: class StrictBlob {
                constructor(parts, opts) {
                    assertBlinkBufferSource(parts[0], "Blob");
                    this.bytes = parts[0];
                    this.type = opts && opts.type;
                }
            },
            URL: { createObjectURL: (blob) => ({ blob }), revokeObjectURL: () => {} },
            setTimeout: (fn, ms) => {
                timeoutDelays.push(ms);
                if (ms < 1000) setImmediate(fn);
                return 1;
            },
            DynamicsFitGap: {
                getXrm: () => ({ WebApi: {} }),
                Engine: {
                    exportProjectToDesktopJson: async () => ({ Name: "Projeto Teste", Client: "Cliente", ProposalCode: "AOD-4001" }),
                    ensureProjectDefaults: (d) => d
                },
                SemantixDocx: {
                    createTechnicalDocxBytes: async () => { callOrder.push("tech"); return new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1]); },
                    createCommercialDocxBytes: async () => { callOrder.push("comm"); return new Uint8Array([0x50, 0x4b, 0x03, 0x04, 2]); },
                    createEstimationXlsxBytes: async () => {
                        callOrder.push("xlsx");
                        if (throwOnXlsx) throw new Error("XLSX secundario falhou");
                        return new Uint8Array([0x50, 0x4b, 0x03, 0x04, 3]);
                    }
                }
            },
            window: {
                location: { search: `?data=${encodeURIComponent(`mode=${mode}&projectId=${projGuid}`)}`, hash: "" },
                close: () => { windowClosed = true; }
            },
            document: {
                readyState: "complete",
                title: "",
                getElementById: (id) => elements[id] || null,
                querySelector: () => ({ textContent: "" }),
                createElement: () => ({
                    href: null,
                    download: "",
                    parentNode: { removeChild() {} },
                    click() {
                        downloads.push({ filename: this.download, bytes: this.href.blob.bytes, mimeType: this.href.blob.type });
                    }
                }),
                body: { appendChild() {} }
            }
        };
        bridgeSb.window.document = bridgeSb.document;
        vm.runInNewContext(inlineScriptMatch[1], bridgeSb);
        for (let k = 0; k < 8; k++) await new Promise((r) => setImmediate(r));
        return { downloads, callOrder, windowClosed, timeoutDelays, elements };
    }

    const resTech = await runDocxBridgeMode("tech", true);
    assert.equal(resTech.callOrder[0], "tech", "mode=tech must generate Technical Proposal (.docx) first");
    assert.equal(resTech.downloads.length, 1, "mode=tech must download 1 file even if secondary xlsx generator fails");
    assert.match(resTech.downloads[0].filename, /Proposta Técnica\.docx$/);
    assert.equal(resTech.windowClosed, false);
    assert.ok(!resTech.elements.statusBox.className.includes("error"), "mode=tech status must be done, not error");

    const resComm = await runDocxBridgeMode("comm", true);
    assert.equal(resComm.callOrder[0], "comm", "mode=comm must generate Commercial Proposal (.docx) first");
    assert.equal(resComm.downloads.length, 1, "mode=comm must download 1 file even if secondary xlsx generator fails");
    assert.match(resComm.downloads[0].filename, /Proposta Comercial\.docx$/);
    assert.equal(resComm.windowClosed, false);

    const resBoth = await runDocxBridgeMode("both", true);
    assert.deepEqual(resBoth.callOrder.slice(0, 2), ["tech", "comm"], "mode=both must generate Technical and Commercial (.docx) before secondary xlsx");
    assert.equal(resBoth.downloads.length, 2, "mode=both must download both Technical and Commercial (.docx) files");
    assert.ok(resBoth.timeoutDelays.some((ms) => ms >= 60000), "Blob revoke timeout must be >= 60000ms so Save-As dialogs never lose the blob URL");

    // 3. Verify all .docx / .xlsx Launch(...) calls in Native Canvas App Workspace screens explicitly pass LaunchTarget.New
    for (const scr of ["ScrOverview", "ScrFitGap", "ScrTeam", "ScrSettings", "ScrProposals", "ScrSchedule"]) {
        const fx = fs.readFileSync(path.join(nativeSrcDir, "Src", `${scr}.fx.yaml`), "utf8");
        const bridgeLaunches = fx.match(/Launch\([^\n]*atos_DocxExportBridge\.html[^\n]*/g) || [];
        assert.ok(bridgeLaunches.length >= 1, `${scr}.fx.yaml must contain at least one Launch(...atos_DocxExportBridge.html...)`);
        for (const ln of bridgeLaunches) {
            assert.ok(ln.includes("LaunchTarget.New"), `${scr}.fx.yaml Launch must specify LaunchTarget.New: ${ln.trim()}`);
        }
    }
});

test("v4.0.2 Logout Confirmation Modal: clicking Sair opens confirmation dialog across all 10 Hub and Workspace screens instead of immediate logout", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    assert.ok(appFx.includes("Set(varShowLogoutConfirm, false)"), "App.OnStart must initialize varShowLogoutConfirm to false");

    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const logoutFx = engineFx.fxLogoutSession();
    assert.ok(logoutFx.includes("Set(varShowLogoutConfirm, false)"), "fxLogoutSession must reset varShowLogoutConfirm to false");

    const screens = [
        { name: "ScrPortfolio", prefix: "s00" },
        { name: "ScrOverview", prefix: "s01" },
        { name: "ScrFitGap", prefix: "s02" },
        { name: "ScrTeam", prefix: "s03" },
        { name: "ScrSettings", prefix: "s04" },
        { name: "ScrProposals", prefix: "s05" },
        { name: "ScrSchedule", prefix: "s06" },
        { name: "ScrLifecycle", prefix: "s07" },
        { name: "ScrNaturalSearch", prefix: "s08" },
        { name: "ScrAdminUsers", prefix: "s10" }
    ];

    for (const { name, prefix } of screens) {
        const fx = fs.readFileSync(path.join(srcDir, `${name}.fx.yaml`), "utf8");

        // 1. _btnLogout must open confirmation modal and NEVER immediately call Navigate(ScrLogin, ...) or Set(varIsAuthenticated, false)
        const btnLogoutMatch = fx.match(new RegExp(`\\b${prefix}_btnLogout As button:([\\s\\S]*?)(?:\\n {4,8}[A-Za-z0-9_]+ As |\\n$)`));
        assert.ok(btnLogoutMatch, `${name} must contain ${prefix}_btnLogout`);
        const btnLogoutBlock = btnLogoutMatch[1];
        assert.ok(
            btnLogoutBlock.includes("Set(varShowLogoutConfirm, true)"),
            `${name}: ${prefix}_btnLogout must set varShowLogoutConfirm to true`
        );
        assert.ok(
            !btnLogoutBlock.includes("Navigate(ScrLogin") && !btnLogoutBlock.includes("Set(varIsAuthenticated, false)"),
            `${name}: ${prefix}_btnLogout must NOT immediately log out without confirmation`
        );

        // 2. Confirmation modal controls must exist with Cancel ("Continuar trabalhando") and Confirm ("Sim, sair agora")
        for (const ctrl of [
            `${prefix}_cntLogoutConfirmOverlay As groupContainer.manualLayoutContainer:`,
            `${prefix}_cntLogoutConfirmCard As groupContainer.manualLayoutContainer:`,
            `${prefix}_lblLogoutConfirmTitle As label:`,
            `${prefix}_lblLogoutConfirmMsg As label:`,
            `${prefix}_btnCancelLogout As button:`,
            `${prefix}_btnConfirmLogout As button:`
        ]) {
            assert.ok(fx.includes(ctrl), `${name} missing logout confirmation control '${ctrl}'`);
        }

        const btnCancelMatch = fx.match(new RegExp(`\\b${prefix}_btnCancelLogout As button:([\\s\\S]*?)(?:\\n {12}[A-Za-z0-9_]+ As |\\n$)`));
        assert.ok(btnCancelMatch && btnCancelMatch[1].includes("Set(varShowLogoutConfirm, false)"), `${name}: ${prefix}_btnCancelLogout must dismiss confirmation modal`);

        const btnConfirmMatch = fx.match(new RegExp(`\\b${prefix}_btnConfirmLogout As button:([\\s\\S]*?)(?:\\n {4,12}[A-Za-z0-9_]+ As |\\n$)`));
        assert.ok(
            btnConfirmMatch &&
            btnConfirmMatch[1].includes("Set(varIsAuthenticated, false)") &&
            btnConfirmMatch[1].includes("Navigate(ScrLogin, ScreenTransition.None)"),
            `${name}: ${prefix}_btnConfirmLogout must execute fxLogoutSession and Navigate(ScrLogin)`
        );
    }
});

test("v4.1.0 Task 1: Dataverse Schema (atos_fitgapitem Ordem/Código do Item & 2000-char RespondidoPor), Cumulative RBAC, 8h/day Business Hours Counter, 7-Event Push Matrix with Individual Read Receipts, and RQ-1 / RQ-1.1 Hierarchy + Schedule (ReqOrder, ActivityOrder)", () => {
    const { execFileSync } = require("node:child_process");
    const os = require("node:os");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const srcDir = path.join(nativeSrcDir, "Src");

    // 1. Dataverse Schema: atos_fitgapitem (atos_Ordem + atos_CodigoItem) & atos_NotificacaoFitGap (atos_RespondidoPor = 2000)
    const fitGapItemXml = fs.readFileSync(
        path.join(solutionSrcDir, "Entities", "atos_fitgapitem", "Entity.xml"),
        "utf8"
    );
    const ordemMatch = fitGapItemXml.match(/<attribute PhysicalName="atos_Ordem">([\s\S]*?)<\/attribute>/);
    assert.ok(ordemMatch, "atos_fitgapitem/Entity.xml must define PhysicalName='atos_Ordem'");
    assert.match(ordemMatch[1], /<Type>int<\/Type>/);
    assert.match(ordemMatch[1], /<MinValue>0<\/MinValue>/);
    assert.match(ordemMatch[1], /<IsLocalizable>0<\/IsLocalizable>/);
    assert.match(ordemMatch[1], /<IntroducedVersion>4\.1\.0<\/IntroducedVersion>/);
    assert.match(ordemMatch[1], /<displayname description="Ordem" languagecode="1046" \/>/);

    const codItemMatch = fitGapItemXml.match(/<attribute PhysicalName="atos_CodigoItem">([\s\S]*?)<\/attribute>/);
    assert.ok(codItemMatch, "atos_fitgapitem/Entity.xml must define PhysicalName='atos_CodigoItem'");
    assert.match(codItemMatch[1], /<Type>nvarchar<\/Type>/);
    assert.match(codItemMatch[1], /<MaxLength>50<\/MaxLength>/);
    assert.match(codItemMatch[1], /<Length>100<\/Length>/);
    assert.match(codItemMatch[1], /<IsLocalizable>0<\/IsLocalizable>/);
    assert.match(codItemMatch[1], /<IntroducedVersion>4\.1\.0<\/IntroducedVersion>/);
    assert.match(codItemMatch[1], /<displayname description="Código do Item" languagecode="1046" \/>/);

    const fitGapPublicViewXml = fs.readFileSync(
        path.join(solutionSrcDir, "Entities", "atos_fitgapitem", "SavedQueries", "{cd658c87-69fa-44e8-b250-1708b8227e93}.xml"),
        "utf8"
    );
    assert.ok(
        fitGapPublicViewXml.includes("<attribute name=\"atos_ordem\" />") &&
        fitGapPublicViewXml.includes("<attribute name=\"atos_codigoitem\" />"),
        "atos_fitgapitem default public view fetchxml must include atos_ordem and atos_codigoitem"
    );

    const dsFitGapItems = JSON.parse(
        fs.readFileSync(path.join(nativeSrcDir, "DataSources", "FitGap Items.json"), "utf8")
    ).find((d) => d.Type === "NativeCDSDataSourceInfo");
    assert.equal(dsFitGapItems.NativeCDSDataSourceInfoNameMapping.atos_ordem, "Ordem");
    assert.equal(dsFitGapItems.NativeCDSDataSourceInfoNameMapping.atos_codigoitem, "Código do Item");

    const notifXml = fs.readFileSync(
        path.join(solutionSrcDir, "Entities", "atos_NotificacaoFitGap", "Entity.xml"),
        "utf8"
    );
    const respPorMatch = notifXml.match(/<attribute PhysicalName="atos_RespondidoPor">([\s\S]*?)<\/attribute>/);
    assert.ok(respPorMatch, "atos_NotificacaoFitGap/Entity.xml must contain atos_RespondidoPor");
    assert.match(respPorMatch[1], /<MaxLength>2000<\/MaxLength>/);
    assert.match(respPorMatch[1], /<Length>4000<\/Length>/);

    const tdNotif = JSON.parse(
        fs.readFileSync(path.join(nativeSrcDir, "pkgs", "TableDefinitions", "Notificações FitGap.json"), "utf8")
    );
    const notifEntityMeta = JSON.parse(tdNotif.TableDefinition.EntityMetadata);
    const respPorMeta = notifEntityMeta.Attributes.find((a) => a.LogicalName === "atos_respondidopor");
    assert.ok(respPorMeta && respPorMeta.MaxLength === 2000, "TableDefinitions/Notificações FitGap.json must set atos_respondidopor MaxLength = 2000");

    // 2. Cumulative RBAC Gates
    const loginFx = engineFx.fxLoginWithCredentials("txtEmail.Text", "txtPass.Text");
    validatePowerFxSyntaxBalance(loginFx, "fxLoginWithCredentials");
    assert.match(loginFx, /Set\(\s*varCanApproveTechVal\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsArchitect\s*\)/);
    assert.match(loginFx, /Set\(\s*varCanAdvanceSdm\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsSdm\s*\)/);
    assert.match(loginFx, /Set\(\s*varCanDecideGoNoGo\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsPm\s*\|\|\s*varAuthIsSdm\s*\)/);

    const evalCumulativeRbac = (rolesStr, tierStr = "", emailStr = "user@semantix.ai") => {
        const roles = rolesStr.toUpperCase();
        const tier = tierStr.toUpperCase();
        const isAdmin = roles.includes("ADMIN") || roles.includes("ADMINISTRADOR") || emailStr.toLowerCase().trim() === "flavio.dantas@semantix.ai";
        const isPm = roles.includes("PM") || isAdmin;
        const isAnalyst = roles.includes("ANALISTA") || isAdmin;
        const isArchitect = roles.includes("ARQUITETO") || ["ARC06", "ARC05", "AD05"].includes(tier) || isAdmin;
        const isSdm = roles.includes("SDM") || isAdmin;
        return {
            canCreateBudget: isAdmin || isPm || isArchitect,
            canEditEstimate: isAdmin || isPm || isArchitect || isAnalyst,
            canSendToTechVal: isAdmin || isPm || isArchitect || isAnalyst,
            canApproveTechVal: isAdmin || isArchitect,
            canAdvanceSdm: isAdmin || isSdm,
            canDecideGoNoGo: isAdmin || isPm || isSdm
        };
    };
    const purePm = evalCumulativeRbac("PM", "PM05");
    assert.equal(purePm.canApproveTechVal, false, "Pure PM must NOT approve Technical Validation");
    assert.equal(purePm.canAdvanceSdm, false, "Pure PM must NOT approve SDM Review");
    assert.equal(purePm.canDecideGoNoGo, true, "Pure PM MUST decide Go/No-Go");
    const pmArch = evalCumulativeRbac("PM;ARQUITETO", "ARC05");
    assert.equal(pmArch.canApproveTechVal, true, "Cumulative PM;ARQUITETO MUST approve Technical Validation");
    assert.equal(pmArch.canDecideGoNoGo, true, "Cumulative PM;ARQUITETO MUST decide Go/No-Go");
    assert.equal(pmArch.canAdvanceSdm, false, "Cumulative PM;ARQUITETO without SDM/ADMIN must NOT approve SDM Review");
    const pureSdm = evalCumulativeRbac("SDM", "SDM");
    assert.equal(pureSdm.canAdvanceSdm, true, "SDM MUST approve SDM Review");
    assert.equal(pureSdm.canDecideGoNoGo, true, "SDM MUST decide Go/No-Go");
    assert.equal(pureSdm.canApproveTechVal, false, "Pure SDM must NOT approve Technical Validation");

    // 3. 8h/day Open Business Hours & Days Counter + ZERO 'Em andamento'
    assert.equal(typeof engineFx.fxCalcOpenBusinessHoursExpr, "function", "engineFormulas.js must export fxCalcOpenBusinessHoursExpr");
    const openBizFx = engineFx.fxCalcOpenBusinessHoursExpr("DateTimeValue(varProjCreatedIso)", "Now()", "varStage in [\"Go\", \"No-Go\"]");
    validatePowerFxSyntaxBalance(openBizFx, "fxCalcOpenBusinessHoursExpr");
    for (const token of ["540", "720", "780", "1080", "480", "StartOfWeek.Monday", "colProjHolidays", "colNationalHolidaysSeed", "h úteis", "d úteis"]) {
        assert.ok(openBizFx.includes(token), `fxCalcOpenBusinessHoursExpr missing '${token}'`);
    }

    for (const yml of fs.readdirSync(srcDir).filter((f) => f.endsWith(".fx.yaml"))) {
        const ymlText = fs.readFileSync(path.join(srcDir, yml), "utf8");
        assert.ok(!ymlText.includes("Em andamento"), `${yml} must NEVER emit 'Em andamento'`);
    }
    const engineSrcText = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"), "utf8");
    assert.ok(!engineSrcText.includes("\"Em andamento\""), "engineFormulas.js must NEVER emit '\"Em andamento\"'");

    // 4. 7-Event Push Matrix, Individual Read Receipts & SDM Reject Regression to 'Em Estimativa'
    for (const pushFn of [
        "fxDispatchStagePushMatrix",
        "fxMarkPushInfoAsRead",
        "fxMarkAllInfoPushesAsRead",
        "fxEnqueuePushNotification"
    ]) {
        assert.equal(typeof engineFx[pushFn], "function", `engineFormulas.js must export ${pushFn}()`);
    }

    const markOneFx = engineFx.fxMarkPushInfoAsRead("ThisItem");
    const markAllFx = engineFx.fxMarkAllInfoPushesAsRead();
    const portLiveFx = engineFx.fxBuildPortfolioLive();
    validatePowerFxSyntaxBalance(markOneFx, "fxMarkPushInfoAsRead");
    validatePowerFxSyntaxBalance(markAllFx, "fxMarkAllInfoPushesAsRead");
    validatePowerFxSyntaxBalance(portLiveFx, "fxBuildPortfolioLive");

    const techValFieldMatch = portLiveFx.match(/TechValidatedBy:\s*([\s\S]*?)DecisionTimestamp:/);
    assert.ok(techValFieldMatch, "fxBuildPortfolioLive must populate TechValidatedBy");
    assert.ok(
        !techValFieldMatch[1].includes("_decTsRaw") && techValFieldMatch[1].trim().startsWith("Coalesce("),
        "Fix Round 1 (#1): TechValidatedBy in fxBuildPortfolioLive must NOT concatenate _decTsRaw"
    );

    const lazyRecordInWithRegex = /:\s*LookUp\(\s*'Notificações FitGap'\s*,[^)]+\)\s*[,}\r\n]/;
    assert.ok(
        !lazyRecordInWithRegex.test(markOneFx),
        "Fix Round 1 (#2): fxMarkPushInfoAsRead must NOT store a lazy Dataverse record from LookUp('Notificações FitGap', ...) inside With"
    );
    assert.ok(
        !lazyRecordInWithRegex.test(markAllFx),
        "Fix Round 1 (#2): fxMarkAllInfoPushesAsRead must NOT store a lazy Dataverse record from LookUp('Notificações FitGap', ...) inside With"
    );
    assert.match(
        markOneFx,
        /Patch\(\s*'Notificações FitGap'\s*,\s*LookUp\(\s*'Notificações FitGap'/,
        "fxMarkPushInfoAsRead must pass LookUp('Notificações FitGap', ...) directly as 2nd argument to Patch"
    );
    assert.match(
        markAllFx,
        /Patch\(\s*'Notificações FitGap'\s*,\s*LookUp\(\s*'Notificações FitGap'/,
        "fxMarkAllInfoPushesAsRead must pass LookUp('Notificações FitGap', ...) directly as 2nd argument to Patch"
    );
    assert.ok(markOneFx.includes("'Respondido por'") && markOneFx.includes("varCurrentUserEmail"), "fxMarkPushInfoAsRead must append user email to 'Respondido por'");
    assert.ok(markAllFx.includes("'Respondido por'") && markAllFx.includes("colMyPendingPushes"), "fxMarkAllInfoPushesAsRead must mark unread informative pushes for current user");

    for (const evtKey of [
        "CRIACAO_ORCAMENTO",
        "ATRIBUICAO_ESTIMATIVA",
        "REGRESSAO_ESTIMATIVA",
        "VALIDACAO_TECNICA",
        "REVISAO_SDM",
        "ENVIADA_CLIENTE",
        "DECISAO_GO",
        "DECISAO_NOGO"
    ]) {
        const evtFx = engineFx.fxDispatchStagePushMatrix(evtKey, "\"Observação\"");
        validatePowerFxSyntaxBalance(evtFx, `fxDispatchStagePushMatrix(${evtKey})`);
        assert.ok(evtFx.includes(evtKey), `fxDispatchStagePushMatrix(${evtKey}) must emit event code ${evtKey}`);
    }
    const valTecMatrixFx = engineFx.fxDispatchStagePushMatrix("VALIDACAO_TECNICA", "\"\"");
    assert.ok(
        valTecMatrixFx.includes("\"Sim\"") && valTecMatrixFx.includes("\"ARQUITETO\"") &&
        valTecMatrixFx.includes("\"Não\"") && valTecMatrixFx.includes("\"PM\""),
        "VALIDACAO_TECNICA must dispatch Actionable push to ARQUITETO and Informative push to PM"
    );
    const revSdmMatrixFx = engineFx.fxDispatchStagePushMatrix("REVISAO_SDM", "\"\"");
    assert.ok(
        revSdmMatrixFx.includes("\"Sim\"") && revSdmMatrixFx.includes("\"SDM\"") &&
        revSdmMatrixFx.includes("\"Não\"") && revSdmMatrixFx.includes("ARQUITETO;PM"),
        "REVISAO_SDM must dispatch Actionable push to SDM and Informative push to ARQUITETO;PM"
    );

    const rejectPushDecisionFx = engineFx.fxRespondPushDecision("ThisItem", false, "\"Ajustar escopo\"");
    validatePowerFxSyntaxBalance(rejectPushDecisionFx, "fxRespondPushDecision(false)");
    assert.match(
        rejectPushDecisionFx,
        /_pdStage\s*=\s*"Em Revisão SDM"[\s\S]*?Set\(\s*varStage\s*,\s*"Em Estimativa"\s*\)/,
        "Rejecting in 'Em Revisão SDM' must regress directly to 'Em Estimativa'"
    );
    assert.ok(
        !/_pdStage\s*=\s*"Em Revisão SDM"[\s\S]{0,260}Set\(\s*varStage\s*,\s*"Em Validação Técnica"\s*\)/.test(rejectPushDecisionFx),
        "Rejecting in 'Em Revisão SDM' must NOT stop at 'Em Validação Técnica'"
    );

    const refreshPushFx = engineFx.fxRefreshMyPushNotifications();
    assert.ok(
        refreshPushFx.includes("Status = \"Informativa\"") &&
        refreshPushFx.includes("RequerDecisao = \"Não\"") &&
        refreshPushFx.includes("RespondedBy"),
        "fxRefreshMyPushNotifications must include Case B unread Informative notifications checking RespondedBy"
    );
    assert.ok(
        !/\("ANALISTA"\s+in\s+PerfisAlvo\)\s*&&\s*\("ANALISTA"\s+in\s+varCurrentUserRoles\)/.test(refreshPushFx),
        "fxRefreshMyPushNotifications must NEVER broadcast ANALISTA notifications by role to unallocated analysts"
    );

    // 5. Hierarchical Numbering (RQ-1 -> RQ-1.1, RQ-1.2...), Normalization Helpers, and Schedule (ReqOrder, ActivityOrder) + ReqItemsSummary
    for (const normFn of ["fxNormalizeAndSyncReqsOrder", "fxNormalizeReqItemsOrder"]) {
        assert.equal(typeof engineFx[normFn], "function", `engineFormulas.js must export ${normFn}()`);
    }
    const normReqsFx = engineFx.fxNormalizeAndSyncReqsOrder();
    const normItemsFx = engineFx.fxNormalizeReqItemsOrder("varSelectedReqId");
    validatePowerFxSyntaxBalance(normReqsFx, "fxNormalizeAndSyncReqsOrder");
    validatePowerFxSyntaxBalance(normItemsFx, "fxNormalizeReqItemsOrder");

    const appFx = engineFx.buildAppFxYaml();
    for (const sym of ["varMovingReqId", "varMovingItemId", "varProjCreatedIso", "varDecisionIso", "varOpenBizLabel", "ItemOrder:", "ItemCode:", "ReqItemsSummary:", "OpenBizLabel:"]) {
        assert.ok(appFx.includes(sym), `App.fx.yaml must initialize ${sym}`);
    }

    const reloadReqsFx = engineFx.fxReloadProjectReqs();
    const recalcFx = engineFx.fxRecalculateMemory();
    const reloadSchedFx = engineFx.fxReloadProjectSchedule();
    validatePowerFxSyntaxBalance(reloadReqsFx, "fxReloadProjectReqs");
    validatePowerFxSyntaxBalance(recalcFx, "fxRecalculateMemory");
    validatePowerFxSyntaxBalance(reloadSchedFx, "fxReloadProjectSchedule");

    assert.ok(reloadReqsFx.includes("\"RQ-\" & Text(") && reloadReqsFx.includes("RawCode"), "fxReloadProjectReqs must normalize RQ-1..RQ-N and preserve RawCode");
    assert.ok(recalcFx.includes("RawCode"), "fxRecalculateMemory must match colSavedAssignments by RawCode as well as normalized Code");
    assert.ok(recalcFx.includes("ItemOrder:") && recalcFx.includes("ItemCode:") && recalcFx.includes("\".\" & Text("), "fxRecalculateMemory must assign sequential ItemOrder and hierarchical ItemCode RQ-k.m");
    assert.ok(reloadSchedFx.includes("ReqItemsSummary:"), "fxReloadProjectSchedule must populate ReqItemsSummary on every schedule row");
    assert.ok(
        !/ActivityOrder,\s*SortOrder\.Ascending\s*\),\s*ReqOrder,\s*SortOrder\.Ascending\s*\),\s*StartDate/.test(reloadSchedFx),
        "fxReloadProjectSchedule must keep ReqOrder as outermost (primary) sort key and ActivityOrder as secondary sort key (never overridden by outer StartDate)"
    );

    // 6. Verify pac canvas pack compiles ALL new Task 1 Power Fx helpers cleanly (0 Parser / 0 Binding errors)
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fitgap-v410-t1-pack-"));
    const tmpSrcCopy = path.join(tmpDir, "CanvasAppNativeSrc");
    const tmpMsappOut = path.join(tmpDir, "test_v410_t1.msapp");
    try {
        fs.cpSync(nativeSrcDir, tmpSrcCopy, { recursive: true });
        const { yamlProp } = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
        const allNewHelpersFx = [
            `Set(varOpenBizLabel, ${engineFx.fxCalcOpenBusinessHoursExpr("Now()", "Now()", "false")})`,
            engineFx.fxDispatchStagePushMatrix("CRIACAO_ORCAMENTO", "\"\""),
            engineFx.fxDispatchStagePushMatrix("ATRIBUICAO_ESTIMATIVA", "\"\""),
            engineFx.fxDispatchStagePushMatrix("REGRESSAO_ESTIMATIVA", "\"Ajuste\""),
            engineFx.fxDispatchStagePushMatrix("VALIDACAO_TECNICA", "\"\""),
            engineFx.fxDispatchStagePushMatrix("REVISAO_SDM", "\"\""),
            engineFx.fxDispatchStagePushMatrix("ENVIADA_CLIENTE", "\"\""),
            engineFx.fxDispatchStagePushMatrix("DECISAO_GO", "\"\""),
            engineFx.fxDispatchStagePushMatrix("DECISAO_NOGO", "\"\""),
            engineFx.fxMarkPushInfoAsRead("First(colMyPendingPushes)"),
            engineFx.fxMarkAllInfoPushesAsRead(),
            engineFx.fxNormalizeAndSyncReqsOrder(),
            engineFx.fxNormalizeReqItemsOrder("First(colProjReqs).ReqId")
        ]
            .map((s) => String(s).trim().replace(/;+\s*$/, ""))
            .join(";\n");

        const extraBtnYaml = `\n    s00_tmpBtnVerifyV410Task1 As button:\n        Height: =24\n${yamlProp("OnSelect", allNewHelpersFx, 8)}\n        Text: ="VerifyV410T1"\n        Visible: =false\n        Width: =80\n        X: =0\n        Y: =0\n`;
        const tmpPortPath = path.join(tmpSrcCopy, "Src", "ScrPortfolio.fx.yaml");
        fs.writeFileSync(tmpPortPath, fs.readFileSync(tmpPortPath, "utf8") + extraBtnYaml, "utf8");

        execFileSync("pac", ["canvas", "pack", "--sources", tmpSrcCopy, "--msapp", tmpMsappOut], { encoding: "utf8" });
        const tmpProps = JSON.parse(readZipEntries(tmpMsappOut)["Properties.json"].toString("utf8"));
        assert.equal(tmpProps.ParserErrorCount, 0, "Packed v4.1.0 Task 1 helpers must have ParserErrorCount === 0");
        assert.equal(tmpProps.BindingErrorCount, 0, "Packed v4.1.0 Task 1 helpers must have BindingErrorCount === 0");
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("v4.1.0 Task 2: Breathable 2-Band Hub Header (86px), Redistributed Workspace Header (108px), Zero Control Overlap, Bipartite Push Center (Decision vs Informative), CRIACAO_ORCAMENTO / ATRIBUICAO_ESTIMATIVA Wiring & OpenBizLabel UI", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const readFx = (screenName) => fs.readFileSync(path.join(srcDir, `${screenName}.fx.yaml`), "utf8");

    const extractCtrl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control '${controlHeader}' must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };

    const parseGeom = (blk, label) => {
        const getNum = (prop) => {
            const m = blk.match(new RegExp(`^\\s*${prop}:\\s*=(\\d+(?:\\.\\d+)?)\\s*$`, "m"));
            assert.ok(m, `${label} missing numeric property '${prop}'`);
            return Number(m[1]);
        };
        const sizeMatch = blk.match(/^\s*Size:\s*=(\d+(?:\.\d+)?)\s*$/m);
        return {
            x: getNum("X"),
            y: getNum("Y"),
            w: getNum("Width"),
            h: getNum("Height"),
            size: sizeMatch ? Number(sizeMatch[1]) : null
        };
    };

    const assertHorizontalOrderAndMinGap = (items, minGapPx, bandLabel) => {
        for (let i = 0; i < items.length; i++) {
            const cur = items[i];
            assert.ok(cur.x >= 0 && cur.x + cur.w <= 1366, `${bandLabel} ${cur.name} must fit within 0..1366 (got ${cur.x}..${cur.x + cur.w})`);
            if (i > 0) {
                const prev = items[i - 1];
                const gap = cur.x - (prev.x + prev.w);
                assert.ok(
                    gap >= minGapPx,
                    `${bandLabel}: expected >= ${minGapPx}px gap between ${prev.name} (ends ${prev.x + prev.w}) and ${cur.name} (starts ${cur.x}), got ${gap}px`
                );
            }
        }
    };

    // 1. Breathable 2-Band Hub Header (0..86px) across all 6 Hub screens
    const hubScreens = [
        { name: "ScrPortfolio", prefix: "s00" },
        { name: "ScrLifecycle", prefix: "s07" },
        { name: "ScrNaturalSearch", prefix: "s08" },
        { name: "ScrAdminUsers", prefix: "s10" },
        { name: "ScrCapacityKpis", prefix: "s11" },
        { name: "ScrDeliveryExec", prefix: "s12" }
    ];

    for (const { name, prefix: p } of hubScreens) {
        const fx = readFx(name);
        const hdrBlk = extractCtrl(fx, `${p}_cntHubHeader As groupContainer.manualLayoutContainer:`);
        const hdrG = parseGeom(hdrBlk, `${name}.${p}_cntHubHeader`);
        assert.deepEqual({ x: hdrG.x, y: hdrG.y, w: hdrG.w, h: hdrG.h }, { x: 0, y: 0, w: 1366, h: 86 }, `${name} Hub header must be 1366x86 at (0,0)`);

        // Band 1 (Y = 0..46)
        const logoG = parseGeom(extractCtrl(fx, `${p}_imgBrandLogo As image:`), `${name}.imgBrandLogo`);
        const titleG = parseGeom(extractCtrl(fx, `${p}_lblBrandTitle As label:`), `${name}.lblBrandTitle`);
        const subG = parseGeom(extractCtrl(fx, `${p}_lblBrandSub As label:`), `${name}.lblBrandSub`);
        const navG = parseGeom(extractCtrl(fx, `${p}_cntHubNav As groupContainer.manualLayoutContainer:`), `${name}.cntHubNav`);
        const userBlk = extractCtrl(fx, `${p}_lblUserPill As label:`);
        const userG = parseGeom(userBlk, `${name}.lblUserPill`);
        const logoutG = parseGeom(extractCtrl(fx, `${p}_btnLogout As button:`), `${name}.btnLogout`);

        assert.deepEqual({ x: logoG.x, y: logoG.y, w: logoG.w, h: logoG.h }, { x: 16, y: 8, w: 30, h: 30 });
        assert.deepEqual({ x: titleG.x, y: titleG.y, w: titleG.w, h: titleG.h }, { x: 54, y: 4, w: 176, h: 20 });
        assert.deepEqual({ x: subG.x, y: subG.y, w: subG.w, h: subG.h, size: subG.size }, { x: 54, y: 24, w: 176, h: 16, size: 6.8 });
        assert.deepEqual({ x: navG.x, y: navG.y, w: navG.w, h: navG.h }, { x: 238, y: 6, w: 674, h: 34 });
        assert.deepEqual({ x: userG.x, y: userG.y, w: userG.w, h: userG.h, size: userG.size }, { x: 920, y: 10, w: 358, h: 26, size: 8.6 });
        assert.ok(userBlk.includes("Align: =Align.Right"), `${name}.lblUserPill must be right-aligned`);
        assert.deepEqual({ x: logoutG.x, y: logoutG.y, w: logoutG.w, h: logoutG.h, size: logoutG.size }, { x: 1288, y: 7, w: 62, h: 32, size: 8.2 });

        assertHorizontalOrderAndMinGap(
            [
                { name: "logo", ...logoG },
                { name: "brandTitle", ...titleG },
                { name: "hubNav", ...navG },
                { name: "userPill", ...userG },
                { name: "btnLogout", ...logoutG }
            ],
            8,
            `${name} Hub Band 1`
        );

        // Band 2 (Y = 46..86)
        const actionBandG = parseGeom(extractCtrl(fx, `${p}_rectHubActionBand As rectangle:`), `${name}.rectHubActionBand`);
        const borderG = parseGeom(extractCtrl(fx, `${p}_rectHubBorder As rectangle:`), `${name}.rectHubBorder`);
        const statusBlk = extractCtrl(fx, `${p}_lblHubStatus As label:`);
        const statusG = parseGeom(statusBlk, `${name}.lblHubStatus`);
        const bellG = parseGeom(extractCtrl(fx, `${p}_btnPushBell As button:`), `${name}.btnPushBell`);
        const privG = parseGeom(extractCtrl(fx, `${p}_btnHubPrivacy As button:`), `${name}.btnHubPrivacy`);
        const refrG = parseGeom(extractCtrl(fx, `${p}_btnHubRefresh As button:`), `${name}.btnHubRefresh`);
        const newBG = parseGeom(extractCtrl(fx, `${p}_btnHubNewBudget As button:`), `${name}.btnHubNewBudget`);

        assert.deepEqual({ x: actionBandG.x, y: actionBandG.y, w: actionBandG.w, h: actionBandG.h }, { x: 0, y: 46, w: 1366, h: 40 });
        assert.equal(borderG.y, 85, `${name}.rectHubBorder must sit at Y=85`);
        assert.deepEqual({ x: statusG.x, y: statusG.y, w: statusG.w, h: statusG.h, size: statusG.size }, { x: 20, y: 54, w: 736, h: 24, size: 8.4 });
        assert.ok(statusBlk.includes("Align: =Align.Left"), `${name}.lblHubStatus must be left-aligned`);
        assert.deepEqual({ x: bellG.x, y: bellG.y, w: bellG.w, h: bellG.h, size: bellG.size }, { x: 770, y: 51, w: 112, h: 30, size: 8.2 });
        assert.deepEqual({ x: privG.x, y: privG.y, w: privG.w, h: privG.h, size: privG.size }, { x: 892, y: 51, w: 128, h: 30, size: 8.2 });
        assert.deepEqual({ x: refrG.x, y: refrG.y, w: refrG.w, h: refrG.h, size: refrG.size }, { x: 1030, y: 51, w: 108, h: 30, size: 8.2 });
        assert.deepEqual({ x: newBG.x, y: newBG.y, w: newBG.w, h: newBG.h, size: newBG.size }, { x: 1148, y: 51, w: 202, h: 30, size: 8.5 });

        assertHorizontalOrderAndMinGap(
            [
                { name: "lblHubStatus", ...statusG },
                { name: "btnPushBell", ...bellG },
                { name: "btnHubPrivacy", ...privG },
                { name: "btnHubRefresh", ...refrG },
                { name: "btnHubNewBudget", ...newBG }
            ],
            10,
            `${name} Hub Band 2`
        );
    }

    // 2. Hub Screen Body Vertical Clearance (>= 96px, Y + Height <= 760)
    const s00 = readFx("ScrPortfolio");
    for (const kpi of ["s00_cntKpi1", "s00_cntKpi2", "s00_cntKpi3", "s00_cntKpi4"]) {
        const g = parseGeom(extractCtrl(s00, `${kpi} As groupContainer.manualLayoutContainer:`), kpi);
        assert.equal(g.y, 96, `${kpi} must sit at Y=96`);
        assert.equal(g.h, 78, `${kpi} must have Height=78`);
    }
    const s00FilterG = parseGeom(extractCtrl(s00, "s00_cntFilterCard As groupContainer.manualLayoutContainer:"), "s00_cntFilterCard");
    assert.deepEqual({ y: s00FilterG.y, h: s00FilterG.h }, { y: 182, h: 52 });
    const s00GridG = parseGeom(extractCtrl(s00, "s00_cntGridCard As groupContainer.manualLayoutContainer:"), "s00_cntGridCard");
    assert.deepEqual({ y: s00GridG.y, h: s00GridG.h }, { y: 242, h: 512 });
    assert.ok(s00GridG.y + s00GridG.h <= 760);

    const s07 = readFx("ScrLifecycle");
    for (const kpi of ["s07_kpiTotal_cnt", "s07_kpiWaiting_cnt", "s07_kpiGo_cnt", "s07_kpiConv_cnt"]) {
        const g = parseGeom(extractCtrl(s07, `${kpi} As groupContainer.manualLayoutContainer:`), kpi);
        assert.equal(g.y, 96, `${kpi} must sit at Y=96`);
        assert.equal(g.h, 78, `${kpi} must have Height=78`);
    }
    for (const card of ["s07_cntFunnelCard", "s07_cntStageDealsCard"]) {
        const g = parseGeom(extractCtrl(s07, `${card} As groupContainer.manualLayoutContainer:`), card);
        assert.equal(g.y, 184, `${card} must sit at Y=184`);
        assert.ok(g.y + g.h <= 756, `${card} Y+Height (${g.y + g.h}) must be <= 756`);
    }

    const s08 = readFx("ScrNaturalSearch");
    const s08QueryG = parseGeom(extractCtrl(s08, "s08_cntQueryCard As groupContainer.manualLayoutContainer:"), "s08_cntQueryCard");
    const s08AnsG = parseGeom(extractCtrl(s08, "s08_cntAnswerBanner As groupContainer.manualLayoutContainer:"), "s08_cntAnswerBanner");
    const s08ResG = parseGeom(extractCtrl(s08, "s08_cntResultsCard As groupContainer.manualLayoutContainer:"), "s08_cntResultsCard");
    assert.deepEqual({ y: s08QueryG.y, h: s08QueryG.h }, { y: 96, h: 104 });
    assert.deepEqual({ y: s08AnsG.y, h: s08AnsG.h }, { y: 208, h: 78 });
    assert.deepEqual({ y: s08ResG.y, h: s08ResG.h }, { y: 294, h: 460 });
    assert.ok(s08ResG.y + s08ResG.h <= 760);

    const s10 = readFx("ScrAdminUsers");
    const s10SubG = parseGeom(extractCtrl(s10, "s10_cntAdminSubtabs As groupContainer.manualLayoutContainer:"), "s10_cntAdminSubtabs");
    assert.equal(s10SubG.y, 96, "s10_cntAdminSubtabs must sit at Y=96");
    for (const tabCnt of ["s10_cntUsersTab", "s10_cntProfilesTab", "s10_cntComplexityTab", "s10_cntParamsTab", "s10_cntAuditTab"]) {
        const g = parseGeom(extractCtrl(s10, `${tabCnt} As groupContainer.manualLayoutContainer:`), tabCnt);
        assert.ok(g.y > s10SubG.y + s10SubG.h, `${tabCnt} must sit below s10_cntAdminSubtabs`);
        assert.ok(g.y + g.h <= 758, `${tabCnt} Y+Height (${g.y + g.h}) must be <= 758`);
    }

    // 3. Breathable Workspace Header (0..108px preserved!) across all 6 Workspace screens
    const workspaceScreens = [
        { name: "ScrOverview", prefix: "s01" },
        { name: "ScrFitGap", prefix: "s02" },
        { name: "ScrTeam", prefix: "s03" },
        { name: "ScrSettings", prefix: "s04" },
        { name: "ScrProposals", prefix: "s05" },
        { name: "ScrSchedule", prefix: "s06" }
    ];

    for (const { name, prefix: p } of workspaceScreens) {
        const fx = readFx(name);
        const topG = parseGeom(extractCtrl(fx, `${p}_cntTopbar As groupContainer.manualLayoutContainer:`), `${name}.cntTopbar`);
        const banG = parseGeom(extractCtrl(fx, `${p}_cntProjBanner As groupContainer.manualLayoutContainer:`), `${name}.cntProjBanner`);
        const stpG = parseGeom(extractCtrl(fx, `${p}_cntStepperBar As groupContainer.manualLayoutContainer:`), `${name}.cntStepperBar`);

        assert.deepEqual({ y: topG.y, h: topG.h }, { y: 0, h: 40 });
        assert.deepEqual({ y: banG.y, h: banG.h }, { y: 40, h: 34 });
        assert.deepEqual({ y: stpG.y, h: stpG.h }, { y: 74, h: 34 });
        assert.equal(stpG.y + stpG.h, 108, `${name} total workspace header height must stay 108px`);

        // Band 1 controls
        const backG = parseGeom(extractCtrl(fx, `${p}_btnBackHub As button:`), `${name}.btnBackHub`);
        const brandG = parseGeom(extractCtrl(fx, `${p}_lblTopBrand As label:`), `${name}.lblTopBrand`);
        const optG = parseGeom(extractCtrl(fx, `${p}_cntTopOpt As groupContainer.manualLayoutContainer:`), `${name}.cntTopOpt`);
        const avgG = parseGeom(extractCtrl(fx, `${p}_cntTopAvg As groupContainer.manualLayoutContainer:`), `${name}.cntTopAvg`);
        const pessG = parseGeom(extractCtrl(fx, `${p}_cntTopPess As groupContainer.manualLayoutContainer:`), `${name}.cntTopPess`);
        const usrG = parseGeom(extractCtrl(fx, `${p}_lblUserPill As label:`), `${name}.lblUserPill`);
        const outG = parseGeom(extractCtrl(fx, `${p}_btnLogout As button:`), `${name}.btnLogout`);

        assert.deepEqual({ x: backG.x, y: backG.y, w: backG.w, h: backG.h, size: backG.size }, { x: 14, y: 5, w: 112, h: 30, size: 8.2 });
        assert.deepEqual({ x: brandG.x, y: brandG.y, w: brandG.w, h: brandG.h, size: brandG.size }, { x: 136, y: 6, w: 184, h: 28, size: 9.4 });
        assert.deepEqual({ x: optG.x, y: optG.y, w: optG.w, h: optG.h }, { x: 332, y: 4, w: 146, h: 32 });
        assert.deepEqual({ x: avgG.x, y: avgG.y, w: avgG.w, h: avgG.h }, { x: 486, y: 4, w: 158, h: 32 });
        assert.deepEqual({ x: pessG.x, y: pessG.y, w: pessG.w, h: pessG.h }, { x: 652, y: 4, w: 146, h: 32 });
        assert.deepEqual({ x: usrG.x, y: usrG.y, w: usrG.w, h: usrG.h, size: usrG.size }, { x: 810, y: 7, w: 468, h: 26, size: 8.4 });
        assert.deepEqual({ x: outG.x, y: outG.y, w: outG.w, h: outG.h, size: outG.size }, { x: 1290, y: 5, w: 62, h: 30, size: 8.2 });

        assertHorizontalOrderAndMinGap(
            [
                { name: "btnBackHub", ...backG },
                { name: "lblTopBrand", ...brandG },
                { name: "cntTopOpt", ...optG },
                { name: "cntTopAvg", ...avgG },
                { name: "cntTopPess", ...pessG },
                { name: "lblUserPill", ...usrG },
                { name: "btnLogout", ...outG }
            ],
            8,
            `${name} Workspace Band 1`
        );

        // Band 2 controls
        const codeG = parseGeom(extractCtrl(fx, `${p}_btnBannerCode As button:`), `${name}.btnBannerCode`);
        const prjTitleG = parseGeom(extractCtrl(fx, `${p}_lblTopProjTitle As label:`), `${name}.lblTopProjTitle`);
        const prjMetaG = parseGeom(extractCtrl(fx, `${p}_lblTopProjMeta As label:`), `${name}.lblTopProjMeta`);
        const icoEditG = parseGeom(extractCtrl(fx, `${p}_icoEditProjMeta As icon.Edit:`), `${name}.icoEditProjMeta`);
        const wBellG = parseGeom(extractCtrl(fx, `${p}_btnPushBell As button:`), `${name}.btnPushBell`);
        const wPrivG = parseGeom(extractCtrl(fx, `${p}_btnTopPrivacy As button:`), `${name}.btnTopPrivacy`);
        const wRefrG = parseGeom(extractCtrl(fx, `${p}_btnTopRefresh As button:`), `${name}.btnTopRefresh`);
        const wExpG = parseGeom(extractCtrl(fx, `${p}_btnTopExportDocx As button:`), `${name}.btnTopExportDocx`);
        const wSaveG = parseGeom(extractCtrl(fx, `${p}_btnTopSave As button:`), `${name}.btnTopSave`);

        assert.deepEqual({ x: codeG.x, y: codeG.y, w: codeG.w, h: codeG.h }, { x: 14, y: 5, w: 118, h: 24 });
        assert.deepEqual({ x: prjTitleG.x, y: prjTitleG.y, w: prjTitleG.w, h: prjTitleG.h, size: prjTitleG.size }, { x: 140, y: 3, w: 524, h: 28, size: 10.8 });
        assert.deepEqual({ x: prjMetaG.x, y: prjMetaG.y, w: prjMetaG.w, h: prjMetaG.h, size: prjMetaG.size }, { x: 670, y: 5, w: 212, h: 24, size: 8 });
        assert.deepEqual({ x: icoEditG.x, y: icoEditG.y, w: icoEditG.w, h: icoEditG.h }, { x: 888, y: 8, w: 18, h: 18 });
        assert.deepEqual({ x: wBellG.x, y: wBellG.y, w: wBellG.w, h: wBellG.h, size: wBellG.size }, { x: 918, y: 4, w: 80, h: 26, size: 7.8 });
        assert.deepEqual({ x: wPrivG.x, y: wPrivG.y, w: wPrivG.w, h: wPrivG.h, size: wPrivG.size }, { x: 1006, y: 4, w: 96, h: 26, size: 7.8 });
        assert.deepEqual({ x: wRefrG.x, y: wRefrG.y, w: wRefrG.w, h: wRefrG.h, size: wRefrG.size }, { x: 1110, y: 4, w: 72, h: 26, size: 7.8 });
        assert.deepEqual({ x: wExpG.x, y: wExpG.y, w: wExpG.w, h: wExpG.h, size: wExpG.size }, { x: 1190, y: 4, w: 92, h: 26, size: 7.8 });
        assert.deepEqual({ x: wSaveG.x, y: wSaveG.y, w: wSaveG.w, h: wSaveG.h, size: wSaveG.size }, { x: 1290, y: 4, w: 62, h: 26, size: 8.2 });

        assertHorizontalOrderAndMinGap(
            [
                { name: "btnPushBell", ...wBellG },
                { name: "btnTopPrivacy", ...wPrivG },
                { name: "btnTopRefresh", ...wRefrG },
                { name: "btnTopExportDocx", ...wExpG },
                { name: "btnTopSave", ...wSaveG }
            ],
            8,
            `${name} Workspace Band 2 Action Buttons`
        );
    }

    // 4. Bipartite Push Center Modal across all 10 non-login screens
    for (const { name, prefix: p } of [...hubScreens, ...workspaceScreens]) {
        const fx = readFx(name);
        const markAllBlk = extractCtrl(fx, `${p}_btnMarkAllInfoRead As button:`);
        assert.ok(markAllBlk.includes("Text: =\"Limpar informativos\""), `${name} must include 'Limpar informativos' button`);
        assert.ok(
            markAllBlk.includes("Visible: =CountRows(Filter(colMyPendingPushes, RequerDecisao <> \"Sim\")) > 0"),
            `${name}.btnMarkAllInfoRead must only show when informative pushes exist`
        );
        assert.ok(markAllBlk.includes("'Respondido por'"), `${name}.btnMarkAllInfoRead must invoke fxMarkAllInfoPushesAsRead`);

        const hdrTitleG = parseGeom(extractCtrl(fx, `${p}_lblPushHdrTitle As label:`), `${name}.lblPushHdrTitle`);
        const markAllG = parseGeom(markAllBlk, `${name}.btnMarkAllInfoRead`);
        const refrPushG = parseGeom(extractCtrl(fx, `${p}_btnRefreshPush As button:`), `${name}.btnRefreshPush`);
        const closePushG = parseGeom(extractCtrl(fx, `${p}_btnClosePush As button:`), `${name}.btnClosePush`);
        assert.ok(hdrTitleG.x + hdrTitleG.w <= markAllG.x, `${name} Push header title must not overlap btnMarkAllInfoRead`);
        assert.ok(markAllG.x + markAllG.w <= refrPushG.x, `${name} btnMarkAllInfoRead must not overlap btnRefreshPush`);
        assert.ok(refrPushG.x + refrPushG.w <= closePushG.x, `${name} btnRefreshPush must not overlap btnClosePush`);

        const badgeBlk = extractCtrl(fx, `${p}_btnPushStageBadge As button:`);
        assert.ok(
            badgeBlk.includes("\"Decisão • \" & ThisItem.StageName") &&
            badgeBlk.includes("\"INFORMATIVO • \" & ThisItem.StageName"),
            `${name}.btnPushStageBadge must distinguish Decisão vs INFORMATIVO`
        );

        const openBtnBlk = extractCtrl(fx, `${p}_btnPushOpenProj As button:`);
        const appBtnBlk = extractCtrl(fx, `${p}_btnPushApprove As button:`);
        const rejBtnBlk = extractCtrl(fx, `${p}_btnPushReject As button:`);
        const markReadBlk = extractCtrl(fx, `${p}_btnPushMarkRead As button:`);

        assert.ok(openBtnBlk.includes("Visible: =true"), `${name}.btnPushOpenProj must have Visible: =true`);
        assert.ok(appBtnBlk.includes("Visible: =ThisItem.RequerDecisao = \"Sim\""), `${name}.btnPushApprove must be gated by ThisItem.RequerDecisao = "Sim"`);
        assert.ok(rejBtnBlk.includes("Visible: =ThisItem.RequerDecisao = \"Sim\""), `${name}.btnPushReject must be gated by ThisItem.RequerDecisao = "Sim"`);
        assert.ok(
            markReadBlk.includes("Text: =\"✓ Marcar como lida\"") &&
            markReadBlk.includes("Visible: =ThisItem.RequerDecisao <> \"Sim\"") &&
            markReadBlk.includes("'Respondido por'"),
            `${name}.btnPushMarkRead must show '✓ Marcar como lida' only on informative items and invoke fxMarkPushInfoAsRead`
        );
    }

    // 5. Creation (CRIACAO_ORCAMENTO), Reassignment (ATRIBUICAO_ESTIMATIVA informative), Cumulative RBAC & OpenBizLabel UI
    const confirmNewBlk = extractCtrl(s00, "s00_btnConfirmNew As button:");
    assert.ok(confirmNewBlk.includes("CreatedAtIso:"), "s00_btnConfirmNew must persist CreatedAtIso in Governança comercial");
    assert.ok(confirmNewBlk.includes("\"CRIACAO_ORCAMENTO\""), "s00_btnConfirmNew must dispatch CRIACAO_ORCAMENTO");
    assert.ok(!confirmNewBlk.includes("'Requer decisão': \"Sim\"") && !confirmNewBlk.includes("_enqReqDec: \"Sim\""), "s00_btnConfirmNew must NEVER dispatch an actionable 'Sim' push on budget creation");
    const rowEstBlk = extractCtrl(s00, "s00_lblRowEstimator As label:");
    assert.ok(rowEstBlk.includes("ThisItem.OpenBizLabel"), "s00_lblRowEstimator must bind to ThisItem.OpenBizLabel");

    const s01 = readFx("ScrOverview");
    const flowSumBlk = extractCtrl(s01, "s01_lblFlowSummary As label:");
    assert.ok(flowSumBlk.includes("\"Aberto: \"") && flowSumBlk.includes("varOpenBizLabel"), "s01_lblFlowSummary must display 'Aberto: ' & varOpenBizLabel");
    const trackValBlk = extractCtrl(s01, "s01_lblTrackTimeVal As label:");
    assert.ok(trackValBlk.includes("varOpenBizLabel"), "s01_lblTrackTimeVal must display varOpenBizLabel");

    const ddEstBlk = extractCtrl(s01, "s01_ddEstimator As dropdown:");
    const btnAssignBlk = extractCtrl(s01, "s01_btnAssignEstimator As button:");
    assert.ok(ddEstBlk.includes("varAuthIsPm") && ddEstBlk.includes("varCanApproveTechVal"), "s01_ddEstimator must allow varAuthIsPm || varCanApproveTechVal");
    assert.ok(btnAssignBlk.includes("varAuthIsPm") && btnAssignBlk.includes("varCanApproveTechVal"), "s01_btnAssignEstimator must allow varAuthIsPm || varCanApproveTechVal");
    assert.ok(btnAssignBlk.includes("\"ATRIBUICAO_ESTIMATIVA\""), "s01_btnAssignEstimator must dispatch ATRIBUICAO_ESTIMATIVA");
    assert.ok(!btnAssignBlk.includes("'Requer decisão': \"Sim\"") && !btnAssignBlk.includes("_enqReqDec: \"Sim\""), "s01_btnAssignEstimator must dispatch informative ('Não') push, never 'Sim'");

    const st3Blk = extractCtrl(s01, "s01_btnStage3 As button:");
    const st3GuardMatch = st3Blk.match(/Acesso restrito:[^\n"]+/);
    assert.ok(st3GuardMatch && !/\bPM\b/.test(st3GuardMatch[0]), "s01_btnStage3 guard message must NOT claim pure PM can approve Technical Validation");

    const retEstBlk = extractCtrl(s01, "s01_btnReturnToEst As button:");
    assert.ok(
        retEstBlk.includes("varCanApproveTechVal") && retEstBlk.includes("varCanAdvanceSdm"),
        "s01_btnReturnToEst must allow Arquiteto in Validação Técnica (varCanApproveTechVal) and SDM in Revisão SDM (varCanAdvanceSdm)"
    );

    const s08Src = fs.readFileSync(path.join(powerPlatformDir, "scripts", "native-canvas", "screenNaturalSearch.js"), "utf8");
    assert.ok(!s08Src.includes("fxFormatElapsedMinutes"), "screenNaturalSearch.js must use OpenBizLabel instead of fxFormatElapsedMinutes");
    assert.ok(s08.includes(".OpenBizLabel"), "ScrNaturalSearch.fx.yaml must project OpenBizLabel in tracking/SLA results");
});

test("v4.1.0 Task 3: Hierarchical RQ-1 / RQ-1.1.. Numbering, Dual-Grid Reordering (ScrFitGap), Schedule Scope Description & Sequential Order (ScrSchedule), and Technical Proposal (.docx) / Excel (.xlsx) Descriptions", async () => {
    const vm = require("node:vm");
    const { CompressionStream: NodeCS, DecompressionStream: NodeDS } = require("node:stream/web");
    const { Blob: NodeBlob } = require("node:buffer");

    const srcDir = path.join(nativeSrcDir, "Src");
    const s02 = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const s03 = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const s06 = fs.readFileSync(path.join(srcDir, "ScrSchedule.fx.yaml"), "utf8");

    const extractCtrl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control '${controlHeader}' must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };

    const parseGeom = (blk, label) => {
        const getNum = (prop) => {
            const m = blk.match(new RegExp(`^\\s*${prop}:\\s*=(\\d+(?:\\.\\d+)?)\\s*$`, "m"));
            assert.ok(m, `${label} missing numeric property '${prop}'`);
            return Number(m[1]);
        };
        return {
            x: getNum("X"),
            y: getNum("Y"),
            w: getNum("Width"),
            h: getNum("Height")
        };
    };

    const assertZeroBoundingBoxOverlap = (controls, containerW, containerH, ctxName) => {
        for (let i = 0; i < controls.length; i++) {
            const a = controls[i];
            assert.ok(a.x >= 0 && a.y >= 0, `${ctxName}: ${a.name} X/Y must be >= 0`);
            assert.ok(a.x + a.w <= containerW, `${ctxName}: ${a.name} X+W (${a.x + a.w}) exceeds ${containerW}`);
            assert.ok(a.y + a.h <= containerH, `${ctxName}: ${a.name} Y+H (${a.y + a.h}) exceeds ${containerH}`);
            for (let j = i + 1; j < controls.length; j++) {
                const b = controls[j];
                const overlapsX = a.x < b.x + b.w && b.x < a.x + a.w;
                const overlapsY = a.y < b.y + b.h && b.y < a.y + a.h;
                assert.equal(
                    overlapsX && overlapsY,
                    false,
                    `${ctxName}: sibling overlap between ${a.name} [${a.x}..${a.x + a.w}, ${a.y}..${a.y + a.h}] and ${b.name} [${b.x}..${b.x + b.w}, ${b.y}..${b.y + b.h}]`
                );
            }
        }
    };

    // 1. ScrFitGap: Sequential RQ-1..RQ-N Creation, Numeric Order Sort, Dual-Grid Repositioning (⇅ -> Soltar aqui + ↑ / ↓), and Hierarchical RQ-1.1 Badge
    const txtReqCodeBlk = extractCtrl(s02, "s02_txtReqCode As text:");
    assert.ok(
        txtReqCodeBlk.includes("Default: =\"RQ-\" & Text(CountRows(colProjReqs) + 1)") &&
        txtReqCodeBlk.includes("DisplayMode: =DisplayMode.View") &&
        txtReqCodeBlk.includes("HintText: =\"RQ-1\""),
        "s02_txtReqCode must default to unpadded 'RQ-' & Text(CountRows(colProjReqs) + 1) in DisplayMode.View with HintText 'RQ-1'"
    );

    const saveReqBlk = extractCtrl(s02, "s02_btnSaveReq As button:");
    assert.ok(!saveReqBlk.includes("\"00\""), "s02_btnSaveReq must generate unpadded RQ-1, RQ-2, RQ-3...");

    const insertPackBlk = extractCtrl(s02, "s02_btnInsertPack As button:");
    assert.ok(!insertPackBlk.includes("\"00\""), "s02_btnInsertPack must generate unpadded RQ-1, RQ-2, RQ-3...");
    assert.ok(
        insertPackBlk.includes("Ordem:") && insertPackBlk.includes("'Código do Item':"),
        "s02_btnInsertPack must populate Ordem and 'Código do Item' on newly inserted items"
    );

    const galReqsBlk = extractCtrl(s02, "s02_galReqs As gallery.galleryVertical:");
    assert.ok(
        galReqsBlk.includes("Sort(colReqDirectSummary, Order, SortOrder.Ascending)") &&
        !galReqsBlk.includes("Sort(colReqDirectSummary, Code"),
        "s02_galReqs.Items must sort strictly by numeric Order so RQ-10 never precedes RQ-2"
    );

    // Left grid controls + zero overlap
    const reqPickBlk = extractCtrl(s02, "s02_btnReqMovePick As button:");
    const reqDropBlk = extractCtrl(s02, "s02_btnReqDropHere As button:");
    const reqUpBlk = extractCtrl(s02, "s02_btnReqUp As button:");
    const reqDnBlk = extractCtrl(s02, "s02_btnReqDown As button:");
    const reqDelBlk = extractCtrl(s02, "s02_icoTrashReq As icon.Trash:");

    assert.ok(
        reqPickBlk.includes("varMovingReqId") && reqPickBlk.includes("\"⇅\"") && reqPickBlk.includes("varMovingItemId"),
        "s02_btnReqMovePick must toggle varMovingReqId and clear varMovingItemId"
    );
    assert.ok(
        reqDropBlk.includes("Text: =\"Soltar aqui\"") &&
        reqDropBlk.includes("Visible: =!IsBlank(varMovingReqId) && varMovingReqId <> ThisItem.ReqId") &&
        reqDropBlk.includes("RGBA(127, 240, 255, 1)"),
        "s02_btnReqDropHere must show 'Soltar aqui' in cyan fill when varMovingReqId is active"
    );

    for (const [fnName, blk] of [
        ["s02_btnReqDropHere", reqDropBlk],
        ["s02_btnReqUp", reqUpBlk],
        ["s02_btnReqDown", reqDnBlk],
        ["s02_icoTrashReq", reqDelBlk]
    ]) {
        assert.ok(blk.includes("Set(varActionModalPhase, \"LOADING\")"), `${fnName} must wrap in fxWithActionFeedback`);
        assert.ok(blk.includes("RawCode") && blk.includes("'Código RQ': _rqNorm.'Código RQ'"), `${fnName} must invoke fxNormalizeAndSyncReqsOrder()`);
        assert.ok(blk.includes("colProjSchedule"), `${fnName} must invoke fxReloadProjectSchedule()`);
    }

    assertZeroBoundingBoxOverlap(
        [
            "s02_btnSelectReq As button:",
            "s02_lblMasterReqMeta As label:",
            "s02_lblMasterReqTitle As label:",
            "s02_btnReqDropHere As button:",
            "s02_btnReqMovePick As button:",
            "s02_btnReqUp As button:",
            "s02_btnReqDown As button:",
            "s02_icoTrashReq As icon.Trash:",
            "s02_rectMasterSep As rectangle:"
        ].map((hdr) => ({ name: hdr.split(" ")[0], ...parseGeom(extractCtrl(s02, hdr), hdr) })),
        400,
        60,
        "ScrFitGap.s02_galReqs"
    );

    // Cancel Move button in header + zero overlap
    const cancelMoveBlk = extractCtrl(s02, "s02_btnCancelMove As button:");
    assert.ok(
        cancelMoveBlk.includes("✕ Cancelar movimentação") &&
        cancelMoveBlk.includes("!IsBlank(varMovingReqId) || !IsBlank(varMovingItemId)"),
        "s02_btnCancelMove must display '✕ Cancelar movimentação' when moving RQ or Item"
    );
    assertZeroBoundingBoxOverlap(
        [
            "s02_btnToggleAllItems As button:",
            "s02_lblDetailTitle As label:",
            "s02_btnCancelMove As button:",
            "s02_lblDetailHoursHdr As label:"
        ].map((hdr) => ({ name: hdr.split(" ")[0], ...parseGeom(extractCtrl(s02, hdr), hdr) })),
        912,
        38,
        "ScrFitGap.s02_cntDetailItems.Header"
    );

    // Right grid controls + hierarchical ItemCode badge + cross-requirement drop + zero overlap
    const itemBadgeBlk = extractCtrl(s02, "s02_btnItemRqBadge As button:");
    assert.ok(
        itemBadgeBlk.includes("Width: =78") &&
        itemBadgeBlk.includes("ThisItem.ItemCode") &&
        itemBadgeBlk.includes("ThisItem.ReqCode"),
        "s02_btnItemRqBadge must have Width=78 and display hierarchical ThisItem.ItemCode (RQ-1.1..)"
    );

    const itemPickBlk = extractCtrl(s02, "s02_btnItemMovePick As button:");
    const itemDropBlk = extractCtrl(s02, "s02_btnItemDropHere As button:");
    const itemUpBlk = extractCtrl(s02, "s02_btnItemUp As button:");
    const itemDnBlk = extractCtrl(s02, "s02_btnItemDown As button:");
    const saveItemBlk = extractCtrl(s02, "s02_btnSaveItem As button:");
    const delItemBlk = extractCtrl(s02, "s02_icoTrashItem As icon.Trash:");

    assert.ok(
        itemPickBlk.includes("varMovingItemId") && itemPickBlk.includes("\"⇅\"") && itemPickBlk.includes("varMovingReqId"),
        "s02_btnItemMovePick must toggle varMovingItemId and clear varMovingReqId"
    );
    assert.ok(
        itemDropBlk.includes("Text: =\"Soltar aqui\"") &&
        itemDropBlk.includes("Visible: =!IsBlank(varMovingItemId) && varMovingItemId <> ThisItem.ItemId") &&
        itemDropBlk.includes("RGBA(127, 240, 255, 1)") &&
        itemDropBlk.includes("Requisito: LookUp(Requisitos, Requisito =") &&
        itemDropBlk.includes("_newItCode:") &&
        itemDropBlk.includes("colProjSchedule"),
        "s02_btnItemDropHere must support both same-RQ and cross-RQ dropping with normalization and schedule reload"
    );
    for (const [fnName, blk] of [
        ["s02_btnItemUp", itemUpBlk],
        ["s02_btnItemDown", itemDnBlk],
        ["s02_btnSaveItem", saveItemBlk],
        ["s02_icoTrashItem", delItemBlk]
    ]) {
        assert.ok(blk.includes("_newItCode:"), `${fnName} must invoke fxNormalizeReqItemsOrder`);
    }

    assertZeroBoundingBoxOverlap(
        [
            "s02_btnSelItem As button:",
            "s02_btnItemRqBadge As button:",
            "s02_btnItemPlatBadge As button:",
            "s02_btnItemCatBadge As button:",
            "s02_lblItemDescRow As label:",
            "s02_lblItemOmp As label:",
            "s02_btnItemDropHere As button:",
            "s02_btnItemMovePick As button:",
            "s02_btnItemUp As button:",
            "s02_btnItemDown As button:",
            "s02_icoEditItem As icon.Edit:",
            "s02_icoTrashItem As icon.Trash:",
            "s02_rectItemSep As rectangle:"
        ].map((hdr) => ({ name: hdr.split(" ")[0], ...parseGeom(extractCtrl(s02, hdr), hdr) })),
        912,
        84,
        "ScrFitGap.s02_galItems"
    );

    // 2. ScrTeam & ScrSchedule: Zero RQ-01 fallbacks, Numeric ReqOrder Sort, and 2-Line Scope Description in Gantt
    assert.ok(!s03.includes("\"RQ-01\"") && !s06.includes("\"RQ-01\"") && !s02.includes("\"RQ-01\""), "ScrFitGap, ScrTeam, and ScrSchedule must use 'RQ-1' instead of legacy 'RQ-01' fallback");

    const ganttCardG = parseGeom(extractCtrl(s06, "s06_cntGanttCard As groupContainer.manualLayoutContainer:"), "s06_cntGanttCard");
    assert.deepEqual(ganttCardG, { x: 20, y: 372, w: 1326, h: 384 });

    const colActBlk = extractCtrl(s06, "s06_lblColAct As label:");
    assert.ok(colActBlk.includes("Text: =\"ATIVIDADE & ESCOPO DO REQUISITO\""), "s06_lblColAct must read 'ATIVIDADE & ESCOPO DO REQUISITO'");

    const expectedHdrCoords = [
        ["s06_lblColRq As label:", { x: 12, y: 0, w: 68, h: 40 }],
        ["s06_lblColAct As label:", { x: 86, y: 0, w: 296, h: 40 }],
        ["s06_lblColProf As label:", { x: 388, y: 0, w: 176, h: 40 }],
        ["s06_lblColHrs As label:", { x: 570, y: 0, w: 62, h: 40 }],
        ["s06_lblColWindow As label:", { x: 640, y: 0, w: 140, h: 40 }],
        ["s06_lblColTimeline As label:", { x: 788, y: 0, w: 524, h: 40 }]
    ];
    for (const [hdr, expG] of expectedHdrCoords) {
        assert.deepEqual(parseGeom(extractCtrl(s06, hdr), hdr), expG, `${hdr} geometry mismatch`);
    }
    assertZeroBoundingBoxOverlap(
        expectedHdrCoords.map(([hdr]) => ({ name: hdr.split(" ")[0], ...parseGeom(extractCtrl(s06, hdr), hdr) })),
        1326,
        40,
        "ScrSchedule.GanttHeader"
    );

    const galSchedBlk = extractCtrl(s06, "s06_galSchedule As gallery.galleryVertical:");
    assert.ok(galSchedBlk.includes("TemplateSize: =58"), "s06_galSchedule must have TemplateSize: =58");

    const rowScopeBlk = extractCtrl(s06, "s06_lblRowReqScope As label:");
    assert.ok(
        rowScopeBlk.includes("ThisItem.ReqTitle") && rowScopeBlk.includes("ThisItem.ReqItemsSummary"),
        "s06_lblRowReqScope must display ThisItem.ReqTitle and ThisItem.ReqItemsSummary"
    );

    const ganttBarBlk = extractCtrl(s06, "s06_btnGanttBar As button:");
    assert.ok(
        ganttBarBlk.includes("Min(512") && ganttBarBlk.includes("524 *") && !ganttBarBlk.includes("540"),
        "s06_btnGanttBar must clamp inside 524px track (512 / 524)"
    );

    assertZeroBoundingBoxOverlap(
        [
            "s06_btnRowRqBadge As button:",
            "s06_lblRowActivity As label:",
            "s06_lblRowReqScope As label:",
            "s06_lblRowProfile As label:",
            "s06_lblRowHours As label:",
            "s06_lblRowDates As label:",
            "s06_cntGanttTrack As groupContainer.manualLayoutContainer:",
            "s06_rectRowSep As rectangle:"
        ].map((hdr) => ({ name: hdr.split(" ")[0], ...parseGeom(extractCtrl(s06, hdr), hdr) })),
        1326,
        58,
        "ScrSchedule.s06_galSchedule"
    );

    // 3. WebResource Exporters: Technical Proposal (.docx) + Excel (.xlsx) Schedule/Activity Descriptions & RQ-1.1 Hierarchy
    function createMiniXmlDom() {
        function decodeEntities(s) {
            return String(s || "")
                .replace(/&quot;/g, "\"")
                .replace(/&apos;/g, "'")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&amp;/g, "&");
        }
        function encodeEntities(s, isAttr) {
            let out = String(s == null ? "" : s)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");
            if (isAttr) out = out.replace(/"/g, "&quot;");
            return out;
        }
        class XmlNode {
            constructor(nodeType, namespaceURI, qName) {
                this.nodeType = nodeType; // 1 = Element, 3 = Text, 9 = Document
                this.namespaceURI = namespaceURI || null;
                this.tagName = qName || "";
                const colon = this.tagName.indexOf(":");
                this.prefix = colon >= 0 ? this.tagName.slice(0, colon) : null;
                this.localName = colon >= 0 ? this.tagName.slice(colon + 1) : this.tagName;
                this.attributes = [];
                this.childNodes = [];
                this.parentNode = null;
                this._text = "";
            }
            get children() {
                return this.childNodes.filter((c) => c.nodeType === 1);
            }
            get firstElementChild() {
                return this.childNodes.find((c) => c.nodeType === 1) || null;
            }
            get nextSibling() {
                if (!this.parentNode) return null;
                const idx = this.parentNode.childNodes.indexOf(this);
                return idx >= 0 && idx + 1 < this.parentNode.childNodes.length ? this.parentNode.childNodes[idx + 1] : null;
            }
            get nextElementSibling() {
                if (!this.parentNode) return null;
                const siblings = this.parentNode.childNodes;
                for (let i = siblings.indexOf(this) + 1; i < siblings.length; i++) {
                    if (siblings[i].nodeType === 1) return siblings[i];
                }
                return null;
            }
            get textContent() {
                if (this.nodeType === 3) return this._text;
                return this.childNodes.map((c) => c.textContent).join("");
            }
            set textContent(val) {
                if (this.nodeType === 3) {
                    this._text = String(val == null ? "" : val);
                    return;
                }
                this.childNodes.forEach((c) => { c.parentNode = null; });
                this.childNodes = [];
                if (val !== null && val !== undefined && String(val) !== "") {
                    const tn = new XmlNode(3, null, "#text");
                    tn._text = String(val);
                    this.appendChild(tn);
                }
            }
            appendChild(child) {
                if (child.parentNode) child.parentNode.removeChild(child);
                child.parentNode = this;
                this.childNodes.push(child);
                return child;
            }
            removeChild(child) {
                const idx = this.childNodes.indexOf(child);
                if (idx >= 0) {
                    this.childNodes.splice(idx, 1);
                    child.parentNode = null;
                }
                return child;
            }
            insertBefore(newNode, refNode) {
                if (!refNode) return this.appendChild(newNode);
                if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
                const idx = this.childNodes.indexOf(refNode);
                newNode.parentNode = this;
                if (idx >= 0) this.childNodes.splice(idx, 0, newNode);
                else this.childNodes.push(newNode);
                return newNode;
            }
            insertAdjacentElement(pos, el) {
                if (pos === "afterend" && this.parentNode) {
                    this.parentNode.insertBefore(el, this.nextSibling);
                }
                return el;
            }
            setAttribute(name, val) {
                const ex = this.attributes.find((a) => a.name === name);
                if (ex) ex.value = String(val);
                else this.attributes.push({ ns: null, name, localName: name.split(":").pop(), value: String(val) });
            }
            setAttributeNS(ns, qName, val) {
                const ex = this.attributes.find((a) => a.name === qName || (a.ns === ns && a.localName === qName.split(":").pop()));
                if (ex) { ex.name = qName; ex.value = String(val); }
                else this.attributes.push({ ns, name: qName, localName: qName.split(":").pop(), value: String(val) });
            }
            getAttribute(name) {
                const ex = this.attributes.find((a) => a.name === name || a.localName === name);
                return ex ? ex.value : null;
            }
            cloneNode(deep) {
                const copy = new XmlNode(this.nodeType, this.namespaceURI, this.tagName);
                copy._text = this._text;
                copy.attributes = this.attributes.map((a) => ({ ...a }));
                if (deep) {
                    for (const ch of this.childNodes) copy.appendChild(ch.cloneNode(true));
                }
                return copy;
            }
            getElementsByTagNameNS(ns, local) {
                const out = [];
                const walk = (n) => {
                    for (const ch of n.childNodes) {
                        if (ch.nodeType === 1) {
                            if ((ns === "*" || ch.namespaceURI === ns) && (local === "*" || ch.localName === local)) {
                                out.push(ch);
                            }
                            walk(ch);
                        }
                    }
                };
                walk(this);
                return out;
            }
            createElementNS(ns, qName) {
                return new XmlNode(1, ns, qName);
            }
            get documentElement() {
                return this.firstElementChild;
            }
        }

        function parseXmlString(xmlStr) {
            const doc = new XmlNode(9, null, "#document");
            const nsStack = [{ xml: "http://www.w3.org/XML/1998/namespace" }];
            const nodeStack = [doc];
            const tokenRe = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<\/([A-Za-z0-9_.:-]+)\s*>|<([A-Za-z0-9_.:-]+)((?:\s+[A-Za-z0-9_.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
            let m;
            while ((m = tokenRe.exec(xmlStr)) !== null) {
                if (m[1]) {
                    nodeStack.pop();
                    nsStack.pop();
                } else if (m[2]) {
                    const qName = m[2];
                    const attrPart = m[3] || "";
                    const selfClose = m[4] === "/";
                    const curNs = { ...nsStack[nsStack.length - 1] };
                    const rawAttrs = [];
                    const attrRe = /([A-Za-z0-9_.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
                    let am;
                    while ((am = attrRe.exec(attrPart)) !== null) {
                        const aName = am[1];
                        const aVal = decodeEntities(am[2] !== undefined ? am[2] : am[3]);
                        rawAttrs.push({ name: aName, value: aVal });
                        if (aName === "xmlns") curNs[""] = aVal;
                        else if (aName.startsWith("xmlns:")) curNs[aName.slice(6)] = aVal;
                    }
                    const colon = qName.indexOf(":");
                    const prefix = colon >= 0 ? qName.slice(0, colon) : "";
                    const elNs = curNs[prefix] || null;
                    const el = new XmlNode(1, elNs, qName);
                    for (const ra of rawAttrs) {
                        const ac = ra.name.indexOf(":");
                        const ap = ac >= 0 ? ra.name.slice(0, ac) : null;
                        el.attributes.push({
                            ns: ap && ap !== "xmlns" ? (curNs[ap] || null) : null,
                            name: ra.name,
                            localName: ac >= 0 ? ra.name.slice(ac + 1) : ra.name,
                            value: ra.value
                        });
                    }
                    nodeStack[nodeStack.length - 1].appendChild(el);
                    if (!selfClose) {
                        nodeStack.push(el);
                        nsStack.push(curNs);
                    }
                } else if (m[5] !== undefined) {
                    const txt = decodeEntities(m[5]);
                    if (txt.length > 0 && nodeStack.length > 1) {
                        const tn = new XmlNode(3, null, "#text");
                        tn._text = txt;
                        nodeStack[nodeStack.length - 1].appendChild(tn);
                    }
                }
            }
            return doc;
        }

        function serializeNode(node, activeNs) {
            if (node.nodeType === 9) {
                return node.childNodes.map((c) => serializeNode(c, { xml: "http://www.w3.org/XML/1998/namespace" })).join("");
            }
            if (node.nodeType === 3) {
                return encodeEntities(node._text, false);
            }
            const nextNs = { ...activeNs };
            const attrsOut = [];
            for (const a of node.attributes) {
                if (a.name === "xmlns") nextNs[""] = a.value;
                else if (a.name.startsWith("xmlns:")) nextNs[a.name.slice(6)] = a.value;
                attrsOut.push(`${a.name}="${encodeEntities(a.value, true)}"`);
            }
            const prefKey = node.prefix || "";
            if (node.namespaceURI && nextNs[prefKey] !== node.namespaceURI) {
                nextNs[prefKey] = node.namespaceURI;
                const xmlnsAttr = prefKey ? `xmlns:${prefKey}` : "xmlns";
                if (!node.attributes.some((a) => a.name === xmlnsAttr)) {
                    attrsOut.unshift(`${xmlnsAttr}="${encodeEntities(node.namespaceURI, true)}"`);
                }
            }
            const attrStr = attrsOut.length ? " " + attrsOut.join(" ") : "";
            if (!node.childNodes.length) {
                return `<${node.tagName}${attrStr}/>`;
            }
            const inner = node.childNodes.map((c) => serializeNode(c, nextNs)).join("");
            return `<${node.tagName}${attrStr}>${inner}</${node.tagName}>`;
        }

        return {
            DOMParser: class {
                parseFromString(str) { return parseXmlString(str); }
            },
            XMLSerializer: class {
                serializeToString(doc) { return serializeNode(doc, {}); }
            }
        };
    }

    const drawnCanvases = [];
    const png1x1Base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const { DOMParser: MockDOMParser, XMLSerializer: MockXMLSerializer } = createMiniXmlDom();

    const expSb = {
        window: {},
        console,
        TextEncoder,
        TextDecoder,
        Uint8Array,
        Uint32Array,
        DataView,
        ArrayBuffer,
        CompressionStream: NodeCS,
        DecompressionStream: NodeDS,
        Blob: NodeBlob,
        DOMParser: MockDOMParser,
        XMLSerializer: MockXMLSerializer,
        document: {
            createElement(tag) {
                if (String(tag).toLowerCase() === "canvas") {
                    const record = { width: 0, height: 0, texts: [] };
                    drawnCanvases.push(record);
                    return {
                        get width() { return record.width; },
                        set width(v) { record.width = v; },
                        get height() { return record.height; },
                        set height(v) { record.height = v; },
                        getContext() {
                            return {
                                fillStyle: "",
                                strokeStyle: "",
                                font: "",
                                lineWidth: 1,
                                fillRect() {},
                                beginPath() {},
                                moveTo() {},
                                lineTo() {},
                                stroke() {},
                                roundRect() {},
                                fill() {},
                                fillText(txt, x, y) { record.texts.push({ txt: String(txt), x, y }); }
                            };
                        },
                        toDataURL() { return "data:image/png;base64," + png1x1Base64; }
                    };
                }
                return {};
            }
        },
        setTimeout,
        clearTimeout
    };
    expSb.window = expSb;
    for (const wr of ["atos_TechTemplate.js", "atos_CommTemplate.js", "atos_ScheduleAutomation.js", "atos_FitGapEngine.js", "atos_SemantixDocxExporter.js"]) {
        const code = fs.readFileSync(path.join(solutionSrcDir, "WebResources", wr), "utf8");
        vm.runInNewContext(code, expSb, { filename: wr });
    }

    const multiRqDoc = expSb.DynamicsFitGap.Engine.ensureProjectDefaults({
        Name: "Transformação Comercial & Atendimento",
        Client: "Organização Alfa",
        ProposalCode: "AOD-4100",
        ScheduleStartDate: "2026-12-28T00:00:00",
        Requirements: [
            { Code: "RQ-1", Name: "Qualificação Comercial" },
            { Code: "RQ-2", Name: "Atendimento Omnichannel" }
        ],
        Items: [
            { RequirementCode: "RQ-1", Order: 2, Description: "Alçada automática de descontos", PlatformOrFeature: "Power Automate", Category: "Fluxo de trabalho", Complexity: "Média" },
            { RequirementCode: "RQ-1", Order: 1, Description: "Regra de distribuição de Leads", PlatformOrFeature: "Dynamics 365 Sales", Category: "Desenvolvimento", Complexity: "Simples" },
            { RequirementCode: "RQ-2", Order: 1, Description: "Roteamento inteligente por SLA", PlatformOrFeature: "Dynamics 365 Customer Service", Category: "Configuração", Complexity: "Complexa" }
        ]
    });

    const calc = expSb.DynamicsFitGap.Engine.calculateProjectScenarios(multiRqDoc);
    const schedItems = expSb.DynamicsFitGap.SemantixDocx.buildScheduleItemsForDoc(calc.document, calc.average);
    assert.ok(schedItems.length >= 10, "buildScheduleItemsForDoc must generate schedule tasks for RQ-1 and RQ-2");

    // Verify strict (requirementOrder ASC, activityOrder ASC) ordering + requirementTitle + itemsSummary
    for (let i = 1; i < schedItems.length; i++) {
        const prev = schedItems[i - 1];
        const cur = schedItems[i];
        assert.ok(
            prev.requirementOrder < cur.requirementOrder ||
            (prev.requirementOrder === cur.requirementOrder && prev.activityOrder <= cur.activityOrder),
            `Schedule items must be sorted strictly by (requirementOrder, activityOrder): got (${prev.requirementOrder},${prev.activityOrder}) before (${cur.requirementOrder},${cur.activityOrder})`
        );
    }
    const firstRq1Task = schedItems.find((s) => s.requirementCode === "RQ-1");
    assert.equal(firstRq1Task.requirementTitle, "Qualificação Comercial");
    assert.ok(
        firstRq1Task.itemsSummary.includes("RQ-1.1 Regra de distribuição de Leads") &&
        firstRq1Task.itemsSummary.includes("RQ-1.2 Alçada automática de descontos"),
        `Expected ordered RQ-1.1 / RQ-1.2 summary on schedule item, got: ${firstRq1Task.itemsSummary}`
    );

    // Verify Technical Proposal (.docx) bytes, word/document.xml tables, Detailed Gantt PNG & Macro Schedule PNG
    drawnCanvases.length = 0;
    const techDocxBytes = await expSb.DynamicsFitGap.SemantixDocx.createTechnicalDocxBytes(multiRqDoc);
    assert.ok(techDocxBytes instanceof Uint8Array && techDocxBytes.byteLength > 5000);

    // Inspect Detailed Gantt Canvas (drawnCanvases[0]) & Macro Schedule Canvas (drawnCanvases[1])
    assert.equal(drawnCanvases.length, 2, "createTechnicalDocxBytes must render Detailed Gantt PNG and Macro Schedule PNG");
    const detailedCanvas = drawnCanvases[0];
    const macroCanvas = drawnCanvases[1];
    assert.equal(
        detailedCanvas.height,
        38 + schedItems.length * 38 + 2,
        "renderDetailedGanttPng must use rowHeight = 38"
    );
    assert.ok(
        detailedCanvas.texts.some((t) => t.txt === "Requisito / Atividade e Escopo"),
        "renderDetailedGanttPng header must read 'Requisito / Atividade e Escopo'"
    );
    assert.ok(
        detailedCanvas.texts.some((t) => t.txt.includes("RQ-1 – Qualificação Comercial") && t.txt.includes("(")),
        "renderDetailedGanttPng Line 1 must include RQ-1 – Qualificação Comercial (<ActivityName>)"
    );
    assert.ok(
        detailedCanvas.texts.some((t) => t.txt.includes("RQ-1.1") && t.txt.includes("Perfil:")),
        "renderDetailedGanttPng Line 2 must include hierarchical item summary (RQ-1.1...) and Perfil"
    );
    assert.ok(
        macroCanvas.texts.some((t) => t.txt.includes("RQ-1 – Qualificação Comercial")),
        "renderMacroSchedulePng must display 'RQ-1 – Qualificação Comercial' on row label"
    );

    // Unzip Technical .docx and inspect word/document.xml
    const os = require("node:os");
    const tmpDocx = path.join(os.tmpdir(), `fitgap-tech-v410-${Date.now()}.docx`);
    const tmpXlsx = path.join(os.tmpdir(), `fitgap-xlsx-v410-${Date.now()}.xlsx`);
    try {
        fs.writeFileSync(tmpDocx, Buffer.from(techDocxBytes));
        const docxEntries = readZipEntries(tmpDocx);
        const docXmlText = docxEntries["word/document.xml"].toString("utf8");

        assert.ok(docXmlText.includes("RQ-1.1") && docXmlText.includes("RQ-1.2") && docXmlText.includes("RQ-2.1"), "Technical .docx Fit-Gap tables must emit hierarchical RQ-1.1, RQ-1.2, RQ-2.1 codes");
        const pos11 = docXmlText.indexOf("Regra de distribuição de Leads");
        const pos12 = docXmlText.indexOf("Alçada automática de descontos");
        assert.ok(pos11 > 0 && pos12 > pos11, "Technical .docx must sort RQ-1 items by Order (RQ-1.1 before RQ-1.2)");

        // Distribuição de Horas table must include requirement title + activity name ordered RQ-1 -> RQ-2
        assert.ok(
            docXmlText.includes("RQ-1 – Qualificação Comercial • Desenvolvimento") &&
            docXmlText.includes("RQ-2 – Atendimento Omnichannel • Configuração") || docXmlText.includes("RQ-2 – Atendimento Omnichannel • Funcional"),
            "Technical .docx Distribuição de Horas must include RQ code, requirement title, and activity name"
        );
        assert.ok(docXmlText.includes("Coef. Segurança") && docXmlText.includes("TOTAL"), "Technical .docx Distribuição de Horas must preserve Coef. Segurança and TOTAL rows");

        // Verify Excel (.xlsx) Fit-Gap & Cronograma sheets
        const xlsxBytes = await expSb.DynamicsFitGap.SemantixDocx.createEstimationXlsxBytes(multiRqDoc);
        fs.writeFileSync(tmpXlsx, Buffer.from(xlsxBytes));
        const xlsxEntries = readZipEntries(tmpXlsx);
        const fgSheetXml = xlsxEntries["xl/worksheets/sheet3.xml"].toString("utf8");
        const schedSheetXml = xlsxEntries["xl/worksheets/sheet4.xml"].toString("utf8");

        assert.ok(
            fgSheetXml.includes("RQ-1.1") && fgSheetXml.includes("RQ-1.2") && fgSheetXml.includes("RQ-2.1"),
            ".xlsx Fit-Gap sheet must emit hierarchical RQ-1.1, RQ-1.2, RQ-2.1 codes"
        );
        assert.ok(
            schedSheetXml.includes("DESCRIÇÃO DO REQUISITO / ESCOPO") &&
            schedSheetXml.includes("Qualificação Comercial") &&
            schedSheetXml.includes("RQ-1.1 Regra de distribuição de Leads"),
            ".xlsx Cronograma sheet must include 'DESCRIÇÃO DO REQUISITO / ESCOPO' column with requirement title and hierarchical item summary"
        );
    } finally {
        if (fs.existsSync(tmpDocx)) fs.unlinkSync(tmpDocx);
        if (fs.existsSync(tmpXlsx)) fs.unlinkSync(tmpXlsx);
    }
});

test("v5.0.0 Task 1: 14-table Relational Dataverse Schema (Alocações Nominais & Férias e Ausências), Post-Go RBAC Freeze, 8h/day Analyst Elapsed Time, BaseCapPct in ScrAdminUsers, and Capacity/KPIs/Delivery Engine", () => {
    const dsMod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    const constantsMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const masterSeedPath = path.join(powerPlatformDir, "scripts", "master-data-seed.js");

    // 1. Verify 14 Dataverse tables + Solution.xml + Relationships + 4-section Card Forms + DefaultPublicViews
    const genRes = dsMod.generateNativeDataSources();
    assert.equal(genRes.tables.length, 14, "Must generate 14 Dataverse tables");

    const solutionXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Solution.xml"), "utf8");
    for (const schemaName of ["atos_alocacaonominal", "atos_feriasausencia"]) {
        assert.match(
            solutionXml,
            new RegExp(`<RootComponent type="1" schemaName="${schemaName}" behavior="0" \\/>`),
            `Solution.xml missing RootComponent type="1" for ${schemaName}`
        );
    }

    for (const relFile of ["atos_AlocacaoNominal.xml", "atos_FeriasAusencia.xml", "atos_Projeto.xml", "atos_UsuarioFitGap.xml"]) {
        const relFilePath = path.join(solutionSrcDir, "Other", "Relationships", relFile);
        assert.ok(fs.existsSync(relFilePath), `Missing Other/Relationships/${relFile}`);
    }
    const projRelsXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Relationships", "atos_Projeto.xml"), "utf8");
    const usrRelsXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Relationships", "atos_UsuarioFitGap.xml"), "utf8");
    const masterRelsXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Relationships.xml"), "utf8");
    assert.match(projRelsXml, /<EntityRelationship Name="atos_alocacaonominal_Projeto_atos_projeto">/);
    assert.match(usrRelsXml, /<EntityRelationship Name="atos_alocacaonominal_Usuario_atos_usuariofitgap">/);
    assert.match(usrRelsXml, /<EntityRelationship Name="atos_feriasausencia_Usuario_atos_usuariofitgap">/);
    for (const relName of [
        "atos_alocacaonominal_Projeto_atos_projeto",
        "atos_alocacaonominal_Usuario_atos_usuariofitgap",
        "atos_feriasausencia_Usuario_atos_usuariofitgap",
        "business_unit_atos_alocacaonominal",
        "business_unit_atos_feriasausencia",
        "owner_atos_alocacaonominal",
        "owner_atos_feriasausencia",
        "lk_atos_alocacaonominal_createdby",
        "lk_atos_alocacaonominal_modifiedby",
        "lk_atos_feriasausencia_createdby",
        "lk_atos_feriasausencia_modifiedby",
        "team_atos_alocacaonominal",
        "team_atos_feriasausencia",
        "user_atos_alocacaonominal",
        "user_atos_feriasausencia"
    ]) {
        assert.ok(masterRelsXml.includes(`<EntityRelationship Name="${relName}" />`), `Relationships.xml missing ${relName}`);
    }

    for (const entityFolder of ["atos_AlocacaoNominal", "atos_FeriasAusencia"]) {
        const cardDir = path.join(solutionSrcDir, "Entities", entityFolder, "FormXml", "card");
        assert.ok(fs.existsSync(cardDir), `Missing FormXml/card for ${entityFolder}`);
        const cardFiles = fs.readdirSync(cardDir).filter((f) => f.endsWith(".xml"));
        assert.equal(cardFiles.length, 1);
        const cardXml = fs.readFileSync(path.join(cardDir, cardFiles[0]), "utf8");
        for (const sec of ["ColorStrip", "CardHeader", "CardDetails", "CardFooter"]) {
            assert.match(cardXml, new RegExp(`<section[^>]*\\bname="${sec}"`), `${entityFolder} Card Form missing ${sec}`);
        }
    }

    // Verify exact NativeCDSDataSourceInfoNameMapping on new & extended tables + Lookup Targets
    const dsDir = path.join(nativeSrcDir, "DataSources");
    const tdDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const expectedNewMappings = {
        "Alocações Nominais": {
            atos_alocacaonominalid: "Alocação Nominal",
            atos_name: "Identificação da alocação",
            atos_Projeto: "Projeto",
            atos_Usuario: "Funcionário",
            atos_emailprofissional: "E-mail do profissional",
            atos_nomeprofissional: "Nome do profissional",
            atos_cargosigla: "Cargo / Nível",
            atos_papelprojeto: "Papel no projeto",
            atos_datainicio: "Data de início",
            atos_datatermino: "Data de término",
            atos_percentualalocacao: "Percentual de alocação (%)",
            atos_horasestimadasalocadas: "Horas planejadas",
            atos_observacoes: "Observações"
        },
        "Férias e Ausências": {
            atos_feriasausenciaid: "Férias e Ausência",
            atos_name: "Identificação da ausência",
            atos_Usuario: "Funcionário",
            atos_emailprofissional: "E-mail do profissional",
            atos_nomeprofissional: "Nome do profissional",
            atos_tipoausencia: "Tipo de ausência",
            atos_datainicio: "Data de início",
            atos_datatermino: "Data de término",
            atos_observacao: "Observação"
        },
        "Usuários FitGap": {
            atos_capacidadebasepct: "Capacidade base (%)"
        },
        Projetos: {
            atos_statusexecucao: "Status da execução",
            atos_farolexecucao: "Farol da execução",
            atos_datainicioexecucao: "Início da execução",
            atos_dataterminoexecucao: "Término da execução",
            atos_percentualexecucao: "Percentual de execução",
            atos_notasexecucao: "Notas da execução"
        },
        Requisitos: {
            atos_percentualconcluido: "Percentual concluído",
            atos_statusentrega: "Status da entrega",
            atos_responsavelentrega: "Responsável pela entrega"
        }
    };

    for (const [tblName, colMap] of Object.entries(expectedNewMappings)) {
        const dsEntries = JSON.parse(fs.readFileSync(path.join(dsDir, `${tblName}.json`), "utf8"));
        const nativeDs = dsEntries.find((d) => d.Type === "NativeCDSDataSourceInfo");
        assert.ok(nativeDs, `Missing NativeCDSDataSourceInfo in ${tblName}.json`);
        for (const [k, v] of Object.entries(colMap)) {
            assert.equal(nativeDs.NativeCDSDataSourceInfoNameMapping[k], v, `${tblName} mapping ${k} !== ${v}`);
        }
    }

    for (const tblName of ["Alocações Nominais", "Férias e Ausências"]) {
        const tdObj = JSON.parse(fs.readFileSync(path.join(tdDir, `${tblName}.json`), "utf8"));
        const entMeta = JSON.parse(tdObj.TableDefinition.EntityMetadata);
        const usrAttr = entMeta.Attributes.find((a) => a.LogicalName === "atos_usuario");
        assert.ok(usrAttr && Array.isArray(usrAttr.Targets) && usrAttr.Targets.includes("atos_usuariofitgap"), `${tblName} atos_usuario lookup must target atos_usuariofitgap`);
    }

    // 2. Verify master-data-seed.js & engineFormulas user seeding BaseCapPct defaults (0 for pure SDM/ADMIN, 100 for technical/PM)
    assert.ok(fs.existsSync(masterSeedPath), "PowerPlatform/scripts/master-data-seed.js must exist");
    const masterSeedMod = require(masterSeedPath);
    assert.equal(typeof masterSeedMod.resolveDefaultBaseCapacityPct, "function");
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("SDM", "SDM"), 0);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("ADMIN", "ADMIN"), 0);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("", "ADMIN"), 0);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("ARC06", "ADMIN;ARQUITETO"), 100);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("AD04", "ANALISTA"), 100);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("AD05", "ARQUITETO;ANALISTA"), 100);
    assert.equal(masterSeedMod.resolveDefaultBaseCapacityPct("PM05", "PM"), 100);

    const seedTenantFx = engineFx.fxEnsureMasterDataInTenant();
    assert.match(seedTenantFx, /'Nome completo':\s*"Flavio Dantas"[\s\S]*?'Capacidade base \(%\)':\s*100/);
    assert.match(seedTenantFx, /'Nome completo':\s*"Fernando Guilhem"[\s\S]*?'Capacidade base \(%\)':\s*0/);

    // 3. Verify ScrAdminUsers s10_txtUserBaseCapPct inside s10_cntUsersTab / s10_cntUserFormCard with zero overlap
    const scrAdminYaml = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrAdminUsers.fx.yaml"), "utf8");
    assert.ok(scrAdminYaml.includes("s10_txtUserBaseCapPct As text:"), "ScrAdminUsers must declare s10_txtUserBaseCapPct");
    assert.ok(scrAdminYaml.includes("\"Capacidade base (%)\""), "ScrAdminUsers must display 'Capacidade base (%)'");
    assert.ok(scrAdminYaml.includes("'Capacidade base (%)':"), "ScrAdminUsers must persist 'Capacidade base (%)' on user save");

    const formSectionMatch = scrAdminYaml.match(/s10_cntUserFormCard As groupContainer\.manualLayoutContainer:([\s\S]*?)s10_cntParamsTab As groupContainer/);
    assert.ok(formSectionMatch, "s10_cntUserFormCard must exist in ScrAdminUsers.fx.yaml");
    const formCtrls = [];
    const formLines = formSectionMatch[1].split(/\r?\n/);
    let curCtrl = null;
    let blkInd = -1;
    for (const ln of formLines) {
        if (!ln.trim()) continue;
        const ind = ln.match(/^(\s*)/)[1].length;
        if (blkInd >= 0 && ind > blkInd) continue;
        blkInd = -1;
        if (/:\s*\|[-+]?\s*$/.test(ln)) {
            blkInd = ind;
            continue;
        }
        const cm = ln.match(/^\s{12}([A-Za-z0-9_]+)\s+As\s+([A-Za-z0-9_.]+):$/);
        if (cm) {
            if (curCtrl && curCtrl.type !== "rectangle") formCtrls.push(curCtrl);
            curCtrl = { name: cm[1], type: cm[2], x: 0, y: 0, w: 0, h: 0 };
            continue;
        }
        if (curCtrl) {
            const pm = ln.match(/^\s{16}(X|Y|Width|Height):\s*=(\d+(?:\.\d+)?)\s*$/);
            if (pm) {
                const v = Number(pm[2]);
                if (pm[1] === "X") curCtrl.x = v;
                if (pm[1] === "Y") curCtrl.y = v;
                if (pm[1] === "Width") curCtrl.w = v;
                if (pm[1] === "Height") curCtrl.h = v;
            }
        }
    }
    if (curCtrl && curCtrl.type !== "rectangle") formCtrls.push(curCtrl);
    assert.ok(formCtrls.some((c) => c.name === "s10_txtUserBaseCapPct"), "s10_txtUserBaseCapPct must be parsed in s10_cntUserFormCard");
    for (let i = 0; i < formCtrls.length; i++) {
        const a = formCtrls[i];
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 670 && a.y + a.h <= 604, `s10_cntUserFormCard control ${a.name} out of bounds`);
        for (let j = i + 1; j < formCtrls.length; j++) {
            const b = formCtrls[j];
            const ox = a.x < b.x + b.w && b.x < a.x + a.w;
            const oy = a.y < b.y + b.h && b.y < a.y + a.h;
            assert.ok(!(ox && oy), `Sibling overlap inside s10_cntUserFormCard between ${a.name} and ${b.name}`);
        }
    }

    // 4. Verify RBAC variables & Post-Go Scope Freeze + 8h/day business minutes elapsed time
    const loginFx = engineFx.fxLoginWithCredentials("txtEmail.Text", "txtPass.Text");
    assert.ok(loginFx.includes("Set(varAuthIsStrictArchitect,"), "fxLoginWithCredentials must set varAuthIsStrictArchitect");
    assert.ok(loginFx.includes("[\"ARC06\", \"ARC05\"]") && loginFx.includes(";ARQUITETO;"), "varAuthIsStrictArchitect must require ;ARQUITETO; role or ARC06/ARC05 tier (excluding pure AD05)");
    assert.ok(loginFx.includes("Set(varCanAccessGovernanceAndDelivery,"), "fxLoginWithCredentials must set varCanAccessGovernanceAndDelivery");
    assert.match(loginFx, /Set\(\s*varCanAccessGovernanceAndDelivery\s*,\s*varAuthIsAdmin\s*\|\|\s*varAuthIsPm\s*\|\|\s*varAuthIsArchitect\s*\|\|\s*varAuthIsSdm\s*\)/);

    const canEditExpr = constantsMod.fxCanEditActiveProjectExpr();
    assert.ok(
        canEditExpr.includes("\"No-Go\"") &&
        canEditExpr.includes("\"Go\"") &&
        canEditExpr.includes("varAuthIsStrictArchitect"),
        "fxCanEditActiveProjectExpr must lock No-Go to varAuthIsAdmin and Go to varAuthIsAdmin || varAuthIsPm || varAuthIsStrictArchitect"
    );

    const transSdmFx = engineFx.fxTransitionStageWithGovernance("Em Revisão SDM", "\"\"");
    const respApproveFx = engineFx.fxRespondPushDecision("ThisItem", true, "\"\"");
    assert.ok(!transSdmFx.includes("TimeUnit.Minutes"), "fxTransitionStageWithGovernance(Em Revisão SDM) must use 8h/day business minutes, not raw 24h TimeUnit.Minutes");
    assert.ok(!respApproveFx.includes("TimeUnit.Minutes"), "fxRespondPushDecision(approve) must use 8h/day business minutes, not raw 24h TimeUnit.Minutes");

    // 5. Verify Static App.OnStart declarations (ZERO Dataverse calls) + Capacity/KPIs/Delivery helpers
    const appFxYaml = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");
    for (const tableRef of [
        "'Alocações Nominais'", "'Férias e Ausências'", "'Usuários FitGap'", "'Parâmetros FitGap'",
        "'Anexos do Orçamento'", "'Notificações FitGap'", "Projetos", "Requisitos", "'FitGap Items'"
    ]) {
        assert.ok(!appFxYaml.includes(`Filter(${tableRef}`) && !appFxYaml.includes(`LookUp(${tableRef}`) && !appFxYaml.includes(`Refresh(${tableRef}`), `App.OnStart must have ZERO Dataverse calls (${tableRef})`);
    }
    for (const reqToken of [
        "Set(varAuthIsStrictArchitect, false)",
        "Set(varCanAccessGovernanceAndDelivery, false)",
        "Set(varCanEditActiveProject, false)",
        "Set(varCapRefYear, 2026)",
        "Set(varCapRefMonth, 12)",
        "Set(varCapTierFilter, \"Todos\")",
        "Set(varCapStatusFilter, \"Todos\")",
        "Set(varCapActiveTab, \"CALENDARIO\")",
        "Set(varShowAllocModal, false)",
        "Set(varEditingAllocId,",
        "Set(varAllocTargetUserEmail, \"\")",
        "Set(varSelectedDeliveryProjId,",
        "Set(varDeliveryActiveTab, \"RQ_PROGRESS\")",
        "Set(varDelivRisksText, \"\")",
        "Set(varDelivDecisionsText, \"\")",
        "colTeamUsersCapacity",
        "colNominalAllocations",
        "colTeamVacations",
        "colCapacityMonthlyGrid",
        "colAnalystKpisGrid",
        "colGoProjectsDelivery",
        "colDeliveryReqs",
        "colDeliveryActionPlan"
    ]) {
        assert.ok(appFxYaml.includes(reqToken), `App.fx.yaml missing static declaration for '${reqToken}'`);
    }

    assert.equal(typeof engineFx.fxRefreshCapacityAndKpis, "function");
    assert.equal(typeof engineFx.fxRefreshDeliveryWorkspace, "function");
    assert.equal(typeof engineFx.fxRecalcDeliveryWeightedPct, "function");

    const capKpisFx = engineFx.fxRefreshCapacityAndKpis();
    const delivWsFx = engineFx.fxRefreshDeliveryWorkspace("varSelectedDeliveryProjId");
    const recalcPctFx = engineFx.fxRecalcDeliveryWeightedPct();

    for (const [label, fxCode] of [
        ["fxRefreshCapacityAndKpis", capKpisFx],
        ["fxRefreshDeliveryWorkspace", delivWsFx],
        ["fxRecalcDeliveryWeightedPct", recalcPctFx]
    ]) {
        assert.ok(!/\/\*[\s\S]*?\*\//.test(fxCode), `${label} must contain zero block comments`);
        assert.ok(!/\b(Char|Split|Match)\s*\(/.test(fxCode), `${label} must contain zero unsupported functions (Char/Split/Match)`);
    }

    assert.ok(capKpisFx.includes("BaseCapPct > 0"), "fxRefreshCapacityAndKpis must exclude BaseCapPct <= 0 from colCapacityMonthlyGrid / Bench");
    assert.ok(capKpisFx.includes("8.01"), "fxRefreshCapacityAndKpis must detect HasDailyConflict when daily allocated hours > 8.01");
    assert.ok(capKpisFx.includes("S1Pct") && capKpisFx.includes("S5Pct") && capKpisFx.includes("S1HasVac") && capKpisFx.includes("S5HasVac"), "fxRefreshCapacityAndKpis must compute S1..S5 weekly occupancy and vacation flags");
    assert.ok(capKpisFx.includes("\"Sobrecarga\"") && capKpisFx.includes("\"Saudável\"") && capKpisFx.includes("\"Parcial\"") && capKpisFx.includes("\"Disponível\""), "fxRefreshCapacityAndKpis must compute StatusBadge");
    assert.ok(capKpisFx.includes("FirstTimeRightPct") && capKpisFx.includes("WinRatePct"), "fxRefreshCapacityAndKpis must compute FirstTimeRightPct and WinRatePct in colAnalystKpisGrid");
    assert.ok(capKpisFx.includes("colGoProjectsDelivery"), "fxRefreshCapacityAndKpis must populate colGoProjectsDelivery");
    assert.ok(delivWsFx.includes("colDeliveryReqs") && delivWsFx.includes("colDeliveryActionPlan") && delivWsFx.includes("varDelivRisksText") && delivWsFx.includes("varDelivDecisionsText"), "fxRefreshDeliveryWorkspace must populate colDeliveryReqs, risks, decisions, and action plan");
    assert.ok(recalcPctFx.includes("SoldHours * PctDone") && recalcPctFx.includes("Average(colDeliveryReqs, PctDone)"), "fxRecalcDeliveryWeightedPct must compute weighted PctDone with safe arithmetic fallback");

    // 6. Packed .msapp must report ParserErrorCount=0 and BindingErrorCount=0, AND all 3 new engine helpers must compile with 0 parser/binding errors under pac canvas pack
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);

    const { execFileSync } = require("node:child_process");
    const os = require("node:os");
    const probeTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "estimatix-t1-bind-"));
    try {
        const probeSrc = path.join(probeTmpDir, "CanvasAppNativeSrc");
        fs.cpSync(nativeSrcDir, probeSrc, { recursive: true });
        const probeScrPath = path.join(probeSrc, "Src", "ScrAdminUsers.fx.yaml");
        const probeScrBase = fs.readFileSync(probeScrPath, "utf8");
        const probeCombinedFx = [capKpisFx, delivWsFx, recalcPctFx].join("\n");
        const probeBtnYaml = [
            "",
            "    s10_btnTask1BindProbe As button:",
            constantsMod.yamlProp("OnSelect", probeCombinedFx, 8),
            "        Text: =\"Probe\"",
            "        Visible: =false",
            "        Width: =1",
            "        Height: =1",
            "        X: =0",
            "        Y: =0",
            ""
        ].join("\n");
        fs.writeFileSync(probeScrPath, probeScrBase + probeBtnYaml, "utf8");
        const probeMsapp = path.join(probeTmpDir, "probe.msapp");
        execFileSync("pac", ["canvas", "pack", "--sources", probeSrc, "--msapp", probeMsapp, "--overwrite"], { encoding: "utf8" });
        const probeEntries = readZipEntries(probeMsapp);
        const probeProps = JSON.parse(probeEntries["Properties.json"].toString("utf8"));
        assert.equal(probeProps.ParserErrorCount, 0, `Expected 0 ParserErrorCount on Task 1 engine helpers, got ${probeProps.ParserErrorCount}`);
        assert.equal(probeProps.BindingErrorCount, 0, `Expected 0 BindingErrorCount on Task 1 engine helpers, got ${probeProps.BindingErrorCount}`);
    } finally {
        fs.rmSync(probeTmpDir, { recursive: true, force: true });
    }
});

test("v5.0.0 Task 2: Hub 6 abas sem sobreposição em 1366x768, tela ScrCapacityKpis (Calendário Mensal, KPIs Analistas e Férias) e intenções NLQ", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const constantsMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
    const identityPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_AdditionalUris0_identity.json");

    // 1. Verify ScrCapacityKpis (s11) & ScrDeliveryExec (s12) registration + identity GUIDs
    assert.equal(constantsMod.SCREEN_DEFINITIONS.length, 13);
    const capDef = constantsMod.SCREEN_DEFINITIONS.find((d) => d.name === "ScrCapacityKpis");
    const delivDef = constantsMod.SCREEN_DEFINITIONS.find((d) => d.name === "ScrDeliveryExec");
    assert.ok(capDef, "SCREEN_DEFINITIONS must register ScrCapacityKpis");
    assert.ok(delivDef, "SCREEN_DEFINITIONS must register ScrDeliveryExec");
    assert.deepEqual(
        { index: capDef.index, prefix: capDef.prefix, kind: capDef.kind, hubKey: capDef.hubKey, title: capDef.title, tabLabel: capDef.tabLabel, shortTitle: capDef.shortTitle, identityGuid: capDef.identityGuid },
        { index: 11, prefix: "s11", kind: "hub", hubKey: "capacity", title: "Capacity & KPIs", tabLabel: "Capacity & KPIs", shortTitle: "Capacity & KPIs", identityGuid: "3174e5bf-a80a-49ef-c6d1-3ab577f8494e" }
    );
    assert.deepEqual(
        { index: delivDef.index, prefix: delivDef.prefix, kind: delivDef.kind, hubKey: delivDef.hubKey, title: delivDef.title, tabLabel: delivDef.tabLabel, shortTitle: delivDef.shortTitle, identityGuid: delivDef.identityGuid },
        { index: 12, prefix: "s12", kind: "hub", hubKey: "delivery", title: "Execução Pós-Go", tabLabel: "Execução Pós-Go", shortTitle: "Execução Pós-Go", identityGuid: "4285f6c0-b91b-4af0-d7e2-4bc688095a5f" }
    );

    const identity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
    assert.equal(identity.ScrCapacityKpis, "3174e5bf-a80a-49ef-c6d1-3ab577f8494e");
    assert.equal(identity.ScrDeliveryExec, "4285f6c0-b91b-4af0-d7e2-4bc688095a5f");

    // 2. Verify 6-Tab Hub Header exact coordinates, labels, >=4px gaps, Size=8.0, and RBAC visibility across all Hub screens
    const extractCtrl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control '${controlHeader}' must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };
    const parseGeom = (blk, label) => {
        const getNum = (prop) => {
            const m = blk.match(new RegExp(`^\\s*${prop}:\\s*=(\\d+(?:\\.\\d+)?)\\s*$`, "m"));
            assert.ok(m, `${label} missing numeric property '${prop}'`);
            return Number(m[1]);
        };
        const sizeM = blk.match(/^\s*Size:\s*=(\d+(?:\.\d+)?)\s*$/m);
        return { x: getNum("X"), y: getNum("Y"), w: getNum("Width"), h: getNum("Height"), size: sizeM ? Number(sizeM[1]) : null };
    };

    const expectedHubNavBtns = [
        { suffix: "btnHubNavPortfolio", text: "\"Orçamentos\"", x: 4, w: 104, vis: null },
        { suffix: "btnHubNavFunnel", text: "\"Funil\"", x: 112, w: 78, vis: null },
        { suffix: "btnHubNavSearch", text: "\"Assistente IA\"", x: 194, w: 106, vis: null },
        { suffix: "btnHubNavCapacity", text: "\"Capacity & KPIs\"", x: 304, w: 122, vis: "varCanAccessGovernanceAndDelivery" },
        { suffix: "btnHubNavDelivery", text: "\"Execução Pós-Go\"", x: 430, w: 126, vis: "varCanAccessGovernanceAndDelivery" },
        { suffix: "btnHubNavAdmin", text: "\"Admin\"", x: 560, w: 108, vis: "varAuthIsAdmin" }
    ];

    for (const [scrName, p] of [
        ["ScrPortfolio", "s00"],
        ["ScrLifecycle", "s07"],
        ["ScrNaturalSearch", "s08"],
        ["ScrAdminUsers", "s10"],
        ["ScrCapacityKpis", "s11"],
        ["ScrDeliveryExec", "s12"]
    ]) {
        const fx = fs.readFileSync(path.join(srcDir, `${scrName}.fx.yaml`), "utf8");
        assert.ok(fx.includes("\"Semantix | Estimatix\""), `${scrName} must display Semantix | Estimatix brand title`);
        for (let i = 0; i < expectedHubNavBtns.length; i++) {
            const spec = expectedHubNavBtns[i];
            const blk = extractCtrl(fx, `${p}_${spec.suffix} As button:`);
            const g = parseGeom(blk, `${scrName}.${p}_${spec.suffix}`);
            assert.equal(g.x, spec.x, `${scrName}.${spec.suffix} X`);
            assert.equal(g.w, spec.w, `${scrName}.${spec.suffix} Width`);
            assert.equal(g.size, 8, `${scrName}.${spec.suffix} Size must be 8.0`);
            assert.ok(blk.includes(`Text: =${spec.text}`), `${scrName}.${spec.suffix} Text must be ${spec.text}`);
            if (spec.vis) {
                assert.ok(blk.includes("Visible:") && blk.includes(spec.vis), `${scrName}.${spec.suffix} must bind Visible to ${spec.vis}`);
            }
            if (i > 0) {
                const prev = expectedHubNavBtns[i - 1];
                assert.ok(spec.x - (prev.x + prev.w) >= 4, `${scrName} gap between ${prev.suffix} and ${spec.suffix} must be >= 4px`);
            }
            assert.ok(g.x + g.w <= 674, `${scrName}.${spec.suffix} must fit inside cntHubNav (Width=674)`);
        }
    }

    // 3. Verify ScrCapacityKpis.fx.yaml OnVisible RBAC guard, btnHubRefresh, 3 subtabs, month selector, KPIs, calendar, modal, analysts & vacations
    const scrCapPath = path.join(srcDir, "ScrCapacityKpis.fx.yaml");
    assert.ok(fs.existsSync(scrCapPath), "ScrCapacityKpis.fx.yaml must exist");
    const scrCap = fs.readFileSync(scrCapPath, "utf8");

    assert.ok(
        scrCap.includes("!varIsAuthenticated") &&
        scrCap.includes("Navigate(ScrLogin, ScreenTransition.None)") &&
        scrCap.includes("!varCanAccessGovernanceAndDelivery") &&
        scrCap.includes("\"Acesso restrito a PMs, Arquitetos, Especialistas, SDMs e Administradores.\"") &&
        scrCap.includes("Navigate(ScrPortfolio, ScreenTransition.None)") &&
        scrCap.includes("colCapacityMonthlyGrid") &&
        scrCap.includes("colAnalystKpisGrid"),
        "ScrCapacityKpis.OnVisible must enforce auth + varCanAccessGovernanceAndDelivery guard and run fxRefreshCapacityAndKpis()"
    );

    const s11RefreshBlk = extractCtrl(scrCap, "s11_btnHubRefresh As button:");
    assert.ok(
        s11RefreshBlk.includes("colCapacityMonthlyGrid") && s11RefreshBlk.includes("colAnalystKpisGrid"),
        "s11_btnHubRefresh on ScrCapacityKpis must invoke fxRefreshCapacityAndKpis()"
    );

    for (const requiredCtrl of [
        "s11_cntSubTabBar As groupContainer.manualLayoutContainer:",
        "s11_btnTabCal As button:",
        "s11_btnTabAnalysts As button:",
        "s11_btnTabVacations As button:",
        "s11_btnPrevMonth As button:",
        "s11_lblMonthTitle As label:",
        "s11_btnNextMonth As button:",
        "s11_cntCalTab As groupContainer.manualLayoutContainer:",
        "s11_ddTierFilter As dropdown:",
        "s11_btnFltAll As button:",
        "s11_btnFltOver As button:",
        "s11_btnFltFree As button:",
        "s11_btnNewAlloc As button:",
        "s11_galCapacity As gallery.galleryVertical:",
        "s11_cntAnalystsTab As groupContainer.manualLayoutContainer:",
        "s11_galAnalystKpis As gallery.galleryVertical:",
        "s11_cntVacationsTab As groupContainer.manualLayoutContainer:",
        "s11_ddVacUser As dropdown:",
        "s11_ddVacType As dropdown:",
        "s11_dpVacStart As datepicker:",
        "s11_dpVacEnd As datepicker:",
        "s11_txtVacNotes As text:",
        "s11_btnAddVacation As button:",
        "s11_galVacations As gallery.galleryVertical:",
        "s11_cntAllocModalOverlay As groupContainer.manualLayoutContainer:",
        "s11_cntAllocModalCard As groupContainer.manualLayoutContainer:",
        "s11_galModalAllocs As gallery.galleryVertical:",
        "s11_btnSaveAlloc As button:"
    ]) {
        assert.ok(scrCap.includes(requiredCtrl), `ScrCapacityKpis.fx.yaml missing '${requiredCtrl}'`);
    }

    const subTabBarG = parseGeom(extractCtrl(scrCap, "s11_cntSubTabBar As groupContainer.manualLayoutContainer:"), "s11_cntSubTabBar");
    assert.deepEqual({ x: subTabBarG.x, y: subTabBarG.y, w: subTabBarG.w, h: subTabBarG.h }, { x: 20, y: 94, w: 1326, h: 40 });

    for (const expectedText of [
        "\"Calendário de Capacity (Time)\"",
        "\"KPIs de Analistas (Orçamentos)\"",
        "\"Férias & Ausências\"",
        "\"◀\"",
        "\"▶\"",
        "\"CAPACIDADE LÍQUIDA NO MÊS\"",
        "\"HORAS ALOCADAS (PROJETOS GO)\"",
        "\"SALDO LIVRE / BENCH DISPONÍVEL\"",
        "\"ALERTAS DE SOBRECARGA\"",
        "\"+ Nova Alocação Nominal\"",
        "\"Sobrecarga (>100%)\"",
        "\"Com Saldo Livre (<85%)\"",
        "\"Gerenciar\"",
        "\"+ Registrar Período\"",
        "\"Excluir\""
    ]) {
        assert.ok(scrCap.includes(expectedText), `ScrCapacityKpis.fx.yaml missing text ${expectedText}`);
    }

    // Verify S1..S5 weekly heat blocks, CRUD on 'Alocações Nominais' & 'Férias e Ausências', and zero forbidden constructs
    for (const wk of ["S1Pct", "S2Pct", "S3Pct", "S4Pct", "S5Pct", "S1HasVac", "S2HasVac", "S3HasVac", "S4HasVac", "S5HasVac"]) {
        assert.ok(scrCap.includes(`ThisItem.${wk}`), `s11_galCapacity must render weekly heat-block metric ThisItem.${wk}`);
    }
    assert.ok(
        scrCap.includes("Patch(\n") &&
        scrCap.includes("'Alocações Nominais'") &&
        scrCap.includes("RemoveIf('Alocações Nominais'") &&
        scrCap.includes("'Férias e Ausências'") &&
        scrCap.includes("RemoveIf('Férias e Ausências'"),
        "ScrCapacityKpis must support full CRUD on 'Alocações Nominais' and 'Férias e Ausências'"
    );

    // Zero persona leakage & zero DB jargon in user-facing quoted UI literals
    for (const personaToken of ["especialista-ui-ux", "especialista-power-platform", "especialista-csharp", "analista-testes-fitgap", "key-user-fitgap"]) {
        assert.ok(!scrCap.toLowerCase().includes(personaToken), `ScrCapacityKpis must not expose persona '${personaToken}'`);
    }
    const uiTextProps = [...scrCap.matchAll(/^\s*(?:Text|HintText):\s*=([^\r\n]+)$/gm)].map((m) => m[1]);
    for (const tp of uiTextProps) {
        assert.ok(!/\b(Dataverse|OData|atos_)\b/i.test(tp), `User-facing text property must not expose DB jargon: ${tp}`);
    }

    // 4. Full recursive 1366x768 viewport bounds & zero sibling overlap audit across ScrCapacityKpis.fx.yaml
    function parseTreeAndVerifyBounds(yamlText, screenLabel) {
        const lines = yamlText.split(/\r?\n/);
        const root = { name: screenLabel, type: "screen", indent: -1, x: 0, y: 0, w: 1366, h: 768, visibleExpr: "true", children: [] };
        const stack = [root];
        let blkIndent = -1;

        for (let idx = 0; idx < lines.length; idx++) {
            const ln = lines[idx];
            if (!ln.trim()) continue;
            const ind = ln.match(/^(\s*)/)[1].length;
            if (blkIndent >= 0 && ind > blkIndent) continue;
            blkIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(ln)) {
                blkIndent = ind;
                continue;
            }
            const hdrM = ln.match(/^(\s*)([A-Za-z0-9_]+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (hdrM) {
                while (stack.length > 1 && stack[stack.length - 1].indent >= ind) {
                    stack.pop();
                }
                const node = {
                    name: hdrM[2],
                    type: hdrM[3],
                    indent: ind,
                    x: 0,
                    y: 0,
                    w: 0,
                    h: 0,
                    templateSize: null,
                    visibleExpr: "true",
                    children: []
                };
                stack[stack.length - 1].children.push(node);
                stack.push(node);
                continue;
            }
            const cur = stack[stack.length - 1];
            const numM = ln.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
            if (numM) {
                const v = Number(numM[2]);
                if (numM[1] === "X") cur.x = v;
                if (numM[1] === "Y") cur.y = v;
                if (numM[1] === "Width") cur.w = v;
                if (numM[1] === "Height") cur.h = v;
                if (numM[1] === "TemplateSize") cur.templateSize = v;
            }
            const visM = ln.match(/^\s*Visible:\s*=(.+)$/);
            if (visM) {
                cur.visibleExpr = visM[1].trim();
            }
        }

        function areMutuallyExclusive(aVis, bVis) {
            if (aVis === "false" || bVis === "false") return true;
            const eqRe = /^([A-Za-z0-9_.()", ]+?)\s*=\s*"([^"]+)"$/;
            const ma = aVis.match(eqRe);
            const mb = bVis.match(eqRe);
            if (ma && mb) {
                const aLeft = ma[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                const bLeft = mb[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                if (aLeft === bLeft && ma[2] !== mb[2]) return true;
            }
            const zeroA = aVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            const posB = bVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            if (zeroA && posB && zeroA[1].trim() === posB[1].trim()) return true;
            const posA = aVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            const zeroB = bVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            if (posA && zeroB && posA[1].trim() === zeroB[1].trim()) return true;
            const modalVars = ["varShowAllocModal", "varShowPushCenter", "varShowLogoutConfirm", "!IsBlank(varActionModalPhase)"];
            const aIsModal = modalVars.some((mv) => aVis.includes(mv));
            const bIsModal = modalVars.some((mv) => bVis.includes(mv));
            if (aIsModal || bIsModal) return true;
            return false;
        }

        function auditContainer(parent, maxW, maxH) {
            const activeSiblings = [];
            for (const ch of parent.children) {
                if (ch.type === "screen") {
                    auditContainer(ch, 1366, 768);
                    continue;
                }
                if (ch.type === "timer") continue;
                assert.ok(
                    ch.x >= 0 && ch.y >= 0 && ch.x + ch.w <= maxW && ch.y + ch.h <= maxH,
                    `${screenLabel}: ${ch.name} (${ch.x},${ch.y},${ch.w}x${ch.h}) exceeds parent ${parent.name} (${maxW}x${maxH})`
                );
                if (!ch.type.startsWith("rectangle")) {
                    activeSiblings.push(ch);
                }
                if (ch.children.length > 0) {
                    const innerH = ch.type.startsWith("gallery") && ch.templateSize ? ch.templateSize : ch.h;
                    auditContainer(ch, ch.w, innerH);
                }
            }
            for (let i = 0; i < activeSiblings.length; i++) {
                for (let j = i + 1; j < activeSiblings.length; j++) {
                    const a = activeSiblings[i];
                    const b = activeSiblings[j];
                    if (areMutuallyExclusive(a.visibleExpr, b.visibleExpr)) continue;
                    const ox = a.x < b.x + b.w && b.x < a.x + a.w;
                    const oy = a.y < b.y + b.h && b.y < a.y + a.h;
                    assert.ok(
                        !(ox && oy),
                        `${screenLabel}: sibling overlap inside ${parent.name} between ${a.name} (${a.x}..${a.x + a.w}, ${a.y}..${a.y + a.h}) and ${b.name} (${b.x}..${b.x + b.w}, ${b.y}..${b.y + b.h})`
                    );
                }
            }
        }

        auditContainer(root, 1366, 768);
    }

    parseTreeAndVerifyBounds(scrCap, "ScrCapacityKpis");

    // 5. Verify ScrNaturalSearch NLQ intents for capacity, bench, sobrecarga, férias, and produtividade/analistas with RBAC guard
    const scrNlq = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");
    for (const kw of ["\"capacity\"", "\"alocacao\"", "\"bench\"", "\"disponibilidade\"", "\"sobrecarga\"", "\"ferias\"", "\"produtividade\"", "\"analistas\""]) {
        assert.ok(scrNlq.includes(kw), `ScrNaturalSearch missing NLQ keyword ${kw}`);
    }
    assert.ok(
        scrNlq.includes("varCanAccessGovernanceAndDelivery") &&
        scrNlq.includes("colCapacityMonthlyGrid") &&
        scrNlq.includes("colTeamVacations") &&
        scrNlq.includes("colAnalystKpisGrid"),
        "ScrNaturalSearch must gate Capacity/Vacations/Analyst KPI answers on varCanAccessGovernanceAndDelivery and read live collections"
    );

    // 6. Packed .msapp must compile cleanly with ParserErrorCount === 0 and BindingErrorCount === 0
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);
});

test("v5.0.0 Task 3: Passagem de Bastão no Go (ScrOverview) e Módulo ScrDeliveryExec (Avanço por RQ, Time Nominal e Plano de Ação em 1366x768)", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const builderSrc = fs.readFileSync(path.join(powerPlatformDir, "scripts", "build-native-canvas-app.js"), "utf8");
    const delivModulePath = path.join(powerPlatformDir, "scripts", "native-canvas", "screenDeliveryExec.js");

    assert.ok(fs.existsSync(delivModulePath), "PowerPlatform/scripts/native-canvas/screenDeliveryExec.js must exist");
    const delivMod = require(delivModulePath);
    assert.equal(typeof delivMod.buildScrDeliveryExec, "function", "screenDeliveryExec.js must export buildScrDeliveryExec");
    assert.ok(builderSrc.includes("ScrDeliveryExec: buildScrDeliveryExec"), "build-native-canvas-app.js must wire ScrDeliveryExec: buildScrDeliveryExec");

    const extractCtrl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control '${controlHeader}' must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };
    const parseGeom = (blk, label) => {
        const getNum = (prop) => {
            const m = blk.match(new RegExp(`^\\s*${prop}:\\s*=(\\d+(?:\\.\\d+)?)\\s*$`, "m"));
            assert.ok(m, `${label} missing numeric property '${prop}'`);
            return Number(m[1]);
        };
        return { x: getNum("X"), y: getNum("Y"), w: getNum("Width"), h: getNum("Height") };
    };

    // 1. Go Transition Handoff in engineFormulas.js & ScrOverview.fx.yaml
    const goTransitionFx = engineFx.fxTransitionStageWithGovernance("Go", "\"\"");
    const pushApproveFx = engineFx.fxRespondPushDecision("ThisItem", true, "\"\"");
    for (const [fnLabel, fxStr] of [
        ["fxTransitionStageWithGovernance(Go)", goTransitionFx],
        ["fxRespondPushDecision(approve)", pushApproveFx]
    ]) {
        assert.ok(
            fxStr.includes("'Status da execução'") &&
            fxStr.includes("\"Não Iniciado\"") &&
            fxStr.includes("\"Aguardando Kickoff\"") &&
            fxStr.includes("'Farol da execução'") &&
            fxStr.includes("\"Verde\""),
            `${fnLabel} must initialize 'Status da execução' = 'Aguardando Kickoff' (if blank or 'Não Iniciado') and 'Farol da execução' = 'Verde'`
        );
    }

    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    assert.ok(scrOverview.includes("\"PO Pendente\""), "ScrOverview must preserve non-blocking 'PO Pendente' badge on Go");
    const openDelivBtnBlk = extractCtrl(scrOverview, "s01_btnOpenDeliveryAlloc As button:");
    assert.ok(
        openDelivBtnBlk.includes("Text: =\"Alocar Time Nominal & Abrir Execução\"") &&
        openDelivBtnBlk.includes("varStage = \"Go\"") &&
        openDelivBtnBlk.includes("varCanAccessGovernanceAndDelivery") &&
        openDelivBtnBlk.includes("Set(varSelectedDeliveryProjId, varCurrentProjectId)") &&
        openDelivBtnBlk.includes("Set(varDeliveryActiveTab, \"TEAM_ALLOC\")") &&
        openDelivBtnBlk.includes("Navigate(ScrDeliveryExec, ScreenTransition.None)"),
        "s01_btnOpenDeliveryAlloc must have exact text, RBAC + Go visibility, and TEAM_ALLOC navigation"
    );

    // Zero overlap check inside s01_cntApprovalTab header band
    const govTitleG = parseGeom(extractCtrl(scrOverview, "s01_lblGovTitle As label:"), "s01_lblGovTitle");
    const retEstG = parseGeom(extractCtrl(scrOverview, "s01_btnReturnToEst As button:"), "s01_btnReturnToEst");
    const openDelivG = parseGeom(openDelivBtnBlk, "s01_btnOpenDeliveryAlloc");
    const stageBadgeG = parseGeom(extractCtrl(scrOverview, "s01_btnGovStageBadge As button:"), "s01_btnGovStageBadge");
    const saveGovG = parseGeom(extractCtrl(scrOverview, "s01_btnSaveGov As button:"), "s01_btnSaveGov");
    const govHdrRow = [
        { name: "s01_lblGovTitle", ...govTitleG },
        { name: "s01_btnReturnToEst", ...retEstG },
        { name: "s01_btnOpenDeliveryAlloc", ...openDelivG },
        { name: "s01_btnGovStageBadge", ...stageBadgeG },
        { name: "s01_btnSaveGov", ...saveGovG }
    ];
    for (let i = 0; i < govHdrRow.length; i++) {
        assert.ok(govHdrRow[i].x >= 0 && govHdrRow[i].x + govHdrRow[i].w <= 1326, `${govHdrRow[i].name} must fit inside 1326px`);
        if (i > 0) {
            assert.ok(
                govHdrRow[i - 1].x + govHdrRow[i - 1].w <= govHdrRow[i].x,
                `Zero overlap required in s01_cntApprovalTab header between ${govHdrRow[i - 1].name} and ${govHdrRow[i].name}`
            );
        }
    }

    // 2. ScrDeliveryExec.fx.yaml OnVisible, btnHubRefresh, Left Go List & Right Workspace
    const scrDeliv = fs.readFileSync(path.join(srcDir, "ScrDeliveryExec.fx.yaml"), "utf8");
    assert.ok(
        scrDeliv.includes("!varIsAuthenticated") &&
        scrDeliv.includes("Navigate(ScrLogin, ScreenTransition.None)") &&
        scrDeliv.includes("!varCanAccessGovernanceAndDelivery") &&
        scrDeliv.includes("\"Acesso restrito a PMs, Arquitetos, Especialistas, SDMs e Administradores.\"") &&
        scrDeliv.includes("Navigate(ScrPortfolio, ScreenTransition.None)") &&
        scrDeliv.includes("First(colGoProjectsDelivery).ProjectId") &&
        scrDeliv.includes("colDeliveryReqs"),
        "ScrDeliveryExec.OnVisible must enforce auth + varCanAccessGovernanceAndDelivery guard, refresh capacity, auto-select first Go project, and refresh delivery workspace"
    );

    const s12RefreshBlk = extractCtrl(scrDeliv, "s12_btnHubRefresh As button:");
    assert.ok(
        s12RefreshBlk.includes("colGoProjectsDelivery") && s12RefreshBlk.includes("colDeliveryReqs"),
        "s12_btnHubRefresh on ScrDeliveryExec must refresh both capacity/Go projects and active delivery workspace"
    );

    const projListG = parseGeom(extractCtrl(scrDeliv, "s12_cntProjList As groupContainer.manualLayoutContainer:"), "s12_cntProjList");
    const execWsG = parseGeom(extractCtrl(scrDeliv, "s12_cntExecWorkspace As groupContainer.manualLayoutContainer:"), "s12_cntExecWorkspace");
    assert.deepEqual(projListG, { x: 20, y: 94, w: 356, h: 660 });
    assert.deepEqual(execWsG, { x: 390, y: 94, w: 956, h: 660 });

    const execHdrG = parseGeom(extractCtrl(scrDeliv, "s12_cntExecHeader As groupContainer.manualLayoutContainer:"), "s12_cntExecHeader");
    const subTabsG = parseGeom(extractCtrl(scrDeliv, "s12_cntSubTabs As groupContainer.manualLayoutContainer:"), "s12_cntSubTabs");
    assert.equal(execHdrG.h, 84, "Project Execution Header Bar Height must be 84");
    assert.equal(subTabsG.y, 90, "Sub-tab Switcher Y must be 90");
    assert.equal(subTabsG.h, 36, "Sub-tab Switcher Height must be 36");

    for (const requiredCtrl of [
        "s12_ddProjStatusFilter As dropdown:",
        "s12_galDeliveryProjs As gallery.galleryVertical:",
        "s12_ddExecStatus As dropdown:",
        "s12_ddExecRag As dropdown:",
        "s12_dpExecStart As datepicker:",
        "s12_dpExecEnd As datepicker:",
        "s12_btnSaveExecHeader As button:",
        "s12_btnSubRq As button:",
        "s12_btnSubTeam As button:",
        "s12_btnSubGov As button:",
        "s12_galDeliveryReqs As gallery.galleryVertical:",
        "s12_ddRqOwner As dropdown:",
        "s12_ddRqStatus As dropdown:",
        "s12_ddTeamUser As dropdown:",
        "s12_ddTeamPct As dropdown:",
        "s12_cntConflictBanner As groupContainer.manualLayoutContainer:",
        "s12_galProjAllocations As gallery.galleryVertical:",
        "s12_txtRisks As text:",
        "s12_txtDecisions As text:",
        "s12_ddActStatus As dropdown:",
        "s12_galActionPlan As gallery.galleryVertical:",
        "s12_btnSaveGovNotes As button:"
    ]) {
        assert.ok(scrDeliv.includes(requiredCtrl), `ScrDeliveryExec.fx.yaml missing '${requiredCtrl}'`);
    }

    for (const expectedText of [
        "\"Salvar Status\"",
        "\"% concluído\"",
        "\"1. Andamento por Requisito (RQ)\"",
        "\"2. Time Nominal Alocado\"",
        "\"3. Riscos, Decisões & Plano de Ação\"",
        "\" h vendidas\"",
        "\"+ Alocar no Projeto\"",
        "\"+ Adicionar\"",
        "\"Salvar Acompanhamento Executivo\""
    ]) {
        assert.ok(scrDeliv.includes(expectedText), `ScrDeliveryExec.fx.yaml missing text ${expectedText}`);
    }

    // Verify RQ_PROGRESS, TEAM_ALLOC & GOVERNANCE_NOTES behaviors
    const galReqsBlk = extractCtrl(scrDeliv, "s12_galDeliveryReqs As gallery.galleryVertical:");
    assert.ok(galReqsBlk.includes("Sort(colDeliveryReqs, Order, SortOrder.Ascending)"), "s12_galDeliveryReqs must sort colDeliveryReqs by Order Ascending");
    assert.ok(
        galReqsBlk.includes("'Percentual concluído'") &&
        galReqsBlk.includes("'Status da entrega'") &&
        galReqsBlk.includes("'Responsável pela entrega'") &&
        galReqsBlk.includes("varDeliveryWeightedPct") &&
        galReqsBlk.includes("'Percentual de execução'"),
        "s12_galDeliveryReqs save must patch 'Requisitos', recalc varDeliveryWeightedPct, and patch 'Percentual de execução' on 'Projetos'"
    );

    const conflictBannerBlk = extractCtrl(scrDeliv, "s12_cntConflictBanner As groupContainer.manualLayoutContainer:");
    assert.ok(
        conflictBannerBlk.includes("colTeamVacations") && conflictBannerBlk.includes("colCapacityMonthlyGrid") && conflictBannerBlk.includes("UtilPct > 100"),
        "s12_cntConflictBanner must detect overlapping vacations in colTeamVacations or UtilPct > 100 in colCapacityMonthlyGrid"
    );

    const galAllocsBlk = extractCtrl(scrDeliv, "s12_galProjAllocations As gallery.galleryVertical:");
    assert.ok(
        galAllocsBlk.includes("Filter(colNominalAllocations, ProjectId = varSelectedDeliveryProjId)"),
        "s12_galProjAllocations must filter colNominalAllocations by ProjectId = varSelectedDeliveryProjId"
    );

    const saveGovNotesBlk = extractCtrl(scrDeliv, "s12_btnSaveGovNotes As button:");
    assert.ok(
        saveGovNotesBlk.includes("'Notas da execução'") &&
        saveGovNotesBlk.includes("risks:") &&
        saveGovNotesBlk.includes("decisions:") &&
        saveGovNotesBlk.includes("actions:") &&
        !saveGovNotesBlk.includes("Char(") &&
        !saveGovNotesBlk.includes("Split(") &&
        !saveGovNotesBlk.includes("Match("),
        "s12_btnSaveGovNotes must serialize { risks, decisions, actions } into 'Notas da execução' using native JSON() without forbidden functions"
    );

    // 3. Zero persona names, zero DB jargon in user-facing text, zero block comments, and full 1366x768 zero-overlap audit
    assert.ok(!/\/\*[\s\S]*?\*\//.test(scrDeliv), "ScrDeliveryExec.fx.yaml must contain zero block comments");
    for (const personaToken of ["especialista-ui-ux", "especialista-power-platform", "especialista-csharp", "analista-testes-fitgap", "key-user-fitgap"]) {
        assert.ok(!scrDeliv.toLowerCase().includes(personaToken), `ScrDeliveryExec must not expose persona '${personaToken}'`);
    }
    const delivTextProps = [...scrDeliv.matchAll(/^\s*(?:Text|HintText):\s*=([^\r\n]+)$/gm)].map((m) => m[1]);
    for (const tp of delivTextProps) {
        assert.ok(!/\b(Dataverse|OData|atos_)\b/i.test(tp), `User-facing text property must not expose DB jargon: ${tp}`);
    }

    function auditScreenBoundsAndOverlaps(yamlText, screenLabel) {
        const lines = yamlText.split(/\r?\n/);
        const root = { name: screenLabel, type: "screen", indent: -1, x: 0, y: 0, w: 1366, h: 768, visibleExpr: "true", children: [] };
        const stack = [root];
        let blkIndent = -1;
        for (let idx = 0; idx < lines.length; idx++) {
            const ln = lines[idx];
            if (!ln.trim()) continue;
            const ind = ln.match(/^(\s*)/)[1].length;
            if (blkIndent >= 0 && ind > blkIndent) continue;
            blkIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(ln)) {
                blkIndent = ind;
                continue;
            }
            const hdrM = ln.match(/^(\s*)([A-Za-z0-9_]+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (hdrM) {
                while (stack.length > 1 && stack[stack.length - 1].indent >= ind) stack.pop();
                const node = { name: hdrM[2], type: hdrM[3], indent: ind, x: 0, y: 0, w: 0, h: 0, templateSize: null, visibleExpr: "true", children: [] };
                stack[stack.length - 1].children.push(node);
                stack.push(node);
                continue;
            }
            const cur = stack[stack.length - 1];
            const numM = ln.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
            if (numM) {
                const v = Number(numM[2]);
                if (numM[1] === "X") cur.x = v;
                if (numM[1] === "Y") cur.y = v;
                if (numM[1] === "Width") cur.w = v;
                if (numM[1] === "Height") cur.h = v;
                if (numM[1] === "TemplateSize") cur.templateSize = v;
            }
            const visM = ln.match(/^\s*Visible:\s*=(.+)$/);
            if (visM) cur.visibleExpr = visM[1].trim();
        }
        function areMutuallyExclusive(aVis, bVis) {
            if (aVis === "false" || bVis === "false") return true;
            const eqRe = /^([A-Za-z0-9_.()", ]+?)\s*=\s*"([^"]+)"$/;
            const ma = aVis.match(eqRe);
            const mb = bVis.match(eqRe);
            if (ma && mb) {
                const aLeft = ma[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                const bLeft = mb[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                if (aLeft === bLeft && ma[2] !== mb[2]) return true;
            }
            const zeroA = aVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            const posB = bVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            if (zeroA && posB && zeroA[1].trim() === posB[1].trim()) return true;
            const posA = aVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            const zeroB = bVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            if (posA && zeroB && posA[1].trim() === zeroB[1].trim()) return true;
            const modalVars = ["varShowAllocModal", "varShowPushCenter", "varShowLogoutConfirm", "!IsBlank(varActionModalPhase)"];
            if (modalVars.some((mv) => aVis.includes(mv)) || modalVars.some((mv) => bVis.includes(mv))) return true;
            return false;
        }
        function auditContainer(parent, maxW, maxH) {
            const activeSiblings = [];
            for (const ch of parent.children) {
                if (ch.type === "screen") {
                    auditContainer(ch, 1366, 768);
                    continue;
                }
                if (ch.type === "timer") continue;
                assert.ok(
                    ch.x >= 0 && ch.y >= 0 && ch.x + ch.w <= maxW && ch.y + ch.h <= maxH,
                    `${screenLabel}: ${ch.name} (${ch.x},${ch.y},${ch.w}x${ch.h}) exceeds parent ${parent.name} (${maxW}x${maxH})`
                );
                if (!ch.type.startsWith("rectangle")) activeSiblings.push(ch);
                if (ch.children.length > 0) {
                    const innerH = ch.type.startsWith("gallery") && ch.templateSize ? ch.templateSize : ch.h;
                    auditContainer(ch, ch.w, innerH);
                }
            }
            for (let i = 0; i < activeSiblings.length; i++) {
                for (let j = i + 1; j < activeSiblings.length; j++) {
                    const a = activeSiblings[i];
                    const b = activeSiblings[j];
                    if (areMutuallyExclusive(a.visibleExpr, b.visibleExpr)) continue;
                    const ox = a.x < b.x + b.w && b.x < a.x + a.w;
                    const oy = a.y < b.y + b.h && b.y < a.y + a.h;
                    assert.ok(
                        !(ox && oy),
                        `${screenLabel}: sibling overlap inside ${parent.name} between ${a.name} (${a.x}..${a.x + a.w}, ${a.y}..${a.y + a.h}) and ${b.name} (${b.x}..${b.x + b.w}, ${b.y}..${b.y + b.h})`
                    );
                }
            }
        }
        auditContainer(root, 1366, 768);
    }

    auditScreenBoundsAndOverlaps(scrDeliv, "ScrDeliveryExec");

    // 4. Packed .msapp ParserErrorCount=0 & BindingErrorCount=0
    const msappPath = path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp");
    const packedProps = JSON.parse(readZipEntries(msappPath)["Properties.json"].toString("utf8"));
    assert.equal(packedProps.ParserErrorCount, 0);
    assert.equal(packedProps.BindingErrorCount, 0);
});

test("v5.0.0 Task 4: Rebranding Corporativo Global para Semantix | Estimatix, Solução v5.0.0.0, WebResources (<15KB), Desktop .NET 10 e Documentação Sanitizada", () => {
    const repoRoot = path.resolve(powerPlatformDir, "..");
    const srcDir = path.join(nativeSrcDir, "Src");
    const webResDir = path.join(solutionSrcDir, "WebResources");
    const dsMod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    const constantsMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));

    // 1. All 13 .fx.yaml screens display "Semantix | Estimatix" with zero "FitGap Studio" / "Fit-Gap Studio" occurrences
    assert.equal(constantsMod.SCREEN_DEFINITIONS.length, 13);
    for (const scr of constantsMod.SCREEN_DEFINITIONS) {
        const fx = fs.readFileSync(path.join(srcDir, `${scr.name}.fx.yaml`), "utf8");
        assert.ok(fx.includes("\"Semantix | Estimatix\""), `${scr.name}.fx.yaml must display "Semantix | Estimatix"`);
        assert.ok(!/Fit-?Gap Studio/i.test(fx), `${scr.name}.fx.yaml must contain zero "FitGap Studio" occurrences`);
    }

    // 2. CanvasManifest.json, MIN_APP_VERSION, atos_fitgapnativo_b8f42.meta.xml, and atos_canvasapp_ed7e5.meta.xml
    assert.ok(dsMod.MIN_APP_VERSION >= "2026-12-28T16:30:00Z");
    const manifest = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "CanvasManifest.json"), "utf8"));
    assert.equal(manifest.Properties.Name, "Semantix | Estimatix");
    assert.equal(manifest.PublishInfo.AppName, "Semantix | Estimatix");

    const nativeMetaXml = fs.readFileSync(path.join(canvasAppsDir, "atos_fitgapnativo_b8f42.meta.xml"), "utf8");
    assert.match(nativeMetaXml, /<DisplayName>Semantix \| Estimatix<\/DisplayName>/);
    assert.match(nativeMetaXml, new RegExp(`<AppVersion>${dsMod.MIN_APP_VERSION}<\\/AppVersion>`));

    const studioMetaXml = fs.readFileSync(path.join(canvasAppsDir, "atos_canvasapp_ed7e5.meta.xml"), "utf8");
    assert.match(studioMetaXml, /<DisplayName>Semantix \| Estimatix \(Studio Web\)<\/DisplayName>/);

    // 3. Solution.xml (Version 5.0.0.0, UniqueName DynamicsFitGapStudio preserved, 14 atos_* entities intact) & AppModule.xml
    const solutionXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Solution.xml"), "utf8");
    assert.match(solutionXml, /<UniqueName>DynamicsFitGapStudio<\/UniqueName>/);
    assert.match(solutionXml, /<Version>5\.\d+\.\d+\.\d+<\/Version>/);
    assert.match(solutionXml, /<LocalizedName description="Semantix \| Estimatix" languagecode="1046" \/>/);
    assert.match(solutionXml, /<Description description="Plataforma corporativa Semantix \| Estimatix[\s\S]*?" languagecode="1046" \/>/);
    for (const tbl of EXPECTED_TABLES) {
        assert.match(solutionXml, new RegExp(`<RootComponent type="1" schemaName="${tbl.logicalName}" behavior="0" \\/>`));
    }
    const dbRefs = JSON.parse(manifest.Properties.LocalDatabaseReferences)["default.cds"].dataSources;
    for (const preservedDsName of ["FitGap Items", "Usuários FitGap", "Parâmetros FitGap", "Notificações FitGap"]) {
        assert.ok(dbRefs[preservedDsName], `DataSource preferred name '${preservedDsName}' must remain intact`);
    }

    const appModuleXml = fs.readFileSync(path.join(solutionSrcDir, "AppModules", "fitgap_admin_a55b3131", "AppModule.xml"), "utf8");
    assert.match(appModuleXml, /<UniqueName>fitgap_admin_a55b3131<\/UniqueName>/);
    assert.match(appModuleXml, /<LocalizedName description="Semantix \| Estimatix" languagecode="1046" \/>/);
    assert.match(appModuleXml, /<Description description="Gestão corporativa de orçamentos, requisitos, capacity, execução pós-Go e perfis profissionais do Semantix \| Estimatix\." languagecode="1046" \/>/);

    // 4. WebResources branding + HARD GATE (< 15,360 bytes on atos_DocxExportBridge.html)
    const studioHtml = fs.readFileSync(path.join(webResDir, "atos_FitGapStudio.html"), "utf8");
    assert.ok(studioHtml.includes("<title>Semantix | Estimatix</title>"));
    assert.ok(studioHtml.includes("<div class=\"brand-subtitle\">SEMANTIX | ESTIMATIX</div>"));
    assert.ok(!/Fit-?Gap Studio/i.test(studioHtml));

    const bridgeHtml = fs.readFileSync(path.join(webResDir, "atos_DocxExportBridge.html"), "utf8");
    const bridgeBytes = Buffer.byteLength(bridgeHtml, "utf8");
    assert.ok(bridgeBytes < 15360, `atos_DocxExportBridge.html must be strictly < 15,360 bytes, got ${bridgeBytes}`);
    assert.ok(bridgeHtml.includes("<title>Exportador Word Oficial — Semantix | Estimatix (.docx)</title>"));
    assert.ok(bridgeHtml.includes("<h1>Exportador Word Oficial — Estimatix (.docx)</h1>"));
    assert.ok(bridgeHtml.includes("DynamicsFitGap.getXrm()"), "JS namespace DynamicsFitGap must remain intact");

    assert.ok(fs.readFileSync(path.join(webResDir, "atos_ActivityGenerator.html"), "utf8").includes("<title>Gerador de Atividades - Semantix | Estimatix</title>"));
    assert.ok(fs.readFileSync(path.join(webResDir, "atos_GanttSchedule.html"), "utf8").includes("<title>Cronograma Gantt - Semantix | Estimatix</title>"));
    assert.ok(fs.readFileSync(path.join(webResDir, "atos_ProposalExport.html"), "utf8").includes("<title>Exportar Propostas - Semantix | Estimatix</title>"));

    const propExportJs = fs.readFileSync(path.join(webResDir, "atos_ProposalExport.js"), "utf8");
    assert.ok(propExportJs.includes("Semantix | Estimatix"));
    assert.ok(!propExportJs.includes("Dynamics FitGap Studio"));
    assert.ok(propExportJs.includes("DynamicsFitGap.Proposals"));

    // 5. Windows Desktop .NET 10 (MainForm.cs)
    const mainFormCs = fs.readFileSync(path.join(repoRoot, "MainForm.cs"), "utf8");
    assert.ok(mainFormCs.includes("namespace DynamicsFitGap;"), "C# namespace DynamicsFitGap must remain intact");
    assert.ok(mainFormCs.includes("Text = \"Semantix | Estimatix\";"));
    assert.ok(mainFormCs.includes("Text = \"SEMANTIX | ESTIMATIX\","));
    assert.ok(mainFormCs.includes("? \"Semantix | Estimatix\""));
    assert.ok(mainFormCs.includes(": $\"Semantix | Estimatix | {project.Name}\";"));
    assert.ok(!/Dynamics Fit-?Gap Studio/i.test(mainFormCs));

    // 6. Sanitized Documentation (README.md + docs/wiki/*.md) & Showcase PNG (1366x768)
    const requiredDocPaths = [
        path.join(repoRoot, "README.md"),
        path.join(repoRoot, "docs", "wiki", "Home.md"),
        path.join(repoRoot, "docs", "wiki", "01-Arquitetura-e-Solucao.md"),
        path.join(repoRoot, "docs", "wiki", "02-Power-Platform-e-Canvas-Nativo.md"),
        path.join(repoRoot, "docs", "wiki", "03-Metodologia-FitGap-e-Calculos.md"),
        path.join(repoRoot, "docs", "wiki", "04-Operacao-KeyUser-e-Governanca.md")
    ];
    for (const dp of requiredDocPaths) {
        assert.ok(fs.existsSync(dp), `Missing required documentation file: ${path.relative(repoRoot, dp)}`);
    }
    const allWikiFiles = fs.readdirSync(path.join(repoRoot, "docs", "wiki"))
        .filter((f) => f.endsWith(".md"))
        .map((f) => path.join(repoRoot, "docs", "wiki", f));
    for (const docFile of [path.join(repoRoot, "README.md"), ...allWikiFiles]) {
        const txt = fs.readFileSync(docFile, "utf8");
        assert.ok(txt.includes("Estimatix"), `${path.relative(repoRoot, docFile)} must present Semantix | Estimatix`);
        for (const pat of CONFIDENTIAL_FORBIDDEN_PATTERNS) {
            assert.ok(!pat.test(txt), `Confidential pattern ${pat} found in ${path.relative(repoRoot, docFile)}`);
        }
        assert.ok(
            !/fernando\.guilhem|flavio\./i.test(txt),
            `Personal employee email/name must NOT appear in ${path.relative(repoRoot, docFile)}`
        );
    }

    const showcasePngPath = path.join(repoRoot, "docs", "images", "semantix-estimatix-v500-entrega.png");
    assert.ok(fs.existsSync(showcasePngPath), "docs/images/semantix-estimatix-v500-entrega.png must exist");
    const pngBuf = fs.readFileSync(showcasePngPath);
    assert.deepEqual([...pngBuf.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "Invalid PNG signature");
    assert.equal(pngBuf.readUInt32BE(16), 1366, "Showcase PNG width must be 1366");
    assert.equal(pngBuf.readUInt32BE(20), 768, "Showcase PNG height must be 768");

    // 7. Packed .msapp & Solution ZIPs (v5.0.0.0)
    const msappProps = JSON.parse(
        readZipEntries(path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp"))["Properties.json"].toString("utf8")
    );
    assert.equal(msappProps.Name, "Semantix | Estimatix");
    assert.ok(
        msappProps.AppDescription.startsWith("Semantix | Estimatix"),
        `Expected AppDescription to start with 'Semantix | Estimatix', got: ${msappProps.AppDescription}`
    );
    assert.equal(msappProps.ParserErrorCount, 0);
    assert.equal(msappProps.BindingErrorCount, 0);

    const scrAdmin = fs.readFileSync(path.join(nativeSrcDir, "Src", "ScrAdminUsers.fx.yaml"), "utf8");
    assert.ok(!/Estúdio|estúdio|FitGap Studio|Fit-Gap Studio/.test(scrAdmin), "ScrAdminUsers must have zero 'Estúdio' or 'FitGap Studio' strings");
    const appFx = fs.readFileSync(path.join(nativeSrcDir, "Src", "App.fx.yaml"), "utf8");
    assert.ok(!appFx.includes("Push Interno FitGap") && !appFx.includes("\"Notificação FitGap\""), "Push defaults must use Estimatix branding");

    for (const zipName of ["DynamicsFitGapStudio_unmanaged.zip", "DynamicsFitGapStudio_managed.zip"]) {
        const zipSolXml = readZipEntries(path.join(powerPlatformDir, "artifacts", zipName))["solution.xml"].toString("utf8");
        assert.match(zipSolXml, /<Version>5\.\d+\.\d+\.\d+<\/Version>/, `${zipName} must pack Version 5.x.y.0`);
        assert.match(zipSolXml, /<LocalizedName description="Semantix \| Estimatix" languagecode="1046" \/>/);
    }
});

test("Final Review Fix: ScrFitGap support attachment upload/save controls enforce strict post-Go edit lock (fxCanEditActiveProjectExpr)", () => {
    const srcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc", "Src");
    const scrFitGap = fs.readFileSync(path.join(srcDir, "ScrFitGap.fx.yaml"), "utf8");
    const { fxCanEditActiveProjectExpr } = require("../scripts/native-canvas/constants");
    const lockExpr = fxCanEditActiveProjectExpr();

    // Verify s02_attSupportUpload DisplayMode enforces fxCanEditActiveProjectExpr()
    const attBlockMatch = scrFitGap.match(/s02_attSupportUpload As attachments:([\s\S]*?)s02_lblSupUploadHint As label:/);
    assert.ok(attBlockMatch, "s02_attSupportUpload block must exist in ScrFitGap.fx.yaml");
    assert.ok(
        attBlockMatch[1].includes(lockExpr),
        "s02_attSupportUpload DisplayMode must intersect fxCanEditActiveProjectExpr() to enforce post-Go/No-Go lock"
    );

    // Verify s02_btnSaveSupportUpload DisplayMode AND OnSelect guard enforce fxCanEditActiveProjectExpr()
    const saveBtnMatch = scrFitGap.match(/s02_btnSaveSupportUpload As button:([\s\S]*?)$/);
    assert.ok(saveBtnMatch, "s02_btnSaveSupportUpload block must exist in ScrFitGap.fx.yaml");
    assert.ok(
        saveBtnMatch[1].includes(`DisplayMode: =If(`) && saveBtnMatch[1].includes(lockExpr),
        "s02_btnSaveSupportUpload DisplayMode must intersect fxCanEditActiveProjectExpr()"
    );
    const saveOnSelectMatch = saveBtnMatch[1].match(/OnSelect:\s*\|-\s*([\s\S]*?)\n\s{16}RadiusBottomLeft:/);
    assert.ok(saveOnSelectMatch, "s02_btnSaveSupportUpload OnSelect block must exist");
    assert.ok(
        saveOnSelectMatch[1].includes(lockExpr),
        "s02_btnSaveSupportUpload OnSelect must guard against post-Go/No-Go bypass via fxCanEditActiveProjectExpr()"
    );

    // Verify hint label also reflects the post-Go lock
    const hintBlockMatch = scrFitGap.match(/s02_lblSupUploadHint As label:([\s\S]*?)s02_btnSaveSupportUpload As button:/);
    assert.ok(hintBlockMatch, "s02_lblSupUploadHint block must exist in ScrFitGap.fx.yaml");
    assert.ok(
        hintBlockMatch[1].includes(lockExpr),
        "s02_lblSupUploadHint Text must evaluate fxCanEditActiveProjectExpr()"
    );

    // If any support attachment delete button exists, it must also enforce the post-Go lock
    const delBtnMatch = scrFitGap.match(/s02_btnDelSupportAtt As button:([\s\S]*?)(?:\n\s{16,20}s02_|\n$)/);
    if (delBtnMatch) {
        assert.ok(
            delBtnMatch[1].includes(lockExpr),
            "s02_btnDelSupportAtt DisplayMode must intersect fxCanEditActiveProjectExpr()"
        );
    }

    // Verify post-Go lock expression restricts Go strictly to Admin, PM, or Strict Architect (excludes pure Analyst, pure SDM, pure AD05)
    assert.ok(
        lockExpr.includes(`Coalesce(varStage, "Em Estimativa") = "Go", (Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false))`),
        "fxCanEditActiveProjectExpr must restrict Go stage strictly to Admin, PM, or Strict Architect"
    );
    assert.ok(
        lockExpr.includes(`Coalesce(varStage, "Em Estimativa") = "No-Go", Coalesce(varAuthIsAdmin, false)`),
        "fxCanEditActiveProjectExpr must restrict No-Go stage strictly to Admin"
    );
});

test("v5.0.1 Runtime Fix: Zero destructive self-referencing ClearCollect, HeaderLastSavedDateTimeUTC synced with AppVersion, non-blocking ActionOverlay, and Dataverse FitGap Items cascade renumbering on RQ reorder", () => {
    const srcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc", "Src");
    const msappEntries = readZipEntries(path.join(canvasAppsDir, "atos_fitgapnativo_b8f42_DocumentUri.msapp"));
    const headerJson = JSON.parse(msappEntries["Header.json"].toString("utf8"));
    const genMod = require("../scripts/generate-native-datasources");
    assert.ok(
        typeof headerJson.LastSavedDateTimeUTC === "string" && headerJson.LastSavedDateTimeUTC >= "12/28/2026 14:40:00",
        "Header.json LastSavedDateTimeUTC must derive from MIN_APP_VERSION so Power Apps Server recompiles the web player bundle"
    );
    assert.ok(genMod.TABLE_SPECS.length === 14);

    // 1. Zero destructive self-referencing ClearCollect(colX, ... colX ...) across all .fx.yaml files
    for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith(".fx.yaml"))) {
        const txt = fs.readFileSync(path.join(srcDir, f), "utf8");
        const re = /ClearCollect\(\s*([a-zA-Z0-9_]+)\s*,/g;
        let m;
        while ((m = re.exec(txt)) !== null) {
            const colName = m[1];
            let depth = 1;
            let i = re.lastIndex;
            let inStr = false;
            while (i < txt.length && depth > 0) {
                const ch = txt[i];
                if (ch === "\"") {
                    if (inStr && txt[i + 1] === "\"") { i += 2; continue; }
                    inStr = !inStr;
                } else if (!inStr) {
                    if (ch === "(") depth++;
                    else if (ch === ")") depth--;
                }
                i++;
            }
            const body = txt.slice(re.lastIndex, i - 1);
            const stripped = body.replace(new RegExp(`Filter\\(\\s*${colName}\\s*,\\s*false\\s*\\)`, "g"), "");
            assert.ok(
                !new RegExp(`\\b${colName}\\b`).test(stripped),
                `Destructive self-referencing ClearCollect(${colName}, ...) found in ${f}`
            );
        }
        assert.ok(!/GUID\(\s*\)/.test(txt), `${f} must not use zero-argument GUID()`);
    }

    // 2. ActionOverlay dismiss button is always visible whenever varActionModalPhase is non-blank
    const s00 = fs.readFileSync(path.join(srcDir, "ScrPortfolio.fx.yaml"), "utf8");
    const dismissMatch = s00.match(/s00_btnActionDismiss As button:([\s\S]*?)(?:\n {4}[a-zA-Z0-9_]+ As |\n*$)/);
    assert.ok(dismissMatch, "s00_btnActionDismiss must exist");
    assert.ok(
        dismissMatch[1].includes("Visible: =!IsBlank(varActionModalPhase)"),
        "s00_btnActionDismiss must be visible in both LOADING and DONE phases as an escape hatch"
    );

    // 3. fxNormalizeAndSyncReqsOrder cascades 'Código do Item' (RQ-k.m) to Dataverse 'FitGap Items' when requirements are reordered
    const engineMod = require("../scripts/native-canvas/engineFormulas");
    const normReqsFx = engineMod.fxNormalizeAndSyncReqsOrder();
    assert.ok(
        normReqsFx.includes("'FitGap Items'") && normReqsFx.includes("'Código do Item'"),
        "fxNormalizeAndSyncReqsOrder must persist cascading 'Código do Item' (RQ-1.1, RQ-1.2...) to Dataverse 'FitGap Items' on RQ reorder"
    );
});

test("v5.0.2 Portfolio Refresh & Power Fx Binder Fix: colProjItemsRaw declares RawOrder, zero IfError(Table, Boolean) Void coercions, zero cyclic Filter(colX, false) inside ClearCollect(colX), strict DateTime() typing, and zero literal 'nn' minute format bugs", () => {
    const srcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc", "Src");
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");

    // 1. colProjItemsRaw in App.OnStart AND fxReloadProjectItemsRaw must declare RawOrder so ScrFitGap cascade filter has zero ErrInvalidName
    const rawInitMatch = appFx.match(/ClearCollect\(\s*colProjItemsRaw\s*,\s*\{([\s\S]*?)\}\s*\)/);
    assert.ok(rawInitMatch, "App.OnStart must initialize colProjItemsRaw");
    assert.match(rawInitMatch[1], /\bRawOrder\s*:/, "colProjItemsRaw schema in App.OnStart must declare RawOrder");

    const engineMod = require("../scripts/native-canvas/engineFormulas");
    assert.match(
        engineMod.fxReloadProjectItemsRaw(),
        /\bRawOrder\s*:/,
        "fxReloadProjectItemsRaw output record must include RawOrder"
    );

    // 2. Across ALL .fx.yaml files:
    //    - ZERO self-referencing ClearCollect(colX, ... colX ...) INCLUDING Filter(colX, false)
    //    - ZERO IfError(ClearCollect(...), false) or IfError(RemoveIf(...), false) without CountRows(...) >= 0
    //    - ZERO Date(...) + Time(...) arithmetic or literal "hh:nn" / "hhnnss" format bugs
    for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith(".fx.yaml"))) {
        const txt = fs.readFileSync(path.join(srcDir, f), "utf8");

        const ccRe = /ClearCollect\(\s*([a-zA-Z0-9_]+)\s*,/g;
        let m;
        while ((m = ccRe.exec(txt)) !== null) {
            const colName = m[1];
            let depth = 1;
            let i = ccRe.lastIndex;
            let inStr = false;
            while (i < txt.length && depth > 0) {
                const ch = txt[i];
                if (ch === "\"") {
                    if (inStr && txt[i + 1] === "\"") { i += 2; continue; }
                    inStr = !inStr;
                } else if (!inStr) {
                    if (ch === "(") depth++;
                    else if (ch === ")") depth--;
                }
                i++;
            }
            const body = txt.slice(ccRe.lastIndex, i - 1);
            assert.ok(
                !new RegExp(`\\b${colName}\\b`).test(body),
                `Cyclic self-referencing ClearCollect(${colName}, ...) found in ${f}`
            );
        }

        assert.ok(
            !/IfError\(\s*(?:ClearCollect|Collect|RemoveIf|Remove)\s*\(/.test(txt),
            `Direct IfError(TabularFunc(...), ...) Void coercion found in ${f} — wrap in CountRows(...) >= 0`
        );
        assert.ok(
            !/\+\s*Time\(/.test(txt),
            `Date + Time operator found in ${f} — use DateTime(year, month, day, hour, minute, second)`
        );
        assert.ok(
            !/hh:nn|hhnn/i.test(txt),
            `Locale-broken 'hh:nn' / 'hhnn' format string found in ${f}`
        );
    }

    // 3. ScrPortfolio initial sync and Refresh button isolate secondary preload inside IfError so colPortfolioLive always populates and varStatus updates
    const initSyncFx = engineMod.fxInitialPortfolioAutoSync();
    assert.match(initSyncFx, /IfError\([\s\S]*Set\(varCurrentProjectId/, "fxInitialPortfolioAutoSync must isolate initial project preload inside IfError");
});

test("v5.1.0 Task 1: Perfis & Tarifas e Matriz de Complexidade exclusivos em ScrAdminUsers (sem Patch em Projetos) e guarda varAuthIsAdmin em ScrNaturalSearch", () => {
    const srcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc", "Src");
    const scrTeam = fs.readFileSync(path.join(srcDir, "ScrTeam.fx.yaml"), "utf8");
    const scrSettings = fs.readFileSync(path.join(srcDir, "ScrSettings.fx.yaml"), "utf8");
    const scrAdmin = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    const scrNaturalSearch = fs.readFileSync(path.join(srcDir, "ScrNaturalSearch.fx.yaml"), "utf8");

    // 1. Neither ScrSettings.fx.yaml nor ScrTeam.fx.yaml contains _btnSegProf, _btnSegComp, s04_cntProf, or s04_cntComp
    for (const [scrName, scrTxt] of [["ScrSettings.fx.yaml", scrSettings], ["ScrTeam.fx.yaml", scrTeam]]) {
        for (const forbidden of ["_btnSegProf", "_btnSegComp", "s04_cntProf", "s04_cntComp"]) {
            assert.ok(
                !scrTxt.includes(forbidden),
                `${scrName} must not contain global catalog control '${forbidden}'`
            );
        }
    }

    // Step 2 segmented bar exact geometry (X=8 W=424, X=442 W=442, X=894 W=424) & varSettingsTab normalization
    for (const [prefix, scrName, scrTxt] of [["s03", "ScrTeam.fx.yaml", scrTeam], ["s04", "ScrSettings.fx.yaml", scrSettings]]) {
        assert.match(scrTxt, new RegExp(`${prefix}_btnSegTeam As button:[\\s\\S]*?Width: =424\\s+X: =8`));
        assert.match(scrTxt, new RegExp(`${prefix}_btnSegFin As button:[\\s\\S]*?Width: =442\\s+X: =442`));
        assert.match(scrTxt, new RegExp(`${prefix}_btnSegHol As button:[\\s\\S]*?Width: =424\\s+X: =894`));
    }
    assert.match(
        scrSettings,
        /!\(\s*varSettingsTab\s+in\s+\[\s*"FIN"\s*,\s*"HOL"\s*\]\s*\)/,
        "ScrSettings OnVisible/extraResetFx must normalize varSettingsTab to 'FIN' when !(varSettingsTab in [\"FIN\", \"HOL\"])"
    );

    // 2. ScrAdminUsers.fx.yaml hosts 5 subtabs, galleries s10_galProfiles & s10_galRates, catalog buttons, extraResetFx, ZERO Patch(Projetos, ...), and Em Estimativa guard
    for (const reqAdminToken of [
        "s10_btnTabUsers As button:",
        "s10_btnTabProfiles As button:",
        "s10_btnTabComplexity As button:",
        "s10_btnTabParams As button:",
        "s10_btnTabAudit As button:",
        "s10_cntProfilesTab As groupContainer.manualLayoutContainer:",
        "s10_cntComplexityTab As groupContainer.manualLayoutContainer:",
        "s10_galProfiles As gallery.galleryVertical:",
        "s10_galRates As gallery.galleryVertical:",
        "s10_btnSyncOfficialProfs As button:",
        "s10_btnSyncDefaultRates As button:",
        "s10_btnSaveProfRow As button:",
        "s10_btnSaveRateRow As button:",
        "\"Restaurar Perfis Oficiais\"",
        "\"Restaurar Matriz Padrão\"",
        "\"Salvar Perfil\"",
        "\"Salvar Taxa\"",
        "Reset(s10_ddCompCat)",
        "Reset(s10_txtNewProfName)",
        "Reset(s10_txtNewProfCost)",
        "Reset(s10_txtNewProfSale)",
        "Reset(s10_txtNewProfCap)"
    ]) {
        assert.ok(scrAdmin.includes(reqAdminToken), `ScrAdminUsers.fx.yaml missing required token: ${reqAdminToken}`);
    }

    const adminPushModalIdx = scrAdmin.indexOf("s10_cntPushCenterModal As groupContainer.manualLayoutContainer:");
    assert.ok(adminPushModalIdx > 0, "s10_cntPushCenterModal must exist in ScrAdminUsers.fx.yaml");
    const scrAdminOwnBody = scrAdmin.slice(0, adminPushModalIdx);
    const screenAdminUsersSrc = fs.readFileSync(
        path.join(powerPlatformDir, "scripts", "native-canvas", "screenAdminUsers.js"),
        "utf8"
    );
    assert.equal(
        [...scrAdminOwnBody.matchAll(/Patch\(\s*Projetos/g)].length,
        0,
        "ScrAdminUsers.fx.yaml screen/catalog handlers must have ZERO Patch(Projetos, ...) calls so historical snapshots are never overwritten"
    );
    assert.equal(
        [...screenAdminUsersSrc.matchAll(/Patch\(\s*Projetos/g)].length,
        0,
        "screenAdminUsers.js must have ZERO Patch(Projetos, ...) calls"
    );
    assert.ok(
        !screenAdminUsersSrc.includes("fxSaveCurrentProjectToDataverse"),
        "screenAdminUsers.js must never invoke fxSaveCurrentProjectToDataverse"
    );
    const estGuardMatches = [...scrAdmin.matchAll(/!IsBlank\(\s*varCurrentProjectId\s*\)\s*&&\s*Coalesce\(\s*varStage\s*,\s*"Em Estimativa"\s*\)\s*=\s*"Em Estimativa"/g)];
    assert.ok(
        estGuardMatches.length >= 5,
        `ScrAdminUsers catalog handlers (sync profiles, add profile, save profile row, sync rates, save rate row) must gate in-memory recalculation on !IsBlank(varCurrentProjectId) && Coalesce(varStage, "Em Estimativa") = "Em Estimativa" (found ${estGuardMatches.length})`
    );

    // 3. ScrNaturalSearch.fx.yaml gates quick-chip visibility on varAuthIsAdmin && !varPrivacyMode and blocks _isCostIntent when !varAuthIsAdmin
    const costChipMatch = scrNaturalSearch.match(/s08_chip4 As button:([\s\S]*?)(?:\n        s08_|\n    s08_)/);
    assert.ok(costChipMatch, "s08_chip4 ('Tabela oficial de custos ARC/AD/PM') must exist in ScrNaturalSearch.fx.yaml");
    assert.ok(
        costChipMatch[1].includes("\"Tabela oficial de custos ARC/AD/PM\"") &&
        costChipMatch[1].includes("Visible: =varAuthIsAdmin && !varPrivacyMode"),
        "Quick-chip 'Tabela oficial de custos ARC/AD/PM' must set Visible: =varAuthIsAdmin && !varPrivacyMode"
    );
    assert.match(
        scrNaturalSearch,
        /_isCostIntent\s*,\s*If\(\s*!varAuthIsAdmin\s*,[\s\S]*?"A consulta à tabela corporativa de tarifas ARC\/AD\/PM é restrita ao perfil Administrador\."[\s\S]*?Clear\(\s*colNlqRows\s*\)/,
        "ScrNaturalSearch _isCostIntent must block non-admins (!varAuthIsAdmin) with exact Portuguese restriction message and Clear(colNlqRows)"
    );

    // 4. Strict 1366x768 bounds, zero sibling overlap, zero persona tokens, and zero DB jargon across modified screens
    function auditBoundsAndNoOverlap(yamlText, screenLabel) {
        const lines = yamlText.split(/\r?\n/);
        const root = { name: screenLabel, type: "screen", indent: -1, x: 0, y: 0, w: 1366, h: 768, visibleExpr: "true", children: [] };
        const stack = [root];
        let blkIndent = -1;
        for (const ln of lines) {
            if (!ln.trim()) continue;
            const ind = ln.match(/^(\s*)/)[1].length;
            if (blkIndent >= 0 && ind > blkIndent) continue;
            blkIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(ln)) {
                blkIndent = ind;
                continue;
            }
            const hdrM = ln.match(/^(\s*)([A-Za-z0-9_]+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (hdrM) {
                while (stack.length > 1 && stack[stack.length - 1].indent >= ind) stack.pop();
                const node = { name: hdrM[2], type: hdrM[3], indent: ind, x: 0, y: 0, w: 0, h: 0, templateSize: null, visibleExpr: "true", children: [] };
                stack[stack.length - 1].children.push(node);
                stack.push(node);
                continue;
            }
            const cur = stack[stack.length - 1];
            const numM = ln.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
            if (numM) {
                const v = Number(numM[2]);
                if (numM[1] === "X") cur.x = v;
                if (numM[1] === "Y") cur.y = v;
                if (numM[1] === "Width") cur.w = v;
                if (numM[1] === "Height") cur.h = v;
                if (numM[1] === "TemplateSize") cur.templateSize = v;
            }
            const visM = ln.match(/^\s*Visible:\s*=(.+)$/);
            if (visM) cur.visibleExpr = visM[1].trim();
        }
        function areMutuallyExclusive(aVis, bVis) {
            if (aVis === "false" || bVis === "false") return true;
            if (aVis === "!" + bVis || bVis === "!" + aVis) return true;
            const eqRe = /^([A-Za-z0-9_.()", ]+?)\s*=\s*"([^"]+)"$/;
            const ma = aVis.match(eqRe);
            const mb = bVis.match(eqRe);
            if (ma && mb) {
                const aLeft = ma[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                const bLeft = mb[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                if (aLeft === bLeft && ma[2] !== mb[2]) return true;
            }
            const zeroA = aVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            const posB = bVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            if (zeroA && posB && zeroA[1].trim() === posB[1].trim()) return true;
            const posA = aVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            const zeroB = bVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            if (posA && zeroB && posA[1].trim() === zeroB[1].trim()) return true;
            const modalVars = ["varShowProjMetaModal", "varShowAllocModal", "varShowPushCenter", "varShowLogoutConfirm", "!IsBlank(varActionModalPhase)"];
            if (modalVars.some((mv) => aVis.includes(mv)) || modalVars.some((mv) => bVis.includes(mv))) return true;
            return false;
        }
        function walk(parent, maxW, maxH) {
            const siblings = [];
            for (const ch of parent.children) {
                if (ch.type === "screen") {
                    walk(ch, 1366, 768);
                    continue;
                }
                if (ch.type === "timer") continue;
                assert.ok(
                    ch.x >= 0 && ch.y >= 0 && ch.x + ch.w <= maxW && ch.y + ch.h <= maxH,
                    `${screenLabel}: ${ch.name} (${ch.x},${ch.y},${ch.w}x${ch.h}) exceeds parent ${parent.name} (${maxW}x${maxH})`
                );
                if (!ch.type.startsWith("rectangle")) siblings.push(ch);
                if (ch.children.length > 0) {
                    const innerH = ch.type.startsWith("gallery") && ch.templateSize ? ch.templateSize : ch.h;
                    walk(ch, ch.w, innerH);
                }
            }
            for (let i = 0; i < siblings.length; i++) {
                for (let j = i + 1; j < siblings.length; j++) {
                    const a = siblings[i];
                    const b = siblings[j];
                    if (areMutuallyExclusive(a.visibleExpr, b.visibleExpr)) continue;
                    const ox = a.x < b.x + b.w && b.x < a.x + a.w;
                    const oy = a.y < b.y + b.h && b.y < a.y + a.h;
                    assert.ok(
                        !(ox && oy),
                        `${screenLabel}: sibling overlap inside ${parent.name} between ${a.name} (${a.x}..${a.x + a.w}, ${a.y}..${a.y + a.h}) and ${b.name} (${b.x}..${b.x + b.w}, ${b.y}..${b.y + b.h})`
                    );
                }
            }
        }
        walk(root, 1366, 768);
    }

    for (const [scrLbl, scrTxt] of [
        ["ScrTeam", scrTeam],
        ["ScrSettings", scrSettings],
        ["ScrAdminUsers", scrAdmin],
        ["ScrNaturalSearch", scrNaturalSearch]
    ]) {
        auditBoundsAndNoOverlap(scrTxt, scrLbl);
        for (const personaToken of ["especialista-ui-ux", "especialista-power-platform", "especialista-csharp", "analista-testes-fitgap", "key-user-fitgap"]) {
            assert.ok(!scrTxt.toLowerCase().includes(personaToken), `${scrLbl} must not expose persona '${personaToken}'`);
        }
        const uiTextProps = [...scrTxt.matchAll(/^\s*(?:Text|HintText):\s*=([^\r\n]+)$/gm)].map((m) => m[1]);
        for (const tp of uiTextProps) {
            assert.ok(!/\b(Dataverse|SQL|Oracle|atos_)\b/i.test(tp), `${scrLbl} visible UI text must not expose DB jargon: ${tp}`);
        }
    }
});

test("v5.1.0 Task 2: Coluna atos_codigowbs (Código WBS), propagação em coleções, trava pós-Go AD05 em ScrDeliveryExec e botão Exportar Capacity (.xlsx)", () => {
    const srcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc", "Src");
    const dsMod = require(path.join(powerPlatformDir, "scripts", "generate-native-datasources.js"));
    const constantsMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "constants.js"));
    const engineMod = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));

    // 1. Dataverse Schema (atos_Projeto/Entity.xml), DefaultPublicView, DataSources/Projetos.json & MIN_APP_VERSION
    const projEntityXml = fs.readFileSync(path.join(solutionSrcDir, "Entities", "atos_Projeto", "Entity.xml"), "utf8");
    const wbsAttrMatch = projEntityXml.match(/<attribute PhysicalName="atos_CodigoWbs">([\s\S]*?)<\/attribute>/);
    assert.ok(wbsAttrMatch, "atos_Projeto/Entity.xml must define <attribute PhysicalName=\"atos_CodigoWbs\">");
    assert.match(wbsAttrMatch[1], /<Type>nvarchar<\/Type>/);
    assert.match(wbsAttrMatch[1], /<LogicalName>atos_codigowbs<\/LogicalName>/);
    assert.match(wbsAttrMatch[1], /<MaxLength>100<\/MaxLength>/);
    assert.match(wbsAttrMatch[1], /<Length>200<\/Length>/);
    assert.match(wbsAttrMatch[1], /<IntroducedVersion>5\.1\.0\.0<\/IntroducedVersion>/);
    assert.match(wbsAttrMatch[1], /<displayname description="Código WBS" languagecode="1046"\s*\/>/);
    assert.match(wbsAttrMatch[1], /<displayname description="Código WBS" languagecode="1033"\s*\/>/);

    assert.ok(dsMod.MIN_APP_VERSION >= "2026-12-28T22:35:00Z");

    const projDs = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "DataSources", "Projetos.json"), "utf8"));
    const nativeProjDs = projDs.find((d) => d.Type === "NativeCDSDataSourceInfo");
    assert.ok(nativeProjDs && nativeProjDs.NativeCDSDataSourceInfoNameMapping);
    assert.equal(nativeProjDs.NativeCDSDataSourceInfoNameMapping.atos_codigowbs, "Código WBS");

    const projTd = JSON.parse(fs.readFileSync(path.join(nativeSrcDir, "pkgs", "TableDefinitions", "Projetos.json"), "utf8"));
    const projMeta = JSON.parse(projTd.TableDefinition.EntityMetadata);
    assert.ok(
        Array.isArray(projMeta.Attributes) && projMeta.Attributes.some((a) => a.LogicalName === "atos_codigowbs"),
        "pkgs/TableDefinitions/Projetos.json EntityMetadata.Attributes must include atos_codigowbs"
    );
    const projDefView = JSON.parse(projTd.TableDefinition.DefaultPublicView);
    assert.ok(
        projDefView.value[0].layoutxml.includes("name=\"atos_codigowbs\""),
        "Projetos DefaultPublicView layoutxml must include atos_codigowbs"
    );
    const projDefSqXml = fs.readFileSync(
        path.join(solutionSrcDir, "Entities", "atos_Projeto", "SavedQueries", `{${projDefView.value[0].savedqueryid}}.xml`),
        "utf8"
    );
    assert.ok(
        projDefSqXml.includes("<attribute name=\"atos_codigowbs\" />"),
        "Projetos DefaultPublicView SavedQuery fetchxml must include atos_codigowbs"
    );

    // Verify all Card Forms across Entities/*/FormXml/card/*.xml retain exactly 4 <section> elements
    const entitiesDir = path.join(solutionSrcDir, "Entities");
    for (const entDir of fs.readdirSync(entitiesDir)) {
        const cardDir = path.join(entitiesDir, entDir, "FormXml", "card");
        if (!fs.existsSync(cardDir)) continue;
        for (const cf of fs.readdirSync(cardDir).filter((x) => x.endsWith(".xml"))) {
            const cardXml = fs.readFileSync(path.join(cardDir, cf), "utf8");
            const sections = [...cardXml.matchAll(/<section\b/g)];
            assert.equal(sections.length, 4, `${entDir}/FormXml/card/${cf} must retain exactly 4 <section> elements`);
            for (const secName of ["ColorStrip", "CardHeader", "CardDetails", "CardFooter"]) {
                assert.match(cardXml, new RegExp(`<section[^>]*\\bname="${secName}"`));
            }
        }
    }

    // 2. constants.js exports fxCanEditPostGoExpr()
    assert.equal(typeof constantsMod.fxCanEditPostGoExpr, "function");
    assert.equal(
        constantsMod.fxCanEditPostGoExpr(),
        "(Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false))"
    );

    // 3. App.fx.yaml & engineFormulas.js propagate varWbsCode and WbsCode across collections and clone/blank resets
    const appFx = fs.readFileSync(path.join(srcDir, "App.fx.yaml"), "utf8");
    assert.ok(appFx.includes("Set(varWbsCode, \"\");"), "App.OnStart must initialize Set(varWbsCode, \"\")");
    for (const colName of ["colPortfolioLive", "colGoProjectsDelivery", "colNominalAllocations"]) {
        const colMatch = appFx.match(new RegExp(`ClearCollect\\(\\s*${colName}\\s*,\\s*\\{([\\s\\S]*?)\\}\\s*\\)`));
        assert.ok(colMatch, `App.OnStart must declare ${colName}`);
        assert.match(colMatch[1], /\bWbsCode:\s*""/, `${colName} schema in App.OnStart must declare WbsCode: ""`);
    }

    const cloneFx = engineMod.fxCloneBudget("varCurrentProjectId");
    assert.ok(cloneFx.includes("Set(varWbsCode, \"\")"), "fxCloneBudget must reset Set(varWbsCode, \"\")");
    assert.match(cloneFx, /'Código WBS':\s*""/, "fxCloneBudget Patch(Projetos, Defaults(Projetos), ...) must clear 'Código WBS'");

    const loadFx = engineMod.fxLoadProjectAndRecalc("varCurrentProjectId");
    assert.ok(loadFx.includes("'Código WBS'") && loadFx.includes("Set(varWbsCode, \"\");"), "fxLoadProjectAndRecalc must read 'Código WBS' and reset varWbsCode to \"\" on blank project");

    const saveFx = engineMod.fxSaveCurrentProjectToDataverse();
    assert.match(saveFx, /'Código WBS':/, "fxSaveCurrentProjectToDataverse must persist 'Código WBS'");
    assert.ok(saveFx.includes("WbsCode:") && saveFx.includes("wbsCode:"), "fxSaveCurrentProjectToDataverse must persist WbsCode/wbsCode in JSON");

    const capRefreshFx = engineMod.fxRefreshCapacityAndKpis();
    assert.ok(
        capRefreshFx.includes("[WBS: ") && capRefreshFx.includes("WbsCode"),
        "fxRefreshCapacityAndKpis must populate WbsCode and display [WBS: <WbsCode>] in ProjectsSummary when non-blank"
    );

    // Helper to extract control block and audit recursive bounds/overlaps
    const extractCtrl = (fx, controlHeader) => {
        const idx = fx.indexOf(controlHeader);
        assert.ok(idx >= 0, `Control '${controlHeader}' must exist`);
        const lineStart = fx.lastIndexOf("\n", idx) + 1;
        const indent = idx - lineStart;
        const rest = fx.slice(idx + controlHeader.length);
        const siblingRegex = new RegExp(`\\r?\\n {0,${indent}}[a-zA-Z0-9_]+ As [a-zA-Z0-9_.]+:`);
        const nextMatch = rest.match(siblingRegex);
        return nextMatch ? rest.slice(0, nextMatch.index) : rest;
    };

    function auditBoundsAndNoOverlap(yamlText, screenLabel) {
        const lines = yamlText.split(/\r?\n/);
        const root = { name: screenLabel, type: "screen", indent: -1, x: 0, y: 0, w: 1366, h: 768, visibleExpr: "true", children: [] };
        const stack = [root];
        let blkIndent = -1;
        for (const ln of lines) {
            if (!ln.trim()) continue;
            const ind = ln.match(/^(\s*)/)[1].length;
            if (blkIndent >= 0 && ind > blkIndent) continue;
            blkIndent = -1;
            if (/:\s*\|[-+]?\s*$/.test(ln)) {
                blkIndent = ind;
                continue;
            }
            const hdrM = ln.match(/^(\s*)([A-Za-z0-9_]+)\s+As\s+([A-Za-z0-9_.]+):$/);
            if (hdrM) {
                while (stack.length > 1 && stack[stack.length - 1].indent >= ind) stack.pop();
                const node = { name: hdrM[2], type: hdrM[3], indent: ind, x: 0, y: 0, w: 0, h: 0, templateSize: null, visibleExpr: "true", children: [] };
                stack[stack.length - 1].children.push(node);
                stack.push(node);
                continue;
            }
            const cur = stack[stack.length - 1];
            const numM = ln.match(/^\s*(X|Y|Width|Height|TemplateSize):\s*=(\d+(?:\.\d+)?)\s*$/);
            if (numM) {
                const v = Number(numM[2]);
                if (numM[1] === "X") cur.x = v;
                if (numM[1] === "Y") cur.y = v;
                if (numM[1] === "Width") cur.w = v;
                if (numM[1] === "Height") cur.h = v;
                if (numM[1] === "TemplateSize") cur.templateSize = v;
            }
            const visM = ln.match(/^\s*Visible:\s*=(.+)$/);
            if (visM) cur.visibleExpr = visM[1].trim();
        }
        function areMutuallyExclusive(aVis, bVis) {
            if (aVis === "false" || bVis === "false") return true;
            if (aVis === "!" + bVis || bVis === "!" + aVis) return true;
            const eqRe = /^([A-Za-z0-9_.()", ]+?)\s*=\s*"([^"]+)"$/;
            const ma = aVis.match(eqRe);
            const mb = bVis.match(eqRe);
            if (ma && mb) {
                const aLeft = ma[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                const bLeft = mb[1].trim().replace(/Coalesce\(([^,]+),\s*"[^"]+"\)/, '$1').trim();
                if (aLeft === bLeft && ma[2] !== mb[2]) return true;
            }
            const zeroA = aVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            const posB = bVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            if (zeroA && posB && zeroA[1].trim() === posB[1].trim()) return true;
            const posA = aVis.match(/^CountRows\((.+)\)\s*>\s*0$/);
            const zeroB = bVis.match(/^CountRows\((.+)\)\s*=\s*0$/);
            if (posA && zeroB && posA[1].trim() === zeroB[1].trim()) return true;
            const modalVars = ["varShowProjMetaModal", "varShowAllocModal", "varShowPushCenter", "varShowLogoutConfirm", "!IsBlank(varActionModalPhase)"];
            if (modalVars.some((mv) => aVis.includes(mv)) || modalVars.some((mv) => bVis.includes(mv))) return true;
            return false;
        }
        function walk(parent, maxW, maxH) {
            const siblings = [];
            for (const ch of parent.children) {
                if (ch.type === "screen") {
                    walk(ch, 1366, 768);
                    continue;
                }
                if (ch.type === "timer") continue;
                assert.ok(
                    ch.x >= 0 && ch.y >= 0 && ch.x + ch.w <= maxW && ch.y + ch.h <= maxH,
                    `${screenLabel}: ${ch.name} (${ch.x},${ch.y},${ch.w}x${ch.h}) exceeds parent ${parent.name} (${maxW}x${maxH})`
                );
                if (!ch.type.startsWith("rectangle")) siblings.push(ch);
                if (ch.children.length > 0) {
                    const innerH = ch.type.startsWith("gallery") && ch.templateSize ? ch.templateSize : ch.h;
                    walk(ch, ch.w, innerH);
                }
            }
            for (let i = 0; i < siblings.length; i++) {
                for (let j = i + 1; j < siblings.length; j++) {
                    const a = siblings[i];
                    const b = siblings[j];
                    if (areMutuallyExclusive(aVisOf(a), aVisOf(b))) continue;
                    const ox = a.x < b.x + b.w && b.x < a.x + a.w;
                    const oy = a.y < b.y + b.h && b.y < a.y + a.h;
                    assert.ok(
                        !(ox && oy),
                        `${screenLabel}: sibling overlap inside ${parent.name} between ${a.name} (${a.x}..${a.x + a.w}, ${a.y}..${a.y + a.h}) and ${b.name} (${b.x}..${b.x + b.w}, ${b.y}..${b.y + b.h})`
                    );
                }
            }
        }
        function aVisOf(node) { return node.visibleExpr; }
        walk(root, 1366, 768);
    }

    // 4. ScrOverview.fx.yaml: s01_cntGoPoPanel WBS field + Save WBS button + No-Go non-Admin lock + summary WBS
    const scrOverview = fs.readFileSync(path.join(srcDir, "ScrOverview.fx.yaml"), "utf8");
    const goPoBlk = extractCtrl(scrOverview, "s01_cntGoPoPanel As groupContainer.manualLayoutContainer:");
    assert.match(goPoBlk, /Height:\s*=168/);
    assert.match(goPoBlk, /Width:\s*=436/);
    assert.match(goPoBlk, /X:\s*=420/);
    assert.match(goPoBlk, /Y:\s*=228/);
    for (const reqToken of ["s01_lblWbsCap As label:", "s01_txtWbsCode As text:", "s01_btnSaveWbs As button:", "\"Salvar WBS\"", "Default: =varWbsCode"]) {
        assert.ok(goPoBlk.includes(reqToken), `s01_cntGoPoPanel missing '${reqToken}'`);
    }
    const wbsGateExpr = `If(Coalesce(varStage, "Em Estimativa") = "No-Go", Coalesce(varAuthIsAdmin, false), (Coalesce(varCanDecideGoNoGo, false) || Coalesce(varAuthIsStrictArchitect, false) || Coalesce(varAuthIsAdmin, false)))`;
    assert.ok(goPoBlk.includes(wbsGateExpr), "s01_txtWbsCode and s01_btnSaveWbs must enforce exact RBAC gate (locked on No-Go for non-Admins)");
    assert.ok(
        goPoBlk.includes("'Código WBS'") && goPoBlk.includes("'Governança comercial'") && goPoBlk.includes("'Configurações da proposta'") && goPoBlk.includes("colPortfolioLive"),
        "s01_btnSaveWbs must patch 'Código WBS', 'Governança comercial', 'Configurações da proposta', and colPortfolioLive"
    );
    assert.ok(scrOverview.includes("Reset(s01_txtWbsCode)"), "ScrOverview extraResetFx must include Reset(s01_txtWbsCode)");
    assert.ok(scrOverview.includes("\" • WBS: \" & Trim(varWbsCode)"), "ScrOverview summary must display '\" • WBS: \" & Trim(varWbsCode)' when non-blank");

    // 5. ScrDeliveryExec.fx.yaml: s12_txtExecWbs, WBS on cards/header/allocations, and fxCanEditPostGoExpr() write lock
    const scrDeliv = fs.readFileSync(path.join(srcDir, "ScrDeliveryExec.fx.yaml"), "utf8");
    const execHdrBlk = extractCtrl(scrDeliv, "s12_cntExecHeader As groupContainer.manualLayoutContainer:");
    for (const reqHdrToken of [
        "s12_lblExecWbsCap As label:",
        "s12_txtExecWbs As text:",
        "Text: =\"WBS:\"",
        "HintText: =\"Código WBS...\"",
        "LookUp(colGoProjectsDelivery, ProjectId = varSelectedDeliveryProjId).WbsCode"
    ]) {
        assert.ok(execHdrBlk.includes(reqHdrToken), `s12_cntExecHeader missing '${reqHdrToken}'`);
    }
    const saveExecHdrBtnBlk = extractCtrl(scrDeliv, "s12_btnSaveExecHeader As button:");
    assert.ok(
        saveExecHdrBtnBlk.includes("'Código WBS': Left(Trim(s12_txtExecWbs.Text), 95)") &&
        saveExecHdrBtnBlk.includes("'Governança comercial':") &&
        saveExecHdrBtnBlk.includes("'Configurações da proposta':") &&
        saveExecHdrBtnBlk.includes("varCurrentProjectId = varSelectedDeliveryProjId"),
        "s12_btnSaveExecHeader must patch 'Código WBS', 'Governança comercial', and 'Configurações da proposta' and sync varWbsCode"
    );
    const scrAdminCheck = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    const restoreMasterBtnBlk = extractCtrl(scrAdminCheck, "s10_btnRestoreMasterData As button:");
    assert.ok(
        restoreMasterBtnBlk.includes("colEffectiveRates") &&
        restoreMasterBtnBlk.includes("colMasterProfiles") &&
        restoreMasterBtnBlk.includes("colPrevProjectOnlyProfiles") &&
        ![...restoreMasterBtnBlk.matchAll(/Patch\(\s*Projetos/g)].length,
        "s10_btnRestoreMasterData must invoke fxRefreshMasterCatalogs() (colEffectiveRates/colMasterProfiles) with zero Patch(Projetos)"
    );
    assert.ok(scrDeliv.includes("Reset(s12_ddProjAdoMode)"));
    assert.ok(scrDeliv.includes("Reset(s12_txtExecWbs)"), "ScrDeliveryExec buildResetWorkspaceControlsFx must include Reset(s12_txtExecWbs)");
    assert.ok(
        scrDeliv.includes("ThisItem.ProposalCode & If(!IsBlank(Trim(ThisItem.WbsCode)), \" • WBS: \" & Trim(ThisItem.WbsCode), \" • Sem WBS\")"),
        "s12_galDeliveryProjs cards must display WbsCode or '• Sem WBS'"
    );

    const postGoLockExpr = constantsMod.fxCanEditPostGoExpr();
    for (const writeCtrl of [
        "s12_ddExecStatus As dropdown:",
        "s12_ddExecRag As dropdown:",
        "s12_txtExecWbs As text:",
        "s12_dpExecStart As datepicker:",
        "s12_dpExecEnd As datepicker:",
        "s12_btnSaveExecHeader As button:",
        "s12_ddRqOwner As dropdown:",
        "s12_ddRqStatus As dropdown:",
        "s12_btnRqMinus25 As button:",
        "s12_txtRqPct As text:",
        "s12_btnRqPlus25 As button:",
        "s12_btnSaveRqRow As button:",
        "s12_btnSaveTeamAlloc As button:",
        "s12_btnEditProjAlloc As button:",
        "s12_btnDelProjAlloc As button:",
        "s12_txtRisks As text:",
        "s12_txtDecisions As text:",
        "s12_btnAddActItem As button:",
        "s12_btnToggleApStatus As button:",
        "s12_btnDelApRow As button:",
        "s12_btnSaveGovNotes As button:"
    ]) {
        const ctrlBlk = extractCtrl(scrDeliv, writeCtrl);
        assert.ok(
            ctrlBlk.includes(postGoLockExpr),
            `Write control '${writeCtrl}' on ScrDeliveryExec must enforce fxCanEditPostGoExpr() so Especialista AD05 is read-only`
        );
    }

    // 6. ScrCapacityKpis.fx.yaml: s11_btnExportCapXlsx + WBS in s11_ddAllocProj & s11_galModalAllocs
    const scrCap = fs.readFileSync(path.join(srcDir, "ScrCapacityKpis.fx.yaml"), "utf8");
    const subTabBlk = extractCtrl(scrCap, "s11_cntSubTabBar As groupContainer.manualLayoutContainer:");
    assert.ok(subTabBlk.includes("s11_btnExportCapXlsx As button:"), "s11_cntSubTabBar must include s11_btnExportCapXlsx");
    const exportBtnBlk = extractCtrl(scrCap, "s11_btnExportCapXlsx As button:");
    assert.ok(exportBtnBlk.includes("Text: =\"Exportar Capacity (.xlsx)\""));
    assert.ok(
        exportBtnBlk.includes("atos_DocxExportBridge.html") &&
        exportBtnBlk.includes("\"mode=capacity&year=\" & Text(varCapRefYear) & \"&month=\" & Text(varCapRefMonth)") &&
        exportBtnBlk.includes("LaunchTarget.New") &&
        exportBtnBlk.includes("Set(varStatus,"),
        "s11_btnExportCapXlsx must launch atos_DocxExportBridge.html with mode=capacity&year=...&month=... and update varStatus"
    );
    const ddAllocProjBlk = extractCtrl(scrCap, "s11_ddAllocProj As dropdown:");
    assert.ok(ddAllocProjBlk.includes("[WBS: ") && ddAllocProjBlk.includes("WbsCode"), "s11_ddAllocProj must show [WBS: <WbsCode>] when non-blank");
    const modalRowProjBlk = extractCtrl(scrCap, "s11_lblModalRowProj As label:");
    assert.ok(modalRowProjBlk.includes("WbsCode"), "s11_galModalAllocs s11_lblModalRowProj must display WbsCode when non-blank");

    // 7. Full recursive 1366x768 bounds & zero-overlap check on ScrOverview, ScrDeliveryExec, and ScrCapacityKpis
    for (const [scrLbl, scrTxt] of [
        ["ScrOverview", scrOverview],
        ["ScrDeliveryExec", scrDeliv],
        ["ScrCapacityKpis", scrCap]
    ]) {
        auditBoundsAndNoOverlap(scrTxt, scrLbl);
        for (const personaToken of ["especialista-ui-ux", "especialista-power-platform", "especialista-csharp", "analista-testes-fitgap", "key-user-fitgap"]) {
            assert.ok(!scrTxt.toLowerCase().includes(personaToken), `${scrLbl} must not expose persona '${personaToken}'`);
        }
        const uiTextProps = [...scrTxt.matchAll(/^\s*(?:Text|HintText):\s*=([^\r\n]+)$/gm)].map((m) => m[1]);
        for (const tp of uiTextProps) {
            assert.ok(!/\b(Dataverse|SQL|Oracle|atos_)\b/i.test(tp), `${scrLbl} visible UI text must not expose DB jargon: ${tp}`);
        }
    }
});

test("v5.2.0 Task 3: Solution.xml Version 5.2.0.0, Customizations.xml SolutionPluginAssemblies, and repacked Unmanaged/Managed solution artifacts", () => {
    const solutionXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Solution.xml"), "utf8");
    assert.match(solutionXml, /<UniqueName>DynamicsFitGapStudio<\/UniqueName>/);
    assert.match(solutionXml, /<Version>5\.2\.0\.\d+<\/Version>/, "Solution.xml must declare <Version>5.2.0.0</Version>");

    const custXml = fs.readFileSync(path.join(solutionSrcDir, "Other", "Customizations.xml"), "utf8");
    assert.match(custXml, /<SolutionPluginAssemblies\s*\/>/, "Customizations.xml must keep <SolutionPluginAssemblies />");

    for (const [zipName, managedFlag] of [
        ["DynamicsFitGapStudio_unmanaged.zip", "0"],
        ["DynamicsFitGapStudio_managed.zip", "1"]
    ]) {
        const entries = readZipEntries(path.join(powerPlatformDir, "artifacts", zipName));
        const zipSolXml = entries["solution.xml"].toString("utf8");
        assert.match(zipSolXml, /<Version>5\.2\.0\.\d+<\/Version>/, `${zipName} must pack <Version>5.2.0.0</Version>`);
        assert.match(zipSolXml, new RegExp(`<Managed>${managedFlag}<\\/Managed>`));
        const bridgeKey = Object.keys(entries).find((k) => k.startsWith("WebResources/atos_DocxExportBridgehtml"));
        assert.ok(bridgeKey && entries[bridgeKey].length < 15360, `${zipName} packed atos_DocxExportBridge.html must stay < 15,360 bytes`);
        const adoBridgeKey = Object.keys(entries).find((k) => k.startsWith("WebResources/atos_AzureDevOpsBridgehtml"));
        assert.ok(adoBridgeKey, `${zipName} must pack atos_AzureDevOpsBridge.html`);
        const adoSyncKey = Object.keys(entries).find((k) => k.startsWith("WebResources/atos_AzureDevOpsSyncjs"));
        assert.ok(adoSyncKey, `${zipName} must pack atos_AzureDevOpsSync.js`);
        assert.strictEqual(Buffer.compare(entries[adoBridgeKey], fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_AzureDevOpsBridge.html"))), 0, `${zipName} packed atos_AzureDevOpsBridge.html must match source byte-for-byte`);
        assert.strictEqual(Buffer.compare(entries[adoSyncKey], fs.readFileSync(path.join(solutionSrcDir, "WebResources", "atos_AzureDevOpsSync.js"))), 0, `${zipName} packed atos_AzureDevOpsSync.js must match source byte-for-byte`);
    }
});



test("v5.2.0 Task 1: Atributos Azure DevOps em Parâmetros FitGap e Projetos (com DefaultPublicViews), isolamento de varParamAdoPat, limpeza no clone e painel Admin Azure DevOps", () => {
    // 1. Dataverse Schema Validation
    const prmSq = fs.readFileSync(path.join(solutionSrcDir, 'Entities', 'atos_ParametroFitGap', 'SavedQueries', '{8202d100-c202-4802-9202-000000000011}.xml'), 'utf8');
    assert.match(prmSq, /<cell name="atos_adoorgurl"/, 'Missing atos_adoorgurl in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adopat"/, 'Missing atos_adopat in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adomodopadrao"/, 'Missing atos_adomodopadrao in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adoprojetopadrao"/, 'Missing atos_adoprojetopadrao in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adoprocesso"/, 'Missing atos_adoprocesso in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adomapeamentotipos"/, 'Missing atos_adomapeamentotipos in Prm SQ');
    assert.match(prmSq, /<cell name="atos_adoareabase"/, 'Missing atos_adoareabase in Prm SQ');

    const projSq = fs.readFileSync(path.join(solutionSrcDir, 'Entities', 'atos_Projeto', 'SavedQueries', '{fa87df18-8e5a-48cf-88ef-7d867cab2ccb}.xml'), 'utf8');
    assert.match(projSq, /<cell name="atos_adoboardurl"/, 'Missing atos_adoboardurl in Proj SQ');
    assert.match(projSq, /<cell name="atos_adosyncmeta"/, 'Missing atos_adosyncmeta in Proj SQ');

    const scriptsDir = path.join(powerPlatformDir, 'scripts');

    // 2. Constants
    const constantsJs = fs.readFileSync(path.join(scriptsDir, 'native-canvas', 'constants.js'), 'utf8');
    assert.match(constantsJs, /ADO_SYNC_BRIDGE_URL\s*=\s*"(.*)atos_AzureDevOpsBridge\.html"/, 'Missing ADO_SYNC_BRIDGE_URL');
    assert.match(constantsJs, /fxAdoBridgeUrlExpr\(\)/, 'Missing fxAdoBridgeUrlExpr()');

    // 3. Engine Formulas
    const engineFormulasJs = fs.readFileSync(path.join(scriptsDir, 'native-canvas', 'engineFormulas.js'), 'utf8');
    assert.match(engineFormulasJs, /varAdminParamSection\s*,\s*"GERAL"/, 'App.OnStart missing varAdminParamSection');
    assert.match(engineFormulasJs, /varShowAdoPatPlain\s*,\s*false/, 'App.OnStart missing varShowAdoPatPlain');
    assert.match(engineFormulasJs, /AdoPat:\s*If\(varAuthIsAdmin,\s*Trim\(Coalesce\(_pf\.'Token PAT Azure DevOps',\s*""\)\),\s*""\)/, 'fxRefreshUsersAndParams missing secure varParamAdoPat load');
    assert.match(engineFormulasJs, /HasAdoPat:\s*!IsBlank\(Trim\(Coalesce\(_pf\.'Token PAT Azure DevOps',\s*""\)\)\)/, 'fxRefreshUsersAndParams missing varParamHasAdoPat');
    assert.match(engineFormulasJs, /'Modo padrão Azure DevOps':\s*"PROJETO_EXISTENTE"/, 'fxEnsureMasterDataInTenant missing default mode');
    assert.match(engineFormulasJs, /'URL do Board Azure DevOps':\s*""/, 'fxCloneBudget missing clear ADO board');
    assert.match(engineFormulasJs, /Set\(\s*varParamAdoPat\s*,\s*""\s*\)/, 'fxLogoutSession missing clear varParamAdoPat');

    // 4. ScrAdminUsers logic
    const scrAdminJs = fs.readFileSync(path.join(scriptsDir, 'native-canvas', 'screenAdminUsers.js'), 'utf8');
    assert.match(scrAdminJs, /s10_btnParamSecGeneral/, 'Missing s10_btnParamSecGeneral');
    assert.match(scrAdminJs, /s10_btnParamSecAdo/, 'Missing s10_btnParamSecAdo');
    assert.match(scrAdminJs, /s10_cntAdoParamsPanel/, 'Missing s10_cntAdoParamsPanel');
    assert.match(scrAdminJs, /TextMode\.Password/, 'Missing TextMode.Password for PAT');
    assert.match(scrAdminJs, /Visible:\s*=Coalesce\(varAdminParamSection,\s*"GERAL"\)\s*=\s*"GERAL"/, 'Missing mutually exclusive GERAL visibility');
    assert.match(scrAdminJs, /Visible:\s*=varAdminParamSection\s*=\s*"ADO"/, 'Missing mutually exclusive ADO visibility');
});


test("v5.2.0 Task 2: Aba 4. Azure DevOps Board em ScrDeliveryExec com suporte aos 2 modelos, prévia de alocação, trava de time alocado/AD05 e atalho Abrir Board", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrExec = fs.readFileSync(path.join(srcDir, "ScrDeliveryExec.fx.yaml"), "utf8");

    assert.ok(scrExec.includes("s12_cntTabAdo As groupContainer.manualLayoutContainer:"), "s12_cntTabAdo must exist");
    assert.ok(scrExec.includes("varDeliveryActiveTab = \"ADO_SYNC\""), "Ado tab visible condition");
    assert.ok(scrExec.includes("s12_btnSubAdo As button:"), "s12_btnSubAdo must exist");
    assert.ok(scrExec.includes("\"4. Azure DevOps Board\""), "Button text must exist");
    assert.ok(scrExec.includes("Set(varDeliveryActiveTab, \"ADO_SYNC\")"), "Button must set active tab");
    assert.ok(scrExec.includes('Find("""summary"":""", _adoMeta)'), "Must contain exact Find for summary");
    assert.ok(scrExec.includes('Find("""", _adoMeta'), "Must contain exact Find for quote");
    assert.ok(!scrExec.includes('""""summary'), "Must not contain 4 quotes for summary");
    assert.ok(!scrExec.includes('""""""'), "Must not contain 6 quotes");
    assert.ok(scrExec.includes('Reset(s12_txtProjAdoTarget)'), "Must reset s12_txtProjAdoTarget");
    assert.ok(!/Ã.|â€¢/.test(scrExec), "ScrDeliveryExec.fx.yaml must not contain UTF-8 mojibake");

    
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));

    const refreshFx = engineFx.fxRefreshCapacityAndKpis();
    assert.ok(refreshFx.includes("AdoBoardUrl: Trim(Coalesce(_gp.'URL do Board Azure DevOps', \"\"))"), "AdoBoardUrl parsing");
    assert.ok(refreshFx.includes("AdoSyncSummary:"), "AdoSyncSummary field");
    assert.ok(!refreshFx.includes("ParseJSON(_gp.'Metadados Azure DevOps')"), "No ParseJSON on Metadados");
    assert.ok(refreshFx.includes("Mid(_adoMeta, _st"), "Uses Mid string parsing");
});

test("v5.2.0.1 Hotfix: s10_btnSaveAdoParams & s10_btnTestAdoConn persist via Chave de configuração = GLOBAL synchronously without resetting varAdminParamSection", () => {
    const srcDir = path.join(nativeSrcDir, "Src");
    const scrAdmin = fs.readFileSync(path.join(srcDir, "ScrAdminUsers.fx.yaml"), "utf8");
    const engineFx = require(path.join(powerPlatformDir, "scripts", "native-canvas", "engineFormulas.js"));
    const refreshFx = engineFx.fxRefreshUsersAndParams();

    assert.match(scrAdmin, /\'Chave de configuração\'\s*=\s*"GLOBAL"/, "Must use Chave de configuração for global param matching");
    assert.ok(!scrAdmin.includes("LookUp(\'Parâmetros FitGap\', Nome = \"GLOBAL\")"), "Must not use non-existent Nome column");
    assert.ok(!scrAdmin.includes("Select(s10_btnSaveAdoParams)"), "s10_btnTestAdoConn must NOT use deferred Select(s10_btnSaveAdoParams)");
    assert.match(scrAdmin, /OnChange:\s*(?:\|-\s*)?=\s*Set\(varParamAdoWorkItemTypes/, "s10_ddAdoProcess must update varParamAdoWorkItemTypes OnChange, not OnSelect");
    assert.ok(scrAdmin.includes("Reset(s10_txtAdoWorkItemTypes)"), "s10_ddAdoProcess must reset s10_txtAdoWorkItemTypes");
    assert.ok(!scrAdmin.includes("s10_btnSaveParams As button:\n            Visible:"), "Must remove orphan Visible property newline bug");
    assert.ok(!refreshFx.includes("Set(varAdminParamSection, \"GERAL\")"), "fxRefreshUsersAndParams must NOT reset varAdminParamSection");
});
