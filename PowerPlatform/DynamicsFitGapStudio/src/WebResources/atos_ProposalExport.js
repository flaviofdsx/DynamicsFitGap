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
        "atos_impostos"
    ].join(",");

    function onLoad() {
        document.getElementById("project").addEventListener("change", onProjectChanged);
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

        loadProjects().catch(function (error) {
            showStatus("Não foi possível carregar os projetos: " + error.message, true);
        });
    }

    function getXrm() {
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
            showStatus(state.projects.length ? "Selecione um projeto para preparar as propostas." : "Nenhum projeto ativo foi encontrado.", false);
        } finally {
            setBusy(false);
        }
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
            var codeInput = document.getElementById("proposalCode");
            if (!codeInput.value || codeInput.value === state.generatedCode) {
                codeInput.value = generatedCode;
            }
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
            "</link-entity>",
            "</entity>",
            "</fetch>"
        ].join("");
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

        var results = await Promise.all([
            retrieveFetchXml("atos_requisito", requirementFetch),
            retrieveFetchXml("atos_estimativadeatividade", estimateFetch),
            retrieveFetchXml("atos_itemdecronograma", scheduleFetch)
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
            var optimistic = numberOrNull(row.atos_esforcootimistah);
            var probable = numberValue(row.atos_esforcoprovavelh, 0);
            var pessimistic = numberOrNull(row.atos_esforcopessimistah);
            var hours = optimistic !== null && pessimistic !== null
                ? (optimistic + pessimistic) / 2
                : probable;
            return {
                id: normalizeGuid(row.atos_estimativadeatividadeid),
                requirementId: normalizeGuid(row["rq.atos_requisitoid"]),
                requirementCode: row["rq.atos_codigorq"] || row.atos_codigorq || "",
                requirementOrder: numberValue(row["rq.atos_ordem"], 0),
                activityName: row.atos_nomedaatividade || row.atos_tipodeatividade || "Atividade",
                activityType: row.atos_tipodeatividade || "",
                activityOrder: numberValue(row.atos_ordem, 0),
                optimisticHours: optimistic,
                probableHours: probable,
                pessimisticHours: pessimistic,
                hours: hours,
                profileId: normalizeGuid(row._atos_perfilprofissional_value),
                profileName: row["pf.atos_nomedoperfil"] || "",
                costRate: numberValue(row["pf.atos_custoporhora"], 0),
                saleRate: numberValue(row["pf.atos_valordevendaporhora"], 0)
            };
        }).filter(function (row) { return row.hours > 0; });
        var estimatesById = {};
        estimates.forEach(function (estimate) { estimatesById[estimate.id] = estimate; });
        var schedule = results[2].map(function (row) {
            var estimateId = normalizeGuid(row["est.atos_estimativadeatividadeid"]);
            var estimate = estimatesById[estimateId];
            return {
                requirementCode: row["rq.atos_codigorq"] || (estimate && estimate.requirementCode) || "",
                activityName: row["est.atos_nomedaatividade"] || row["est.atos_tipodeatividade"] || "Atividade",
                profileName: row["pf.atos_nomedoperfil"] || (estimate && estimate.profileName) || "A definir",
                hours: numberValue(row.atos_esforcohoras, estimate ? estimate.hours : 0),
                startDate: row.atos_datadeinicio || "",
                endDate: row.atos_datadetermino || "",
                parallelGroup: numberValue(row.atos_grupodeparalelismo, 0)
            };
        }).sort(function (left, right) {
            return dateSortValue(left.startDate) - dateSortValue(right.startDate) ||
                left.requirementCode.localeCompare(right.requirementCode);
        });

        return {
            project: {
                id: normalizeGuid(projectId),
                name: project.atos_nomedoprojeto || "Projeto sem nome",
                client: project.atos_cliente || "Cliente",
                startDate: project.atos_datadeinicio || "",
                safety: percentValue(project.atos_coeficientedeseguranca),
                margin: percentValue(project.atos_margem),
                tax: percentValue(project.atos_impostos)
            },
            requirements: requirements,
            estimates: estimates,
            schedule: schedule
        };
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
    }

    function setBusy(busy) {
        state.busy = busy;
        document.getElementById("project").disabled = busy;
        updateButtons();
    }

    function showStatus(message, isError) {
        var status = document.getElementById("status");
        status.textContent = message;
        status.className = isError ? "status error" : "status";
    }

    function exportDocument(kind, format) {
        if (!state.data || state.busy) {
            return;
        }
        var metadata = {
            code: document.getElementById("proposalCode").value.trim(),
            version: document.getElementById("proposalVersion").value.trim(),
            validityDays: Math.floor(Number(document.getElementById("validityDays").value)),
            issueDate: new Date()
        };
        if (!metadata.code || !metadata.version || metadata.validityDays < 1) {
            showStatus("Informe o código, a versão e uma validade maior que zero.", true);
            return;
        }

        try {
            var blocks = kind === "technical"
                ? buildTechnicalDocument(state.data, metadata)
                : buildCommercialDocument(state.data, metadata);
            var name = fileName(state.data.project, metadata, kind);
            if (format === "word") {
                downloadBlob(new Blob([createDocxBytes(blocks)], {
                    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                }), name + ".docx");
                showStatus("Documento Word baixado: " + name + ".docx", false);
            } else {
                printDocument(blocks, name);
                showStatus("Na janela de impressão, escolha “Salvar como PDF” para baixar o arquivo.", false);
            }
        } catch (error) {
            showStatus("Não foi possível gerar a proposta: " + error.message, true);
        }
    }

    function buildTechnicalDocument(data, metadata) {
        if (data.project.safety < 0) {
            throw new Error("O coeficiente de segurança não pode ser negativo.");
        }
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
            paragraph("Consolidar o escopo Fit-Gap registrado, as atividades necessárias por requisito, os perfis responsáveis e o cronograma previsto para execução."),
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
            heading("5. Cronograma Macro"),
            data.schedule.length
                ? table(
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
                : paragraph("Cronograma indisponível: ainda não há itens de cronograma associados a este projeto."),
            heading("6. Premissas e Considerações"),
            bullets([
                "A estimativa considera somente os requisitos e atividades cadastrados neste projeto.",
                "O esforço por atividade considera a média dos esforços otimista e pessimista quando ambos estão informados; caso contrário, utiliza o esforço provável.",
                "O coeficiente de segurança é aplicado individualmente a cada requisito e também é apresentado no total.",
                "As datas dependem dos perfis profissionais, da capacidade paralela e das horas produtivas configuradas."
            ]),
            heading("7. Fora do Escopo"),
            bullets([
                "Requisitos, atividades, integrações ou entregáveis não cadastrados neste projeto.",
                "Licenças, infraestrutura, viagens, atividades fora do horário comercial e suporte continuado, salvo acordo específico."
            ]),
            heading("8. Riscos"),
            bullets([
                "Atrasos na disponibilização de acessos, ambientes, dados ou validações podem alterar as datas previstas.",
                "Mudanças de escopo ou de premissas podem exigir revisão de esforço, preço e cronograma.",
                "O paralelismo real depende da disponibilidade dos perfis profissionais e das capacidades configuradas."
            ]),
            heading("9. Validade da Proposta"),
            paragraph("Esta proposta técnica é válida por " + metadata.validityDays +
                " dias a partir da data de emissão, salvo prorrogação acordada entre as partes."),
            heading("10. Carta de Aceite"),
            paragraph("Os abaixo assinados declaram que compreenderam o escopo, as premissas e as condições desta proposta técnica."),
            paragraph("Cliente: " + data.project.client + "     Pela Semantix: ______________________________"),
            paragraph("Data: ____/____/________")
        );
        return blocks;
    }

    function buildCommercialDocument(data, metadata) {
        if (data.project.safety < 0 || data.project.margin < 0) {
            throw new Error("O coeficiente de segurança e a margem não podem ser negativos.");
        }
        var blocks = coverBlocks(data, metadata, "Proposta Comercial");
        var totals = calculateCommercialTotals(data);
        var totalBaseHours = sum(data.estimates, function (estimate) { return estimate.hours; });
        var bounds = scheduleBounds(data.schedule);
        var endDate = bounds.endDate;
        var startDate = data.project.startDate || bounds.startDate;
        blocks.push(
            heading("1. Sumário Executivo"),
            paragraph("Esta proposta comercial apresenta os valores dos serviços para " + data.project.name +
                ", destinados a " + data.project.client + ", calculados a partir dos esforços e perfis cadastrados."),
            table(
                ["Parâmetro", "Valor"],
                [
                    ["Esforço base", formatHours(totalBaseHours)],
                    ["Coeficiente de segurança", formatPercent(data.project.safety)],
                    ["Margem", formatPercent(data.project.margin)],
                    ["Impostos", formatPercent(data.project.tax)],
                    ["Total dos serviços", totals.valid ? money(totals.total) : "A definir"]
                ],
                [60, 40]
            ),
            heading("2. Escopo do Serviço"),
            paragraph("Os serviços contemplam as atividades técnicas registradas por requisito e perfil na proposta técnica correspondente. O detalhamento do escopo e do cronograma é apresentado neste documento e na proposta técnica."),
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
                    ["Margem (" + formatPercent(data.project.margin) + ")", totals.valid ? money(totals.margin) : "A definir"],
                    ["Valor sem impostos", totals.valid ? money(totals.preTax) : "A definir"],
                    ["Impostos (" + formatPercent(data.project.tax) + ")", totals.valid ? money(totals.tax) : "A definir"],
                    ["Total dos serviços com impostos", totals.valid ? money(totals.total) : "A definir"]
                ],
                [70, 30]
            ),
            heading("5. Valores por Requisito e Perfil"),
            table(
                ["RQ", "Atividade", "Perfil", "Horas base", "Segurança (h)", "Valor sem impostos", "Impostos", "Total c/ impostos"],
                totals.requirementRows.map(function (row) {
                    return [
                        row.requirementCode,
                        row.activityName,
                        row.profile,
                        formatHours(row.hours),
                        formatHours(row.safetyHours),
                        moneyOrPending(row.preTax),
                        moneyOrPending(row.tax),
                        moneyOrPending(row.total)
                    ];
                }),
                [10, 19, 17, 10, 12, 14, 10, 14]
            ),
            heading("6. Prazo Contratual"),
            paragraph(startDate
                ? "O cronograma considera início previsto em " + formatDate(startDate) +
                    (endDate ? " e conclusão prevista em " + formatDate(endDate) + "." : ".")
                : "As datas de início e conclusão serão definidas após o preenchimento do cronograma."),
            heading("7. Faturamento e Pagamento"),
            paragraph("Marcos de faturamento e condições de pagamento: a definir e formalizar entre as partes antes da contratação."),
            heading("8. Premissas Comerciais"),
            bullets([
                "Os valores consideram as tarifas de venda por hora configuradas para os perfis profissionais.",
                "O coeficiente de segurança e a margem são aplicados ao valor base; os impostos são calculados sobre o valor final sem impostos.",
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
        var taxRate = data.project.tax;
        var profileRows = [];
        var base = 0;
        Object.keys(profiles).forEach(function (key) {
            var profile = profiles[key];
            profile.base = profile.saleRate > 0 ? profile.hours * profile.saleRate : 0;
            base += profile.base;
            var preTax = profile.base * (1 + safety) * (1 + margin);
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
        var preTaxTotal = base * (1 + safety) * (1 + margin);
        var totalAmount = valid ? preTaxTotal / (1 - taxRate) : null;
        var taxAmount = valid ? totalAmount - preTaxTotal : null;
        var requirementRows = Object.keys(requirements).map(function (key) {
            var row = requirements[key];
            var safetyHours = row.hours * safety;
            var preTax = row.base * (1 + safety) * (1 + margin);
            var rowTotal = row.base > 0 && taxRate >= 0 && taxRate < 1
                ? preTax / (1 - taxRate)
                : null;
            return {
                requirementCode: row.requirementCode,
                activityName: row.activityName,
                profile: row.profile,
                hours: row.hours,
                safetyHours: safetyHours,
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
            margin: valid ? (base + base * safety) * margin : null,
            preTax: valid ? preTaxTotal : null,
            tax: taxAmount,
            total: totalAmount,
            profileRows: profileRows,
            requirementRows: requirementRows
        };
    }

    function printDocument(blocks, name) {
        var printWindow = window.open("", "_blank");
        if (!printWindow) {
            throw new Error("O navegador bloqueou a janela de impressão. Permita pop-ups para este aplicativo.");
        }
        printWindow.document.open();
        printWindow.document.write(renderHtml(blocks, name));
        printWindow.document.close();
        window.setTimeout(function () {
            printWindow.focus();
            printWindow.print();
        }, 500);
    }

    function renderHtml(blocks, title) {
        var content = blocks.map(function (block) {
            if (block.type === "pagebreak") {
                return "<div class=\"page-break\"></div>";
            }
            if (block.type === "table") {
                var header = "<thead><tr>" + block.headers.map(function (value) {
                    return "<th>" + htmlEncode(value) + "</th>";
                }).join("") + "</tr></thead>";
                var rows = block.rows.map(function (row) {
                    return "<tr>" + row.map(function (value) {
                        return "<td>" + htmlEncode(value) + "</td>";
                    }).join("") + "</tr>";
                }).join("");
                return "<table>" + header + "<tbody>" + rows + "</tbody></table>";
            }
            if (block.type === "bullets") {
                return "<ul>" + block.items.map(function (value) {
                    return "<li>" + htmlEncode(value) + "</li>";
                }).join("") + "</ul>";
            }
            var tag = block.style === "title" ? "h1" :
                block.style === "subtitle" ? "h2" :
                block.style === "heading1" ? "h2" :
                block.style === "heading2" ? "h3" : "p";
            var css = block.style === "brand" ? " class=\"brand\"" :
                block.style === "subtitle" ? " class=\"subtitle\"" : "";
            return "<" + tag + css + ">" + htmlEncode(block.text).replace(/\n/g, "<br>") + "</" + tag + ">";
        }).join("\n");
        return "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\">" +
            "<title>" + htmlEncode(title) + "</title><style>" +
            "body{font-family:Arial,sans-serif;color:#1f2937;max-width:900px;margin:32px auto;padding:0 30px;font-size:11pt;line-height:1.45}" +
            ".brand{color:#0b4f71;font-weight:bold;letter-spacing:2px;font-size:18pt;margin-top:100px}" +
            "h1{color:#0b4f71;font-size:28pt;margin:20px 0 12px}.subtitle{font-size:17pt;color:#334155;margin:0 0 24px}" +
            "h2{color:#0b4f71;font-size:17pt;margin:28px 0 10px;page-break-after:avoid}" +
            "h3{color:#155e75;font-size:13pt;margin:20px 0 8px;page-break-after:avoid}" +
            "p{margin:8px 0}ul{margin:6px 0 14px;padding-left:22px}li{margin:5px 0}" +
            "table{border-collapse:collapse;width:100%;margin:12px 0 22px;font-size:9pt;page-break-inside:auto}" +
            "thead{display:table-header-group}tr{page-break-inside:avoid}th{background:#0b4f71;color:#fff;text-align:left}" +
            "th,td{border:1px solid #cbd5e1;padding:6px;vertical-align:top;overflow-wrap:anywhere}" +
            ".page-break{page-break-after:always} @page{size:A4;margin:18mm 15mm}" +
            "@media print{body{max-width:none;margin:0;padding:0}.brand{margin-top:0}.page-break{break-after:page}}" +
            "</style></head><body>" + content + "</body></html>";
    }

    function createDocxBytes(blocks) {
        var documentXml = [
            "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>",
            "<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\">",
            "<w:body>",
            blocks.map(documentBlockXml).join(""),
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
            "</Relationships>"
        ].join("");
        return zipStored([
            { name: "[Content_Types].xml", data: contentTypes },
            { name: "_rels/.rels", data: packageRels },
            { name: "word/document.xml", data: documentXml },
            { name: "word/styles.xml", data: stylesXml },
            { name: "word/_rels/document.xml.rels", data: documentRels }
        ]);
    }

    function documentBlockXml(block) {
        if (block.type === "pagebreak") {
            return "<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>";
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
            var data = encoder.encode(entry.data);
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
        createDocxBytes: createDocxBytes,
        percentValue: percentValue,
        calculateCommercialTotals: calculateCommercialTotals
    };
}());
