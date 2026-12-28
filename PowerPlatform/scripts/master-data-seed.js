#!/usr/bin/env node
"use strict";

/**
 * Semente Portável e Sanitizada de Master Data e Capacidade Base (%) por Perfil/Cargo (v5.0.0)
 *
 * Regras de Capacidade Base (%):
 *   - 0% para contas executivas sem atuação técnica de entrega (SDM puro, ex.: Fernando Guilhem, ou ADMIN puro sem cargo técnico).
 *   - 100% para perfis técnicos e de gestão de entrega (AD02..AD05, ARC05..06, PM04..06).
 *   - Zero tarifas horárias, matrículas ou nomes de clientes confidenciais.
 */

const {
    isLegacyPersonaString,
    isGenericRoleString,
    resolveDefaultBaseCapacityPct,
    parseHumanProfileRecord,
    buildSeedUserPayloads,
    seedRbacUsersAndParams
} = require("./seed-rbac-users");

const DEFAULT_USER_SEEDS = [
    {
        "Nome completo": "Flavio Dantas",
        "E-mail": "flavio.dantas@semantix.ai",
        "Nível / Cargo": "ARC06",
        "Perfis de acesso": "ADMIN;ARQUITETO",
        "Capacidade base (%)": 100,
        Ativo: "Sim"
    },
    {
        "Nome completo": "Fernando Guilhem",
        "E-mail": "fernando.guilhem@semantix.ai",
        "Nível / Cargo": "SDM",
        "Perfis de acesso": "SDM",
        "Capacidade base (%)": 0,
        Ativo: "Sim"
    }
];

function buildUserSeedWithCapacity(userRecord) {
    const tier = String(
        (userRecord && (userRecord["Nível / Cargo"] || userRecord.atos_nivelcargo || userRecord.tier)) || ""
    ).trim();
    const roles = String(
        (userRecord && (userRecord["Perfis de acesso"] || userRecord.atos_perfisacesso || userRecord.roles)) || ""
    ).trim();
    const explicitCap =
        userRecord && userRecord["Capacidade base (%)"] !== undefined
            ? Number(userRecord["Capacidade base (%)"])
            : userRecord && userRecord.atos_capacidadebasepct !== undefined
                ? Number(userRecord.atos_capacidadebasepct)
                : resolveDefaultBaseCapacityPct(tier, roles);

    return {
        ...userRecord,
        "Capacidade base (%)": explicitCap,
        atos_capacidadebasepct: explicitCap
    };
}

if (require.main === module) {
    const dryRun = process.argv.includes("--dry-run");
    const verify = process.argv.includes("--verify");
    seedRbacUsersAndParams({ dryRun, verify })
        .then((res) => {
            console.log(JSON.stringify(res, null, 2));
        })
        .catch((err) => {
            console.error("MASTER DATA SEED ERROR:", err.message || err);
            process.exit(1);
        });
}

module.exports = {
    DEFAULT_USER_SEEDS,
    isLegacyPersonaString,
    isGenericRoleString,
    resolveDefaultBaseCapacityPct,
    buildUserSeedWithCapacity,
    parseHumanProfileRecord,
    buildSeedUserPayloads,
    seedRbacUsersAndParams
};
