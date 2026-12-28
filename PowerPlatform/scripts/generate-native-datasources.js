#!/usr/bin/env node
"use strict";

/**
 * Gatekeeper de Metadados Dataverse para o Canvas App 100% Nativo (atos_fitgapnativo_b8f42).
 *
 * Lê os 12 diretórios Entities/* (Entity.xml, SavedQueries/*.xml, FormXml/**\/*.xml)
 * e relacionamentos 1:N/N:1 em Other/Relationships/*.xml de DynamicsFitGapStudio/src,
 * gerando de forma 100% determinística:
 *   - PowerPlatform/CanvasAppNativeSrc/DataSources/<PreferredName>.json
 *     (NativeCDSDataSourceInfo desambiguado + ViewInfo + OptionSetInfo)
 *   - PowerPlatform/CanvasAppNativeSrc/pkgs/TableDefinitions/<PreferredName>.json
 *     (EntityMetadata completo com Attributes, Targets de Lookups, ManyToOne/OneToManyRelationships,
 *      Views, DefaultPublicView, Forms e OptionSets)
 *   - PowerPlatform/CanvasAppNativeSrc/Other/References/QualifiedValues.json
 *   - PowerPlatform/CanvasAppNativeSrc/Entropy/Entropy.json
 *   - PowerPlatform/CanvasAppNativeSrc/Connections/default.cds.json
 *   - LocalDatabaseReferences em PowerPlatform/CanvasAppNativeSrc/CanvasManifest.json
 *   - <DatabaseReferences> e <CdsDependencies> em atos_fitgapnativo_b8f42.meta.xml
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_POWER_PLATFORM_DIR = path.resolve(__dirname, "..");
const ODATA_BASE_URL = "https://labce.crm2.dynamics.com/api/data/v9.0/$metadata";
const CUSTOM_ENTITY_ICON_URL = "https://labce.crm2.dynamics.com/_imgs/ico_16_customEntity.gif";
const MIN_APP_VERSION = "2026-12-28T22:35:00Z";

function formatHeaderLastSavedUtc(isoStr) {
    const m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
    if (!m) return "12/28/2026 14:40:00";
    return `${m[2]}/${m[3]}/${m[1]} ${m[4]}:${m[5]}:${m[6]}`;
}
const STUDIO_CLIENT_VERSION = "3.26121.9.0";

const TABLE_SPECS = [
    {
        folderName: "atos_Projeto",
        displayName: "Projetos",
        logicalName: "atos_projeto",
        entitySetName: "atos_projetos",
        metadataId: "900c5ad0-82bb-41bb-8e4d-8af34649f7ef",
        objectTypeCode: 12047
    },
    {
        folderName: "atos_Requisito",
        displayName: "Requisitos",
        logicalName: "atos_requisito",
        entitySetName: "atos_requisitos",
        metadataId: "c845bec6-26af-4af9-805a-318175e6e1cc",
        objectTypeCode: 12049
    },
    {
        folderName: "atos_fitgapitem",
        displayName: "FitGap Items",
        logicalName: "atos_fitgapitem",
        entitySetName: "atos_fitgapitems",
        metadataId: "d0a6109e-195e-f111-a825-002248e123b4",
        objectTypeCode: 11649
    },
    {
        folderName: "atos_EstimativadeAtividade",
        displayName: "Estimativas de Atividade",
        logicalName: "atos_estimativadeatividade",
        entitySetName: "atos_estimativadeatividades",
        metadataId: "d17c4d66-7f27-45d7-a04c-f6b5e1b81254",
        objectTypeCode: 12050
    },
    {
        folderName: "atos_PerfilProfissional",
        displayName: "Perfis Profissionais",
        logicalName: "atos_perfilprofissional",
        entitySetName: "atos_perfilprofissionals",
        metadataId: "f818a94b-9f78-469b-9e9f-471ecbfec002",
        objectTypeCode: 12048
    },
    {
        folderName: "atos_TaxadeComplexidade",
        displayName: "Taxas de Complexidade",
        logicalName: "atos_taxadecomplexidade",
        entitySetName: "atos_taxadecomplexidades",
        metadataId: "c7e4afbf-505d-f111-a825-7ced8da7fa4f",
        objectTypeCode: 11588
    },
    {
        folderName: "atos_Feriado",
        displayName: "Feriados",
        logicalName: "atos_feriado",
        entitySetName: "atos_feriados",
        metadataId: "62eb90c6-81b8-4865-88a7-ff54c55a21d4",
        objectTypeCode: 12070
    },
    {
        folderName: "atos_ItemdeCronograma",
        displayName: "Item de Cronogramas",
        logicalName: "atos_itemdecronograma",
        entitySetName: "atos_itemdecronogramas",
        metadataId: "4f59c347-505d-f111-a825-7ced8da7fa4f",
        objectTypeCode: 11563
    },
    {
        folderName: "atos_UsuarioFitGap",
        displayName: "Usuários FitGap",
        logicalName: "atos_usuariofitgap",
        entitySetName: "atos_usuariofitgaps",
        metadataId: "379844c1-56d2-4b8a-b696-022555c2b473",
        objectTypeCode: 12076
    },
    {
        folderName: "atos_ParametroFitGap",
        displayName: "Parâmetros FitGap",
        logicalName: "atos_parametrofitgap",
        entitySetName: "atos_parametrofitgaps",
        metadataId: "becd1d2d-608e-433e-a96a-af72c7d49194",
        objectTypeCode: 12075
    },
    {
        folderName: "atos_AnexoOrcamento",
        displayName: "Anexos do Orçamento",
        logicalName: "atos_anexoorcamento",
        entitySetName: "atos_anexoorcamentos",
        metadataId: "bdf9f40e-5e02-45f2-9625-fceafbad75d5",
        objectTypeCode: 12073
    },
    {
        folderName: "atos_NotificacaoFitGap",
        displayName: "Notificações FitGap",
        logicalName: "atos_notificacaofitgap",
        entitySetName: "atos_notificacaofitgaps",
        metadataId: "94223f9b-b882-4b4e-9c99-ba8d4b9500c2",
        objectTypeCode: 12074
    },
    {
        folderName: "atos_AlocacaoNominal",
        displayName: "Alocações Nominais",
        logicalName: "atos_alocacaonominal",
        entitySetName: "atos_alocacaonominals",
        metadataId: "cf5f3dbb-8348-4128-823e-a806340f5b24",
        objectTypeCode: 12077
    },
    {
        folderName: "atos_FeriasAusencia",
        displayName: "Férias e Ausências",
        logicalName: "atos_feriasausencia",
        entitySetName: "atos_feriasausencias",
        metadataId: "745c6649-f529-401b-87bd-9950014c13aa",
        objectTypeCode: 12078
    }
];

const SYSTEM_PRIMARY_IDS = {
    systemuser: "systemuserid",
    team: "teamid",
    businessunit: "businessunitid",
    organization: "organizationid",
    transactioncurrency: "transactioncurrencyid",
    owner: "ownerid"
};

const FALLBACK_LOOKUP_TARGETS = {
    ownerid: ["systemuser", "team"],
    createdby: ["systemuser"],
    modifiedby: ["systemuser"],
    createdonbehalfby: ["systemuser"],
    modifiedonbehalfby: ["systemuser"],
    owninguser: ["systemuser"],
    owningteam: ["team"],
    owningbusinessunit: ["businessunit"],
    organizationid: ["organization"],
    transactioncurrencyid: ["transactioncurrency"],
    atos_projeto: ["atos_projeto"],
    atos_requisito: ["atos_requisito"],
    atos_perfilprofissional: ["atos_perfilprofissional"],
    atos_estimativadeatividade: ["atos_estimativadeatividade"],
    atos_usuario: ["atos_usuariofitgap"],
    atos_usuariofitgap: ["atos_usuariofitgap"]
};

const FORM_SUBFOLDER_TYPES = [
    { dir: "main", type: 2 },
    { dir: "quick", type: 6 },
    { dir: "card", type: 11 }
];

const ALL_SCREEN_NAMES = [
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

const FIXED_SCREEN_CONTROL_IDS = {
    ScrPortfolio: 4,
    ScrOverview: 5,
    ScrFitGap: 6,
    ScrTeam: 7,
    ScrSettings: 8,
    ScrProposals: 9,
    ScrSchedule: 10,
    ScrLifecycle: 11,
    ScrNaturalSearch: 12,
    ScrLogin: 13,
    ScrAdminUsers: 14,
    ScrCapacityKpis: 15,
    ScrDeliveryExec: 16
};

const SCREEN_IDENTITY_GUIDS = {
    ScrLogin: "1f52c39d-86e8-47cd-a4bf-189355d6a72c",
    ScrPortfolio: "e6c93a04-9d5f-4e34-9b27-8f0a6c4d1e93",
    ScrOverview: "f7da4b15-0e60-4f45-ac38-901b7d5e2fa4",
    ScrFitGap: "a8eb5c26-1f71-4056-bd49-a12c8e6f30b5",
    ScrTeam: "b9fc6d37-2082-4167-8e5a-b23d9f7041c6",
    ScrSettings: "ca0d7e48-3193-4278-9f6b-c34e008152d7",
    ScrProposals: "db1e8f59-42a4-4389-a07c-d45f119263e8",
    ScrSchedule: "ec2f906a-53b5-449a-b18d-e56022a374f9",
    ScrLifecycle: "fd30a17b-64c6-45ab-829e-f67133b4850a",
    ScrNaturalSearch: "0e41b28c-75d7-46bc-93af-078244c5961b",
    ScrAdminUsers: "2063d4ae-97f9-48de-b5c0-29a466e7b83d",
    ScrCapacityKpis: "3174e5bf-a80a-49ef-c6d1-3ab577f8494e",
    ScrDeliveryExec: "4285f6c0-b91b-4af0-d7e2-4bc688095a5f"
};

function deterministicGuid(seed) {
    const hex = crypto.createHash("sha1").update(`DynamicsFitGapStudio:${seed}`, "utf8").digest("hex");
    const timeLow = hex.slice(0, 8);
    const timeMid = hex.slice(8, 12);
    const timeHiAndVersion = "5" + hex.slice(13, 16);
    const clkSeqHi = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0");
    const clkSeqLow = hex.slice(18, 20);
    const node = hex.slice(20, 32);
    return `${timeLow}-${timeMid}-${timeHiAndVersion}-${clkSeqHi}${clkSeqLow}-${node}`;
}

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

function sortObjectKeys(obj) {
    const sorted = {};
    for (const key of Object.keys(obj).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
        sorted[key] = obj[key];
    }
    return sorted;
}

function getXmlTag(xml, tagName) {
    const m = xml.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "i"));
    return m ? decodeXmlEntities(m[1].trim()) : null;
}

function parseLocalizedEntries(xml, tagName, seedPrefix) {
    const regex = new RegExp(`<${tagName}\\s+description="([^"]*)"\\s+languagecode="(\\d+)"\\s*/>`, "gi");
    const entries = [];
    for (const m of xml.matchAll(regex)) {
        const label = decodeXmlEntities(m[1]);
        const lang = Number(m[2]);
        entries.push({
            Label: label,
            LanguageCode: lang,
            IsManaged: false,
            MetadataId: deterministicGuid(`${seedPrefix}:lang:${lang}`),
            HasChanged: null
        });
    }
    entries.sort((a, b) => (a.LanguageCode === 1046 ? -1 : b.LanguageCode === 1046 ? 1 : a.LanguageCode - b.LanguageCode));
    const nonEmpty = entries.filter((e) => e.Label !== "");
    if (nonEmpty.length === 0) {
        return {
            LocalizedLabels: [],
            UserLocalizedLabel: null,
            preferredText: ""
        };
    }
    const userLabel = nonEmpty.find((e) => e.LanguageCode === 1046) || nonEmpty.find((e) => e.LanguageCode === 1033) || nonEmpty[0];
    return {
        LocalizedLabels: nonEmpty,
        UserLocalizedLabel: { ...userLabel },
        preferredText: userLabel.Label
    };
}

function buildLabelObject(labelsInfo) {
    return {
        LocalizedLabels: labelsInfo.LocalizedLabels,
        UserLocalizedLabel: labelsInfo.UserLocalizedLabel
    };
}

function buildSingleLabelObject(text, seedPrefix) {
    if (!text) {
        return { LocalizedLabels: [], UserLocalizedLabel: null };
    }
    const item = {
        Label: text,
        LanguageCode: 1046,
        IsManaged: false,
        MetadataId: deterministicGuid(`${seedPrefix}:lang:1046`),
        HasChanged: null
    };
    return {
        LocalizedLabels: [item],
        UserLocalizedLabel: { ...item }
    };
}

function mapRequiredLevel(raw) {
    const val = String(raw || "none").toLowerCase();
    if (val === "systemrequired") return "SystemRequired";
    if (val === "required" || val === "applicationrequired") return "ApplicationRequired";
    if (val === "recommended") return "Recommended";
    return "None";
}

function mapImeMode(raw) {
    const val = String(raw || "auto").toLowerCase();
    if (val === "disabled") return "Disabled";
    if (val === "inactive") return "Inactive";
    if (val === "active") return "Active";
    return "Auto";
}

function parseOptionSetFromAttrBlock(block, entityLogicalName, attrLogicalName, attrDisplayName) {
    const optMatch = block.match(/<optionset\s+Name="([^"]+)">([\s\S]*?)<\/optionset>/i);
    if (!optMatch) return null;

    const optName = optMatch[1].trim();
    const optBody = optMatch[2];
    const optTypeRaw = (getXmlTag(optBody, "OptionSetType") || "picklist").toLowerCase();
    const introducedVersion = getXmlTag(optBody, "IntroducedVersion") || "1.0";
    const isCustomizable = getXmlTag(optBody, "IsCustomizable") !== "0";
    const isGlobal = getXmlTag(optBody, "IsGlobal") === "1";

    const optBodyWithoutItems = optBody
        .replace(/<options>[\s\S]*?<\/options>/gi, "")
        .replace(/<states>[\s\S]*?<\/states>/gi, "")
        .replace(/<statuses>[\s\S]*?<\/statuses>/gi, "");

    const optDisp = parseLocalizedEntries(optBodyWithoutItems, "displayname", `${entityLogicalName}:opt:${optName}:disp`);
    const optDesc = parseLocalizedEntries(optBodyWithoutItems, "Description", `${entityLogicalName}:opt:${optName}:desc`);
    const effectiveOptDisp = optDisp.preferredText
        ? buildLabelObject(optDisp)
        : buildSingleLabelObject(attrDisplayName, `${entityLogicalName}:opt:${optName}:dispfallback`);

    if (optTypeRaw === "state") {
        const states = [];
        const mapping = {};
        for (const sm of optBody.matchAll(/<state\s+([^>]+)>([\s\S]*?)<\/state>/gi)) {
            const attrsStr = sm[1];
            const sBody = sm[2];
            const val = Number(((attrsStr.match(/value="([^"]+)"/i) || [])[1] || "0"));
            const defStatus = Number(((attrsStr.match(/defaultstatus="([^"]+)"/i) || [])[1] || (val === 0 ? "1" : "2")));
            const invName = ((attrsStr.match(/invariantname="([^"]+)"/i) || [])[1] || (val === 0 ? "Active" : "Inactive"));
            const isHidden = ((attrsStr.match(/IsHidden="([^"]+)"/i) || [])[1] || "0") === "1";
            const lbl = parseLocalizedEntries(sBody, "label", `${entityLogicalName}:state:${val}:lbl`);
            const labelText = lbl.preferredText || (val === 0 ? "Ativo" : "Inativo");
            mapping[String(val)] = labelText;
            states.push({
                "@odata.type": "#Microsoft.Dynamics.CRM.StateOptionMetadata",
                Value: val,
                Color: null,
                IsManaged: false,
                ExternalValue: null,
                ParentValues: [],
                Tag: null,
                IsHidden: isHidden,
                MetadataId: null,
                HasChanged: null,
                DefaultStatus: defStatus,
                InvariantName: invName,
                Label: lbl.preferredText ? buildLabelObject(lbl) : buildSingleLabelObject(labelText, `${entityLogicalName}:state:${val}`),
                Description: { LocalizedLabels: [], UserLocalizedLabel: null }
            });
        }
        return {
            kind: "state",
            name: optName,
            optionSetTypeKey: "StateType",
            isBoolean: false,
            isGlobal,
            mapping: sortObjectKeys(mapping),
            optionSetMetadata: {
                MetadataId: deterministicGuid(`${entityLogicalName}:optionset:${optName}`),
                HasChanged: null,
                IsCustomOptionSet: false,
                IsGlobal: isGlobal,
                IsManaged: false,
                Name: optName,
                ExternalTypeName: null,
                OptionSetType: "State",
                IntroducedVersion: introducedVersion,
                ParentOptionSetName: null,
                Description: buildLabelObject(optDesc),
                DisplayName: effectiveOptDisp,
                IsCustomizable: {
                    Value: isCustomizable,
                    CanBeChanged: false,
                    ManagedPropertyLogicalName: "iscustomizable"
                },
                Options: states
            }
        };
    }

    if (optTypeRaw === "status") {
        const statuses = [];
        const mapping = {};
        for (const sm of optBody.matchAll(/<status\s+([^>]+)>([\s\S]*?)<\/status>/gi)) {
            const attrsStr = sm[1];
            const sBody = sm[2];
            const val = Number(((attrsStr.match(/value="([^"]+)"/i) || [])[1] || "1"));
            const stateVal = Number(((attrsStr.match(/state="([^"]+)"/i) || [])[1] || (val === 1 ? "0" : "1")));
            const isHidden = ((attrsStr.match(/IsHidden="([^"]+)"/i) || [])[1] || "0") === "1";
            const lbl = parseLocalizedEntries(sBody, "label", `${entityLogicalName}:status:${val}:lbl`);
            const labelText = lbl.preferredText || (stateVal === 0 ? "Ativo" : "Inativo");
            mapping[String(val)] = labelText;
            statuses.push({
                "@odata.type": "#Microsoft.Dynamics.CRM.StatusOptionMetadata",
                Value: val,
                Color: null,
                IsManaged: false,
                ExternalValue: null,
                ParentValues: [],
                Tag: null,
                IsHidden: isHidden,
                MetadataId: null,
                HasChanged: null,
                State: stateVal,
                TransitionData: null,
                Label: lbl.preferredText ? buildLabelObject(lbl) : buildSingleLabelObject(labelText, `${entityLogicalName}:status:${val}`),
                Description: { LocalizedLabels: [], UserLocalizedLabel: null }
            });
        }
        return {
            kind: "status",
            name: optName,
            optionSetTypeKey: "StatusType",
            isBoolean: false,
            isGlobal,
            mapping: sortObjectKeys(mapping),
            optionSetMetadata: {
                MetadataId: deterministicGuid(`${entityLogicalName}:optionset:${optName}`),
                HasChanged: null,
                IsCustomOptionSet: false,
                IsGlobal: isGlobal,
                IsManaged: false,
                Name: optName,
                ExternalTypeName: null,
                OptionSetType: "Status",
                IntroducedVersion: introducedVersion,
                ParentOptionSetName: null,
                Description: buildLabelObject(optDesc),
                DisplayName: effectiveOptDisp,
                IsCustomizable: {
                    Value: isCustomizable,
                    CanBeChanged: false,
                    ManagedPropertyLogicalName: "iscustomizable"
                },
                Options: statuses
            }
        };
    }

    if (optTypeRaw === "bit" || optTypeRaw === "boolean") {
        const boolOpts = {};
        for (const om of optBody.matchAll(/<option\s+([^>]+)>([\s\S]*?)<\/option>/gi)) {
            const val = Number(((om[1].match(/value="([^"]+)"/i) || [])[1] || "0"));
            const lbl = parseLocalizedEntries(om[2], "label", `${entityLogicalName}:bit:${attrLogicalName}:${val}`);
            boolOpts[val] = lbl.preferredText || (val === 1 ? "Sim" : "Não");
        }
        const falseText = boolOpts[0] || "Não";
        const trueText = boolOpts[1] || "Sim";
        return {
            kind: "boolean",
            name: optName,
            optionSetTypeKey: "BooleanType",
            isBoolean: true,
            isGlobal,
            mapping: { "0": falseText, "1": trueText },
            optionSetMetadata: {
                MetadataId: deterministicGuid(`${entityLogicalName}:optionset:${optName}`),
                HasChanged: null,
                IsCustomOptionSet: attrLogicalName.startsWith("atos_"),
                IsGlobal: isGlobal,
                IsManaged: false,
                Name: optName,
                ExternalTypeName: null,
                OptionSetType: "Boolean",
                IntroducedVersion: introducedVersion,
                Description: buildLabelObject(optDesc),
                DisplayName: effectiveOptDisp,
                IsCustomizable: {
                    Value: isCustomizable,
                    CanBeChanged: true,
                    ManagedPropertyLogicalName: "iscustomizable"
                },
                TrueOption: {
                    Value: 1,
                    Color: null,
                    IsManaged: false,
                    ExternalValue: null,
                    ParentValues: [],
                    Tag: null,
                    IsHidden: false,
                    MetadataId: null,
                    HasChanged: null,
                    Label: buildSingleLabelObject(trueText, `${entityLogicalName}:bit:${attrLogicalName}:true`),
                    Description: { LocalizedLabels: [], UserLocalizedLabel: null }
                },
                FalseOption: {
                    Value: 0,
                    Color: null,
                    IsManaged: false,
                    ExternalValue: null,
                    ParentValues: [],
                    Tag: null,
                    IsHidden: false,
                    MetadataId: null,
                    HasChanged: null,
                    Label: buildSingleLabelObject(falseText, `${entityLogicalName}:bit:${attrLogicalName}:false`),
                    Description: { LocalizedLabels: [], UserLocalizedLabel: null }
                }
            }
        };
    }

    // Standard picklist
    const options = [];
    const mapping = {};
    for (const om of optBody.matchAll(/<option\s+([^>]+)>([\s\S]*?)<\/option>/gi)) {
        const attrsStr = om[1];
        const oBody = om[2];
        const val = Number(((attrsStr.match(/value="([^"]+)"/i) || [])[1] || "0"));
        const isHidden = ((attrsStr.match(/IsHidden="([^"]+)"/i) || [])[1] || "0") === "1";
        const lbl = parseLocalizedEntries(oBody, "label", `${entityLogicalName}:pick:${optName}:${val}`);
        const labelText = lbl.preferredText || String(val);
        mapping[String(val)] = labelText;
        options.push({
            Value: val,
            Color: null,
            IsManaged: false,
            ExternalValue: null,
            ParentValues: [],
            Tag: null,
            IsHidden: isHidden,
            MetadataId: null,
            HasChanged: null,
            Label: lbl.preferredText ? buildLabelObject(lbl) : buildSingleLabelObject(labelText, `${entityLogicalName}:pick:${optName}:${val}`),
            Description: { LocalizedLabels: [], UserLocalizedLabel: null }
        });
    }

    return {
        kind: "picklist",
        name: optName,
        optionSetTypeKey: "PicklistType",
        isBoolean: false,
        isGlobal,
        mapping: sortObjectKeys(mapping),
        optionSetMetadata: {
            MetadataId: deterministicGuid(`${entityLogicalName}:optionset:${optName}`),
            HasChanged: null,
            IsCustomOptionSet: true,
            IsGlobal: isGlobal,
            IsManaged: false,
            Name: optName,
            ExternalTypeName: null,
            OptionSetType: "Picklist",
            IntroducedVersion: introducedVersion,
            ParentOptionSetName: null,
            Description: buildLabelObject(optDesc),
            DisplayName: effectiveOptDisp,
            IsCustomizable: {
                Value: isCustomizable,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "iscustomizable"
            },
            Options: options
        }
    };
}

function parseAllRelationships(relationshipsDir) {
    const all = [];
    if (!fs.existsSync(relationshipsDir)) return all;

    for (const file of fs.readdirSync(relationshipsDir).filter((f) => f.endsWith(".xml")).sort()) {
        const xml = fs.readFileSync(path.join(relationshipsDir, file), "utf8");
        const relBlocks = xml.match(/<EntityRelationship\s+Name="[^"]+">[\s\S]*?<\/EntityRelationship>/g) || [];
        for (const rel of relBlocks) {
            const nameMatch = rel.match(/<EntityRelationship\s+Name="([^"]+)">/);
            const relType = getXmlTag(rel, "EntityRelationshipType");
            const referencedEntityRaw = getXmlTag(rel, "ReferencedEntityName");
            const referencingEntityRaw = getXmlTag(rel, "ReferencingEntityName");
            const referencingAttrRaw = getXmlTag(rel, "ReferencingAttributeName");
            if (!nameMatch || relType !== "OneToMany" || !referencedEntityRaw || !referencingEntityRaw || !referencingAttrRaw) {
                continue;
            }
            const schemaName = nameMatch[1].trim();
            let role1Nav = null;
            let role0Nav = null;
            let navOrder = null;
            let navBehavior = "DoNotDisplay";
            let navGroup = "Details";

            for (const rm of rel.matchAll(/<EntityRelationshipRole>([\s\S]*?)<\/EntityRelationshipRole>/gi)) {
                const rBody = rm[1];
                const roleType = getXmlTag(rBody, "RelationshipRoleType");
                const navProp = getXmlTag(rBody, "NavigationPropertyName");
                if (roleType === "1") {
                    role1Nav = navProp || null;
                    navBehavior = getXmlTag(rBody, "NavPaneDisplayOption") || "UseCollectionName";
                    navGroup = getXmlTag(rBody, "NavPaneArea") || "Details";
                    const ord = getXmlTag(rBody, "NavPaneOrder");
                    navOrder = ord ? Number(ord) : null;
                } else if (roleType === "0") {
                    role0Nav = navProp || null;
                }
            }

            all.push({
                schemaName,
                referencedEntity: referencedEntityRaw.toLowerCase(),
                referencingEntity: referencingEntityRaw.toLowerCase(),
                referencingAttribute: referencingAttrRaw.toLowerCase(),
                referencingNavigationPropertyName: role1Nav || referencingAttrRaw.toLowerCase(),
                referencedNavigationPropertyName: role0Nav || schemaName,
                introducedVersion: getXmlTag(rel, "IntroducedVersion") || "1.0",
                isCustomizable: getXmlTag(rel, "IsCustomizable") !== "0",
                isHierarchical: getXmlTag(rel, "IsHierarchical") === "1",
                isValidForAdvancedFind: getXmlTag(rel, "IsValidForAdvancedFind") !== "0",
                isCustomRelationship: schemaName.startsWith("atos_"),
                navBehavior,
                navGroup,
                navOrder,
                cascadeAssign: getXmlTag(rel, "CascadeAssign") || "NoCascade",
                cascadeDelete: getXmlTag(rel, "CascadeDelete") || "NoCascade",
                cascadeArchive: getXmlTag(rel, "CascadeArchive") || "NoCascade",
                cascadeReparent: getXmlTag(rel, "CascadeReparent") || "NoCascade",
                cascadeShare: getXmlTag(rel, "CascadeShare") || "NoCascade",
                cascadeUnshare: getXmlTag(rel, "CascadeUnshare") || "NoCascade",
                cascadeRollupView: getXmlTag(rel, "CascadeRollupView") || "NoCascade"
            });
        }
    }

    return all;
}

function buildODataRelationshipObject(rel, primaryIdByLogical) {
    const referencedAttr =
        primaryIdByLogical[rel.referencedEntity] ||
        SYSTEM_PRIMARY_IDS[rel.referencedEntity] ||
        `${rel.referencedEntity}id`;

    return {
        MetadataId: deterministicGuid(`rel:${rel.schemaName}`),
        HasChanged: null,
        IsCustomRelationship: rel.isCustomRelationship,
        IsValidForAdvancedFind: rel.isValidForAdvancedFind,
        SchemaName: rel.schemaName,
        SecurityTypes: rel.isCustomRelationship ? "Append" : "None",
        IsManaged: false,
        RelationshipType: "OneToManyRelationship",
        IntroducedVersion: rel.introducedVersion,
        ReferencedAttribute: referencedAttr,
        ReferencedEntity: rel.referencedEntity,
        ReferencingAttribute: rel.referencingAttribute,
        ReferencingEntity: rel.referencingEntity,
        IsHierarchical: rel.isHierarchical,
        EntityKey: null,
        IsRelationshipAttributeDenormalized: false,
        ReferencedEntityNavigationPropertyName: rel.referencedNavigationPropertyName,
        ReferencingEntityNavigationPropertyName: rel.referencingNavigationPropertyName,
        RelationshipBehavior: rel.cascadeDelete === "Cascade" ? 0 : 1,
        IsDenormalizedLookup: null,
        DenormalizedAttributeName: null,
        IsCustomizable: {
            Value: rel.isCustomizable,
            CanBeChanged: true,
            ManagedPropertyLogicalName: "iscustomizable"
        },
        AssociatedMenuConfiguration: {
            Behavior: rel.navBehavior,
            Group: rel.navGroup,
            Order: rel.navOrder,
            IsCustomizable: rel.isCustomizable,
            Icon: null,
            ViewId: "00000000-0000-0000-0000-000000000000",
            AvailableOffline: true,
            MenuId: null,
            QueryApi: null,
            Label: {
                LocalizedLabels: [],
                UserLocalizedLabel: null
            }
        },
        CascadeConfiguration: {
            Assign: rel.cascadeAssign,
            Delete: rel.cascadeDelete,
            Archive: rel.cascadeArchive,
            Merge: "NoCascade",
            Reparent: rel.cascadeReparent,
            Share: rel.cascadeShare,
            Unshare: rel.cascadeUnshare,
            RollupView: rel.cascadeRollupView
        },
        RelationshipAttributes: []
    };
}

function parseSavedQueries(savedQueriesDir) {
    const views = [];
    if (!fs.existsSync(savedQueriesDir)) return views;

    for (const file of fs.readdirSync(savedQueriesDir).filter((f) => f.endsWith(".xml")).sort()) {
        const xml = fs.readFileSync(path.join(savedQueriesDir, file), "utf8");
        const rawId = getXmlTag(xml, "savedqueryid");
        if (!rawId) continue;
        const savedqueryid = rawId.replace(/^[{\s]+|[}\s]+$/g, "").toLowerCase();
        const querytype = Number(getXmlTag(xml, "querytype") || "0");
        const isdefault = getXmlTag(xml, "isdefault") === "1";
        const layoutMatch = xml.match(/<layoutxml>([\s\S]*?)<\/layoutxml>/i);
        const layoutxml = layoutMatch
            ? layoutMatch[1]
                .trim()
                .replace(/>\s+</g, "><")
            : null;
        const locNames = parseLocalizedEntries(xml, "LocalizedName", `sq:${savedqueryid}`);
        const name = locNames.preferredText || savedqueryid;

        views.push({
            savedqueryid,
            name,
            querytype,
            isdefault,
            layoutxml
        });
    }

    views.sort((a, b) => (a.savedqueryid < b.savedqueryid ? -1 : a.savedqueryid > b.savedqueryid ? 1 : 0));
    return views;
}

function parseSystemForms(formXmlDir, entityLogicalName) {
    const forms = [];
    if (!fs.existsSync(formXmlDir)) return forms;

    for (const spec of FORM_SUBFOLDER_TYPES) {
        const subDir = path.join(formXmlDir, spec.dir);
        if (!fs.existsSync(subDir)) continue;
        for (const file of fs.readdirSync(subDir).filter((f) => f.endsWith(".xml")).sort()) {
            const xml = fs.readFileSync(path.join(subDir, file), "utf8");
            const rawId = getXmlTag(xml, "formid");
            if (!rawId) continue;
            const formid = rawId.replace(/^[{\s]+|[}\s]+$/g, "").toLowerCase();
            // Extract LocalizedNames section at the end of systemform
            const locSectionMatch = xml.match(/<LocalizedNames>[\s\S]*?<\/LocalizedNames>/i);
            const locNames = parseLocalizedEntries(
                locSectionMatch ? locSectionMatch[0] : xml,
                "LocalizedName",
                `form:${formid}`
            );
            const name = locNames.preferredText || "Informações";
            forms.push({
                formid,
                name,
                type: spec.type,
                objecttypecode: entityLogicalName
            });
        }
    }

    return forms;
}

function resolveLookupTargets(entityLogicalName, attrLogicalName, attrType, manyToOneRels) {
    if (attrType === "owner" || attrLogicalName === "ownerid") {
        return ["systemuser", "team"];
    }
    const matchingRels = manyToOneRels.filter((r) => r.referencingAttribute === attrLogicalName);
    const targets = [];
    for (const r of matchingRels) {
        if (r.referencedEntity === "owner") {
            for (const t of ["systemuser", "team"]) {
                if (!targets.includes(t)) targets.push(t);
            }
        } else if (!targets.includes(r.referencedEntity)) {
            targets.push(r.referencedEntity);
        }
    }
    if (targets.length === 0 && FALLBACK_LOOKUP_TARGETS[attrLogicalName]) {
        return [...FALLBACK_LOOKUP_TARGETS[attrLogicalName]];
    }
    return targets;
}

function parseEntityFullMetadata(entityXmlPath, spec, manyToOneRels) {
    const xml = fs.readFileSync(entityXmlPath, "utf8");
    const entitySetName = getXmlTag(xml, "EntitySetName") || spec.entitySetName;
    const ownershipRaw = getXmlTag(xml, "OwnershipTypeMask") || "UserOwned";
    const isUserOwned = ownershipRaw.toLowerCase() !== "orgowned" && ownershipRaw.toLowerCase() !== "organizationowned";
    const ownershipType = isUserOwned ? "UserOwned" : "OrganizationOwned";

    // Parse entity-level DisplayCollectionName and Description before <attributes>
    const entityHeaderXml = xml.split(/<attributes>/i)[0] || xml;
    const collLabels = parseLocalizedEntries(entityHeaderXml, "LocalizedCollectionName", `${spec.logicalName}:coll`);
    const descLabels = parseLocalizedEntries(entityHeaderXml, "Description", `${spec.logicalName}:desc`);
    const collectionDisplayName = collLabels.preferredText || spec.displayName;

    const rawNameMapping = {};
    const attributesMetadata = [];
    const booleanOptionSets = [];
    const picklistOptionSets = [];
    const stateOptionSets = [];
    const statusOptionSets = [];
    const dataSourceOptionSetInfos = [];

    let primaryIdAttribute = `${spec.logicalName}id`;
    let primaryNameAttribute = null;

    const attrBlocks = xml.match(/<attribute\s+PhysicalName="[^"]+">[\s\S]*?<\/attribute>/g) || [];
    let colNumber = 1;

    for (const block of attrBlocks) {
        const physMatch = block.match(/<attribute\s+PhysicalName="([^"]+)">/);
        const physicalName = physMatch ? physMatch[1].trim() : "";
        const logicalAttr = (getXmlTag(block, "LogicalName") || physicalName).toLowerCase();
        const xmlType = (getXmlTag(block, "Type") || "nvarchar").toLowerCase();
        const schemaName =
            logicalAttr === "statecode"
                ? "StateCode"
                : logicalAttr === "statuscode"
                    ? "StatusCode"
                    : physicalName || logicalAttr;

        const attrWithoutOptionSet = block.replace(/<optionset[\s\S]*?<\/optionset>/gi, "");
        const dispInfo = parseLocalizedEntries(attrWithoutOptionSet, "displayname", `${spec.logicalName}:attr:${logicalAttr}:disp`);
        const descInfo = parseLocalizedEntries(attrWithoutOptionSet, "Description", `${spec.logicalName}:attr:${logicalAttr}:desc`);
        const displayLabel = dispInfo.preferredText || logicalAttr;

        const displayMask = getXmlTag(attrWithoutOptionSet, "DisplayMask") || "";
        const isPrimaryId = xmlType === "primarykey";
        const isPrimaryName = /\bPrimaryName\b/i.test(displayMask);
        if (isPrimaryId) primaryIdAttribute = logicalAttr;
        if (isPrimaryName) primaryNameAttribute = logicalAttr;

        // OwnerId maps as "_ownerid_value": "Proprietário" in NativeCDSDataSourceInfoNameMapping;
        // Lookup columns map by exact case-sensitive ReferencingEntityNavigationPropertyName (e.g. atos_Projeto, atos_Requisito)
        if (logicalAttr === "ownerid" && isUserOwned) {
            rawNameMapping["_ownerid_value"] = displayLabel || "Proprietário";
        } else if (xmlType === "lookup") {
            const navRel = manyToOneRels.find((r) => r.referencingAttribute === logicalAttr);
            const mappingKey =
                navRel && navRel.referencingNavigationPropertyName
                    ? navRel.referencingNavigationPropertyName
                    : physicalName || logicalAttr;
            rawNameMapping[mappingKey] = displayLabel;
        } else {
            rawNameMapping[logicalAttr] = displayLabel;
        }

        const isCustomAttribute = getXmlTag(attrWithoutOptionSet, "IsCustomField") === "1";
        const isLogicalAttr = getXmlTag(attrWithoutOptionSet, "IsLogical") === "1";
        const isLookupOrOwner = xmlType === "lookup" || xmlType === "owner";
        const isFileAttr = xmlType === "file";
        const isValidForCreate = getXmlTag(attrWithoutOptionSet, "ValidForCreateApi") !== "0";
        const isValidForRead = getXmlTag(attrWithoutOptionSet, "ValidForReadApi") !== "0";
        const isValidForUpdate = getXmlTag(attrWithoutOptionSet, "ValidForUpdateApi") !== "0";
        const isAuditEnabled = getXmlTag(attrWithoutOptionSet, "IsAuditEnabled") === "1";
        const isSecured = getXmlTag(attrWithoutOptionSet, "IsSecured") === "1";
        const isCustomizable = getXmlTag(attrWithoutOptionSet, "IsCustomizable") !== "0";
        const isRenameable = getXmlTag(attrWithoutOptionSet, "IsRenameable") !== "0";
        const isGlobalFilterEnabled = getXmlTag(attrWithoutOptionSet, "IsGlobalFilterEnabled") === "1";
        const isSortableEnabled = getXmlTag(attrWithoutOptionSet, "IsSortableEnabled") === "1";
        const isSearchable = getXmlTag(attrWithoutOptionSet, "IsSearchable") === "1";
        const isFilterable = getXmlTag(attrWithoutOptionSet, "IsFilterable") === "1";
        const isRetrievable = getXmlTag(attrWithoutOptionSet, "IsRetrievable") === "1";
        const introducedVersion = getXmlTag(attrWithoutOptionSet, "IntroducedVersion") || "1.0";
        const reqLevel = mapRequiredLevel(getXmlTag(attrWithoutOptionSet, "RequiredLevel"));
        const imeMode = mapImeMode(getXmlTag(attrWithoutOptionSet, "ImeMode"));
        const isValidForAdvancedFind = /\bValidForAdvancedFind\b/i.test(displayMask);
        const isValidForForm = /\bValidForForm\b/i.test(displayMask);
        const isValidForGrid = /\bValidForGrid\b/i.test(displayMask);
        const isRequiredForForm = /\bRequiredForForm\b/i.test(displayMask);

        const attrMetaId = deterministicGuid(`${spec.logicalName}:attr:${logicalAttr}`);
        const baseAttr = {
            MetadataId: attrMetaId,
            HasChanged: null,
            AttributeOf: null,
            ColumnNumber: colNumber++,
            DeprecatedVersion: null,
            IntroducedVersion: introducedVersion,
            EntityLogicalName: spec.logicalName,
            IsCustomAttribute: isCustomAttribute,
            IsPrimaryId: isPrimaryId,
            IsValidODataAttribute: true,
            IsPrimaryName: isPrimaryName,
            IsValidForCreate: isValidForCreate,
            IsValidForRead: isValidForRead,
            IsValidForUpdate: isValidForUpdate,
            CanBeSecuredForRead: isCustomAttribute,
            CanBeSecuredForCreate: isCustomAttribute,
            CanBeSecuredForUpdate: isCustomAttribute,
            IsSecured: isSecured,
            IsRetrievable: isValidForRead && !isLookupOrOwner && !isFileAttr && !isLogicalAttr,
            IsFilterable: isValidForRead && xmlType !== "ntext" && !isFileAttr && !isLogicalAttr,
            IsSearchable: (isSearchable || isPrimaryName || (isValidForRead && xmlType === "nvarchar")) && !isFileAttr,
            IsManaged: false,
            LinkedAttributeId: null,
            LogicalName: logicalAttr,
            IsValidForForm: isValidForForm,
            IsRequiredForForm: isRequiredForForm,
            IsValidForGrid: isValidForGrid,
            SchemaName: schemaName,
            ExternalName: null,
            IsLogical: isLogicalAttr,
            IsDataSourceSecret: false,
            InheritsFrom: null,
            CreatedOn: "1900-01-01T00:00:00Z",
            ModifiedOn: "1900-01-01T00:00:00Z",
            SourceType: 0,
            AutoNumberFormat: getXmlTag(attrWithoutOptionSet, "AutoNumberFormat") || "",
            Description: buildLabelObject(descInfo),
            DisplayName: dispInfo.preferredText
                ? buildLabelObject(dispInfo)
                : buildSingleLabelObject(displayLabel, `${spec.logicalName}:attr:${logicalAttr}:dispfallback`),
            IsAuditEnabled: {
                Value: isAuditEnabled,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "canmodifyauditsettings"
            },
            IsGlobalFilterEnabled: {
                Value: isGlobalFilterEnabled,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "canmodifyglobalfiltersettings"
            },
            IsSortableEnabled: {
                Value: isValidForRead && xmlType !== "ntext" && !isLookupOrOwner && !isFileAttr && !isLogicalAttr,
                CanBeChanged: !isFileAttr,
                ManagedPropertyLogicalName: "canmodifyissortablesettings"
            },
            IsCustomizable: {
                Value: isCustomizable,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "iscustomizable"
            },
            IsRenameable: {
                Value: isRenameable,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "isrenameable"
            },
            IsValidForAdvancedFind: {
                Value: isValidForAdvancedFind,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "canmodifysearchsettings"
            },
            RequiredLevel: {
                Value: reqLevel,
                CanBeChanged: !isPrimaryId,
                ManagedPropertyLogicalName: "canmodifyrequirementlevelsettings"
            },
            CanModifyAdditionalSettings: {
                Value: true,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "canmodifyadditionalsettings"
            },
            Settings: []
        };

        let typedAttr;
        if (xmlType === "primarykey") {
            typedAttr = {
                ...baseAttr,
                SourceType: null,
                AttributeType: "Uniqueidentifier",
                AttributeTypeName: { Value: "UniqueidentifierType" }
            };
        } else if (xmlType === "nvarchar") {
            const maxLen = Number(getXmlTag(attrWithoutOptionSet, "MaxLength") || "100");
            const dbLen = Number(getXmlTag(attrWithoutOptionSet, "Length") || String(maxLen * 2));
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.StringAttributeMetadata",
                ...baseAttr,
                AttributeType: "String",
                AttributeTypeName: { Value: "StringType" },
                Format: "Text",
                FormatName: { Value: "Text" },
                ImeMode: imeMode,
                MaxLength: maxLen,
                DatabaseLength: dbLen,
                YomiOf: null,
                IsLocalizable: false,
                FormulaDefinition: null,
                SourceTypeMask: 0
            };
        } else if (xmlType === "ntext") {
            const maxLen = Number(getXmlTag(attrWithoutOptionSet, "MaxLength") || "1048576");
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.MemoAttributeMetadata",
                ...baseAttr,
                SourceType: null,
                AttributeType: "Memo",
                AttributeTypeName: { Value: "MemoType" },
                Format: "TextArea",
                FormatName: { Value: "TextArea" },
                ImeMode: imeMode,
                MaxLength: maxLen,
                IsLocalizable: false
            };
        } else if (xmlType === "file") {
            const maxSizeKb = Number(getXmlTag(attrWithoutOptionSet, "MaxSizeInKB") || "32768");
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.FileAttributeMetadata",
                ...baseAttr,
                SourceType: null,
                IsValidForUpdate: true,
                AttributeType: "Virtual",
                AttributeTypeName: { Value: "FileType" },
                MaxSizeInKB: maxSizeKb
            };
        } else if (xmlType === "decimal") {
            const minVal = Number(getXmlTag(attrWithoutOptionSet, "MinValue") || "-100000000000");
            const maxVal = Number(getXmlTag(attrWithoutOptionSet, "MaxValue") || "100000000000");
            const precision = Number(getXmlTag(attrWithoutOptionSet, "Accuracy") || "2");
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.DecimalAttributeMetadata",
                ...baseAttr,
                AttributeType: "Decimal",
                AttributeTypeName: { Value: "DecimalType" },
                MinValue: minVal,
                MaxValue: maxVal,
                Precision: precision,
                ImeMode: imeMode,
                FormulaDefinition: null,
                SourceTypeMask: 0
            };
        } else if (xmlType === "money") {
            const minVal = Number(getXmlTag(attrWithoutOptionSet, "MinValue") || "-922337203685477");
            const maxVal = Number(getXmlTag(attrWithoutOptionSet, "MaxValue") || "922337203685477");
            const precision = Number(getXmlTag(attrWithoutOptionSet, "Accuracy") || "2");
            const precisionSource = Number(getXmlTag(attrWithoutOptionSet, "AccuracySource") || "2");
            const calcOf = getXmlTag(attrWithoutOptionSet, "CalculationOf");
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.MoneyAttributeMetadata",
                ...baseAttr,
                AttributeType: "Money",
                AttributeTypeName: { Value: "MoneyType" },
                MinValue: minVal,
                MaxValue: maxVal,
                Precision: precision,
                PrecisionSource: precisionSource,
                ImeMode: imeMode,
                CalculationOf: calcOf ? calcOf.toLowerCase() : null,
                FormulaDefinition: null,
                SourceTypeMask: 0,
                IsBaseCurrency: Boolean(calcOf) || logicalAttr.endsWith("_base")
            };
        } else if (xmlType === "int") {
            const minVal = Number(getXmlTag(attrWithoutOptionSet, "MinValue") || "-2147483648");
            const maxVal = Number(getXmlTag(attrWithoutOptionSet, "MaxValue") || "2147483647");
            const rawFmt = (getXmlTag(attrWithoutOptionSet, "Format") || "none").toLowerCase();
            const intFmt = rawFmt === "timezone" ? "TimeZone" : rawFmt === "duration" ? "Duration" : "None";
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.IntegerAttributeMetadata",
                ...baseAttr,
                AttributeType: "Integer",
                AttributeTypeName: { Value: "IntegerType" },
                Format: intFmt,
                MinValue: minVal,
                MaxValue: maxVal,
                FormulaDefinition: null,
                SourceTypeMask: 0
            };
        } else if (xmlType === "datetime") {
            const rawFmt = (getXmlTag(attrWithoutOptionSet, "Format") || "datetime").toLowerCase();
            const dtFmt = rawFmt === "date" ? "DateOnly" : "DateAndTime";
            const behaviorCode = getXmlTag(attrWithoutOptionSet, "Behavior") || "1";
            const dtBehavior =
                behaviorCode === "2"
                    ? "DateOnly"
                    : behaviorCode === "3"
                        ? "TimeZoneIndependent"
                        : "UserLocal";
            const canChangeDt = getXmlTag(attrWithoutOptionSet, "CanChangeDateTimeBehavior") !== "0";
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.DateTimeAttributeMetadata",
                ...baseAttr,
                AttributeType: "DateTime",
                AttributeTypeName: { Value: "DateTimeType" },
                MinSupportedValue: "1753-01-01T00:00:00Z",
                MaxSupportedValue: "9999-12-30T23:59:59Z",
                Format: dtFmt,
                ImeMode: imeMode,
                SourceTypeMask: 0,
                FormulaDefinition: null,
                DateTimeBehavior: { Value: dtBehavior },
                CanChangeDateTimeBehavior: {
                    Value: canChangeDt,
                    CanBeChanged: true,
                    ManagedPropertyLogicalName: "canmodifybehavior"
                }
            };
        } else if (xmlType === "lookup" || xmlType === "owner") {
            const isOwner = xmlType === "owner" || logicalAttr === "ownerid";
            const targets = resolveLookupTargets(spec.logicalName, logicalAttr, xmlType, manyToOneRels);
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.LookupAttributeMetadata",
                ...baseAttr,
                SourceType: null,
                AttributeType: isOwner ? "Owner" : "Lookup",
                AttributeTypeName: { Value: isOwner ? "OwnerType" : "LookupType" },
                Targets: targets,
                Format: "None"
            };
        } else if (xmlType === "picklist" || xmlType === "state" || xmlType === "status" || xmlType === "bit") {
            const parsedOpt = parseOptionSetFromAttrBlock(block, spec.logicalName, logicalAttr, displayLabel);
            if (parsedOpt) {
                const optionSetWrapper = {
                    MetadataId: attrMetaId,
                    LogicalName: logicalAttr,
                    SchemaName: schemaName,
                    DisplayName: baseAttr.DisplayName,
                    OptionSet: parsedOpt.optionSetMetadata
                };
                if (parsedOpt.kind === "state") stateOptionSets.push(optionSetWrapper);
                else if (parsedOpt.kind === "status") statusOptionSets.push(optionSetWrapper);
                else if (parsedOpt.kind === "boolean") booleanOptionSets.push(optionSetWrapper);
                else picklistOptionSets.push(optionSetWrapper);

                dataSourceOptionSetInfos.push({
                    DisplayName: `${displayLabel} (${collectionDisplayName})`,
                    Name: parsedOpt.name,
                    OptionSetInfoNameMapping: parsedOpt.mapping,
                    OptionSetIsBooleanValued: parsedOpt.isBoolean,
                    OptionSetIsGlobal: parsedOpt.isGlobal,
                    OptionSetReference: {
                        OptionSetReferenceItem0: {
                            OptionSetReferenceColumnName: logicalAttr,
                            OptionSetReferenceEntityName: collectionDisplayName
                        }
                    },
                    OptionSetTypeKey: parsedOpt.optionSetTypeKey,
                    RelatedColumnInvariantName: logicalAttr,
                    RelatedEntityName: collectionDisplayName,
                    Type: "OptionSetInfo"
                });
            }

            if (xmlType === "state") {
                typedAttr = {
                    "@odata.type": "#Microsoft.Dynamics.CRM.StateAttributeMetadata",
                    ...baseAttr,
                    SourceType: null,
                    AttributeType: "State",
                    AttributeTypeName: { Value: "StateType" },
                    DefaultFormValue: 0
                };
            } else if (xmlType === "status") {
                typedAttr = {
                    "@odata.type": "#Microsoft.Dynamics.CRM.StatusAttributeMetadata",
                    ...baseAttr,
                    SourceType: null,
                    AttributeType: "Status",
                    AttributeTypeName: { Value: "StatusType" },
                    DefaultFormValue: -1
                };
            } else if (xmlType === "bit") {
                typedAttr = {
                    "@odata.type": "#Microsoft.Dynamics.CRM.BooleanAttributeMetadata",
                    ...baseAttr,
                    AttributeType: "Boolean",
                    AttributeTypeName: { Value: "BooleanType" },
                    DefaultValue: false,
                    FormulaDefinition: null,
                    SourceTypeMask: 0
                };
            } else {
                const appDefault = Number(getXmlTag(attrWithoutOptionSet, "AppDefaultValue") || "-1");
                typedAttr = {
                    "@odata.type": "#Microsoft.Dynamics.CRM.PicklistAttributeMetadata",
                    ...baseAttr,
                    AttributeType: "Picklist",
                    AttributeTypeName: { Value: "PicklistType" },
                    DefaultFormValue: appDefault,
                    FormulaDefinition: null,
                    SourceTypeMask: 0,
                    ParentPicklistLogicalName: null,
                    ChildPicklistLogicalNames: []
                };
            }
        } else {
            typedAttr = {
                "@odata.type": "#Microsoft.Dynamics.CRM.StringAttributeMetadata",
                ...baseAttr,
                AttributeType: "String",
                AttributeTypeName: { Value: "StringType" },
                Format: "Text",
                FormatName: { Value: "Text" },
                ImeMode: "Auto",
                MaxLength: 200,
                DatabaseLength: 400,
                YomiOf: null,
                IsLocalizable: false,
                FormulaDefinition: null,
                SourceTypeMask: 0
            };
        }

        attributesMetadata.push(typedAttr);
    }

    if (!Object.prototype.hasOwnProperty.call(rawNameMapping, "versionnumber")) {
        rawNameMapping.versionnumber = "Número da Versão";
    }

    const entityNameOptionSets = [];
    if (isUserOwned) {
        const ownerIdTypeMetaId = deterministicGuid(`${spec.logicalName}:attr:owneridtype`);
        entityNameOptionSets.push({
            MetadataId: ownerIdTypeMetaId,
            LogicalName: "owneridtype",
            SchemaName: "OwnerIdType",
            DisplayName: { LocalizedLabels: [], UserLocalizedLabel: null },
            OptionSet: null
        });
        attributesMetadata.push({
            "@odata.type": "#Microsoft.Dynamics.CRM.EntityNameAttributeMetadata",
            MetadataId: ownerIdTypeMetaId,
            HasChanged: null,
            AttributeOf: "ownerid",
            AttributeType: "EntityName",
            ColumnNumber: colNumber++,
            DeprecatedVersion: null,
            IntroducedVersion: "1.0",
            EntityLogicalName: spec.logicalName,
            IsCustomAttribute: false,
            IsPrimaryId: false,
            IsValidODataAttribute: false,
            IsPrimaryName: false,
            IsValidForCreate: true,
            IsValidForRead: true,
            IsValidForUpdate: true,
            CanBeSecuredForRead: false,
            CanBeSecuredForCreate: false,
            CanBeSecuredForUpdate: false,
            IsSecured: false,
            IsRetrievable: false,
            IsFilterable: false,
            IsSearchable: false,
            IsManaged: false,
            LinkedAttributeId: null,
            LogicalName: "owneridtype",
            IsValidForForm: false,
            IsRequiredForForm: false,
            IsValidForGrid: false,
            SchemaName: "OwnerIdType",
            ExternalName: null,
            IsLogical: false,
            IsDataSourceSecret: false,
            InheritsFrom: null,
            CreatedOn: "1900-01-01T00:00:00Z",
            ModifiedOn: "1900-01-01T00:00:00Z",
            SourceType: null,
            AutoNumberFormat: "",
            DefaultFormValue: null,
            IsEntityReferenceStored: true,
            AttributeTypeName: { Value: "EntityNameType" },
            Description: { LocalizedLabels: [], UserLocalizedLabel: null },
            DisplayName: { LocalizedLabels: [], UserLocalizedLabel: null },
            IsAuditEnabled: { Value: false, CanBeChanged: false, ManagedPropertyLogicalName: "canmodifyauditsettings" },
            IsGlobalFilterEnabled: { Value: false, CanBeChanged: true, ManagedPropertyLogicalName: "canmodifyglobalfiltersettings" },
            IsSortableEnabled: { Value: false, CanBeChanged: true, ManagedPropertyLogicalName: "canmodifyissortablesettings" },
            IsCustomizable: { Value: false, CanBeChanged: false, ManagedPropertyLogicalName: "iscustomizable" },
            IsRenameable: { Value: false, CanBeChanged: false, ManagedPropertyLogicalName: "isrenameable" },
            IsValidForAdvancedFind: { Value: false, CanBeChanged: false, ManagedPropertyLogicalName: "canmodifysearchsettings" },
            RequiredLevel: { Value: "SystemRequired", CanBeChanged: false, ManagedPropertyLogicalName: "canmodifyrequirementlevelsettings" },
            CanModifyAdditionalSettings: { Value: false, CanBeChanged: false, ManagedPropertyLogicalName: "canmodifyadditionalsettings" },
            Settings: []
        });
    }

    dataSourceOptionSetInfos.sort((a, b) => (a.Name < b.Name ? -1 : a.Name > b.Name ? 1 : 0));

    return {
        entitySetName,
        collectionDisplayName,
        ownershipType,
        isUserOwned,
        primaryIdAttribute,
        primaryNameAttribute: primaryNameAttribute || `${spec.logicalName}name`,
        displayCollectionLabelObj: collLabels.preferredText
            ? buildLabelObject(collLabels)
            : buildSingleLabelObject(collectionDisplayName, `${spec.logicalName}:collfallback`),
        descriptionLabelObj: buildLabelObject(descLabels),
        rawNameMapping,
        attributesMetadata,
        booleanOptionSets,
        entityNameOptionSets,
        picklistOptionSets,
        stateOptionSets,
        statusOptionSets,
        dataSourceOptionSetInfos
    };
}

function disambiguateNameMapping(combinedMapping) {
    const keysByDisplay = {};
    for (const [key, displayVal] of Object.entries(combinedMapping)) {
        if (!keysByDisplay[displayVal]) keysByDisplay[displayVal] = [];
        keysByDisplay[displayVal].push(key);
    }

    const result = {};
    for (const [key, displayVal] of Object.entries(combinedMapping)) {
        if (keysByDisplay[displayVal].length > 1) {
            result[key] = `${displayVal} (${key})`;
        } else {
            result[key] = displayVal;
        }
    }
    return sortObjectKeys(result);
}

function buildEntityPrivileges(spec, isUserOwned) {
    const privTypes = isUserOwned
        ? ["Create", "Read", "Write", "Delete", "Assign", "Share", "Append", "AppendTo"]
        : ["Create", "Read", "Write", "Delete", "Append", "AppendTo"];

    return privTypes.map((pt) => ({
        CanBeBasic: isUserOwned,
        CanBeDeep: isUserOwned,
        CanBeGlobal: true,
        CanBeLocal: isUserOwned,
        CanBeEntityReference: false,
        CanBeParentEntityReference: false,
        CanBeRecordFilter: false,
        Name: `prv${pt}${spec.folderName}`,
        PrivilegeId: deterministicGuid(`${spec.logicalName}:priv:${pt}`),
        PrivilegeType: pt
    }));
}

function buildMetaXml(databaseReferencesJson, cdsDependenciesJson) {
    return [
        "<?xml version=\"1.0\" encoding=\"utf-8\"?>",
        "<CanvasApp xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\">",
        "  <Name>atos_fitgapnativo_b8f42</Name>",
        `  <AppVersion>${MIN_APP_VERSION}</AppVersion>`,
        "  <Status>Ready</Status>",
        `  <CreatedByClientVersion>${STUDIO_CLIENT_VERSION}</CreatedByClientVersion>`,
        `  <MinClientVersion>${STUDIO_CLIENT_VERSION}</MinClientVersion>`,
        "  <Tags>{\"primaryDeviceWidth\":\"1366\",\"primaryDeviceHeight\":\"768\",\"supportsPortrait\":\"true\",\"supportsLandscape\":\"true\",\"primaryFormFactor\":\"Tablet\",\"showStatusBar\":\"false\",\"publisherVersion\":\"3.26121.9\",\"minimumRequiredApiVersion\":\"2.2.0\",\"hasComponent\":\"false\",\"hasUnlockedComponent\":\"false\",\"isUnifiedRootApp\":\"false\",\"m365CopilotSettingValue\":\"0\",\"coauthoringEnabled\":\"true\",\"multipleWritersEnabled\":\"true\",\"acceptedCoauthoringTerms\":\"true\"}</Tags>",
        "  <IsCdsUpgraded>0</IsCdsUpgraded>",
        "  <GalleryItemId xsi:nil=\"true\"></GalleryItemId>",
        "  <BackgroundColor>RGBA(18,4,42,1)</BackgroundColor>",
        "  <DisplayName>Semantix | Estimatix</DisplayName>",
        "  <Description>Plataforma executiva Semantix | Estimatix (v5.0.0) para estimativas Fit-Gap, governança comercial RBAC, capacity mensal, KPIs de analistas e execução pós-Go em Dynamics 365 &amp; Power Platform.</Description>",
        "  <CommitMessage>Hub executivo de carteira e jornada guiada em 4 etapas Semantix AI.</CommitMessage>",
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
    const tableDefinitionsDir = path.join(nativeSrcDir, "pkgs", "TableDefinitions");
    const referencesDir = path.join(nativeSrcDir, "Other", "References");
    const entropyDir = path.join(nativeSrcDir, "Entropy");
    const connectionsDir = path.join(nativeSrcDir, "Connections");
    const manifestPath = path.join(nativeSrcDir, "CanvasManifest.json");
    const metaXmlPath = path.join(solutionSrcDir, "CanvasApps", "atos_fitgapnativo_b8f42.meta.xml");

    fs.mkdirSync(dataSourcesDir, { recursive: true });
    fs.mkdirSync(tableDefinitionsDir, { recursive: true });
    fs.mkdirSync(referencesDir, { recursive: true });
    fs.mkdirSync(entropyDir, { recursive: true });
    fs.mkdirSync(connectionsDir, { recursive: true });

    const collectionByLogical = Object.fromEntries(
        TABLE_SPECS.map((t) => [t.logicalName, t.displayName])
    );
    const primaryIdByLogical = Object.fromEntries(
        TABLE_SPECS.map((t) => [t.logicalName, `${t.logicalName}id`])
    );

    const parsedRelationships = parseAllRelationships(relationshipsDir);

    // Ensure createdonbehalfby / modifiedonbehalfby have explicit N:1 relationship descriptors too
    for (const spec of TABLE_SPECS) {
        for (const delegateAttr of ["createdonbehalfby", "modifiedonbehalfby"]) {
            const exists = parsedRelationships.some(
                (r) => r.referencingEntity === spec.logicalName && r.referencingAttribute === delegateAttr
            );
            if (!exists) {
                const schemaName = `lk_${spec.logicalName}_${delegateAttr}`;
                parsedRelationships.push({
                    schemaName,
                    referencedEntity: "systemuser",
                    referencingEntity: spec.logicalName,
                    referencingAttribute: delegateAttr,
                    referencingNavigationPropertyName: delegateAttr,
                    referencedNavigationPropertyName: schemaName,
                    introducedVersion: "1.0",
                    isCustomizable: false,
                    isHierarchical: false,
                    isValidForAdvancedFind: true,
                    isCustomRelationship: false,
                    navBehavior: "DoNotDisplay",
                    navGroup: "Details",
                    navOrder: null,
                    cascadeAssign: "NoCascade",
                    cascadeDelete: "NoCascade",
                    cascadeArchive: "NoCascade",
                    cascadeReparent: "NoCascade",
                    cascadeShare: "NoCascade",
                    cascadeUnshare: "NoCascade",
                    cascadeRollupView: "NoCascade"
                });
            }
        }
    }

    const dbRefDataSources = {};
    const generatedTables = [];
    const qualifiedValuesEntries = [];
    const orderDataSourceEntries = [];

    for (const spec of TABLE_SPECS) {
        const entityDir = path.join(entitiesDir, spec.folderName);
        const entityXmlPath = path.join(entityDir, "Entity.xml");
        const savedQueriesDir = path.join(entityDir, "SavedQueries");
        const formXmlDir = path.join(entityDir, "FormXml");

        const manyToOneRelsRaw = parsedRelationships.filter((r) => r.referencingEntity === spec.logicalName);
        const oneToManyRelsRaw = parsedRelationships.filter((r) => r.referencedEntity === spec.logicalName);

        const parsed = parseEntityFullMetadata(entityXmlPath, spec, manyToOneRelsRaw);
        primaryIdByLogical[spec.logicalName] = parsed.primaryIdAttribute;

        const entitySetName = parsed.entitySetName || spec.entitySetName;
        const displayName = parsed.collectionDisplayName || spec.displayName;

        // 1:N relationship display names for NativeCDSDataSourceInfoNameMapping
        const oneToManyNameMapping = {};
        for (const r of oneToManyRelsRaw) {
            const targetCollectionLabel = collectionByLogical[r.referencingEntity];
            if (targetCollectionLabel) {
                oneToManyNameMapping[r.schemaName] = targetCollectionLabel;
            }
        }

        const disambiguatedMapping = disambiguateNameMapping({
            ...parsed.rawNameMapping,
            ...oneToManyNameMapping
        });

        // Views (exclude querytype 8192 / views without <layoutxml>)
        const allSavedQueries = parseSavedQueries(savedQueriesDir);
        const layoutViews = allSavedQueries.filter((v) => Boolean(v.layoutxml) && v.querytype !== 8192);
        const viewInfoNameMapping = {};
        for (const v of layoutViews) {
            viewInfoNameMapping[v.savedqueryid] = v.name;
        }
        const defaultPublicView =
            layoutViews.find((v) => v.querytype === 0 && v.isdefault) ||
            layoutViews.find((v) => v.querytype === 0) ||
            layoutViews[0] ||
            null;

        // Forms
        const forms = parseSystemForms(formXmlDir, spec.logicalName);
        const formValuesMap = {};
        for (const f of forms) {
            if (!formValuesMap[f.name]) {
                formValuesMap[f.name] = f.formid;
            }
        }
        qualifiedValuesEntries.push({
            Kind: `default.cds_${spec.logicalName}_forms`,
            Namespace: `${displayName} (Forms)`,
            Values: sortObjectKeys(formValuesMap)
        });

        // DataSources/<PreferredName>.json (DatasetName is injected by pac canvas pack from pkgs/TableDefinitions)
        const nativeDsEntry = {
            CdsFCBContext: "{\"FileType\":true,\"ImageExternalStorage\":true}",
            EntitySetName: entitySetName,
            IsHidden: false,
            IsSampleData: false,
            IsWritable: true,
            LogicalName: spec.logicalName,
            MaxGetRowsCount: 2000,
            Name: displayName,
            NativeCDSDataSourceInfoNameMapping: disambiguatedMapping,
            PreferredName: displayName,
            Type: "NativeCDSDataSourceInfo"
        };

        const viewInfoEntry = {
            DisplayName: `${displayName} (Views)`,
            Name: `_${spec.logicalName}_views`,
            RelatedEntityName: displayName,
            TrimmedViewName: true,
            Type: "ViewInfo",
            ViewInfoNameMapping: sortObjectKeys(viewInfoNameMapping)
        };

        const dsFileArray = [
            nativeDsEntry,
            viewInfoEntry,
            ...parsed.dataSourceOptionSetInfos
        ];

        const dsFilePath = path.join(dataSourcesDir, `${displayName}.json`);
        fs.writeFileSync(dsFilePath, JSON.stringify(dsFileArray, null, 2) + "\n", "utf8");

        // OrderDataSource registration for Entropy.json
        for (const optInfo of parsed.dataSourceOptionSetInfos) {
            orderDataSourceEntries.push(`${displayName}\\${optInfo.Name}`);
        }
        orderDataSourceEntries.push(`${displayName}\\default.cds_${spec.logicalName}_views`);
        orderDataSourceEntries.push(displayName);

        // pkgs/TableDefinitions/<PreferredName>.json
        const manyToOneOData = manyToOneRelsRaw.map((r) => buildODataRelationshipObject(r, primaryIdByLogical));
        const oneToManyOData = oneToManyRelsRaw.map((r) => buildODataRelationshipObject(r, primaryIdByLogical));

        const entityMetadataObj = {
            "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions(MetadataId,LogicalName,DisplayCollectionName,EntitySetName,Description,HasNotes,IsActivity,IsIntersect,IsManaged,TableType,IsPrivate,IsLogicalEntity,PrimaryIdAttribute,PrimaryNameAttribute,ObjectTypeCode,OwnershipType,Privileges,IsAvailableOffline,IsOfflineInMobileClient,Attributes(),ManyToOneRelationships(),OneToManyRelationships(),ManyToManyRelationships())/$entity`,
            MetadataId: spec.metadataId || deterministicGuid(`entity:${spec.logicalName}`),
            IsActivity: false,
            IsAvailableOffline: false,
            IsIntersect: false,
            IsManaged: false,
            LogicalName: spec.logicalName,
            ObjectTypeCode: spec.objectTypeCode,
            OwnershipType: parsed.ownershipType,
            PrimaryNameAttribute: parsed.primaryNameAttribute,
            PrimaryIdAttribute: parsed.primaryIdAttribute,
            EntitySetName: entitySetName,
            IsPrivate: false,
            IsLogicalEntity: false,
            HasNotes: false,
            TableType: "Standard",
            Description: parsed.descriptionLabelObj,
            DisplayCollectionName: parsed.displayCollectionLabelObj,
            IsOfflineInMobileClient: {
                Value: false,
                CanBeChanged: true,
                ManagedPropertyLogicalName: "canmodifymobileclientoffline"
            },
            Privileges: buildEntityPrivileges(spec, parsed.isUserOwned),
            Attributes: parsed.attributesMetadata,
            ManyToOneRelationships: manyToOneOData,
            OneToManyRelationships: oneToManyOData,
            ManyToManyRelationships: []
        };

        const tableDefWrapper = {
            databaseDetails: {
                environmentName: "default.cds",
                referenceType: "Environmental"
            },
            DatasetName: "default.cds",
            EntityName: displayName,
            LocalReferenceDSJson: {
                entitySetName,
                logicalName: spec.logicalName
            },
            TableDefinition: {
                BooleanOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.BooleanAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: parsed.booleanOptionSets
                }),
                DefaultPublicView: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#savedqueries(layoutxml)`,
                    value: defaultPublicView
                        ? [
                            {
                                "@odata.etag": "W/\"1000001\"",
                                layoutxml: defaultPublicView.layoutxml,
                                savedqueryid: defaultPublicView.savedqueryid
                            }
                        ]
                        : []
                }),
                EntityMetadata: JSON.stringify(entityMetadataObj),
                EntityNameOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.EntityNameAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: parsed.entityNameOptionSets
                }),
                Forms: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#systemforms(name,formid)`,
                    value: forms.map((f, idx) => ({
                        "@odata.etag": `W/"${1000100 + idx}"`,
                        objecttypecode: f.objecttypecode,
                        formid: f.formid,
                        name: f.name,
                        type: f.type
                    }))
                }),
                IconUrl: CUSTOM_ENTITY_ICON_URL,
                MultiSelectPicklistOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.MultiSelectPicklistAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: []
                }),
                PicklistOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.PicklistAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: parsed.picklistOptionSets
                }),
                StateOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.StateAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: parsed.stateOptionSets
                }),
                StatusOptionSetAttribute: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#EntityDefinitions('${spec.logicalName}')/Attributes/Microsoft.Dynamics.CRM.StatusAttributeMetadata(MetadataId,LogicalName,SchemaName,DisplayName,OptionSet())`,
                    value: parsed.statusOptionSets
                }),
                TableName: spec.logicalName,
                Views: JSON.stringify({
                    "@odata.context": `${ODATA_BASE_URL}#savedqueries(savedqueryid,name,querytype)`,
                    value: layoutViews.map((v, idx) => ({
                        "@odata.etag": `W/"${1000200 + idx}"`,
                        name: v.name,
                        savedqueryid: v.savedqueryid,
                        querytype: v.querytype
                    }))
                })
            },
            UnusedDataSources: {}
        };

        const tdFilePath = path.join(tableDefinitionsDir, `${displayName}.json`);
        fs.writeFileSync(tdFilePath, JSON.stringify(tableDefWrapper, null, 2) + "\n", "utf8");

        dbRefDataSources[displayName] = {
            entitySetName,
            logicalName: spec.logicalName
        };

        generatedTables.push({
            displayName,
            logicalName: spec.logicalName,
            entitySetName,
            mappedColumnsCount: Object.keys(disambiguatedMapping).length,
            viewsCount: layoutViews.length,
            optionSetsCount: parsed.dataSourceOptionSetInfos.length,
            filePath: dsFilePath,
            tableDefinitionPath: tdFilePath
        });
    }

    // Write Other/References/QualifiedValues.json
    const qualifiedValuesPath = path.join(referencesDir, "QualifiedValues.json");
    fs.writeFileSync(
        qualifiedValuesPath,
        JSON.stringify({ QualifiedValues: qualifiedValuesEntries }, null, 2) + "\n",
        "utf8"
    );

    // Write Entropy/Entropy.json
    const orderDataSourceObj = {};
    orderDataSourceEntries.forEach((entryKey, idx) => {
        orderDataSourceObj[entryKey] = idx;
    });
    const controlUniqueIds = { App: 1, Host: 3 };
    const overridablePropertiesEntry = { App: {}, Host: {} };
    const publishOrderIndices = { App: 0, Host: 0 };
    ALL_SCREEN_NAMES.forEach((scrName, idx) => {
        controlUniqueIds[scrName] = FIXED_SCREEN_CONTROL_IDS[scrName] || (4 + idx);
        overridablePropertiesEntry[scrName] = {};
        publishOrderIndices[scrName] = idx;
    });

    const entropyObj = {
        AppTestsMissingStepsMetadata: [],
        ComponentIndexes: {},
        ControlUniqueGuids: {},
        ControlUniqueIds: sortObjectKeys(controlUniqueIds),
        FunctionParamsInvariantScripts: {},
        FunctionParamsInvariantScriptsOnInstances: {},
        HeaderLastSavedDateTimeUTC: formatHeaderLastSavedUtc(MIN_APP_VERSION),
        IsLegacyComponentAllowGlobalScopeCase: false,
        LocalConnectionIDReferences: {},
        LocalDatabaseReferencesAsEmpty: false,
        LocalResourceFileNames: {},
        LocalResourceRootPaths: {},
        OrderComponentMetadata: {},
        OrderComponentTemplate: {},
        OrderDataSource: sortObjectKeys(orderDataSourceObj),
        OrderGroupControls: {},
        OrderPcfTemplate: {},
        OrderTemplate: {},
        OrderXMLTemplate: {},
        OverridablePropertiesEntry: sortObjectKeys(overridablePropertiesEntry),
        PCFDynamicSchemaForIRRetrievalEntry: {},
        PCFTemplateEntry: {},
        PublishOrderIndices: sortObjectKeys(publishOrderIndices),
        ResourcesJsonIndices: {},
        RuleScreenIdWithoutScreen: {},
        TemplateVersions: {},
        VolatileProperties: {
            AnalysisLoadTime: 0.1,
            ControlCount: {}
        },
        WasLocalDatabaseReferencesEmpty: false
    };
    fs.writeFileSync(
        path.join(entropyDir, "Entropy.json"),
        JSON.stringify(entropyObj, null, 2) + "\n",
        "utf8"
    );

    const defaultCdsRef = {
        databaseDetails: {
            referenceType: "Environmental",
            environmentName: "default.cds"
        },
        dataSources: dbRefDataSources
    };

    // Remove legacy Connections/default.cds.json if present (pac canvas pack synthesizes LocalDatabaseReferences
    // directly from databaseDetails + LocalReferenceDSJson inside pkgs/TableDefinitions/*.json)
    const legacyDefaultCdsPath = path.join(connectionsDir, "default.cds.json");
    if (fs.existsSync(legacyDefaultCdsPath)) {
        fs.rmSync(legacyDefaultCdsPath, { force: true });
    }
    fs.writeFileSync(path.join(connectionsDir, "Connections.json"), "{}\n", "utf8");

    const databaseReferencesObj = {
        "default.cds": defaultCdsRef
    };
    const databaseReferencesJson = JSON.stringify(databaseReferencesObj);
    const cdsDependenciesJson = JSON.stringify({ cdsdependencies: [] });

    if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        manifest.Header = manifest.Header || {};
        manifest.Header.AnalysisOptions = {
            DataflowAnalysisEnabled: true,
            DataflowAnalysisFlagStateToggledByUser: false
        };
        manifest.Properties = manifest.Properties || {};
        manifest.Properties.AppDescription =
            "Semantix | Estimatix (v5.0.0) — Plataforma corporativa nativa de Estimativas Fit-Gap, Governança de Aprovações Push, Capacity Mensal, KPIs de Equipe e Execução Pós-Go em Dynamics 365 & Power Platform.";
        manifest.Properties.AppPreviewFlagsMap = manifest.Properties.AppPreviewFlagsMap || {};
        manifest.Properties.AppPreviewFlagsMap.dataflowanalysisenabled = true;
        manifest.Properties.AppPreviewFlagsMap.formuladataprefetch = true;
        manifest.Properties.DefaultConnectedDataSourceMaxGetRowsCount = 2000;
        manifest.Properties.LocalDatabaseReferences = databaseReferencesJson;
        manifest.Properties.Name = "Semantix | Estimatix";
        manifest.PublishInfo = manifest.PublishInfo || {};
        manifest.PublishInfo.AppName = "Semantix | Estimatix";
        manifest.ScreenOrder = [...ALL_SCREEN_NAMES];
        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    }

    const identityPath = path.join(
        path.dirname(metaXmlPath),
        "atos_fitgapnativo_b8f42_AdditionalUris0_identity.json"
    );
    if (fs.existsSync(identityPath)) {
        const existingIdentity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
        const nextIdentity = {
            __Version: existingIdentity.__Version || "0.1",
            App: existingIdentity.App || "c4a91e82-7b3d-4c12-9f05-6d8e4a2b9c71",
            Host: existingIdentity.Host || "d5b82f93-8c4e-4d23-8a16-7e9f5b3c0d82"
        };
        for (const scrName of ALL_SCREEN_NAMES) {
            nextIdentity[scrName] = existingIdentity[scrName] || SCREEN_IDENTITY_GUIDS[scrName] || deterministicGuid(`screen:${scrName}`);
        }
        fs.writeFileSync(identityPath, JSON.stringify(nextIdentity), "utf8");
    }

    fs.mkdirSync(path.dirname(metaXmlPath), { recursive: true });
    if (fs.existsSync(metaXmlPath)) {
        const existingMetaXml = fs.readFileSync(metaXmlPath, "utf8");
        const hasDbRefs = /<DatabaseReferences>[\s\S]*?<\/DatabaseReferences>/.test(existingMetaXml);
        const hasCdsDeps = /<CdsDependencies>[\s\S]*?<\/CdsDependencies>/.test(existingMetaXml);
        if (hasDbRefs && hasCdsDeps) {
            const curVerMatch = existingMetaXml.match(/<AppVersion>([^<]*)<\/AppVersion>/);
            const nextAppVersion =
                curVerMatch && curVerMatch[1] >= MIN_APP_VERSION ? curVerMatch[1] : MIN_APP_VERSION;
            let updatedMetaXml = existingMetaXml
                .replace(
                    /<DatabaseReferences>[\s\S]*?<\/DatabaseReferences>/,
                    () => `<DatabaseReferences>${encodeXmlText(databaseReferencesJson)}</DatabaseReferences>`
                )
                .replace(
                    /<CdsDependencies>[\s\S]*?<\/CdsDependencies>/,
                    () => `<CdsDependencies>${encodeXmlText(cdsDependenciesJson)}</CdsDependencies>`
                );
            if (/<AppVersion>[\s\S]*?<\/AppVersion>/.test(updatedMetaXml)) {
                updatedMetaXml = updatedMetaXml.replace(
                    /<AppVersion>[\s\S]*?<\/AppVersion>/,
                    `<AppVersion>${nextAppVersion}</AppVersion>`
                );
            }
            if (/<CreatedByClientVersion>[\s\S]*?<\/CreatedByClientVersion>/.test(updatedMetaXml)) {
                updatedMetaXml = updatedMetaXml.replace(
                    /<CreatedByClientVersion>[\s\S]*?<\/CreatedByClientVersion>/,
                    `<CreatedByClientVersion>${STUDIO_CLIENT_VERSION}</CreatedByClientVersion>`
                );
            }
            if (/<MinClientVersion>[\s\S]*?<\/MinClientVersion>/.test(updatedMetaXml)) {
                updatedMetaXml = updatedMetaXml.replace(
                    /<MinClientVersion>[\s\S]*?<\/MinClientVersion>/,
                    `<MinClientVersion>${STUDIO_CLIENT_VERSION}</MinClientVersion>`
                );
            }
            if (/<DisplayName>[\s\S]*?<\/DisplayName>/.test(updatedMetaXml)) {
                updatedMetaXml = updatedMetaXml.replace(
                    /<DisplayName>[\s\S]*?<\/DisplayName>/,
                    "<DisplayName>Semantix | Estimatix</DisplayName>"
                );
            }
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
        cdsDependencies: { cdsdependencies: [] },
        qualifiedValuesPath
    };
}

if (require.main === module) {
    const result = generateNativeDataSources();
    console.log(
        `[generate-native-datasources] Generated ${result.tables.length} NativeCDSDataSourceInfo + TableDefinitions + QualifiedValues + Entropy.`
    );
}

module.exports = {
    MIN_APP_VERSION,
    TABLE_SPECS,
    deterministicGuid,
    generateNativeDataSources
};
