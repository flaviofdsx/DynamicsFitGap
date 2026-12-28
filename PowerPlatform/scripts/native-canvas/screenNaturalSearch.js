"use strict";

/**
 * Hub Aba 3 — Assistente IA / Busca (ScrNaturalSearch)
 *
 * Motor Semântico PT-BR 100% Nativo em Power Fx de largura total (1326px em 1366x768) via renderHubShell:
 *   - s08_cntQueryCard (X=20, Y=70, Width=1326, Height=108): s08_txtQuery, s08_btnAsk e 5 chips rápidos (s08_chip1..5)
 *   - s08_cntAnswerBanner (X=20, Y=190, Width=1326, Height=82): s08_lblIntentTitle e s08_lblAnswerText
 *   - s08_cntResultsCard (X=20, Y=284, Width=1326, Height=468): cabeçalho dinâmico varNlqHdrBadge / varNlqHdr1..5 e s08_galNlqResults
 */

const { yamlProp, indentLines } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxRefreshMasterCatalogs,
    fxBuildPortfolioLive,
    fxRefreshFunnelSummary,
    fxRefreshCapacityAndKpis
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function stripAccentsFx(expr) {
    return `Substitute(
    Substitute(
        Substitute(
            Substitute(
                Substitute(
                    Substitute(
                        Substitute(
                            Substitute(
                                Substitute(
                                    Substitute(
                                        Substitute(
                                            Substitute(Lower(Trim(Coalesce(${expr}, ""))), "á", "a"),
                                            "à", "a"
                                        ),
                                        "ã", "a"
                                    ),
                                    "â", "a"
                                ),
                                "é", "e"
                            ),
                            "ê", "e"
                        ),
                        "í", "i"
                    ),
                    "ó", "o"
                ),
                "ô", "o"
            ),
            "õ", "o"
        ),
        "ú", "u"
    ),
    "ç", "c"
)`;
}

function fxEvaluateNaturalQuery(rawQueryExpr) {
    return `With(
    {
        _q: ${indentLines(stripAccentsFx(rawQueryExpr), 8).trim()}
    },
    With(
        {
            _qPad: " " & Substitute(Substitute(Substitute(Substitute(_q, "?", " "), "!", " "), ".", " "), ",", " ") & " ",
            _isSdmStagePhrase: (
                "revisao sdm" in _q ||
                "em revisao" in _q ||
                "com sdm" in _q ||
                "com o sdm" in _q ||
                "no sdm" in _q ||
                "etapa sdm" in _q
            ),
            _isTechValStagePhrase: (
                "validacao tecnica" in _q ||
                "em validacao" in _q ||
                "revisao tecnica" in _q ||
                "aguardando arquiteto" in _q ||
                "validacao arq" in _q
            )
        },
        With(
            {
                _isVacationsIntent: (
                    "ferias" in _q ||
                    "ausencia" in _q ||
                    "ausencias" in _q ||
                    "licenca" in _q
                ),
                _isCapacityIntent: (
                    "capacity" in _q ||
                    "alocacao" in _q ||
                    "alocacoes" in _q ||
                    "bench" in _q ||
                    "disponibilidade" in _q ||
                    "saldo livre" in _q ||
                    "sobrecarga" in _q ||
                    "ocupacao" in _q
                ),
                _isAnalystKpiIntent: (
                    "produtividade" in _q ||
                    "analistas" in _q ||
                    "kpi de analista" in _q ||
                    "kpis de analista" in _q ||
                    "sem regressao" in _q
                ),
                _isDeliveryIntent: (
                    "execucao pos-go" in _q ||
                    "pos-go" in _q ||
                    "pos go" in _q ||
                    "em desenvolvimento" in _q ||
                    "andamento dos projetos" in _q ||
                    "farol" in _q ||
                    "kickoff" in _q
                ),
                _isTrackingIntent: (
                    "quem estimou" in _q ||
                    "quem elaborou" in _q ||
                    "quem criou" in _q ||
                    "quem validou" in _q ||
                    "analista responsavel" in _q ||
                    "responsavel pela estimativa" in _q ||
                    "responsavel do orcamento" in _q ||
                    (("responsavel" in _q || "estimador" in _q || "analista" in _q) && !("sdm" in _q || "cliente" in _q || "receb" in _q)) ||
                    "tempo de estimativa" in _q ||
                    "tempo em aberto" in _q ||
                    "horas uteis" in _q ||
                    "dias uteis" in _q ||
                    "tempo liquido" in _q ||
                    "tempo de elaboracao" in _q ||
                    "quanto tempo" in _q ||
                    "cronometro" in _q ||
                    "duracao da estimativa" in _q
                ) && !_isSdmStagePhrase && !_isTechValStagePhrase,
                _isCostIntent: (
                    "custo" in _q ||
                    "custos" in _q ||
                    "tarifa" in _q ||
                    "tarifas" in _q ||
                    "valor hora" in _q ||
                    "perfil" in _q ||
                    "perfis" in _q ||
                    "profissiona" in _q ||
                    "arquiteto" in _q ||
                    "arc/ad/pm" in _q ||
                    "arc0" in _q ||
                    "ad0" in _q ||
                    "pm0" in _q ||
                    "junior" in _q ||
                    "pleno" in _q ||
                    "senior" in _q ||
                    "especialista" in _q ||
                    "gerente" in _q ||
                    "padrao" in _q
                ) && !(
                    "quem receb" in _q ||
                    "quem estimou" in _q ||
                    "quem validou" in _q ||
                    "tempo de estimativa" in _q ||
                    "responsavel" in _q ||
                    "enviad" in _q ||
                    "funil" in _q ||
                    "no-go" in _q ||
                    "nogo" in _q ||
                    " go " in _qPad ||
                    _isSdmStagePhrase ||
                    _isTechValStagePhrase
                ),
                _isRecipientIntent: (
                    "quem receb" in _q ||
                    "destinatario" in _q ||
                    "contato no cliente" in _q ||
                    "pessoa no cliente" in _q ||
                    "recebeu" in _q ||
                    "quem e o sdm" in _q ||
                    "qual o sdm" in _q ||
                    "qual sdm" in _q ||
                    "sdm responsavel" in _q ||
                    "responsavel sdm" in _q ||
                    (("sdm" in _q || "service delivery" in _q) && !_isSdmStagePhrase) ||
                    "quando envi" in _q ||
                    "quando inici" in _q ||
                    "data de envio" in _q ||
                    "data da decisao" in _q ||
                    "data da resposta" in _q
                ),
                _isReqIntent: (
                    "requisito" in _q ||
                    "requisitos" in _q ||
                    " rq " in _qPad ||
                    "rq-" in _q ||
                    "maior esforco" in _q ||
                    "mais horas" in _q ||
                    "complex" in _q ||
                    "item" in _q ||
                    "itens" in _q ||
                    "homologacao" in _q ||
                    "orcamento ativo" in _q
                ),
                _isSlaIntent: (
                    "sla" in _q ||
                    "vencim" in _q ||
                    "expir" in _q ||
                    "atrasad" in _q ||
                    "parada" in _q ||
                    "follow" in _q ||
                    "alerta" in _q
                ),
                _targetStage: If(
                    "no-go" in _q || "nogo" in _q || "no go" in _q || "perdido" in _q || "recusad" in _q || "reprovad" in _q || "declinad" in _q,
                    "No-Go",
                    " go " in _qPad || "aprovad" in _q || "fechad" in _q || "ganh" in _q,
                    "Go",
                    "enviad" in _q || "aguardando cliente" in _q || "com o cliente" in _q || "no cliente" in _q,
                    "Enviada ao Cliente",
                    _isSdmStagePhrase,
                    "Em Revisão SDM",
                    _isTechValStagePhrase,
                    "Em Validação Técnica",
                    "em estimativa" in _q || "elaboracao" in _q || "estimando" in _q,
                    "Em Estimativa",
                    ""
                )
            },
            If(
                _isVacationsIntent,
                If(
                    !Coalesce(varCanAccessGovernanceAndDelivery, false),
                    Set(varNlqIntentTitle, "Acesso Restrito — Férias & Ausências da Equipe");
                    Set(varNlqHdrBadge, "PERFIL");
                    Set(varNlqHdr1, "ORIENTAÇÃO DE ACESSO");
                    Set(varNlqHdr2, "MÓDULO");
                    Set(varNlqHdr3, "ALÇADA REQUERIDA");
                    Set(varNlqHdr4, "STATUS");
                    Set(varNlqHdr5, "GOVERNANÇA");
                    Set(varNlqAnswer, "A consulta consolidada de férias e ausências da equipe é restrita a PMs, Arquitetos, Especialistas, SDMs e Administradores.");
                    Clear(colNlqRows),
                    Set(varNlqIntentTitle, "Programação de Férias e Ausências da Equipe");
                    Set(varNlqHdrBadge, "MODALIDADE");
                    Set(varNlqHdr1, "FUNCIONÁRIO");
                    Set(varNlqHdr2, "PERÍODO");
                    Set(varNlqHdr3, "DURAÇÃO");
                    Set(varNlqHdr4, "OBSERVAÇÃO");
                    Set(varNlqHdr5, "IMPACTO");
                    If(
                        CountRows(colTeamVacations) = 0,
                        Set(varNlqAnswer, "Não há períodos de férias ou ausências registrados para a equipe neste momento.");
                        Clear(colNlqRows),
                        Set(
                            varNlqAnswer,
                            "Identifiquei " & Text(CountRows(colTeamVacations)) & " período(s) de férias/ausência programado(s), já descontados automaticamente do calendário mensal de capacity."
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(colTeamVacations)) As _idxVc,
                                With(
                                    { _vcNlq: Index(colTeamVacations, _idxVc.Value) },
                                    {
                                        RowOrder: _idxVc.Value,
                                        Badge: _vcNlq.AbsenceType,
                                        Col1: _vcNlq.UserName & " (" & _vcNlq.UserEmail & ")",
                                        Col2: Text(_vcNlq.StartDate, "dd/mm/yyyy") & " → " & Text(_vcNlq.EndDate, "dd/mm/yyyy"),
                                        Col3: Text(Max(1, DateDiff(_vcNlq.StartDate, _vcNlq.EndDate, TimeUnit.Days) + 1)) & " dia(s)",
                                        Col4: If(IsBlank(Trim(_vcNlq.Notes)), "Programado", _vcNlq.Notes),
                                        Col5: "Descontado",
                                        Highlight: _vcNlq.AbsenceType = "Férias"
                                    }
                                )
                            )
                        )
                    )
                ),
                _isCapacityIntent,
                If(
                    !Coalesce(varCanAccessGovernanceAndDelivery, false),
                    Set(varNlqIntentTitle, "Acesso Restrito — Capacity & Alocação Nominal");
                    Set(varNlqHdrBadge, "PERFIL");
                    Set(varNlqHdr1, "ORIENTAÇÃO DE ACESSO");
                    Set(varNlqHdr2, "MÓDULO");
                    Set(varNlqHdr3, "ALÇADA REQUERIDA");
                    Set(varNlqHdr4, "STATUS");
                    Set(varNlqHdr5, "GOVERNANÇA");
                    Set(varNlqAnswer, "Os indicadores mensais de capacity, bench e alocação nominal estão disponíveis para PMs, Arquitetos, Especialistas, SDMs e Administradores.");
                    Clear(colNlqRows),
                    With(
                        {
                            _capTargetRows: If(
                                "sobrecarga" in _q,
                                Filter(colCapacityMonthlyGrid, UtilPct > 100 || HasDailyConflict),
                                "bench" in _q || "disponibilidade" in _q || "saldo livre" in _q,
                                Filter(colCapacityMonthlyGrid, UtilPct < 85 && FreeHrs > 0),
                                colCapacityMonthlyGrid
                            )
                        },
                        Set(varNlqIntentTitle, "Planejamento Mensal de Capacity, Bench & Alocação Nominal (" & Text(varCapRefMonth, "00") & "/" & Text(varCapRefYear) & ")");
                        Set(varNlqHdrBadge, "OCUPAÇÃO");
                        Set(varNlqHdr1, "PROFISSIONAL • CARGO");
                        Set(varNlqHdr2, "DISP. LÍQUIDA");
                        Set(varNlqHdr3, "ALOCADO / LIVRE");
                        Set(varNlqHdr4, "PROJETOS GO ATIVOS");
                        Set(varNlqHdr5, "LIBERAÇÃO");
                        If(
                            CountRows(_capTargetRows) = 0,
                            Set(varNlqAnswer, "Nenhum profissional enquadrado neste filtro de capacity para " & Text(varCapRefMonth, "00") & "/" & Text(varCapRefYear) & ".");
                            Clear(colNlqRows),
                            Set(
                                varNlqAnswer,
                                "Capacity " & Text(varCapRefMonth, "00") & "/" & Text(varCapRefYear) & ": " &
                                Text(CountRows(_capTargetRows)) & " profissional(is) listado(s) • Disponibilidade líquida: " &
                                Text(Round(Coalesce(Sum(_capTargetRows, NetAvailHrs), 0), 1), "0.0", "pt-BR") & "h • Alocado em Go: " &
                                Text(Round(Coalesce(Sum(_capTargetRows, AllocHrs), 0), 1), "0.0", "pt-BR") & "h • Saldo livre/bench: " &
                                Text(Round(Coalesce(Sum(_capTargetRows, FreeHrs), 0), 1), "0.0", "pt-BR") & "h."
                            );
                            ClearCollect(
                                colNlqRows,
                                ForAll(
                                    Sequence(CountRows(_capTargetRows)) As _idxCp,
                                    With(
                                        { _cpRow: Index(_capTargetRows, _idxCp.Value) },
                                        {
                                            RowOrder: _idxCp.Value,
                                            Badge: Text(_cpRow.UtilPct) & "%",
                                            Col1: _cpRow.UserName & " (" & _cpRow.Tier & ")",
                                            Col2: Text(_cpRow.NetAvailHrs) & "h" & If(_cpRow.VacDaysInMonth > 0, " • " & Text(_cpRow.VacDaysInMonth) & "d férias", ""),
                                            Col3: Text(_cpRow.AllocHrs) & "h aloc / " & Text(_cpRow.FreeHrs) & "h livre",
                                            Col4: If(IsBlank(Trim(_cpRow.ProjectsSummary)), "Disponível no mês", _cpRow.ProjectsSummary),
                                            Col5: _cpRow.ReleaseDateLabel,
                                            Highlight: _cpRow.UtilPct > 100 || _cpRow.HasDailyConflict
                                        }
                                    )
                                )
                            )
                        )
                    )
                ),
                _isAnalystKpiIntent,
                If(
                    !Coalesce(varCanAccessGovernanceAndDelivery, false),
                    Set(varNlqIntentTitle, "Acesso Restrito — KPIs de Produtividade de Analistas");
                    Set(varNlqHdrBadge, "PERFIL");
                    Set(varNlqHdr1, "ORIENTAÇÃO DE ACESSO");
                    Set(varNlqHdr2, "MÓDULO");
                    Set(varNlqHdr3, "ALÇADA REQUERIDA");
                    Set(varNlqHdr4, "STATUS");
                    Set(varNlqHdr5, "GOVERNANÇA");
                    Set(varNlqAnswer, "Os indicadores gerenciais de produtividade de analistas são restritos a PMs, Arquitetos, Especialistas, SDMs e Administradores.");
                    Clear(colNlqRows),
                    Set(varNlqIntentTitle, "KPIs de Produtividade dos Analistas em Orçamentos (Jornada 8h/dia útil)");
                    Set(varNlqHdrBadge, "CARGO");
                    Set(varNlqHdr1, "ANALISTA / ESPECIALISTA");
                    Set(varNlqHdr2, "CARGA & ENTREGAS");
                    Set(varNlqHdr3, "TEMPO MÉDIO ÚTIL");
                    Set(varNlqHdr4, "% SEM REGRESSÃO");
                    Set(varNlqHdr5, "GO / NO-GO (% WIN)");
                    If(
                        CountRows(colAnalystKpisGrid) = 0,
                        Set(varNlqAnswer, "Nenhum indicador de analista consolidado na carteira atual.");
                        Clear(colNlqRows),
                        Set(
                            varNlqAnswer,
                            "Produtividade consolidada de " & Text(CountRows(colAnalystKpisGrid)) & " analista(s)/especialista(s) • Em estimativa agora: " &
                            Text(Coalesce(Sum(colAnalystKpisGrid, ActiveInEstCount), 0)) & " • Entregues p/ validação: " &
                            Text(Coalesce(Sum(colAnalystKpisGrid, DeliveredCount), 0)) & " • Horas orçadas: " &
                            Text(Round(Coalesce(Sum(colAnalystKpisGrid, TotalQuotedHrs), 0), 1), "#,##0.0", "pt-BR") & "h."
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(colAnalystKpisGrid)) As _idxAk,
                                With(
                                    { _akRow: Index(colAnalystKpisGrid, _idxAk.Value) },
                                    {
                                        RowOrder: _idxAk.Value,
                                        Badge: If(IsBlank(Trim(_akRow.Tier)), "ANALISTA", _akRow.Tier),
                                        Col1: _akRow.UserName,
                                        Col2: Text(_akRow.ActiveInEstCount) & " ativa(s) • " & Text(_akRow.DeliveredCount) & " entregue(s)",
                                        Col3: _akRow.AvgEstBizLabel,
                                        Col4: Text(_akRow.FirstTimeRightPct) & "% aprovação direta",
                                        Col5: Text(_akRow.GoCount) & " Go / " & Text(_akRow.NoGoCount) & " No-Go (" & Text(_akRow.WinRatePct) & "%)",
                                        Highlight: _akRow.ActiveInEstCount > 0 || _akRow.WinRatePct >= 50
                                    }
                                )
                            )
                        )
                    )
                ),
                _isDeliveryIntent,
                If(
                    !Coalesce(varCanAccessGovernanceAndDelivery, false),
                    Set(varNlqIntentTitle, "Acesso Restrito — Execução Pós-Go");
                    Set(varNlqHdrBadge, "PERFIL");
                    Set(varNlqHdr1, "ORIENTAÇÃO DE ACESSO");
                    Set(varNlqHdr2, "MÓDULO");
                    Set(varNlqHdr3, "ALÇADA REQUERIDA");
                    Set(varNlqHdr4, "STATUS");
                    Set(varNlqHdr5, "GOVERNANÇA");
                    Set(varNlqAnswer, "O acompanhamento executivo pós-Go dos projetos em desenvolvimento é restrito a PMs, Arquitetos, Especialistas, SDMs e Administradores.");
                    Clear(colNlqRows),
                    Set(varNlqIntentTitle, "Acompanhamento Executivo Pós-Go — Projetos em Desenvolvimento");
                    Set(varNlqHdrBadge, "FAROL");
                    Set(varNlqHdr1, "PROJETO • CLIENTE");
                    Set(varNlqHdr2, "STATUS DE EXECUÇÃO");
                    Set(varNlqHdr3, "AVANÇO PONDERADO");
                    Set(varNlqHdr4, "JANELA PREVISTA");
                    Set(varNlqHdr5, "TIME NOMINAL");
                    If(
                        CountRows(colGoProjectsDelivery) = 0,
                        Set(varNlqAnswer, "Não há projetos em Go ou em execução registrados na carteira ativa no momento.");
                        Clear(colNlqRows),
                        Set(
                            varNlqAnswer,
                            "Identifiquei " & Text(CountRows(colGoProjectsDelivery)) & " projeto(s) em execução pós-Go • Avanço médio ponderado: " &
                            Text(Round(Coalesce(Average(colGoProjectsDelivery, ExecWeightedPct), 0), 1), "0.0", "pt-BR") & "%."
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(colGoProjectsDelivery)) As _idxDv,
                                With(
                                    { _dvRow: Index(colGoProjectsDelivery, _idxDv.Value) },
                                    {
                                        RowOrder: _idxDv.Value,
                                        Badge: _dvRow.ExecRag,
                                        Col1: _dvRow.ProposalCode & " • " & _dvRow.ProjectName & " (" & _dvRow.ClientName & ")",
                                        Col2: _dvRow.ExecStatus,
                                        Col3: Text(Round(_dvRow.ExecWeightedPct, 1), "0.0", "pt-BR") & "% concluído",
                                        Col4: Text(_dvRow.ExecStartDate, "dd/mm/yyyy") & " → " & Text(_dvRow.ExecEndDate, "dd/mm/yyyy"),
                                        Col5: Text(_dvRow.AllocCount) & " alocado(s)",
                                        Highlight: _dvRow.ExecRag = "Vermelho" || _dvRow.ExecRag = "Amarelo"
                                    }
                                )
                            )
                        )
                    )
                ),
                _isSlaIntent,
                With(
                    {
                        _slaPort: Filter(colPortfolioLive, SlaStatus = "CRITICO" || SlaStatus = "ATENCAO")
                    },
                    Set(varNlqIntentTitle, "Monitoramento de SLA Comercial e Validade das Propostas");
                    Set(varNlqHdrBadge, "STATUS SLA");
                    Set(varNlqHdr1, "PROJETO • CLIENTE");
                    Set(varNlqHdr2, "ETAPA ATUAL");
                    Set(varNlqHdr3, "TEMPO NA ETAPA");
                    Set(varNlqHdr4, "HORAS MÉDIAS");
                    Set(varNlqHdr5, "INVESTIMENTO");
                    If(
                        CountRows(_slaPort) = 0,
                        Set(varNlqAnswer, "Nenhuma proposta encontra-se em alerta ou atraso de SLA comercial no momento.");
                        Clear(colNlqRows),
                        Set(
                            varNlqAnswer,
                            "Identifiquei " & CountRows(_slaPort) & " proposta(s) exigindo atenção de SLA ou proximidade de vencimento na carteira ativa."
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(_slaPort)) As _idxSla,
                                With(
                                    { _spSla: Index(_slaPort, _idxSla.Value) },
                                    {
                                        RowOrder: _idxSla.Value,
                                        Badge: _spSla.SlaLabel,
                                        Col1: _spSla.ProposalCode & " • " & _spSla.Name & " (" & _spSla.Client & ")",
                                        Col2: _spSla.Stage,
                                        Col3: Text(_spSla.DaysInStage) & "d • " & _spSla.OpenBizLabel,
                                        Col4: Text(_spSla.AverageHours, "0.0") & " h",
                                        Col5: If(varPrivacyMode, "R$ ••••••", "R$ " & Text(_spSla.EstimatedPrice, "#,##0.00", "pt-BR")),
                                        Highlight: _spSla.SlaStatus = "CRITICO"
                                    }
                                )
                            )
                        )
                    )
                ),
                _isCostIntent,
                If(
                    !varAuthIsAdmin,
                    Set(varNlqIntentTitle, "Acesso Restrito — Catálogo Corporativo de Tarifas (ARC / AD / PM)");
                    Set(varNlqHdrBadge, "PERFIL");
                    Set(varNlqHdr1, "ORIENTAÇÃO DE ACESSO");
                    Set(varNlqHdr2, "MÓDULO");
                    Set(varNlqHdr3, "ALÇADA REQUERIDA");
                    Set(varNlqHdr4, "STATUS");
                    Set(varNlqHdr5, "GOVERNANÇA");
                    Set(varNlqAnswer, "A consulta à tabela corporativa de tarifas ARC/AD/PM é restrita ao perfil Administrador.");
                    Clear(colNlqRows),
                    With(
                        {
                            _matchedProfs: Filter(
                                Sort(colGlobalProfiles, Order, SortOrder.Ascending),
                                With(
                                    {
                                        _normProfName: ${indentLines(stripAccentsFx("Name"), 40).trim()}
                                    },
                                    (Lower(Code) in _q) ||
                                    ("arquiteto" in _q && "arquiteto" in _normProfName) ||
                                    ("gerente" in _q && "gerente" in _normProfName) ||
                                    ("junior" in _q && "junior" in _normProfName) ||
                                    ("pleno" in _q && "pleno" in _normProfName) ||
                                    ("senior" in _q && "senior" in _normProfName) ||
                                    ("especialista" in _q && "especialista" in _normProfName) ||
                                    ("padrao" in _q && "padrao" in _normProfName)
                                )
                            )
                        },
                        With(
                            {
                                _useAllProfs: CountRows(_matchedProfs) = 0 || "tabela oficial" in _q || "arc/ad/pm" in _q
                            },
                            With(
                                {
                                    _finalProfs: If(_useAllProfs, Sort(colGlobalProfiles, Order, SortOrder.Ascending), _matchedProfs)
                                },
                                Set(varNlqIntentTitle, "Catálogo Oficial de Custos Semantix (ARC / AD / PM)");
                                Set(varNlqHdrBadge, "CÓDIGO");
                                Set(varNlqHdr1, "PERFIL PROFISSIONAL");
                                Set(varNlqHdr2, "TARIFA / HORA");
                                Set(varNlqHdr3, "JORNADA");
                                Set(varNlqHdr4, "CAPACIDADE");
                                Set(varNlqHdr5, "REFERÊNCIA MENSAL (168H)");
                                Set(
                                    varNlqAnswer,
                                    If(
                                        varPrivacyMode,
                                        "Modo Reunião ativo: tarifas horárias e custos dos " & CountRows(_finalProfs) & " perfis estão ocultos para apresentação.",
                                        _useAllProfs,
                                        "Catálogo vigente dos " & CountRows(_finalProfs) & " perfis profissionais Semantix (ARC05/06, AD02..05 e PM04..06).",
                                        "Encontrei " & CountRows(_finalProfs) & " perfil(is) profissional(is) oficial(is) correspondente(s) à sua consulta na tabela Semantix ARC/AD/PM."
                                    )
                                );
                                ClearCollect(
                                    colNlqRows,
                                    ForAll(
                                        _finalProfs As _gp,
                                        {
                                            RowOrder: _gp.Order,
                                            Badge: _gp.Code,
                                            Col1: _gp.Name,
                                            Col2: If(varPrivacyMode, "R$ ••••/h", "R$ " & Text(_gp.Rate, "#,##0.00", "pt-BR") & "/h"),
                                            Col3: Text(_gp.DailyHours) & "h / dia",
                                            Col4: "Paralelo " & Text(_gp.Capacity) & "x",
                                            Col5: If(varPrivacyMode, "R$ ••••••", "R$ " & Text(_gp.Rate * 168, "#,##0.00", "pt-BR")),
                                            Highlight: _gp.Code = "ARC06" || _gp.Code = "PM06"
                                        }
                                    )
                                )
                            )
                        )
                    )
                ),
                _isTrackingIntent,
                With(
                    {
                        _matchedTrkPort: Filter(
                            colPortfolioLive,
                            (!IsBlank(ProposalCode) && ProposalCode <> "S/C" && Lower(ProposalCode) in _q) ||
                            (!IsBlank(Client) && Client <> "-" && Len(Client) >= 3 && ${indentLines(stripAccentsFx("Client"), 28).trim()} in _q) ||
                            (!IsBlank(Name) && Len(Name) >= 5 && ${indentLines(stripAccentsFx("Name"), 28).trim()} in _q)
                        )
                    },
                    With(
                        {
                            _trkPort: If(CountRows(_matchedTrkPort) > 0, _matchedTrkPort, colPortfolioLive)
                        },
                        Set(varNlqIntentTitle, "Rastreabilidade de Elaboração: Responsável, Tempo em Aberto & Validação Técnica");
                        Set(varNlqHdrBadge, "PROPOSTA");
                        Set(varNlqHdr1, "PROJETO • CLIENTE");
                        Set(varNlqHdr2, "CRIADO POR (PM)");
                        Set(varNlqHdr3, "QUEM ESTIMOU / RESPONSÁVEL");
                        Set(varNlqHdr4, "TEMPO EM ABERTO (ÚTIL)");
                        Set(varNlqHdr5, "VALIDAÇÃO TÉCNICA / ETAPA");
                        If(
                            CountRows(_trkPort) = 0,
                            Set(varNlqAnswer, "Nenhum orçamento cadastrado atualmente na carteira corporativa.");
                            Clear(colNlqRows),
                            CountRows(_trkPort) = 1,
                            With(
                                { _oneTrk: First(_trkPort) },
                                Set(
                                    varNlqAnswer,
                                    "Orçamento " & _oneTrk.ProposalCode & " (" & _oneTrk.Name & "): criado por " &
                                    If(IsBlank(Trim(_oneTrk.CreatedByPm)), "Não informado", _oneTrk.CreatedByPm) &
                                    " • Responsável pela estimativa: " & If(IsBlank(Trim(_oneTrk.EstimatorName)), "Não atribuído", _oneTrk.EstimatorName) &
                                    " • Tempo em aberto: " & _oneTrk.OpenBizLabel &
                                    " • Validação técnica: " & If(IsBlank(Trim(_oneTrk.TechValidatedBy)), "Pendente", _oneTrk.TechValidatedBy) &
                                    " (" & _oneTrk.Stage & ")."
                                )
                            );
                            ClearCollect(
                                colNlqRows,
                                ForAll(
                                    Sequence(CountRows(_trkPort)) As _idxT1,
                                    With(
                                        { _tp1: Index(_trkPort, _idxT1.Value) },
                                        {
                                            RowOrder: _idxT1.Value,
                                            Badge: _tp1.ProposalCode,
                                            Col1: _tp1.Name & " (" & _tp1.Client & ")",
                                            Col2: If(IsBlank(Trim(_tp1.CreatedByPm)), "Não informado", _tp1.CreatedByPm),
                                            Col3: If(IsBlank(Trim(_tp1.EstimatorName)), "Não atribuído", _tp1.EstimatorName),
                                            Col4: _tp1.OpenBizLabel,
                                            Col5: If(IsBlank(Trim(_tp1.TechValidatedBy)), _tp1.Stage, _tp1.TechValidatedBy & " • " & _tp1.Stage),
                                            Highlight: true
                                        }
                                    )
                                )
                            ),
                            Set(
                                varNlqAnswer,
                                "Rastreabilidade de quem estimou, tempo útil em aberto até Go/No-Go e validação técnica para " & CountRows(_trkPort) & " orçamento(s) da carteira."
                            );
                            ClearCollect(
                                colNlqRows,
                                ForAll(
                                    Sequence(CountRows(_trkPort)) As _idxT,
                                    With(
                                        { _tp: Index(_trkPort, _idxT.Value) },
                                        {
                                            RowOrder: _idxT.Value,
                                            Badge: _tp.ProposalCode,
                                            Col1: _tp.Name & " (" & _tp.Client & ")",
                                            Col2: If(IsBlank(Trim(_tp.CreatedByPm)), "Não informado", _tp.CreatedByPm),
                                            Col3: If(IsBlank(Trim(_tp.EstimatorName)), "Não atribuído", _tp.EstimatorName),
                                            Col4: _tp.OpenBizLabel,
                                            Col5: If(IsBlank(Trim(_tp.TechValidatedBy)), _tp.Stage, _tp.TechValidatedBy & " • " & _tp.Stage),
                                            Highlight: _tp.Stage = "Em Validação Técnica" || _tp.Stage = "Go"
                                        }
                                    )
                                )
                            )
                        )
                    )
                ),
                _isRecipientIntent,
                With(
                    {
                        _matchedPort: Filter(
                            colPortfolioLive,
                            (!IsBlank(ProposalCode) && ProposalCode <> "S/C" && Lower(ProposalCode) in _q) ||
                            (!IsBlank(Client) && Client <> "-" && Len(Client) >= 3 && ${indentLines(stripAccentsFx("Client"), 28).trim()} in _q) ||
                            (!IsBlank(Name) && Len(Name) >= 5 && ${indentLines(stripAccentsFx("Name"), 28).trim()} in _q)
                        )
                    },
                    With(
                        {
                            _recPort: If(CountRows(_matchedPort) > 0, _matchedPort, colPortfolioLive)
                        },
                        Set(varNlqIntentTitle, "Governança de Envio: SDM, Destinatário no Cliente e Datas");
                        Set(varNlqHdrBadge, "PROPOSTA");
                        Set(varNlqHdr1, "PROJETO • CLIENTE");
                        Set(varNlqHdr2, "ETAPA ATUAL");
                        Set(varNlqHdr3, "SDM RESPONSÁVEL");
                        Set(varNlqHdr4, "QUEM RECEBEU NO CLIENTE");
                        Set(varNlqHdr5, "DATAS DE MARCO");
                        If(
                            CountRows(_recPort) = 0,
                            Set(varNlqAnswer, "Nenhum orçamento cadastrado atualmente na carteira corporativa.");
                            Clear(colNlqRows),
                            CountRows(_recPort) = 1,
                            With(
                                { _oneP: First(_recPort) },
                                Set(
                                    varNlqAnswer,
                                    "Proposta " & _oneP.ProposalCode & " (" & _oneP.Name & " — " & _oneP.Client & "): destinatário no cliente é " &
                                    If(IsBlank(Trim(_oneP.ClientRecipientName)) || _oneP.ClientRecipientName = "-", "Não informado", _oneP.ClientRecipientName) &
                                    If(!IsBlank(Trim(_oneP.ClientRecipientRole)), " (" & _oneP.ClientRecipientRole & ")", "") &
                                    If(!IsBlank(Trim(_oneP.ClientRecipientEmail)), " <" & _oneP.ClientRecipientEmail & ">", "") &
                                    " • SDM: " & If(IsBlank(Trim(_oneP.SdmName)) || _oneP.SdmName = "-", "Não informado", _oneP.SdmName) &
                                    " • Etapa: " & _oneP.Stage &
                                    " (Início: " & If(!IsBlank(Trim(_oneP.EstimationStartedAt)), _oneP.EstimationStartedAt, "—") &
                                    ", Envio Cliente: " & If(!IsBlank(Trim(_oneP.SentToClientAt)), _oneP.SentToClientAt, "pendente") & ")."
                                )
                            );
                            ClearCollect(
                                colNlqRows,
                                ForAll(
                                    Sequence(CountRows(_recPort)) As _idxR1,
                                    With(
                                        { _rp1: Index(_recPort, _idxR1.Value) },
                                        {
                                            RowOrder: _idxR1.Value,
                                            Badge: _rp1.ProposalCode,
                                            Col1: _rp1.Name & " (" & _rp1.Client & ")",
                                            Col2: _rp1.Stage,
                                            Col3: If(IsBlank(Trim(_rp1.SdmName)) || _rp1.SdmName = "-", "Não informado", _rp1.SdmName),
                                            Col4: If(IsBlank(Trim(_rp1.ClientRecipientName)) || _rp1.ClientRecipientName = "-", "Não informado", _rp1.ClientRecipientName & If(!IsBlank(Trim(_rp1.ClientRecipientRole)), " • " & _rp1.ClientRecipientRole, "")),
                                            Col5: If(!IsBlank(Trim(_rp1.SentToClientAt)), "Envio: " & _rp1.SentToClientAt, "Envio pendente"),
                                            Highlight: true
                                        }
                                    )
                                )
                            ),
                            Set(
                                varNlqAnswer,
                                "Relação completa de responsáveis SDM, destinatários no cliente e datas de envio dos " & CountRows(_recPort) & " orçamento(s) na carteira corporativa."
                            );
                            ClearCollect(
                                colNlqRows,
                                ForAll(
                                    Sequence(CountRows(_recPort)) As _idxR,
                                    With(
                                        { _rp: Index(_recPort, _idxR.Value) },
                                        {
                                            RowOrder: _idxR.Value,
                                            Badge: _rp.ProposalCode,
                                            Col1: _rp.Name & " (" & _rp.Client & ")",
                                            Col2: _rp.Stage,
                                            Col3: If(IsBlank(Trim(_rp.SdmName)) || _rp.SdmName = "-", "Não informado", _rp.SdmName),
                                            Col4: If(IsBlank(Trim(_rp.ClientRecipientName)) || _rp.ClientRecipientName = "-", "Não informado", _rp.ClientRecipientName & If(!IsBlank(Trim(_rp.ClientRecipientRole)), " • " & _rp.ClientRecipientRole, "")),
                                            Col5: If(!IsBlank(Trim(_rp.SentToClientAt)), "Envio: " & _rp.SentToClientAt, "Envio pendente"),
                                            Highlight: _rp.Stage = "Enviada ao Cliente" || _rp.Stage = "Go"
                                        }
                                    )
                                )
                            )
                        )
                    )
                ),
                _isReqIntent,
                Set(varNlqIntentTitle, "Análise de Requisitos (RQs) e Itens Fit-Gap do Orçamento Ativo");
                Set(varNlqHdrBadge, "CÓD. RQ");
                Set(varNlqHdr1, "REQUISITO FUNCIONAL");
                Set(varNlqHdr2, "ITENS FIT-GAP");
                Set(varNlqHdr3, "ESFORÇO DIRETO (MÉDIA)");
                Set(varNlqHdr4, "PARTICIPAÇÃO %");
                Set(varNlqHdr5, "PREÇO PROPORCIONAL");
                If(
                    CountRows(colProjReqs) = 0,
                    Set(
                        varNlqAnswer,
                        "O orçamento ativo '" & Coalesce(varProjName, "Sem nome") & "' ainda não possui requisitos funcionais cadastrados."
                    );
                    Clear(colNlqRows),
                    With(
                        {
                            _sortedReqs: Sort(colReqDirectSummary, Avg, SortOrder.Descending),
                            _topRq: First(Sort(colReqDirectSummary, Avg, SortOrder.Descending))
                        },
                        Set(
                            varNlqAnswer,
                            "No orçamento ativo '" & Coalesce(varProjName, "Orçamento") & "' (" & CountRows(colProjReqs) & " RQs • " & CountRows(colProjItems) & " itens Fit-Gap), o requisito de maior esforço direto é " &
                            _topRq.Code & " (" & _topRq.Title & ") com " & Text(Round(_topRq.Avg, 1), "0.0") & " h diretas. Total do projeto com derivadas e segurança: " &
                            Text(Coalesce(varAvgRoundedHours, 0), "0.0") & " h (" & If(varPrivacyMode, "valores ocultos", "R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")) & ")."
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(_sortedReqs)) As _idxRq,
                                With(
                                    { _rRow: Index(_sortedReqs, _idxRq.Value) },
                                    {
                                        RowOrder: _idxRq.Value,
                                        Badge: _rRow.Code,
                                        Col1: _rRow.Title,
                                        Col2: Text(CountRows(Filter(colProjItems, ReqId = _rRow.ReqId))) & " item(ns)",
                                        Col3: Text(Round(_rRow.Avg, 1), "0.0") & " h",
                                        Col4: Text(_rRow.SharePct, "0.0") & "%",
                                        Col5: If(varPrivacyMode, "R$ ••••••", "R$ " & Text((_rRow.SharePct / 100) * Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR")),
                                        Highlight: _idxRq.Value = 1
                                    }
                                )
                            )
                        )
                    )
                ),
                !IsBlank(_targetStage),
                With(
                    {
                        _stFiltered: Filter(colPortfolioLive, Stage = _targetStage)
                    },
                    Set(varNlqIntentTitle, "Filtro Semântico por Etapa Comercial: " & _targetStage);
                    Set(varNlqHdrBadge, "PROPOSTA");
                    Set(varNlqHdr1, "PROJETO / ORÇAMENTO");
                    Set(varNlqHdr2, "CLIENTE");
                    Set(varNlqHdr3, "DESTINATÁRIO NO CLIENTE");
                    Set(varNlqHdr4, "HORAS MÉDIAS");
                    Set(varNlqHdr5, "VALOR ESTIMADO");
                    If(
                        CountRows(_stFiltered) = 0,
                        Set(
                            varNlqAnswer,
                            "Nenhum orçamento encontrado atualmente na etapa '" & _targetStage & "' na carteira corporativa."
                        );
                        Clear(colNlqRows),
                        Set(
                            varNlqAnswer,
                            "Encontrei " & CountRows(_stFiltered) & " orçamento(s) na etapa '" & _targetStage & "', somando " &
                            Text(Coalesce(Sum(_stFiltered, AverageHours), 0), "0.0") & " h médias" &
                            If(varPrivacyMode, ".", " e R$ " & Text(Coalesce(Sum(_stFiltered, EstimatedPrice), 0), "#,##0.00", "pt-BR") & ".")
                        );
                        ClearCollect(
                            colNlqRows,
                            ForAll(
                                Sequence(CountRows(_stFiltered)) As _idxSt,
                                With(
                                    { _sp: Index(_stFiltered, _idxSt.Value) },
                                    {
                                        RowOrder: _idxSt.Value,
                                        Badge: _sp.ProposalCode,
                                        Col1: _sp.Name,
                                        Col2: _sp.Client,
                                        Col3: If(IsBlank(Trim(_sp.ClientRecipientName)) || _sp.ClientRecipientName = "-", "Não informado", _sp.ClientRecipientName),
                                        Col4: Text(_sp.AverageHours, "0.0") & " h",
                                        Col5: If(varPrivacyMode, "R$ ••••••", "R$ " & Text(_sp.EstimatedPrice, "#,##0.00", "pt-BR")),
                                        Highlight: _targetStage = "Go"
                                    }
                                )
                            )
                        )
                    )
                ),
                With(
                    {
                        _totC: CountRows(colPortfolioLive),
                        _totH: Coalesce(Sum(colPortfolioLive, AverageHours), 0),
                        _totV: Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0),
                        _waitC: CountRows(Filter(colPortfolioLive, Stage = "Enviada ao Cliente")),
                        _waitV: Coalesce(Sum(Filter(colPortfolioLive, Stage = "Enviada ao Cliente"), EstimatedPrice), 0),
                        _goC: CountRows(Filter(colPortfolioLive, Stage = "Go")),
                        _goV: Coalesce(Sum(Filter(colPortfolioLive, Stage = "Go"), EstimatedPrice), 0),
                        _noC: CountRows(Filter(colPortfolioLive, Stage = "No-Go"))
                    },
                    Set(varNlqIntentTitle, "Funil Executivo da Carteira");
                    Set(varNlqHdrBadge, "ETAPA");
                    Set(varNlqHdr1, "ETAPA COMERCIAL");
                    Set(varNlqHdr2, "ORÇAMENTOS");
                    Set(varNlqHdr3, "HORAS MÉDIAS");
                    Set(varNlqHdr4, "VALOR TOTAL (R$)");
                    Set(varNlqHdr5, "% CARTEIRA");
                    Set(
                        varNlqAnswer,
                        "Resumo da carteira corporativa: " & _totC & " orçamento(s) totalizando " & Text(_totH, "0.0") & " h" &
                        If(varPrivacyMode, "", " e R$ " & Text(_totV, "#,##0.00", "pt-BR")) &
                        " • Aguardando cliente: " & _waitC &
                        If(varPrivacyMode, "", " (R$ " & Text(_waitV, "#,##0.00", "pt-BR") & ")") &
                        " • Aprovados em Go: " & _goC &
                        " (conversão " & If(_goC + _noC > 0, Text(Round((_goC / (_goC + _noC)) * 100, 1), "0.0") & "%", "0,0%") & ")."
                    );
                    ClearCollect(
                        colNlqRows,
                        ForAll(
                            colFunnelStages As _fsNlq,
                            {
                                RowOrder: _fsNlq.StageOrder,
                                Badge: Text(_fsNlq.StageOrder) & "ª Etapa",
                                Col1: _fsNlq.Stage,
                                Col2: Text(_fsNlq.StageCount) & " orçamento(s)",
                                Col3: Text(_fsNlq.StageHours, "0.0") & " h",
                                Col4: If(varPrivacyMode, "R$ ••••••", "R$ " & Text(_fsNlq.StageValue, "#,##0.00", "pt-BR")),
                                Col5: Text(_fsNlq.SharePct, "0.0") & "%",
                                Highlight: _fsNlq.Stage = "Go" || _fsNlq.Stage = "Enviada ao Cliente"
                            }
                        )
                    )
                )
            )
        )
    )
)`;
}

function renderQuickChip(name, x, width, chipText, extraPropsYaml = "") {
    const chipSelectFx = `Set(varNlqQuery, "${chipText}");
Reset(s08_txtQuery);
${fxEvaluateNaturalQuery(`"${chipText}"`)}`;

    return `        ${name} As button:
            BorderColor: =If(varNlqQuery = "${chipText}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varNlqQuery = "${chipText}", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varNlqQuery = "${chipText}", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Semibold
            Height: =28
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", chipSelectFx, 12)}
            RadiusBottomLeft: =14
            RadiusBottomRight: =14
            RadiusTopLeft: =14
            RadiusTopRight: =14
            Size: =8
            Text: ="${chipText}"${extraPropsYaml ? "\n" + extraPropsYaml : ""}
            Width: =${width}
            X: =${x}
            Y: =70`;
}

function buildScrNaturalSearch() {
    const askButtonFx = `Set(varNlqQuery, s08_txtQuery.Text);
${fxEvaluateNaturalQuery("s08_txtQuery.Text")}`;

    const chipsYaml = [
        renderQuickChip("s08_chip1", 18, 152, "Resumo do funil"),
        renderQuickChip("s08_chip2", 178, 174, "Enviados ao cliente"),
        renderQuickChip("s08_chip3", 360, 224, "Quem recebeu cada proposta?"),
        renderQuickChip("s08_chip5", 592, 224, "Requisitos do orçamento ativo"),
        renderQuickChip("s08_chip6", 824, 216, "Em Validação Técnica"),
        renderQuickChip("s08_chip4", 1048, 260, "Tabela oficial de custos ARC/AD/PM", "            Visible: =varAuthIsAdmin && !varPrivacyMode")
    ].join("\n\n");

    const bodyYaml = `    s08_cntQueryCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =104
        Width: =1326
        X: =20
        Y: =96

        s08_lblQueryCap As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =9
            Text: ="Assistente de Consulta em Linguagem Natural"
            Width: =1290
            X: =18
            Y: =5

        s08_txtQuery As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varNlqQuery
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Ex.: Quem recebeu a proposta no cliente? | Quais projetos estão em No-Go? | Requisitos do orçamento ativo..."
            OnChange: =Set(varNlqQuery, Self.Text)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9.5
            Width: =1136
            X: =18
            Y: =28

        s08_btnAsk As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =36
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", askButtonFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9.5
            Text: ="Perguntar"
            Width: =142
            X: =1166
            Y: =28

${chipsYaml}

    s08_cntAnswerBanner As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 53, 253, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(246, 242, 255, 1)
        Height: =78
        Width: =1326
        X: =20
        Y: =208

        s08_rectAnsAccent As rectangle:
            Fill: =RGBA(127, 53, 253, 1)
            Height: =78
            Width: =6
            X: =0
            Y: =0

        s08_lblIntentTitle As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =9
            Text: =Coalesce(varNlqIntentTitle, "Resposta Semântica")
            Width: =1290
            X: =18
            Y: =5

        s08_lblAnswerText As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Semibold
            Height: =46
            Size: =9.2
            Text: =varNlqAnswer
            Width: =1290
            X: =18
            Y: =26

    s08_cntResultsCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =460
        Width: =1326
        X: =20
        Y: =294

        s08_rectResHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =40
            Width: =1326
            X: =0
            Y: =0

        s08_lblHdrBadge As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdrBadge
            Width: =124
            X: =16
            Y: =0

        s08_lblHdrCol1 As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdr1
            Width: =346
            X: =154
            Y: =0

        s08_lblHdrCol2 As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdr2
            Width: =184
            X: =512
            Y: =0

        s08_lblHdrCol3 As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdr3
            Width: =208
            X: =708
            Y: =0

        s08_lblHdrCol4 As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdr4
            Width: =216
            X: =928
            Y: =0

        s08_lblHdrCol5 As label:
            Align: =Align.Right
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =40
            Size: =8
            Text: =varNlqHdr5
            Width: =152
            X: =1156
            Y: =0

        s08_lblEmptyResults As label:
            Align: =Align.Center
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =56
            Size: =9.5
            Text: =Coalesce(varNlqAnswer, "Nenhum registro retornado para esta consulta.")
            Visible: =CountRows(colNlqRows) = 0
            Width: =1000
            X: =163
            Y: =196

        s08_galNlqResults As gallery.galleryVertical:
            Height: =402
            Items: =colNlqRows
            Layout: =Layout.Vertical
            TemplateFill: =If(ThisItem.Highlight, RGBA(246, 241, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =48
            Visible: =CountRows(colNlqRows) > 0
            Width: =1326
            X: =0
            Y: =40

            s08_rectResRowSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =1326
                X: =0
                Y: =47

            s08_btnRowBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =If(ThisItem.Highlight, RGBA(127, 53, 253, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =26
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =7.8
                Text: =ThisItem.Badge
                Width: =120
                X: =16
                Y: =11

            s08_lblRowCol1 As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.8
                Text: =ThisItem.Col1
                Width: =346
                X: =154
                Y: =6

            s08_lblRowCol2 As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
                Text: =ThisItem.Col2
                Width: =184
                X: =512
                Y: =6

            s08_lblRowCol3 As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Normal
                Height: =36
                Size: =8.5
                Text: =ThisItem.Col3
                Width: =208
                X: =708
                Y: =6

            s08_lblRowCol4 As label:
                Color: =RGBA(58, 46, 86, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =8.5
                Text: =ThisItem.Col4
                Width: =216
                X: =928
                Y: =6

            s08_lblRowCol5 As label:
                Align: =Align.Right
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.8
                Text: =ThisItem.Col5
                Width: =152
                X: =1156
                Y: =6`;

    const extraOnVisibleFx = `If(
    CountRows(colPortfolioLive) = 0 && IfError(CountRows(Projetos) > 0, false),
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)},
    ${indentLines(stripSemi(fxRefreshFunnelSummary()), 4)}
);
If(
    Coalesce(varCanAccessGovernanceAndDelivery, false) && CountRows(colCapacityMonthlyGrid) = 0,
    ${indentLines(stripSemi(fxRefreshCapacityAndKpis()), 4).trimStart()}
);
${fxEvaluateNaturalQuery('If(IsBlank(Trim(varNlqQuery)), "Resumo do funil", varNlqQuery)')}`;

    return renderHubShell("s08", "SEARCH", {
        screenName: "ScrNaturalSearch",
        extraResetFx: "Reset(s08_txtQuery)",
        extraOnVisibleFx,
        bodyYaml
    });
}

module.exports = {
    buildScrNaturalSearch
};
