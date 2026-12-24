var DynamicsFitGap = window.DynamicsFitGap || {};
if (typeof window !== "undefined") {
    window.DynamicsFitGap = DynamicsFitGap;
}

DynamicsFitGap.Studio = (function () {
    "use strict";

    var TECH_FIELDS = [
        { key: "Objective", title: "Objetivo e solução" },
        { key: "Scope", title: "Escopo" },
        { key: "Premissas", realKey: "Assumptions", title: "Premissas" },
        { key: "Responsibilities", title: "Responsabilidades" },
        { key: "Deliverables", title: "Entregáveis" },
        { key: "Risks", title: "Riscos e dependências" },
        { key: "EstimatedDuration", title: "Prazo estimado" },
        { key: "OutOfScope", title: "Fora do escopo" }
    ];

    var COMM_FIELDS = [
        { key: "PaymentTerms", title: "Pagamento" },
        { key: "BillingMilestones", title: "Parcelas e faturamento" },
        { key: "ValidityDays", title: "Validade da proposta (dias)" }
    ];

    var state = {
        currentProjectId: "",
        projects: [],
        doc: null,
        busy: false,
        activePersona: "especialista-power-platform"
    };

    var MARKETING_SAMPLE = {
        Name: "Marketing",
        Client: "Volkwagen",
        ProposalCode: "19998",
        ScheduleStartDate: "2026-12-03T00:00:00",
        Settings: {
            MarginPercent: 0.35,
            TaxPercent: 0.1105,
            AdditionalChargePercent: 0.05,
            SafetyCoefficient: 0.40,
            WorkHoursPerDay: 8,
            Taxes: [
                { Name: "PIS", Percent: 0.0065 },
                { Name: "COFINS", Percent: 0.03 },
                { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
            ]
        },
        Requirements: [
            { Code: "RQ-01", Name: "Setup" },
            { Code: "RQ-02", Name: "Levantamento" },
            { Code: "RQ-03", Name: "Oferta dev" }
        ],
        Items: [
            { RequirementCode: "RQ-01", Description: "Corrigir App", PlatformOrFeature: "Power Apps (Model-Driven)", Category: "Recursos padrão", Complexity: "Média" },
            { RequirementCode: "RQ-01", Description: "Implementar novo site map", PlatformOrFeature: "Dynamics 365 Customer Insights / Marketing", Category: "Recursos padrão", Complexity: "Simples" },
            { RequirementCode: "RQ-01", Description: "Dashboards", PlatformOrFeature: "Power BI", Category: "Relatório", Complexity: "Média" },
            { RequirementCode: "RQ-02", Description: "Regra de Negocios", PlatformOrFeature: "Power Automate", Category: "Fluxo de trabalho", Complexity: "Média" },
            { RequirementCode: "RQ-02", Description: "Implementacap de movos forms", PlatformOrFeature: "Power Apps (Model-Driven)", Category: "Personalização", Complexity: "Complexa" },
            { RequirementCode: "RQ-03", Description: "Criacao das entidades", PlatformOrFeature: "Microsoft Dataverse", Category: "Personalização", Complexity: "Simples" },
            { RequirementCode: "RQ-03", Description: "Implementacao de integracao", PlatformOrFeature: "Dynamics 365 & Power Platform", Category: "Desenvolvimento", Complexity: "Extremamente Complexa" }
        ]
    };

    function onLoad() {
        var logoEl = document.getElementById("brandLogo");
        if (logoEl && DynamicsFitGap.Templates && DynamicsFitGap.Templates.logoWhiteBase64) {
            logoEl.src = "data:image/png;base64," + DynamicsFitGap.Templates.logoWhiteBase64;
        }

        var engine = DynamicsFitGap.Engine;
        state.doc = engine.ensureProjectDefaults(JSON.parse(JSON.stringify(MARKETING_SAMPLE)));

        setupNavigation();
        setupBatchCombos();
        buildProposalEditors();
        bindEvents();
        renderAll();

        if (typeof window !== "undefined" && window.location && window.location.protocol === "file:") {
            setStatus("Projeto aberto.", false);
        } else {
            loadDataverseProjects().catch(function (err) {
                setStatus("Modo offline/local: " + err.message, true);
            });
        }
    }

    function setupNavigation() {
        function activatePage(pageId) {
            var btn = document.querySelector(".nav-btn[data-page=\"" + pageId + "\"]");
            var target = document.getElementById(pageId);
            if (!btn || !target) return;
            Array.from(document.querySelectorAll(".nav-btn")).forEach(function (b) { b.classList.remove("active"); });
            Array.from(document.querySelectorAll(".page")).forEach(function (p) { p.classList.remove("active"); });
            btn.classList.add("active");
            target.classList.add("active");
        }

        Array.from(document.querySelectorAll(".nav-btn")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                activatePage(btn.getAttribute("data-page"));
            });
        });

        if (typeof window !== "undefined" && window.location && window.location.hash) {
            var requestedPage = window.location.hash.replace(/^#/, "");
            if (requestedPage) activatePage(requestedPage);
        }

        ["settingsSubtabs", "proposalSubtabs"].forEach(function (groupId) {
            var container = document.getElementById(groupId);
            if (!container) return;
            var parentSection = container.parentElement;
            Array.from(container.querySelectorAll(".subtab-btn")).forEach(function (btn) {
                btn.addEventListener("click", function () {
                    Array.from(container.querySelectorAll(".subtab-btn")).forEach(function (b) { b.classList.remove("active"); });
                    Array.from(parentSection.querySelectorAll(".subpage")).forEach(function (sp) { sp.classList.remove("active"); });
                    btn.classList.add("active");
                    var sub = document.getElementById(btn.getAttribute("data-sub"));
                    if (sub) sub.classList.add("active");
                });
            });
        });
    }

    function setupBatchCombos() {
        var engine = DynamicsFitGap.Engine;
        var catSel = document.getElementById("batchCategorySelect");
        engine.CATEGORIES.forEach(function (c) {
            var o = document.createElement("option");
            o.value = c; o.textContent = c;
            if (c === "Desenvolvimento") o.selected = true;
            catSel.appendChild(o);
        });
        var compSel = document.getElementById("batchComplexitySelect");
        engine.COMPLEXITIES.forEach(function (c) {
            var o = document.createElement("option");
            o.value = c; o.textContent = c;
            if (c === "Média") o.selected = true;
            compSel.appendChild(o);
        });

        var dlist = document.getElementById("d365PlatformsList");
        if (dlist && Array.isArray(engine.PLATFORMS)) {
            dlist.innerHTML = engine.PLATFORMS.map(function (p) {
                return "<option value=\"" + escapeAttr(p) + "\"></option>";
            }).join("");
        }

        Array.from(document.querySelectorAll("[data-persona]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                state.activePersona = btn.getAttribute("data-persona");
                Array.from(document.querySelectorAll("[data-persona]")).forEach(function (b) {
                    b.classList.toggle("active", b === btn);
                });
                renderSummaryAndSchedule();
            });
        });
    }

    function buildProposalEditors() {
        function renderGroup(hostId, defs) {
            var host = document.getElementById(hostId);
            host.innerHTML = "";
            defs.forEach(function (def) {
                var fieldKey = def.realKey || def.key;
                var card = document.createElement("div");
                card.className = "group-card proposal-box";
                card.innerHTML =
                    "<h3 class=\"group-title\">" + escapeHtml(def.title) + "</h3>" +
                    "<label class=\"default-check\"><input type=\"checkbox\" data-prop-default=\"" + fieldKey + "\"> Usar versão padrão</label>" +
                    "<textarea data-prop-input=\"" + fieldKey + "\"></textarea>";
                host.appendChild(card);
            });
        }
        renderGroup("techProposalFields", TECH_FIELDS);
        renderGroup("commProposalFields", COMM_FIELDS);

        Array.from(document.querySelectorAll("[data-prop-default]")).forEach(function (chk) {
            chk.addEventListener("change", function () {
                var key = chk.getAttribute("data-prop-default");
                state.doc.ProposalDetails["UseDefault" + key] = chk.checked;
                renderProposalValues();
            });
        });
        Array.from(document.querySelectorAll("[data-prop-input]")).forEach(function (txt) {
            txt.addEventListener("input", function () {
                var key = txt.getAttribute("data-prop-input");
                if (state.doc.ProposalDetails["UseDefault" + key]) return;
                if (key === "ValidityDays") {
                    var d = parseInt(txt.value, 10);
                    if (d >= 1) state.doc.ProposalDetails.ValidityDays = d;
                } else {
                    state.doc.ProposalDetails[key] = txt.value;
                }
            });
        });
    }

    function bindEvents() {
        document.getElementById("dataverseProjectSelect").addEventListener("change", function (ev) {
            var id = ev.target.value;
            if (id) loadProjectFromDataverse(id);
        });

        document.getElementById("btnNew").addEventListener("click", function () {
            state.currentProjectId = "";
            document.getElementById("dataverseProjectSelect").value = "";
            state.doc = DynamicsFitGap.Engine.ensureProjectDefaults({
                Name: "Nova estimativa",
                Client: "",
                ProposalCode: "",
                ScheduleStartDate: new Date().toISOString().substring(0, 10)
            });
            renderAll();
            setStatus("Novo projeto iniciado. Preencha os requisitos e clique em Salvar para gravar no Dataverse.", false);
        });

        var mktBtn = document.getElementById("btnLoadMarketing");
        if (mktBtn) {
            mktBtn.addEventListener("click", function () {
                state.currentProjectId = "";
                document.getElementById("dataverseProjectSelect").value = "";
                state.doc = DynamicsFitGap.Engine.ensureProjectDefaults(JSON.parse(JSON.stringify(MARKETING_SAMPLE)));
                renderAll();
                setStatus("Projeto Marketing (Volkwagen — 19998) carregado. Clique em Salvar para persistir no Dataverse.", false);
            });
        }

        document.getElementById("btnOpenJson").addEventListener("click", function () {
            document.getElementById("jsonFileInput").click();
        });

        document.getElementById("jsonFileInput").addEventListener("change", function (ev) {
            var file = ev.target.files && ev.target.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function () {
                try {
                    var parsed = JSON.parse(String(reader.result || ""));
                    state.doc = DynamicsFitGap.Engine.ensureProjectDefaults(parsed);
                    renderAll();
                    setStatus("Arquivo '" + file.name + "' aberto no Studio. Clique em Salvar para persistir no Dataverse.", false);
                } catch (err) {
                    setStatus("Arquivo JSON inválido: " + err.message, true);
                }
            };
            reader.readAsText(file, "utf-8");
            ev.target.value = "";
        });

        document.getElementById("btnSaveDataverse").addEventListener("click", function () {
            saveCurrentProject(false);
        });

        document.getElementById("btnSaveAsNew").addEventListener("click", function () {
            saveCurrentProject(true);
        });

        document.getElementById("btnExportJson").addEventListener("click", function () {
            var json = JSON.stringify(state.doc, null, 2);
            var safe = makeSafeFileName(state.doc.Name || "Estimativa") + ".json";
            downloadBytes(new TextEncoder().encode(json), safe, "application/json;charset=utf-8");
            setStatus("JSON exportado: " + safe, false);
        });

        document.getElementById("btnExportTechDocx").addEventListener("click", function () {
            exportOfficialDocx(false);
        });

        document.getElementById("btnExportCommDocx").addEventListener("click", function () {
            exportOfficialDocx(true);
        });

        document.getElementById("projectNameInput").addEventListener("input", function (ev) {
            state.doc.Name = ev.target.value;
            renderProposalValues();
        });
        document.getElementById("clientNameInput").addEventListener("input", function (ev) {
            state.doc.Client = ev.target.value;
            renderProposalValues();
        });
        document.getElementById("proposalCodeInput").addEventListener("input", function (ev) {
            state.doc.ProposalCode = ev.target.value;
        });

        document.getElementById("btnAddReq").addEventListener("click", function () {
            var maxNum = state.doc.Requirements.reduce(function (m, r) {
                var n = parseInt(String(r.Code || "").replace(/RQ-/i, ""), 10);
                return Number.isFinite(n) && n > m ? n : m;
            }, 0);
            var code = "RQ-" + String(maxNum + 1).padStart(2, "0");
            state.doc.Requirements.push({ Code: code, Name: "Novo requisito" });
            state.doc = DynamicsFitGap.Engine.ensureProjectDefaults(state.doc);
            renderAll();
            setStatus("Requisito " + code + " adicionado.", false);
        });

        document.getElementById("btnAddItem").addEventListener("click", function () {
            if (!state.doc.Requirements.length) {
                setStatus("Adicione ao menos um requisito antes de incluir itens Fit-Gap.", true);
                return;
            }
            state.doc.Items.push({
                RequirementCode: state.doc.Requirements[0].Code,
                Description: "Novo item Fit-Gap",
                PlatformOrFeature: "Dynamics 365 & Power Platform",
                Category: "Desenvolvimento",
                Complexity: "Média",
                MeasuredOptimisticHours: null,
                MeasuredPessimisticHours: null
            });
            renderAll();
            setStatus("Item Fit-Gap adicionado.", false);
        });

        document.getElementById("btnBatchItems").addEventListener("click", function () {
            if (!state.doc.Requirements.length) {
                setStatus("Adicione requisitos antes de gerar itens em lote.", true);
                return;
            }
            var cat = document.getElementById("batchCategorySelect").value;
            var comp = document.getElementById("batchComplexitySelect").value;
            var added = 0;
            state.doc.Requirements.forEach(function (r) {
                var has = state.doc.Items.some(function (it) { return it.RequirementCode.toLowerCase() === r.Code.toLowerCase(); });
                if (!has) {
                    state.doc.Items.push({
                        RequirementCode: r.Code,
                        Description: r.Name || r.Code,
                        PlatformOrFeature: "Dynamics 365 & Power Platform",
                        Category: cat,
                        Complexity: comp,
                        MeasuredOptimisticHours: null,
                        MeasuredPessimisticHours: null
                    });
                    added++;
                }
            });
            renderAll();
            setStatus(added + " item(ns) gerado(s) automaticamente.", false);
        });

        ["paramMargin", "paramAdditional", "paramSafety"].forEach(function (id) {
            document.getElementById(id).addEventListener("change", function () {
                state.doc.Settings.MarginPercent = Math.max(0, Number(document.getElementById("paramMargin").value || 0) / 100);
                state.doc.Settings.AdditionalChargePercent = Math.max(0, Number(document.getElementById("paramAdditional").value || 0) / 100);
                state.doc.Settings.SafetyCoefficient = Math.max(0, Number(document.getElementById("paramSafety").value || 0) / 100);
                renderSummaryAndSchedule();
            });
        });

        document.getElementById("btnAddTax").addEventListener("click", function () {
            state.doc.Settings.Taxes.push({ Name: "Novo imposto", Percent: 0 });
            recalcTaxSum();
            renderSettingsTables();
            renderSummaryAndSchedule();
        });

        document.getElementById("btnAddProfile").addEventListener("click", function () {
            var idx = state.doc.Settings.ProfessionalProfiles.length + 1;
            state.doc.Settings.ProfessionalProfiles.push({ Name: "Novo perfil " + idx, HourlyRate: 132.30, ParallelCapacity: 1 });
            renderAll();
        });

        document.getElementById("btnAddHoliday").addEventListener("click", function () {
            var dt = String(state.doc.ScheduleStartDate || "").substring(0, 10) || new Date().toISOString().substring(0, 10);
            state.doc.Settings.Holidays.push({ Date: dt + "T00:00:00", Name: "Novo feriado" });
            renderSettingsTables();
            renderSummaryAndSchedule();
        });

        document.getElementById("btnLoadNationalHolidays").addEventListener("click", function () {
            var yr = Number(String(state.doc.ScheduleStartDate || "").substring(0, 4)) || new Date().getFullYear();
            var nat = DynamicsFitGap.Schedule.createNationalHolidays(yr);
            var existingDates = {};
            state.doc.Settings.Holidays.forEach(function (h) { existingDates[String(h.Date).substring(0, 10)] = true; });
            var added = 0;
            nat.forEach(function (n) {
                if (!existingDates[n.date]) {
                    state.doc.Settings.Holidays.push({ Date: n.date + "T00:00:00", Name: n.name });
                    added++;
                }
            });
            renderSettingsTables();
            renderSummaryAndSchedule();
            setStatus(added + " feriado(s) nacional(is) carregado(s) para " + yr + ".", false);
        });

        document.getElementById("schedStartInput").addEventListener("change", function (ev) {
            if (ev.target.value) {
                state.doc.ScheduleStartDate = ev.target.value + "T00:00:00";
                renderSummaryAndSchedule();
            }
        });

        document.getElementById("schedHoursInput").addEventListener("change", function (ev) {
            var v = Number(ev.target.value || 8);
            state.doc.Settings.WorkHoursPerDay = Math.min(12, Math.max(1, v));
            renderSummaryAndSchedule();
        });
    }

    async function loadDataverseProjects() {
        var xrm = DynamicsFitGap.getXrm();
        var res = await xrm.WebApi.retrieveMultipleRecords(
            "atos_projeto",
            "?$select=atos_projetoid,atos_nomedoprojeto,atos_cliente&$filter=statecode eq 0&$orderby=modifiedon desc&$top=5000"
        );
        state.projects = res.entities || [];
        var sel = document.getElementById("dataverseProjectSelect");
        sel.innerHTML = "<option value=\"\">Selecionar projeto salvo no Dataverse...</option>";
        state.projects.forEach(function (p) {
            var id = String(p.atos_projetoid || "").replace(/[{}]/g, "").toLowerCase();
            var o = document.createElement("option");
            o.value = id;
            o.textContent = (p.atos_nomedoprojeto || "Projeto") + (p.atos_cliente ? " — " + p.atos_cliente : "");
            sel.appendChild(o);
        });

        var formCtx = DynamicsFitGap.detectFormContext ? DynamicsFitGap.detectFormContext() : { id: "" };
        var initialId = formCtx.id || (state.projects.length ? String(state.projects[0].atos_projetoid || "").replace(/[{}]/g, "").toLowerCase() : "");
        if (initialId) {
            sel.value = initialId;
            await loadProjectFromDataverse(initialId);
        } else {
            setStatus("Nenhum projeto cadastrado ainda. Crie aqui ou clique em Abrir JSON.", false);
        }
    }

    async function loadProjectFromDataverse(projectId) {
        if (!projectId) return;
        setBusy(true);
        setStatus("Carregando projeto do Dataverse...", false);
        try {
            var xrm = DynamicsFitGap.getXrm();
            var exported = await DynamicsFitGap.Engine.exportProjectToDesktopJson(xrm, projectId);
            state.currentProjectId = projectId;
            state.doc = DynamicsFitGap.Engine.ensureProjectDefaults(exported);
            renderAll();
            setStatus("Projeto '" + state.doc.Name + "' carregado do Dataverse.", false);
        } catch (err) {
            setStatus("Erro ao carregar projeto: " + err.message, true);
        } finally {
            setBusy(false);
        }
    }

    async function saveCurrentProject(saveAsNew) {
        if (state.busy) return;
        setBusy(true);
        setStatus("Gravando projeto, requisitos, itens Fit-Gap, atividades e cronograma no Dataverse...", false);
        try {
            var xrm = DynamicsFitGap.getXrm();
            var targetId = saveAsNew ? "" : state.currentProjectId;
            var res = await DynamicsFitGap.Engine.importDesktopJsonToDataverse(xrm, state.doc, targetId);
            state.currentProjectId = res.projectId;
            await refreshProjectDropdownOnly(res.projectId);
            setStatus("Salvo com sucesso no Dataverse (" + res.requirementCount + " requisito(s) e cronograma atualizado).", false);
        } catch (err) {
            setStatus("Falha ao salvar no Dataverse: " + err.message, true);
        } finally {
            setBusy(false);
        }
    }

    async function refreshProjectDropdownOnly(selectedId) {
        var xrm = DynamicsFitGap.getXrm();
        var res = await xrm.WebApi.retrieveMultipleRecords(
            "atos_projeto",
            "?$select=atos_projetoid,atos_nomedoprojeto,atos_cliente&$filter=statecode eq 0&$orderby=modifiedon desc&$top=5000"
        );
        state.projects = res.entities || [];
        var sel = document.getElementById("dataverseProjectSelect");
        sel.innerHTML = "<option value=\"\">Selecionar projeto salvo no Dataverse...</option>";
        state.projects.forEach(function (p) {
            var id = String(p.atos_projetoid || "").replace(/[{}]/g, "").toLowerCase();
            var o = document.createElement("option");
            o.value = id;
            o.textContent = (p.atos_nomedoprojeto || "Projeto") + (p.atos_cliente ? " — " + p.atos_cliente : "");
            if (id === selectedId) o.selected = true;
            sel.appendChild(o);
        });
    }

    async function exportOfficialDocx(commercial) {
        if (state.busy) return;
        setBusy(true);
        var kindLabel = commercial ? "Proposta Comercial" : "Proposta Técnica";
        setStatus("Gerando " + kindLabel + " no modelo oficial Semantix (.docx)...", false);
        try {
            var bytes = commercial
                ? await DynamicsFitGap.SemantixDocx.createCommercialDocxBytes(state.doc)
                : await DynamicsFitGap.SemantixDocx.createTechnicalDocxBytes(state.doc);
            var prefix = makeSafeFileName(state.doc.ProposalCode || state.doc.Name || "Semantix");
            var filename = prefix + " - " + kindLabel + ".docx";
            downloadBytes(bytes, filename, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
            setStatus(kindLabel + " gerada: " + filename, false);
        } catch (err) {
            setStatus("Erro ao exportar " + kindLabel + ": " + err.message, true);
        } finally {
            setBusy(false);
        }
    }

    function renderAll() {
        document.getElementById("projectNameInput").value = state.doc.Name || "";
        document.getElementById("clientNameInput").value = state.doc.Client || "";
        document.getElementById("proposalCodeInput").value = state.doc.ProposalCode || "";
        document.getElementById("schedStartInput").value = String(state.doc.ScheduleStartDate || "").substring(0, 10);
        document.getElementById("schedHoursInput").value = state.doc.Settings.WorkHoursPerDay || 8;

        renderFitGapTables();
        renderSettingsTables();
        renderProposalValues();
        renderSummaryAndSchedule();
    }

    function renderSummaryAndSchedule() {
        var calc = DynamicsFitGap.Engine.calculateProjectScenarios(state.doc);
        state.doc = calc.document;

        document.getElementById("cardOptHours").textContent = fmtNum(calc.optimistic.roundedTotalHours, 1) + " h";
        document.getElementById("cardOptPrice").textContent = "Preço estimado: " + fmtMoney(calc.optimistic.estimatedPrice);

        document.getElementById("cardAvgHours").textContent = fmtNum(calc.average.roundedTotalHours, 1) + " h";
        document.getElementById("cardAvgPrice").textContent = "Preço estimado: " + fmtMoney(calc.average.estimatedPrice);

        document.getElementById("cardPessHours").textContent = fmtNum(calc.pessimistic.roundedTotalHours, 1) + " h";
        document.getElementById("cardPessPrice").textContent = "Preço estimado: " + fmtMoney(calc.pessimistic.estimatedPrice);

        var actBody = document.getElementById("summaryActivitiesBody");
        actBody.innerHTML = calc.summaryActivities.map(function (row) {
            return "<tr class=\"" + (row.isTotal ? "total-row" : "") + "\">" +
                "<td>" + escapeHtml(row.name) + "</td>" +
                "<td class=\"num\">" + fmtNum(row.optimisticHours, 1) + "</td>" +
                "<td class=\"num\">" + fmtNum(row.averageHours, 1) + "</td>" +
                "<td class=\"num\">" + fmtNum(row.pessimisticHours, 1) + "</td>" +
                "<td class=\"num\">" + (row.hourlyRate !== null ? fmtMoney(row.hourlyRate) : "—") + "</td>" +
                "<td class=\"num\">" + fmtMoney(row.averageCost) + "</td>" +
                "<td class=\"num\">" + (row.estimatedPrice !== null ? fmtMoney(row.estimatedPrice) : "") + "</td>" +
                "</tr>";
        }).join("");

        var reqBody = document.getElementById("summaryRequirementsBody");
        reqBody.innerHTML = calc.summaryRequirements.length
            ? calc.summaryRequirements.map(function (r) {
                return "<tr>" +
                    "<td>" + escapeHtml(r.code) + "</td>" +
                    "<td>" + escapeHtml(r.name) + "</td>" +
                    "<td class=\"num\">" + fmtNum(r.optimisticHours, 1) + "</td>" +
                    "<td class=\"num\">" + fmtNum(r.averageHours, 1) + "</td>" +
                    "<td class=\"num\">" + fmtNum(r.pessimisticHours, 1) + "</td>" +
                    "<td class=\"num\">" + fmtNum(r.costShare * 100, 1) + "%</td>" +
                    "<td class=\"num\">" + fmtMoney(r.estimatedPrice) + "</td>" +
                    "</tr>";
            }).join("")
            : "<tr><td colspan=\"7\" style=\"text-align:center;color:var(--muted);\">Adicione requisitos na aba 02 Fit-Gap para calcular a estimativa.</td></tr>";

        renderTeamMatrix(calc);
        renderScheduleViews(calc);
        renderPersonaInsight(calc);
    }

    function renderPersonaInsight(calc) {
        var bar = document.getElementById("personaInsightBar");
        if (!bar) return;
        var items = state.doc.Items || [];
        var fitCount = items.filter(function (i) {
            var c = String(i.Category || "").toLowerCase();
            return c === "recursos padrão" || c === "configuração";
        }).length;
        var gapCount = Math.max(0, items.length - fitCount);

        if (state.activePersona === "analista-testes-fitgap") {
            var qaHrs = (calc.average.activityHours["Testes"] || 0) + (calc.average.activityHours["Homologação"] || 0);
            bar.innerHTML =
                "<strong>Parecer — Analista de Testes • Especialista Fit-Gap (Dynamics 365 &amp; Power Platform):</strong> " +
                items.length + " item(ns) avaliados (" + fitCount + " Fit nativo / " + gapCount + " Gap customizado) • " +
                "Esforço QA + Homologação: <strong>" + fmtNum(qaHrs, 1) + " h</strong> • " +
                "Faixa total com segurança (" + fmtNum(state.doc.Settings.SafetyCoefficient * 100, 0) + "%): <strong>" +
                fmtNum(calc.optimistic.roundedTotalHours, 1) + " h → " + fmtNum(calc.pessimistic.roundedTotalHours, 1) + " h</strong>.";
        } else if (state.activePersona === "key-user-fitgap") {
            var uatHrs = calc.average.activityHours["Homologação"] || 0;
            var customSecs = ["Objective", "Scope", "OutOfScope", "Assumptions", "Responsibilities", "Deliverables", "Risks"]
                .filter(function (k) { return state.doc.ProposalDetails && state.doc.ProposalDetails["UseDefault" + k] === false; }).length;
            bar.innerHTML =
                "<strong>Parecer — Key User (Cadastro via Planilha/Proposta &amp; Validação no Canvas App):</strong> " +
                "Proposta <strong>" + escapeHtml(state.doc.ProposalCode || "—") + "</strong> (" + escapeHtml(state.doc.Client || "Cliente") + ") • " +
                state.doc.Requirements.length + " RQ(s) e " + items.length + " item(ns) Fit-Gap importados (" + customSecs + "/7 seções da proposta preenchidas) • " +
                "Homologação de negócio: <strong>" + fmtNum(uatHrs, 1) + " h</strong> • Pronto para validação no Canvas App.";
        } else {
            var archDevHrs = (calc.average.activityHours["Arquitetura"] || 0) + (calc.average.activityHours["Funcional"] || 0) + (calc.average.activityHours["Desenvolvimento"] || 0);
            bar.innerHTML =
                "<strong>Parecer — Especialista em Power Platform (Dynamics 365 &amp; Power Platform):</strong> " +
                state.doc.Requirements.length + " requisito(s) mapeado(s) no ecossistema Microsoft Dynamics 365 &amp; Power Platform (" +
                fitCount + " Fit / " + gapCount + " extensões Model-Driven, Canvas, Dataverse, Power Automate e Plugins) • " +
                "Arquitetura + Construção direta: <strong>" + fmtNum(archDevHrs, 1) + " h</strong>.";
        }
    }

    function renderFitGapTables() {
        var reqBody = document.getElementById("requirementsBody");
        reqBody.innerHTML = "";
        state.doc.Requirements.forEach(function (req, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td><input class=\"cell-input\" data-req-code=\"" + idx + "\" value=\"" + escapeAttr(req.Code) + "\"></td>" +
                "<td><input class=\"cell-input\" data-req-name=\"" + idx + "\" value=\"" + escapeAttr(req.Name) + "\"></td>" +
                "<td><button type=\"button\" class=\"btn danger\" style=\"height:26px;padding:0 8px;\" data-req-del=\"" + idx + "\">Excluir</button></td>";
            reqBody.appendChild(tr);
        });

        Array.from(reqBody.querySelectorAll("[data-req-code]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                var i = Number(inp.getAttribute("data-req-code"));
                var oldCode = state.doc.Requirements[i].Code;
                var newCode = inp.value.trim() || oldCode;
                state.doc.Requirements[i].Code = newCode;
                state.doc.Items.forEach(function (it) { if (it.RequirementCode.toLowerCase() === oldCode.toLowerCase()) it.RequirementCode = newCode; });
                state.doc.ActivityAssignments.forEach(function (a) { if (a.RequirementCode.toLowerCase() === oldCode.toLowerCase()) a.RequirementCode = newCode; });
                renderAll();
            });
        });
        Array.from(reqBody.querySelectorAll("[data-req-name]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                var i = Number(inp.getAttribute("data-req-name"));
                state.doc.Requirements[i].Name = inp.value;
                renderSummaryAndSchedule();
            });
        });
        Array.from(reqBody.querySelectorAll("[data-req-del]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                var i = Number(btn.getAttribute("data-req-del"));
                var code = state.doc.Requirements[i].Code;
                state.doc.Requirements.splice(i, 1);
                state.doc.Items = state.doc.Items.filter(function (it) { return it.RequirementCode.toLowerCase() !== code.toLowerCase(); });
                state.doc.ActivityAssignments = state.doc.ActivityAssignments.filter(function (a) { return a.RequirementCode.toLowerCase() !== code.toLowerCase(); });
                renderAll();
            });
        });

        var ratesNorm = state.doc.Settings.ComplexityRates.map(function (r) {
            return { category: r.Category, complexity: r.Complexity, optimisticHours: r.OptimisticHours, pessimisticHours: r.PessimisticHours };
        });

        var itemsBody = document.getElementById("itemsBody");
        itemsBody.innerHTML = "";
        state.doc.Items.forEach(function (it, idx) {
            var sc = DynamicsFitGap.Engine.getItemScenarioHours(ratesNorm, {
                category: it.Category,
                complexity: it.Complexity,
                measuredOptimisticHours: it.MeasuredOptimisticHours,
                measuredPessimisticHours: it.MeasuredPessimisticHours
            });
            var reqOptions = state.doc.Requirements.map(function (r) {
                return "<option value=\"" + escapeAttr(r.Code) + "\"" + (r.Code.toLowerCase() === String(it.RequirementCode || "").toLowerCase() ? " selected" : "") + ">" + escapeHtml(r.Code) + "</option>";
            }).join("");
            var catOptions = DynamicsFitGap.Engine.CATEGORIES.map(function (c) {
                return "<option value=\"" + escapeAttr(c) + "\"" + (c === it.Category ? " selected" : "") + ">" + escapeHtml(c) + "</option>";
            }).join("");
            var compOptions = DynamicsFitGap.Engine.COMPLEXITIES.map(function (c) {
                return "<option value=\"" + escapeAttr(c) + "\"" + (c === it.Complexity ? " selected" : "") + ">" + escapeHtml(c) + "</option>";
            }).join("");

            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td><select class=\"cell-select\" data-it-req=\"" + idx + "\">" + reqOptions + "</select></td>" +
                "<td><input class=\"cell-input\" data-it-desc=\"" + idx + "\" value=\"" + escapeAttr(it.Description) + "\"></td>" +
                "<td><input class=\"cell-input\" list=\"d365PlatformsList\" data-it-feat=\"" + idx + "\" value=\"" + escapeAttr(it.PlatformOrFeature) + "\"></td>" +
                "<td><select class=\"cell-select\" data-it-cat=\"" + idx + "\">" + catOptions + "</select></td>" +
                "<td><select class=\"cell-select\" data-it-comp=\"" + idx + "\">" + compOptions + "</select></td>" +
                "<td class=\"num\">" + fmtNum(sc.optimistic, 1) + "</td>" +
                "<td class=\"num\" style=\"font-weight:700;\">" + fmtNum(sc.probable, 1) + "</td>" +
                "<td class=\"num\">" + fmtNum(sc.pessimistic, 1) + "</td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.5\" min=\"0\" data-it-mopt=\"" + idx + "\" value=\"" + (it.MeasuredOptimisticHours !== null && it.MeasuredOptimisticHours !== undefined ? it.MeasuredOptimisticHours : "") + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.5\" min=\"0\" data-it-mpess=\"" + idx + "\" value=\"" + (it.MeasuredPessimisticHours !== null && it.MeasuredPessimisticHours !== undefined ? it.MeasuredPessimisticHours : "") + "\"></td>" +
                "<td><button type=\"button\" class=\"btn danger\" style=\"height:26px;padding:0 8px;\" data-it-del=\"" + idx + "\">Excluir</button></td>";
            itemsBody.appendChild(tr);
        });

        function bindItemField(attr, fn) {
            Array.from(itemsBody.querySelectorAll("[" + attr + "]")).forEach(function (el) {
                el.addEventListener("change", function () {
                    var i = Number(el.getAttribute(attr));
                    fn(state.doc.Items[i], el.value);
                    renderFitGapTables();
                    renderSummaryAndSchedule();
                });
            });
        }
        bindItemField("data-it-req", function (it, v) { it.RequirementCode = v; });
        bindItemField("data-it-desc", function (it, v) { it.Description = v; });
        bindItemField("data-it-feat", function (it, v) { it.PlatformOrFeature = v; });
        bindItemField("data-it-cat", function (it, v) { it.Category = v; });
        bindItemField("data-it-comp", function (it, v) { it.Complexity = v; });
        bindItemField("data-it-mopt", function (it, v) { it.MeasuredOptimisticHours = v === "" ? null : Math.max(0, Number(v)); });
        bindItemField("data-it-mpess", function (it, v) { it.MeasuredPessimisticHours = v === "" ? null : Math.max(0, Number(v)); });

        Array.from(itemsBody.querySelectorAll("[data-it-del]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                state.doc.Items.splice(Number(btn.getAttribute("data-it-del")), 1);
                renderFitGapTables();
                renderSummaryAndSchedule();
            });
        });
    }

    function renderTeamMatrix(calc) {
        var head = document.getElementById("teamMatrixHead");
        var body = document.getElementById("teamMatrixBody");
        var acts = state.doc.Settings.Activities;
        var profiles = state.doc.Settings.ProfessionalProfiles;

        head.innerHTML = "<tr><th>RQ</th><th style=\"min-width:170px;\">Requisito</th>" +
            acts.map(function (a) {
                return "<th style=\"min-width:145px;\">" + escapeHtml(a.Name) + "<br><span style=\"font-weight:400;font-size:11px;\">Perfil</span></th>" +
                    "<th class=\"num\" style=\"min-width:85px;\">" + escapeHtml(a.Name) + "<br><span style=\"font-weight:400;font-size:11px;\">Horas (h)</span></th>";
            }).join("") + "</tr>";

        body.innerHTML = "";
        state.doc.Requirements.forEach(function (req) {
            var tr = document.createElement("tr");
            var html = "<td style=\"font-weight:700;\">" + escapeHtml(req.Code) + "</td><td>" + escapeHtml(req.Name) + "</td>";
            acts.forEach(function (act) {
                var asg = state.doc.ActivityAssignments.find(function (x) {
                    return x.RequirementCode.toLowerCase() === req.Code.toLowerCase() && x.ActivityName.toLowerCase() === act.Name.toLowerCase();
                });
                var autoHrs = calc.average.requirementActivityHours[req.Code + "\0" + act.Name] || 0;
                var hasOverride = asg && asg.HoursOverride !== null && asg.HoursOverride !== undefined;
                var shownHrs = hasOverride ? asg.HoursOverride : Number(autoHrs.toFixed(1));
                var profOpts = profiles.map(function (p) {
                    var sel = asg && asg.ProfessionalProfile && p.Name.toLowerCase() === asg.ProfessionalProfile.toLowerCase();
                    return "<option value=\"" + escapeAttr(p.Name) + "\"" + (sel ? " selected" : "") + ">" + escapeHtml(p.Name) + "</option>";
                }).join("");

                html += "<td><select class=\"cell-select\" data-asg-prof=\"" + escapeAttr(req.Code + "|" + act.Name) + "\">" + profOpts + "</select></td>" +
                    "<td><input class=\"cell-input num" + (hasOverride ? " overridden" : "") + "\" type=\"number\" step=\"0.5\" min=\"0\" data-asg-hrs=\"" + escapeAttr(req.Code + "|" + act.Name) + "\" value=\"" + shownHrs + "\"></td>";
            });
            tr.innerHTML = html;
            body.appendChild(tr);
        });

        Array.from(body.querySelectorAll("[data-asg-prof]")).forEach(function (sel) {
            sel.addEventListener("change", function () {
                var parts = sel.getAttribute("data-asg-prof").split("|");
                var asg = state.doc.ActivityAssignments.find(function (x) {
                    return x.RequirementCode.toLowerCase() === parts[0].toLowerCase() && x.ActivityName.toLowerCase() === parts[1].toLowerCase();
                });
                if (asg) asg.ProfessionalProfile = sel.value;
                renderSummaryAndSchedule();
            });
        });

        Array.from(body.querySelectorAll("[data-asg-hrs]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                var parts = inp.getAttribute("data-asg-hrs").split("|");
                var asg = state.doc.ActivityAssignments.find(function (x) {
                    return x.RequirementCode.toLowerCase() === parts[0].toLowerCase() && x.ActivityName.toLowerCase() === parts[1].toLowerCase();
                });
                if (asg) {
                    asg.HoursOverride = inp.value.trim() === "" ? null : Math.max(0, Number(inp.value));
                }
                renderSummaryAndSchedule();
            });
        });
    }

    function recalcTaxSum() {
        var total = state.doc.Settings.Taxes.reduce(function (s, t) { return s + Number(t.Percent || 0); }, 0);
        state.doc.Settings.TaxPercent = Math.min(0.9999, Math.max(0, total));
    }

    function renderSettingsTables() {
        document.getElementById("paramMargin").value = Number((state.doc.Settings.MarginPercent * 100).toFixed(2));
        document.getElementById("paramTax").value = Number((state.doc.Settings.TaxPercent * 100).toFixed(2));
        document.getElementById("paramAdditional").value = Number((state.doc.Settings.AdditionalChargePercent * 100).toFixed(2));
        document.getElementById("paramSafety").value = Number((state.doc.Settings.SafetyCoefficient * 100).toFixed(2));

        var taxesBody = document.getElementById("taxesBody");
        taxesBody.innerHTML = "";
        state.doc.Settings.Taxes.forEach(function (t, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td><input class=\"cell-input\" data-tax-name=\"" + idx + "\" value=\"" + escapeAttr(t.Name) + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.01\" min=\"0\" data-tax-pct=\"" + idx + "\" value=\"" + Number((t.Percent * 100).toFixed(2)) + "\"></td>" +
                "<td><button type=\"button\" class=\"btn danger\" style=\"height:26px;padding:0 8px;\" data-tax-del=\"" + idx + "\">Excluir</button></td>";
            taxesBody.appendChild(tr);
        });
        Array.from(taxesBody.querySelectorAll("[data-tax-name]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Taxes[Number(inp.getAttribute("data-tax-name"))].Name = inp.value;
            });
        });
        Array.from(taxesBody.querySelectorAll("[data-tax-pct]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Taxes[Number(inp.getAttribute("data-tax-pct"))].Percent = Math.max(0, Number(inp.value || 0) / 100);
                recalcTaxSum();
                document.getElementById("paramTax").value = Number((state.doc.Settings.TaxPercent * 100).toFixed(2));
                renderSummaryAndSchedule();
            });
        });
        Array.from(taxesBody.querySelectorAll("[data-tax-del]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                state.doc.Settings.Taxes.splice(Number(btn.getAttribute("data-tax-del")), 1);
                recalcTaxSum();
                renderSettingsTables();
                renderSummaryAndSchedule();
            });
        });

        var actBody = document.getElementById("activityParamsBody");
        actBody.innerHTML = "";
        state.doc.Settings.Activities.forEach(function (a, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td style=\"font-weight:600;\">" + escapeHtml(a.Name) + "</td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.5\" min=\"0\" data-act-coeff=\"" + idx + "\" value=\"" + Number((a.Coefficient * 100).toFixed(1)) + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.01\" min=\"0\" data-act-rate=\"" + idx + "\" value=\"" + Number(a.HourlyRate.toFixed(2)) + "\"></td>";
            actBody.appendChild(tr);
        });
        Array.from(actBody.querySelectorAll("[data-act-coeff]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Activities[Number(inp.getAttribute("data-act-coeff"))].Coefficient = Math.max(0, Number(inp.value || 0) / 100);
                renderSummaryAndSchedule();
            });
        });
        Array.from(actBody.querySelectorAll("[data-act-rate]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Activities[Number(inp.getAttribute("data-act-rate"))].HourlyRate = Math.max(0, Number(inp.value || 0));
                renderSummaryAndSchedule();
            });
        });

        var profBody = document.getElementById("profilesBody");
        profBody.innerHTML = "";
        state.doc.Settings.ProfessionalProfiles.forEach(function (p, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td><input class=\"cell-input\" data-prof-name=\"" + idx + "\" value=\"" + escapeAttr(p.Name) + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.01\" min=\"0\" data-prof-rate=\"" + idx + "\" value=\"" + Number(p.HourlyRate.toFixed(2)) + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"1\" min=\"1\" max=\"100\" data-prof-cap=\"" + idx + "\" value=\"" + p.ParallelCapacity + "\"></td>" +
                "<td><button type=\"button\" class=\"btn danger\" style=\"height:26px;padding:0 8px;\" data-prof-del=\"" + idx + "\">Excluir</button></td>";
            profBody.appendChild(tr);
        });
        Array.from(profBody.querySelectorAll("[data-prof-name]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                var i = Number(inp.getAttribute("data-prof-name"));
                var oldN = state.doc.Settings.ProfessionalProfiles[i].Name;
                var newN = inp.value.trim() || oldN;
                state.doc.Settings.ProfessionalProfiles[i].Name = newN;
                state.doc.ActivityAssignments.forEach(function (a) { if (a.ProfessionalProfile.toLowerCase() === oldN.toLowerCase()) a.ProfessionalProfile = newN; });
                renderSummaryAndSchedule();
            });
        });
        Array.from(profBody.querySelectorAll("[data-prof-rate]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.ProfessionalProfiles[Number(inp.getAttribute("data-prof-rate"))].HourlyRate = Math.max(0, Number(inp.value || 0));
                renderSummaryAndSchedule();
            });
        });
        Array.from(profBody.querySelectorAll("[data-prof-cap]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.ProfessionalProfiles[Number(inp.getAttribute("data-prof-cap"))].ParallelCapacity = Math.max(1, Math.floor(Number(inp.value || 1)));
                renderSummaryAndSchedule();
            });
        });
        Array.from(profBody.querySelectorAll("[data-prof-del]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                if (state.doc.Settings.ProfessionalProfiles.length <= 1) return;
                state.doc.Settings.ProfessionalProfiles.splice(Number(btn.getAttribute("data-prof-del")), 1);
                renderSettingsTables();
                renderSummaryAndSchedule();
            });
        });

        var compBody = document.getElementById("complexityBody");
        compBody.innerHTML = "";
        state.doc.Settings.ComplexityRates.forEach(function (r, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td>" + escapeHtml(r.Category) + "</td>" +
                "<td>" + escapeHtml(r.Complexity) + "</td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.5\" min=\"0\" data-cr-opt=\"" + idx + "\" value=\"" + r.OptimisticHours + "\"></td>" +
                "<td><input class=\"cell-input num\" type=\"number\" step=\"0.5\" min=\"0\" data-cr-pess=\"" + idx + "\" value=\"" + r.PessimisticHours + "\"></td>";
            compBody.appendChild(tr);
        });
        Array.from(compBody.querySelectorAll("[data-cr-opt]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.ComplexityRates[Number(inp.getAttribute("data-cr-opt"))].OptimisticHours = Math.max(0, Number(inp.value || 0));
                renderFitGapTables();
                renderSummaryAndSchedule();
            });
        });
        Array.from(compBody.querySelectorAll("[data-cr-pess]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.ComplexityRates[Number(inp.getAttribute("data-cr-pess"))].PessimisticHours = Math.max(0, Number(inp.value || 0));
                renderFitGapTables();
                renderSummaryAndSchedule();
            });
        });

        var holBody = document.getElementById("holidaysBody");
        holBody.innerHTML = "";
        state.doc.Settings.Holidays.sort(function (a, b) { return String(a.Date).localeCompare(String(b.Date)); });
        state.doc.Settings.Holidays.forEach(function (h, idx) {
            var tr = document.createElement("tr");
            tr.innerHTML =
                "<td><input class=\"cell-input\" type=\"date\" data-hol-date=\"" + idx + "\" value=\"" + escapeAttr(String(h.Date || "").substring(0, 10)) + "\"></td>" +
                "<td><input class=\"cell-input\" data-hol-name=\"" + idx + "\" value=\"" + escapeAttr(h.Name) + "\"></td>" +
                "<td><button type=\"button\" class=\"btn danger\" style=\"height:26px;padding:0 8px;\" data-hol-del=\"" + idx + "\">Excluir</button></td>";
            holBody.appendChild(tr);
        });
        Array.from(holBody.querySelectorAll("[data-hol-date]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Holidays[Number(inp.getAttribute("data-hol-date"))].Date = inp.value + "T00:00:00";
                renderSummaryAndSchedule();
            });
        });
        Array.from(holBody.querySelectorAll("[data-hol-name]")).forEach(function (inp) {
            inp.addEventListener("change", function () {
                state.doc.Settings.Holidays[Number(inp.getAttribute("data-hol-name"))].Name = inp.value;
            });
        });
        Array.from(holBody.querySelectorAll("[data-hol-del]")).forEach(function (btn) {
            btn.addEventListener("click", function () {
                state.doc.Settings.Holidays.splice(Number(btn.getAttribute("data-hol-del")), 1);
                renderSettingsTables();
                renderSummaryAndSchedule();
            });
        });
    }

    function renderProposalValues() {
        var engine = DynamicsFitGap.Engine;
        TECH_FIELDS.concat(COMM_FIELDS).forEach(function (def) {
            var key = def.realKey || def.key;
            var useDef = Boolean(state.doc.ProposalDetails["UseDefault" + key]);
            var chk = document.querySelector("[data-prop-default=\"" + key + "\"]");
            var txt = document.querySelector("[data-prop-input=\"" + key + "\"]");
            if (!chk || !txt) return;
            chk.checked = useDef;
            txt.readOnly = useDef;
            txt.value = useDef
                ? engine.defaultProposalText(state.doc, key)
                : String(key === "ValidityDays" ? (state.doc.ProposalDetails.ValidityDays || 30) : (state.doc.ProposalDetails[key] || ""));
        });
    }

    function renderScheduleViews(calc) {
        var items = DynamicsFitGap.SemantixDocx.buildScheduleItemsForDoc(state.doc, calc.average);
        var sumEl = document.getElementById("scheduleSummaryText");
        var macroHost = document.getElementById("macroChartHost");
        var ganttHost = document.getElementById("detailedGanttHost");

        if (!items.length) {
            sumEl.textContent = "Nenhuma atividade com horas previstas para agendar.";
            macroHost.innerHTML = "<div style=\"padding:20px;text-align:center;color:var(--muted);\">Adicione requisitos e itens Fit-Gap para gerar o Cronograma Macro.</div>";
            ganttHost.innerHTML = "<div style=\"padding:20px;text-align:center;color:var(--muted);\">Sem atividades programadas.</div>";
            return;
        }

        var minAt = new Date(Math.min.apply(null, items.map(function (i) { return i.startAt.getTime(); })));
        var maxAt = new Date(Math.max.apply(null, items.map(function (i) { return i.finishAt.getTime(); })));
        var holSet = new Set((state.doc.Settings.Holidays || []).map(function (h) { return String(h.Date).substring(0, 10); }));
        var bDays = countBusinessDays(minAt, maxAt, holSet);

        sumEl.textContent = "Início: " + fmtDateTime(minAt) + "  |  Conclusão prevista: " + fmtDateTime(maxAt) + "  |  " + bDays + " dia(s) útil(eis)";

        var macroPng = DynamicsFitGap.SemantixDocx.renderMacroSchedulePng(state.doc, items);
        if (macroPng && macroPng.base64) {
            macroHost.innerHTML = "<img alt=\"Cronograma Macro\" style=\"max-width:100%;height:auto;display:block;\" src=\"data:image/png;base64," + macroPng.base64 + "\">";
        }

        var startDay = new Date(minAt.getFullYear(), minAt.getMonth(), minAt.getDate());
        var endDay = new Date(maxAt.getFullYear(), maxAt.getMonth(), maxAt.getDate());
        var totalDays = Math.max(1, Math.round((endDay.getTime() - startDay.getTime()) / 86400000) + 1);
        var dayW = Math.max(22, Math.min(38, Math.floor(760 / totalDays)));
        var leftW = 310;
        var hdrH = 38;
        var rowH = 30;
        var svgW = leftW + totalDays * dayW + 16;
        var svgH = hdrH + items.length * rowH + 10;

        var palette = ["#5a179a", "#7f35fd", "#25084a", "#0284c7", "#0f766e", "#9333ea", "#4f46e5"];
        var profColor = {};
        var pIdx = 0;

        var svg = ["<svg width=\"" + svgW + "\" height=\"" + svgH + "\" xmlns=\"http://www.w3.org/2000/svg\" style=\"font-family:'Segoe UI',Arial,sans-serif;font-size:11.5px;\">"];
        svg.push("<rect x=\"0\" y=\"0\" width=\"" + svgW + "\" height=\"" + hdrH + "\" fill=\"#f4f1fa\"/>");
        svg.push("<text x=\"10\" y=\"24\" font-weight=\"700\" fill=\"#5a179a\">RQ / Atividade / Perfil</text>");

        for (var d = 0; d < totalDays; d++) {
            var cur = new Date(startDay.getTime() + d * 86400000);
            var dx = leftW + d * dayW;
            var iso = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0");
            var isWknd = cur.getDay() === 0 || cur.getDay() === 6;
            var isHol = holSet.has(iso);
            if (isHol || isWknd) {
                svg.push("<rect x=\"" + dx + "\" y=\"" + hdrH + "\" width=\"" + dayW + "\" height=\"" + (svgH - hdrH) + "\" fill=\"" + (isHol ? "#fef3c7" : "#f5f3f9") + "\"/>");
            }
            svg.push("<line x1=\"" + dx + "\" y1=\"0\" x2=\"" + dx + "\" y2=\"" + svgH + "\" stroke=\"#e6dfef\"/>");
            if (dayW >= 26 || d % 2 === 0) {
                svg.push("<text x=\"" + (dx + 4) + "\" y=\"24\" font-size=\"10\" fill=\"" + (isHol ? "#b45309" : "#696274") + "\">" + String(cur.getDate()).padStart(2, "0") + "/" + String(cur.getMonth() + 1).padStart(2, "0") + "</text>");
            }
        }

        items.forEach(function (it, idx) {
            var ry = hdrH + idx * rowH;
            if (!profColor[it.profileName]) {
                profColor[it.profileName] = palette[pIdx % palette.length];
                pIdx++;
            }
            svg.push("<line x1=\"0\" y1=\"" + (ry + rowH) + "\" x2=\"" + svgW + "\" y2=\"" + (ry + rowH) + "\" stroke=\"#f1ecf8\"/>");
            var label = it.requirementCode + " • " + it.activityName + " (" + it.profileName + ")";
            svg.push("<text x=\"10\" y=\"" + (ry + 19) + "\" fill=\"#16121f\">" + escapeHtml(label.length > 44 ? label.substring(0, 42) + "…" : label) + "</text>");

            var offStart = Math.max(0, (it.startAt.getTime() - startDay.getTime()) / 86400000);
            var offEnd = Math.max(offStart + 0.25, (it.finishAt.getTime() - startDay.getTime()) / 86400000);
            var bx = leftW + offStart * dayW;
            var bw = Math.max(8, (offEnd - offStart) * dayW);
            svg.push("<rect x=\"" + bx.toFixed(1) + "\" y=\"" + (ry + 6) + "\" width=\"" + bw.toFixed(1) + "\" height=\"18\" rx=\"4\" fill=\"" + profColor[it.profileName] + "\"><title>" +
                escapeHtml(label + " — " + fmtNum(it.hours, 1) + "h (" + fmtDateTime(it.startAt) + " → " + fmtDateTime(it.finishAt) + ")") + "</title></rect>");
        });

        svg.push("</svg>");
        ganttHost.innerHTML = svg.join("");
    }

    function countBusinessDays(start, end, holSet) {
        var cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        var last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
        var count = 0;
        while (cur <= last) {
            var iso = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0");
            if (cur.getDay() !== 0 && cur.getDay() !== 6 && !holSet.has(iso)) count++;
            cur.setDate(cur.getDate() + 1);
        }
        return count;
    }

    function setBusy(b) {
        state.busy = b;
        ["btnNew", "btnLoadMarketing", "btnOpenJson", "btnSaveDataverse", "btnSaveAsNew", "btnExportJson", "btnExportTechDocx", "btnExportCommDocx"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.disabled = b;
        });
    }

    function setStatus(msg, isErr) {
        var el = document.getElementById("statusLabel");
        if (!el) return;
        el.textContent = msg;
        el.className = isErr ? "status-text error" : "status-text";
    }

    function downloadBytes(uint8, filename, mime) {
        var blob = new Blob([uint8], { type: mime });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    }

    function makeSafeFileName(s) {
        return String(s || "Estimativa").replace(/[<>:"/\\|?*]/g, "-").trim() || "Estimativa";
    }

    function fmtNum(val, dec) {
        return Number(val || 0).toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    }

    function fmtMoney(val) {
        return Number(val || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    function fmtDateTime(d) {
        return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear() + " " +
            String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    function escapeHtml(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function escapeAttr(s) {
        return escapeHtml(s).replace(/"/g, "&quot;");
    }

    return {
        onLoad: onLoad
    };
}());
