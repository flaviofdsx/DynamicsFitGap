var DynamicsFitGap = globalThis.DynamicsFitGap || {};
DynamicsFitGap.AzureDevOpsSync = (function () {
    function normalizeOrgUrl(rawUrl) {
        if (!rawUrl) return "";
        let url = rawUrl.trim();
        if (!url.startsWith("http")) url = "https://dev.azure.com/" + url;
        if (url.endsWith("/")) url = url.slice(0, -1);
        return url;
    }

    function sanitizeAdoName(rawName) {
        if (!rawName) return "";
        return rawName.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").replace(/[\.\s]+$/, "");
    }

    function sanitizeFinancial(text) {
        if (!text) return "";
        return text.replace(/R\$\s?[\d.,]+/gi, "[CONFIDENCIAL]").replace(/custos?/gi, "esforço").replace(/tarifas?/gi, "perfil");
    }

    async function testConnection(xrmOrContext, fetchFn, overrides) {
        try {
            let params = overrides;
            if (!params || !params.atos_adoorgurl) {
                const res = await fetchFn("/api/data/v9.2/atos_parametrofitgaps?$filter=atos_chaveconfiguracao eq 'GLOBAL'&$top=1");
                const data = await res.json();
                params = data.value ? data.value[0] : overrides;
            }
            if (!params || !params.atos_adoorgurl || !params.atos_adopat) return { ok: false, error: "Parâmetros globais não configurados." };

            const orgUrl = normalizeOrgUrl(params.atos_adoorgurl);
            const authHeader = "Basic " + btoa(unescape(encodeURIComponent(":" + params.atos_adopat)));
            const getHeaders = { "Authorization": authHeader, "Accept": "application/json" };
            const adoFetch = async (url, init, urlForError) => {
                try { return await fetchFn(url, init); } catch(e) {
                    if (/failed to fetch|networkerror|load failed/i.test(e.message)) {
                        throw new Error("Falha de rede/TLS ao conectar em " + (urlForError || orgUrl) + " pelo navegador (Failed to fetch). Verifique se há entrada antiga de dev.azure.com no arquivo C:\\Windows\\System32\\drivers\\etc\\hosts (ex.: 13.107.42.20) ou bloqueio de DNS/VPN.");
                    }
                    throw e;
                }
            };
            const projRes = await adoFetch(`${orgUrl}/_apis/projects?$top=10&api-version=7.1`, { headers: getHeaders }, orgUrl);
            if (!projRes.ok) throw new Error("Falha de autenticação no Azure DevOps.");
            const projData = await projRes.json();
            
            const procRes = await adoFetch(`${orgUrl}/_apis/process/processes?api-version=7.1`, { headers: getHeaders });
            const procData = procRes.ok ? await procRes.json() : { value: [] };
            
            let dpExists = false;
            if (params.atos_adoprojetopadrao) {
                const dpRes = await adoFetch(`${orgUrl}/_apis/projects/${encodeURIComponent(params.atos_adoprojetopadrao)}?api-version=7.1`, { headers: getHeaders });
                dpExists = dpRes.ok;
            } else {
                dpExists = true;
            }
            return { ok: true, orgUrl, projects: projData.value || [], processes: procData.value || [], defaultProjectExists: dpExists, defaultProjectName: params.atos_adoprojetopadrao || "" };
        } catch (e) {
            return { ok: false, error: e.message };
        }
    }

    async function syncProjectToAzureDevOps(xrmOrContext, fetchFn, options, onProgress) {
        const emitProgress = (msg, pct) => { if (onProgress) onProgress(msg, pct); };
        const warnings = [];
        const unresolvableEmails = new Set();
        try {
            emitProgress("Lendo dados do projeto...", 5);
            // 1. OData Reads
            const odata = async (path) => {
                const r = await fetchFn(`/api/data/v9.2/${path}`);
                if (!r.ok) throw new Error(`OData Error: ${path}`);
                const payload = await r.json();
                return (payload && Array.isArray(payload.value)) ? payload.value : payload;
            };
            const paramArr = await odata("atos_parametrofitgaps?$filter=atos_chaveconfiguracao eq 'GLOBAL' and statecode eq 0");
            if (!paramArr.length) throw new Error("Parâmetros globais não encontrados.");
            const params = paramArr[0];
            const orgUrl = normalizeOrgUrl(params.atos_adoorgurl);
            const pat = params.atos_adopat;
            const authHeader = "Basic " + btoa(":" + pat);
            const getHeaders = { "Authorization": authHeader, "Accept": "application/json" };
            const jsonPostHeaders = { "Authorization": authHeader, "Content-Type": "application/json" };
            const patchWiHeaders = { "Authorization": authHeader, "Content-Type": "application/json-patch+json" };
            const adoFetch = async (url, init, urlForError) => {
                try { return await fetchFn(url, init); } catch(e) {
                    if (/failed to fetch|networkerror|load failed/i.test(e.message)) {
                        throw new Error("Falha de rede/TLS ao conectar em " + (urlForError || orgUrl) + " pelo navegador (Failed to fetch). Verifique se há entrada antiga de dev.azure.com no arquivo C:\\Windows\\System32\\drivers\\etc\\hosts (ex.: 13.107.42.20) ou bloqueio de DNS/VPN.");
                    }
                    throw e;
                }
            };

            const project = await odata(`atos_projetos(${options.projectId})`);
            const rawStage = String(project.atos_etapacomercial || project.atos_statusaprovacao || "").trim();
            if (rawStage.toLowerCase() !== "go" && project.atos_statusaprovacao !== 100000003) {
                throw new Error(`Projeto não está aprovado em Go (etapa atual: ${rawStage || "indefinida"}).`);
            }
            
            const alocacoes = await odata(`atos_alocacaonominals?$filter=_atos_projeto_value eq ${options.projectId} and statecode eq 0`);
            if (!alocacoes.length) throw new Error("Projeto não possui alocações nominais.");
            
            const users = await odata("atos_usuariofitgaps?$filter=statecode eq 0");
            const requirements = await odata(`atos_requisitos?$filter=_atos_projeto_value eq ${options.projectId} and statecode eq 0&$orderby=atos_ordem asc`);
            const items = await odata(`atos_fitgapitems?$filter=statecode eq 0`);
            const projItems = items.filter(i => i._atos_requisito_value === options.projectId || requirements.some(r => r.atos_requisitoid === i._atos_requisito_value));
            const activities = await odata(`atos_estimativadeatividades?$filter=statecode eq 0`);
            const taxes = await odata(`atos_taxadecomplexidades?$filter=statecode eq 0`);
            let cSeg = 0;
            if (project.atos_coeficientedeseguranca !== undefined && project.atos_coeficientedeseguranca !== null) cSeg = project.atos_coeficientedeseguranca;
            else if (project.atos_coeficienteseguranca !== undefined && project.atos_coeficienteseguranca !== null) cSeg = project.atos_coeficienteseguranca;
            const safety = 1 + (cSeg / 100);
            
            emitProgress("Verificando projeto no Azure DevOps...", 15);
            const targetProj = sanitizeAdoName(options.targetProject || project.atos_nomedoprojeto);
            const encProj = encodeURIComponent(targetProj);
            let projGuid = null;
            let syncMeta = project.atos_adosyncmeta ? JSON.parse(project.atos_adosyncmeta) : { rqFeatureMap: {}, itemStoryMap: {} };
            if (syncMeta.orgUrl !== orgUrl || syncMeta.targetProject !== targetProj) {
                syncMeta = { orgUrl, targetProject: targetProj, rqFeatureMap: {}, itemStoryMap: {}, counts: { epics: 0, features: 0, stories: 0 } };
            }
            

            if (options.provMode === "CRIAR_NOVO_PROJETO") {
                const getRes = await adoFetch(`${orgUrl}/_apis/projects/${encProj}?api-version=7.1`, { headers: getHeaders });
                if (getRes.status === 404) {
                    const procRes = await adoFetch(`${orgUrl}/_apis/process/processes?api-version=7.1`, { headers: getHeaders });
                    const procs = (await procRes.json()).value || [];
                    const process = procs.find(p => p.name === params.atos_adoprocesso) || procs[0];
                    const postRes = await adoFetch(`${orgUrl}/_apis/projects?api-version=7.1`, {
                        method: "POST", headers: jsonPostHeaders,
                        body: JSON.stringify({ name: targetProj, description: "Gerado pelo Estimatix", capabilities: { versioncontrol: { sourceControlType: "Git" }, processTemplate: { templateTypeId: process ? process.id : "" } } })
                    });
                    const op = await postRes.json();
                    let status = op.status;
                    let attempts = 0;
                    while (status !== "succeeded" && attempts < 20) {
                        await new Promise(r => setTimeout(r, options.pollIntervalMs || 2000));
                        const poll = await adoFetch(`${orgUrl}/_apis/operations/${op.id}?api-version=7.1`, { headers: getHeaders });
                        status = (await poll.json()).status;
                        attempts++;
                    }
                }
            } else {
                const getRes = await adoFetch(`${orgUrl}/_apis/projects/${encProj}?api-version=7.1`, { headers: getHeaders });
                if (!getRes.ok) throw new Error("Projeto existente não encontrado no Azure DevOps.");
                projGuid = (await getRes.json()).id;
                
                const projFolder = sanitizeAdoName(((project.atos_codigoproposta ? project.atos_codigoproposta + " - " : "") + (project.atos_nomedoprojeto || "Projeto"))).slice(0, 110) || "Estimatix";
                const areaBase = sanitizeAdoName(params.atos_adoareabase || "");
                
                if (areaBase) {
                    await adoFetch(`${orgUrl}/${encProj}/_apis/wit/classificationnodes/areas?api-version=7.1`, { method: "POST", headers: jsonPostHeaders, body: JSON.stringify({ name: areaBase }) });
                }
                const areaUrl = `${orgUrl}/${encProj}/_apis/wit/classificationnodes/areas${areaBase ? "/" + encodeURIComponent(areaBase) : ""}?api-version=7.1`;
                const areaRes = await adoFetch(areaUrl, { method: "POST", headers: jsonPostHeaders, body: JSON.stringify({ name: projFolder }) });
                
                let effectiveAreaPath = targetProj;
                if (areaRes.status === 200 || areaRes.status === 201 || areaRes.status === 409) {
                    effectiveAreaPath = areaBase ? `${targetProj}\\${areaBase}\\${projFolder}` : `${targetProj}\\${projFolder}`;
                }

                const teamName = `Estimatix - ${projFolder}`;
                const teamRes = await adoFetch(`${orgUrl}/_apis/projects/${projGuid}/teams?api-version=7.1`, { method: "POST", headers: jsonPostHeaders, body: JSON.stringify({ name: teamName }) });
                
                if (teamRes.status === 401 || teamRes.status === 403 || !teamRes.ok) {
                    warnings.push("Aviso: PAT não tem permissão para criar Teams. Usando Board padrão.");
                } else {
                    const teamData = await teamRes.json();
                    if (teamData && teamData.name) {
                        const patchTeamRes = await adoFetch(`${orgUrl}/${encProj}/${encodeURIComponent(teamData.name)}/_apis/work/teamsettings/teamfieldvalues?api-version=7.1`, {
                            method: "PATCH", headers: jsonPostHeaders, body: JSON.stringify({ defaultValue: effectiveAreaPath, values: [{ value: effectiveAreaPath, includeChildren: true }] })
                        });
                        syncMeta.boardUrl = `${orgUrl}/${encProj}/_boards/board/t/${encodeURIComponent(teamData.name)}/Stories`;
                    }
                }
                syncMeta.effectiveAreaPath = effectiveAreaPath;
            }

            emitProgress("Resolvendo Work Item Types...", 30);
            const witRes = await adoFetch(`${orgUrl}/${encProj}/_apis/wit/workitemtypes?api-version=7.1`, { headers: getHeaders });
            const wits = (witRes.ok ? await witRes.json() : {value:[]}).value || [];
            const witNames = wits.map(w => w.name);
            let [epicType, featureType, storyType] = (params.atos_adomapeamentotipos || "Epic;Feature;User Story").split(";");
            if (!witNames.includes(epicType)) epicType = witNames.find(n => n === "Epic" || n === "Issue") || "Task";
            if (!witNames.includes(featureType)) featureType = witNames.find(n => n === "Feature" || n === "Requirement" || n === "Issue") || "Task";
            if (!witNames.includes(storyType)) storyType = witNames.find(n => n === "User Story" || n === "Product Backlog Item" || n === "Task") || "Task";

            emitProgress("Processando Work Items...", 40);
const patchWi = async (wiType, id, ops, email) => {
                let currentOps = [...ops];
                if (syncMeta.effectiveAreaPath && !currentOps.some(o => o.path === "/fields/System.AreaPath")) {
                    currentOps.push({ op: "add", path: "/fields/System.AreaPath", value: syncMeta.effectiveAreaPath });
                }
                const isCreate = !id;
                let url = isCreate ? `${orgUrl}/${encProj}/_apis/wit/workitems/$${encodeURIComponent(wiType)}?api-version=7.1` : `${orgUrl}/${encProj}/_apis/wit/workitems/${id}?api-version=7.1`;
                
                // Assign
                if (email && !unresolvableEmails.has(email.toLowerCase())) {
                    currentOps.push({ op: "add", path: "/fields/System.AssignedTo", value: email });
                }

                let res = await adoFetch(url, { method: isCreate ? "POST" : "PATCH", headers: patchWiHeaders, body: JSON.stringify(currentOps) });
                if (res.status === 400 && email && !unresolvableEmails.has(email.toLowerCase())) {
                    // Scenario 3B: Retry without email
                    unresolvableEmails.add(email.toLowerCase());
                    warnings.push(`Aviso: E-mail não encontrado no ADO (${email}). Criando sem alocação.`);
                    currentOps = currentOps.filter(o => o.path !== "/fields/System.AssignedTo");
                    const htmlOp = currentOps.find(o => o.path === "/fields/System.Description");
                    if (htmlOp) htmlOp.value += "<br/><b>Responsável: Não alocado (ADO 400)</b>";
                    res = await adoFetch(url, { method: isCreate ? "POST" : "PATCH", headers: patchWiHeaders, body: JSON.stringify(currentOps) });
                }
                
                // Retry without Effort if rejected
                if (res.status === 400 && currentOps.some(o => o.path.includes("Effort") || o.path.includes("OriginalEstimate"))) {
                    currentOps = currentOps.filter(o => !o.path.includes("Effort") && !o.path.includes("OriginalEstimate") && !o.path.includes("StoryPoints"));
                    res = await adoFetch(url, { method: isCreate ? "POST" : "PATCH", headers: patchWiHeaders, body: JSON.stringify(currentOps) });
                }

                if (!res.ok) throw new Error(`Falha ao salvar $${encodeURIComponent(wiType)}: ${res.status} - ${await res.text()}`);
                return await res.json();
            };

            // EPIC
            let epicTitle = project.atos_nomedoprojeto || "Projeto Sincronizado";
            if (project.atos_codigoproposta && project.atos_codigowbs) epicTitle = `[${project.atos_codigoproposta} • WBS: ${project.atos_codigowbs}] ${project.atos_nomedoprojeto}`;
            else if (project.atos_codigoproposta || project.atos_codigowbs) epicTitle = `[${project.atos_codigoproposta || project.atos_codigowbs}] ${project.atos_nomedoprojeto}`;
            const epicName = sanitizeFinancial(epicTitle);
            const pmAloc = alocacoes.find(a => ((a.atos_papelprojeto || "").toUpperCase().includes("PM") || (a.atos_cargosigla || "").toUpperCase().startsWith("PM")));
            const epicEmail = pmAloc ? pmAloc.atos_emailprofissional : null;
            let epicOps = [
                { op: "add", path: "/fields/System.Title", value: epicName },
                { op: "add", path: "/fields/System.Description", value: (function() {
                    let epicDesc = sanitizeFinancial(project.atos_descricao || "");
                    const descLines = [];
                    if (project.atos_codigoproposta) descLines.push(`<b>Código da Proposta:</b> ${project.atos_codigoproposta}`);
                    if (project.atos_codigowbs) descLines.push(`<b>Código WBS:</b> ${project.atos_codigowbs}`);
                    if (project.atos_cliente) descLines.push(`<b>Cliente:</b> ${project.atos_cliente}`);
                    if (descLines.length) epicDesc = descLines.join("<br/>") + "<br/><br/>" + epicDesc;
                    return epicDesc || sanitizeFinancial("Gerado via DynamicsFitGap");
                })() }
            ];
            if (epicEmail && !users.some(u => (u.atos_email || "").trim().toLowerCase() === epicEmail.trim().toLowerCase())) {
                warnings.push(`Aviso: PM ${epicEmail} não encontrado localmente. Epic sem alocação.`);
            }
            const epicEmailFinal = (epicEmail && users.some(u => (u.atos_email || "").trim().toLowerCase() === epicEmail.trim().toLowerCase())) ? epicEmail : null;
            const epicWi = await patchWi(epicType, syncMeta.epicId, epicOps, epicEmailFinal);
            syncMeta.epicId = epicWi.id;
            syncMeta.epicUrl = epicWi._links ? epicWi._links.html.href : "";
            if (!syncMeta.epicId) syncMeta.counts.epics = 1;

            // Features and Stories
            const currentRqIds = new Set();
            const currentItemIds = new Set();
            let featCount = 0;
            let storyCount = 0;

            for (let i = 0; i < requirements.length; i++) {
                const rq = requirements[i];
                const rqCode = rq.atos_codigorq || ("RQ-" + (i + 1));
                currentRqIds.add(rq.atos_requisitoid);
                const featTitle = sanitizeFinancial(`${rqCode} — ${rq.atos_titulo || "Requisito"}`);
                const rqEmailRaw = rq.atos_responsavelentrega;
                let rqEmail = null;
                if (rqEmailRaw && rqEmailRaw !== "Não atribuído") {
                    const u = users.find(u => (u.atos_nomecompleto || "").trim().toLowerCase() === rqEmailRaw.trim().toLowerCase());
                    if (u) rqEmail = u.atos_email;
                    else warnings.push(`Aviso: ${rqEmailRaw} sem email. Feature sem alocação.`);
                } else if (pmAloc) {
                    rqEmail = pmAloc.atos_emailprofissional;
                }

                let desc = sanitizeFinancial(rq.atos_descricao || "");

                let rqAvgHours = 0;
                let rqOptHours = 0;
                let rqPessHours = 0;
                
                const reqActs = activities.filter(a => a._atos_requisito_value === rq.atos_requisitoid);
                const rqItems = projItems.filter(item => item._atos_requisito_value === rq.atos_requisitoid);

                let totalItemsDirectAvg = 0;
                rqItems.forEach(item => {
                    let opt = item.atos_horasotimistasmedidas || 0;
                    let pess = item.atos_horaspessimistasmedidas || 0;
                    if (!opt && !pess) {
                        const tax = taxes.find(t => t.atos_categoria === item.atos_categoria && t.atos_complexidade === item.atos_complexidade);
                        if (tax) {
                            opt = tax.atos_horasotimistas || 0;
                            pess = tax.atos_horaspessimistas || 0;
                        }
                    }
                    item._optHours = opt;
                    item._pessHours = pess;
                    item._avgHours = (opt + pess) / 2;
                    totalItemsDirectAvg += item._avgHours;
                });

                if (reqActs.length > 0) {
                    reqActs.forEach(a => {
                        rqAvgHours += a.atos_horasajustadas !== null && a.atos_horasajustadas !== undefined ? a.atos_horasajustadas : (a.atos_esforcoprovavelh || 0);
                        rqOptHours += (a.atos_esforcootimistah || 0);
                        rqPessHours += (a.atos_esforcopessimistah || 0);
                    });
                } else {
                    rqAvgHours = totalItemsDirectAvg;
                    rqOptHours = rqItems.reduce((acc, i) => acc + i._optHours, 0);
                    rqPessHours = rqItems.reduce((acc, i) => acc + i._pessHours, 0);
                }
                const rqSoldHours = Number((rqAvgHours * safety).toFixed(1));

                if (rqSoldHours > 0) desc += `<br/><b>Horas Vendidas Totais:</b> ${rqSoldHours} h`;
                if (!rqEmail) desc += "<br/><b>Responsável: Não alocado</b>";

                let featOps = [
                    { op: "add", path: "/fields/System.Title", value: featTitle },
                    { op: "add", path: "/fields/System.Description", value: desc }
                ];
                if (rqSoldHours > 0) {
                    featOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Scheduling.Effort", value: rqSoldHours });
                }
                if (!syncMeta.rqFeatureMap[rq.atos_requisitoid] && epicWi.url) {
                    featOps.push({ op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Hierarchy-Reverse", url: epicWi.url } });
                }
                const featWi = await patchWi(featureType, syncMeta.rqFeatureMap[rq.atos_requisitoid], featOps, rqEmail);
                syncMeta.rqFeatureMap[rq.atos_requisitoid] = featWi.id;
                featCount++;

                /* duplicate declaration removed */
                if (rqItems.length === 0) {
                    // Consolidated story
                    const sId = rq.atos_requisitoid + "_consolidado";
                    currentItemIds.add(sId);
                    let sDesc = sanitizeFinancial(rq.atos_descricao || "");
                    if (!rqEmail) sDesc += "<br/><b>Responsável: Não alocado</b>";
                    let sOps = [
                        { op: "add", path: "/fields/System.Title", value: sanitizeFinancial(`${rqCode}.1 — Escopo consolidado: ${rq.atos_titulo || "Requisito"}`) },
                        { op: "add", path: "/fields/System.Tags", value: "Dynamics 365" }
                    ];
                    if (rqSoldHours > 0) {
                        sOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Scheduling.Effort", value: rqSoldHours });
                        sOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Scheduling.OriginalEstimate", value: rqAvgHours });
                        sDesc += `<br/><b>Otimista / Provável / Pessimista:</b> ${rqOptHours}h / ${rqAvgHours}h / ${rqPessHours}h`;
                        sDesc += `<br/><b>Quota Horas Vendidas:</b> ${rqSoldHours}h`;
                    }
                    sOps.push({ op: "add", path: "/fields/System.Description", value: sDesc });
                    if (!syncMeta.itemStoryMap[sId] && featWi.url) {
                        sOps.push({ op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Hierarchy-Reverse", url: featWi.url } });
                    }
                    const sWi = await patchWi(storyType, syncMeta.itemStoryMap[sId], sOps, rqEmail);
                    syncMeta.itemStoryMap[sId] = sWi.id;
                    storyCount++;
                } else {
                    for (let j = 0; j < rqItems.length; j++) {
                        const item = rqItems[j];
                        currentItemIds.add(item.atos_fitgapitemid);
                        const sTitle = sanitizeFinancial(`${rqCode}.${j + 1} — ${item.atos_descricao}`);
                        let storyEmail = rqEmail;
                        if (!rqEmail || rq.atos_responsavelentrega === "Não atribuído" || !rq.atos_responsavelentrega) {
                            if (item.atos_categoria === "Desenvolvimento") {
                                const devAloc = alocacoes.find(a => a.atos_emailprofissional && (a.atos_papelprojeto.toLowerCase().includes("dev") || a.atos_papelprojeto.toLowerCase().includes("ad")));
                                if (devAloc) storyEmail = devAloc.atos_emailprofissional;
                            }
                        }
                        
                        let opt = item._optHours;
                        let pess = item._pessHours;
                        const avg = item._avgHours;
                        
                        let storySoldHours = 0;
                        if (totalItemsDirectAvg > 0) {
                            storySoldHours = Math.round(((avg / totalItemsDirectAvg) * rqSoldHours) * 10) / 10;
                        } else if (rqItems.length > 0) {
                            storySoldHours = Math.round((rqSoldHours / rqItems.length) * 10) / 10;
                        }

                        let sDesc = sanitizeFinancial(rq.atos_descricao || "");
                        if (!rqEmail) sDesc += "<br/><b>Responsável: Não alocado</b>";
                        if (storySoldHours > 0) {
                            sDesc += `<br/><b>Otimista / Provável / Pessimista:</b> ${opt}h / ${avg}h / ${pess}h`;
                            sDesc += `<br/><b>Quota Horas Vendidas:</b> ${storySoldHours}h`;
                        }

                        // Reparenting
                        let sOps = [
                            { op: "add", path: "/fields/System.Title", value: sTitle },
                            { op: "add", path: "/fields/System.Description", value: sDesc },
                            { op: "add", path: "/fields/System.Tags", value: "Dynamics 365" }
                        ];
                        if (storySoldHours > 0) {
                            sOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Scheduling.Effort", value: storySoldHours });
                            sOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Scheduling.OriginalEstimate", value: avg });
                        }
                        if (syncMeta.itemStoryMap[item.atos_fitgapitemid]) {
                            const exWiRes = await adoFetch(`${orgUrl}/${encProj}/_apis/wit/workitems/${syncMeta.itemStoryMap[item.atos_fitgapitemid]}?$expand=relations&api-version=7.1`, { headers: getHeaders });
                            if (exWiRes.ok) {
                                const exWi = await exWiRes.json();
                                const relIdx = (exWi.relations || []).findIndex(r => r.rel === "System.LinkTypes.Hierarchy-Reverse");
                                if (relIdx >= 0 && featWi.url) {
                                    const currParentUrl = exWi.relations[relIdx].url;
                                    if (currParentUrl !== featWi.url) {
                                        sOps.push({ op: "remove", path: `/relations/${relIdx}` });
                                        sOps.push({ op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Hierarchy-Reverse", url: featWi.url } });
                                    }
                                }
                            }
                        } else if (featWi.url) {
                            sOps.push({ op: "add", path: "/relations/-", value: { rel: "System.LinkTypes.Hierarchy-Reverse", url: featWi.url } });
                        }

                        const sWi = await patchWi(storyType, syncMeta.itemStoryMap[item.atos_fitgapitemid], sOps, storyEmail);
                        syncMeta.itemStoryMap[item.atos_fitgapitemid] = sWi.id;
                        storyCount++;
                    }
                }
            }

            // Removed scope tags
            for (const oldRqId of Object.keys(syncMeta.rqFeatureMap)) {
                if (!currentRqIds.has(oldRqId)) {
                    await patchWi(featureType, syncMeta.rqFeatureMap[oldRqId], [{ op: "add", path: "/fields/System.Tags", value: "Escopo Removido Estimatix" }], null);
                }
            }
            for (const oldItemId of Object.keys(syncMeta.itemStoryMap)) {
                if (!currentItemIds.has(oldItemId)) {
                    await patchWi(storyType, syncMeta.itemStoryMap[oldItemId], [{ op: "add", path: "/fields/System.Tags", value: "Escopo Removido Estimatix" }], null);
                }
            }

            emitProgress("Finalizando...", 95);
            syncMeta.counts = { epics: 1, features: featCount, stories: storyCount };
            syncMeta.summary = `Epic #${syncMeta.epicId} • ${new Date().toISOString()} • ${featCount} Features • ${storyCount} Stories`;
            syncMeta.syncedAt = new Date().toISOString();
            syncMeta.boardUrl = `${orgUrl}/${encProj}/_boards/board`;

            await fetchFn(`/api/data/v9.2/atos_projetos(${options.projectId})`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ atos_adoboardurl: syncMeta.boardUrl, atos_adosyncmeta: JSON.stringify(syncMeta) })
            });

            emitProgress("Concluído!", 100);
            return { ok: true, summary: syncMeta.summary, warnings, boardUrl: syncMeta.boardUrl, epicUrl: syncMeta.epicUrl };

        } catch (e) {
            return { ok: false, error: e.message, warnings };
        }
    }

    return { normalizeOrgUrl, sanitizeAdoName, sanitizeFinancial, testConnection, syncProjectToAzureDevOps };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DynamicsFitGap.AzureDevOpsSync;
globalThis.DynamicsFitGap = DynamicsFitGap;
