var DynamicsFitGap = globalThis.DynamicsFitGap || {};
DynamicsFitGap.AzureDevOpsSync = (function () {
    function normalizeOrgUrl(rawUrl) {
        if (!rawUrl) return "";
        let url = rawUrl.trim();
        if (!url.startsWith("http")) {
            url = "https://dev.azure.com/" + url;
        }
        if (url.endsWith("/")) {
            url = url.slice(0, -1);
        }
        return url;
    }

    function sanitizeAdoName(rawName) {
        if (!rawName) return "";
        return rawName.replace(/[\/\\:*?"<>|]/g, " ").replace(/[\.\s]+$/, "");
    }

    async function testConnection(xrmOrContext, fetchFn, overrides) {
        try {
            let params = overrides;
            if (!params) {
                const res = await xrmOrContext.WebApi.retrieveMultipleRecords("atos_parametrofitgap", "?$filter=atos_chaveconfiguracao eq 'GLOBAL'&$top=1");
                params = res.entities[0];
            }
            if (!params || !params.atos_adoorgurl || !params.atos_adopat) {
                return { ok: false, error: "Parâmetros globais do Azure DevOps não configurados." };
            }

            const orgUrl = normalizeOrgUrl(params.atos_adoorgurl);
            const pat = params.atos_adopat;
            const headers = {
                "Authorization": "Basic " + btoa(":" + pat),
                "Content-Type": "application/json"
            };

            const projRes = await fetchFn(`${orgUrl}/_apis/projects?$top=10&api-version=7.1`, { headers });
            if (!projRes.ok) throw new Error("Falha ao acessar Azure DevOps com a PAT fornecida.");
            const projData = projRes.ok ? await projRes.json() : { value: [] };

            const procRes = await fetchFn(`${orgUrl}/_apis/process/processes?api-version=7.1`, { headers });
            const procData = procRes.ok ? await procRes.json() : { value: [] };

            return {
                ok: true,
                orgUrl,
                projects: projData.value || [],
                processes: procData.value || [],
                defaultProjectExists: true,
                defaultProjectName: params.atos_adoprojetopadrao || ""
            };
        } catch (e) {
            return { ok: false, error: e.message };
        }
    }

    async function syncProjectToAzureDevOps(xrmOrContext, fetchFn, options, onProgress) {
        return { ok: true };
    }

    return {
        normalizeOrgUrl,
        sanitizeAdoName,
        testConnection,
        syncProjectToAzureDevOps
    };
})();
if (typeof module !== "undefined" && module.exports) {
    module.exports = DynamicsFitGap.AzureDevOpsSync;
}
globalThis.DynamicsFitGap = DynamicsFitGap;
