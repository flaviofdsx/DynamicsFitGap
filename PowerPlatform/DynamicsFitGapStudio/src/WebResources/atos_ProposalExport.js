var DynamicsFitGap = window.DynamicsFitGap || {};

DynamicsFitGap.Proposals = (function () {
    "use strict";

    var state = {
        projects: [],
        data: null,
        generatedCode: "",
        busy: false
    };

    var projectFields = [
        "atos_nomedoprojeto",
        "atos_cliente",
        "atos_datadeinicio",
        "atos_coeficientedeseguranca",
        "atos_margem",
        "atos_impostos",
        "atos_detalhesproposta"
    ].join(",");

    function onLoad() {
        document.getElementById("project").addEventListener("change", onProjectChanged);
        document.getElementById("saveProposal").addEventListener("click", function () {
            saveProposalSettings().catch(function (error) {
                showStatus("Não foi possível salvar as condições: " + error.message, true);
            });
        });
        document.getElementById("technicalWord").addEventListener("click", function () {
            exportDocument("technical", "word");
        });
        document.getElementById("technicalPdf").addEventListener("click", function () {
            exportDocument("technical", "pdf");
        });
        document.getElementById("commercialWord").addEventListener("click", function () {
            exportDocument("commercial", "word");
        });
        document.getElementById("commercialPdf").addEventListener("click", function () {
            exportDocument("commercial", "pdf");
        });
        document.getElementById("proposalCode").addEventListener("input", updateButtons);
        document.getElementById("proposalVersion").addEventListener("input", updateButtons);
        document.getElementById("validityDays").addEventListener("input", updateButtons);
        proposalInputIds().forEach(function (id) {
            document.getElementById(id).addEventListener("input", updateButtons);
        });

        loadProjects().catch(function (error) {
            showStatus("Não foi possível carregar os projetos: " + error.message, true);
        });
    }

    function getXrm() {
        if (DynamicsFitGap && typeof DynamicsFitGap.getXrm === "function") {
            return DynamicsFitGap.getXrm();
        }
        if (window.parent && window.parent.Xrm) {
            return window.parent.Xrm;
        }
        if (window.Xrm) {
            return window.Xrm;
        }
        throw new Error("O contexto do Dataverse não está disponível nesta página.");
    }

    async function loadProjects() {
        setBusy(true);
        try {
            var result = await getXrm().WebApi.retrieveMultipleRecords(
                "atos_projeto",
                "?$select=atos_projetoid,atos_nomedoprojeto,atos_cliente&$filter=statecode eq 0&$orderby=atos_nomedoprojeto asc&$top=5000");
            state.projects = result.entities || [];

            var select = document.getElementById("project");
            state.projects.forEach(function (project) {
                var option = document.createElement("option");
                option.value = normalizeGuid(project.atos_projetoid);
                option.textContent = project.atos_nomedoprojeto || "Projeto sem nome";
                select.appendChild(option);
            });

            var initialId = detectInitialProjectId();
            if (initialId && state.projects.some(function (p) { return normalizeGuid(p.atos_projetoid) === initialId; })) {
                select.value = initialId;
                await onProjectChanged();
                return;
            }
            showStatus(state.projects.length ? "Selecione um projeto para preparar as propostas." : "Nenhum projeto ativo foi encontrado.", false);
        } finally {
            setBusy(false);
        }
    }

    function detectInitialProjectId() {
        if (DynamicsFitGap && typeof DynamicsFitGap.detectFormContext === "function") {
            var ctx = DynamicsFitGap.detectFormContext();
            if (ctx.id && (!ctx.entityName || ctx.entityName === "atos_projeto")) {
                return ctx.id;
            }
        }
        try {
            var params = new URLSearchParams(window.location.search || "");
            var id = normalizeGuid(params.get("data") || params.get("id") || "");
            if (id) return id;
            if (window.parent && window.parent.Xrm && window.parent.Xrm.Page &&
                window.parent.Xrm.Page.data && window.parent.Xrm.Page.data.entity) {
                if ((window.parent.Xrm.Page.data.entity.getEntityName() || "").toLowerCase() === "atos_projeto") {
                    return normalizeGuid(window.parent.Xrm.Page.data.entity.getId());
                }
            }
        } catch (_err) {}
        return "";
    }

    async function onProjectChanged() {
        var projectId = document.getElementById("project").value;
        state.data = null;
        updateButtons();
        if (!projectId) {
            showStatus("Selecione um projeto para continuar.", false);
            return;
        }

        setBusy(true);
        showStatus("Carregando requisitos, estimativas, perfis e cronograma...", false);
        try {
            state.data = await loadProjectData(projectId);
            var generatedCode = "FITGAP-" + new Date().getFullYear() + "-" + projectId.substring(0, 8).toUpperCase();
            var proposal = state.data.proposal;
            document.getElementById("proposalCode").value = proposal.code || generatedCode;
            document.getElementById("proposalVersion").value = proposal.version;
            document.getElementById("validityDays").value = proposal.validityDays;
            document.getElementById("additionalChargePercent").value = formatPercentInput(proposal.additionalChargePercent);
            document.getElementById("taxDetails").value = formatTaxLines(proposal.taxes);
            setProposalDetails(proposal.details);
            state.generatedCode = generatedCode;
            updateButtons();
            showStatus(
                state.data.requirements.length + " requisito(s), " +
                state.data.estimates.length + " atividade(s) e " +
                state.data.schedule.length + " linha(s) de cronograma carregados.",
                false);
        } catch (error) {
            showStatus("Falha ao carregar os dados do projeto: " + error.message, true);
        } finally {
            setBusy(false);
        }
    }

    async function loadProjectData(projectId) {
        var xrm = getXrm();
        var project = await xrm.WebApi.retrieveRecord(
            "atos_projeto",
            projectId,
            "?$select=" + projectFields);
        var safety = requiredPercentValue(project.atos_coeficientedeseguranca, "coeficiente de segurança");
        var margin = requiredPercentValue(project.atos_margem, "margem");
        var storedTax = numberOrNull(project.atos_impostos);
        if (storedTax === null) {
            throw new Error("Informe o percentual total de impostos nos parâmetros do projeto.");
        }
        var taxRate = percentValue(storedTax);
        var requirementFetch = [
            "<fetch count='5000'>",
            "<entity name='atos_requisito'>",
            "<attribute name='atos_requisitoid'/>",
            "<attribute name='atos_codigorq'/>",
            "<attribute name='atos_titulo'/>",
            "<attribute name='atos_descricao'/>",
            "<attribute name='atos_processo'/>",
            "<attribute name='atos_tipofitgap'/>",
            "<attribute name='atos_prioridade'/>",
            "<attribute name='atos_ordem'/>",
            "<filter type='and'>",
            "<condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_projeto' operator='eq' value='", projectId, "'/>",
            "</filter>",
            "<order attribute='atos_ordem'/>",
            "<order attribute='atos_codigorq'/>",
            "</entity>",
            "</fetch>"
        ].join("");
        var estimateFetch = [
            "<fetch count='5000'>",
            "<entity name='atos_estimativadeatividade'>",
            "<attribute name='atos_estimativadeatividadeid'/>",
            "<attribute name='atos_nomedaatividade'/>",
            "<attribute name='atos_tipodeatividade'/>",
            "<attribute name='atos_esforcootimistah'/>",
            "<attribute name='atos_esforcoprovavelh'/>",
            "<attribute name='atos_esforcopessimistah'/>",
            "<attribute name='atos_horasajustadas'/>",
            "<attribute name='atos_ordem'/>",
            "<attribute name='atos_perfilprofissional'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_requisitoid'/>",
            "<attribute name='atos_codigorq'/>",
            "<attribute name='atos_ordem'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "<link-entity name='atos_perfilprofissional' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>",
            "<attribute name='atos_nomedoperfil'/>",
            "<attribute name='atos_custoporhora'/>",
            "<attribute name='atos_valordevendaporhora'/>",
            "<attribute name='atos_capacidadeparalela'/>",
            "<attribute name='atos_horasprodutivaspordia'/>",
            "</link-entity>",
            "</entity>",
            "</fetch>"
        ].join("");
        var holidaysPromise = (typeof DynamicsFitGap !== "undefined" && DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.loadHolidays)
            ? DynamicsFitGap.Schedule.loadHolidays(projectId)
            : Promise.resolve([]);
        var results = await Promise.all([
            retrieveFetchXml("atos_requisito", requirementFetch),
            retrieveFetchXml("atos_estimativadeatividade", estimateFetch),
            loadProjectSchedule(projectId),
            holidaysPromise
        ]);
        var requirements = results[0].map(function (row) {
            return {
                id: normalizeGuid(row.atos_requisitoid),
                code: row.atos_codigorq || "RQ sem código",
                title: row.atos_titulo || row.atos_codigorq || "Requisito sem título",
                description: row.atos_descricao || "",
                process: row.atos_processo || "",
                fitGapType: row.atos_tipofitgap || "",
                priority: row.atos_prioridade || "",
                order: numberValue(row.atos_ordem, 0)
            };
        });
        var estimates = results[1].map(function (row) {
            var adjusted = numberOrNull(row.atos_horasajustadas);
            var optimistic = numberOrNull(row.atos_esforcootimistah);
            var probable = numberValue(row.atos_esforcoprovavelh, 0);
            var pessimistic = numberOrNull(row.atos_esforcopessimistah);
            var hours = adjusted !== null
                ? adjusted
                : (optimistic !== null && pessimistic !== null
                    ? (optimistic + pessimistic) / 2
                    : probable);
            var formattedType = row["atos_tipodeatividade@OData.Community.Display.V1.FormattedValue"] || row.atos_tipodeatividade || "";
            var rawCostRate = numberValue(row["pf.atos_custoporhora"], 0);
            var rawSaleRate = numberValue(row["pf.atos_valordevendaporhora"], 0);
            return {
                id: normalizeGuid(row.atos_estimativadeatividadeid),
                requirementId: normalizeGuid(row["rq.atos_requisitoid"]),
                requirementCode: row["rq.atos_codigorq"] || row.atos_codigorq || "",
                requirementOrder: numberValue(row["rq.atos_ordem"], 0),
                activityName: row.atos_nomedaatividade || formattedType || "Atividade",
                activityType: formattedType,
                activityOrder: numberValue(row.atos_ordem, 0),
                optimisticHours: optimistic,
                probableHours: probable,
                pessimisticHours: pessimistic,
                hours: hours,
                profileId: normalizeGuid(row._atos_perfilprofissional_value),
                profileName: row["pf.atos_nomedoperfil"] || "",
                costRate: rawCostRate,
                saleRate: rawSaleRate > 0 ? rawSaleRate : rawCostRate,
                capacity: numberValue(row["pf.atos_capacidadeparalela"], 1),
                dailyHours: numberValue(row["pf.atos_horasprodutivaspordia"], 8)
            };
        }).filter(function (row) { return row.hours > 0; });
        var schedule = results[2];
        var holidays = results[3] || [];
        if (!schedule.length && estimates.length &&
            typeof DynamicsFitGap !== "undefined" && DynamicsFitGap.Schedule &&
            typeof DynamicsFitGap.Schedule.calculateSchedule === "function") {
            var startAt = parseDate(project.atos_datadeinicio) || new Date();
            var tasks = estimates.map(function (e) {
                return {
                    estimateId: e.id,
                    requirementId: e.requirementId,
                    requirementCode: e.requirementCode,
                    requirementOrder: e.requirementOrder,
                    activityName: e.activityName,
                    activityType: e.activityType,
                    activityOrder: e.activityOrder,
                    profileId: e.profileId || ("unassigned|" + e.id),
                    profileName: e.profileName || "A definir",
                    capacity: Math.max(1, Math.floor(e.capacity || 1)),
                    dailyHours: e.dailyHours > 0 && e.dailyHours <= 12 ? e.dailyHours : 8,
                    hours: e.hours
                };
            });
            schedule = DynamicsFitGap.Schedule.calculateSchedule(startAt, tasks, holidays).map(function (item) {
                return {
                    requirementCode: item.task.requirementCode,
                    activityName: item.task.activityName,
                    profileName: item.task.profileName,
                    hours: item.task.hours,
                    startDate: item.startAt.toISOString(),
                    endDate: item.finishAt.toISOString(),
                    parallelGroup: item.parallelGroup
                };
            });
        }

        var proposal = parseProposalConfiguration(
            project.atos_detalhesproposta,
            taxRate,
            project.atos_nomedoprojeto || "novo projeto",
            project.atos_cliente || "cliente");
        return {
            project: {
                id: normalizeGuid(projectId),
                name: project.atos_nomedoprojeto || "Projeto sem nome",
                client: project.atos_cliente || "Cliente",
                startDate: project.atos_datadeinicio || "",
                safety: safety,
                margin: margin,
                tax: sum(proposal.taxes, function (tax) { return tax.percent; }),
                additionalChargePercent: proposal.additionalChargePercent,
                taxes: proposal.taxes
            },
            proposal: proposal,
            requirements: requirements,
            estimates: estimates,
            schedule: schedule,
            holidays: holidays
        };
    }

    async function loadProjectSchedule(projectId) {
        var scheduleFetch = [
            "<fetch count='5000'>",
            "<entity name='atos_itemdecronograma'>",
            "<attribute name='atos_datadeinicio'/>",
            "<attribute name='atos_datadetermino'/>",
            "<attribute name='atos_esforcohoras'/>",
            "<attribute name='atos_grupodeparalelismo'/>",
            "<link-entity name='atos_estimativadeatividade' from='atos_estimativadeatividadeid' to='atos_estimativadeatividade' alias='est' link-type='inner'>",
            "<attribute name='atos_estimativadeatividadeid'/>",
            "<attribute name='atos_nomedaatividade'/>",
            "<attribute name='atos_tipodeatividade'/>",
            "<attribute name='atos_perfilprofissional'/>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_codigorq'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "<link-entity name='atos_perfilprofissional' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>",
            "<attribute name='atos_nomedoperfil'/>",
            "</link-entity>",
            "</link-entity>",
            "<order attribute='atos_datadeinicio'/>",
            "</entity>",
            "</fetch>"
        ].join("");
        var rows = await retrieveFetchXml("atos_itemdecronograma", scheduleFetch);
        return rows.map(function (row) {
            return {
                requirementCode: row["rq.atos_codigorq"] || "",
                activityName: row["est.atos_nomedaatividade"] || row["est.atos_tipodeatividade"] || "Atividade",
                profileName: row["pf.atos_nomedoperfil"] || "A definir",
                hours: numberValue(row.atos_esforcohoras, 0),
                startDate: row.atos_datadeinicio || "",
                endDate: row.atos_datadetermino || "",
                parallelGroup: numberValue(row.atos_grupodeparalelismo, 0)
            };
        }).sort(function (left, right) {
            return dateSortValue(left.startDate) - dateSortValue(right.startDate) ||
                left.requirementCode.localeCompare(right.requirementCode);
        });
    }

    function proposalInputIds() {
        return [
            "proposalCode",
            "proposalVersion",
            "validityDays",
            "proposalObjective",
            "proposalScope",
            "proposalAssumptions",
            "proposalResponsibilities",
            "proposalDeliverables",
            "proposalRisks",
            "proposalDuration",
            "proposalPayment",
            "proposalBilling",
            "additionalChargePercent",
            "taxDetails"
        ];
    }

    function parseProposalConfiguration(raw, taxRate, projectName, clientName) {
        var defaults = {
            schemaVersion: 1,
            code: "",
            version: "1.0",
            validityDays: 30,
            additionalChargePercent: 0.05,
            taxes: defaultTaxes(taxRate),
            details: defaultProposalDetails(projectName, clientName)
        };
        if (!raw) {
            return defaults;
        }

        var saved;
        try {
            saved = JSON.parse(raw);
        } catch (error) {
            throw new Error("As configurações salvas da proposta não são JSON válido.");
        }
        if (!saved || typeof saved !== "object" || Array.isArray(saved) ||
            (saved.schemaVersion !== undefined && saved.schemaVersion > 1)) {
            throw new Error("A versão das configurações salvas da proposta não é compatível.");
        }
        var additional = saved.additionalChargePercent === undefined
            ? defaults.additionalChargePercent
            : Number(saved.additionalChargePercent);
        if (!Number.isFinite(additional) || additional < 0) {
            throw new Error("O adicional percentual salvo é inválido.");
        }
        var taxes = saved.taxes === undefined ? defaults.taxes : saved.taxes;
        validateTaxes(taxes);
        taxes = taxes.map(function (tax) {
            return { name: tax.name.trim(), percent: Number(tax.percent) };
        });
        var savedDetails = saved.details || {};
        var details = {};
        Object.keys(defaults.details).forEach(function (key) {
            details[key] = typeof savedDetails[key] === "string"
                ? savedDetails[key]
                : defaults.details[key];
        });
        var validityDays = saved.validityDays === undefined ? 30 : Number(saved.validityDays);
        if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > 3650) {
            throw new Error("A validade salva da proposta deve estar entre 1 e 3.650 dias.");
        }
        return {
            schemaVersion: 1,
            code: typeof saved.code === "string" ? saved.code : "",
            version: typeof saved.version === "string" ? saved.version : "1.0",
            validityDays: validityDays,
            additionalChargePercent: additional,
            taxes: taxes,
            details: details
        };
    }

    function defaultTaxes(taxRate) {
        if (Math.abs(taxRate - 0.1105) < 0.0000001) {
            return [
                { name: "PIS", percent: 0.0065 },
                { name: "COFINS", percent: 0.03 },
                { name: "Tributos adicionais não detalhados", percent: 0.074 }
            ];
        }
        return taxRate > 0 ? [{ name: "Impostos informados no projeto", percent: taxRate }] : [];
    }

    function defaultProposalDetails(projectName, clientName) {
        return {
            objective: "Esta proposta apresenta os serviços e estimativas do projeto '" +
                projectName + "' para '" + clientName + "', com base nos requisitos cadastrados.",
            scope: "O escopo compreende os itens Fit-Gap e as atividades estimadas por requisito neste projeto. Solicitações não cadastradas devem ser avaliadas como mudança de escopo.",
            assumptions: "A estimativa considera os requisitos, atividades, horas, perfis e parâmetros registrados neste projeto. Mudanças nessas informações podem alterar esforço, prazo e preço.",
            responsibilities: "Contratante: fornecer acessos, informações e disponibilidade para validações. Fornecedor: executar as atividades previstas, comunicar impedimentos e apresentar os entregáveis para aceite.",
            deliverables: "Os entregáveis correspondem às atividades e requisitos descritos na proposta técnica, sujeitos aos critérios de aceite acordados entre as partes.",
            risks: "Atrasos no fornecimento de acessos, dados ou validações podem impactar a sequência das atividades e a data de conclusão estimada.",
            estimatedDuration: "Prazo e datas são calculados automaticamente na aba Cronograma com base no esforço, nas dependências entre atividades e na capacidade dos perfis.",
            paymentTerms: "Condições e prazo de pagamento: a definir e formalizar entre as partes antes da contratação.",
            billingMilestones: "Parcelas, percentuais e marcos de faturamento: a definir e formalizar entre as partes."
        };
    }

    function setProposalDetails(details) {
        var ids = {
            objective: "proposalObjective",
            scope: "proposalScope",
            assumptions: "proposalAssumptions",
            responsibilities: "proposalResponsibilities",
            deliverables: "proposalDeliverables",
            risks: "proposalRisks",
            estimatedDuration: "proposalDuration",
            paymentTerms: "proposalPayment",
            billingMilestones: "proposalBilling"
        };
        Object.keys(ids).forEach(function (key) {
            document.getElementById(ids[key]).value = details[key];
        });
    }

    function readProposalConfiguration() {
        var code = document.getElementById("proposalCode").value.trim();
        var version = document.getElementById("proposalVersion").value.trim();
        var validityDays = Number(document.getElementById("validityDays").value);
        if (!code || !version || !Number.isInteger(validityDays) || validityDays < 1 || validityDays > 3650) {
            throw new Error("Informe código, versão e validade entre 1 e 3.650 dias.");
        }
        var additionalPercent = parseLocaleNumber(document.getElementById("additionalChargePercent").value);
        if (!Number.isFinite(additionalPercent) || additionalPercent < 0) {
            throw new Error("O adicional deve ser um percentual maior ou igual a zero.");
        }
        var taxes = parseTaxLines(document.getElementById("taxDetails").value);
        var taxRate = sum(taxes, function (tax) { return tax.percent; });
        if (taxRate >= 1) {
            throw new Error("A soma dos impostos deve ser menor que 100%.");
        }
        var defaults = state.data.proposal.details;
        return {
            schemaVersion: 1,
            code: code,
            version: version,
            validityDays: validityDays,
            additionalChargePercent: additionalPercent / 100,
            taxes: taxes,
            details: {
                objective: document.getElementById("proposalObjective").value.trim() || defaults.objective,
                scope: document.getElementById("proposalScope").value.trim() || defaults.scope,
                assumptions: document.getElementById("proposalAssumptions").value.trim() || defaults.assumptions,
                responsibilities: document.getElementById("proposalResponsibilities").value.trim() || defaults.responsibilities,
                deliverables: document.getElementById("proposalDeliverables").value.trim() || defaults.deliverables,
                risks: document.getElementById("proposalRisks").value.trim() || defaults.risks,
                estimatedDuration: document.getElementById("proposalDuration").value.trim() || defaults.estimatedDuration,
                paymentTerms: document.getElementById("proposalPayment").value.trim() || defaults.paymentTerms,
                billingMilestones: document.getElementById("proposalBilling").value.trim() || defaults.billingMilestones
            }
        };
    }

    function parseTaxLines(value) {
        var taxes = String(value || "").split(/\r?\n/).map(function (line, index) {
            var trimmed = line.trim();
            if (!trimmed) {
                return null;
            }
            var parts = trimmed.split(";");
            if (parts.length !== 2 || !parts[0].trim()) {
                throw new Error("Linha " + (index + 1) + " de impostos: use Nome; percentual.");
            }
            var percent = parseLocaleNumber(parts[1]);
            if (!Number.isFinite(percent) || percent < 0) {
                throw new Error("Linha " + (index + 1) + " de impostos: informe percentual válido.");
            }
            return { name: parts[0].trim(), percent: percent / 100 };
        }).filter(Boolean);
        validateTaxes(taxes);
        return taxes;
    }

    function validateTaxes(taxes) {
        if (!Array.isArray(taxes) || taxes.some(function (tax) {
            return !tax || typeof tax.name !== "string" || !tax.name.trim() ||
                typeof tax.percent !== "number" || !Number.isFinite(tax.percent) || tax.percent < 0;
        })) {
            throw new Error("A lista de impostos salva contém valores inválidos.");
        }
        if (sum(taxes, function (tax) { return Number(tax.percent); }) >= 1) {
            throw new Error("A soma dos impostos deve ser menor que 100%.");
        }
    }

    function parseLocaleNumber(value) {
        var normalized = String(value === null || value === undefined ? "" : value)
            .trim()
            .replace(/\s/g, "")
            .replace(",", ".");
        return normalized ? Number(normalized) : NaN;
    }

    function requiredPercentValue(value, label) {
        var number = numberOrNull(value);
        if (number === null || percentValue(number) < 0) {
            throw new Error("Informe um valor válido e não negativo para " + label + " nos parâmetros do projeto.");
        }
        return percentValue(number);
    }

    function formatPercentInput(value) {
        return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })
            .format((value || 0) * 100);
    }

    function formatTaxLines(taxes) {
        return taxes.map(function (tax) {
            return tax.name + "; " + formatPercentInput(tax.percent);
        }).join("\n");
    }

    async function retrieveFetchXml(entityName, fetchXml) {
        var result = await getXrm().WebApi.retrieveMultipleRecords(
            entityName,
            "?fetchXml=" + encodeURIComponent(fetchXml));
        return result.entities || [];
    }

    function updateButtons() {
        var ready = !!state.data && !state.busy &&
            !!document.getElementById("proposalCode").value.trim() &&
            !!document.getElementById("proposalVersion").value.trim() &&
            Number(document.getElementById("validityDays").value) > 0;
        ["technicalWord", "technicalPdf", "commercialWord", "commercialPdf"].forEach(function (id) {
            document.getElementById(id).disabled = !ready;
        });
        document.getElementById("saveProposal").disabled = !state.data || state.busy;
    }

    function setBusy(busy) {
        state.busy = busy;
        document.getElementById("project").disabled = busy;
        proposalInputIds().forEach(function (id) {
            document.getElementById(id).disabled = busy;
        });
        updateButtons();
    }

    function showStatus(message, isError) {
        var status = document.getElementById("status");
        status.textContent = message;
        status.className = isError ? "status error" : "status";
    }

    async function saveProposalSettings() {
        if (!state.data || state.busy) {
            return;
        }
        var config = readProposalConfiguration();
        var taxRate = sum(config.taxes, function (tax) { return tax.percent; });
        setBusy(true);
        showStatus("Salvando os dados da proposta no projeto...", false);
        try {
            await getXrm().WebApi.updateRecord("atos_projeto", state.data.project.id, {
                atos_detalhesproposta: JSON.stringify(config),
                atos_impostos: taxRate * 100,
                atos_adicional: config.additionalChargePercent * 100
            });
            state.data.proposal = config;
            state.data.project.tax = taxRate;
            state.data.project.additionalChargePercent = config.additionalChargePercent;
            state.data.project.taxes = config.taxes;
            showStatus("Condições da proposta salvas no projeto.", false);
        } finally {
            setBusy(false);
        }
    }

    async function exportDocument(kind, format) {
        if (!state.data || state.busy) {
            return;
        }
        try {
            await saveProposalSettings();
            if (kind === "technical") {
                state.data.schedule = await loadProjectSchedule(state.data.project.id);
            }
            var metadata = {
                code: state.data.proposal.code,
                version: state.data.proposal.version,
                validityDays: state.data.proposal.validityDays,
                issueDate: new Date()
            };
            var blocks = kind === "technical"
                ? buildTechnicalDocument(state.data, metadata)
                : buildCommercialDocument(state.data, metadata);
            var name = fileName(state.data.project, metadata, kind);
            if (format === "word") {
                if (DynamicsFitGap.SemantixDocx && DynamicsFitGap.Engine && DynamicsFitGap.Templates &&
                    ((kind === "technical" && DynamicsFitGap.Templates.technicalDocxBase64) ||
                     (kind === "commercial" && DynamicsFitGap.Templates.commercialDocxBase64))) {
                    var desktopDoc = await DynamicsFitGap.Engine.exportProjectToDesktopJson(getXrm(), state.data.project.id);
                    var semantixBytes = kind === "technical"
                        ? await DynamicsFitGap.SemantixDocx.createTechnicalDocxBytes(desktopDoc)
                        : await DynamicsFitGap.SemantixDocx.createCommercialDocxBytes(desktopDoc);
                    downloadBlob(new Blob([semantixBytes], {
                        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    }), name + ".docx");
                } else {
                    downloadBlob(new Blob([createDocxBytes(blocks)], {
                        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    }), name + ".docx");
                }
                showStatus("Documento Word baixado: " + name + ".docx", false);
            } else {
                await downloadPdf(blocks, name);
                showStatus("Documento PDF baixado: " + name + ".pdf", false);
            }
        } catch (error) {
            showStatus("Não foi possível gerar a proposta: " + error.message, true);
        }
    }

    function ensureProposalDetails(data, metadata) {
        var projName = (data.project && data.project.name) || "novo projeto";
        var cliName = (data.project && data.project.client) || "cliente";
        var defaults = defaultProposalDetails(projName, cliName);
        var fromProposal = (data.proposal && data.proposal.details) || {};
        var fromMeta = (metadata && metadata.details) || {};
        var merged = {};
        Object.keys(defaults).forEach(function (k) {
            merged[k] = (fromMeta[k] && String(fromMeta[k]).trim()) ||
                (fromProposal[k] && String(fromProposal[k]).trim()) ||
                defaults[k];
        });
        return merged;
    }

    function buildTechnicalDocument(data, metadata) {
        if (data.project.safety < 0) {
            throw new Error("O coeficiente de segurança não pode ser negativo.");
        }
        var details = ensureProposalDetails(data, metadata);
        var blocks = coverBlocks(data, metadata, "Proposta Técnica");
        var totalBaseHours = sum(data.estimates, function (estimate) { return estimate.hours; });
        var safetyHours = totalBaseHours * data.project.safety;
        var bounds = scheduleBounds(data.schedule);
        var totalScheduleDays = scheduleDurationDays(data.schedule);
        blocks.push(
            heading("1. Sumário Executivo"),
            paragraph("Este documento apresenta a proposta técnica para " + data.project.name +
                ", destinada a " + data.project.client + ", com base nos requisitos, atividades, perfis profissionais e estimativas cadastrados no Dynamics FitGap Studio."),
            paragraph(data.requirements.length + " requisito(s), " + data.estimates.length +
                " atividade(s) estimada(s) e " + formatHours(totalBaseHours) +
                " hora(s) base. O coeficiente de segurança de " + formatPercent(data.project.safety) +
                " acrescenta " + formatHours(safetyHours) + " hora(s)."),
            paragraph(data.schedule.length
                ? "O cronograma calculado prevê início em " + formatDate(bounds.startDate) +
                    " e término em " + formatDate(bounds.endDate) +
                    (totalScheduleDays ? ", ao longo de " + totalScheduleDays + " dia(s) corrido(s)." : ".")
                : "O cronograma ainda não possui linhas geradas. Salve o projeto e as estimativas para recalculá-lo."),
            heading("2. Objetivo"),
            paragraph(details.objective),
            heading("3. Descritivo Técnico")
        );

        data.requirements.forEach(function (requirement, requirementIndex) {
            var requirementEstimates = estimatesForRequirement(data, requirement);
            var requirementHours = sum(requirementEstimates, function (estimate) { return estimate.hours; });
            var requirementSafety = requirementHours * data.project.safety;
            blocks.push(heading("3." + (requirementIndex + 1) + " " + requirement.code + " — " + requirement.title));
            if (requirement.process) {
                blocks.push(paragraph("Processo: " + requirement.process));
            }
            if (requirement.fitGapType) {
                blocks.push(paragraph("Tipo Fit-Gap: " + requirement.fitGapType));
            }
            if (requirement.priority) {
                blocks.push(paragraph("Prioridade: " + requirement.priority));
            }
            blocks.push(paragraph(requirement.description || "Descrição não informada para este requisito."));
            blocks.push(table(
                ["Atividade", "Tipo", "Perfil profissional", "Otimista (h)", "Provável (h)", "Pessimista (h)", "Esforço base (h)"],
                requirementEstimates.length
                    ? requirementEstimates.map(function (estimate) {
                        return [
                            estimate.activityName,
                            estimate.activityType || "—",
                            estimate.profileName || "A definir",
                            formatOptionalHours(estimate.optimisticHours),
                            formatHours(estimate.probableHours),
                            formatOptionalHours(estimate.pessimisticHours),
                            formatHours(estimate.hours)
                        ];
                    })
                    : [["Sem atividade estimada", "—", "—", "—", "—", "—", "0,0"]],
                [22, 12, 19, 10, 10, 10, 12]
            ));
            blocks.push(table(
                ["Composição do requisito", "Horas"],
                [
                    ["Esforço base", formatHours(requirementHours)],
                    ["Coeficiente de segurança (" + formatPercent(data.project.safety) + ")", formatHours(requirementSafety)],
                    ["Total estimado", formatHours(requirementHours + requirementSafety)]
                ],
                [70, 30]
            ));
        });

        blocks.push(
            heading("4. Distribuição de Horas"),
            table(
                ["Atividade", "Perfil profissional", "Horas base"],
                activityProfileRows(data),
                [38, 42, 20]
            ),
            table(
                ["Composição total", "Horas"],
                [
                    ["Esforço base", formatHours(totalBaseHours)],
                    ["Coeficiente de segurança (" + formatPercent(data.project.safety) + ")", formatHours(safetyHours)],
                    ["Total estimado", formatHours(totalBaseHours + safetyHours)]
                ],
                [70, 30]
            ),
            heading("5. Cronograma Macro")
        );
        if (data.schedule.length) {
            blocks.push(
                ganttBlock(data.schedule, data.holidays || []),
                table(
                    ["RQ", "Atividade", "Perfil", "Esforço (h)", "Início", "Término"],
                    data.schedule.map(function (item) {
                        return [
                            item.requirementCode,
                            item.activityName,
                            item.profileName,
                            formatHours(item.hours),
                            formatDate(item.startDate),
                            formatDate(item.endDate)
                        ];
                    }),
                    [12, 26, 19, 13, 15, 15]
                )
            );
        } else {
            blocks.push(paragraph("Cronograma indisponível: ainda não há itens de cronograma associados a este projeto."));
        }
        blocks.push(
            heading("6. Premissas e Considerações"),
            paragraph(details.assumptions),
            bullets([
                "A estimativa considera somente os requisitos e atividades cadastrados neste projeto.",
                "O esforço por atividade considera a média dos esforços otimista e pessimista quando ambos estão informados; caso contrário, utiliza o esforço provável.",
                "O coeficiente de segurança é aplicado individualmente a cada requisito e também é apresentado no total.",
                "As datas dependem dos perfis profissionais, da capacidade paralela, dos feriados e das horas produtivas configuradas."
            ]),
            heading("7. Fora do Escopo"),
            paragraph(details.scope),
            bullets([
                "Requisitos, atividades, integrações ou entregáveis não cadastrados neste projeto.",
                "Licenças, infraestrutura, viagens, atividades fora do horário comercial e suporte continuado, salvo acordo específico."
            ]),
            heading("8. Responsabilidades"),
            paragraph(details.responsibilities),
            heading("9. Entregáveis"),
            paragraph(details.deliverables),
            heading("10. Riscos"),
            paragraph(details.risks),
            bullets([
                "Atrasos na disponibilização de acessos, ambientes, dados ou validações podem alterar as datas previstas.",
                "Mudanças de escopo ou de premissas podem exigir revisão de esforço, preço e cronograma.",
                "O paralelismo real depende da disponibilidade dos perfis profissionais e das capacidades configuradas."
            ]),
            heading("11. Validade da Proposta"),
            paragraph("Esta proposta técnica é válida por " + metadata.validityDays +
                " dias a partir da data de emissão, salvo prorrogação acordada entre as partes."),
            heading("12. Carta de Aceite"),
            paragraph("Os abaixo assinados declaram que compreenderam o escopo, as premissas e as condições desta proposta técnica."),
            paragraph("Cliente: " + data.project.client + "     Pela Semantix: ______________________________"),
            paragraph("Data: ____/____/________")
        );
        return blocks;
    }

    function buildCommercialDocument(data, metadata) {
        var additional = numberValue(data.project.additionalChargePercent, 0);
        if (data.project.safety < 0 || data.project.margin < 0 || additional < 0) {
            throw new Error("O coeficiente de segurança, o adicional e a margem não podem ser negativos.");
        }
        var details = ensureProposalDetails(data, metadata);
        var blocks = coverBlocks(data, metadata, "Proposta Comercial");
        var totals = calculateCommercialTotals(data);
        var totalBaseHours = sum(data.estimates, function (estimate) { return estimate.hours; });
        var bounds = scheduleBounds(data.schedule);
        var endDate = bounds.endDate;
        var startDate = data.project.startDate || bounds.startDate;
        var taxes = Array.isArray(data.project.taxes)
            ? data.project.taxes
            : [{ name: "Impostos", percent: data.project.tax }];
        var taxSummary = taxes.map(function (tax) {
            return tax.name + " (" + formatPercent(tax.percent) + ")";
        }).join(", ") || "0%";
        blocks.push(
            heading("1. Sumário Executivo"),
            paragraph("Esta proposta comercial apresenta os valores dos serviços para " + data.project.name +
                ", destinados a " + data.project.client + ", calculados a partir dos esforços e perfis cadastrados."),
            table(
                ["Parâmetro", "Valor"],
                [
                    ["Esforço base", formatHours(totalBaseHours)],
                    ["Coeficiente de segurança", formatPercent(data.project.safety)],
                    ["Adicional", formatPercent(additional)],
                    ["Margem", formatPercent(data.project.margin)],
                    ["Impostos", taxSummary],
                    ["Total dos serviços", totals.valid ? money(totals.total) : "A definir"]
                ],
                [60, 40]
            ),
            heading("2. Escopo do Serviço"),
            paragraph(details.scope),
            paragraph("As atividades por requisito, perfil e cronograma estão detalhadas na proposta técnica correspondente."),
            heading("3. Validade da Proposta"),
            paragraph("Esta proposta comercial é válida por " + metadata.validityDays +
                " dias a partir da data de emissão, salvo prorrogação acordada por escrito entre as partes."),
            heading("4. Valores dos Serviços")
        );

        if (totals.missingProfiles.length) {
            blocks.push(paragraph(
                "Atenção: não há valor de venda por hora configurado para " +
                totals.missingProfiles.join(", ") +
                ". Os valores comerciais permanecem “A definir” até que as tarifas sejam cadastradas."
            ));
        }
        if (!totals.taxValid) {
            blocks.push(paragraph("Atenção: o percentual de impostos precisa ser menor que 100% para calcular os valores com impostos."));
        }
        if (!totals.hasEstimates) {
            blocks.push(paragraph("Atenção: não há atividades com esforço estimado para compor os valores comerciais."));
        }

        blocks.push(
            table(
                ["Perfil profissional", "Horas", "Tarifa venda/h", "Valor base", "Valor sem impostos", "Impostos", "Total c/ impostos"],
                totals.profileRows.map(function (row) {
                    return [
                        row.profile,
                        formatHours(row.hours),
                        moneyOrPending(row.saleRate),
                        moneyOrPending(row.base),
                        moneyOrPending(row.preTax),
                        moneyOrPending(row.tax),
                        moneyOrPending(row.total)
                    ];
                }),
                [22, 10, 14, 14, 14, 12, 14]
            ),
            table(
                ["Composição do preço", "Valor"],
                [
                    ["Valor base de venda", totals.valid ? money(totals.base) : "A definir"],
                    ["Coeficiente de segurança (" + formatPercent(data.project.safety) + ")", totals.valid ? money(totals.safety) : "A definir"],
                    ["Adicional (" + formatPercent(additional) + ")", totals.valid ? money(totals.additional) : "A definir"],
                    ["Margem (" + formatPercent(data.project.margin) + ")", totals.valid ? money(totals.margin) : "A definir"],
                    ["Valor sem impostos", totals.valid ? money(totals.preTax) : "A definir"],
                    ["Impostos (" + formatPercent(data.project.tax) + ")", totals.valid ? money(totals.tax) : "A definir"],
                    ["Total dos serviços com impostos", totals.valid ? money(totals.total) : "A definir"]
                ],
                [70, 30]
            ),
            heading("4.1 Detalhamento dos Impostos"),
            table(
                ["Imposto", "Alíquota", "Valor estimado"],
                totals.taxRows.map(function (row) {
                    return [row.name, formatPercent(row.percent), moneyOrPending(row.amount)];
                }),
                [50, 20, 30]
            ),
            heading("5. Valores por Requisito e Perfil"),
            table(
                ["RQ", "Atividade", "Perfil", "Horas base", "Segurança (h)", "Adicional", "Margem", "Impostos", "Total c/ impostos"],
                totals.requirementRows.map(function (row) {
                    return [
                        row.requirementCode,
                        row.activityName,
                        row.profile,
                        formatHours(row.hours),
                        formatHours(row.safetyHours),
                        moneyOrPending(row.additional),
                        moneyOrPending(row.margin),
                        moneyOrPending(row.tax),
                        moneyOrPending(row.total)
                    ];
                }),
                [8, 17, 14, 9, 10, 10, 10, 10, 12]
            ),
            heading("6. Prazo Contratual"),
            paragraph(startDate
                ? "O cronograma considera início previsto em " + formatDate(startDate) +
                    (endDate ? " e conclusão prevista em " + formatDate(endDate) + "." : ".")
                : "As datas de início e conclusão serão definidas após o preenchimento do cronograma."),
            paragraph(details.estimatedDuration),
            heading("7. Faturamento e Pagamento"),
            paragraph(details.billingMilestones),
            paragraph(details.paymentTerms),
            heading("8. Premissas Comerciais"),
            paragraph(details.assumptions),
            bullets([
                "Os valores consideram as tarifas de venda por hora configuradas para os perfis profissionais.",
                "O coeficiente de segurança e o adicional são aplicados ao valor base; a margem é aplicada em seguida e os impostos são calculados por gross-up sobre o valor sem impostos.",
                "Alterações de escopo, tarifa, esforço ou parâmetros comerciais podem modificar os valores apresentados."
            ]),
            heading("9. Carta de Aceite"),
            paragraph("A contratação será formalizada mediante aceite desta proposta e das condições comerciais acordadas entre as partes."),
            paragraph("Cliente: " + data.project.client + "     Pela Semantix: ______________________________"),
            paragraph("Data: ____/____/________")
        );
        return blocks;
    }

    function coverBlocks(data, metadata, title) {
        return [
            paragraph("SEMANTIX", "brand"),
            paragraph(title, "title"),
            paragraph(metadata.code + " — " + data.project.name, "subtitle"),
            paragraph("Cliente: " + data.project.client),
            paragraph("Versão " + metadata.version + " | " + formatDate(metadata.issueDate)),
            pageBreak()
        ];
    }

    function estimatesForRequirement(data, requirement) {
        return data.estimates.filter(function (estimate) {
            return estimate.requirementId === requirement.id ||
                estimate.requirementCode.toLowerCase() === requirement.code.toLowerCase();
        }).sort(function (left, right) {
            return left.activityOrder - right.activityOrder ||
                left.activityName.localeCompare(right.activityName);
        });
    }

    function activityProfileRows(data) {
        var groups = {};
        data.estimates.forEach(function (estimate) {
            var key = estimate.activityName + "\0" + (estimate.profileName || "A definir");
            if (!groups[key]) {
                groups[key] = { activity: estimate.activityName, profile: estimate.profileName || "A definir", hours: 0 };
            }
            groups[key].hours += estimate.hours;
        });
        var rows = Object.keys(groups).map(function (key) {
            var group = groups[key];
            return [group.activity, group.profile, formatHours(group.hours)];
        });
        return rows.length ? rows : [["Sem atividade estimada", "—", "0,0"]];
    }

    function calculateCommercialTotals(data) {
        var profiles = {};
        var requirements = {};
        var missingProfiles = {};
        data.estimates.forEach(function (estimate) {
            var key = estimate.profileId || estimate.profileName || "A definir";
            if (!profiles[key]) {
                profiles[key] = {
                    profile: estimate.profileName || "A definir",
                    hours: 0,
                    saleRate: estimate.saleRate,
                    costRate: estimate.costRate,
                    base: 0
                };
            }
            var profile = profiles[key];
            profile.hours += estimate.hours;
            if (profile.saleRate <= 0 && estimate.saleRate > 0) {
                profile.saleRate = estimate.saleRate;
            }
            if (profile.costRate <= 0 && estimate.costRate > 0) {
                profile.costRate = estimate.costRate;
            }
            if (profile.saleRate <= 0) {
                missingProfiles[profile.profile] = true;
            }

            var requirementKey = estimate.requirementCode + "\0" + estimate.activityName + "\0" + key;
            if (!requirements[requirementKey]) {
                requirements[requirementKey] = {
                    requirementCode: estimate.requirementCode || "RQ",
                    activityName: estimate.activityName,
                    profile: estimate.profileName || "A definir",
                    hours: 0,
                    base: 0
                };
            }
            requirements[requirementKey].hours += estimate.hours;
            if (estimate.saleRate > 0) {
                requirements[requirementKey].base += estimate.hours * estimate.saleRate;
            }
        });

        var safety = data.project.safety;
        var margin = data.project.margin;
        var additional = numberValue(data.project.additionalChargePercent, 0);
        var taxes = Array.isArray(data.project.taxes)
            ? data.project.taxes
            : [{ name: "Impostos", percent: data.project.tax }];
        var taxRate = sum(taxes, function (tax) { return Number(tax.percent); });
        var profileRows = [];
        var base = 0;
        Object.keys(profiles).forEach(function (key) {
            var profile = profiles[key];
            profile.base = profile.saleRate > 0 ? profile.hours * profile.saleRate : 0;
            base += profile.base;
            var preTax = profile.base * (1 + safety) * (1 + additional) * (1 + margin);
            var validTax = taxRate >= 0 && taxRate < 1;
            var total = validTax ? preTax / (1 - taxRate) : null;
            profileRows.push({
                profile: profile.profile,
                hours: profile.hours,
                saleRate: profile.saleRate > 0 ? profile.saleRate : null,
                base: profile.saleRate > 0 ? profile.base : null,
                preTax: profile.saleRate > 0 ? preTax : null,
                tax: profile.saleRate > 0 && validTax ? total - preTax : null,
                total: profile.saleRate > 0 ? total : null
            });
        });
        profileRows.sort(function (left, right) { return left.profile.localeCompare(right.profile); });

        var taxValid = taxRate >= 0 && taxRate < 1;
        var hasEstimates = data.estimates.length > 0;
        var valid = taxValid && hasEstimates && !Object.keys(missingProfiles).length;
        var preTaxTotal = base * (1 + safety) * (1 + additional) * (1 + margin);
        var totalAmount = valid ? preTaxTotal / (1 - taxRate) : null;
        var taxAmount = valid ? totalAmount - preTaxTotal : null;
        var taxRows = taxes.map(function (tax) {
            return {
                name: tax.name,
                percent: Number(tax.percent),
                amount: valid ? roundMoney(totalAmount * Number(tax.percent)) : null
            };
        });
        if (valid && taxRows.length) {
            var displayedTax = roundMoney(taxAmount);
            var displayedTaxParts = sum(taxRows, function (tax) { return tax.amount; });
            taxRows[taxRows.length - 1].amount = roundMoney(
                taxRows[taxRows.length - 1].amount + displayedTax - displayedTaxParts);
        }
        var requirementRows = Object.keys(requirements).map(function (key) {
            var row = requirements[key];
            var safetyHours = row.hours * safety;
            var additionalAmount = row.base * (1 + safety) * additional;
            var marginAmount = row.base * (1 + safety) * (1 + additional) * margin;
            var preTax = row.base * (1 + safety) * (1 + additional) * (1 + margin);
            var rowTotal = row.base > 0 && taxRate >= 0 && taxRate < 1
                ? preTax / (1 - taxRate)
                : null;
            return {
                requirementCode: row.requirementCode,
                activityName: row.activityName,
                profile: row.profile,
                hours: row.hours,
                safetyHours: safetyHours,
                additional: row.base > 0 ? additionalAmount : null,
                margin: row.base > 0 ? marginAmount : null,
                preTax: row.base > 0 ? preTax : null,
                tax: rowTotal === null ? null : rowTotal - preTax,
                total: rowTotal
            };
        }).sort(function (left, right) {
            return left.requirementCode.localeCompare(right.requirementCode) ||
                left.activityName.localeCompare(right.activityName) ||
                left.profile.localeCompare(right.profile);
        });

        return {
            valid: valid,
            taxValid: taxValid,
            hasEstimates: hasEstimates,
            missingProfiles: Object.keys(missingProfiles).sort(),
            base: valid ? base : null,
            safety: valid ? base * safety : null,
            additional: valid ? base * (1 + safety) * additional : null,
            margin: valid ? base * (1 + safety) * (1 + additional) * margin : null,
            preTax: valid ? preTaxTotal : null,
            tax: taxAmount,
            total: totalAmount,
            taxRows: taxRows,
            profileRows: profileRows,
            requirementRows: requirementRows
        };
    }

    function buildPdfDefinition(blocks) {
        var contentWidth = 595.28 - 84;
        var content = blocks.map(function (block) {
            if (block.type === "pagebreak") {
                return { text: "", pageBreak: "after" };
            }
            if (block.type === "table") {
                var weightTotal = sum(block.widths, function (width) { return width; }) || block.headers.length;
                var widths = block.widths.length
                    ? block.widths.map(function (width) { return contentWidth * width / weightTotal; })
                    : block.headers.map(function () { return "*"; });
                return {
                    table: {
                        headerRows: 1,
                        dontBreakRows: true,
                        widths: widths,
                        body: [block.headers.map(function (header) {
                            return { text: header, bold: true, color: "#ffffff" };
                        })].concat(block.rows)
                    },
                    layout: {
                        hLineColor: function () { return "#cbd5e1"; },
                        vLineColor: function () { return "#cbd5e1"; },
                        fillColor: function (rowIndex) { return rowIndex === 0 ? "#0b4f71" : null; },
                        paddingLeft: function () { return 5; },
                        paddingRight: function () { return 5; },
                        paddingTop: function () { return 4; },
                        paddingBottom: function () { return 4; }
                    },
                    margin: [0, 7, 0, 12],
                    fontSize: 8
                };
            }
            if (block.type === "gantt") {
                var pdfPng = renderGanttPng(block.items, block.holidays);
                if (pdfPng && pdfPng.dataUrl) {
                    return {
                        image: pdfPng.dataUrl,
                        width: contentWidth,
                        margin: [0, 6, 0, 12]
                    };
                }
                return { text: "" };
            }
            if (block.type === "bullets") {
                return {
                    ul: block.items,
                    margin: [0, 3, 0, 10],
                    fontSize: 9
                };
            }
            return {
                text: block.text,
                style: block.style,
                margin: block.style === "normal" ? [0, 2, 0, 7] : undefined
            };
        });
        return {
            pageSize: "A4",
            pageMargins: [42, 48, 42, 48],
            defaultStyle: {
                font: "Roboto",
                fontSize: 9,
                color: "#263238",
                lineHeight: 1.15
            },
            styles: {
                brand: { fontSize: 18, bold: true, color: "#0b4f71", margin: [0, 60, 0, 10] },
                title: { fontSize: 24, bold: true, color: "#0b4f71", margin: [0, 0, 0, 10] },
                subtitle: { fontSize: 14, color: "#334155", margin: [0, 0, 0, 14] },
                heading1: { fontSize: 14, bold: true, color: "#0b4f71", margin: [0, 14, 0, 6], keepWithNext: true }
            },
            content: content,
            footer: function (currentPage, pageCount) {
                return {
                    text: "Dynamics FitGap Studio  |  Página " + currentPage + " de " + pageCount,
                    alignment: "center",
                    fontSize: 8,
                    color: "#64748b",
                    margin: [0, 16, 0, 0]
                };
            }
        };
    }

    async function downloadPdf(blocks, name) {
        if (!window.pdfMake || typeof window.pdfMake.createPdf !== "function") {
            throw new Error("A biblioteca local de PDF não foi carregada. Atualize a solution e tente novamente.");
        }
        return window.pdfMake.createPdf(buildPdfDefinition(blocks)).download(name + ".pdf");
    }

    function createDocxBytes(blocks) {
        var ganttPng = null;
        blocks.forEach(function (b) {
            if (b.type === "gantt" && !ganttPng) {
                ganttPng = renderGanttPng(b.items, b.holidays);
            }
        });

        var documentXml = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">",
            "<w:body>",
            blocks.map(function (b) { return documentBlockXml(b, ganttPng); }).join(""),
            "<w:sectPr><w:pgSz w:w=\"11906\" w:h=\"16838\"/>",
            "<w:pgMar w:top=\"1020\" w:right=\"850\" w:bottom=\"1020\" w:left=\"850\" w:header=\"500\" w:footer=\"500\" w:gutter=\"0\"/>",
            "</w:sectPr></w:body></w:document>"
        ].join("");
        var stylesXml = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<w:styles xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">",
            "<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii=\"Arial\" w:hAnsi=\"Arial\"/><w:sz w:val=\"22\"/></w:rPr></w:rPrDefault>",
            "<w:pPrDefault><w:pPr><w:spacing w:after=\"120\" w:line=\"276\" w:lineRule=\"auto\"/></w:pPr></w:pPrDefault></w:docDefaults>",
            "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/></w:style>",
            "<w:style w:type=\"paragraph\" w:styleId=\"Title\"><w:name w:val=\"Title\"/><w:rPr><w:b/><w:color w:val=\"0B4F71\"/><w:sz w:val=\"52\"/></w:rPr></w:style>",
            "<w:style w:type=\"paragraph\" w:styleId=\"Heading1\"><w:name w:val=\"heading 1\"/><w:basedOn w:val=\"Normal\"/><w:next w:val=\"Normal\"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before=\"360\" w:after=\"140\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"0B4F71\"/><w:sz w:val=\"34\"/></w:rPr></w:style>",
            "<w:style w:type=\"paragraph\" w:styleId=\"Heading2\"><w:name w:val=\"heading 2\"/><w:basedOn w:val=\"Normal\"/><w:next w:val=\"Normal\"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before=\"260\" w:after=\"100\"/></w:pPr><w:rPr><w:b/><w:color w:val=\"155E75\"/><w:sz w:val=\"27\"/></w:rPr></w:style>",
            "<w:style w:type=\"paragraph\" w:styleId=\"Subtitle\"><w:name w:val=\"Subtitle\"/><w:rPr><w:color w:val=\"334155\"/><w:sz w:val=\"32\"/></w:rPr></w:style>",
            "</w:styles>"
        ].join("");
        var contentTypes = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">",
            "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>",
            "<Default Extension=\"xml\" ContentType=\"application/xml\"/>",
            "<Default Extension=\"png\" ContentType=\"image/png\"/>",
            "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>",
            "<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>",
            "</Types>"
        ].join("");
        var packageRels = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">",
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>",
            "</Relationships>"
        ].join("");
        var documentRels = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">",
            "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>",
            (ganttPng ? "<Relationship Id=\"rIdGantt\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/image\" Target=\"media/gantt.png\"/>" : ""),
            "</Relationships>"
        ].join("");
        var entries = [
            { name: "[Content_Types].xml", data: contentTypes },
            { name: "_rels/.rels", data: packageRels },
            { name: "word/document.xml", data: documentXml },
            { name: "word/styles.xml", data: stylesXml },
            { name: "word/_rels/document.xml.rels", data: documentRels }
        ];
        if (ganttPng && ganttPng.bytes && ganttPng.bytes.length) {
            entries.push({ name: "word/media/gantt.png", data: ganttPng.bytes });
        }
        return zipStored(entries);
    }

    function documentBlockXml(block, ganttPng) {
        if (block.type === "pagebreak") {
            return "<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>";
        }
        if (block.type === "gantt") {
            if (!ganttPng || !ganttPng.bytes || !ganttPng.bytes.length) {
                return "";
            }
            var maxEmuW = 5550000;
            var cx = Math.min(maxEmuW, ganttPng.width * 9525);
            var cy = Math.max(1, Math.round(cx * ganttPng.height / ganttPng.width));
            return [
                "<w:p><w:pPr><w:spacing w:before=\"100\" w:after=\"160\"/></w:pPr><w:r><w:drawing>",
                "<wp:inline xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\" distT=\"0\" distB=\"0\" distL=\"0\" distR=\"0\">",
                "<wp:extent cx=\"", cx, "\" cy=\"", cy, "\"/>",
                "<wp:docPr id=\"901\" name=\"Cronograma Gantt\"/>",
                "<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" noChangeAspect=\"1\"/></wp:cNvGraphicFramePr>",
                "<a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\">",
                "<a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">",
                "<pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">",
                "<pic:nvPicPr><pic:cNvPr id=\"901\" name=\"gantt.png\"/><pic:cNvPicPr/></pic:nvPicPr>",
                "<pic:blipFill><a:blip r:embed=\"rIdGantt\"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>",
                "<pic:spPr><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"", cx, "\" cy=\"", cy, "\"/></a:xfrm>",
                "<a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom></pic:spPr>",
                "</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>"
            ].join("");
        }
        if (block.type === "table") {
            var cols = block.headers.length;
            var grid = "";
            for (var index = 0; index < cols; index++) {
                grid += "<w:gridCol w:w=\"" + Math.floor(10200 / cols) + "\"/>";
            }
            var header = "<w:tr>" + block.headers.map(function (value) {
                return tableCellXml(value, true);
            }).join("") + "</w:tr>";
            var rows = block.rows.map(function (row) {
                return "<w:tr>" + row.map(function (value) {
                    return tableCellXml(value, false);
                }).join("") + "</w:tr>";
            }).join("");
            return "<w:tbl><w:tblPr><w:tblW w:w=\"5000\" w:type=\"pct\"/><w:tblBorders>" +
                "<w:top w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "<w:left w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "<w:bottom w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "<w:right w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "<w:insideH w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "<w:insideV w:val=\"single\" w:sz=\"4\" w:color=\"CBD5E1\"/>" +
                "</w:tblBorders><w:tblCellMar><w:top w:w=\"70\" w:type=\"dxa\"/><w:left w:w=\"70\" w:type=\"dxa\"/>" +
                "<w:bottom w:w=\"70\" w:type=\"dxa\"/><w:right w:w=\"70\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr>" +
                "<w:tblGrid>" + grid + "</w:tblGrid>" + header + rows + "</w:tbl>";
        }
        if (block.type === "bullets") {
            return block.items.map(function (value) {
                return "<w:p><w:pPr><w:ind w:left=\"360\" w:hanging=\"220\"/></w:pPr><w:r><w:t xml:space=\"preserve\">" +
                    xmlEncode("• " + value) + "</w:t></w:r></w:p>";
            }).join("");
        }

        var style = block.style === "title" ? "<w:pStyle w:val=\"Title\"/>" :
            block.style === "subtitle" ? "<w:pStyle w:val=\"Subtitle\"/>" :
            block.style === "heading1" ? "<w:pStyle w:val=\"Heading1\"/>" :
            block.style === "heading2" ? "<w:pStyle w:val=\"Heading2\"/>" :
            "";
        var text = xmlEncode(block.text || "").replace(/\n/g, "</w:t></w:r><w:r><w:br/><w:t xml:space=\"preserve\">");
        var runProperties = block.style === "brand"
            ? "<w:rPr><w:b/><w:color w:val=\"0B4F71\"/><w:sz w:val=\"30\"/></w:rPr>"
            : "";
        return "<w:p>" + (style ? "<w:pPr>" + style + "</w:pPr>" : "") +
            "<w:r>" + runProperties + "<w:t xml:space=\"preserve\">" + text + "</w:t></w:r></w:p>";
    }

    function tableCellXml(value, header) {
        var shading = header ? "<w:shd w:fill=\"0B4F71\"/>" : "";
        var color = header ? "<w:color w:val=\"FFFFFF\"/>" : "";
        var bold = header ? "<w:b/>" : "";
        return "<w:tc><w:tcPr>" + shading + "<w:vAlign w:val=\"center\"/></w:tcPr>" +
            "<w:p><w:pPr><w:spacing w:after=\"0\"/></w:pPr><w:r><w:rPr>" + bold + color +
            "<w:sz w:val=\"17\"/></w:rPr><w:t xml:space=\"preserve\">" + xmlEncode(value) +
            "</w:t></w:r></w:p></w:tc>";
    }

    function zipStored(entries) {
        var encoder = new TextEncoder();
        var localParts = [];
        var centralParts = [];
        var offset = 0;
        var crcTable = makeCrcTable();
        entries.forEach(function (entry) {
            var name = encoder.encode(entry.name);
            var data = entry.data instanceof Uint8Array ? entry.data : encoder.encode(entry.data);
            var crc = crc32(data, crcTable);
            var local = new Uint8Array(30 + name.length + data.length);
            var localView = new DataView(local.buffer);
            localView.setUint32(0, 0x04034b50, true);
            localView.setUint16(4, 20, true);
            localView.setUint16(6, 0x0800, true);
            localView.setUint16(8, 0, true);
            localView.setUint16(10, 0, true);
            localView.setUint16(12, 33, true);
            localView.setUint32(14, crc, true);
            localView.setUint32(18, data.length, true);
            localView.setUint32(22, data.length, true);
            localView.setUint16(26, name.length, true);
            localView.setUint16(28, 0, true);
            local.set(name, 30);
            local.set(data, 30 + name.length);
            localParts.push(local);

            var central = new Uint8Array(46 + name.length);
            var centralView = new DataView(central.buffer);
            centralView.setUint32(0, 0x02014b50, true);
            centralView.setUint16(4, 20, true);
            centralView.setUint16(6, 20, true);
            centralView.setUint16(8, 0x0800, true);
            centralView.setUint16(10, 0, true);
            centralView.setUint16(12, 0, true);
            centralView.setUint16(14, 33, true);
            centralView.setUint32(16, crc, true);
            centralView.setUint32(20, data.length, true);
            centralView.setUint32(24, data.length, true);
            centralView.setUint16(28, name.length, true);
            centralView.setUint16(30, 0, true);
            centralView.setUint16(32, 0, true);
            centralView.setUint16(34, 0, true);
            centralView.setUint16(36, 0, true);
            centralView.setUint32(38, 0, true);
            centralView.setUint32(42, offset, true);
            central.set(name, 46);
            centralParts.push(central);
            offset += local.length;
        });

        var centralSize = centralParts.reduce(function (total, part) { return total + part.length; }, 0);
        var end = new Uint8Array(22);
        var endView = new DataView(end.buffer);
        endView.setUint32(0, 0x06054b50, true);
        endView.setUint16(4, 0, true);
        endView.setUint16(6, 0, true);
        endView.setUint16(8, entries.length, true);
        endView.setUint16(10, entries.length, true);
        endView.setUint32(12, centralSize, true);
        endView.setUint32(16, offset, true);
        endView.setUint16(20, 0, true);
        return concatenate(localParts.concat(centralParts, [end]));
    }

    function makeCrcTable() {
        var table = new Uint32Array(256);
        for (var index = 0; index < 256; index++) {
            var value = index;
            for (var bit = 0; bit < 8; bit++) {
                value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
            }
            table[index] = value >>> 0;
        }
        return table;
    }

    function crc32(bytes, table) {
        var value = 0xffffffff;
        for (var index = 0; index < bytes.length; index++) {
            value = table[(value ^ bytes[index]) & 0xff] ^ (value >>> 8);
        }
        return (value ^ 0xffffffff) >>> 0;
    }

    function concatenate(parts) {
        var length = parts.reduce(function (total, part) { return total + part.length; }, 0);
        var result = new Uint8Array(length);
        var offset = 0;
        parts.forEach(function (part) {
            result.set(part, offset);
            offset += part.length;
        });
        return result;
    }

    function downloadBlob(blob, name) {
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = name;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function paragraph(text, style) {
        return { type: "paragraph", text: text || "", style: style || "normal" };
    }

    function heading(text) {
        return paragraph(text, "heading1");
    }

    function table(headers, rows, widths) {
        return { type: "table", headers: headers, rows: rows, widths: widths || [] };
    }

    function bullets(items) {
        return { type: "bullets", items: items };
    }

    function ganttBlock(items, holidays) {
        return { type: "gantt", items: items || [], holidays: holidays || [] };
    }

    function buildGanttTimeline(items, holidays) {
        var palette = [
            [11, 79, 113],
            [29, 112, 184],
            [15, 118, 110],
            [109, 40, 217],
            [180, 83, 9],
            [190, 24, 93],
            [67, 56, 202],
            [3, 105, 161]
        ];
        var valid = (items || []).map(function (it) {
            var s = parseDate(it.startDate);
            var e = parseDate(it.endDate);
            if (!s || !e) return null;
            return {
                requirementCode: it.requirementCode || "RQ",
                activityName: it.activityName || "Atividade",
                profileName: it.profileName || "A definir",
                hours: it.hours || 0,
                startDay: new Date(s.getFullYear(), s.getMonth(), s.getDate()),
                endDay: new Date(e.getFullYear(), e.getMonth(), e.getDate())
            };
        }).filter(Boolean);
        if (!valid.length) return null;

        var firstDay = valid.reduce(function (m, i) { return i.startDay < m ? i.startDay : m; }, valid[0].startDay);
        var lastDay = valid.reduce(function (m, i) { return i.endDay > m ? i.endDay : m; }, valid[0].endDay);
        var totalDays = Math.max(1, Math.floor((lastDay.getTime() - firstDay.getTime()) / 86400000) + 1);
        var colors = {};
        var cIdx = 0;
        valid.forEach(function (i) {
            if (!colors[i.profileName]) {
                colors[i.profileName] = palette[cIdx % palette.length];
                cIdx += 1;
            }
        });

        var holidaySet = new Set();
        (holidays || []).forEach(function (h) {
            var d = parseDate(h && h.date ? h.date : h);
            if (d) {
                holidaySet.add(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
            }
        });

        return {
            firstDay: firstDay,
            lastDay: lastDay,
            totalDays: totalDays,
            items: valid,
            colors: colors,
            holidaySet: holidaySet
        };
    }

    function renderGanttPng(items, holidays) {
        var model = buildGanttTimeline(items, holidays);
        if (!model) return null;

        var labelW = 280;
        var dayW = Math.max(14, Math.min(34, Math.floor(620 / model.totalDays)));
        var headerH = 34;
        var rowH = 28;
        var legendH = 28;
        var width = labelW + model.totalDays * dayW + 2;
        var height = headerH + model.items.length * rowH + legendH;

        if (typeof document !== "undefined" && typeof document.createElement === "function") {
            try {
                var canvas = document.createElement("canvas");
                var scale = 2;
                canvas.width = width * scale;
                canvas.height = height * scale;
                var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
                if (ctx && typeof canvas.toDataURL === "function") {
                    ctx.scale(scale, scale);
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, width, height);
                    ctx.fillStyle = "#0b4f71";
                    ctx.fillRect(0, 0, width, headerH);
                    ctx.fillStyle = "#ffffff";
                    ctx.font = "bold 11px Segoe UI, Arial, sans-serif";
                    ctx.fillText("Cronograma Gantt — RQ / Atividade / Perfil", 8, 21);

                    var step = model.totalDays > 24 ? Math.ceil(model.totalDays / 16) : 1;
                    for (var d = 0; d < model.totalDays; d++) {
                        var day = new Date(model.firstDay.getTime() + d * 86400000);
                        var x = labelW + d * dayW;
                        var key = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
                        var isHol = model.holidaySet.has(key);
                        var isWknd = day.getDay() === 0 || day.getDay() === 6;
                        if (isHol) {
                            ctx.fillStyle = "#fef3c7";
                            ctx.fillRect(x, headerH, dayW, model.items.length * rowH);
                        } else if (isWknd) {
                            ctx.fillStyle = "#f8fafc";
                            ctx.fillRect(x, headerH, dayW, model.items.length * rowH);
                        }
                        ctx.strokeStyle = "#e2e8f0";
                        ctx.beginPath();
                        ctx.moveTo(x, headerH);
                        ctx.lineTo(x, headerH + model.items.length * rowH);
                        ctx.stroke();
                        if (d % step === 0) {
                            ctx.fillStyle = isHol ? "#fde68a" : "#ffffff";
                            ctx.font = "9.5px Segoe UI, Arial, sans-serif";
                            var lbl = String(day.getDate()).padStart(2, "0") + "/" + String(day.getMonth() + 1).padStart(2, "0");
                            ctx.fillText(lbl, x + 2, 21);
                        }
                    }

                    model.items.forEach(function (it, idx) {
                        var y = headerH + idx * rowH;
                        ctx.strokeStyle = "#f1f5f9";
                        ctx.beginPath();
                        ctx.moveTo(0, y + rowH);
                        ctx.lineTo(width, y + rowH);
                        ctx.stroke();

                        ctx.fillStyle = "#1e293b";
                        ctx.font = "10.5px Segoe UI, Arial, sans-serif";
                        var rowLbl = it.requirementCode + " • " + it.activityName + " (" + it.profileName + ")";
                        if (rowLbl.length > 40) rowLbl = rowLbl.substring(0, 37) + "...";
                        ctx.fillText(rowLbl, 8, y + 18);

                        var sOff = (it.startDay.getTime() - model.firstDay.getTime()) / 86400000;
                        var span = Math.max(1, (it.endDay.getTime() - it.startDay.getTime()) / 86400000 + 1);
                        var bx = labelW + sOff * dayW + 2;
                        var bw = Math.max(8, span * dayW - 4);
                        var rgb = model.colors[it.profileName] || [11, 79, 113];
                        ctx.fillStyle = "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")";
                        ctx.fillRect(bx, y + 5, bw, rowH - 10);
                        if (bw >= 30) {
                            ctx.fillStyle = "#ffffff";
                            ctx.font = "bold 9px Segoe UI, Arial, sans-serif";
                            ctx.fillText(formatHours(it.hours) + "h", bx + 4, y + 17);
                        }
                    });

                    var legX = 8;
                    var legY = headerH + model.items.length * rowH + 18;
                    ctx.font = "10px Segoe UI, Arial, sans-serif";
                    Object.keys(model.colors).forEach(function (pName) {
                        var c = model.colors[pName];
                        ctx.fillStyle = "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
                        ctx.fillRect(legX, legY - 9, 10, 10);
                        ctx.fillStyle = "#334155";
                        ctx.fillText(pName, legX + 14, legY);
                        legX += ctx.measureText(pName).width + 28;
                    });

                    var dataUrl = canvas.toDataURL("image/png");
                    var base64 = dataUrl.split(",")[1] || "";
                    return {
                        bytes: base64ToBytes(base64),
                        dataUrl: dataUrl,
                        width: width,
                        height: height
                    };
                }
            } catch (_canvasErr) {}
        }

        // Pure-JS raster PNG generator fallback (works deterministically in headless / Node.js tests)
        var pixels = new Uint8Array(width * height * 3);
        fillRectRgb(pixels, width, height, 0, 0, width, height, [255, 255, 255]);
        fillRectRgb(pixels, width, height, 0, 0, width, headerH, [11, 79, 113]);

        for (var dayIdx = 0; dayIdx < model.totalDays; dayIdx++) {
            var curDay = new Date(model.firstDay.getTime() + dayIdx * 86400000);
            var colX = labelW + dayIdx * dayW;
            var dKey = curDay.getFullYear() + "-" + String(curDay.getMonth() + 1).padStart(2, "0") + "-" + String(curDay.getDate()).padStart(2, "0");
            if (model.holidaySet.has(dKey)) {
                fillRectRgb(pixels, width, height, colX, headerH, dayW, model.items.length * rowH, [254, 243, 199]);
            } else if (curDay.getDay() === 0 || curDay.getDay() === 6) {
                fillRectRgb(pixels, width, height, colX, headerH, dayW, model.items.length * rowH, [248, 250, 252]);
            }
            fillRectRgb(pixels, width, height, colX, headerH, 1, model.items.length * rowH, [226, 232, 240]);
        }

        model.items.forEach(function (it, idx) {
            var y = headerH + idx * rowH;
            fillRectRgb(pixels, width, height, 0, y + rowH - 1, width, 1, [241, 245, 249]);
            var sOff = (it.startDay.getTime() - model.firstDay.getTime()) / 86400000;
            var span = Math.max(1, (it.endDay.getTime() - it.startDay.getTime()) / 86400000 + 1);
            var bx = Math.round(labelW + sOff * dayW + 2);
            var bw = Math.max(6, Math.round(span * dayW - 4));
            var rgb = model.colors[it.profileName] || [11, 79, 113];
            fillRectRgb(pixels, width, height, bx, y + 6, bw, rowH - 12, rgb);
        });

        var pngBytes = encodeRgbPng(width, height, pixels);
        return {
            bytes: pngBytes,
            dataUrl: "data:image/png;base64," + bytesToBase64(pngBytes),
            width: width,
            height: height
        };
    }

    function fillRectRgb(buf, imgW, imgH, rx, ry, rw, rh, rgb) {
        var x0 = Math.max(0, Math.floor(rx));
        var y0 = Math.max(0, Math.floor(ry));
        var x1 = Math.min(imgW, Math.floor(rx + rw));
        var y1 = Math.min(imgH, Math.floor(ry + rh));
        for (var y = y0; y < y1; y++) {
            var rowOff = y * imgW * 3;
            for (var x = x0; x < x1; x++) {
                var p = rowOff + x * 3;
                buf[p] = rgb[0];
                buf[p + 1] = rgb[1];
                buf[p + 2] = rgb[2];
            }
        }
    }

    function encodeRgbPng(width, height, rgb) {
        var rowStride = width * 3 + 1;
        var raw = new Uint8Array(rowStride * height);
        for (var y = 0; y < height; y++) {
            var dstOff = y * rowStride;
            raw[dstOff] = 0;
            raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), dstOff + 1);
        }

        // Uncompressed zlib stream (CMF=0x78, FLG=0x01, stored blocks <= 65535 bytes, Adler32)
        var blocks = [new Uint8Array([0x78, 0x01])];
        var pos = 0;
        while (pos < raw.length) {
            var len = Math.min(65535, raw.length - pos);
            var last = (pos + len) >= raw.length ? 1 : 0;
            var hdr = new Uint8Array(5);
            hdr[0] = last;
            hdr[1] = len & 0xff;
            hdr[2] = (len >>> 8) & 0xff;
            var nlen = (~len) & 0xffff;
            hdr[3] = nlen & 0xff;
            hdr[4] = (nlen >>> 8) & 0xff;
            blocks.push(hdr);
            blocks.push(raw.subarray(pos, pos + len));
            pos += len;
        }
        var adler = adler32(raw);
        var adlerBytes = new Uint8Array(4);
        new DataView(adlerBytes.buffer).setUint32(0, adler, false);
        blocks.push(adlerBytes);
        var idatPayload = concatenate(blocks);

        var crcTbl = makeCrcTable();
        var sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
        var ihdr = new Uint8Array(13);
        var ihdrView = new DataView(ihdr.buffer);
        ihdrView.setUint32(0, width, false);
        ihdrView.setUint32(4, height, false);
        ihdr[8] = 8;  // bit depth
        ihdr[9] = 2;  // RGB truecolor
        ihdr[10] = 0;
        ihdr[11] = 0;
        ihdr[12] = 0;

        return concatenate([
            sig,
            pngChunk("IHDR", ihdr, crcTbl),
            pngChunk("IDAT", idatPayload, crcTbl),
            pngChunk("IEND", new Uint8Array(0), crcTbl)
        ]);
    }

    function pngChunk(type, data, crcTbl) {
        var out = new Uint8Array(12 + data.length);
        var view = new DataView(out.buffer);
        view.setUint32(0, data.length, false);
        for (var i = 0; i < 4; i++) {
            out[4 + i] = type.charCodeAt(i);
        }
        out.set(data, 8);
        var crc = crc32(out.subarray(4, 8 + data.length), crcTbl);
        view.setUint32(8 + data.length, crc, false);
        return out;
    }

    function adler32(bytes) {
        var a = 1;
        var b = 0;
        for (var i = 0; i < bytes.length; i++) {
            a = (a + bytes[i]) % 65521;
            b = (b + a) % 65521;
        }
        return ((b << 16) | a) >>> 0;
    }

    var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    function bytesToBase64(bytes) {
        var out = "";
        var i = 0;
        for (; i + 2 < bytes.length; i += 3) {
            var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
            out += B64[(n >>> 18) & 63] + B64[(n >>> 12) & 63] + B64[(n >>> 6) & 63] + B64[n & 63];
        }
        if (i < bytes.length) {
            var rem = bytes.length - i;
            var v = (bytes[i] << 16) | (rem === 2 ? (bytes[i + 1] << 8) : 0);
            out += B64[(v >>> 18) & 63] + B64[(v >>> 12) & 63] + (rem === 2 ? B64[(v >>> 6) & 63] : "=") + "=";
        }
        return out;
    }

    function base64ToBytes(base64) {
        var clean = String(base64 || "").replace(/[^A-Za-z0-9+/]/g, "");
        var len = Math.floor((clean.length * 3) / 4);
        var out = new Uint8Array(len);
        var p = 0;
        for (var i = 0; i < clean.length; i += 4) {
            var c0 = B64.indexOf(clean.charAt(i));
            var c1 = B64.indexOf(clean.charAt(i + 1));
            var c2 = i + 2 < clean.length ? B64.indexOf(clean.charAt(i + 2)) : 0;
            var c3 = i + 3 < clean.length ? B64.indexOf(clean.charAt(i + 3)) : 0;
            var n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
            if (p < len) out[p++] = (n >>> 16) & 0xff;
            if (p < len) out[p++] = (n >>> 8) & 0xff;
            if (p < len) out[p++] = n & 0xff;
        }
        return out;
    }

    function pageBreak() {
        return { type: "pagebreak" };
    }

    function percentValue(value) {
        var number = numberValue(value, 0);
        return Math.abs(number) > 1 ? number / 100 : number;
    }

    function numberValue(value, fallback) {
        if (value === null || value === undefined || value === "") {
            return fallback;
        }
        var number = Number(value);
        return Number.isFinite(number) ? number : fallback;
    }

    function numberOrNull(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }
        var number = Number(value);
        return Number.isFinite(number) ? number : null;
    }

    function normalizeGuid(value) {
        return value ? String(value).replace(/[{}]/g, "").toLowerCase() : "";
    }

    function sum(values, selector) {
        return values.reduce(function (total, value) { return total + selector(value); }, 0);
    }

    function formatHours(value) {
        return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value || 0);
    }

    function formatOptionalHours(value) {
        return value === null || value === undefined ? "—" : formatHours(value);
    }

    function formatPercent(value) {
        return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((value || 0) * 100) + "%";
    }

    function money(value) {
        return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
    }

    function roundMoney(value) {
        return Math.round((value + Number.EPSILON) * 100) / 100;
    }

    function moneyOrPending(value) {
        return value === null || value === undefined || !Number.isFinite(value) ? "A definir" : money(value);
    }

    function formatDate(value) {
        if (!value) {
            return "A definir";
        }
        var date = value instanceof Date ? value : parseDate(value);
        return date ? new Intl.DateTimeFormat("pt-BR").format(date) : "A definir";
    }

    function parseDate(value) {
        var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!match) {
            var date = new Date(value);
            return Number.isNaN(date.getTime()) ? null : date;
        }
        return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }

    function dateSortValue(value) {
        var date = parseDate(value);
        return date ? date.getTime() : Number.MAX_SAFE_INTEGER;
    }

    function scheduleDurationDays(schedule) {
        var bounds = scheduleBounds(schedule);
        if (!bounds.startDate || !bounds.endDate) {
            return 0;
        }
        var start = parseDate(bounds.startDate);
        var end = parseDate(bounds.endDate);
        return start && end ? Math.floor((end.getTime() - start.getTime()) / 86400000) + 1 : 0;
    }

    function scheduleBounds(schedule) {
        var starts = schedule.map(function (item) { return item.startDate; }).filter(Boolean);
        var ends = schedule.map(function (item) { return item.endDate; }).filter(Boolean);
        starts.sort(function (left, right) { return dateSortValue(left) - dateSortValue(right); });
        ends.sort(function (left, right) { return dateSortValue(left) - dateSortValue(right); });
        return {
            startDate: starts.length ? starts[0] : "",
            endDate: ends.length ? ends[ends.length - 1] : ""
        };
    }

    function fileName(project, metadata, kind) {
        var suffix = kind === "technical" ? "Proposta Tecnica" : "Proposta Comercial";
        return (metadata.code + " - " + project.name + " - " + suffix)
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")
            .replace(/\s+/g, " ")
            .trim();
    }

    function htmlEncode(value) {
        return String(value === null || value === undefined ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function xmlEncode(value) {
        return htmlEncode(value);
    }

    return {
        onLoad: onLoad,
        buildTechnicalDocument: buildTechnicalDocument,
        buildCommercialDocument: buildCommercialDocument,
        buildPdfDefinition: buildPdfDefinition,
        createDocxBytes: createDocxBytes,
        renderGanttPng: renderGanttPng,
        percentValue: percentValue,
        calculateCommercialTotals: calculateCommercialTotals,
        parseProposalConfiguration: parseProposalConfiguration,
        parseTaxLines: parseTaxLines
    };
}());
