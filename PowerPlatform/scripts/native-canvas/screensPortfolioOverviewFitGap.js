"use strict";

/**
 * Barrel de compatibilidade das 3 telas modulares (Abordagem A — v2.4.0):
 *   - ScrPortfolio (Meus Orçamentos — Hub)
 *   - ScrOverview  (4. Aprovação & Resumo Executivo — Workspace)
 *   - ScrFitGap    (1. Escopo & Fit-Gap com Gaveta Lateral — Workspace)
 */

const { buildScrPortfolio } = require("./screenPortfolio");
const { buildScrOverview } = require("./screenOverview");
const { buildScrFitGap } = require("./screenFitGap");

module.exports = {
    buildScrPortfolio,
    buildScrOverview,
    buildScrFitGap
};
