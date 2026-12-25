#!/usr/bin/env node
"use strict";

/**
 * Gatekeeper de Metadados Dataverse para o Canvas App 100% Nativo (atos_fitgapnativo_b8f42).
 *
 * Lê os 8 arquivos Entity.xml e relacionamentos 1:N de DynamicsFitGapStudio/src,
 * gerando de forma determinística:
 *   - PowerPlatform/CanvasAppNativeSrc/DataSources/*.json (NativeCDSDataSourceInfo)
 *   - PowerPlatform/CanvasAppNativeSrc/Connections/default.cds.json
 *   - LocalDatabaseReferences em PowerPlatform/CanvasAppNativeSrc/CanvasManifest.json
 *   - <DatabaseReferences> e <CdsDependencies> em atos_fitgapnativo_b8f42.meta.xml
 */

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_POWER_PLATFORM_DIR = path.resolve(__dirname, "..");

const TABLE_SPECS = [
    {
        folderName: "atos_Projeto",
        displayName: "Projetos",
        logicalName: "atos_projeto",
        entitySetName: "atos_projetos"
    },
    {
        folderName: "atos_Requisito",
        displayName: "Requisitos",
        logicalName: "atos_requisito",
        entitySetName: "atos_requisitos"
    },
    {
        folderName: "atos_fitgapitem",
        displayName: "FitGap Items",
        logicalName: "atos_fitgapitem",
        entitySetName: "atos_fitgapitems"
    },
    {
        folderName: "atos_EstimativadeAtividade",
        displayName: "Estimativas de Atividade",
        logicalName: "atos_estimativadeatividade",
        entitySetName: "atos_estimativadeatividades"
    },
    {
        folderName: "atos_PerfilProfissional",
        displayName: "Perfis Profissionais",
        logicalName: "atos_perfilprofissional",
        entitySetName: "atos_perfilprofissionals"
    },
    {
        folderName: "atos_TaxadeComplexidade",
        displayName: "Taxas de Complexidade",
        logicalName: "atos_taxadecomplexidade",
        entitySetName: "atos_taxadecomplexidades"
    },
    {
        folderName: "atos_Feriado",
        displayName: "Feriados",
        logicalName: "atos_feriado",
        entitySetName: "atos_feriados"
    },
    {
        folderName: "atos_ItemdeCronograma",
        displayName: "Item de Cronogramas",
        logicalName: "atos_itemdecronograma",
        entitySetName: "atos_itemdecronogramas"
    }
];

function decodeXmlEntities(str) {
    return String(str || "")
        .replace(/&quot;/g, "\"")
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}

function encodeXmlText(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function parseEntityXml(entityXmlPath) {
    const xml = fs.readFileSync(entityXmlPath, "utf8");

    const entitySetMatch = xml.match(/<EntitySetName>([^<]+)<\/EntitySetName>/);
    const entitySetName = entitySetMatch ? entitySetMatch[1].trim() : null;

    const coll1046 = xml.match(/<LocalizedCollectionName\s+description="([^"]+)"\s+languagecode="1046"\s*\/>/);
    const coll1033 = xml.match(/<LocalizedCollectionName\s+description="([^"]+)"\s+languagecode="1033"\s*\/>/);
    const collectionDisplayName = decodeXmlEntities((coll1046 && coll1046[1]) || (coll1033 && coll1033[1]) || "");

    const nameMapping = {};
    const attrBlocks = xml.match(/<attribute\s+PhysicalName="[^"]+">[\s\S]*?<\/attribute>/g) || [];
    for (const block of attrBlocks) {
        const logicalMatch = block.match(/<LogicalName>([^<]+)<\/LogicalName>/);
        if (!logicalMatch) continue;
        const logicalAttr = logicalMatch[1].trim();

        // Remove inner <optionset> block before reading attribute-level <displaynames>
        const attrWithoutOptionSet = block.replace(/<optionset[\s\S]*?<\/optionset>/g, "");
        const disp1046 = attrWithoutOptionSet.match(/<displayname\s+description="([^"]+)"\s+languagecode="1046"\s*\/>/);
        const disp1033 = attrWithoutOptionSet.match(/<displayname\s+description="([^"]+)"\s+languagecode="1033"\s*\/>/);
        const label = decodeXmlEntities((disp1046 && disp1046[1]) || (disp1033 && disp1033[1]) || logicalAttr);
        nameMapping[logicalAttr] = label;
    }

    return {
        entitySetName,
        collectionDisplayName,
        nameMapping
    };
}

function parseOneToManyRelationships(relationshipsDir, collectionByLogical) {
    const byReferencedEntity = {};
    if (!fs.existsSync(relationshipsDir)) return byReferencedEntity;

    for (const file of fs.readdirSync(relationshipsDir).filter((f) => f.endsWith(".xml"))) {
        const xml = fs.readFileSync(path.join(relationshipsDir, file), "utf8");
        const relBlocks = xml.match(/<EntityRelationship\s+Name="[^"]+">[\s\S]*?<\/EntityRelationship>/g) || [];
        for (const rel of relBlocks) {
            const nameMatch = rel.match(/<EntityRelationship\s+Name="([^"]+)">/);
            const typeMatch = rel.match(/<EntityRelationshipType>([^<]+)<\/EntityRelationshipType>/);
            const refEntityMatch = rel.match(/<ReferencedEntityName>([^<]+)<\/ReferencedEntityName>/);
            const referencingMatch = rel.match(/<ReferencingEntityName>([^<]+)<\/ReferencingEntityName>/);
            if (!nameMatch || !typeMatch || typeMatch[1].trim() !== "OneToMany" || !refEntityMatch || !referencingMatch) {
                continue;
            }
            const relName = nameMatch[1].trim();
            const referencedLogical = refEntityMatch[1].trim().toLowerCase();
            const referencingLogical = referencingMatch[1].trim().toLowerCase();
            const referencingCollectionLabel = collectionByLogical[referencingLogical];
            if (!referencingCollectionLabel) continue;
            if (!byReferencedEntity[referencedLogical]) {
                byReferencedEntity[referencedLogical] = {};
            }
            byReferencedEntity[referencedLogical][relName] = referencingCollectionLabel;
        }
    }
    return byReferencedEntity;
}

function sortObjectKeys(obj) {
    const sorted = {};
    for (const key of Object.keys(obj).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
        sorted[key] = obj[key];
    }
    return sorted;
}

function buildMetaXml(databaseReferencesJson, cdsDependenciesJson) {
    return [
        "<?xml version=\"1.0\" encoding=\"utf-8\"?>",
        "<CanvasApp xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">",
        "  <Name>atos_fitgapnativo_b8f42</Name>",
        "  <AppVersion>2026-12-24T21:00:00Z</AppVersion>",
        "  <Status>Ready</Status>",
        "  <CreatedByClientVersion>3.26112.12.0</CreatedByClientVersion>",
        "  <MinClientVersion>3.26112.12.0</MinClientVersion>",
        "  <Tags>{\"primaryDeviceWidth\":\"1366\",\"primaryDeviceHeight\":\"768\",\"supportsPortrait\":\"true\",\"supportsLandscape\":\"true\",\"primaryFormFactor\":\"Tablet\",\"showStatusBar\":\"false\",\"publisherVersion\":\"3.26112.12\",\"minimumRequiredApiVersion\":\"2.2.0\",\"hasComponent\":\"false\",\"hasUnlockedComponent\":\"false\",\"isUnifiedRootApp\":\"false\",\"m365CopilotSettingValue\":\"0\",\"coauthoringEnabled\":\"true\",\"multipleWritersEnabled\":\"true\",\"acceptedCoauthoringTerms\":\"true\"}</Tags>",
        "  <IsCdsUpgraded>0</IsCdsUpgraded>",
        "  <GalleryItemId xsi:nil=\"true\"></GalleryItemId>",
        "  <BackgroundColor>RGBA(18,4,42,1)</BackgroundColor>",
        "  <DisplayName>Dynamics FitGap Studio — Nativo</DisplayName>",
        "  <Description>Aplicativo Canvas 100% nativo conectado diretamente às 8 tabelas atos_* do Microsoft Dataverse para estimativas Fit-Gap, equipe por RQ, parâmetros ARC/AD/PM, propostas, cronograma Gantt, fluxo comercial e busca natural.</Description>",
        "  <CommitMessage>Pacote semente nativo conectado às 8 tabelas Dataverse.</CommitMessage>",
        "  <Publisher xsi:nil=\"true\"></Publisher>",
        "  <AuthorizationReferences>[]</AuthorizationReferences>",
        "  <ConnectionReferences>{}</ConnectionReferences>",
        `  <DatabaseReferences>${encodeXmlText(databaseReferencesJson)}</DatabaseReferences>`,
        "  <AppComponents>[]</AppComponents>",
        "  <AppComponentDependencies>[]</AppComponentDependencies>",
        "  <CanConsumeAppPass>1</CanConsumeAppPass>",
        "  <CanvasAppType>0</CanvasAppType>",
        "  <BypassConsent>0</BypassConsent>",
        "  <AdminControlBypassConsent>0</AdminControlBypassConsent>",
        "  <EmbeddedApp xsi:nil=\"true\"></EmbeddedApp>",
        "  <IntroducedVersion>2.2.0</IntroducedVersion>",
        `  <CdsDependencies>${encodeXmlText(cdsDependenciesJson)}</CdsDependencies>`,
        "  <IsCustomizable>1</IsCustomizable>",
        "  <BackgroundImageUri>/CanvasApps/atos_fitgapnativo_b8f42_BackgroundImageUri</BackgroundImageUri>",
        "  <DocumentUri>/CanvasApps/atos_fitgapnativo_b8f42_DocumentUri.msapp</DocumentUri>",
        "  <AdditionalUris>",
        "    <AdditionalUri>/CanvasApps/atos_fitgapnativo_b8f42_AdditionalUris0_identity.json</AdditionalUri>",
        "  </AdditionalUris>",
        "</CanvasApp>",
        ""
    ].join("\r\n");
}

function generateNativeDataSources(options = {}) {
    const powerPlatformDir = options.powerPlatformDir || DEFAULT_POWER_PLATFORM_DIR;
    const solutionSrcDir = path.join(powerPlatformDir, "DynamicsFitGapStudio", "src");
    const entitiesDir = path.join(solutionSrcDir, "Entities");
    const relationshipsDir = path.join(solutionSrcDir, "Other", "Relationships");
    const nativeSrcDir = path.join(powerPlatformDir, "CanvasAppNativeSrc");
    const dataSourcesDir = path.join(nativeSrcDir, "DataSources");
    const connectionsDir = path.join(nativeSrcDir, "Connections");
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const metaXmlPath = path.join(solutionSrcDir, "CanvasApps", "atos_fitgapnativo_b8f42.meta.xml");

    fs.mkdirSync(dataSourcesDir, { recursive: true });
    fs.mkdirSync(connectionsDir, { recursive: true });

    const collectionByLogical = Object.fromEntries(
        TABLE_SPECS.map((t) => [t.logicalName, t.displayName])
    );
    const relsByEntity = parseOneToManyRelationships(relationshipsDir, collectionByLogical);

    const dbRefDataSources = {};
    const generatedTables = [];

    for (const spec of TABLE_SPECS) {
        const entityXmlPath = path.join(entitiesDir, spec.folderName, "Entity.xml");
        const parsed = parseEntityXml(entityXmlPath);
        const entitySetName = parsed.entitySetName || spec.entitySetName;
        const displayName = parsed.collectionDisplayName || spec.displayName;

        const combinedMapping = sortObjectKeys({
            ...parsed.nameMapping,
            ...(relsByEntity[spec.logicalName] || {})
        });

        const dsEntry = {
            CdsFCBContext: "{\"FileType\":true,\"ImageExternalStorage\":true}",
            DatasetName: "default.cds",
            EntitySetName: entitySetName,
            IsSampleData: false,
            IsWritable: true,
            LogicalName: spec.logicalName,
            MaxGetRowsCount: 500,
            Name: displayName,
            NativeCDSDataSourceInfoNameMapping: combinedMapping,
            PreferredName: displayName,
            Type: "NativeCDSDataSourceInfo"
        };

        const dsFilePath = path.join(dataSourcesDir, `${displayName}.json`);
        fs.writeFileSync(dsFilePath, JSON.stringify([dsEntry], null, 2) + "\n", "utf8");

        dbRefDataSources[displayName] = {
            entitySetName,
            logicalName: spec.logicalName
        };

        generatedTables.push({
            displayName,
            logicalName: spec.logicalName,
            entitySetName,
            mappedColumnsCount: Object.keys(combinedMapping).length,
            filePath: dsFilePath
        });
    }

    const defaultCdsRef = {
        databaseDetails: {
            referenceType: "Environmental",
            environmentName: "default.cds"
        },
        dataSources: dbRefDataSources
    };

    // Write Connections/default.cds.json so pac canvas pack serializes LocalDatabaseReferences into Properties.json inside the .msapp
    fs.writeFileSync(
        path.join(connectionsDir, "default.cds.json"),
        JSON.stringify(defaultCdsRef, null, 2) + "\n",
        "utf8"
    );

    const databaseReferencesObj = {
        "default.cds": defaultCdsRef
    };
    const databaseReferencesJson = JSON.stringify(databaseReferencesObj);
    const cdsDependenciesJson = JSON.stringify({ cdsdependencies: [] });

    if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        manifest.Properties = manifest.Properties || {};
        manifest.Properties.LocalDatabaseReferences = databaseReferencesJson;
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    }

    fs.mkdirSync(path.dirname(metaXmlPath), { recursive: true });
    if (fs.existsSync(metaXmlPath)) {
        const existingMetaXml = fs.readFileSync(metaXmlPath, "utf8");
        const hasDbRefs = /<DatabaseReferences>[\s\S]*?<\/DatabaseReferences>/.test(existingMetaXml);
        const hasCdsDeps = /<CdsDependencies>[\s\S]*?<\/CdsDependencies>/.test(existingMetaXml);
        if (hasDbRefs && hasCdsDeps) {
            const updatedMetaXml = existingMetaXml
                .replace(
                    /<DatabaseReferences>[\s\S]*?<\/DatabaseReferences>/,
                    () => `<DatabaseReferences>${encodeXmlText(databaseReferencesJson)}</DatabaseReferences>`
                )
                .replace(
                    /<CdsDependencies>[\s\S]*?<\/CdsDependencies>/,
                    () => `<CdsDependencies>${encodeXmlText(cdsDependenciesJson)}</CdsDependencies>`
                );
            if (updatedMetaXml !== existingMetaXml) {
                fs.writeFileSync(metaXmlPath, updatedMetaXml, "utf8");
            }
        } else {
            fs.writeFileSync(metaXmlPath, buildMetaXml(databaseReferencesJson, cdsDependenciesJson), "utf8");
        }
    } else {
        fs.writeFileSync(metaXmlPath, buildMetaXml(databaseReferencesJson, cdsDependenciesJson), "utf8");
    }

    return {
        tables: generatedTables,
        databaseReferences: databaseReferencesObj,
        cdsDependencies: { cdsdependencies: [] }
    };
}

if (require.main === module) {
    const result = generateNativeDataSources();
    console.log(
        `[generate-native-datasources] Generated ${result.tables.length} NativeCDSDataSourceInfo descriptors in CanvasAppNativeSrc/DataSources.`
    );
}

module.exports = {
    TABLE_SPECS,
    generateNativeDataSources
};
