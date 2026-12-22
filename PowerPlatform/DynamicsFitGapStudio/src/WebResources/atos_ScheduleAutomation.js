var DynamicsFitGap = (typeof window !== "undefined" && window.DynamicsFitGap) ? window.DynamicsFitGap : {};
if (typeof window !== "undefined") {
    window.DynamicsFitGap = DynamicsFitGap;
}

(function () {
    "use strict";

    var ENTITY_SET_NAMES = {
        "atos_estimativadeatividade": "atos_estimativadeatividades",
        "atos_feriado": "atos_feriados",
        "atos_fitgapitem": "atos_fitgapitems",
        "atos_itemdecronograma": "atos_itemdecronogramas",
        "atos_perfilprofissional": "atos_perfilprofissionals",
        "atos_projeto": "atos_projetos",
        "atos_requisito": "atos_requisitos",
        "atos_taxadecomplexidade": "atos_taxadecomplexidades"
    };

    var cachedRestClient = null;

    function cleanGuid(value) {
        return value ? String(value).replace(/[{}]/g, "").trim().toLowerCase() : "";
    }

    function findWindowXrm() {
        if (typeof Xrm !== "undefined" && Xrm && Xrm.WebApi) {
            return Xrm;
        }
        if (typeof window === "undefined") {
            return null;
        }

        var candidates = [window];
        try { if (window.parent && window.parent !== window) candidates.push(window.parent); } catch (_e) {}
        try { if (window.parent && window.parent.parent && window.parent.parent !== window.parent) candidates.push(window.parent.parent); } catch (_e) {}
        try { if (window.top && candidates.indexOf(window.top) === -1) candidates.push(window.top); } catch (_e) {}
        try { if (window.opener) candidates.push(window.opener); } catch (_e) {}

        for (var i = 0; i < candidates.length; i++) {
            try {
                var candidate = candidates[i];
                if (candidate && candidate.Xrm && candidate.Xrm.WebApi) {
                    return candidate.Xrm;
                }
            } catch (_err) {}
        }
        return null;
    }

    function createRestDataverseClient() {
        if (typeof window === "undefined" || !window.location) {
            return null;
        }
        var fetchFn = window.fetch || (typeof fetch === "function" ? fetch : null);
        var origin = window.location.origin || "";
        if (!fetchFn || !/^https?:\/\//i.test(origin)) {
            return null;
        }

        var apiRoot = origin.replace(/\/+$/, "") + "/api/data/v9.2/";

        async function resolveSetName(entityLogicalName) {
            var key = String(entityLogicalName || "").trim().toLowerCase();
            if (ENTITY_SET_NAMES[key]) {
                return ENTITY_SET_NAMES[key];
            }
            var res = await requestJson("GET", apiRoot + "EntityDefinitions(LogicalName='" + encodeURIComponent(key) + "')?$select=EntitySetName");
            if (res && res.EntitySetName) {
                ENTITY_SET_NAMES[key] = res.EntitySetName;
                return res.EntitySetName;
            }
            throw new Error("Não foi possível determinar o EntitySetName de " + entityLogicalName + ".");
        }

        async function parseErrorMessage(response) {
            try {
                var text = await response.text();
                if (!text) {
                    return "HTTP " + response.status + " " + (response.statusText || "");
                }
                var parsed = JSON.parse(text);
                if (parsed && parsed.error && parsed.error.message) {
                    return parsed.error.message;
                }
                return text;
            } catch (_e) {
                return "HTTP " + response.status;
            }
        }

        async function requestJson(method, url, body, extraHeaders) {
            var headers = {
                "Accept": "application/json",
                "OData-MaxVersion": "4.0",
                "OData-Version": "4.0"
            };
            if (method === "GET") {
                headers["Prefer"] = "odata.include-annotations=\"*\"";
            }
            if (body !== undefined) {
                headers["Content-Type"] = "application/json; charset=utf-8";
            }
            if (extraHeaders) {
                Object.keys(extraHeaders).forEach(function (k) { headers[k] = extraHeaders[k]; });
            }

            var response = await fetchFn.call(window, url, {
                method: method,
                headers: headers,
                credentials: "same-origin",
                body: body !== undefined ? JSON.stringify(body) : undefined
            });

            if (!response.ok) {
                var errMsg = await parseErrorMessage(response);
                throw new Error(errMsg);
            }

            if (response.status === 204) {
                return { __headers: response.headers };
            }

            var rawText = await response.text();
            if (!rawText) {
                return { __headers: response.headers };
            }
            var json = JSON.parse(rawText);
            if (json && typeof json === "object") {
                Object.defineProperty(json, "__headers", {
                    value: response.headers,
                    enumerable: false
                });
            }
            return json;
        }

        return {
            WebApi: {
                retrieveMultipleRecords: async function (entityLogicalName, options) {
                    var setName = await resolveSetName(entityLogicalName);
                    var query = options ? String(options) : "";
                    if (query && query.charAt(0) !== "?") {
                        query = "?" + query;
                    }
                    var json = await requestJson("GET", apiRoot + setName + query);
                    return {
                        entities: (json && Array.isArray(json.value)) ? json.value : [],
                        nextLink: json ? json["@odata.nextLink"] : undefined
                    };
                },
                retrieveRecord: async function (entityLogicalName, id, options) {
                    var setName = await resolveSetName(entityLogicalName);
                    var query = options ? String(options) : "";
                    if (query && query.charAt(0) !== "?") {
                        query = "?" + query;
                    }
                    return requestJson("GET", apiRoot + setName + "(" + cleanGuid(id) + ")" + query);
                },
                createRecord: async function (entityLogicalName, data) {
                    var setName = await resolveSetName(entityLogicalName);
                    var result = await requestJson("POST", apiRoot + setName, data, {
                        "Prefer": "return=representation"
                    });
                    var createdId = "";
                    if (result && result.__headers && typeof result.__headers.get === "function") {
                        var entityIdHeader = result.__headers.get("OData-EntityId") || result.__headers.get("odata-entityid") || "";
                        var match = String(entityIdHeader).match(/\(([0-9a-fA-F-]{36})\)/);
                        if (match) {
                            createdId = match[1].toLowerCase();
                        }
                    }
                    if (!createdId && result) {
                        var pk = String(entityLogicalName || "").toLowerCase() + "id";
                        createdId = cleanGuid(result[pk] || result.id || "");
                    }
                    return {
                        id: createdId,
                        entityType: entityLogicalName
                    };
                },
                updateRecord: async function (entityLogicalName, id, data) {
                    var setName = await resolveSetName(entityLogicalName);
                    var recordId = cleanGuid(id);
                    await requestJson("PATCH", apiRoot + setName + "(" + recordId + ")", data);
                    return {
                        id: recordId,
                        entityType: entityLogicalName
                    };
                },
                deleteRecord: async function (entityLogicalName, id) {
                    var setName = await resolveSetName(entityLogicalName);
                    var recordId = cleanGuid(id);
                    await requestJson("DELETE", apiRoot + setName + "(" + recordId + ")");
                    return {
                        id: recordId,
                        entityType: entityLogicalName
                    };
                }
            },
            Utility: {
                getEntityMetadata: async function (entityLogicalName) {
                    var setName = await resolveSetName(entityLogicalName);
                    return {
                        LogicalName: String(entityLogicalName || "").toLowerCase(),
                        EntitySetName: setName
                    };
                }
            },
            Navigation: {
                navigateTo: function (pageInput) {
                    if (!pageInput || !pageInput.webresourceName || typeof window.open !== "function") {
                        return Promise.resolve();
                    }
                    var path = (window.location && window.location.pathname) || "/WebResources/";
                    var lastSlash = path.lastIndexOf("/");
                    var baseDir = lastSlash >= 0 ? path.substring(0, lastSlash + 1) : "/WebResources/";
                    var targetUrl = baseDir + pageInput.webresourceName +
                        (pageInput.data ? "?data=" + encodeURIComponent(pageInput.data) : "");
                    window.open(targetUrl, "_blank");
                    return Promise.resolve();
                }
            }
        };
    }

    DynamicsFitGap.getXrm = function () {
        var nativeXrm = findWindowXrm();
        if (nativeXrm) {
            return nativeXrm;
        }
        if (!cachedRestClient) {
            cachedRestClient = createRestDataverseClient();
        }
        if (cachedRestClient) {
            return cachedRestClient;
        }
        throw new Error("O contexto do Dataverse não está disponível nesta página.");
    };

    DynamicsFitGap.detectFormContext = function () {
        var entityName = "";
        var id = "";
        try {
            if (typeof window !== "undefined" && window.location && window.location.search) {
                var params = new URLSearchParams(window.location.search);
                var dataVal = params.get("data") || "";
                var idVal = params.get("id") || "";
                var typeVal = (params.get("typename") || "").toLowerCase();
                if (idVal && /^[0-9a-fA-F-]{36}$/.test(cleanGuid(idVal))) {
                    id = cleanGuid(idVal);
                    entityName = typeVal || "atos_projeto";
                } else if (dataVal && /^[0-9a-fA-F-]{36}$/.test(cleanGuid(dataVal))) {
                    id = cleanGuid(dataVal);
                    entityName = typeVal || "atos_projeto";
                }
            }
        } catch (_e) {}

        if (!id && typeof window !== "undefined") {
            var frames = [];
            try { if (window.parent && window.parent !== window) frames.push(window.parent); } catch (_e1) {}
            try { if (window.parent && window.parent.parent) frames.push(window.parent.parent); } catch (_e2) {}
            try { if (window.top && frames.indexOf(window.top) === -1) frames.push(window.top); } catch (_e3) {}

            for (var i = 0; i < frames.length; i++) {
                try {
                    var fx = frames[i].Xrm;
                    if (fx && fx.Page && fx.Page.data && fx.Page.data.entity) {
                        var fEntity = (fx.Page.data.entity.getEntityName() || "").toLowerCase();
                        var fId = cleanGuid(fx.Page.data.entity.getId());
                        if (fEntity && fId) {
                            entityName = fEntity;
                            id = fId;
                            break;
                        }
                    }
                } catch (_err) {}
            }
        }
        return { entityName: entityName, id: id };
    };
}());

DynamicsFitGap.Schedule = (function () {
    "use strict";

    var projectEntity = "atos_projeto";
    var requirementEntity = "atos_requisito";
    var estimateEntity = "atos_estimativadeatividade";
    var profileEntity = "atos_perfilprofissional";
    var holidayEntity = "atos_feriado";
    var scheduleEntity = "atos_itemdecronograma";
    var workdayStartHour = 9;
    var defaultWorkHoursPerDay = 8;
    var scheduleNoticeId = "dynamicsfitgap_schedule";
    var activeProjects = new Set();
    var pendingProjects = new Set();
    var activityChoiceValues = {
        "análise": 685300000,
        "analise": 685300000,
        "desenvolvimento": 685300001,
        "funcional": 685300002,
        "testes": 685300003,
        "instalação": 685300004,
        "instalacao": 685300004
    };

    function onLoad(executionContext) {
        var formContext = executionContext.getFormContext();
        var entityName = formContext.data.entity.getEntityName().toLowerCase();

        if (entityName === projectEntity &&
            formContext.ui.getFormType() === 1 &&
            formContext.getAttribute("atos_datadeinicio") &&
            !formContext.getAttribute("atos_datadeinicio").getValue()) {
            formContext.getAttribute("atos_datadeinicio").setValue(new Date());
        }

        if (!formContext.data.entity.addOnPostSave) {
            notify(formContext, "Esta versão do formulário não oferece o evento pós-salvamento necessário para gerar o cronograma.", "ERROR");
            return;
        }

        formContext.data.entity.addOnPostSave(function () {
            generateForForm(formContext).catch(function (error) {
                notify(formContext, "Falha ao gerar o cronograma: " + error.message, "ERROR");
            });
        });
    }

    function getXrm() {
        if (DynamicsFitGap && typeof DynamicsFitGap.getXrm === "function") {
            return DynamicsFitGap.getXrm();
        }
        if (typeof Xrm !== "undefined" && Xrm) {
            return Xrm;
        }
        if (typeof window !== "undefined" && window.parent && window.parent.Xrm) {
            return window.parent.Xrm;
        }
        if (typeof window !== "undefined" && window.Xrm) {
            return window.Xrm;
        }
        throw new Error("O contexto do Dataverse não está disponível.");
    }

    async function generateForForm(formContext) {
        var entityName = formContext.data.entity.getEntityName().toLowerCase();
        var recordId = normalizeGuid(formContext.data.entity.getId());
        if (!recordId) {
            return;
        }

        var projectIds = await getProjectIds(entityName, recordId);
        for (var index = 0; index < projectIds.length; index++) {
            await generateForProject(projectIds[index]);
        }

        if (projectIds.length > 0) {
            notify(formContext, "Cronograma recalculado para " + projectIds.length + " projeto(s).", "INFO");
        }
    }

    async function getProjectIds(entityName, recordId) {
        var xrm = getXrm();
        if (entityName === projectEntity) {
            return [recordId];
        }

        if (entityName === requirementEntity || entityName === estimateEntity) {
            var requirementId = recordId;
            if (entityName === estimateEntity) {
                var estimate = await xrm.WebApi.retrieveRecord(
                    estimateEntity,
                    recordId,
                    "?$select=_atos_requisito_value");
                requirementId = normalizeGuid(estimate._atos_requisito_value);
            }
            if (!requirementId) {
                return [];
            }

            var requirement = await xrm.WebApi.retrieveRecord(
                requirementEntity,
                requirementId,
                "?$select=_atos_projeto_value");
            var projectId = normalizeGuid(requirement._atos_projeto_value);
            return projectId ? [projectId] : [];
        }

        if (entityName === profileEntity) {
            var profileFetch = [
                "<fetch distinct='true'>",
                "<entity name='atos_estimativadeatividade'>",
                "<attribute name='atos_estimativadeatividadeid'/>",
                "<filter><condition attribute='atos_perfilprofissional' operator='eq' value='", recordId, "'/></filter>",
                "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq'>",
                "<link-entity name='atos_projeto' from='atos_projetoid' to='atos_projeto' alias='pr'>",
                "<attribute name='atos_projetoid'/>",
                "</link-entity>",
                "</link-entity>",
                "</entity>",
                "</fetch>"
            ].join("");
            var profileRows = await retrieveFetchXml(estimateEntity, profileFetch);
            return unique(profileRows.map(function (row) {
                return normalizeGuid(row["pr.atos_projetoid"]);
            }).filter(Boolean));
        }

        if (entityName === holidayEntity) {
            var holiday = await xrm.WebApi.retrieveRecord(
                holidayEntity,
                recordId,
                "?$select=_atos_projeto_value");
            var linkedProject = normalizeGuid(holiday._atos_projeto_value);
            if (linkedProject) {
                return [linkedProject];
            }
            var active = await xrm.WebApi.retrieveMultipleRecords(
                projectEntity,
                "?$select=atos_projetoid&$filter=statecode eq 0&$top=200");
            return (active.entities || []).map(function (p) {
                return normalizeGuid(p.atos_projetoid);
            }).filter(Boolean);
        }

        return [];
    }

    async function generateForProject(projectId) {
        if (activeProjects.has(projectId)) {
            pendingProjects.add(projectId);
            return;
        }

        activeProjects.add(projectId);
        try {
            do {
                pendingProjects.delete(projectId);
                await rebuildProjectSchedule(projectId);
            } while (pendingProjects.has(projectId));
        } finally {
            activeProjects.delete(projectId);
            pendingProjects.delete(projectId);
        }
    }

    async function rebuildProjectSchedule(projectId) {
        var xrm = getXrm();
        var project = await xrm.WebApi.retrieveRecord(
            projectEntity,
            projectId,
            "?$select=atos_datadeinicio");
        var startAt = parseProjectDate(project.atos_datadeinicio);
        if (!startAt) {
            startAt = new Date();
            await xrm.WebApi.updateRecord(projectEntity, projectId, {
                atos_datadeinicio: startAt
            });
        }

        var loaded = await Promise.all([
            loadEstimates(projectId),
            loadHolidays(projectId)
        ]);
        var estimates = loaded[0];
        var holidays = loaded[1];
        var tasks = estimates
            .map(toTask)
            .filter(function (task) {
                return task.hours > 0;
            });

        var missingProfile = tasks.find(function (task) {
            return !task.profileId;
        });
        if (missingProfile) {
            throw new Error(
                "Selecione um perfil profissional para cada atividade com esforço. " +
                "Requisito: " + missingProfile.requirementCode + "; atividade: " + missingProfile.activityName + ".");
        }

        var schedule = calculateSchedule(startAt, tasks, holidays);
        await saveSchedule(projectId, schedule);
    }

    async function loadHolidays(projectId) {
        try {
            var fetchXml = [
                "<fetch count='5000'>",
                "<entity name='atos_feriado'>",
                "<attribute name='atos_feriadoid'/>",
                "<attribute name='atos_nome'/>",
                "<attribute name='atos_data'/>",
                "<attribute name='atos_projeto'/>",
                "<filter type='and'>",
                "<condition attribute='statecode' operator='eq' value='0'/>",
                "<filter type='or'>",
                "<condition attribute='atos_projeto' operator='null'/>",
                (projectId ? "<condition attribute='atos_projeto' operator='eq' value='" + projectId + "'/>" : ""),
                "</filter>",
                "</filter>",
                "</entity>",
                "</fetch>"
            ].join("");
            var rows = await retrieveFetchXml(holidayEntity, fetchXml);
            return rows.map(function (row) {
                return dateKeyFromValue(row.atos_data);
            }).filter(Boolean);
        } catch (_err) {
            return [];
        }
    }

    async function loadEstimates(projectId) {
        var fetchXml = [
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
            "<attribute name='atos_requisito'/>",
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
            "<attribute name='atos_capacidadeparalela'/>",
            "<attribute name='atos_horasprodutivaspordia'/>",
            "</link-entity>",
            "</entity>",
            "</fetch>"
        ].join("");
        return retrieveFetchXml(estimateEntity, fetchXml);
    }

    function toTask(row) {
        var dailyHours = numberValue(row["pf.atos_horasprodutivaspordia"], defaultWorkHoursPerDay);
        if (dailyHours <= 0 || dailyHours > 12) {
            throw new Error("As horas produtivas por dia do perfil devem ser maiores que 0 e menores ou iguais a 12.");
        }

        var capacity = numberValue(row["pf.atos_capacidadeparalela"], 1);
        if (capacity < 1 || capacity > 1000 || Math.floor(capacity) !== capacity) {
            throw new Error("A capacidade paralela do perfil deve ser um número inteiro entre 1 e 1.000.");
        }

        var adjustedHours = numberValue(row.atos_horasajustadas, null);
        var optimisticHours = numberValue(row.atos_esforcootimistah, null);
        var probableHours = numberValue(row.atos_esforcoprovavelh, 0);
        var pessimisticHours = numberValue(row.atos_esforcopessimistah, null);
        var hours = adjustedHours !== null
            ? adjustedHours
            : (optimisticHours !== null && pessimisticHours !== null
                ? (optimisticHours + pessimisticHours) / 2
                : probableHours);

        var formattedType = row["atos_tipodeatividade@OData.Community.Display.V1.FormattedValue"] || row.atos_tipodeatividade || "";
        return {
            estimateId: normalizeGuid(row.atos_estimativadeatividadeid),
            requirementId: normalizeGuid(row["rq.atos_requisitoid"] || row._atos_requisito_value),
            requirementCode: row["rq.atos_codigorq"] || "",
            requirementOrder: numberValue(row["rq.atos_ordem"], 0),
            activityName: row.atos_nomedaatividade || formattedType || "Atividade",
            activityType: formattedType || row.atos_nomedaatividade || "",
            activityOrder: numberValue(row.atos_ordem, 0),
            profileId: normalizeGuid(row._atos_perfilprofissional_value),
            profileName: row["pf.atos_nomedoperfil"] || "",
            capacity: capacity,
            dailyHours: dailyHours,
            hours: hours
        };
    }

    function normalizeHolidaySet(holidays) {
        var set = new Set();
        if (!holidays) {
            return set;
        }
        var items = Array.isArray(holidays) ? holidays : Array.from(holidays);
        items.forEach(function (item) {
            var key = dateKeyFromValue(item && item.date ? item.date : item);
            if (key) {
                set.add(key);
            }
        });
        return set;
    }

    function dateKeyFromValue(value) {
        if (!value) {
            return "";
        }
        if (value instanceof Date) {
            if (Number.isNaN(value.getTime())) {
                return "";
            }
            return formatDateKey(value);
        }
        var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return match[1] + "-" + match[2] + "-" + match[3];
        }
        var parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? "" : formatDateKey(parsed);
    }

    function formatDateKey(date) {
        return String(date.getFullYear()) + "-" +
            String(date.getMonth() + 1).padStart(2, "0") + "-" +
            String(date.getDate()).padStart(2, "0");
    }

    function calculateSchedule(projectStart, tasks, holidays) {
        var holidaySet = normalizeHolidaySet(holidays);
        var startAt = nextWorkingTime(projectStart, defaultWorkHoursPerDay, holidaySet);
        var nodes = tasks.map(function (task, index) {
            return {
                task: task,
                index: index,
                dependencies: [],
                scheduled: null
            };
        });

        var byRequirement = {};
        nodes.forEach(function (node) {
            var key = node.task.requirementId || node.task.requirementCode;
            if (!byRequirement[key]) {
                byRequirement[key] = [];
            }
            byRequirement[key].push(node);
        });

        Object.keys(byRequirement).forEach(function (key) {
            var previous = null;
            byRequirement[key]
                .filter(function (node) {
                    return !isProjectManagement(node.task.activityName);
                })
                .sort(compareTasks)
                .forEach(function (node) {
                    if (previous) {
                        node.dependencies.push(previous);
                    }
                    previous = node;
                });
        });

        var availability = {};
        var remaining = nodes.slice();
        while (remaining.length) {
            var ready = remaining
                .filter(function (node) {
                    return node.dependencies.every(function (dependency) {
                        return dependency.scheduled !== null;
                    });
                })
                .map(function (node) {
                    return createCandidate(node, startAt, availability, holidaySet);
                })
                .sort(function (left, right) {
                    return left.startAt - right.startAt ||
                        compareTasks(left.node, right.node);
                })[0];

            if (!ready) {
                throw new Error("Não foi possível resolver as dependências do cronograma.");
            }

            var finishAt = addWorkingHours(
                ready.startAt,
                ready.node.task.hours,
                ready.node.task.dailyHours,
                holidaySet);
            ready.node.scheduled = {
                task: ready.node.task,
                startAt: ready.startAt,
                finishAt: finishAt,
                parallelGroup: ready.resourceIndex + 1
            };
            availability[ready.slotKey][ready.resourceIndex] = finishAt;
            remaining = remaining.filter(function (node) {
                return node !== ready.node;
            });
        }

        return nodes
            .map(function (node) { return node.scheduled; })
            .sort(function (left, right) {
                return left.startAt - right.startAt ||
                    left.task.requirementOrder - right.task.requirementOrder ||
                    left.task.activityOrder - right.task.activityOrder;
            });
    }

    function createCandidate(node, projectStart, availability, holidaySet) {
        var task = node.task;
        var slotKey = task.profileId || ("unassigned|" + task.estimateId);
        if (!availability[slotKey]) {
            availability[slotKey] = [];
            for (var slot = 0; slot < task.capacity; slot++) {
                availability[slotKey].push(projectStart);
            }
        }

        var slots = availability[slotKey];
        var resourceIndex = 0;
        for (var index = 1; index < slots.length; index++) {
            if (slots[index] < slots[resourceIndex]) {
                resourceIndex = index;
            }
        }

        var dependencyFinish = node.dependencies.reduce(function (latest, dependency) {
            return dependency.scheduled.finishAt > latest
                ? dependency.scheduled.finishAt
                : latest;
        }, projectStart);
        var availableAt = slots[resourceIndex] > dependencyFinish
            ? slots[resourceIndex]
            : dependencyFinish;

        return {
            node: node,
            slotKey: slotKey,
            resourceIndex: resourceIndex,
            startAt: nextWorkingTime(availableAt, task.dailyHours, holidaySet)
        };
    }

    function compareTasks(left, right) {
        return left.task.requirementOrder - right.task.requirementOrder ||
            getPhase(left.task.activityName) - getPhase(right.task.activityName) ||
            left.task.activityOrder - right.task.activityOrder ||
            left.task.estimateId.localeCompare(right.task.estimateId);
    }

    function isProjectManagement(activityName) {
        return String(activityName).trim().toLocaleLowerCase() === "gerenciamento do projeto";
    }

    function getPhase(activityName) {
        var name = String(activityName).trim().toLocaleLowerCase();
        var phases = {
            "gerenciamento do projeto": -1,
            "análise": 0,
            "analise": 0,
            "funcional": 1,
            "arquitetura": 2,
            "desenvolvimento": 3,
            "testes": 4,
            "homologação": 5,
            "homologacao": 5,
            "documentação": 6,
            "documentacao": 6,
            "instalação": 8,
            "instalacao": 8
        };
        return Object.prototype.hasOwnProperty.call(phases, name) ? phases[name] : 7;
    }

    function isNonWorkingDay(date, holidaySet) {
        if (date.getDay() === 0 || date.getDay() === 6) {
            return true;
        }
        return !!(holidaySet && holidaySet.has(formatDateKey(date)));
    }

    function nextWorkingTime(value, dailyHours, holidays) {
        var holidaySet = holidays instanceof Set ? holidays : normalizeHolidaySet(holidays);
        var current = new Date(value.getTime());
        while (true) {
            if (isNonWorkingDay(current, holidaySet)) {
                current.setDate(current.getDate() + 1);
                current.setHours(workdayStartHour, 0, 0, 0);
                continue;
            }

            var dayStart = new Date(current);
            dayStart.setHours(workdayStartHour, 0, 0, 0);
            var dayEnd = new Date(dayStart.getTime() + dailyHours * 3600000);
            if (current < dayStart) {
                return dayStart;
            }
            if (current >= dayEnd) {
                current.setDate(current.getDate() + 1);
                current.setHours(workdayStartHour, 0, 0, 0);
                continue;
            }
            return current;
        }
    }

    function addWorkingHours(startAt, hours, dailyHours, holidays) {
        var holidaySet = holidays instanceof Set ? holidays : normalizeHolidaySet(holidays);
        var current = nextWorkingTime(startAt, dailyHours, holidaySet);
        var remaining = hours;
        while (remaining > 0) {
            var startOfDay = new Date(current);
            startOfDay.setHours(workdayStartHour, 0, 0, 0);
            var endOfDay = new Date(startOfDay.getTime() + dailyHours * 3600000);
            var available = (endOfDay.getTime() - current.getTime()) / 3600000;
            if (remaining <= available) {
                return new Date(current.getTime() + remaining * 3600000);
            }
            remaining -= available;
            current = nextWorkingTime(endOfDay, dailyHours, holidaySet);
        }
        return current;
    }

    function createNationalHolidays(year) {
        var easter = calculateEasterSunday(year);
        function addDays(base, days) {
            return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
        }
        var items = [
            { date: new Date(year, 0, 1), name: "Confraternização Universal" },
            { date: addDays(easter, -48), name: "Segunda-feira de Carnaval" },
            { date: addDays(easter, -47), name: "Terça-feira de Carnaval" },
            { date: addDays(easter, -2), name: "Sexta-feira Santa" },
            { date: new Date(year, 3, 21), name: "Tiradentes" },
            { date: new Date(year, 4, 1), name: "Dia do Trabalho" },
            { date: addDays(easter, 60), name: "Corpus Christi" },
            { date: new Date(year, 8, 7), name: "Independência do Brasil" },
            { date: new Date(year, 9, 12), name: "Nossa Senhora Aparecida" },
            { date: new Date(year, 10, 2), name: "Finados" },
            { date: new Date(year, 10, 15), name: "Proclamação da República" },
            { date: new Date(year, 10, 20), name: "Dia Nacional de Zumbi e da Consciência Negra" },
            { date: new Date(year, 11, 25), name: "Natal" }
        ];
        return items.map(function (h) {
            return { date: formatDateKey(h.date), name: h.name };
        });
    }

    function calculateEasterSunday(year) {
        var a = year % 19;
        var b = Math.floor(year / 100);
        var c = year % 100;
        var d = Math.floor(b / 4);
        var e = b % 4;
        var f = Math.floor((b + 8) / 25);
        var g = Math.floor((b - f + 1) / 3);
        var h = (19 * a + b - d - g + 15) % 30;
        var i = Math.floor(c / 4);
        var k = c % 4;
        var l = (32 + 2 * e + 2 * i - h - k) % 7;
        var m = Math.floor((a + 11 * h + 22 * l) / 451);
        var month = Math.floor((h + l - 7 * m + 114) / 31);
        var day = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(year, month - 1, day);
    }

    async function saveSchedule(projectId, schedule) {
        var xrm = getXrm();
        var existingRows = await loadExistingSchedule(projectId);
        var existingByLine = {};
        var duplicateRows = [];
        existingRows.forEach(function (row) {
            var lineId = row.atos_identificadordalinha || "";
            if (lineId.indexOf("FITGAP|") !== 0) {
                return;
            }
            if (existingByLine[lineId]) {
                duplicateRows.push(row);
            } else {
                existingByLine[lineId] = row;
            }
        });

        var estimateSetName = await getEntitySetName(estimateEntity);
        var work = schedule.map(function (item) {
            var task = item.task;
            var lineId = "FITGAP|" + task.estimateId;
            var data = {
                atos_identificadordalinha: lineId,
                atos_esforcohoras: task.hours,
                atos_datadeinicio: item.startAt instanceof Date ? item.startAt.toISOString() : item.startAt,
                atos_datadetermino: item.finishAt instanceof Date ? item.finishAt.toISOString() : item.finishAt,
                atos_grupodeparalelismo: item.parallelGroup,
                atos_ordem: task.activityOrder,
                "atos_EstimativadeAtividade@odata.bind": "/" + estimateSetName + "(" + task.estimateId + ")"
            };
            var choiceValue = activityChoiceValues[String(task.activityType).trim().toLocaleLowerCase()];
            if (choiceValue !== undefined) {
                data.atos_tipodeatividade = choiceValue;
            }

            var existing = existingByLine[lineId];
            if (existing) {
                delete existingByLine[lineId];
                return function () {
                    return xrm.WebApi.updateRecord(
                        scheduleEntity,
                        normalizeGuid(existing.atos_itemdecronogramaid),
                        data);
                };
            }
            return function () {
                return xrm.WebApi.createRecord(scheduleEntity, data);
            };
        });

        Object.keys(existingByLine).forEach(function (lineId) {
            var row = existingByLine[lineId];
            work.push(function () {
                return xrm.WebApi.deleteRecord(
                    scheduleEntity,
                    normalizeGuid(row.atos_itemdecronogramaid));
            });
        });
        duplicateRows.forEach(function (row) {
            work.push(function () {
                return xrm.WebApi.deleteRecord(
                    scheduleEntity,
                    normalizeGuid(row.atos_itemdecronogramaid));
            });
        });

        await runInBatches(work, 8);
    }

    async function loadExistingSchedule(projectId) {
        var fetchXml = [
            "<fetch count='5000'>",
            "<entity name='atos_itemdecronograma'>",
            "<attribute name='atos_itemdecronogramaid'/>",
            "<attribute name='atos_identificadordalinha'/>",
            "<link-entity name='atos_estimativadeatividade' from='atos_estimativadeatividadeid' to='atos_estimativadeatividade' alias='est' link-type='inner'>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "</link-entity>",
            "</entity>",
            "</fetch>"
        ].join("");
        return retrieveFetchXml(scheduleEntity, fetchXml);
    }

    async function retrieveFetchXml(entityName, fetchXml) {
        var result = await getXrm().WebApi.retrieveMultipleRecords(
            entityName,
            "?fetchXml=" + encodeURIComponent(fetchXml));
        return result.entities || [];
    }

    async function getEntitySetName(entityName) {
        var metadata = await getXrm().Utility.getEntityMetadata(entityName);
        if (!metadata || !metadata.EntitySetName) {
            throw new Error("Não foi possível determinar o nome da tabela " + entityName + ".");
        }
        return metadata.EntitySetName;
    }

    async function runInBatches(work, batchSize) {
        for (var offset = 0; offset < work.length; offset += batchSize) {
            await Promise.all(work.slice(offset, offset + batchSize).map(function (operation) {
                return operation();
            }));
        }
    }

    function parseProjectDate(value) {
        if (!value) {
            return null;
        }
        var dateText = String(value).substring(0, 10).split("-");
        if (dateText.length !== 3) {
            return null;
        }
        return new Date(
            Number(dateText[0]),
            Number(dateText[1]) - 1,
            Number(dateText[2]),
            workdayStartHour,
            0,
            0,
            0);
    }

    function numberValue(value, fallback) {
        if (value === null || value === undefined || value === "") {
            return fallback;
        }
        var number = Number(value);
        return Number.isFinite(number) ? number : fallback;
    }

    function normalizeGuid(value) {
        return value ? String(value).replace(/[{}]/g, "").toLowerCase() : "";
    }

    function unique(values) {
        return Array.from(new Set(values));
    }

    function notify(formContext, message, level) {
        if (!formContext || !formContext.ui) {
            return;
        }
        formContext.ui.clearFormNotification(scheduleNoticeId);
        formContext.ui.setFormNotification(message, level, scheduleNoticeId);
    }

    return {
        onLoad: onLoad,
        generateForProject: generateForProject,
        rebuildProjectSchedule: rebuildProjectSchedule,
        loadHolidays: loadHolidays,
        calculateSchedule: calculateSchedule,
        nextWorkingTime: nextWorkingTime,
        addWorkingHours: addWorkingHours,
        getPhase: getPhase,
        createNationalHolidays: createNationalHolidays
    };
}());
