var DynamicsFitGap = window.DynamicsFitGap || {};

DynamicsFitGap.Gantt = (function () {
    "use strict";

    var BAR_COLORS = [
        "#5a179a",
        "#7f35fd",
        "#25084a",
        "#6d28d9",
        "#0284c7",
        "#0f766e",
        "#9333ea",
        "#4338ca"
    ];

    var state = {
        embeddedProjectId: "",
        projectId: "",
        projects: [],
        data: null,
        busy: false
    };

    function onLoad() {
        document.getElementById("projectSelect").addEventListener("change", onProjectChanged);
        document.getElementById("recalculateBtn").addEventListener("click", onRecalculate);
        var holBtn = document.getElementById("holidaysBtn");
        if (holBtn) {
            holBtn.addEventListener("click", onSeedHolidays);
        }
        var jsonBtn = document.getElementById("jsonSyncBtn");
        if (jsonBtn) {
            jsonBtn.addEventListener("click", function () { openWebResource("atos_ProjectJsonSync.html"); });
        }
        document.getElementById("refreshBtn").addEventListener("click", function () {
            if (state.projectId) {
                loadAndRenderProject(state.projectId);
            }
        });
        document.getElementById("exportBtn").addEventListener("click", function () {
            openWebResource("atos_ProposalExport.html");
        });
        document.getElementById("filterRequirement").addEventListener("change", renderFilteredViews);
        document.getElementById("filterProfile").addEventListener("change", renderFilteredViews);

        init().catch(function (error) {
            showStatus("Não foi possível inicializar o painel: " + error.message, "error");
        });
    }

    async function init() {
        state.embeddedProjectId = detectEmbeddedProjectId();
        if (state.embeddedProjectId) {
            document.getElementById("projectField").classList.add("hidden");
            state.projectId = state.embeddedProjectId;
            await loadAndRenderProject(state.embeddedProjectId);
            return;
        }
        await loadProjects();
    }

    function detectEmbeddedProjectId() {
        if (DynamicsFitGap && typeof DynamicsFitGap.detectFormContext === "function") {
            var ctx = DynamicsFitGap.detectFormContext();
            if (ctx.id && (!ctx.entityName || ctx.entityName === "atos_projeto")) {
                return ctx.id;
            }
        }
        try {
            var params = new URLSearchParams(window.location.search || "");
            var dataParam = params.get("data") || params.get("id") || "";
            if (dataParam) {
                return normalizeGuid(dataParam);
            }
            if (window.parent && window.parent.Xrm && window.parent.Xrm.Page &&
                window.parent.Xrm.Page.data && window.parent.Xrm.Page.data.entity) {
                var entityName = (window.parent.Xrm.Page.data.entity.getEntityName() || "").toLowerCase();
                if (entityName === "atos_projeto") {
                    return normalizeGuid(window.parent.Xrm.Page.data.entity.getId());
                }
            }
        } catch (_err) {}
        return "";
    }

    function getXrm() {
        if (DynamicsFitGap && typeof DynamicsFitGap.getXrm === "function") {
            return DynamicsFitGap.getXrm();
        }
        if (typeof window !== "undefined" && window.parent && window.parent.Xrm) {
            return window.parent.Xrm;
        }
        if (typeof window !== "undefined" && window.Xrm) {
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

            var select = document.getElementById("projectSelect");
            select.innerHTML = "<option value=\"\">Selecione um projeto...</option>";
            state.projects.forEach(function (project) {
                var option = document.createElement("option");
                option.value = normalizeGuid(project.atos_projetoid);
                option.textContent = project.atos_nomedoprojeto || "Projeto sem nome";
                select.appendChild(option);
            });

            if (state.projects.length === 1) {
                select.value = normalizeGuid(state.projects[0].atos_projetoid);
                state.projectId = select.value;
                await loadAndRenderProject(state.projectId);
            } else {
                showStatus(
                    state.projects.length
                        ? "Selecione um projeto para visualizar o painel e o cronograma Gantt."
                        : "Nenhum projeto ativo encontrado.",
                    "info");
            }
        } finally {
            setBusy(false);
        }
    }

    async function onProjectChanged() {
        var select = document.getElementById("projectSelect");
        state.projectId = select.value;
        state.data = null;
        if (!state.projectId) {
            clearViews();
            showStatus("Selecione um projeto para continuar.", "info");
            updateButtons();
            return;
        }
        await loadAndRenderProject(state.projectId);
    }

    async function loadAndRenderProject(projectId) {
        if (!projectId) {
            clearViews();
            showStatus("Salve o registro do projeto antes de visualizar o cronograma.", "info");
            return;
        }

        setBusy(true);
        showStatus("Carregando indicadores, feriados e cronograma do projeto...", "info");
        try {
            state.data = await fetchProjectBundle(projectId);
            document.getElementById("projectSubtitle").textContent =
                state.data.project.name + " — Cliente: " + state.data.project.client +
                (state.data.holidays.length ? " (" + state.data.holidays.length + " feriado(s) ativo(s))" : "");
            populateFilters(state.data.schedule);
            renderSummary(state.data);
            renderFilteredViews();
            updateButtons();

            if (!state.data.schedule.length && state.data.estimates.length) {
                showStatus("Há atividades estimadas sem cronograma gerado. Clique em \"Recalcular Cronograma\".", "warning");
            } else {
                showStatus(
                    state.data.requirements.length + " requisito(s), " +
                    state.data.estimates.length + " atividade(s), " +
                    state.data.holidays.length + " feriado(s) e " +
                    state.data.schedule.length + " item(ns) no cronograma.",
                    "info");
            }
        } catch (error) {
            showStatus("Falha ao carregar o projeto: " + error.message, "error");
        } finally {
            setBusy(false);
        }
    }

    async function onRecalculate() {
        if (!state.projectId || state.busy) return;
        setBusy(true);
        showStatus("Recalculando cronograma considerando fases, paralelismo e feriados...", "info");
        try {
            await DynamicsFitGap.Schedule.generateForProject(state.projectId);
            await loadAndRenderProject(state.projectId);
            showStatus("Cronograma recalculado e salvo no Dataverse com sucesso.", "info");
        } catch (error) {
            showStatus("Falha ao recalcular o cronograma: " + error.message, "error");
        } finally {
            setBusy(false);
        }
    }

    async function onSeedHolidays() {
        if (!state.projectId || state.busy) return;
        if (!DynamicsFitGap.Engine || !DynamicsFitGap.Engine.seedNationalHolidaysInDataverse) return;
        setBusy(true);
        showStatus("Carregando calendário de feriados nacionais e recalculando datas...", "info");
        try {
            var count = await DynamicsFitGap.Engine.seedNationalHolidaysInDataverse(getXrm(), state.projectId, new Date().getFullYear());
            await loadAndRenderProject(state.projectId);
            showStatus(count + " feriado(s) nacional(is) adicionado(s) ao projeto.", "info");
        } catch (error) {
            showStatus("Falha ao carregar feriados: " + error.message, "error");
        } finally {
            setBusy(false);
        }
    }

    function openWebResource(webresourceName) {
        if (!state.projectId) return;
        try {
            var xrm = getXrm();
            if (xrm.Navigation && xrm.Navigation.navigateTo) {
                xrm.Navigation.navigateTo(
                    {
                        pageType: "webresource",
                        webresourceName: webresourceName,
                        data: state.projectId
                    },
                    { target: 1 }
                );
                return;
            }
        } catch (_err) {}
        window.open(webresourceName + "?data=" + encodeURIComponent(state.projectId), "_blank");
    }

    async function fetchProjectBundle(projectId) {
        var xrm = getXrm();
        var project = await xrm.WebApi.retrieveRecord(
            "atos_projeto",
            projectId,
            "?$select=atos_nomedoprojeto,atos_cliente,atos_datadeinicio,atos_coeficientedeseguranca,atos_margem,atos_impostos,atos_adicional");

        var requirementFetch = [
            "<fetch count='5000'><entity name='atos_requisito'>",
            "<attribute name='atos_requisitoid'/><attribute name='atos_codigorq'/><attribute name='atos_titulo'/><attribute name='atos_ordem'/>",
            "<filter type='and'><condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "<order attribute='atos_ordem'/><order attribute='atos_codigorq'/></entity></fetch>"
        ].join("");

        var estimateFetch = [
            "<fetch count='5000'><entity name='atos_estimativadeatividade'>",
            "<attribute name='atos_estimativadeatividadeid'/><attribute name='atos_nomedaatividade'/><attribute name='atos_tipodeatividade'/>",
            "<attribute name='atos_esforcootimistah'/><attribute name='atos_esforcoprovavelh'/><attribute name='atos_esforcopessimistah'/><attribute name='atos_horasajustadas'/>",
            "<attribute name='atos_ordem'/><attribute name='atos_perfilprofissional'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_codigorq'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "<link-entity name='atos_perfilprofissional' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>",
            "<attribute name='atos_nomedoperfil'/><attribute name='atos_custoporhora'/><attribute name='atos_valordevendaporhora'/>",
            "</link-entity></entity></fetch>"
        ].join("");

        var scheduleFetch = [
            "<fetch count='5000'><entity name='atos_itemdecronograma'>",
            "<attribute name='atos_itemdecronogramaid'/><attribute name='atos_datadeinicio'/><attribute name='atos_datadetermino'/>",
            "<attribute name='atos_esforcohoras'/><attribute name='atos_grupodeparalelismo'/><attribute name='atos_ordem'/>",
            "<link-entity name='atos_estimativadeatividade' from='atos_estimativadeatividadeid' to='atos_estimativadeatividade' alias='est' link-type='inner'>",
            "<attribute name='atos_estimativadeatividadeid'/><attribute name='atos_nomedaatividade'/><attribute name='atos_tipodeatividade'/>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_codigorq'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "<link-entity name='atos_perfilprofissional' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>",
            "<attribute name='atos_nomedoperfil'/>",
            "</link-entity></link-entity><order attribute='atos_datadeinicio'/></entity></fetch>"
        ].join("");

        var holidaysPromise = DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.loadHolidays
            ? DynamicsFitGap.Schedule.loadHolidays(projectId)
            : Promise.resolve([]);

        var results = await Promise.all([
            retrieveFetchXml("atos_requisito", requirementFetch),
            retrieveFetchXml("atos_estimativadeatividade", estimateFetch),
            retrieveFetchXml("atos_itemdecronograma", scheduleFetch),
            holidaysPromise
        ]);

        var requirements = results[0].map(function (row) {
            return {
                id: normalizeGuid(row.atos_requisitoid),
                code: row.atos_codigorq || "RQ",
                title: row.atos_titulo || ""
            };
        });

        var estimates = results[1].map(function (row) {
            var adj = numberOrNull(row.atos_horasajustadas);
            var opt = numberOrNull(row.atos_esforcootimistah);
            var prob = numberValue(row.atos_esforcoprovavelh, 0);
            var pess = numberOrNull(row.atos_esforcopessimistah);
            var hours = adj !== null ? adj : (opt !== null && pess !== null ? (opt + pess) / 2 : prob);
            return {
                id: normalizeGuid(row.atos_estimativadeatividadeid),
                requirementCode: row["rq.atos_codigorq"] || "",
                activityName: row.atos_nomedaatividade || row.atos_tipodeatividade || "Atividade",
                hours: hours,
                profileName: row["pf.atos_nomedoperfil"] || "A definir",
                costRate: numberValue(row["pf.atos_custoporhora"], 0),
                saleRate: numberValue(row["pf.atos_valordevendaporhora"], 0)
            };
        }).filter(function (row) { return row.hours > 0; });

        var schedule = results[2].map(function (row) {
            return {
                id: normalizeGuid(row.atos_itemdecronogramaid),
                requirementCode: row["rq.atos_codigorq"] || "RQ",
                activityName: row["est.atos_nomedaatividade"] || row["est.atos_tipodeatividade"] || "Atividade",
                profileName: row["pf.atos_nomedoperfil"] || "A definir",
                parallelGroup: numberValue(row.atos_grupodeparalelismo, 1),
                hours: numberValue(row.atos_esforcohoras, 0),
                startDate: row.atos_datadeinicio || "",
                endDate: row.atos_datadetermino || ""
            };
        });

        return {
            project: {
                id: normalizeGuid(projectId),
                name: project.atos_nomedoprojeto || "Projeto sem nome",
                client: project.atos_cliente || "Cliente",
                startDate: project.atos_datadeinicio || "",
                safety: percentValue(project.atos_coeficientedeseguranca),
                margin: percentValue(project.atos_margem),
                tax: percentValue(project.atos_impostos),
                additional: percentValue(project.atos_adicional)
            },
            requirements: requirements,
            estimates: estimates,
            schedule: schedule,
            holidays: results[3] || []
        };
    }

    async function retrieveFetchXml(entityName, fetchXml) {
        var result = await getXrm().WebApi.retrieveMultipleRecords(
            entityName,
            "?fetchXml=" + encodeURIComponent(fetchXml));
        return result.entities || [];
    }

    function computeProjectSummary(data) {
        var baseHours = data.estimates.reduce(function (acc, item) { return acc + item.hours; }, 0);
        var safetyHours = baseHours * data.project.safety;
        var totalHours = baseHours + safetyHours;
        var baseCost = 0;
        var baseSale = 0;
        var missingSaleRate = false;

        data.estimates.forEach(function (item) {
            baseCost += item.hours * item.costRate;
            if (item.saleRate > 0) {
                baseSale += item.hours * item.saleRate;
            } else {
                missingSaleRate = true;
            }
        });

        var additional = numberValue(data.project.additional, 0);
        var taxValid = data.project.tax >= 0 && data.project.tax < 1;
        var hasEstimates = data.estimates.length > 0;
        var preTax = baseSale * (1 + data.project.safety) * (1 + additional) * (1 + data.project.margin);
        var totalPrice = hasEstimates && !missingSaleRate && taxValid
            ? preTax / (1 - data.project.tax)
            : null;

        var starts = data.schedule.map(function (s) { return parseDate(s.startDate); }).filter(Boolean);
        var ends = data.schedule.map(function (s) { return parseDate(s.endDate); }).filter(Boolean);
        starts.sort(function (a, b) { return a.getTime() - b.getTime(); });
        ends.sort(function (a, b) { return a.getTime() - b.getTime(); });

        var firstDate = starts.length ? starts[0] : null;
        var lastDate = ends.length ? ends[ends.length - 1] : null;
        var calendarDays = firstDate && lastDate
            ? Math.floor((dayFloor(lastDate).getTime() - dayFloor(firstDate).getTime()) / 86400000) + 1
            : 0;
        var businessDays = firstDate && lastDate ? countBusinessDays(firstDate, lastDate, data.holidays) : 0;

        return {
            requirementCount: data.requirements.length,
            estimateCount: data.estimates.length,
            scheduleCount: data.schedule.length,
            baseHours: baseHours,
            safetyHours: safetyHours,
            totalHours: totalHours,
            baseCost: baseCost,
            totalPrice: totalPrice,
            firstDate: firstDate,
            lastDate: lastDate,
            calendarDays: calendarDays,
            businessDays: businessDays
        };
    }

    function renderSummary(data) {
        var s = computeProjectSummary(data);
        document.getElementById("kpiScope").textContent = s.requirementCount + " RQs";
        document.getElementById("kpiScopeSub").textContent = s.estimateCount + " atividade(s) estimada(s)";
        document.getElementById("kpiBaseHours").textContent = formatHours(s.baseHours) + " h";
        document.getElementById("kpiSafetyHours").textContent =
            "Segurança (" + formatPercent(data.project.safety) + "): +" + formatHours(s.safetyHours) + " h";
        document.getElementById("kpiTotalHours").textContent = formatHours(s.totalHours) + " h";
        document.getElementById("kpiDuration").textContent =
            s.calendarDays ? s.calendarDays + " dia(s) corrido(s)" : "Cronograma pendente";
        document.getElementById("kpiDates").textContent =
            s.firstDate && s.lastDate ? formatShortDate(s.firstDate) + " → " + formatShortDate(s.lastDate) : "A definir";
        document.getElementById("kpiBusinessDays").textContent =
            s.businessDays ? s.businessDays + " dia(s) útil(eis)" : "Sem linhas programadas";
        document.getElementById("kpiPrice").textContent = s.totalPrice !== null ? money(s.totalPrice) : "A definir";
        document.getElementById("kpiCost").textContent = "Custo base: " + money(s.baseCost);
    }

    function populateFilters(schedule) {
        var reqSelect = document.getElementById("filterRequirement");
        var profSelect = document.getElementById("filterProfile");
        var reqs = uniqueSorted(schedule.map(function (item) { return item.requirementCode; }));
        var profs = uniqueSorted(schedule.map(function (item) { return item.profileName; }));

        reqSelect.innerHTML = "<option value=\"\">Todos os requisitos</option>";
        reqs.forEach(function (code) {
            var opt = document.createElement("option");
            opt.value = code;
            opt.textContent = code;
            reqSelect.appendChild(opt);
        });

        profSelect.innerHTML = "<option value=\"\">Todos os perfis</option>";
        profs.forEach(function (name) {
            var opt = document.createElement("option");
            opt.value = name;
            opt.textContent = name;
            profSelect.appendChild(opt);
        });
    }

    function renderFilteredViews() {
        if (!state.data) return;
        var reqFilter = document.getElementById("filterRequirement").value;
        var profFilter = document.getElementById("filterProfile").value;
        var filtered = state.data.schedule.filter(function (item) {
            return (!reqFilter || item.requirementCode === reqFilter) &&
                (!profFilter || item.profileName === profFilter);
        });
        renderGanttChart(filtered, state.data.holidays);
        renderScheduleTable(filtered);
    }

    function buildGanttModel(items, holidays) {
        var validItems = items
            .map(function (item) {
                var start = parseDate(item.startDate);
                var end = parseDate(item.endDate);
                if (!start || !end) return null;
                return {
                    requirementCode: item.requirementCode,
                    activityName: item.activityName,
                    profileName: item.profileName,
                    parallelGroup: item.parallelGroup,
                    hours: item.hours,
                    start: start,
                    end: end
                };
            })
            .filter(Boolean);

        if (!validItems.length) return null;

        var firstDay = dayFloor(validItems.reduce(function (min, item) {
            return item.start < min ? item.start : min;
        }, validItems[0].start));
        var lastDay = dayFloor(validItems.reduce(function (max, item) {
            return item.end > max ? item.end : max;
        }, validItems[0].end));

        var dayCount = Math.max(1, Math.floor((lastDay.getTime() - firstDay.getTime()) / 86400000) + 1);
        var profileColors = {};
        var colorIndex = 0;
        validItems.forEach(function (item) {
            if (!profileColors[item.profileName]) {
                profileColors[item.profileName] = BAR_COLORS[colorIndex % BAR_COLORS.length];
                colorIndex += 1;
            }
        });

        var holidaySet = toHolidaySet(holidays);

        return {
            firstDay: firstDay,
            lastDay: lastDay,
            dayCount: dayCount,
            items: validItems,
            profileColors: profileColors,
            holidaySet: holidaySet
        };
    }

    function renderGanttChart(items, holidays) {
        var container = document.getElementById("ganttContainer");
        var legend = document.getElementById("ganttLegend");
        var model = buildGanttModel(items, holidays);

        if (!model) {
            container.innerHTML = "<div class=\"gantt-empty\">Nenhuma atividade programada para exibir no Gantt.</div>";
            legend.innerHTML = "";
            return;
        }

        var labelWidth = 310;
        var dayWidth = 42;
        var headerHeight = 36;
        var rowHeight = 32;
        var totalWidth = labelWidth + model.dayCount * dayWidth;
        var totalHeight = headerHeight + model.items.length * rowHeight + 8;

        var parts = [];
        parts.push("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"" + totalWidth + "\" height=\"" + totalHeight + "\" style=\"display:block;font-family:'Segoe UI',Arial,sans-serif;\">");
        parts.push("<rect x=\"0\" y=\"0\" width=\"" + totalWidth + "\" height=\"" + headerHeight + "\" fill=\"#f1f5f9\"/>");
        parts.push("<text x=\"10\" y=\"22\" font-size=\"12\" font-weight=\"600\" fill=\"#0f172a\">Requisito / Atividade / Perfil</text>");

        for (var d = 0; d < model.dayCount; d++) {
            var day = new Date(model.firstDay.getTime() + d * 86400000);
            var x = labelWidth + d * dayWidth;
            var isHoliday = model.holidaySet.has(dateKey(day));
            var isWeekend = day.getDay() === 0 || day.getDay() === 6;
            if (isHoliday) {
                parts.push("<rect x=\"" + x + "\" y=\"" + headerHeight + "\" width=\"" + dayWidth + "\" height=\"" + (model.items.length * rowHeight) + "\" fill=\"#fef3c7\"/>");
            } else if (isWeekend) {
                parts.push("<rect x=\"" + x + "\" y=\"" + headerHeight + "\" width=\"" + dayWidth + "\" height=\"" + (model.items.length * rowHeight) + "\" fill=\"#f8fafc\"/>");
            }
            parts.push("<line x1=\"" + x + "\" y1=\"0\" x2=\"" + x + "\" y2=\"" + totalHeight + "\" stroke=\"#e2e8f0\" stroke-width=\"1\"/>");
            var textColor = isHoliday ? "#b45309" : (isWeekend ? "#94a3b8" : "#475569");
            parts.push("<text x=\"" + (x + dayWidth / 2) + "\" y=\"22\" text-anchor=\"middle\" font-size=\"11\" fill=\"" + textColor + "\">" + formatShortDate(day) + "</text>");
        }
        parts.push("<line x1=\"0\" y1=\"" + headerHeight + "\" x2=\"" + totalWidth + "\" y2=\"" + headerHeight + "\" stroke=\"#cbd5e1\" stroke-width=\"1\"/>");

        model.items.forEach(function (item, index) {
            var y = headerHeight + index * rowHeight;
            parts.push("<line x1=\"0\" y1=\"" + (y + rowHeight) + "\" x2=\"" + totalWidth + "\" y2=\"" + (y + rowHeight) + "\" stroke=\"#f1f5f9\" stroke-width=\"1\"/>");
            var label = item.requirementCode + " • " + item.activityName + " (" + item.profileName + ")";
            if (label.length > 42) {
                label = label.substring(0, 39) + "...";
            }
            parts.push("<text x=\"10\" y=\"" + (y + 20) + "\" font-size=\"11.5\" fill=\"#1e293b\">" + xmlEncode(label) + "</text>");

            var startOffsetDays = (dayFloor(item.start).getTime() - model.firstDay.getTime()) / 86400000;
            var spanDays = Math.max(0.35, (dayFloor(item.end).getTime() - dayFloor(item.start).getTime()) / 86400000 + 1);
            var barX = labelWidth + startOffsetDays * dayWidth + 3;
            var barW = Math.max(18, spanDays * dayWidth - 6);
            var barY = y + 6;
            var barH = rowHeight - 12;
            var color = model.profileColors[item.profileName] || BAR_COLORS[0];

            parts.push(
                "<rect class=\"gantt-bar\" data-idx=\"" + index + "\" x=\"" + barX + "\" y=\"" + barY +
                "\" width=\"" + barW + "\" height=\"" + barH + "\" rx=\"4\" fill=\"" + color + "\" style=\"cursor:pointer;\"/>"
            );
            if (barW >= 34) {
                parts.push(
                    "<text x=\"" + (barX + 6) + "\" y=\"" + (barY + 14) + "\" font-size=\"10.5\" font-weight=\"600\" fill=\"#ffffff\" style=\"pointer-events:none;\">" +
                    formatHours(item.hours) + "h</text>"
                );
            }
        });

        parts.push("</svg>");
        container.innerHTML = parts.join("");

        var tooltip = document.getElementById("tooltip");
        var bars = container.querySelectorAll(".gantt-bar");
        bars.forEach(function (bar) {
            bar.addEventListener("mousemove", function (event) {
                var item = model.items[Number(bar.getAttribute("data-idx"))];
                tooltip.innerHTML =
                    "<strong>" + xmlEncode(item.requirementCode + " — " + item.activityName) + "</strong><br>" +
                    "Perfil: " + xmlEncode(item.profileName) + " (Slot " + item.parallelGroup + ")<br>" +
                    "Esforço: " + formatHours(item.hours) + " h<br>" +
                    "Início: " + formatDate(item.start) + "<br>" +
                    "Término: " + formatDate(item.end);
                tooltip.classList.remove("hidden");
                tooltip.style.left = Math.min(window.innerWidth - 290, event.clientX + 12) + "px";
                tooltip.style.top = Math.min(window.innerHeight - 110, event.clientY + 12) + "px";
            });
            bar.addEventListener("mouseleave", function () {
                tooltip.classList.add("hidden");
            });
        });

        var legendItems = Object.keys(model.profileColors).map(function (profileName) {
            return "<span class=\"legend-item\"><span class=\"legend-swatch\" style=\"background:" +
                model.profileColors[profileName] + "\"></span>" + xmlEncode(profileName) + "</span>";
        });
        if (model.holidaySet.size > 0) {
            legendItems.push("<span class=\"legend-item\"><span class=\"legend-swatch\" style=\"background:#fef3c7;border:1px solid #b45309;\"></span>Feriado</span>");
        }
        legend.innerHTML = legendItems.join("");
    }

    function renderScheduleTable(items) {
        var tbody = document.getElementById("scheduleTableBody");
        if (!items.length) {
            tbody.innerHTML = "<tr><td colspan=\"7\" style=\"text-align:center;color:#64748b;\">Nenhum item de cronograma para exibir.</td></tr>";
            return;
        }
        tbody.innerHTML = items.map(function (item) {
            return "<tr>" +
                "<td><strong>" + xmlEncode(item.requirementCode) + "</strong></td>" +
                "<td>" + xmlEncode(item.activityName) + "</td>" +
                "<td>" + xmlEncode(item.profileName) + "</td>" +
                "<td>#" + item.parallelGroup + "</td>" +
                "<td>" + formatHours(item.hours) + "</td>" +
                "<td>" + formatDate(item.startDate) + "</td>" +
                "<td>" + formatDate(item.endDate) + "</td>" +
                "</tr>";
        }).join("");
    }

    function clearViews() {
        ["kpiScope", "kpiBaseHours", "kpiTotalHours", "kpiDates", "kpiPrice"].forEach(function (id) {
            document.getElementById(id).textContent = "—";
        });
        document.getElementById("kpiScopeSub").textContent = "Aguardando projeto";
        document.getElementById("kpiSafetyHours").textContent = "Segurança: —";
        document.getElementById("kpiDuration").textContent = "Duração: —";
        document.getElementById("kpiBusinessDays").textContent = "Dias úteis: —";
        document.getElementById("kpiCost").textContent = "Custo base: —";
        document.getElementById("ganttContainer").innerHTML = "<div class=\"gantt-empty\">Selecione um projeto para visualizar o cronograma Gantt.</div>";
        document.getElementById("ganttLegend").innerHTML = "";
        document.getElementById("scheduleTableBody").innerHTML = "<tr><td colspan=\"7\" style=\"text-align:center;color:#64748b;\">Nenhum item de cronograma carregado.</td></tr>";
    }

    function setBusy(busy) {
        state.busy = busy;
        document.getElementById("projectSelect").disabled = busy;
        updateButtons();
    }

    function updateButtons() {
        var hasProject = !!state.projectId && !state.busy;
        ["recalculateBtn", "holidaysBtn", "jsonSyncBtn", "refreshBtn", "exportBtn"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.disabled = !hasProject;
        });
    }

    function showStatus(message, level) {
        var status = document.getElementById("status");
        status.textContent = message;
        status.className = "status" + (level === "error" ? " error" : level === "warning" ? " warning" : "");
    }

    function toHolidaySet(holidays) {
        var set = new Set();
        (holidays || []).forEach(function (h) {
            var d = parseDate(h && h.date ? h.date : h);
            if (d) set.add(dateKey(d));
        });
        return set;
    }

    function dateKey(date) {
        return date.getFullYear() + "-" +
            String(date.getMonth() + 1).padStart(2, "0") + "-" +
            String(date.getDate()).padStart(2, "0");
    }

    function countBusinessDays(start, end, holidays) {
        var holidaySet = toHolidaySet(holidays);
        var current = dayFloor(start);
        var limit = dayFloor(end);
        var count = 0;
        while (current <= limit) {
            var day = current.getDay();
            if (day !== 0 && day !== 6 && !holidaySet.has(dateKey(current))) {
                count += 1;
            }
            current = new Date(current.getTime() + 86400000);
        }
        return count;
    }

    function dayFloor(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate());
    }

    function parseDate(value) {
        if (!value) return null;
        if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
        var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        }
        var parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    function percentValue(value) {
        var number = numberValue(value, 0);
        return Math.abs(number) > 1 ? number / 100 : number;
    }

    function numberValue(value, fallback) {
        if (value === null || value === undefined || value === "") return fallback;
        var number = Number(value);
        return Number.isFinite(number) ? number : fallback;
    }

    function numberOrNull(value) {
        if (value === null || value === undefined || value === "") return null;
        var number = Number(value);
        return Number.isFinite(number) ? number : null;
    }

    function normalizeGuid(value) {
        return value ? String(value).replace(/[{}]/g, "").toLowerCase() : "";
    }

    function uniqueSorted(values) {
        return Array.from(new Set(values.filter(Boolean))).sort(function (a, b) {
            return a.localeCompare(b);
        });
    }

    function formatHours(value) {
        return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value || 0);
    }

    function formatPercent(value) {
        return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((value || 0) * 100) + "%";
    }

    function money(value) {
        return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
    }

    function formatDate(value) {
        var date = parseDate(value);
        return date ? new Intl.DateTimeFormat("pt-BR").format(date) : "A definir";
    }

    function formatShortDate(date) {
        var dd = String(date.getDate()).padStart(2, "0");
        var mm = String(date.getMonth() + 1).padStart(2, "0");
        return dd + "/" + mm;
    }

    function xmlEncode(value) {
        return String(value === null || value === undefined ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    return {
        onLoad: onLoad,
        buildGanttModel: buildGanttModel,
        computeProjectSummary: computeProjectSummary,
        countBusinessDays: countBusinessDays
    };
}());
