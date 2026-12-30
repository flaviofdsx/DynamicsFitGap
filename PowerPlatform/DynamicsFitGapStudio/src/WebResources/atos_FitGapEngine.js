var DynamicsFitGap = window.DynamicsFitGap || {};

DynamicsFitGap.Engine = (function () {
    "use strict";

    var CATEGORIES = [
        "Recursos padrão",
        "Configuração",
        "Fluxo de trabalho",
        "Personalização",
        "Desenvolvimento",
        "Instalação / Manutenção",
        "Relatório"
    ];

    var COMPLEXITIES = [
        "Extremamente Simples",
        "Muito Simples",
        "Simples",
        "Média Baixa",
        "Média",
        "Média Alta",
        "Complexa",
        "Muito Complexa",
        "Extremamente Complexa"
    ];

    var LIFECYCLE_STAGES = [
        "Em Estimativa",
        "Em Revisão SDM",
        "Enviada ao Cliente",
        "Go",
        "No-Go"
    ];

    var DEFAULT_ACTIVITIES = [
        { name: "Análise", coefficient: 0.35, hourlyRate: 115.68, defaultProfile: "Senior AD04", order: 1, choice: 685300000 },
        { name: "Funcional", coefficient: 0.0, hourlyRate: 115.68, defaultProfile: "Senior AD04", order: 2, choice: 685300002 },
        { name: "Arquitetura", coefficient: 0.20, hourlyRate: 320.49, defaultProfile: "Arquiteto ARC06", order: 3, choice: null },
        { name: "Desenvolvimento", coefficient: 0.0, hourlyRate: 65.32, defaultProfile: "Pleno AD03", order: 4, choice: 685300001 },
        { name: "Testes", coefficient: 0.20, hourlyRate: 65.32, defaultProfile: "Pleno AD03", order: 5, choice: 685300003 },
        { name: "Homologação", coefficient: 0.30, hourlyRate: 115.68, defaultProfile: "Senior AD04", order: 6, choice: null },
        { name: "Documentação", coefficient: 0.20, hourlyRate: 65.32, defaultProfile: "Pleno AD03", order: 7, choice: null },
        { name: "Gerenciamento do projeto", coefficient: 0.20, hourlyRate: 127.79, defaultProfile: "Gerente de Projetos Senior PM04", order: 8, choice: null },
        { name: "Instalação", coefficient: 0.0, hourlyRate: 65.32, defaultProfile: "Pleno AD03", order: 9, choice: 685300004 }
    ];

    var PLATFORMS = [
        "Dynamics 365 & Power Platform",
        "Dynamics 365 Sales",
        "Dynamics 365 Customer Service",
        "Dynamics 365 Customer Insights / Marketing",
        "Dynamics 365 Field Service",
        "Power Apps (Model-Driven)",
        "Power Apps (Canvas)",
        "Power Automate",
        "Microsoft Dataverse",
        "Power Pages",
        "Power BI",
        "Copilot Studio"
    ];

    var DEFAULT_PROFILES = [
        { name: "Junior AD02", hourlyRate: 44.15, parallelCapacity: 1, dailyHours: 8 },
        { name: "Pleno AD03", hourlyRate: 65.32, parallelCapacity: 1, dailyHours: 8 },
        { name: "Senior AD04", hourlyRate: 115.68, parallelCapacity: 1, dailyHours: 8 },
        { name: "Especialista AD05", hourlyRate: 190.11, parallelCapacity: 1, dailyHours: 8 },
        { name: "Arquiteto ARC05", hourlyRate: 175.57, parallelCapacity: 1, dailyHours: 8 },
        { name: "Arquiteto ARC06", hourlyRate: 320.49, parallelCapacity: 1, dailyHours: 8 },
        { name: "Gerente de Projetos Senior PM04", hourlyRate: 127.79, parallelCapacity: 1, dailyHours: 8 },
        { name: "Gerente de Projetos Especialista PM05", hourlyRate: 190.11, parallelCapacity: 1, dailyHours: 8 },
        { name: "Gerente de Projetos Padrao PM06", hourlyRate: 271.08, parallelCapacity: 1, dailyHours: 8 }
    ];

    var DEFAULT_COMPLEXITY_RATES = [
        { category: "Recursos padrão", complexity: "Simples", optimisticHours: 1, pessimisticHours: 2 },
        { category: "Recursos padrão", complexity: "Média", optimisticHours: 3, pessimisticHours: 6 },
        { category: "Recursos padrão", complexity: "Complexa", optimisticHours: 8, pessimisticHours: 12 },
        { category: "Configuração", complexity: "Muito Simples", optimisticHours: 1, pessimisticHours: 2 },
        { category: "Configuração", complexity: "Simples", optimisticHours: 2, pessimisticHours: 4 },
        { category: "Configuração", complexity: "Média", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Configuração", complexity: "Complexa", optimisticHours: 8, pessimisticHours: 12 },
        { category: "Configuração", complexity: "Muito Complexa", optimisticHours: 16, pessimisticHours: 24 },
        { category: "Fluxo de trabalho", complexity: "Muito Simples", optimisticHours: 1, pessimisticHours: 2 },
        { category: "Fluxo de trabalho", complexity: "Simples", optimisticHours: 2, pessimisticHours: 4 },
        { category: "Fluxo de trabalho", complexity: "Média", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Fluxo de trabalho", complexity: "Complexa", optimisticHours: 8, pessimisticHours: 12 },
        { category: "Fluxo de trabalho", complexity: "Muito Complexa", optimisticHours: 16, pessimisticHours: 24 },
        { category: "Personalização", complexity: "Muito Simples", optimisticHours: 1, pessimisticHours: 2 },
        { category: "Personalização", complexity: "Simples", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Personalização", complexity: "Média", optimisticHours: 8, pessimisticHours: 12 },
        { category: "Personalização", complexity: "Complexa", optimisticHours: 16, pessimisticHours: 24 },
        { category: "Personalização", complexity: "Muito Complexa", optimisticHours: 24, pessimisticHours: 36 },
        { category: "Desenvolvimento", complexity: "Muito Simples", optimisticHours: 2, pessimisticHours: 4 },
        { category: "Desenvolvimento", complexity: "Simples", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Desenvolvimento", complexity: "Média Baixa", optimisticHours: 6, pessimisticHours: 12 },
        { category: "Desenvolvimento", complexity: "Média", optimisticHours: 8, pessimisticHours: 16 },
        { category: "Desenvolvimento", complexity: "Complexa", optimisticHours: 16, pessimisticHours: 24 },
        { category: "Desenvolvimento", complexity: "Muito Complexa", optimisticHours: 24, pessimisticHours: 40 },
        { category: "Desenvolvimento", complexity: "Extremamente Complexa", optimisticHours: 40, pessimisticHours: 80 },
        { category: "Instalação / Manutenção", complexity: "Simples", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Instalação / Manutenção", complexity: "Média", optimisticHours: 8, pessimisticHours: 16 },
        { category: "Instalação / Manutenção", complexity: "Complexa", optimisticHours: 16, pessimisticHours: 32 },
        { category: "Relatório", complexity: "Simples", optimisticHours: 4, pessimisticHours: 8 },
        { category: "Relatório", complexity: "Média", optimisticHours: 8, pessimisticHours: 16 },
        { category: "Relatório", complexity: "Complexa", optimisticHours: 16, pessimisticHours: 24 },
        { category: "Relatório", complexity: "Muito Complexa", optimisticHours: 24, pessimisticHours: 40 },
        { category: "Relatório", complexity: "Extremamente Complexa", optimisticHours: 40, pessimisticHours: 80 }
    ];

    function findComplexityRate(rates, category, complexity) {
        var list = Array.isArray(rates) && rates.length ? rates : DEFAULT_COMPLEXITY_RATES;
        var catLower = String(category || "").trim().toLowerCase();
        var compLower = String(complexity || "").trim().toLowerCase();
        var exact = list.find(function (r) {
            return String(r.category || "").trim().toLowerCase() === catLower &&
                String(r.complexity || "").trim().toLowerCase() === compLower;
        });
        if (exact) {
            return exact;
        }
        var sameCat = list.find(function (r) {
            return String(r.category || "").trim().toLowerCase() === catLower;
        });
        return sameCat || list[0];
    }

    function getItemScenarioHours(rates, item) {
        var rate = findComplexityRate(rates, item.category, item.complexity);
        var stdOpt = numberValue(rate.optimisticHours, 0);
        var stdPess = numberValue(rate.pessimisticHours, 0);
        var mOpt = numberOrNull(item.measuredOptimisticHours);
        var mPess = numberOrNull(item.measuredPessimisticHours);
        var opt = mOpt !== null ? (stdOpt + mOpt) / 2 : stdOpt;
        var pess = mPess !== null ? (stdPess + mPess) / 2 : stdPess;
        return {
            optimistic: opt,
            probable: (opt + pess) / 2,
            pessimistic: pess
        };
    }

    function calculateRequirementActivities(items, rates, activities) {
        var actDefs = Array.isArray(activities) && activities.length ? activities : DEFAULT_ACTIVITIES;
        var funcOpt = 0, funcPess = 0;
        var devOpt = 0, devPess = 0;
        var instOpt = 0, instPess = 0;

        (items || []).forEach(function (item) {
            var h = getItemScenarioHours(rates, item);
            var cat = String(item.category || "").trim().toLowerCase();
            if (cat === "desenvolvimento") {
                devOpt += h.optimistic;
                devPess += h.pessimistic;
            } else if (cat === "instalação / manutenção" || cat === "instalacao / manutencao" || cat === "instalação") {
                instOpt += h.optimistic;
                instPess += h.pessimistic;
            } else {
                funcOpt += h.optimistic;
                funcPess += h.pessimistic;
            }
        });

        var directOpt = funcOpt + devOpt;
        var directPess = funcPess + devPess;

        return actDefs.map(function (act, idx) {
            var nameLower = String(act.name || "").trim().toLowerCase();
            var opt = 0;
            var pess = 0;
            if (nameLower === "funcional") {
                opt = funcOpt;
                pess = funcPess;
            } else if (nameLower === "desenvolvimento") {
                opt = devOpt;
                pess = devPess;
            } else if (nameLower === "instalação" || nameLower === "instalacao") {
                opt = instOpt;
                pess = instPess;
            } else {
                var coeff = numberValue(act.coefficient, 0);
                opt = round2(directOpt * coeff);
                pess = round2(directPess * coeff);
            }
            var prob = round2((opt + pess) / 2);
            return {
                activityName: act.name,
                defaultProfile: act.defaultProfile || defaultProfileForActivity(act.name),
                order: act.order || (idx + 1),
                choice: act.choice !== undefined ? act.choice : choiceForActivity(act.name),
                optimisticHours: round2(opt),
                probableHours: prob,
                pessimisticHours: round2(pess)
            };
        });
    }

    function defaultProfileForActivity(activityName) {
        var name = String(activityName || "").trim().toLowerCase();
        if (name === "análise" || name === "analise" || name === "funcional" || name === "homologação" || name === "homologacao") return "Senior AD04";
        if (name === "arquitetura") return "Arquiteto ARC06";
        if (name === "gerenciamento do projeto") return "Gerente de Projetos Senior PM04";
        if (name === "desenvolvimento" || name === "testes" || name === "documentação" || name === "documentacao" || name === "instalação" || name === "instalacao") return "Pleno AD03";
        return "Senior AD04";
    }

    function normalizeLifecycle(rawLifecycle, fallbackStartDate) {
        var lc = rawLifecycle || {};
        var rawStage = String(lc.Stage || lc.stage || "Em Estimativa").trim();
        var validStage = LIFECYCLE_STAGES.find(function (s) { return s.toLowerCase() === rawStage.toLowerCase(); }) || "Em Estimativa";
        var estStart = lc.EstimationStartedAt || lc.estimationStartedAt || "";
        return {
            Stage: validStage,
            EstimationStartedAt: estStart ? isoDateOnly(estStart) : isoDateOnly(fallbackStartDate),
            SentToSdmAt: (lc.SentToSdmAt || lc.sentToSdmAt) ? isoDateOnly(lc.SentToSdmAt || lc.sentToSdmAt) : "",
            SdmName: String(lc.SdmName || lc.sdmName || ""),
            SentToClientAt: (lc.SentToClientAt || lc.sentToClientAt) ? isoDateOnly(lc.SentToClientAt || lc.sentToClientAt) : "",
            ClientRecipientName: String(lc.ClientRecipientName || lc.clientRecipientName || ""),
            ClientRecipientRole: String(lc.ClientRecipientRole || lc.clientRecipientRole || ""),
            ClientRecipientEmail: String(lc.ClientRecipientEmail || lc.clientRecipientEmail || ""),
            DecisionAt: (lc.DecisionAt || lc.decisionAt) ? isoDateOnly(lc.DecisionAt || lc.decisionAt) : "",
            DecisionNotes: String(lc.DecisionNotes || lc.decisionNotes || "")
        };
    }

    function choiceForActivity(activityName) {
        var name = String(activityName || "").trim().toLowerCase();
        var map = {
            "análise": 685300000,
            "analise": 685300000,
            "desenvolvimento": 685300001,
            "funcional": 685300002,
            "testes": 685300003,
            "instalação": 685300004,
            "instalacao": 685300004
        };
        return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : null;
    }

    function buildDesktopJsonFromBundle(bundle) {
        var proj = bundle.project || {};
        var proposal = bundle.proposal || {};
        var details = proposal.details || {};
        var safety = percentFraction(proj.safety !== undefined ? proj.safety : 0.4);
        var margin = percentFraction(proj.margin !== undefined ? proj.margin : 0.35);
        var additional = percentFraction(
            proposal.additionalChargePercent !== undefined
                ? proposal.additionalChargePercent
                : (proj.additional !== undefined ? proj.additional : 0.05)
        );
        var taxes = Array.isArray(proposal.taxes) && proposal.taxes.length
            ? proposal.taxes.map(function (t) { return { Name: t.name, Percent: percentFraction(t.percent) }; })
            : [
                { Name: "PIS", Percent: 0.0065 },
                { Name: "COFINS", Percent: 0.03 },
                { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
            ];
        var taxSum = taxes.reduce(function (acc, t) { return acc + t.Percent; }, 0);

        var profiles = Array.isArray(proposal.profiles) && proposal.profiles.length
            ? proposal.profiles.map(function (p) {
                return {
                    Name: p.Name || p.name,
                    HourlyRate: numberValue(p.HourlyRate !== undefined ? p.HourlyRate : (p.saleRate !== undefined ? p.saleRate : p.hourlyRate), 132.30),
                    ParallelCapacity: Math.max(1, Math.floor(numberValue(p.ParallelCapacity !== undefined ? p.ParallelCapacity : p.parallelCapacity, 1)))
                };
            })
            : (bundle.profiles && bundle.profiles.length ? bundle.profiles : DEFAULT_PROFILES).map(function (p) {
                return {
                    Name: p.name,
                    HourlyRate: numberValue(p.saleRate !== undefined ? p.saleRate : p.hourlyRate, 132.30),
                    ParallelCapacity: Math.max(1, Math.floor(numberValue(p.parallelCapacity, 1)))
                };
            });
        if (Array.isArray(bundle.profiles)) {
            bundle.profiles.forEach(function (bp) {
                var bpName = String(bp.name || "").trim();
                if (bpName && !profiles.some(function (p) { return String(p.Name || "").toLowerCase() === bpName.toLowerCase(); })) {
                    profiles.push({
                        Name: bpName,
                        HourlyRate: numberValue(bp.saleRate !== undefined ? bp.saleRate : bp.hourlyRate, 132.30),
                        ParallelCapacity: Math.max(1, Math.floor(numberValue(bp.parallelCapacity, 1)))
                    });
                }
            });
        }

        var rates = (bundle.complexityRates && bundle.complexityRates.length ? bundle.complexityRates : DEFAULT_COMPLEXITY_RATES).map(function (r) {
            return {
                Category: r.category,
                Complexity: r.complexity,
                OptimisticHours: numberValue(r.optimisticHours, 0),
                PessimisticHours: numberValue(r.pessimisticHours, 0)
            };
        });

        var holidays = (bundle.holidays || []).map(function (h) {
            return {
                Date: isoDateOnly(h.date) + "T00:00:00",
                Name: h.name || "Feriado"
            };
        });

        var requirements = (bundle.requirements || []).map(function (r, idx) {
            return {
                Code: r.code || ("RQ-" + String(idx + 1).padStart(2, "0")),
                Name: r.title || r.name || r.code || "Requisito"
            };
        });

        var rawMappedItems = (bundle.items || []).map(function (it, idx) {
            var ord = numberOrNull(it.order !== undefined ? it.order : it.Order);
            return {
                _origIdx: idx,
                _sortOrder: (ord !== null && ord > 0) ? ord : 999999,
                RequirementCode: it.requirementCode || it.RequirementCode || "",
                Description: it.description || it.name || it.requirementCode || "",
                PlatformOrFeature: it.platformOrFeature || "",
                Category: it.category || "Desenvolvimento",
                Complexity: it.complexity || "Média",
                MeasuredOptimisticHours: numberOrNull(it.measuredOptimisticHours),
                MeasuredPessimisticHours: numberOrNull(it.measuredPessimisticHours)
            };
        });

        var items = orderAndNumberItemsByRequirements(rawMappedItems, requirements, "");

        var itemsByReq = {};
        items.forEach(function (it) {
            var key = String(it.RequirementCode || "").toLowerCase();
            if (!itemsByReq[key]) itemsByReq[key] = [];
            itemsByReq[key].push({
                category: it.Category,
                complexity: it.Complexity,
                measuredOptimisticHours: it.MeasuredOptimisticHours,
                measuredPessimisticHours: it.MeasuredPessimisticHours
            });
        });

        var activitiesCfg = Array.isArray(proposal.activities) && proposal.activities.length
            ? proposal.activities.map(function (a) {
                return {
                    Name: a.Name || a.name,
                    Coefficient: numberValue(a.Coefficient !== undefined ? a.Coefficient : a.coefficient, 0),
                    HourlyRate: numberValue(a.HourlyRate !== undefined ? a.HourlyRate : a.hourlyRate, 132.30)
                };
            })
            : DEFAULT_ACTIVITIES.map(function (a) {
                return { Name: a.name, Coefficient: a.coefficient, HourlyRate: a.hourlyRate };
            });

        var activitiesForCalc = activitiesCfg.map(function (a, idx) {
            return {
                name: a.Name,
                coefficient: a.Coefficient,
                hourlyRate: a.HourlyRate,
                defaultProfile: defaultProfileForActivity(a.Name),
                order: idx + 1,
                choice: choiceForActivity(a.Name)
            };
        });

        var savedAssignments = Array.isArray(proposal.assignments) ? proposal.assignments : [];

        var assignments = [];
        requirements.forEach(function (req) {
            var reqKey = req.Code.toLowerCase();
            var reqEstimates = (bundle.estimates || []).filter(function (e) {
                return String(e.requirementCode || "").toLowerCase() === reqKey;
            });
            var computed = calculateRequirementActivities(itemsByReq[reqKey] || [], bundle.complexityRates || DEFAULT_COMPLEXITY_RATES, activitiesForCalc);

            activitiesForCalc.forEach(function (act) {
                var actLower = act.name.toLowerCase();
                var est = reqEstimates.find(function (e) {
                    return String(e.activityName || "").trim().toLowerCase() === actLower;
                });
                var savedAsg = savedAssignments.find(function (sa) {
                    return String(sa.RequirementCode || sa.requirementCode || "").toLowerCase() === reqKey &&
                        String(sa.ActivityName || sa.activityName || "").trim().toLowerCase() === actLower;
                });
                var comp = computed.find(function (c) { return c.activityName.toLowerCase() === actLower; });
                var profileName = (est && est.profileName) ||
                    (savedAsg && (savedAsg.ProfessionalProfile || savedAsg.professionalProfile)) ||
                    act.defaultProfile;
                if (profileName && !profiles.some(function (p) { return p.Name.toLowerCase() === profileName.toLowerCase(); })) {
                    profiles.push({
                        Name: profileName,
                        HourlyRate: est && est.saleRate > 0 ? est.saleRate : act.hourlyRate,
                        ParallelCapacity: 1
                    });
                }

                var hoursOverride = null;
                if (est) {
                    if (est.adjustedHours !== null && est.adjustedHours !== undefined) {
                        hoursOverride = est.adjustedHours;
                    } else if (!itemsByReq[reqKey] || !itemsByReq[reqKey].length) {
                        hoursOverride = est.hours;
                    } else if (comp && Math.abs((est.hours || 0) - comp.probableHours) > 0.05) {
                        hoursOverride = est.hours;
                    }
                } else if (savedAsg && savedAsg.HoursOverride !== null && savedAsg.HoursOverride !== undefined) {
                    hoursOverride = numberOrNull(savedAsg.HoursOverride);
                }

                assignments.push({
                    RequirementCode: req.Code,
                    ActivityName: act.name,
                    ProfessionalProfile: profileName,
                    HoursOverride: hoursOverride
                });
            });
        });

        var workHoursPerDay = numberValue(proposal.workHoursPerDay || proj.workHoursPerDay, 8);
        if (workHoursPerDay <= 0 || workHoursPerDay > 12) {
            workHoursPerDay = 8;
        }

        return {
            SchemaVersion: 5,
            Name: proj.name || "Estimativa",
            Client: proj.client || "",
            ProposalCode: String(proj.proposalCode || proposal.ProposalCode || proposal.code || "").trim(),
            WbsCode: String(proj.wbsCode || proposal.WbsCode || proposal.wbsCode || "").trim(),
            UpdatedAtUtc: new Date().toISOString(),
            ScheduleStartDate: isoDateOnly(proj.startDate) + "T00:00:00",
            Settings: {
                MarginPercent: margin,
                TaxPercent: taxSum,
                AdditionalChargePercent: additional,
                SafetyCoefficient: safety,
                WorkHoursPerDay: workHoursPerDay,
                Activities: activitiesCfg,
                ProfessionalProfiles: profiles,
                Taxes: taxes,
                ComplexityRates: rates,
                Holidays: holidays
            },
            Requirements: requirements,
            Items: items,
            ActivityAssignments: assignments,
            Lifecycle: normalizeLifecycle(proposal.lifecycle, proj.startDate),
            ProposalDetails: {
                Objective: details.objective || "",
                UseDefaultObjective: !details.objective,
                Scope: details.scope || "",
                UseDefaultScope: !details.scope,
                OutOfScope: details.outOfScope || "",
                UseDefaultOutOfScope: !details.outOfScope,
                Assumptions: details.assumptions || "",
                UseDefaultAssumptions: !details.assumptions,
                Responsibilities: details.responsibilities || "",
                UseDefaultResponsibilities: !details.responsibilities,
                Deliverables: details.deliverables || "",
                UseDefaultDeliverables: !details.deliverables,
                Risks: details.risks || "",
                UseDefaultRisks: !details.risks,
                EstimatedDuration: details.estimatedDuration || "",
                UseDefaultEstimatedDuration: !details.estimatedDuration,
                PaymentTerms: details.paymentTerms || "",
                UseDefaultPaymentTerms: !details.paymentTerms,
                BillingMilestones: details.billingMilestones || "",
                UseDefaultBillingMilestones: !details.billingMilestones,
                ValidityDays: proposal.validityDays || 30,
                UseDefaultValidityDays: (proposal.validityDays || 30) === 30
            }
        };
    }

    async function ensureComplexityRatesInDataverse(xrm, requestedRates) {
        var existing = await retrieveFetch(xrm, "atos_taxadecomplexidade", [
            "<fetch count='5000'><entity name='atos_taxadecomplexidade'>",
            "<attribute name='atos_taxadecomplexidadeid'/>",
            "<attribute name='atos_categoria'/>",
            "<attribute name='atos_complexidade'/>",
            "<attribute name='atos_horasotimistas'/>",
            "<attribute name='atos_horaspessimistas'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "</entity></fetch>"
        ].join(""));

        if (existing.length > 0) {
            var existingMap = {};
            existing.forEach(function (r) {
                var k = String(r.atos_categoria || "").trim().toLowerCase() + "\0" + String(r.atos_complexidade || "").trim().toLowerCase();
                existingMap[k] = r;
            });

            if (Array.isArray(requestedRates) && requestedRates.length > 0) {
                for (var u = 0; u < requestedRates.length; u++) {
                    var reqRate = requestedRates[u];
                    var cat = String(reqRate.Category || reqRate.category || "").trim();
                    var comp = String(reqRate.Complexity || reqRate.complexity || "").trim();
                    if (!cat || !comp) continue;
                    var reqOpt = numberValue(reqRate.OptimisticHours !== undefined ? reqRate.OptimisticHours : reqRate.optimisticHours, 0);
                    var reqPess = numberValue(reqRate.PessimisticHours !== undefined ? reqRate.PessimisticHours : reqRate.pessimisticHours, 0);
                    var kLookup = cat.toLowerCase() + "\0" + comp.toLowerCase();
                    var found = existingMap[kLookup];
                    if (found) {
                        if (Math.abs(numberValue(found.atos_horasotimistas, 0) - reqOpt) > 0.001 ||
                            Math.abs(numberValue(found.atos_horaspessimistas, 0) - reqPess) > 0.001) {
                            await xrm.WebApi.updateRecord("atos_taxadecomplexidade", normalizeGuid(found.atos_taxadecomplexidadeid), {
                                atos_horasotimistas: reqOpt,
                                atos_horaspessimistas: reqPess
                            });
                            found.atos_horasotimistas = reqOpt;
                            found.atos_horaspessimistas = reqPess;
                        }
                    } else {
                        var createdRate = await xrm.WebApi.createRecord("atos_taxadecomplexidade", {
                            atos_name: cat + " - " + comp,
                            atos_categoria: cat,
                            atos_complexidade: comp,
                            atos_horasotimistas: reqOpt,
                            atos_horaspessimistas: reqPess
                        });
                        existing.push({
                            atos_taxadecomplexidadeid: createdRate.id,
                            atos_categoria: cat,
                            atos_complexidade: comp,
                            atos_horasotimistas: reqOpt,
                            atos_horaspessimistas: reqPess
                        });
                    }
                }
            }

            return existing.map(function (r) {
                return {
                    id: normalizeGuid(r.atos_taxadecomplexidadeid),
                    category: r.atos_categoria,
                    complexity: r.atos_complexidade,
                    optimisticHours: numberValue(r.atos_horasotimistas, 0),
                    pessimisticHours: numberValue(r.atos_horaspessimistas, 0)
                };
            });
        }

        var seedList = (Array.isArray(requestedRates) && requestedRates.length > 0)
            ? requestedRates.map(function (r) {
                return {
                    category: r.Category || r.category,
                    complexity: r.Complexity || r.complexity,
                    optimisticHours: numberValue(r.OptimisticHours !== undefined ? r.OptimisticHours : r.optimisticHours, 0),
                    pessimisticHours: numberValue(r.PessimisticHours !== undefined ? r.PessimisticHours : r.pessimisticHours, 0)
                };
            })
            : DEFAULT_COMPLEXITY_RATES;

        for (var i = 0; i < seedList.length; i++) {
            var rate = seedList[i];
            await xrm.WebApi.createRecord("atos_taxadecomplexidade", {
                atos_name: rate.category + " - " + rate.complexity,
                atos_categoria: rate.category,
                atos_complexidade: rate.complexity,
                atos_horasotimistas: rate.optimisticHours,
                atos_horaspessimistas: rate.pessimisticHours
            });
        }
        return seedList.slice();
    }

    async function ensureProfilesInDataverse(xrm, requestedProfiles, syncExistingValues) {
        var rows = await retrieveFetch(xrm, "atos_perfilprofissional", [
            "<fetch count='5000'><entity name='atos_perfilprofissional'>",
            "<attribute name='atos_perfilprofissionalid'/>",
            "<attribute name='atos_nomedoperfil'/>",
            "<attribute name='atos_valordevendaporhora'/>",
            "<attribute name='atos_custoporhora'/>",
            "<attribute name='atos_capacidadeparalela'/>",
            "<attribute name='atos_horasprodutivaspordia'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "</entity></fetch>"
        ].join(""));

        var map = {};
        var rowByKey = {};
        rows.forEach(function (r) {
            var key = String(r.atos_nomedoperfil || "").trim().toLowerCase();
            if (key) {
                map[key] = normalizeGuid(r.atos_perfilprofissionalid);
                rowByKey[key] = r;
            }
        });

        var toEnsure = Array.isArray(requestedProfiles) && requestedProfiles.length ? requestedProfiles : DEFAULT_PROFILES;
        for (var i = 0; i < toEnsure.length; i++) {
            var p = toEnsure[i];
            var pName = String(p.Name || p.name || "").trim();
            if (!pName) continue;
            var key = pName.toLowerCase();
            var rate = numberValue(p.HourlyRate !== undefined ? p.HourlyRate : p.hourlyRate, 132.30);
            var cap = Math.max(1, Math.floor(numberValue(p.ParallelCapacity !== undefined ? p.ParallelCapacity : p.parallelCapacity, 1)));
            if (!map[key]) {
                var created = await xrm.WebApi.createRecord("atos_perfilprofissional", {
                    atos_nomedoperfil: pName,
                    atos_valordevendaporhora: rate,
                    atos_custoporhora: rate,
                    atos_capacidadeparalela: cap,
                    atos_horasprodutivaspordia: 8
                });
                map[key] = normalizeGuid(created.id);
            } else if (syncExistingValues && rowByKey[key]) {
                var curRow = rowByKey[key];
                var curSale = numberValue(curRow.atos_valordevendaporhora, 0);
                var curCap = numberValue(curRow.atos_capacidadeparalela, 1);
                if (Math.abs(curSale - rate) > 0.005 || curCap !== cap) {
                    await xrm.WebApi.updateRecord("atos_perfilprofissional", map[key], {
                        atos_valordevendaporhora: rate,
                        atos_custoporhora: rate,
                        atos_capacidadeparalela: cap
                    });
                }
            }
        }
        return map;
    }

    async function generateActivitiesForRequirement(xrm, requirementId, options) {
        var opts = options || {};
        var rates = await ensureComplexityRatesInDataverse(xrm);
        var profileMap = await ensureProfilesInDataverse(xrm, DEFAULT_PROFILES);
        var setNames = await Promise.all([
            entitySetName(xrm, "atos_requisito"),
            entitySetName(xrm, "atos_perfilprofissional")
        ]);
        var reqSet = setNames[0];
        var profSet = setNames[1];

        var req = await xrm.WebApi.retrieveRecord("atos_requisito", requirementId, "?$select=atos_codigorq,atos_titulo,_atos_projeto_value");
        var itemsRows = await retrieveFetch(xrm, "atos_fitgapitem", [
            "<fetch count='5000'><entity name='atos_fitgapitem'>",
            "<attribute name='atos_fitgapitemid'/>",
            "<attribute name='atos_categoria'/>",
            "<attribute name='atos_complexidade'/>",
            "<attribute name='atos_horasotimistasmedidas'/>",
            "<attribute name='atos_horaspessimistasmedidas'/>",
            "<filter type='and'>",
            "<condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_requisito' operator='eq' value='", requirementId, "'/>",
            "</filter></entity></fetch>"
        ].join(""));

        if (itemsRows.length === 0 && opts.defaultCategory && opts.defaultComplexity) {
            var validRate = findComplexityRate(rates, opts.defaultCategory, opts.defaultComplexity);
            var itemPayload = {
                atos_fitgapitem: req.atos_titulo || req.atos_codigorq || "Item Fit-Gap",
                atos_descricao: req.atos_titulo || "",
                atos_categoria: validRate.category,
                atos_complexidade: validRate.complexity
            };
            itemPayload["atos_Requisito@odata.bind"] = "/" + reqSet + "(" + normalizeGuid(requirementId) + ")";
            await xrm.WebApi.createRecord("atos_fitgapitem", itemPayload);
            itemsRows = [{
                atos_categoria: validRate.category,
                atos_complexidade: validRate.complexity,
                atos_horasotimistasmedidas: null,
                atos_horaspessimistasmedidas: null
            }];
        }

        if (itemsRows.length === 0) {
            return { created: 0, updated: 0, skipped: true };
        }

        var items = itemsRows.map(function (row) {
            return {
                category: row.atos_categoria || "Desenvolvimento",
                complexity: row.atos_complexidade || "Média",
                measuredOptimisticHours: numberOrNull(row.atos_horasotimistasmedidas),
                measuredPessimisticHours: numberOrNull(row.atos_horaspessimistasmedidas)
            };
        });

        var calculated = calculateRequirementActivities(items, rates, DEFAULT_ACTIVITIES);
        var existingEsts = await retrieveFetch(xrm, "atos_estimativadeatividade", [
            "<fetch count='5000'><entity name='atos_estimativadeatividade'>",
            "<attribute name='atos_estimativadeatividadeid'/>",
            "<attribute name='atos_nomedaatividade'/>",
            "<attribute name='atos_perfilprofissional'/>",
            "<filter type='and'>",
            "<condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_requisito' operator='eq' value='", requirementId, "'/>",
            "</filter></entity></fetch>"
        ].join(""));

        var existingByName = {};
        existingEsts.forEach(function (row) {
            var key = String(row.atos_nomedaatividade || "").trim().toLowerCase();
            if (key && !existingByName[key]) {
                existingByName[key] = row;
            }
        });

        var createdCount = 0;
        var updatedCount = 0;

        for (var i = 0; i < calculated.length; i++) {
            var act = calculated[i];
            var existing = existingByName[act.activityName.toLowerCase()];
            if (!existing && act.probableHours <= 0 && !opts.includeZeroActivities) {
                continue;
            }

            var payload = {
                atos_nomedaatividade: act.activityName,
                atos_codigorq: req.atos_codigorq || "",
                atos_ordem: act.order,
                atos_esforcootimistah: act.optimisticHours,
                atos_esforcoprovavelh: act.probableHours,
                atos_esforcopessimistah: act.pessimisticHours
            };
            if (opts.resetOverrides) {
                payload.atos_horasajustadas = null;
            }
            if (act.activityName) {
                payload.atos_tipodeatividade = String(act.activityName);
            }
            payload["atos_Requisito@odata.bind"] = "/" + reqSet + "(" + normalizeGuid(requirementId) + ")";

            var profId = (existing && normalizeGuid(existing._atos_perfilprofissional_value)) ||
                profileMap[act.defaultProfile.toLowerCase()];
            if (profId) {
                payload["atos_PerfilProfissional@odata.bind"] = "/" + profSet + "(" + profId + ")";
            }

            if (existing) {
                await xrm.WebApi.updateRecord("atos_estimativadeatividade", normalizeGuid(existing.atos_estimativadeatividadeid), payload);
                updatedCount++;
            } else {
                await xrm.WebApi.createRecord("atos_estimativadeatividade", payload);
                createdCount++;
            }
        }

        var projectId = normalizeGuid(req._atos_projeto_value);
        if (projectId && !opts.skipSchedule && DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.generateForProject) {
            await DynamicsFitGap.Schedule.generateForProject(projectId);
        }

        return { created: createdCount, updated: updatedCount, projectId: projectId };
    }

    async function generateActivitiesForProject(xrm, projectId, options) {
        var reqs = await retrieveFetch(xrm, "atos_requisito", [
            "<fetch count='5000'><entity name='atos_requisito'>",
            "<attribute name='atos_requisitoid'/>",
            "<filter type='and'>",
            "<condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_projeto' operator='eq' value='", projectId, "'/>",
            "</filter><order attribute='atos_ordem'/></entity></fetch>"
        ].join(""));

        var totalCreated = 0;
        var totalUpdated = 0;
        for (var i = 0; i < reqs.length; i++) {
            var res = await generateActivitiesForRequirement(
                xrm,
                normalizeGuid(reqs[i].atos_requisitoid),
                Object.assign({}, options, { skipSchedule: true })
            );
            totalCreated += res.created;
            totalUpdated += res.updated;
        }

        if (DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.generateForProject) {
            await DynamicsFitGap.Schedule.generateForProject(projectId);
        }
        return { requirements: reqs.length, created: totalCreated, updated: totalUpdated };
    }

    async function seedNationalHolidaysInDataverse(xrm, projectId, year) {
        var targetYear = year || new Date().getFullYear();
        var list = DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.createNationalHolidays
            ? DynamicsFitGap.Schedule.createNationalHolidays(targetYear).concat(
                DynamicsFitGap.Schedule.createNationalHolidays(targetYear + 1))
            : [];
        var existing = await retrieveFetch(xrm, "atos_feriado", [
            "<fetch count='5000'><entity name='atos_feriado'>",
            "<attribute name='atos_data'/>",
            "<filter type='and'>",
            "<condition attribute='statecode' operator='eq' value='0'/>",
            (projectId
                ? "<filter type='or'><condition attribute='atos_projeto' operator='null'/><condition attribute='atos_projeto' operator='eq' value='" + projectId + "'/></filter>"
                : "<condition attribute='atos_projeto' operator='null'/>"),
            "</filter></entity></fetch>"
        ].join(""));

        var existingDates = new Set(existing.map(function (r) { return isoDateOnly(r.atos_data); }));
        var projSet = projectId ? await entitySetName(xrm, "atos_projeto") : "";
        var created = 0;

        for (var i = 0; i < list.length; i++) {
            var h = list[i];
            if (existingDates.has(h.date)) continue;
            existingDates.add(h.date);
            var payload = {
                atos_nome: h.name,
                atos_data: h.date
            };
            if (projectId) {
                payload["atos_Projeto@odata.bind"] = "/" + projSet + "(" + normalizeGuid(projectId) + ")";
            }
            await xrm.WebApi.createRecord("atos_feriado", payload);
            created++;
        }

        if (projectId && DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.generateForProject) {
            await DynamicsFitGap.Schedule.generateForProject(projectId);
        }
        return created;
    }

    async function exportProjectToDesktopJson(xrm, projectId) {
        var proj = await xrm.WebApi.retrieveRecord(
            "atos_projeto",
            projectId,
            "?$select=atos_nomedoprojeto,atos_cliente,atos_datadeinicio,atos_coeficientedeseguranca,atos_margem,atos_impostos,atos_adicional,atos_detalhesproposta,atos_codigoproposta,atos_governancacomercial,atos_codigowbs"
        );
        var reqRows = await retrieveFetch(xrm, "atos_requisito", [
            "<fetch count='5000'><entity name='atos_requisito'>",
            "<attribute name='atos_requisitoid'/><attribute name='atos_codigorq'/><attribute name='atos_titulo'/><attribute name='atos_ordem'/>",
            "<filter type='and'><condition attribute='statecode' operator='eq' value='0'/>",
            "<condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "<order attribute='atos_ordem'/><order attribute='atos_codigorq'/></entity></fetch>"
        ].join(""));
        var itemRows = await retrieveFetch(xrm, "atos_fitgapitem", [
            "<fetch count='5000'><entity name='atos_fitgapitem'>",
            "<attribute name='atos_fitgapitem'/><attribute name='atos_descricao'/><attribute name='atos_plataformaourecurso'/>",
            "<attribute name='atos_categoria'/><attribute name='atos_complexidade'/>",
            "<attribute name='atos_ordem'/><attribute name='atos_codigoitem'/>",
            "<attribute name='atos_horasotimistasmedidas'/><attribute name='atos_horaspessimistasmedidas'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "<order attribute='atos_ordem'/>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_codigorq'/><attribute name='atos_ordem'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity></entity></fetch>"
        ].join(""));
        var estRows = await retrieveFetch(xrm, "atos_estimativadeatividade", [
            "<fetch count='5000'><entity name='atos_estimativadeatividade'>",
            "<attribute name='atos_nomedaatividade'/><attribute name='atos_esforcootimistah'/><attribute name='atos_esforcoprovavelh'/>",
            "<attribute name='atos_esforcopessimistah'/><attribute name='atos_horasajustadas'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' alias='rq' link-type='inner'>",
            "<attribute name='atos_codigorq'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity>",
            "<link-entity name='atos_perfilprofissional' from='atos_perfilprofissionalid' to='atos_perfilprofissional' alias='pf' link-type='outer'>",
            "<attribute name='atos_nomedoperfil'/><attribute name='atos_custoporhora'/><attribute name='atos_valordevendaporhora'/><attribute name='atos_capacidadeparalela'/>",
            "</link-entity></entity></fetch>"
        ].join(""));
        var profRows = await retrieveFetch(xrm, "atos_perfilprofissional", [
            "<fetch count='5000'><entity name='atos_perfilprofissional'>",
            "<attribute name='atos_nomedoperfil'/><attribute name='atos_custoporhora'/><attribute name='atos_valordevendaporhora'/><attribute name='atos_capacidadeparalela'/>",
            "<filter><condition attribute='statecode' operator='eq' value='0'/></filter></entity></fetch>"
        ].join(""));
        var rateRows = await ensureComplexityRatesInDataverse(xrm);
        var holRows = [];
        try {
            holRows = await retrieveFetch(xrm, "atos_feriado", [
                "<fetch count='5000'><entity name='atos_feriado'>",
                "<attribute name='atos_nome'/><attribute name='atos_data'/>",
                "<filter type='and'><condition attribute='statecode' operator='eq' value='0'/>",
                "<filter type='or'><condition attribute='atos_projeto' operator='null'/>",
                "<condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter></filter>",
                "<order attribute='atos_data'/></entity></fetch>"
            ].join(""));
        } catch (_e) {
            holRows = [];
        }

        var proposal = {};
        if (proj.atos_detalhesproposta) {
            try { proposal = JSON.parse(proj.atos_detalhesproposta) || {}; } catch (_e) { proposal = {}; }
        }
        var gov = {};
        if (proj.atos_governancacomercial) {
            try { gov = JSON.parse(proj.atos_governancacomercial) || {}; } catch (_e2) { gov = {}; }
        }

        return buildDesktopJsonFromBundle({
            project: {
                name: proj.atos_nomedoprojeto || "Estimativa",
                client: proj.atos_cliente || "",
                proposalCode: proj.atos_codigoproposta || proposal.ProposalCode || proposal.code || gov.ProposalCode || "",
                wbsCode: proj.atos_codigowbs || gov.WbsCode || proposal.WbsCode || proposal.wbsCode || "",
                startDate: proj.atos_datadeinicio || isoDateOnly(new Date()),
                safety: percentFraction(proj.atos_coeficientedeseguranca),
                margin: percentFraction(proj.atos_margem),
                tax: percentFraction(proj.atos_impostos),
                additional: percentFraction(proj.atos_adicional)
            },
            proposal: proposal,
            requirements: reqRows.map(function (r) {
                return { code: r.atos_codigorq, title: r.atos_titulo, order: numberOrNull(r.atos_ordem) };
            }),
            items: itemRows.map(function (it) {
                return {
                    requirementCode: it["rq.atos_codigorq"] || "",
                    order: numberOrNull(it.atos_ordem),
                    itemCode: it.atos_codigoitem || "",
                    name: it.atos_fitgapitem || "",
                    description: it.atos_descricao || it.atos_fitgapitem || "",
                    platformOrFeature: it.atos_plataformaourecurso || "",
                    category: it.atos_categoria || "Desenvolvimento",
                    complexity: it.atos_complexidade || "Média",
                    measuredOptimisticHours: numberOrNull(it.atos_horasotimistasmedidas),
                    measuredPessimisticHours: numberOrNull(it.atos_horaspessimistasmedidas)
                };
            }),
            estimates: estRows.map(function (e) {
                var adj = numberOrNull(e.atos_horasajustadas);
                var opt = numberOrNull(e.atos_esforcootimistah);
                var pess = numberOrNull(e.atos_esforcopessimistah);
                var prob = numberValue(e.atos_esforcoprovavelh, 0);
                var hrs = adj !== null ? adj : (opt !== null && pess !== null ? (opt + pess) / 2 : prob);
                var rawEstSale = numberValue(e["pf.atos_valordevendaporhora"], 0);
                var rawEstCost = numberValue(e["pf.atos_custoporhora"], 0);
                return {
                    requirementCode: e["rq.atos_codigorq"] || "",
                    activityName: e.atos_nomedaatividade || "",
                    profileName: e["pf.atos_nomedoperfil"] || "",
                    saleRate: rawEstSale > 0 ? rawEstSale : rawEstCost,
                    adjustedHours: adj,
                    hours: hrs
                };
            }),
            profiles: profRows.map(function (p) {
                var rawSale = numberValue(p.atos_valordevendaporhora, 0);
                var rawCost = numberValue(p.atos_custoporhora, 0);
                return {
                    name: p.atos_nomedoperfil,
                    saleRate: rawSale > 0 ? rawSale : (rawCost > 0 ? rawCost : 132.30),
                    parallelCapacity: numberValue(p.atos_capacidadeparalela, 1)
                };
            }),
            complexityRates: rateRows,
            holidays: holRows.map(function (h) {
                return { date: h.atos_data, name: h.atos_nome };
            })
        });
    }

    async function importDesktopJsonToDataverse(xrm, doc, targetProjectId) {
        if (!doc || typeof doc !== "object") {
            throw new Error("O arquivo JSON informado não contém um documento de projeto válido.");
        }
        var settings = doc.Settings || doc.settings || {};
        var details = doc.ProposalDetails || doc.proposalDetails || {};
        var safety = percentFraction(settings.SafetyCoefficient !== undefined ? settings.SafetyCoefficient : 0.4);
        var margin = percentFraction(settings.MarginPercent !== undefined ? settings.MarginPercent : 0.35);
        var additional = percentFraction(settings.AdditionalChargePercent !== undefined ? settings.AdditionalChargePercent : 0.05);
        var taxes = (settings.Taxes || []).map(function (t) {
            return { name: t.Name || t.name || "Imposto", percent: percentFraction(t.Percent !== undefined ? t.Percent : t.percent) };
        });
        var taxTotal = taxes.length
            ? taxes.reduce(function (s, t) { return s + t.percent; }, 0)
            : percentFraction(settings.TaxPercent !== undefined ? settings.TaxPercent : 0.1105);

        var workHoursPerDay = numberValue(settings.WorkHoursPerDay !== undefined ? settings.WorkHoursPerDay : settings.workHoursPerDay, 8);
        var activitiesConfig = (settings.Activities || settings.activities || DEFAULT_ACTIVITIES).map(function (a) {
            return {
                Name: a.Name || a.name,
                Coefficient: numberValue(a.Coefficient !== undefined ? a.Coefficient : a.coefficient, 0),
                HourlyRate: numberValue(a.HourlyRate !== undefined ? a.HourlyRate : a.hourlyRate, 132.30)
            };
        });

        var normalizedDoc = ensureProjectDefaults(doc);
        var calcForCache = calculateProjectScenarios(normalizedDoc);

        var proposalConfig = {
            schemaVersion: 3,
            code: doc.ProposalCode || doc.proposalCode || "",
            version: "1.0",
            validityDays: numberValue(details.ValidityDays !== undefined ? details.ValidityDays : details.validityDays, 30),
            additionalChargePercent: additional,
            workHoursPerDay: workHoursPerDay,
            lifecycle: normalizedDoc.Lifecycle,
            cachedSummary: {
                averageHours: calcForCache.average.roundedTotalHours,
                optimisticHours: calcForCache.optimistic.roundedTotalHours,
                pessimisticHours: calcForCache.pessimistic.roundedTotalHours,
                estimatedPrice: round2(calcForCache.average.estimatedPrice),
                requirementsCount: normalizedDoc.Requirements.length,
                itemsCount: normalizedDoc.Items.length
            },
            activities: activitiesConfig,
            profiles: (settings.ProfessionalProfiles || settings.professionalProfiles || DEFAULT_PROFILES).map(function (p) {
                return {
                    Name: p.Name || p.name,
                    HourlyRate: numberValue(p.HourlyRate !== undefined ? p.HourlyRate : p.hourlyRate, 132.30),
                    ParallelCapacity: Math.max(1, Math.floor(numberValue(p.ParallelCapacity !== undefined ? p.ParallelCapacity : p.parallelCapacity, 1)))
                };
            }),
            assignments: (doc.ActivityAssignments || doc.activityAssignments || []).map(function (a) {
                return {
                    RequirementCode: a.RequirementCode || a.requirementCode,
                    ActivityName: a.ActivityName || a.activityName,
                    ProfessionalProfile: a.ProfessionalProfile || a.professionalProfile || "",
                    HoursOverride: numberOrNull(a.HoursOverride !== undefined ? a.HoursOverride : a.hoursOverride)
                };
            }),
            taxes: taxes.length ? taxes : [{ name: "Impostos", percent: taxTotal }],
            details: {
                objective: details.UseDefaultObjective === false ? (details.Objective || "") : (details.objective || ""),
                scope: details.UseDefaultScope === false ? (details.Scope || "") : (details.scope || ""),
                outOfScope: details.UseDefaultOutOfScope === false ? (details.OutOfScope || "") : (details.outOfScope || ""),
                assumptions: details.UseDefaultAssumptions === false ? (details.Assumptions || "") : (details.assumptions || ""),
                responsibilities: details.UseDefaultResponsibilities === false ? (details.Responsibilities || "") : (details.responsibilities || ""),
                deliverables: details.UseDefaultDeliverables === false ? (details.Deliverables || "") : (details.deliverables || ""),
                risks: details.UseDefaultRisks === false ? (details.Risks || "") : (details.risks || ""),
                estimatedDuration: details.UseDefaultEstimatedDuration === false ? (details.EstimatedDuration || "") : (details.estimatedDuration || ""),
                paymentTerms: details.UseDefaultPaymentTerms === false ? (details.PaymentTerms || "") : (details.paymentTerms || ""),
                billingMilestones: details.UseDefaultBillingMilestones === false ? (details.BillingMilestones || "") : (details.billingMilestones || "")
            }
        };

        var lcObj = normalizedDoc.Lifecycle || {};
        var projectPayload = {
            atos_nomedoprojeto: doc.Name || doc.name || "Projeto Importado",
            atos_cliente: doc.Client || doc.client || "",
            atos_datadeinicio: isoDateOnly(doc.ScheduleStartDate || doc.scheduleStartDate || new Date()),
            atos_coeficientedeseguranca: safety * 100,
            atos_margem: margin * 100,
            atos_impostos: taxTotal * 100,
            atos_adicional: additional * 100,
            atos_etapacomercial: lcObj.Stage || "Em Estimativa",
            atos_codigoproposta: doc.ProposalCode || doc.proposalCode || "",
            atos_sdmresponsavel: lcObj.SdmName || "",
            atos_destinatariocliente: lcObj.ClientRecipientName || "",
            atos_governancacomercial: JSON.stringify({
                Stage: lcObj.Stage || "Em Estimativa",
                ProposalCode: doc.ProposalCode || doc.proposalCode || "",
                ValidityDays: proposalConfig.validityDays,
                EstimationStartedAt: lcObj.EstimationStartedAt || "",
                SentToSdmAt: lcObj.SentToSdmAt || "",
                SdmName: lcObj.SdmName || "",
                SentToClientAt: lcObj.SentToClientAt || "",
                ClientRecipientName: lcObj.ClientRecipientName || "",
                ClientRecipientRole: lcObj.ClientRecipientRole || "",
                ClientRecipientEmail: lcObj.ClientRecipientEmail || "",
                DecisionAt: lcObj.DecisionAt || "",
                DecisionNotes: String(lcObj.DecisionNotes || "").slice(0, 2800)
            }).slice(0, 3990),
            atos_detalhesproposta: JSON.stringify(proposalConfig)
        };

        var projectId = normalizeGuid(targetProjectId);
        if (projectId) {
            await xrm.WebApi.updateRecord("atos_projeto", projectId, projectPayload);
            await cleanupProjectChildrenForSync(xrm, projectId);
        } else {
            var createdProj = await xrm.WebApi.createRecord("atos_projeto", projectPayload);
            projectId = normalizeGuid(createdProj.id);
        }

        var profileMap = await ensureProfilesInDataverse(xrm, settings.ProfessionalProfiles || DEFAULT_PROFILES, true);
        var rates = await ensureComplexityRatesInDataverse(xrm, settings.ComplexityRates);
        var setNames = await Promise.all([
            entitySetName(xrm, "atos_projeto"),
            entitySetName(xrm, "atos_requisito"),
            entitySetName(xrm, "atos_perfilprofissional")
        ]);
        var projSet = setNames[0];
        var reqSet = setNames[1];
        var profSet = setNames[2];

        var docHolidays = settings.Holidays || [];
        for (var hIdx = 0; hIdx < docHolidays.length; hIdx++) {
            var hol = docHolidays[hIdx];
            var holPayload = {
                atos_nome: hol.Name || hol.name || "Feriado",
                atos_data: isoDateOnly(hol.Date || hol.date)
            };
            holPayload["atos_Projeto@odata.bind"] = "/" + projSet + "(" + projectId + ")";
            try { await xrm.WebApi.createRecord("atos_feriado", holPayload); } catch (_e) {}
        }

        var requirements = doc.Requirements || doc.requirements || [];
        var items = doc.Items || doc.items || [];
        var assignments = doc.ActivityAssignments || doc.activityAssignments || [];
        var activitiesDef = (settings.Activities || DEFAULT_ACTIVITIES).map(function (a, idx) {
            return {
                name: a.Name || a.name,
                coefficient: numberValue(a.Coefficient !== undefined ? a.Coefficient : a.coefficient, 0),
                hourlyRate: numberValue(a.HourlyRate !== undefined ? a.HourlyRate : a.hourlyRate, 132.30),
                defaultProfile: defaultProfileForActivity(a.Name || a.name),
                order: idx + 1,
                choice: choiceForActivity(a.Name || a.name)
            };
        });

        for (var rIdx = 0; rIdx < requirements.length; rIdx++) {
            var r = requirements[rIdx];
            var rCode = r.Code || r.code || ("RQ-" + String(rIdx + 1).padStart(2, "0"));
            var rName = r.Name || r.name || rCode;
            var reqPayload = {
                atos_codigorq: rCode,
                atos_titulo: rName,
                atos_ordem: rIdx + 1
            };
            reqPayload["atos_Projeto@odata.bind"] = "/" + projSet + "(" + projectId + ")";
            var createdReq = await xrm.WebApi.createRecord("atos_requisito", reqPayload);
            var reqId = normalizeGuid(createdReq.id);

            var reqItems = items
                .filter(function (it) {
                    return String(it.RequirementCode || it.requirementCode || "").toLowerCase() === rCode.toLowerCase();
                })
                .map(function (it, idx0) {
                    var ord0 = numberOrNull(it.Order !== undefined ? it.Order : it.order);
                    return { item: it, origIdx: idx0, sortOrd: (ord0 !== null && ord0 > 0) ? ord0 : 999999 };
                })
                .sort(function (a, b) {
                    return a.sortOrd !== b.sortOrd ? (a.sortOrd - b.sortOrd) : (a.origIdx - b.origIdx);
                })
                .map(function (entry) { return entry.item; });

            var mappedItems = [];
            for (var iIdx = 0; iIdx < reqItems.length; iIdx++) {
                var it = reqItems[iIdx];
                var cat = it.Category || it.category || "Desenvolvimento";
                var comp = it.Complexity || it.complexity || "Média";
                var mOpt = numberOrNull(it.MeasuredOptimisticHours !== undefined ? it.MeasuredOptimisticHours : it.measuredOptimisticHours);
                var mPess = numberOrNull(it.MeasuredPessimisticHours !== undefined ? it.MeasuredPessimisticHours : it.measuredPessimisticHours);
                var itOrd = iIdx + 1;
                var itCode = rCode + "." + String(itOrd);
                var itPayload = {
                    atos_fitgapitem: it.Description || it.description || rName,
                    atos_descricao: it.Description || it.description || "",
                    atos_ordem: itOrd,
                    atos_codigoitem: itCode,
                    atos_plataformaourecurso: it.PlatformOrFeature || it.platformOrFeature || "",
                    atos_categoria: cat,
                    atos_complexidade: comp,
                    atos_horasotimistasmedidas: mOpt,
                    atos_horaspessimistasmedidas: mPess
                };
                itPayload["atos_Requisito@odata.bind"] = "/" + reqSet + "(" + reqId + ")";
                await xrm.WebApi.createRecord("atos_fitgapitem", itPayload);
                mappedItems.push({
                    category: cat,
                    complexity: comp,
                    measuredOptimisticHours: mOpt,
                    measuredPessimisticHours: mPess
                });
            }

            var calcActs = calculateRequirementActivities(mappedItems, rates, activitiesDef);
            for (var aIdx = 0; aIdx < calcActs.length; aIdx++) {
                var ca = calcActs[aIdx];
                var assign = assignments.find(function (asg) {
                    return String(asg.RequirementCode || asg.requirementCode || "").toLowerCase() === rCode.toLowerCase() &&
                        String(asg.ActivityName || asg.activityName || "").toLowerCase() === ca.activityName.toLowerCase();
                });
                var overrideHrs = assign ? numberOrNull(assign.HoursOverride !== undefined ? assign.HoursOverride : assign.hoursOverride) : null;
                if (ca.probableHours <= 0 && (overrideHrs === null || overrideHrs <= 0)) {
                    continue;
                }

                var profName = (assign && (assign.ProfessionalProfile || assign.professionalProfile)) || ca.defaultProfile;
                var profId = profileMap[String(profName || "").trim().toLowerCase()];
                var estPayload = {
                    atos_nomedaatividade: ca.activityName,
                    atos_codigorq: rCode,
                    atos_ordem: ca.order,
                    atos_esforcootimistah: ca.optimisticHours,
                    atos_esforcoprovavelh: overrideHrs !== null ? overrideHrs : ca.probableHours,
                    atos_esforcopessimistah: ca.pessimisticHours,
                    atos_horasajustadas: overrideHrs
                };
                if (ca.activityName) {
                    estPayload.atos_tipodeatividade = String(ca.activityName);
                }
                estPayload["atos_Requisito@odata.bind"] = "/" + reqSet + "(" + reqId + ")";
                if (profId) {
                    estPayload["atos_PerfilProfissional@odata.bind"] = "/" + profSet + "(" + profId + ")";
                }
                await xrm.WebApi.createRecord("atos_estimativadeatividade", estPayload);
            }
        }

        if (DynamicsFitGap.Schedule && DynamicsFitGap.Schedule.generateForProject) {
            await DynamicsFitGap.Schedule.generateForProject(projectId);
        }
        return { projectId: projectId, requirementCount: requirements.length };
    }

    async function retrieveFetch(xrm, entityName, fetchXml) {
        var res = await xrm.WebApi.retrieveMultipleRecords(entityName, "?fetchXml=" + encodeURIComponent(fetchXml));
        return res.entities || [];
    }

    async function entitySetName(xrm, entityName) {
        var meta = await xrm.Utility.getEntityMetadata(entityName);
        return meta.EntitySetName;
    }

    function percentFraction(value) {
        var n = numberValue(value, 0);
        return Math.abs(n) > 1 ? n / 100 : n;
    }

    function isoDateOnly(value) {
        if (!value) {
            var now = new Date();
            return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
        }
        var match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            return match[1] + "-" + match[2] + "-" + match[3];
        }
        var d = new Date(value);
        if (Number.isNaN(d.getTime())) {
            return isoDateOnly(null);
        }
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    function round2(val) {
        return Math.round((val + Number.EPSILON) * 100) / 100;
    }

    function numberValue(val, fallback) {
        if (val === null || val === undefined || val === "") return fallback;
        var n = Number(val);
        return Number.isFinite(n) ? n : fallback;
    }

    function numberOrNull(val) {
        if (val === null || val === undefined || val === "") return null;
        var n = Number(val);
        return Number.isFinite(n) ? n : null;
    }

    function normalizeGuid(val) {
        return val ? String(val).replace(/[{}]/g, "").toLowerCase() : "";
    }

    async function cleanupProjectChildrenForSync(xrm, projectId) {
        try {
            var schedRows = await retrieveFetch(xrm, "atos_itemdecronograma", [
                "<fetch count='5000'><entity name='atos_itemdecronograma'><attribute name='atos_itemdecronogramaid'/>",
                "<link-entity name='atos_estimativadeatividade' from='atos_estimativadeatividadeid' to='atos_estimativadeatividade' link-type='inner'>",
                "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' link-type='inner'>",
                "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
                "</link-entity></link-entity></entity></fetch>"
            ].join(""));
            for (var s = 0; s < schedRows.length; s++) {
                try { await xrm.WebApi.deleteRecord("atos_itemdecronograma", normalizeGuid(schedRows[s].atos_itemdecronogramaid)); } catch (_e) {}
            }
        } catch (_e0) {}

        var estRows = await retrieveFetch(xrm, "atos_estimativadeatividade", [
            "<fetch count='5000'><entity name='atos_estimativadeatividade'><attribute name='atos_estimativadeatividadeid'/>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' link-type='inner'>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity></entity></fetch>"
        ].join(""));
        for (var e = 0; e < estRows.length; e++) {
            try { await xrm.WebApi.deleteRecord("atos_estimativadeatividade", normalizeGuid(estRows[e].atos_estimativadeatividadeid)); } catch (_e1) {}
        }

        var itemRows = await retrieveFetch(xrm, "atos_fitgapitem", [
            "<fetch count='5000'><entity name='atos_fitgapitem'><attribute name='atos_fitgapitemid'/>",
            "<link-entity name='atos_requisito' from='atos_requisitoid' to='atos_requisito' link-type='inner'>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</link-entity></entity></fetch>"
        ].join(""));
        for (var i = 0; i < itemRows.length; i++) {
            try { await xrm.WebApi.deleteRecord("atos_fitgapitem", normalizeGuid(itemRows[i].atos_fitgapitemid)); } catch (_e2) {}
        }

        var reqRows = await retrieveFetch(xrm, "atos_requisito", [
            "<fetch count='5000'><entity name='atos_requisito'><attribute name='atos_requisitoid'/>",
            "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
            "</entity></fetch>"
        ].join(""));
        for (var r = 0; r < reqRows.length; r++) {
            try { await xrm.WebApi.deleteRecord("atos_requisito", normalizeGuid(reqRows[r].atos_requisitoid)); } catch (_e3) {}
        }

        try {
            var holRows = await retrieveFetch(xrm, "atos_feriado", [
                "<fetch count='5000'><entity name='atos_feriado'><attribute name='atos_feriadoid'/>",
                "<filter><condition attribute='atos_projeto' operator='eq' value='", projectId, "'/></filter>",
                "</entity></fetch>"
            ].join(""));
            for (var h = 0; h < holRows.length; h++) {
                try { await xrm.WebApi.deleteRecord("atos_feriado", normalizeGuid(holRows[h].atos_feriadoid)); } catch (_e4) {}
            }
        } catch (_e5) {}
    }

    function roundHalfHourAwayFromZero(hours) {
        var doubled = hours * 2;
        var sign = doubled < 0 ? -1 : 1;
        var absRounded = Math.floor(Math.abs(doubled) + 0.5 + 1e-9);
        return (sign * absRounded) / 2;
    }

    function orderAndNumberItemsByRequirements(mappedList, requirements, fallbackPlatform) {
        var out = [];
        var seenIndices = {};
        (requirements || []).forEach(function (req) {
            var rCode = String(req.Code || "RQ-1");
            var rKey = rCode.toLowerCase();
            var group = [];
            mappedList.forEach(function (entry, idx) {
                if (String(entry.RequirementCode || "").toLowerCase() === rKey) {
                    seenIndices[idx] = true;
                    group.push(entry);
                }
            });
            group.sort(function (a, b) {
                return a._sortOrder !== b._sortOrder ? (a._sortOrder - b._sortOrder) : (a._origIdx - b._origIdx);
            });
            group.forEach(function (entry, seqIdx) {
                var ordNum = seqIdx + 1;
                var rawPlat = String(entry.PlatformOrFeature || "").trim();
                out.push({
                    RequirementCode: rCode,
                    Order: ordNum,
                    ItemCode: rCode + "." + String(ordNum),
                    Description: entry.Description,
                    PlatformOrFeature: rawPlat || fallbackPlatform,
                    Category: entry.Category,
                    Complexity: entry.Complexity,
                    MeasuredOptimisticHours: entry.MeasuredOptimisticHours,
                    MeasuredPessimisticHours: entry.MeasuredPessimisticHours
                });
            });
        });

        var orphanSeqByReq = {};
        mappedList.forEach(function (entry, idx) {
            if (seenIndices[idx]) return;
            var oCode = String(entry.RequirementCode || "RQ-1");
            var oKey = oCode.toLowerCase();
            orphanSeqByReq[oKey] = (orphanSeqByReq[oKey] || 0) + 1;
            var ordNum = orphanSeqByReq[oKey];
            var rawPlat = String(entry.PlatformOrFeature || "").trim();
            out.push({
                RequirementCode: entry.RequirementCode,
                Order: ordNum,
                ItemCode: oCode + "." + String(ordNum),
                Description: entry.Description,
                PlatformOrFeature: rawPlat || fallbackPlatform,
                Category: entry.Category,
                Complexity: entry.Complexity,
                MeasuredOptimisticHours: entry.MeasuredOptimisticHours,
                MeasuredPessimisticHours: entry.MeasuredPessimisticHours
            });
        });
        return out;
    }

    function ensureProjectDefaults(rawDoc) {
        var doc = rawDoc || {};
        var settings = doc.Settings || doc.settings || {};
        var activities = (settings.Activities || settings.activities || DEFAULT_ACTIVITIES).map(function (a) {
            return {
                Name: a.Name || a.name,
                Coefficient: numberValue(a.Coefficient !== undefined ? a.Coefficient : a.coefficient, 0),
                HourlyRate: numberValue(a.HourlyRate !== undefined ? a.HourlyRate : a.hourlyRate, 132.30)
            };
        });
        var profiles = (settings.ProfessionalProfiles || settings.professionalProfiles || DEFAULT_PROFILES).map(function (p) {
            return {
                Name: p.Name || p.name,
                HourlyRate: numberValue(p.HourlyRate !== undefined ? p.HourlyRate : p.hourlyRate, 132.30),
                ParallelCapacity: Math.max(1, Math.floor(numberValue(p.ParallelCapacity !== undefined ? p.ParallelCapacity : p.parallelCapacity, 1)))
            };
        });
        var taxes = (settings.Taxes || settings.taxes || [
            { Name: "PIS", Percent: 0.0065 },
            { Name: "COFINS", Percent: 0.03 },
            { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
        ]).map(function (t) {
            return {
                Name: t.Name || t.name || "Imposto",
                Percent: percentFraction(t.Percent !== undefined ? t.Percent : t.percent)
            };
        });
        var rawTaxSum = taxes.length
            ? taxes.reduce(function (acc, t) { return acc + t.Percent; }, 0)
            : percentFraction(settings.TaxPercent !== undefined ? settings.TaxPercent : 0.1105);
        var taxPercent = Math.round(rawTaxSum * 1000000) / 1000000;

        var rates = (settings.ComplexityRates || settings.complexityRates || DEFAULT_COMPLEXITY_RATES).map(function (r) {
            return {
                Category: r.Category || r.category,
                Complexity: r.Complexity || r.complexity,
                OptimisticHours: numberValue(r.OptimisticHours !== undefined ? r.OptimisticHours : r.optimisticHours, 0),
                PessimisticHours: numberValue(r.PessimisticHours !== undefined ? r.PessimisticHours : r.pessimisticHours, 0)
            };
        });
        var holidays = (settings.Holidays || settings.holidays || []).map(function (h) {
            return {
                Date: isoDateOnly(h.Date || h.date) + "T00:00:00",
                Name: h.Name || h.name || "Feriado"
            };
        });
        var requirements = (doc.Requirements || doc.requirements || []).map(function (r, idx) {
            return {
                Code: r.Code || r.code || ("RQ-" + String(idx + 1).padStart(2, "0")),
                Name: r.Name || r.name || ""
            };
        });
        var rawMappedDefaults = (doc.Items || doc.items || []).map(function (it, idx) {
            var rawPlat = String(it.PlatformOrFeature || it.platformOrFeature || it.Platform || it.platform || "").trim();
            var ord = numberOrNull(it.Order !== undefined ? it.Order : it.order);
            return {
                _origIdx: idx,
                _sortOrder: (ord !== null && ord > 0) ? ord : 999999,
                RequirementCode: it.RequirementCode || it.requirementCode || "",
                Description: it.Description || it.description || "",
                PlatformOrFeature: rawPlat || "Dynamics 365 & Power Platform",
                Category: it.Category || it.category || "Desenvolvimento",
                Complexity: it.Complexity || it.complexity || "Média",
                MeasuredOptimisticHours: numberOrNull(it.MeasuredOptimisticHours !== undefined ? it.MeasuredOptimisticHours : it.measuredOptimisticHours),
                MeasuredPessimisticHours: numberOrNull(it.MeasuredPessimisticHours !== undefined ? it.MeasuredPessimisticHours : it.measuredPessimisticHours)
            };
        });
        var items = orderAndNumberItemsByRequirements(rawMappedDefaults, requirements, "Dynamics 365 & Power Platform");
        var rawAssignments = doc.ActivityAssignments || doc.activityAssignments || [];
        var assignments = [];
        requirements.forEach(function (req) {
            activities.forEach(function (act) {
                var existing = rawAssignments.find(function (a) {
                    return String(a.RequirementCode || a.requirementCode || "").toLowerCase() === req.Code.toLowerCase() &&
                        String(a.ActivityName || a.activityName || "").toLowerCase() === act.Name.toLowerCase();
                });
                assignments.push({
                    RequirementCode: req.Code,
                    ActivityName: act.Name,
                    ProfessionalProfile: (existing && (existing.ProfessionalProfile || existing.professionalProfile)) || defaultProfileForActivity(act.Name),
                    HoursOverride: existing ? numberOrNull(existing.HoursOverride !== undefined ? existing.HoursOverride : existing.hoursOverride) : null
                });
            });
        });

        var rawDetails = doc.ProposalDetails || doc.proposalDetails || {};
        var normStart = isoDateOnly(doc.ScheduleStartDate || doc.scheduleStartDate || new Date());
        return {
            SchemaVersion: 5,
            Name: doc.Name || doc.name || "Nova estimativa",
            Client: doc.Client || doc.client || "",
            ProposalCode: doc.ProposalCode || doc.proposalCode || "",
            WbsCode: doc.WbsCode || doc.wbsCode || "",
            UpdatedAtUtc: doc.UpdatedAtUtc || new Date().toISOString(),
            ScheduleStartDate: normStart + "T00:00:00",
            Lifecycle: normalizeLifecycle(doc.Lifecycle || doc.lifecycle, normStart),
            Settings: {
                MarginPercent: percentFraction(settings.MarginPercent !== undefined ? settings.MarginPercent : 0.35),
                TaxPercent: taxPercent,
                AdditionalChargePercent: percentFraction(settings.AdditionalChargePercent !== undefined ? settings.AdditionalChargePercent : 0.05),
                SafetyCoefficient: percentFraction(settings.SafetyCoefficient !== undefined ? settings.SafetyCoefficient : 0.40),
                WorkHoursPerDay: numberValue(settings.WorkHoursPerDay !== undefined ? settings.WorkHoursPerDay : 8, 8),
                Activities: activities,
                ProfessionalProfiles: profiles,
                Taxes: taxes,
                ComplexityRates: rates,
                Holidays: holidays
            },
            Requirements: requirements,
            Items: items,
            ActivityAssignments: assignments,
            ProposalDetails: {
                Objective: rawDetails.Objective || "",
                UseDefaultObjective: rawDetails.UseDefaultObjective !== undefined ? Boolean(rawDetails.UseDefaultObjective) : !rawDetails.Objective,
                Scope: rawDetails.Scope || "",
                UseDefaultScope: rawDetails.UseDefaultScope !== undefined ? Boolean(rawDetails.UseDefaultScope) : !rawDetails.Scope,
                OutOfScope: rawDetails.OutOfScope || "",
                UseDefaultOutOfScope: rawDetails.UseDefaultOutOfScope !== undefined ? Boolean(rawDetails.UseDefaultOutOfScope) : !rawDetails.OutOfScope,
                Assumptions: rawDetails.Assumptions || "",
                UseDefaultAssumptions: rawDetails.UseDefaultAssumptions !== undefined ? Boolean(rawDetails.UseDefaultAssumptions) : !rawDetails.Assumptions,
                Responsibilities: rawDetails.Responsibilities || "",
                UseDefaultResponsibilities: rawDetails.UseDefaultResponsibilities !== undefined ? Boolean(rawDetails.UseDefaultResponsibilities) : !rawDetails.Responsibilities,
                Deliverables: rawDetails.Deliverables || "",
                UseDefaultDeliverables: rawDetails.UseDefaultDeliverables !== undefined ? Boolean(rawDetails.UseDefaultDeliverables) : !rawDetails.Deliverables,
                Risks: rawDetails.Risks || "",
                UseDefaultRisks: rawDetails.UseDefaultRisks !== undefined ? Boolean(rawDetails.UseDefaultRisks) : !rawDetails.Risks,
                EstimatedDuration: rawDetails.EstimatedDuration || "",
                UseDefaultEstimatedDuration: rawDetails.UseDefaultEstimatedDuration !== undefined ? Boolean(rawDetails.UseDefaultEstimatedDuration) : !rawDetails.EstimatedDuration,
                PaymentTerms: rawDetails.PaymentTerms || "",
                UseDefaultPaymentTerms: rawDetails.UseDefaultPaymentTerms !== undefined ? Boolean(rawDetails.UseDefaultPaymentTerms) : !rawDetails.PaymentTerms,
                BillingMilestones: rawDetails.BillingMilestones || "",
                UseDefaultBillingMilestones: rawDetails.UseDefaultBillingMilestones !== undefined ? Boolean(rawDetails.UseDefaultBillingMilestones) : !rawDetails.BillingMilestones,
                ValidityDays: numberValue(rawDetails.ValidityDays, 30),
                UseDefaultValidityDays: rawDetails.UseDefaultValidityDays !== undefined ? Boolean(rawDetails.UseDefaultValidityDays) : true
            }
        };
    }

    function defaultProposalText(doc, fieldName) {
        var projName = (doc && doc.Name && String(doc.Name).trim()) ? String(doc.Name).trim() : "novo projeto";
        var clientName = (doc && doc.Client && String(doc.Client).trim()) ? String(doc.Client).trim() : "cliente";
        switch (fieldName) {
            case "Objective":
                return "Esta proposta apresenta os serviços e estimativas em Microsoft Dynamics 365 e Power Platform do projeto '" + projName + "' para '" + clientName + "', com base nos requisitos Fit-Gap cadastrados.";
            case "Scope":
                return "O escopo compreende os itens Fit-Gap em Dynamics 365 e Power Platform e as atividades estimadas por requisito neste projeto. Solicitações não cadastradas devem ser avaliadas como mudança de escopo.";
            case "OutOfScope":
                return [
                    "Qualquer outra solicitação/alteração que não esteja descrita nesta proposta;",
                    "Caso a alternativa de solução seja diferente da apresentada nesta proposta, a estimativa de esforço deverá ser revista;",
                    "Gerar massa de dados com finalidade de testes;",
                    "Atuação em feriados e finais de semana;",
                    "Jornada estendida e/ou alteração de jornada;",
                    "Viagens e/ou deslocamento para atendimento presencial;",
                    "Disponibilização de recursos de infraestrutura pela Semantix;",
                    "Qualquer tecnologia fora do ecossistema Microsoft Dynamics 365 e Power Platform não indicada expressamente neste documento."
                ].join("\n");
            case "Assumptions":
                return "A estimativa considera os requisitos, categorias, complexidades, horas medidas, perfis e parâmetros registrados neste projeto. Mudanças nessas informações podem alterar esforço, prazo e preço.";
            case "Responsibilities":
                return "Contratante: fornecer acessos, informações e disponibilidade para validações. Fornecedor: executar as atividades previstas, comunicar impedimentos e apresentar os entregáveis para aceite.";
            case "Deliverables":
                return "Os entregáveis correspondem às atividades e requisitos descritos na proposta técnica, sujeitos aos critérios de aceite acordados entre as partes.";
            case "Risks":
                return "Atrasos no fornecimento de acessos, dados ou validações podem impactar a sequência das atividades e a data de conclusão estimada.";
            case "EstimatedDuration":
                return "Prazo e datas são calculados automaticamente na aba Cronograma com base no esforço, nas dependências entre atividades e na capacidade dos perfis.";
            case "PaymentTerms":
                return "Condições e prazo de pagamento: a definir e formalizar entre as partes antes da contratação.";
            case "BillingMilestones":
                return "Parcelas, percentuais e marcos de faturamento: a definir e formalizar entre as partes.";
            case "ValidityDays":
                return "30";
            default:
                return "";
        }
    }

    function calculateSingleScenario(doc, scenarioKey) {
        var settings = doc.Settings;
        var ratesNormalized = settings.ComplexityRates.map(function (r) {
            return {
                category: r.Category,
                complexity: r.Complexity,
                optimisticHours: r.OptimisticHours,
                pessimisticHours: r.PessimisticHours
            };
        });

        function itemHours(item) {
            var sc = getItemScenarioHours(ratesNormalized, {
                category: item.Category,
                complexity: item.Complexity,
                measuredOptimisticHours: item.MeasuredOptimisticHours,
                measuredPessimisticHours: item.MeasuredPessimisticHours
            });
            if (scenarioKey === "optimistic") return sc.optimistic;
            if (scenarioKey === "pessimistic") return sc.pessimistic;
            return sc.probable;
        }

        var functional = 0, development = 0, installation = 0;
        doc.Items.forEach(function (it) {
            var h = itemHours(it);
            var cat = String(it.Category || "").trim().toLowerCase();
            if (cat === "desenvolvimento") development += h;
            else if (cat === "instalação / manutenção" || cat === "instalacao / manutencao" || cat === "instalação") installation += h;
            else functional += h;
        });

        var assignMap = {};
        doc.ActivityAssignments.forEach(function (a) {
            assignMap[a.RequirementCode.toLowerCase() + "\0" + a.ActivityName.toLowerCase()] = a;
        });
        var profileMap = {};
        settings.ProfessionalProfiles.forEach(function (p) {
            profileMap[p.Name.toLowerCase()] = p;
        });

        var activityHours = {};
        var activityCosts = {};
        settings.Activities.forEach(function (a) {
            activityHours[a.Name] = 0;
            activityCosts[a.Name] = 0;
        });

        var requirementActivityHours = {};
        var requirementCosts = {};
        var profileHours = {};
        var profileCosts = {};
        var baseCost = 0;

        doc.Requirements.forEach(function (req) {
            var reqCodeLower = req.Code.toLowerCase();
            var reqItems = doc.Items.filter(function (it) {
                return String(it.RequirementCode || "").toLowerCase() === reqCodeLower;
            });
            var reqFunc = 0, reqDev = 0, reqInst = 0;
            reqItems.forEach(function (it) {
                var h = itemHours(it);
                var cat = String(it.Category || "").trim().toLowerCase();
                if (cat === "desenvolvimento") reqDev += h;
                else if (cat === "instalação / manutenção" || cat === "instalacao / manutencao" || cat === "instalação") reqInst += h;
                else reqFunc += h;
            });
            var directEffort = reqFunc + reqDev;
            var reqBaseCost = 0;

            settings.Activities.forEach(function (act) {
                var actLower = act.Name.toLowerCase();
                var hrs = 0;
                if (actLower === "funcional") hrs = reqFunc;
                else if (actLower === "desenvolvimento") hrs = reqDev;
                else if (actLower === "instalação" || actLower === "instalacao") hrs = reqInst;
                else hrs = directEffort * act.Coefficient;

                var key = reqCodeLower + "\0" + actLower;
                var asg = assignMap[key];
                if (asg && asg.HoursOverride !== null && asg.HoursOverride !== undefined) {
                    hrs = asg.HoursOverride;
                }

                requirementActivityHours[req.Code + "\0" + act.Name] = hrs;
                activityHours[act.Name] += hrs;

                var profName = asg ? (asg.ProfessionalProfile || "") : "";
                var prof = profName ? profileMap[profName.toLowerCase()] : null;
                var rate = prof ? prof.HourlyRate : act.HourlyRate;
                var cost = hrs * rate;

                baseCost += cost;
                reqBaseCost += cost;
                activityCosts[act.Name] += cost;

                var repName = profName || act.Name;
                profileHours[repName] = (profileHours[repName] || 0) + hrs;
                profileCosts[repName] = (profileCosts[repName] || 0) + cost;
            });
            requirementCosts[req.Code] = reqBaseCost;
        });

        var subtotalHours = Object.keys(activityHours).reduce(function (s, k) { return s + activityHours[k]; }, 0);
        var safetyHours = subtotalHours * settings.SafetyCoefficient;
        var rawTotalHours = subtotalHours + safetyHours;
        var roundedTotalHours = roundHalfHourAwayFromZero(rawTotalHours);

        var costWithSafety = baseCost * (1 + settings.SafetyCoefficient);
        var adjustedCost = costWithSafety * (1 + settings.AdditionalChargePercent);
        var marginValue = adjustedCost * (1 + settings.MarginPercent);
        var estimatedPrice = settings.TaxPercent < 1 ? marginValue / (1 - settings.TaxPercent) : 0;

        return {
            scenario: scenarioKey,
            functionalHours: functional,
            developmentHours: development,
            installationHours: installation,
            subtotalHours: subtotalHours,
            safetyHours: safetyHours,
            rawTotalHours: rawTotalHours,
            roundedTotalHours: roundedTotalHours,
            baseCost: baseCost,
            safetyCost: baseCost * settings.SafetyCoefficient,
            adjustedCost: adjustedCost,
            estimatedPrice: estimatedPrice,
            activityHours: activityHours,
            activityCosts: activityCosts,
            requirementActivityHours: requirementActivityHours,
            requirementCosts: requirementCosts,
            profileHours: profileHours,
            profileCosts: profileCosts
        };
    }

    function calculateProjectScenarios(rawDoc) {
        var doc = ensureProjectDefaults(rawDoc);
        var opt = calculateSingleScenario(doc, "optimistic");
        var avg = calculateSingleScenario(doc, "average");
        var pess = calculateSingleScenario(doc, "pessimistic");

        var summaryActivities = doc.Settings.Activities.map(function (act) {
            var avgHrs = avg.activityHours[act.Name] || 0;
            var avgCost = avg.activityCosts[act.Name] || 0;
            var effRate = avgHrs === 0 ? act.HourlyRate : (avgCost / avgHrs);
            return {
                name: act.Name,
                optimisticHours: opt.activityHours[act.Name] || 0,
                averageHours: avgHrs,
                pessimisticHours: pess.activityHours[act.Name] || 0,
                hourlyRate: effRate,
                averageCost: avgCost,
                estimatedPrice: null,
                isTotal: false
            };
        });

        summaryActivities.push({
            name: "Coeficiente de segurança",
            optimisticHours: opt.safetyHours,
            averageHours: avg.safetyHours,
            pessimisticHours: pess.safetyHours,
            hourlyRate: null,
            averageCost: avg.safetyCost,
            estimatedPrice: null,
            isTotal: false
        });

        summaryActivities.push({
            name: "TOTAL FINAL (arredondado)",
            optimisticHours: opt.roundedTotalHours,
            averageHours: avg.roundedTotalHours,
            pessimisticHours: pess.roundedTotalHours,
            hourlyRate: null,
            averageCost: avg.adjustedCost,
            estimatedPrice: avg.estimatedPrice,
            isTotal: true
        });

        var ratesNormalized = doc.Settings.ComplexityRates.map(function (r) {
            return {
                category: r.Category,
                complexity: r.Complexity,
                optimisticHours: r.OptimisticHours,
                pessimisticHours: r.PessimisticHours
            };
        });

        var summaryRequirements = doc.Requirements.map(function (req) {
            var reqItems = doc.Items.filter(function (it) {
                return String(it.RequirementCode || "").toLowerCase() === req.Code.toLowerCase();
            });
            var rOpt = 0, rAvg = 0, rPess = 0;
            reqItems.forEach(function (it) {
                var sc = getItemScenarioHours(ratesNormalized, {
                    category: it.Category,
                    complexity: it.Complexity,
                    measuredOptimisticHours: it.MeasuredOptimisticHours,
                    measuredPessimisticHours: it.MeasuredPessimisticHours
                });
                rOpt += sc.optimistic;
                rAvg += sc.probable;
                rPess += sc.pessimistic;
            });
            var reqCost = avg.requirementCosts[req.Code] || 0;
            var costShare = avg.baseCost > 0 ? (reqCost / avg.baseCost) : 0;
            return {
                code: req.Code,
                name: req.Name,
                optimisticHours: rOpt,
                averageHours: rAvg,
                pessimisticHours: rPess,
                costShare: costShare,
                estimatedPrice: avg.estimatedPrice * costShare
            };
        });

        return {
            document: doc,
            optimistic: opt,
            average: avg,
            pessimistic: pess,
            summaryActivities: summaryActivities,
            summaryRequirements: summaryRequirements
        };
    }

    function stripAccents(str) {
        return String(str || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    function fmtBrl(value) {
        var n = numberValue(value, 0);
        var parts = n.toFixed(2).split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        return "R$ " + parts[0] + "," + parts[1];
    }

    function fmtHrs(value) {
        return numberValue(value, 0).toFixed(1).replace(".", ",") + " h";
    }

    function computePortfolioFunnel(portfolioItems) {
        var list = Array.isArray(portfolioItems) ? portfolioItems : [];
        var stageMap = {};
        LIFECYCLE_STAGES.forEach(function (st) {
            stageMap[st] = { stage: st, count: 0, hours: 0, value: 0, sharePercent: 0 };
        });

        var totalHours = 0;
        var totalValue = 0;
        list.forEach(function (item) {
            var rawSt = String((item && (item.stage || (item.Lifecycle && item.Lifecycle.Stage))) || "Em Estimativa").trim();
            var st = LIFECYCLE_STAGES.find(function (s) { return s.toLowerCase() === rawSt.toLowerCase(); }) || "Em Estimativa";
            var hrs = numberValue(item.averageHours, 0);
            var val = numberValue(item.estimatedPrice, 0);
            stageMap[st].count += 1;
            stageMap[st].hours = round2(stageMap[st].hours + hrs);
            stageMap[st].value = round2(stageMap[st].value + val);
            totalHours = round2(totalHours + hrs);
            totalValue = round2(totalValue + val);
        });

        var stages = LIFECYCLE_STAGES.map(function (st) {
            var entry = stageMap[st];
            entry.sharePercent = totalValue > 0 ? round2((entry.value / totalValue) * 100) : (list.length > 0 ? round2((entry.count / list.length) * 100) : 0);
            return entry;
        });

        var goEntry = stageMap["Go"];
        var noGoEntry = stageMap["No-Go"];
        var waitingEntry = stageMap["Enviada ao Cliente"];
        var decidedCount = goEntry.count + noGoEntry.count;
        var conversionRatePercent = decidedCount > 0 ? round2((goEntry.count / decidedCount) * 100) : 0;

        return {
            totalCount: list.length,
            totalHours: totalHours,
            totalValue: totalValue,
            waitingClientCount: waitingEntry.count,
            waitingClientValue: waitingEntry.value,
            goCount: goEntry.count,
            goValue: goEntry.value,
            noGoCount: noGoEntry.count,
            noGoValue: noGoEntry.value,
            conversionRatePercent: conversionRatePercent,
            stages: stages
        };
    }

    function answerNaturalQuery(queryText, portfolioItems, activeDoc) {
        var q = stripAccents(queryText);
        var portfolio = Array.isArray(portfolioItems) ? portfolioItems : [];
        var doc = ensureProjectDefaults(activeDoc || {});
        var calc = calculateProjectScenarios(doc);

        function normPort(p) {
            var lc = (p && p.Lifecycle) || {};
            return {
                proposalCode: String(p.proposalCode || p.ProposalCode || "—"),
                name: String(p.name || p.Name || "Orçamento"),
                client: String(p.client || p.Client || "—"),
                stage: String(p.stage || lc.Stage || "Em Estimativa"),
                sdmName: String(p.sdmName || lc.SdmName || "Não informado"),
                clientRecipientName: String(p.clientRecipientName || lc.ClientRecipientName || "Não informado"),
                clientRecipientRole: String(p.clientRecipientRole || lc.ClientRecipientRole || ""),
                clientRecipientEmail: String(p.clientRecipientEmail || lc.ClientRecipientEmail || ""),
                estimationStartedAt: String(p.estimationStartedAt || lc.EstimationStartedAt || "—"),
                sentToSdmAt: String(p.sentToSdmAt || lc.SentToSdmAt || "—"),
                sentToClientAt: String(p.sentToClientAt || lc.SentToClientAt || "—"),
                decisionAt: String(p.decisionAt || lc.DecisionAt || "—"),
                averageHours: numberValue(p.averageHours, 0),
                estimatedPrice: numberValue(p.estimatedPrice, 0)
            };
        }

        var normalizedPortfolio = portfolio.length
            ? portfolio.map(normPort)
            : [normPort({
                proposalCode: doc.ProposalCode,
                name: doc.Name,
                client: doc.Client,
                Lifecycle: doc.Lifecycle,
                averageHours: calc.average.roundedTotalHours,
                estimatedPrice: calc.average.estimatedPrice
            })];

        // 1. Cost / Rate / Professional Profiles intent
        if (/(custo|custos|tarifa|tarifas|hora|valor hora|perfil|perfis|profissiona|arquiteto|arc0|ad0|pm0|junior|pleno|senior|especialista|gerente)/.test(q) &&
            !/(quem recebeu|enviad|etapa|funil|go|no-go|nogo)/.test(q)) {
            var catalog = DEFAULT_PROFILES.slice(0, 9);
            var matchedProfiles = catalog.filter(function (prof) {
                var pn = stripAccents(prof.name);
                var tokens = pn.split(/\s+/);
                return tokens.some(function (tk) { return tk.length >= 3 && q.indexOf(tk) !== -1; });
            });
            var selected = matchedProfiles.length ? matchedProfiles : catalog;
            return {
                matchedIntent: "profile_costs",
                answerText: matchedProfiles.length
                    ? "Encontrei " + selected.length + " perfil(is) oficial(is) correspondente(s) à sua consulta na tabela de custos Semantix."
                    : "Tabela oficial vigente dos 9 perfis profissionais (ARC05/06, AD02..05 e PM04..06), variando de " + fmtBrl(44.15) + "/h (Junior AD02) a " + fmtBrl(320.49) + "/h (Arquiteto ARC06).",
                headers: ["Perfil Profissional", "Código", "Custo / Hora"],
                rows: selected.map(function (p) {
                    var codeMatch = p.name.match(/(ARC\d+|AD\d+|PM\d+)/i);
                    return { columns: [p.name, codeMatch ? codeMatch[1].toUpperCase() : "—", fmtBrl(p.hourlyRate)] };
                })
            };
        }

        // 2. Recipient / SDM / Dates intent
        if (/(quem recebe|destinatario|contato no cliente|pessoa no cliente|recebeu|sdm|service delivery|quando envi|quando inici|data de envio|data da resposta)/.test(q)) {
            var targetItems = normalizedPortfolio.filter(function (item) {
                var codeLow = stripAccents(item.proposalCode);
                var clientLow = stripAccents(item.client);
                var nameLow = stripAccents(item.name);
                return (codeLow && codeLow !== "—" && q.indexOf(codeLow) !== -1) ||
                    (clientLow && clientLow !== "—" && q.indexOf(clientLow) !== -1) ||
                    (nameLow && nameLow.length > 4 && q.indexOf(nameLow) !== -1);
            });
            var listRec = targetItems.length ? targetItems : normalizedPortfolio;
            var first = listRec[0];
            var summaryMsg = listRec.length === 1
                ? "Proposta " + first.proposalCode + " (" + first.name + " — " + first.client + "): destinatário no cliente é " +
                    first.clientRecipientName + (first.clientRecipientRole ? " (" + first.clientRecipientRole + ")" : "") +
                    (first.clientRecipientEmail ? " <" + first.clientRecipientEmail + ">" : "") +
                    " • SDM: " + first.sdmName + " • Etapa: " + first.stage + " (Início: " + first.estimationStartedAt + ", Envio Cliente: " + (first.sentToClientAt || "pendente") + ")."
                : "Relação de responsáveis (SDM), destinatários no cliente e datas de controle dos " + listRec.length + " orçamento(s) da carteira.";
            return {
                matchedIntent: "recipient_and_dates",
                answerText: summaryMsg,
                headers: ["Proposta", "Cliente", "Etapa", "SDM", "Destinatário no Cliente", "Envio Cliente"],
                rows: listRec.map(function (it) {
                    var recLabel = it.clientRecipientName + (it.clientRecipientEmail ? " (" + it.clientRecipientEmail + ")" : "");
                    return { columns: [it.proposalCode, it.client, it.stage, it.sdmName, recLabel, it.sentToClientAt || "—"] };
                })
            };
        }

        // 3. Requirement / Effort inside active project intent
        if (/(requisito|rq|maior esforco|mais horas|complex|item|itens|homologacao)/.test(q)) {
            var sortedReqs = calc.summaryRequirements.slice().sort(function (a, b) { return b.averageHours - a.averageHours; });
            var topReq = sortedReqs[0];
            var ansReq = topReq
                ? "No orçamento ativo '" + doc.Name + "' (" + (doc.ProposalCode || "sem código") + "), o requisito de maior esforço direto é " +
                    topReq.code + " (" + topReq.name + ") com " + fmtHrs(topReq.averageHours) + " médias (" + fmtBrl(topReq.estimatedPrice) + "). Total do projeto com segurança: " + fmtHrs(calc.average.roundedTotalHours) + "."
                : "O orçamento ativo ainda não possui requisitos cadastrados.";
            return {
                matchedIntent: "project_requirements",
                answerText: ansReq,
                headers: ["RQ", "Requisito", "Otimista", "Média", "Pessimista", "Preço Estimado"],
                rows: sortedReqs.map(function (r) {
                    return {
                        columns: [r.code, r.name, fmtHrs(r.optimisticHours), fmtHrs(r.averageHours), fmtHrs(r.pessimisticHours), fmtBrl(r.estimatedPrice)]
                    };
                })
            };
        }

        // 4. Specific stage filter intent (No-Go checked BEFORE Go!)
        var stageFilter = "";
        if (/(no-go|nogo|no go|perdido|recusad|reprovad|declinad)/.test(q)) {
            stageFilter = "No-Go";
        } else if (/\bgo\b|aprovad|fechad|ganh/.test(q)) {
            stageFilter = "Go";
        } else if (/(enviad|aguardando cliente|com o cliente|no cliente)/.test(q)) {
            stageFilter = "Enviada ao Cliente";
        } else if (/(revisao sdm|com sdm|no sdm)/.test(q)) {
            stageFilter = "Em Revisão SDM";
        } else if (/(em estimativa|elaboracao|estimando)/.test(q)) {
            stageFilter = "Em Estimativa";
        }

        if (stageFilter) {
            var filtered = normalizedPortfolio.filter(function (it) {
                return stripAccents(it.stage) === stripAccents(stageFilter);
            });
            var sumVal = filtered.reduce(function (s, i) { return s + i.estimatedPrice; }, 0);
            var sumHrs = filtered.reduce(function (s, i) { return s + i.averageHours; }, 0);
            return {
                matchedIntent: "stage_filter",
                answerText: filtered.length
                    ? "Encontrei " + filtered.length + " orçamento(s) na etapa '" + stageFilter + "', somando " + fmtHrs(sumHrs) + " e " + fmtBrl(sumVal) + "."
                    : "Nenhum orçamento encontrado atualmente na etapa '" + stageFilter + "'.",
                headers: ["Proposta", "Projeto / Orçamento", "Cliente", "Destinatário no Cliente", "Horas (Média)", "Valor Estimado"],
                rows: filtered.map(function (it) {
                    return {
                        columns: [it.proposalCode, it.name, it.client, it.clientRecipientName, fmtHrs(it.averageHours), fmtBrl(it.estimatedPrice)]
                    };
                })
            };
        }

        // 5. Default: Portfolio Funnel & Overview
        var funnel = computePortfolioFunnel(normalizedPortfolio);
        return {
            matchedIntent: "portfolio_funnel",
            answerText: "Resumo da carteira: " + funnel.totalCount + " orçamento(s) totalizando " + fmtHrs(funnel.totalHours) + " e " + fmtBrl(funnel.totalValue) +
                " • Aguardando cliente: " + funnel.waitingClientCount + " (" + fmtBrl(funnel.waitingClientValue) + ")" +
                " • Aprovados em Go: " + funnel.goCount + " (" + fmtBrl(funnel.goValue) + ", conversão " + funnel.conversionRatePercent.toFixed(1).replace(".", ",") + "%).",
            headers: ["Etapa do Funil", "Qtd Orçamentos", "Horas (Média)", "Valor Total", "% Carteira"],
            rows: funnel.stages.map(function (st) {
                return {
                    columns: [st.stage, String(st.count), fmtHrs(st.hours), fmtBrl(st.value), st.sharePercent.toFixed(1).replace(".", ",") + "%"]
                };
            })
        };
    }

    return {
        CATEGORIES: CATEGORIES,
        COMPLEXITIES: COMPLEXITIES,
        PLATFORMS: PLATFORMS,
        LIFECYCLE_STAGES: LIFECYCLE_STAGES,
        DEFAULT_ACTIVITIES: DEFAULT_ACTIVITIES,
        DEFAULT_PROFILES: DEFAULT_PROFILES,
        DEFAULT_COMPLEXITY_RATES: DEFAULT_COMPLEXITY_RATES,
        findComplexityRate: findComplexityRate,
        getItemScenarioHours: getItemScenarioHours,
        calculateRequirementActivities: calculateRequirementActivities,
        buildDesktopJsonFromBundle: buildDesktopJsonFromBundle,
        ensureComplexityRatesInDataverse: ensureComplexityRatesInDataverse,
        generateActivitiesForRequirement: generateActivitiesForRequirement,
        generateActivitiesForProject: generateActivitiesForProject,
        seedNationalHolidaysInDataverse: seedNationalHolidaysInDataverse,
        exportProjectToDesktopJson: exportProjectToDesktopJson,
        importDesktopJsonToDataverse: importDesktopJsonToDataverse,
        ensureProjectDefaults: ensureProjectDefaults,
        normalizeLifecycle: normalizeLifecycle,
        defaultProposalText: defaultProposalText,
        calculateProjectScenarios: calculateProjectScenarios,
        computePortfolioFunnel: computePortfolioFunnel,
        answerNaturalQuery: answerNaturalQuery
    };
}());
