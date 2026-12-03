var DynamicsFitGap = window.DynamicsFitGap || {};

DynamicsFitGap.Schedule = (function () {
    "use strict";

    var projectEntity = "atos_projeto";
    var requirementEntity = "atos_requisito";
    var estimateEntity = "atos_estimativadeatividade";
    var profileEntity = "atos_perfilprofissional";
    var scheduleEntity = "atos_itemdecronograma";
    var workdayStartHour = 9;
    var defaultWorkHoursPerDay = 8;
    var scheduleNoticeId = "dynamicsfitgap_schedule";
    var activeProjects = new Set();
    var pendingProjects = new Set();
    var activityChoiceValues = {
        "análise": 685300000,
        "desenvolvimento": 685300001,
        "funcional": 685300002,
        "testes": 685300003,
        "instalação": 685300004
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
        if (entityName === projectEntity) {
            return [recordId];
        }

        if (entityName === requirementEntity || entityName === estimateEntity) {
            var requirementId = recordId;
            if (entityName === estimateEntity) {
                var estimate = await Xrm.WebApi.retrieveRecord(
                    estimateEntity,
                    recordId,
                    "?$select=_atos_requisito_value");
                requirementId = normalizeGuid(estimate._atos_requisito_value);
            }
            if (!requirementId) {
                return [];
            }

            var requirement = await Xrm.WebApi.retrieveRecord(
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
        var project = await Xrm.WebApi.retrieveRecord(
            projectEntity,
            projectId,
            "?$select=atos_datadeinicio");
        var startAt = parseProjectDate(project.atos_datadeinicio);
        if (!startAt) {
            startAt = new Date();
            await Xrm.WebApi.updateRecord(projectEntity, projectId, {
                atos_datadeinicio: startAt
            });
        }

        var estimates = await loadEstimates(projectId);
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

        var schedule = calculateSchedule(startAt, tasks);
        await saveSchedule(projectId, schedule);
    }

    async function loadEstimates(projectId) {
        var fetchXml = [
            "<fetch>",
            "<entity name='atos_estimativadeatividade'>",
            "<attribute name='atos_estimativadeatividadeid'/>",
            "<attribute name='atos_nomedaatividade'/>",
            "<attribute name='atos_tipodeatividade'/>",
            "<attribute name='atos_esforcootimistah'/>",
            "<attribute name='atos_esforcoprovavelh'/>",
            "<attribute name='atos_esforcopessimistah'/>",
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

        var optimisticHours = numberValue(row.atos_esforcootimistah, null);
        var probableHours = numberValue(row.atos_esforcoprovavelh, 0);
        var pessimisticHours = numberValue(row.atos_esforcopessimistah, null);
        var hours = optimisticHours !== null && pessimisticHours !== null
            ? (optimisticHours + pessimisticHours) / 2
            : probableHours;

        return {
            estimateId: normalizeGuid(row.atos_estimativadeatividadeid),
            requirementId: normalizeGuid(row["rq.atos_requisitoid"] || row._atos_requisito_value),
            requirementCode: row["rq.atos_codigorq"] || "",
            requirementOrder: numberValue(row["rq.atos_ordem"], 0),
            activityName: row.atos_nomedaatividade || row.atos_tipodeatividade || "Atividade",
            activityType: row.atos_tipodeatividade || row.atos_nomedaatividade || "",
            activityOrder: numberValue(row.atos_ordem, 0),
            profileId: normalizeGuid(row._atos_perfilprofissional_value),
            profileName: row["pf.atos_nomedoperfil"] || "",
            capacity: capacity,
            dailyHours: dailyHours,
            hours: hours
        };
    }

    function calculateSchedule(projectStart, tasks) {
        var startAt = nextWorkingTime(projectStart, defaultWorkHoursPerDay);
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
                    return createCandidate(node, startAt, availability);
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
                ready.node.task.dailyHours);
            ready.node.scheduled = {
                task: ready.node.task,
                startAt: ready.startAt,
                finishAt: finishAt,
                parallelGroup: ready.resourceIndex + 1
            };
            availability[ready.node.task.profileId][ready.resourceIndex] = finishAt;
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

    function createCandidate(node, projectStart, availability) {
        var task = node.task;
        if (!availability[task.profileId]) {
            availability[task.profileId] = [];
            for (var slot = 0; slot < task.capacity; slot++) {
                availability[task.profileId].push(projectStart);
            }
        }

        var slots = availability[task.profileId];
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
            resourceIndex: resourceIndex,
            startAt: nextWorkingTime(availableAt, task.dailyHours)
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
            "funcional": 1,
            "arquitetura": 2,
            "desenvolvimento": 3,
            "testes": 4,
            "homologação": 5,
            "documentação": 6,
            "instalação": 8
        };
        return Object.prototype.hasOwnProperty.call(phases, name) ? phases[name] : 7;
    }

    function nextWorkingTime(value, dailyHours) {
        var current = new Date(value.getTime());
        while (true) {
            if (current.getDay() === 0 || current.getDay() === 6) {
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

    function addWorkingHours(startAt, hours, dailyHours) {
        var current = nextWorkingTime(startAt, dailyHours);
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
            current = nextWorkingTime(endOfDay, dailyHours);
        }
        return current;
    }

    async function saveSchedule(projectId, schedule) {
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
                atos_datadeinicio: item.startAt,
                atos_datadetermino: item.finishAt,
                atos_grupodeparalelismo: item.parallelGroup,
                atos_ordem: task.activityOrder,
                "atos_estimativadeatividade@odata.bind": "/" + estimateSetName + "(" + task.estimateId + ")"
            };
            var choiceValue = activityChoiceValues[String(task.activityType).trim().toLocaleLowerCase()];
            if (choiceValue !== undefined) {
                data.atos_tipodeatividade = choiceValue;
            }

            var existing = existingByLine[lineId];
            if (existing) {
                delete existingByLine[lineId];
                return function () {
                    return Xrm.WebApi.updateRecord(
                        scheduleEntity,
                        normalizeGuid(existing.atos_itemdecronogramaid),
                        data);
                };
            }
            return function () {
                return Xrm.WebApi.createRecord(scheduleEntity, data);
            };
        });

        Object.keys(existingByLine).forEach(function (lineId) {
            var row = existingByLine[lineId];
            work.push(function () {
                return Xrm.WebApi.deleteRecord(
                    scheduleEntity,
                    normalizeGuid(row.atos_itemdecronogramaid));
            });
        });
        duplicateRows.forEach(function (row) {
            work.push(function () {
                return Xrm.WebApi.deleteRecord(
                    scheduleEntity,
                    normalizeGuid(row.atos_itemdecronogramaid));
            });
        });

        await runInBatches(work, 8);
    }

    async function loadExistingSchedule(projectId) {
        var fetchXml = [
            "<fetch>",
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
        var result = await Xrm.WebApi.retrieveMultipleRecords(
            entityName,
            "?fetchXml=" + encodeURIComponent(fetchXml));
        return result.entities || [];
    }

    async function getEntitySetName(entityName) {
        var metadata = await Xrm.Utility.getEntityMetadata(entityName);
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
        calculateSchedule: calculateSchedule
    };
}());
