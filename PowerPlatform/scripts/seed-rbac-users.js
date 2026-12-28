#!/usr/bin/env node
"use strict";

/**
 * Carga Inicial Portável e Sanitizada de Usuários RBAC Multiperfil e Parâmetros Globais (v3.2.0)
 *
 * Uso:
 *   node PowerPlatform/scripts/seed-rbac-users.js [--dry-run]
 *
 * Variáveis de ambiente opcionais:
 *   DATAVERSE_URL      (padrão: "https://labce.crm2.dynamics.com")
 *   DATAVERSE_TOKEN    (se omitido, obtém via `az account get-access-token --resource <DATAVERSE_URL>`)
 *   FITGAP_DEFAULT_PASS (padrão inicial: "Semantix@2026" — nunca sobrescreve senha existente!)
 *
 * Regras de confidencialidade:
 *   Zero tarifas horárias, margens, matrículas ou nomes de clientes fixos no código-fonte.
 */

const { execSync } = require("node:child_process");

const DEFAULT_ENV_URL = "https://labce.crm2.dynamics.com";
const DEFAULT_DOMAIN = "@semantix.ai";
const DEFAULT_INITIAL_PASS = "Semantix@2026";

const VALID_TIERS = new Set([
    "ARC06", "ARC05",
    "AD05", "AD04", "AD03", "AD02", "AD01", "IN01",
    "PM04", "PM05", "PM06"
]);

const PORTUGUESE_PARTICLES = new Set(["DA", "DE", "DO", "DOS", "DAS", "E"]);

const GENERIC_ROLE_EXACT = new Set([
    "arquiteto arc05",
    "arquiteto arc06",
    "especialista ad05",
    "senior ad04",
    "pleno ad03",
    "junior ad02",
    "junior ad01",
    "estagiario in01",
    "intern in01",
    "gerente de projetos senior pm04",
    "gerente de projetos especialista pm05",
    "gerente de projetos padrao pm06",
    "gerente de projeto senior pm04",
    "gerente de projeto especialista pm05",
    "gerente de projeto padrao pm06",
    "analista",
    "consultor funcional",
    "desenvolvedor",
    "gerente de projeto",
    "gerente de projetos",
    "arquiteto",
    "especialista de implantacao",
    "especialista",
    "senior",
    "pleno",
    "junior",
    "consultor",
    "sdm",
    "service delivery manager"
]);

const GENERIC_ROLE_VOCABULARY = new Set([
    "arquiteto", "arquitetura", "especialista", "senior", "pleno", "junior",
    "sr", "pl", "jr", "i", "ii", "iii",
    "estagiario", "intern", "gerente", "gestor", "coordenador", "diretor",
    "de", "do", "da", "dos", "das", "em", "para", "por", "e",
    "projeto", "projetos", "programa", "padrao", "analista", "consultor",
    "funcional", "desenvolvedor", "engenharia", "engenheiro", "implantacao",
    "tecnico", "tecnica", "solucoes", "lider", "sdm",
    "arc06", "arc05", "ad05", "ad04", "ad03", "ad02", "ad01", "in01",
    "pm04", "pm05", "pm06"
]);

const LEGACY_PERSONA_PATTERNS = [
    /\bespecialista[-\s]+(?:em\s+)?power[-\s]+platform\b/i,
    /\banalista[-\s]+(?:de\s+)?testes?(?:[-\s]+fitgap)?\b/i,
    /\bkey[-\s]*user(?:[-\s]+fitgap)?\b/i,
    /\b(?:especialista[-\s]+(?:em\s+)?)?ui\s*\/?\s*ux(?:\b|$)/i,
    /\bespecialista[-\s]+(?:em\s+)?(?:c#(?=\s|$)|csharp\b)/i
];

function stripAccents(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function normalizeComparable(str) {
    return stripAccents(str)
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

function isLegacyPersonaString(raw) {
    const norm = normalizeComparable(raw);
    if (!norm) return false;
    return LEGACY_PERSONA_PATTERNS.some((rx) => rx.test(norm));
}

function isGenericRoleString(raw) {
    const cleaned = normalizeComparable(String(raw || "").replace(/\[[^\]]*\]/g, " "))
        .replace(/[-–—:/()]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!cleaned) return true;
    if (GENERIC_ROLE_EXACT.has(cleaned)) return true;

    const words = cleaned.split(" ").filter(Boolean);
    if (words.length === 0) return true;
    if (words.every((w) => GENERIC_ROLE_VOCABULARY.has(w) || /^\d+$/.test(w))) return true;
    return false;
}

function toTitleCaseWord(word) {
    const upper = stripAccents(word).toUpperCase();
    if (PORTUGUESE_PARTICLES.has(upper)) {
        return word.toLowerCase();
    }
    const lower = word.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function formatHumanDisplayName(rawNamePart, isLastFirstOrder) {
    const cleaned = String(rawNamePart || "")
        .replace(/\[[^\]]*\]/g, " ")
        .replace(/\(\s*\d+\s*\)/g, " ")
        .replace(/\b\d{3,}\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!cleaned) return "";

    if (cleaned.includes(",")) {
        const [lastSeg, ...restSegs] = cleaned.split(",");
        const firstSeg = restSegs.join(" ").trim();
        const combined = `${firstSeg} ${lastSeg.trim()}`.replace(/\s+/g, " ").trim();
        return combined.split(" ").filter(Boolean).map(toTitleCaseWord).join(" ");
    }

    const words = cleaned.split(" ").filter(Boolean);
    if (words.length === 0) return "";

    if (!isLastFirstOrder || words.length === 1) {
        return words.map(toTitleCaseWord).join(" ");
    }

    let orderedWords;
    const upperWords = words.map((w) => stripAccents(w).toUpperCase());
    if (words.length === 2) {
        orderedWords = [words[1], words[0]];
    } else if (PORTUGUESE_PARTICLES.has(upperWords[0]) && words.length >= 3) {
        orderedWords = [...words.slice(2), ...words.slice(0, 2)];
    } else if (words.length >= 4 && PORTUGUESE_PARTICLES.has(upperWords[1])) {
        orderedWords = [...words.slice(3), ...words.slice(0, 3)];
    } else {
        orderedWords = [...words.slice(1), words[0]];
    }

    return orderedWords.map(toTitleCaseWord).join(" ");
}

function mapTierToRoles(tier) {
    const t = String(tier || "").toUpperCase().trim();
    if (t === "ARC05" || t === "ARC06") return "ARQUITETO";
    if (t === "AD05") return "ARQUITETO;ANALISTA";
    if (t === "PM04" || t === "PM05" || t === "PM06") return "PM";
    return "ANALISTA";
}

function resolveDefaultBaseCapacityPct(tier, roles) {
    const t = String(tier || "").toUpperCase().trim();
    const normRoles = ";" + String(roles || "").toUpperCase().replace(/\s+/g, "") + ";";
    const hasDeliveryTier = VALID_TIERS.has(t);
    if (hasDeliveryTier) return 100;
    if (t === "SDM" || normRoles === ";SDM;") return 0;
    if ((t === "" || t === "ADMIN") && (normRoles === ";ADMIN;" || normRoles === ";ADMINISTRADOR;")) return 0;
    return 100;
}

function deriveCleanEmail(fullName, domain = DEFAULT_DOMAIN, usedEmails = new Set()) {
    const cleanDom = String(domain || DEFAULT_DOMAIN).startsWith("@")
        ? String(domain || DEFAULT_DOMAIN).toLowerCase().trim()
        : "@" + String(domain || DEFAULT_DOMAIN).toLowerCase().trim();

    const asciiTokens = stripAccents(fullName)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t && !PORTUGUESE_PARTICLES.has(t.toUpperCase()));

    if (asciiTokens.length === 0) {
        return `usuario.fitgap${cleanDom}`;
    }
    const first = asciiTokens[0];
    const last = asciiTokens.length > 1 ? asciiTokens[asciiTokens.length - 1] : "semantix";
    let candidate = `${first}.${last}${cleanDom}`;
    if (usedEmails.has(candidate) && asciiTokens.length > 2) {
        candidate = `${first}.${asciiTokens[1]}.${last}${cleanDom}`;
    }
    let seq = 2;
    while (usedEmails.has(candidate)) {
        candidate = `${first}.${last}${seq}${cleanDom}`;
        seq++;
    }
    return candidate;
}

function parseHumanProfileRecord(rawProfileName, options = {}) {
    const raw = String(rawProfileName || "").trim();
    if (!raw) return null;
    if (isLegacyPersonaString(raw)) return null;

    const strippedBadges = raw
        .replace(/\[[^\]]*\]/g, " ")
        .replace(/\(\s*\d+\s*\)/g, " ")
        .replace(/\b\d{3,}\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    if (!strippedBadges) return null;
    if (isLegacyPersonaString(strippedBadges) || isGenericRoleString(strippedBadges)) {
        return null;
    }

    let tier = "";
    let nameSegment = strippedBadges;
    let hasTierPrefix = false;

    const leadTierMatch = strippedBadges.match(/^([A-Za-z]{2,3}\d{2})\s*[-–—:]\s*(.+)$/);
    const trailTierMatch = !leadTierMatch
        ? strippedBadges.match(/^(.+?)\s*[-–—:]\s*([A-Za-z]{2,3}\d{2})$/)
        : null;

    if (leadTierMatch && VALID_TIERS.has(leadTierMatch[1].toUpperCase())) {
        tier = leadTierMatch[1].toUpperCase();
        nameSegment = leadTierMatch[2].trim();
        hasTierPrefix = true;
    } else if (trailTierMatch && VALID_TIERS.has(trailTierMatch[2].toUpperCase())) {
        tier = trailTierMatch[2].toUpperCase();
        nameSegment = trailTierMatch[1].trim();
        hasTierPrefix = true;
    }

    if (!nameSegment || isLegacyPersonaString(nameSegment) || isGenericRoleString(nameSegment)) {
        return null;
    }

    const alphaTokens = stripAccents(nameSegment)
        .replace(/[^A-Za-z\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
    if (alphaTokens.length < 2) {
        return null;
    }

    const upperSet = new Set(alphaTokens.map((t) => t.toUpperCase()));
    if (upperSet.has("DANTAS") && upperSet.has("FLAVIO")) {
        return {
            atos_nomecompleto: "Flavio Dantas",
            atos_email: "flavio.dantas@semantix.ai",
            atos_nivelcargo: tier || "ARC06",
            atos_perfisacesso: "ADMIN;ARQUITETO",
            atos_ativo: "Sim"
        };
    }

    const isUpperHrOrder = hasTierPrefix && nameSegment === nameSegment.toUpperCase();
    const displayName = formatHumanDisplayName(nameSegment, isUpperHrOrder);
    if (!displayName) return null;

    const domain = options.defaultDomain || DEFAULT_DOMAIN;
    const usedEmails = options.usedEmails || new Set();
    const email = deriveCleanEmail(displayName, domain, usedEmails);

    return {
        atos_nomecompleto: displayName,
        atos_email: email,
        atos_nivelcargo: tier || "ANALISTA",
        atos_perfisacesso: mapTierToRoles(tier),
        atos_ativo: "Sim"
    };
}

function buildSeedUserPayloads(profileRecords, options = {}) {
    const domain = options.defaultDomain || DEFAULT_DOMAIN;
    const usedEmails = new Set(["flavio.dantas@semantix.ai", "fernando.guilhem@semantix.ai"]);
    const byEmail = new Map();

    for (const rec of profileRecords || []) {
        const rawName =
            typeof rec === "string" ? rec : rec && (rec.atos_nomedoperfil || rec.atos_nome);
        const parsed = parseHumanProfileRecord(rawName, {
            defaultDomain: domain,
            usedEmails
        });
        if (!parsed) continue;
        if (byEmail.has(parsed.atos_email)) continue;
        usedEmails.add(parsed.atos_email);
        byEmail.set(parsed.atos_email, parsed);
    }

    if (!byEmail.has("fernando.guilhem@semantix.ai")) {
        byEmail.set("fernando.guilhem@semantix.ai", {
            atos_nomecompleto: "Fernando Guilhem",
            atos_email: "fernando.guilhem@semantix.ai",
            atos_nivelcargo: "SDM",
            atos_perfisacesso: "SDM",
            atos_ativo: "Sim"
        });
    } else {
        const fg = byEmail.get("fernando.guilhem@semantix.ai");
        fg.atos_nomecompleto = "Fernando Guilhem";
        fg.atos_nivelcargo = "SDM";
        fg.atos_perfisacesso = "SDM";
        fg.atos_ativo = "Sim";
    }

    return Array.from(byEmail.values()).sort((a, b) =>
        a.atos_nomecompleto.localeCompare(b.atos_nomecompleto, "pt-BR")
    );
}

function acquireAccessToken(envUrl) {
    const fromEnv = String(process.env.DATAVERSE_TOKEN || "").trim();
    if (fromEnv) return fromEnv;
    const resourceUrl = envUrl.endsWith("/") ? envUrl : `${envUrl}/`;
    return execSync(
        `az account get-access-token --resource ${resourceUrl} --query accessToken -o tsv`,
        { encoding: "utf8" }
    ).trim();
}

async function odataRequest(fetchImpl, token, url, method = "GET", bodyObj = null) {
    const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0"
    };
    const init = { method, headers };
    if (bodyObj !== null) {
        headers["Content-Type"] = "application/json; charset=utf-8";
        init.body = JSON.stringify(bodyObj);
    }
    const res = await fetchImpl(url, init);
    if (!res.ok) {
        const errText = typeof res.text === "function" ? await res.text() : "";
        throw new Error(`OData ${method} ${url} failed (${res.status}): ${errText}`);
    }
    if (res.status === 204 || method !== "GET") {
        return null;
    }
    return res.json();
}

function resolveBackfillStage(detalhesPropostaRaw) {
    if (!detalhesPropostaRaw) return "Em Estimativa";
    try {
        const parsed = JSON.parse(String(detalhesPropostaRaw));
        const stg =
            (parsed && parsed.Lifecycle && parsed.Lifecycle.Stage) ||
            (parsed && parsed.lifecycle && parsed.lifecycle.stage) ||
            "";
        return String(stg).trim() || "Em Estimativa";
    } catch (_e) {
        return "Em Estimativa";
    }
}

async function seedRbacUsersAndParams(options = {}) {
    const cleanEnvUrl = String(options.envUrl || process.env.DATAVERSE_URL || DEFAULT_ENV_URL)
        .trim()
        .replace(/\/+$/, "");
    const defaultPass = String(
        options.defaultPassword || process.env.FITGAP_DEFAULT_PASS || DEFAULT_INITIAL_PASS
    );
    const dryRun = Boolean(options.dryRun);
    const fetchImpl = options.fetchImpl || global.fetch;
    const token = options.token || acquireAccessToken(cleanEnvUrl);
    const apiBase = `${cleanEnvUrl}/api/data/v9.2`;

    // 1. Read atos_perfilprofissionals dynamically
    const profRes = await odataRequest(
        fetchImpl,
        token,
        `${apiBase}/atos_perfilprofissionals?$select=atos_nomedoperfil,atos_perfilprofissionalid&$filter=statecode eq 0`
    );
    const profiles = (profRes && profRes.value) || [];
    const desiredUsers = buildSeedUserPayloads(profiles, { defaultDomain: DEFAULT_DOMAIN });

    // 2. Read existing atos_usuariofitgaps, purge any stale persona rows, and upsert human users preserving existing passwords
    const existingUsersRes = await odataRequest(
        fetchImpl,
        token,
        `${apiBase}/atos_usuariofitgaps?$select=atos_usuariofitgapid,atos_nomecompleto,atos_email,atos_nivelcargo,atos_perfisacesso,atos_capacidadebasepct,atos_senhaacesso,atos_ativo`
    );
    const existingUsers = (existingUsersRes && existingUsersRes.value) || [];

    let removedPersonaCount = 0;
    const keptExistingUsers = [];
    for (const row of existingUsers) {
        if (
            isLegacyPersonaString(row.atos_nomecompleto) ||
            isLegacyPersonaString(row.atos_email) ||
            isGenericRoleString(row.atos_nomecompleto)
        ) {
            if (!dryRun && row.atos_usuariofitgapid) {
                await odataRequest(
                    fetchImpl,
                    token,
                    `${apiBase}/atos_usuariofitgaps(${String(row.atos_usuariofitgapid).replace(/[{}]/g, "")})`,
                    "DELETE"
                );
            }
            removedPersonaCount++;
        } else {
            keptExistingUsers.push(row);
        }
    }

    let createdUsers = 0;
    let updatedUsers = 0;
    for (const target of desiredUsers) {
        const targetEmail = target.atos_email.toLowerCase().trim();
        const targetNormName = normalizeComparable(target.atos_nomecompleto);
        const match = keptExistingUsers.find(
            (u) =>
                String(u.atos_email || "").toLowerCase().trim() === targetEmail ||
                normalizeComparable(u.atos_nomecompleto) === targetNormName
        );

        if (match && match.atos_usuariofitgapid) {
            const cleanId = String(match.atos_usuariofitgapid).replace(/[{}]/g, "");
            const patchBody = {
                atos_nomecompleto: target.atos_nomecompleto,
                atos_email: target.atos_email,
                atos_nivelcargo: target.atos_nivelcargo,
                atos_perfisacesso: target.atos_perfisacesso,
                atos_ativo: target.atos_ativo
            };
            if (match.atos_capacidadebasepct === undefined || match.atos_capacidadebasepct === null) {
                patchBody.atos_capacidadebasepct = resolveDefaultBaseCapacityPct(
                    target.atos_nivelcargo,
                    target.atos_perfisacesso
                );
            }
            if (!String(match.atos_senhaacesso || "").trim()) {
                patchBody.atos_senhaacesso = defaultPass;
            }
            if (!dryRun) {
                await odataRequest(
                    fetchImpl,
                    token,
                    `${apiBase}/atos_usuariofitgaps(${cleanId})`,
                    "PATCH",
                    patchBody
                );
            }
            updatedUsers++;
        } else {
            const createBody = Object.assign({}, target, {
                atos_capacidadebasepct: resolveDefaultBaseCapacityPct(
                    target.atos_nivelcargo,
                    target.atos_perfisacesso
                ),
                atos_senhaacesso: defaultPass
            });
            if (!dryRun) {
                await odataRequest(
                    fetchImpl,
                    token,
                    `${apiBase}/atos_usuariofitgaps`,
                    "POST",
                    createBody
                );
            }
            createdUsers++;
        }
    }

    // 3. Upsert GLOBAL row in atos_parametrofitgaps
    const existingParamsRes = await odataRequest(
        fetchImpl,
        token,
        `${apiBase}/atos_parametrofitgaps?$select=atos_parametrofitgapid,atos_chaveconfiguracao`
    );
    const existingParams = (existingParamsRes && existingParamsRes.value) || [];
    const globalParam = existingParams.find(
        (p) => String(p.atos_chaveconfiguracao || "").toUpperCase().trim() === "GLOBAL"
    );
    const paramPayload = {
        atos_chaveconfiguracao: "GLOBAL",
        atos_mododisparoemail: "PUSH_ATIVO",
        atos_caixacorreiosdmpadrao: "fernando.guilhem@semantix.ai",
        atos_nomesdmpadrao: "Fernando Guilhem",
        atos_dominioemailpadrao: DEFAULT_DOMAIN,
        atos_urlbaseambiente: cleanEnvUrl
    };
    if (!dryRun) {
        if (globalParam && globalParam.atos_parametrofitgapid) {
            const cleanParamId = String(globalParam.atos_parametrofitgapid).replace(/[{}]/g, "");
            await odataRequest(
                fetchImpl,
                token,
                `${apiBase}/atos_parametrofitgaps(${cleanParamId})`,
                "PATCH",
                paramPayload
            );
        } else {
            await odataRequest(
                fetchImpl,
                token,
                `${apiBase}/atos_parametrofitgaps`,
                "POST",
                paramPayload
            );
        }
    }

    // 4. Gently backfill atos_criadopor / atos_etapacomercial ONLY where atos_etapacomercial is null/empty
    const projRes = await odataRequest(
        fetchImpl,
        token,
        `${apiBase}/atos_projetos?$select=atos_projetoid,atos_etapacomercial,atos_criadopor,atos_detalhesproposta&$filter=statecode eq 0`
    );
    const projects = (projRes && projRes.value) || [];
    let backfilledProjects = 0;
    for (const proj of projects) {
        const currentStage = String(proj.atos_etapacomercial || "").trim();
        if (currentStage) continue;

        const projId = String(proj.atos_projetoid || "").replace(/[{}]/g, "");
        if (!projId) continue;

        const patchProj = {
            atos_etapacomercial: resolveBackfillStage(proj.atos_detalhesproposta)
        };
        if (!String(proj.atos_criadopor || "").trim()) {
            patchProj.atos_criadopor = "Flavio Dantas";
        }
        if (!dryRun) {
            await odataRequest(
                fetchImpl,
                token,
                `${apiBase}/atos_projetos(${projId})`,
                "PATCH",
                patchProj
            );
        }
        backfilledProjects++;
    }

    const result = {
        envUrl: cleanEnvUrl,
        dryRun,
        profilesScanned: profiles.length,
        activeUserCount: desiredUsers.length,
        createdUsers,
        updatedUsers,
        removedPersonaCount,
        backfilledProjects,
        users: desiredUsers.map((u) => ({
            name: u.atos_nomecompleto,
            email: u.atos_email,
            tier: u.atos_nivelcargo,
            roles: u.atos_perfisacesso
        }))
    };

    if (options.verify && !dryRun) {
        const headers = {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "OData-MaxVersion": "4.0",
            "OData-Version": "4.0"
        };
        const uVerRes = await fetchImpl(
            `${apiBase}/atos_usuariofitgaps?$select=atos_nomecompleto,atos_email,atos_nivelcargo,atos_perfisacesso,atos_ativo`,
            { method: "GET", headers }
        );
        const uVerJson = await uVerRes.json();
        const pVerRes = await fetchImpl(
            `${apiBase}/atos_parametrofitgaps?$select=atos_chaveconfiguracao,atos_mododisparoemail,atos_caixacorreiosdmpadrao,atos_nomesdmpadrao,atos_dominioemailpadrao,atos_urlbaseambiente`,
            { method: "GET", headers }
        );
        const pVerJson = await pVerRes.json();
        const nVerRes = await fetchImpl(
            `${apiBase}/atos_notificacaofitgaps?$top=1&$select=atos_notificacaofitgapid`,
            { method: "GET", headers }
        );
        const aVerRes = await fetchImpl(
            `${apiBase}/atos_anexoorcamentos?$top=1&$select=atos_anexoorcamentoid`,
            { method: "GET", headers }
        );
        result.liveVerification = {
            atos_usuariofitgaps_status: uVerRes.status,
            atos_usuariofitgaps_total: (uVerJson.value || []).length,
            atos_usuariofitgaps_active: (uVerJson.value || []).filter((x) => x.atos_ativo === "Sim").length,
            flavioDantas: (uVerJson.value || []).find((x) => String(x.atos_email || "").toLowerCase() === "flavio.dantas@semantix.ai") || null,
            fernandoGuilhem: (uVerJson.value || []).find((x) => String(x.atos_email || "").toLowerCase() === "fernando.guilhem@semantix.ai") || null,
            atos_parametrofitgaps_status: pVerRes.status,
            atos_parametrofitgaps_global: (pVerJson.value || []).find((x) => x.atos_chaveconfiguracao === "GLOBAL") || null,
            atos_notificacaofitgaps_status: nVerRes.status,
            atos_anexoorcamentos_status: aVerRes.status
        };
    }

    return result;
}

if (require.main === module) {
    const dryRun = process.argv.includes("--dry-run");
    const verify = process.argv.includes("--verify");
    seedRbacUsersAndParams({ dryRun, verify })
        .then((res) => {
            console.log(JSON.stringify(res, null, 2));
        })
        .catch((err) => {
            console.error("SEED RBAC USERS ERROR:", err.message || err);
            process.exit(1);
        });
}

module.exports = {
    isLegacyPersonaString,
    isGenericRoleString,
    resolveDefaultBaseCapacityPct,
    parseHumanProfileRecord,
    buildSeedUserPayloads,
    seedRbacUsersAndParams
};
