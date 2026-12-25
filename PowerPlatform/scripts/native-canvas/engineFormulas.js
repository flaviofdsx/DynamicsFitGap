"use strict";

/**
 * Motor Power Fx Nativo de Sessão, Sincronização Dataverse e Cálculo Fit-Gap Semantix.
 *
 * Regras críticas garantidas (PowerFxV1 + PowerFx.Dataverse):
 * - ZERO cópia de registros preguiçosos do Dataverse (ErrCopyDisallowedOnLazyRecord):
 *   nenhum registro bruto Dataverse é atribuído a Set(...), With({ rec: LookUp(...) }) ou campo de coleção;
 *   todas as variáveis de referência usam GUID tipado (varCurrentProjectId, varSelectedReqId, varEditingItemId,
 *   varEditingItemPrevReqId) e todas as coleções projetam exclusivamente campos escalares via ForAll(..., { ... }).
 * - App.OnStart 100% estático (ZERO chamadas a tabelas Dataverse), declarando variáveis tipadas e esquemas escalares
 *   de todas as coleções em memória; sincronização inicial Dataverse executada em ScrPortfolio.OnVisible.
 * - ZERO Set()/Clear()/ClearCollect()/Collect() dentro de ForAll().
 * - Leitura ParseJSON dual-case (PascalCase & camelCase) testando !IsBlank(...) ANTES de Value(...).
 * - Preservação integral (round-trip sem perdas) de atos_detalhesproposta.
 * - Horas intermediárias sem arredondamento prematuro em colProjItems, colReqDirectSummary e colCalcMatrix;
 *   arredondamento 0,5h apenas no total do cenário e Round(..., 2) apenas na exibição/persistência Dataverse.
 */

const {
    OFFICIAL_PROFILES,
    PLATFORMS,
    CATEGORIES,
    STAGE_FILTERS,
    DEFAULT_ACTIVITIES,
    DEFAULT_COMPLEXITY_RATES,
    BLANK_GUID_FX,
    BLANK_NUMBER_FX,
    BLANK_DATE_FX,
    indentLines
} = require("./constants");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function fxRefreshMasterCatalogs() {
    return `If(
    CountRows('Taxas de Complexidade') > 0,
    ClearCollect(
        colEffectiveRates,
        ForAll(
            'Taxas de Complexidade' As _tc,
            {
                Category: Coalesce(_tc.Categoria, "Desenvolvimento"),
                Complexity: Coalesce(_tc.Complexidade, "Média"),
                Opt: If(!IsBlank(_tc.'Horas Otimistas'), Value(_tc.'Horas Otimistas'), 0),
                Pess: If(!IsBlank(_tc.'Horas Pessimistas'), Value(_tc.'Horas Pessimistas'), 0)
            }
        )
    ),
    ClearCollect(colEffectiveRates, colDefaultComplexityRates)
);
With(
    {
        _dvProfsScalar: ForAll(
            'Perfis Profissionais' As _dp,
            {
                ProfName: Coalesce(_dp.'Nome do perfil', ""),
                SaleVal: If(!IsBlank(_dp.'Valor de venda por hora'), Value(_dp.'Valor de venda por hora'), 0),
                CostVal: If(!IsBlank(_dp.'Custo por hora'), Value(_dp.'Custo por hora'), 0),
                CapVal: If(!IsBlank(_dp.'Capacidade paralela'), Value(_dp.'Capacidade paralela'), 0),
                DayVal: If(!IsBlank(_dp.'Horas produtivas por dia'), Value(_dp.'Horas produtivas por dia'), 0)
            }
        )
    },
    ClearCollect(
        colMasterProfiles,
        ForAll(
            colOfficialProfiles As _op,
            With(
                {
                    _dvMatch: LookUp(_dvProfsScalar, Lower(Trim(ProfName)) = Lower(Trim(_op.Name)))
                },
                {
                    Order: _op.Order,
                    Code: _op.Code,
                    Name: _op.Name,
                    Rate: If(
                        !IsBlank(_dvMatch) && _dvMatch.SaleVal > 0,
                        _dvMatch.SaleVal,
                        !IsBlank(_dvMatch) && _dvMatch.CostVal > 0,
                        _dvMatch.CostVal,
                        _op.Rate
                    ),
                    Capacity: If(!IsBlank(_dvMatch) && _dvMatch.CapVal > 0, _dvMatch.CapVal, 1),
                    DailyHours: If(!IsBlank(_dvMatch) && _dvMatch.DayVal > 0, _dvMatch.DayVal, 8)
                }
            )
        )
    );
    With(
        {
            _extraProfs: Filter(
                _dvProfsScalar,
                !IsBlank(Trim(ProfName)) &&
                IsBlank(LookUp(colOfficialProfiles, Lower(Trim(Name)) = Lower(Trim(ProfName))))
            )
        },
        If(
            CountRows(_extraProfs) > 0,
            Collect(
                colMasterProfiles,
                ForAll(
                    Sequence(CountRows(_extraProfs)) As _exIdx,
                    With(
                        {
                            _ep: Index(_extraProfs, _exIdx.Value)
                        },
                        {
                            Order: CountRows(colOfficialProfiles) + _exIdx.Value,
                            Code: "CUSTOM",
                            Name: _ep.ProfName,
                            Rate: If(_ep.SaleVal > 0, _ep.SaleVal, _ep.CostVal > 0, _ep.CostVal, 115.68),
                            Capacity: If(_ep.CapVal > 0, _ep.CapVal, 1),
                            DailyHours: If(_ep.DayVal > 0, _ep.DayVal, 8)
                        }
                    )
                )
            )
        )
    )
);
ClearCollect(colEffectiveProfiles, colMasterProfiles);
ClearCollect(colGlobalProfiles, colMasterProfiles);`;
}

function fxRefreshFunnelSummary() {
    return `With(
    {
        _totPortCnt: CountRows(colPortfolioLive),
        _totPortVal: Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0)
    },
    ClearCollect(
        colFunnelStages,
        ForAll(
            Table(
                { StageOrder: 1, Stage: "Em Estimativa" },
                { StageOrder: 2, Stage: "Em Revisão SDM" },
                { StageOrder: 3, Stage: "Enviada ao Cliente" },
                { StageOrder: 4, Stage: "Go" },
                { StageOrder: 5, Stage: "No-Go" }
            ) As _fs,
            With(
                {
                    _stCnt: CountRows(Filter(colPortfolioLive, Stage = _fs.Stage)),
                    _stHrs: Round(Coalesce(Sum(Filter(colPortfolioLive, Stage = _fs.Stage), AverageHours), 0), 1),
                    _stVal: Round(Coalesce(Sum(Filter(colPortfolioLive, Stage = _fs.Stage), EstimatedPrice), 0), 2)
                },
                {
                    StageOrder: _fs.StageOrder,
                    Stage: _fs.Stage,
                    StageCount: _stCnt,
                    StageHours: _stHrs,
                    StageValue: _stVal,
                    SharePct: If(
                        _totPortVal > 0,
                        Round((_stVal / _totPortVal) * 100, 1),
                        _totPortCnt > 0,
                        Round((_stCnt / _totPortCnt) * 100, 1),
                        0
                    )
                }
            )
        )
    );
    Set(varFunnelMaxStageValue, Max(1, Coalesce(Max(colFunnelStages, StageValue), 0)))
);`;
}

function fxReloadProjectReqs() {
    return `ClearCollect(
    colProjReqs,
    ForAll(
        Filter(Requisitos, Projeto.Projeto = varCurrentProjectId) As _r,
        {
            Requisito: _r.Requisito,
            ReqId: _r.Requisito,
            'Código RQ': Coalesce(_r.'Código RQ', "RQ-01"),
            Título: Coalesce(_r.Título, ""),
            Descrição: Coalesce(_r.Descrição, ""),
            Ordem: If(!IsBlank(_r.Ordem), Value(_r.Ordem), 1)
        }
    )
);`;
}

function fxReloadProjectItemsRaw() {
    return `ClearCollect(
    colProjItemsRaw,
    Filter(
        ForAll(
            'FitGap Items' As _fi,
            {
                ItemId: _fi.'FitGap Item (atos_fitgapitemid)',
                ReqId: _fi.Requisito.Requisito,
                Title: Coalesce(_fi.'FitGap Item (atos_fitgapitem)', _fi.Descrição, "Item Fit-Gap"),
                Description: Coalesce(_fi.Descrição, _fi.'FitGap Item (atos_fitgapitem)', ""),
                Platform: Coalesce(_fi.'Plataforma ou recurso', "Dynamics 365 Sales"),
                Category: Coalesce(_fi.Categoria, "Desenvolvimento"),
                Complexity: Coalesce(_fi.Complexidade, "Média"),
                MeasuredOpt: If(!IsBlank(_fi.'Horas otimistas medidas'), Value(_fi.'Horas otimistas medidas'), 0),
                HasMeasuredOpt: !IsBlank(_fi.'Horas otimistas medidas') && Value(_fi.'Horas otimistas medidas') > 0,
                MeasuredPess: If(!IsBlank(_fi.'Horas pessimistas medidas'), Value(_fi.'Horas pessimistas medidas'), 0),
                HasMeasuredPess: !IsBlank(_fi.'Horas pessimistas medidas') && Value(_fi.'Horas pessimistas medidas') > 0
            }
        ),
        ReqId in ForAll(colProjReqs As _rqIdRef, _rqIdRef.ReqId)
    )
);`;
}

function fxReloadProjectEstimates() {
    return `ClearCollect(
    colProjEstimates,
    Filter(
        ForAll(
            'Estimativas de Atividade' As _ea,
            {
                'Estimativa de Atividade': _ea.'Estimativa de Atividade',
                EstimateId: _ea.'Estimativa de Atividade',
                ReqId: _ea.Requisito.Requisito,
                'Código RQ': Coalesce(_ea.'Código RQ', ""),
                Ordem: If(!IsBlank(_ea.Ordem), Value(_ea.Ordem), 1),
                'Nome da atividade': Coalesce(_ea.'Nome da atividade', ""),
                'Tipo de atividade': Coalesce(_ea.'Tipo de atividade', ""),
                'Esforço otimista (h)': If(!IsBlank(_ea.'Esforço otimista (h)'), Value(_ea.'Esforço otimista (h)'), 0),
                'Esforço provável (h)': If(!IsBlank(_ea.'Esforço provável (h)'), Value(_ea.'Esforço provável (h)'), 0),
                'Esforço pessimista (h)': If(!IsBlank(_ea.'Esforço pessimista (h)'), Value(_ea.'Esforço pessimista (h)'), 0),
                'Horas ajustadas': If(!IsBlank(_ea.'Horas ajustadas'), Value(_ea.'Horas ajustadas'), ${BLANK_NUMBER_FX}),
                HasAdjustedHours: !IsBlank(_ea.'Horas ajustadas'),
                AdjustedHoursVal: If(!IsBlank(_ea.'Horas ajustadas'), Value(_ea.'Horas ajustadas'), 0),
                ProfileId: _ea.'Perfil Profissional'.'Perfil Profissional',
                ProfileName: Coalesce(_ea.'Perfil Profissional'.'Nome do perfil', ""),
                ProfileSaleRate: If(!IsBlank(_ea.'Perfil Profissional') && !IsBlank(_ea.'Perfil Profissional'.'Valor de venda por hora'), Value(_ea.'Perfil Profissional'.'Valor de venda por hora'), 0),
                ProfileCostRate: If(!IsBlank(_ea.'Perfil Profissional') && !IsBlank(_ea.'Perfil Profissional'.'Custo por hora'), Value(_ea.'Perfil Profissional'.'Custo por hora'), 0)
            }
        ),
        ReqId in ForAll(colProjReqs As _rqEstRef, _rqEstRef.ReqId)
    )
);`;
}

function fxReloadProjectHolidays() {
    return `ClearCollect(
    colProjHolidays,
    Filter(
        ForAll(
            Feriados As _hol,
            {
                HolidayId: _hol.Feriado,
                'Nome do feriado': Coalesce(_hol.'Nome do feriado', "Feriado"),
                'Data do feriado': If(
                    !IsBlank(_hol.'Data do feriado'),
                    Date(Year(_hol.'Data do feriado'), Month(_hol.'Data do feriado'), Day(_hol.'Data do feriado')),
                    ${BLANK_DATE_FX}
                ),
                ProjectRefId: _hol.'Projeto (vazio = global)'.Projeto,
                IsGlobal: IsBlank(_hol.'Projeto (vazio = global)')
            }
        ),
        IsGlobal || (!IsBlank(varCurrentProjectId) && ProjectRefId = varCurrentProjectId)
    )
);`;
}

function fxReloadProjectSchedule() {
    return `Set(
    varScheduleStartDate,
    Coalesce(varProjectStartDate, Today())
);
ClearCollect(
    colProjSchedule,
    SortByColumns(
        ForAll(
            Filter(
                ForAll(
                    'Item de Cronogramas' As _sc,
                    {
                        ScheduleId: Text(_sc.'Item de Cronograma'),
                        EstimateId: _sc.'Estimativa de Atividade'.'Estimativa de Atividade',
                        LineIdentifier: Coalesce(_sc.'Identificador da Linha', ""),
                        Ordem: If(!IsBlank(_sc.Ordem), Value(_sc.Ordem), 1),
                        HoursVal: If(!IsBlank(_sc.'Esforço (Horas)'), Value(_sc.'Esforço (Horas)'), 0),
                        HasHours: !IsBlank(_sc.'Esforço (Horas)'),
                        ParallelGroup: If(!IsBlank(_sc.'Grupo de Paralelismo'), Value(_sc.'Grupo de Paralelismo'), 1),
                        StartDateRaw: If(
                            !IsBlank(_sc.'Data de Início'),
                            Date(Year(_sc.'Data de Início'), Month(_sc.'Data de Início'), Day(_sc.'Data de Início')),
                            ${BLANK_DATE_FX}
                        ),
                        EndDateRaw: If(
                            !IsBlank(_sc.'Data de Término'),
                            Date(Year(_sc.'Data de Término'), Month(_sc.'Data de Término'), Day(_sc.'Data de Término')),
                            ${BLANK_DATE_FX}
                        )
                    }
                ),
                EstimateId in ForAll(colProjEstimates As _estIdRef, _estIdRef.EstimateId) && StartsWith(LineIdentifier, "FITGAP|")
            ) As _sr,
            With(
                {
                    _estMatch: LookUp(colProjEstimates, EstimateId = _sr.EstimateId)
                },
                With(
                    {
                        _rqMatch: LookUp(colProjReqs, !IsBlank(_estMatch) && ReqId = _estMatch.ReqId),
                        _sDate: Coalesce(_sr.StartDateRaw, varScheduleStartDate),
                        _eDateRaw: Coalesce(_sr.EndDateRaw, _sr.StartDateRaw, varScheduleStartDate)
                    },
                    {
                        ScheduleId: _sr.ScheduleId,
                        LineIdentifier: _sr.LineIdentifier,
                        ReqCode: Coalesce(
                            If(!IsBlank(Trim(_estMatch.'Código RQ')), _estMatch.'Código RQ', Blank()),
                            If(!IsBlank(Trim(_rqMatch.'Código RQ')), _rqMatch.'Código RQ', Blank()),
                            "RQ-01"
                        ),
                        ReqTitle: Coalesce(_rqMatch.Título, ""),
                        ReqOrder: If(!IsBlank(_rqMatch), _rqMatch.Ordem, 1),
                        ActivityOrder: Coalesce(_sr.Ordem, _estMatch.Ordem, 1),
                        ActivityName: If(!IsBlank(Trim(_estMatch.'Nome da atividade')), _estMatch.'Nome da atividade', "Atividade"),
                        ProfileName: If(!IsBlank(Trim(_estMatch.ProfileName)), _estMatch.ProfileName, "Senior AD04"),
                        Hours: If(
                            _sr.HasHours,
                            _sr.HoursVal,
                            !IsBlank(_estMatch) && _estMatch.HasAdjustedHours,
                            _estMatch.AdjustedHoursVal,
                            !IsBlank(_estMatch),
                            _estMatch.'Esforço provável (h)',
                            0
                        ),
                        ParallelGroup: _sr.ParallelGroup,
                        StartDate: _sDate,
                        EndDate: If(_eDateRaw < _sDate, _sDate, _eDateRaw)
                    }
                )
            )
        ),
        "StartDate",
        SortOrder.Ascending,
        "ReqOrder",
        SortOrder.Ascending,
        "ActivityOrder",
        SortOrder.Ascending
    )
);
If(
    CountRows(colProjSchedule) > 0,
    Set(varSchedMinDate, Coalesce(First(Sort(colProjSchedule, StartDate, SortOrder.Ascending)).StartDate, varScheduleStartDate));
    Set(varSchedMaxDate, Coalesce(First(Sort(colProjSchedule, EndDate, SortOrder.Descending)).EndDate, varScheduleStartDate));
    Set(varSchedSpanDays, Max(1, DateDiff(varSchedMinDate, varSchedMaxDate, TimeUnit.Days) + 1)),
    Set(varSchedMinDate, varScheduleStartDate);
    Set(varSchedMaxDate, varScheduleStartDate);
    Set(varSchedSpanDays, 1)
);`;
}

function fxBuildPortfolioLive() {
    return `ClearCollect(
    colPortfolioLive,
    ForAll(
        Filter(Projetos, !IsBlank(Projeto)) As _p,
        With(
            {
                _rawCfg: Coalesce(_p.'Configurações da proposta', "{}"),
                mVal: If(!IsBlank(_p.'Margem (%)'), Value(_p.'Margem (%)'), 35),
                sVal: If(!IsBlank(_p.'Coeficiente de segurança (%)'), Value(_p.'Coeficiente de segurança (%)'), 40),
                tVal: If(!IsBlank(_p.'Impostos (%)'), Value(_p.'Impostos (%)'), 11.05),
                aVal: If(!IsBlank(_p.'Adicional (%)'), Value(_p.'Adicional (%)'), 5)
            },
            With(
                {
                    _cfg: IfError(ParseJSON(_rawCfg), ParseJSON("{}"))
                },
                {
                    ProjectId: _p.Projeto,
                    ProposalCode: IfError(
                        If(
                            !IsBlank(Coalesce(Text(_cfg.ProposalCode), Text(_cfg.code))),
                            Coalesce(Text(_cfg.ProposalCode), Text(_cfg.code)),
                            "S/C"
                        ),
                        "S/C"
                    ),
                    Name: Coalesce(_p.'Nome do projeto', "(Sem nome)"),
                    Client: Coalesce(_p.Cliente, "-"),
                    StartDate: If(
                        !IsBlank(_p.'Data de início'),
                        Date(Year(_p.'Data de início'), Month(_p.'Data de início'), Day(_p.'Data de início')),
                        ${BLANK_DATE_FX}
                    ),
                    Stage: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.Stage),
                            Text(_cfg.Lifecycle.stage),
                            Text(_cfg.lifecycle.Stage),
                            Text(_cfg.lifecycle.stage),
                            "Em Estimativa"
                        ),
                        "Em Estimativa"
                    ),
                    SdmName: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SdmName),
                            Text(_cfg.Lifecycle.sdmName),
                            Text(_cfg.lifecycle.SdmName),
                            Text(_cfg.lifecycle.sdmName),
                            "-"
                        ),
                        "-"
                    ),
                    ClientRecipientName: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientName),
                            Text(_cfg.Lifecycle.clientRecipientName),
                            Text(_cfg.lifecycle.ClientRecipientName),
                            Text(_cfg.lifecycle.clientRecipientName),
                            "-"
                        ),
                        "-"
                    ),
                    ClientRecipientRole: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientRole),
                            Text(_cfg.Lifecycle.clientRecipientRole),
                            Text(_cfg.lifecycle.ClientRecipientRole),
                            Text(_cfg.lifecycle.clientRecipientRole),
                            ""
                        ),
                        ""
                    ),
                    ClientRecipientEmail: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientEmail),
                            Text(_cfg.Lifecycle.clientRecipientEmail),
                            Text(_cfg.lifecycle.ClientRecipientEmail),
                            Text(_cfg.lifecycle.clientRecipientEmail),
                            ""
                        ),
                        ""
                    ),
                    EstimationStartedAt: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.EstimationStartedAt),
                            Text(_cfg.Lifecycle.estimationStartedAt),
                            Text(_cfg.lifecycle.EstimationStartedAt),
                            Text(_cfg.lifecycle.estimationStartedAt),
                            If(!IsBlank(_p.'Data de início'), Text(_p.'Data de início', "yyyy-mm-dd"), "")
                        ),
                        ""
                    ),
                    SentToSdmAt: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SentToSdmAt),
                            Text(_cfg.Lifecycle.sentToSdmAt),
                            Text(_cfg.lifecycle.SentToSdmAt),
                            Text(_cfg.lifecycle.sentToSdmAt),
                            ""
                        ),
                        ""
                    ),
                    SentToClientAt: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SentToClientAt),
                            Text(_cfg.Lifecycle.sentToClientAt),
                            Text(_cfg.lifecycle.SentToClientAt),
                            Text(_cfg.lifecycle.sentToClientAt),
                            ""
                        ),
                        ""
                    ),
                    DecisionAt: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.DecisionAt),
                            Text(_cfg.Lifecycle.decisionAt),
                            Text(_cfg.lifecycle.DecisionAt),
                            Text(_cfg.lifecycle.decisionAt),
                            ""
                        ),
                        ""
                    ),
                    DecisionNotes: IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.DecisionNotes),
                            Text(_cfg.Lifecycle.decisionNotes),
                            Text(_cfg.lifecycle.DecisionNotes),
                            Text(_cfg.lifecycle.decisionNotes),
                            ""
                        ),
                        ""
                    ),
                    MarginPct: Round(If(Abs(mVal) > 1, mVal, mVal * 100), 2),
                    SafetyPct: Round(If(Abs(sVal) > 1, sVal, sVal * 100), 2),
                    TaxPct: Round(If(Abs(tVal) > 1, tVal, tVal * 100), 4),
                    AdditionalPct: Round(If(Abs(aVal) > 1, aVal, aVal * 100), 2),
                    AverageHours: IfError(
                        If(
                            !IsBlank(_cfg.CachedSummary.AverageHours),
                            Value(_cfg.CachedSummary.AverageHours),
                            !IsBlank(_cfg.cachedSummary.averageHours),
                            Value(_cfg.cachedSummary.averageHours),
                            0
                        ),
                        0
                    ),
                    EstimatedPrice: IfError(
                        If(
                            !IsBlank(_cfg.CachedSummary.EstimatedPrice),
                            Value(_cfg.CachedSummary.EstimatedPrice),
                            !IsBlank(_cfg.cachedSummary.estimatedPrice),
                            Value(_cfg.cachedSummary.estimatedPrice),
                            0
                        ),
                        0
                    )
                }
            )
        )
    )
);
${fxRefreshFunnelSummary()}`;
}

function fxRecalculateMemory() {
    return `ClearCollect(
    colProjItems,
    ForAll(
        Sequence(CountRows(colProjItemsRaw)) As _idx,
        With(
            {
                _it: Index(colProjItemsRaw, _idx.Value)
            },
            With(
                {
                    _rqRec: LookUp(colProjReqs, ReqId = _it.ReqId),
                    _cat: Coalesce(_it.Category, "Desenvolvimento"),
                    _comp: Coalesce(_it.Complexity, "Média")
                },
                With(
                    {
                        _rt: Coalesce(
                            LookUp(
                                colEffectiveRates,
                                Lower(Trim(Category)) = Lower(Trim(_cat)) && Lower(Trim(Complexity)) = Lower(Trim(_comp))
                            ),
                            LookUp(colEffectiveRates, Lower(Trim(Category)) = Lower(Trim(_cat))),
                            First(colEffectiveRates)
                        )
                    },
                    With(
                        {
                            _stdO: Coalesce(_rt.Opt, 0),
                            _stdP: Coalesce(_rt.Pess, 0)
                        },
                        With(
                            {
                                _calcO: If(_it.HasMeasuredOpt, (_stdO + _it.MeasuredOpt) / 2, _stdO),
                                _calcP: If(_it.HasMeasuredPess, (_stdP + _it.MeasuredPess) / 2, _stdP),
                                _catLow: Lower(Trim(_cat))
                            },
                            {
                                RowKey: "ITEM-" & Text(_idx.Value) & "-" & Text(_it.ReqId),
                                ItemId: _it.ItemId,
                                ReqId: _it.ReqId,
                                ReqCode: Coalesce(_rqRec.'Código RQ', "RQ-01"),
                                ReqTitle: Coalesce(_rqRec.Título, ""),
                                Title: Coalesce(_it.Title, "Item Fit-Gap"),
                                Description: Coalesce(_it.Description, _it.Title, ""),
                                Platform: Coalesce(_it.Platform, "Dynamics 365 Sales"),
                                Category: _cat,
                                Complexity: _comp,
                                MeasuredOpt: _it.MeasuredOpt,
                                MeasuredPess: _it.MeasuredPess,
                                Opt: _calcO,
                                Avg: (_calcO + _calcP) / 2,
                                Pess: _calcP,
                                Bucket: If(
                                    _catLow = "desenvolvimento",
                                    "DEV",
                                    _catLow = "instalação / manutenção" || _catLow = "instalacao / manutencao" || _catLow = "instalação" || _catLow = "instalacao",
                                    "INST",
                                    "FUNC"
                                )
                            }
                        )
                    )
                )
            )
        )
    )
);
Set(varTotalDirectAvgHours, Coalesce(Sum(colProjItems, Avg), 0));
ClearCollect(
    colReqDirectSummary,
    ForAll(
        colProjReqs As _rq,
        With(
            {
                _fO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "FUNC"), Opt), 0),
                _fP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "FUNC"), Pess), 0),
                _dO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "DEV"), Opt), 0),
                _dP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "DEV"), Pess), 0),
                _iO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "INST"), Opt), 0),
                _iP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.ReqId && Bucket = "INST"), Pess), 0),
                _cnt: CountRows(Filter(colProjItems, ReqId = _rq.ReqId))
            },
            With(
                {
                    _totO: _fO + _dO + _iO,
                    _totP: _fP + _dP + _iP,
                    _totM: (_fO + _dO + _iO + _fP + _dP + _iP) / 2
                },
                {
                    ReqId: _rq.ReqId,
                    Order: Coalesce(_rq.Ordem, 1),
                    Code: Coalesce(_rq.'Código RQ', "RQ-01"),
                    Title: Coalesce(_rq.Título, "(Sem título)"),
                    FuncO: _fO,
                    FuncP: _fP,
                    DevO: _dO,
                    DevP: _dP,
                    InstO: _iO,
                    InstP: _iP,
                    Opt: _totO,
                    Avg: _totM,
                    Pess: _totP,
                    ItemCount: _cnt,
                    SharePct: If(varTotalDirectAvgHours > 0, Round((_totM / varTotalDirectAvgHours) * 100, 1), 0)
                }
            )
        )
    )
);
ClearCollect(
    colCalcMatrix,
    If(
        CountRows(colReqDirectSummary) > 0 && CountRows(colActivityDefs) > 0,
        ForAll(
            Sequence(CountRows(colReqDirectSummary) * CountRows(colActivityDefs)) As _cellIdx,
            With(
                {
                    _rqSum: Index(
                        colReqDirectSummary,
                        Mod(_cellIdx.Value - 1, CountRows(colReqDirectSummary)) + 1
                    ),
                    _act: Index(
                        colActivityDefs,
                        RoundDown((_cellIdx.Value - 1) / CountRows(colReqDirectSummary), 0) + 1
                    )
                },
                With(
                    {
                        _est: LookUp(
                            colProjEstimates,
                            ReqId = _rqSum.ReqId && Lower(Trim('Nome da atividade')) = Lower(Trim(_act.Name))
                        ),
                        _savedAsg: LookUp(
                            colSavedAssignments,
                            Lower(Trim(RequirementCode)) = Lower(Trim(_rqSum.Code)) && Lower(Trim(ActivityName)) = Lower(Trim(_act.Name))
                        ),
                        _rawO: If(
                            _act.Kind = "FUNC",
                            _rqSum.FuncO,
                            _act.Kind = "DEV",
                            _rqSum.DevO,
                            _act.Kind = "INST",
                            _rqSum.InstO,
                            (_rqSum.FuncO + _rqSum.DevO) * _act.Coeff
                        ),
                        _rawP: If(
                            _act.Kind = "FUNC",
                            _rqSum.FuncP,
                            _act.Kind = "DEV",
                            _rqSum.DevP,
                            _act.Kind = "INST",
                            _rqSum.InstP,
                            (_rqSum.FuncP + _rqSum.DevP) * _act.Coeff
                        )
                    },
                    With(
                        {
                            _rawM: (_rawO + _rawP) / 2,
                            _hasEstAdj: !IsBlank(_est) && _est.HasAdjustedHours,
                            _hasSavedAdj: IsBlank(_est) && !IsBlank(_savedAsg) && _savedAsg.HasOverride,
                            _dvProfName: If(!IsBlank(_est), _est.ProfileName, ""),
                            _dvProfSale: If(!IsBlank(_est), _est.ProfileSaleRate, 0),
                            _dvProfCost: If(!IsBlank(_est), _est.ProfileCostRate, 0)
                        },
                        With(
                            {
                                _hasAdj: _hasEstAdj || _hasSavedAdj,
                                _adjVal: If(_hasEstAdj, _est.AdjustedHoursVal, _savedAsg.HoursOverride),
                                _profName: If(
                                    !IsBlank(Trim(_dvProfName)),
                                    _dvProfName,
                                    !IsBlank(_savedAsg) && !IsBlank(_savedAsg.ProfessionalProfile),
                                    _savedAsg.ProfessionalProfile,
                                    _act.DefaultProfile
                                )
                            },
                            With(
                                {
                                    _effO: If(_hasAdj, _adjVal, _rawO),
                                    _effM: If(_hasAdj, _adjVal, _rawM),
                                    _effP: If(_hasAdj, _adjVal, _rawP),
                                    _profLookup: LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_profName)))
                                },
                                With(
                                    {
                                        _resolvedRate: If(
                                            !IsBlank(_profLookup) && _profLookup.Rate > 0,
                                            _profLookup.Rate,
                                            _dvProfSale > 0,
                                            _dvProfSale,
                                            _dvProfCost > 0,
                                            _dvProfCost,
                                            _act.DefaultRate
                                        )
                                    },
                                    {
                                        ReqId: _rqSum.ReqId,
                                        ReqCode: _rqSum.Code,
                                        ActivityOrder: _act.Order,
                                        ActivityName: _act.Name,
                                        ProfileName: _profName,
                                        Rate: _resolvedRate,
                                        RawOptHours: _rawO,
                                        RawAvgHours: _rawM,
                                        RawPessHours: _rawP,
                                        OptHours: _effO,
                                        AvgHours: _effM,
                                        PessHours: _effP,
                                        OptCost: _effO * _resolvedRate,
                                        AvgCost: _effM * _resolvedRate,
                                        PessCost: _effP * _resolvedRate,
                                        HasOverride: _hasAdj
                                    }
                                )
                            )
                        )
                    )
                )
            )
        ),
        Filter(colCalcMatrix, false)
    )
);
With(
    {
        _sFrac: If(Abs(varSafetyPct) > 1, varSafetyPct / 100, varSafetyPct),
        _mFrac: If(Abs(varMarginPct) > 1, varMarginPct / 100, varMarginPct),
        _tFrac: If(Abs(varTaxPct) > 1, varTaxPct / 100, varTaxPct),
        _aFrac: If(Abs(varAdditionalPct) > 1, varAdditionalPct / 100, varAdditionalPct),
        _subO: Coalesce(Sum(colCalcMatrix, OptHours), 0),
        _subM: Coalesce(Sum(colCalcMatrix, AvgHours), 0),
        _subP: Coalesce(Sum(colCalcMatrix, PessHours), 0),
        _costO: Coalesce(Sum(colCalcMatrix, OptCost), 0),
        _costM: Coalesce(Sum(colCalcMatrix, AvgCost), 0),
        _costP: Coalesce(Sum(colCalcMatrix, PessCost), 0)
    },
    Set(varOptSubHours, _subO);
    Set(varAvgSubHours, _subM);
    Set(varPessSubHours, _subP);
    Set(varOptSafetyHours, _subO * _sFrac);
    Set(varAvgSafetyHours, _subM * _sFrac);
    Set(varPessSafetyHours, _subP * _sFrac);
    Set(varOptRoundedHours, Round((_subO + (_subO * _sFrac)) * 2, 0) / 2);
    Set(varAvgRoundedHours, Round((_subM + (_subM * _sFrac)) * 2, 0) / 2);
    Set(varPessRoundedHours, Round((_subP + (_subP * _sFrac)) * 2, 0) / 2);
    Set(varOptBaseCost, _costO);
    Set(varAvgBaseCost, _costM);
    Set(varPessBaseCost, _costP);
    Set(varOptAdjustedCost, _costO * (1 + _sFrac) * (1 + _aFrac));
    Set(varAvgAdjustedCost, _costM * (1 + _sFrac) * (1 + _aFrac));
    Set(varPessAdjustedCost, _costP * (1 + _sFrac) * (1 + _aFrac));
    Set(varOptEstimatedPrice, (_costO * (1 + _sFrac) * (1 + _aFrac) * (1 + _mFrac)) / Max(0.01, 1 - _tFrac));
    Set(varAvgEstimatedPrice, (_costM * (1 + _sFrac) * (1 + _aFrac) * (1 + _mFrac)) / Max(0.01, 1 - _tFrac));
    Set(varPessEstimatedPrice, (_costP * (1 + _sFrac) * (1 + _aFrac) * (1 + _mFrac)) / Max(0.01, 1 - _tFrac))
);
ClearCollect(
    colOverviewActivities,
    ForAll(
        colActivityDefs As _ad,
        With(
            {
                _aO: Coalesce(Sum(Filter(colCalcMatrix, ActivityName = _ad.Name), OptHours), 0),
                _aM: Coalesce(Sum(Filter(colCalcMatrix, ActivityName = _ad.Name), AvgHours), 0),
                _aP: Coalesce(Sum(Filter(colCalcMatrix, ActivityName = _ad.Name), PessHours), 0),
                _cM: Coalesce(Sum(Filter(colCalcMatrix, ActivityName = _ad.Name), AvgCost), 0)
            },
            {
                Order: _ad.Order,
                RowKind: "ACTIVITY",
                ActivityName: _ad.Name,
                Opt: Round(_aO, 2),
                Avg: Round(_aM, 2),
                Pess: Round(_aP, 2),
                Rate: If(_aM > 0, Round(_cM / _aM, 2), _ad.DefaultRate),
                AvgCost: Round(_cM, 2)
            }
        )
    )
);
Collect(
    colOverviewActivities,
    {
        Order: 98,
        RowKind: "SAFETY",
        ActivityName: "Segurança (" & Text(Round(varSafetyPct, 1)) & "%)",
        Opt: Round(varOptSafetyHours, 2),
        Avg: Round(varAvgSafetyHours, 2),
        Pess: Round(varPessSafetyHours, 2),
        Rate: 0,
        AvgCost: Round(varAvgBaseCost * If(Abs(varSafetyPct) > 1, varSafetyPct / 100, varSafetyPct), 2)
    },
    {
        Order: 99,
        RowKind: "TOTAL",
        ActivityName: "TOTAL ARREDONDADO (0,5h)",
        Opt: varOptRoundedHours,
        Avg: varAvgRoundedHours,
        Pess: varPessRoundedHours,
        Rate: If(varAvgRoundedHours > 0, Round(varAvgAdjustedCost / varAvgRoundedHours, 2), 0),
        AvgCost: Round(varAvgAdjustedCost, 2)
    }
);
If(
    !IsBlank(varCurrentProjectId) && !IsBlank(LookUp(colPortfolioLive, ProjectId = varCurrentProjectId)),
    Patch(
        colPortfolioLive,
        LookUp(colPortfolioLive, ProjectId = varCurrentProjectId),
        {
            ProposalCode: If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)),
            Name: Coalesce(varProjName, "(Sem nome)"),
            Client: Coalesce(varClientName, "-"),
            Stage: Coalesce(varStage, "Em Estimativa"),
            SdmName: If(IsBlank(Trim(varSdmName)), "-", Trim(varSdmName)),
            ClientRecipientName: If(IsBlank(Trim(varClientRecipientName)), "-", Trim(varClientRecipientName)),
            ClientRecipientRole: Coalesce(varClientRecipientRole, ""),
            ClientRecipientEmail: Coalesce(varClientRecipientEmail, ""),
            EstimationStartedAt: Coalesce(varEstStartDate, ""),
            SentToSdmAt: Coalesce(varSentSdmDate, ""),
            SentToClientAt: Coalesce(varSentClientDate, ""),
            DecisionAt: Coalesce(varDecisionDate, ""),
            DecisionNotes: Coalesce(varDecisionNotes, ""),
            MarginPct: Round(varMarginPct, 2),
            SafetyPct: Round(varSafetyPct, 2),
            TaxPct: Round(varTaxPct, 4),
            AdditionalPct: Round(varAdditionalPct, 2),
            AverageHours: varAvgRoundedHours,
            EstimatedPrice: Round(varAvgEstimatedPrice, 2)
        }
    )
);
${fxRefreshFunnelSummary()}`;
}

function fxLoadProjectAndRecalc(projectIdExpr) {
    return `Set(varCurrentProjectId, ${projectIdExpr});
Set(varTeamReqFilter, "Todos os requisitos");
Set(varSchedReqFilter, "Todos os requisitos");
Set(varSchedProfileFilter, "Todos os perfis");
Set(varSelectedReqId, ${BLANK_GUID_FX});
Set(varEditingItemId, ${BLANK_GUID_FX});
Set(varEditingItemKey, "");
Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
Set(varDraftItemDesc, "");
ClearCollect(colEffectiveProfiles, colMasterProfiles);
Clear(colSavedAssignments);
With(
    {
        _projRows: If(
            !IsBlank(varCurrentProjectId),
            ForAll(
                Filter(Projetos, Projeto = varCurrentProjectId) As _prLoad,
                {
                    ProjId: _prLoad.Projeto,
                    ProjName: Coalesce(_prLoad.'Nome do projeto', "Novo Orçamento"),
                    ClientName: Coalesce(_prLoad.Cliente, ""),
                    HasStartDate: !IsBlank(_prLoad.'Data de início'),
                    StartDateVal: If(
                        !IsBlank(_prLoad.'Data de início'),
                        Date(Year(_prLoad.'Data de início'), Month(_prLoad.'Data de início'), Day(_prLoad.'Data de início')),
                        Today()
                    ),
                    RawProjJson: Coalesce(_prLoad.'Configurações da proposta', "{}"),
                    MRaw: If(!IsBlank(_prLoad.'Margem (%)'), Value(_prLoad.'Margem (%)'), 35),
                    SRaw: If(!IsBlank(_prLoad.'Coeficiente de segurança (%)'), Value(_prLoad.'Coeficiente de segurança (%)'), 40),
                    TRaw: If(!IsBlank(_prLoad.'Impostos (%)'), Value(_prLoad.'Impostos (%)'), 11.05),
                    ARaw: If(!IsBlank(_prLoad.'Adicional (%)'), Value(_prLoad.'Adicional (%)'), 5)
                }
            ),
            Table(
                {
                    ProjId: ${BLANK_GUID_FX},
                    ProjName: "",
                    ClientName: "",
                    HasStartDate: false,
                    StartDateVal: Today(),
                    RawProjJson: "{}",
                    MRaw: 35,
                    SRaw: 40,
                    TRaw: 11.05,
                    ARaw: 5
                }
            )
        )
    },
    With(
        {
            _projRec: First(Filter(_projRows, !IsBlank(ProjId)))
        },
        If(
            !IsBlank(_projRec.ProjId),
            Set(varProjectStartDate, _projRec.StartDateVal);
            Set(varProjName, _projRec.ProjName);
            Set(varClientName, _projRec.ClientName);
            Set(varMarginPct, Round(If(Abs(_projRec.MRaw) > 1, _projRec.MRaw, _projRec.MRaw * 100), 2));
            Set(varSafetyPct, Round(If(Abs(_projRec.SRaw) > 1, _projRec.SRaw, _projRec.SRaw * 100), 2));
            Set(varTaxPct, Round(If(Abs(_projRec.TRaw) > 1, _projRec.TRaw, _projRec.TRaw * 100), 4));
            Set(varAdditionalPct, Round(If(Abs(_projRec.ARaw) > 1, _projRec.ARaw, _projRec.ARaw * 100), 2));
            With(
                {
                    _cfg: IfError(ParseJSON(_projRec.RawProjJson), ParseJSON("{}"))
                },
                Set(varProposalCode, IfError(Coalesce(Text(_cfg.ProposalCode), Text(_cfg.code), ""), ""));
                Set(
                    varValidityDays,
                    IfError(
                        If(
                            !IsBlank(_cfg.ProposalDetails.ValidityDays),
                            Value(_cfg.ProposalDetails.ValidityDays),
                            !IsBlank(_cfg.ProposalDetails.validityDays),
                            Value(_cfg.ProposalDetails.validityDays),
                            !IsBlank(_cfg.ValidityDays),
                            Value(_cfg.ValidityDays),
                            !IsBlank(_cfg.validityDays),
                            Value(_cfg.validityDays),
                            30
                        ),
                        30
                    )
                );
                Set(
                    varWorkHoursDay,
                    IfError(
                        If(
                            !IsBlank(_cfg.WorkHoursPerDay),
                            Value(_cfg.WorkHoursPerDay),
                            !IsBlank(_cfg.workHoursPerDay),
                            Value(_cfg.workHoursPerDay),
                            8
                        ),
                        8
                    )
                );
                Set(
                    varStage,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.Stage),
                            Text(_cfg.Lifecycle.stage),
                            Text(_cfg.lifecycle.Stage),
                            Text(_cfg.lifecycle.stage),
                            "Em Estimativa"
                        ),
                        "Em Estimativa"
                    )
                );
                Set(varLcStage, varStage);
                Set(
                    varSdmName,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SdmName),
                            Text(_cfg.Lifecycle.sdmName),
                            Text(_cfg.lifecycle.SdmName),
                            Text(_cfg.lifecycle.sdmName),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varClientRecipientName,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientName),
                            Text(_cfg.Lifecycle.clientRecipientName),
                            Text(_cfg.lifecycle.ClientRecipientName),
                            Text(_cfg.lifecycle.clientRecipientName),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varClientRecipientRole,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientRole),
                            Text(_cfg.Lifecycle.clientRecipientRole),
                            Text(_cfg.lifecycle.ClientRecipientRole),
                            Text(_cfg.lifecycle.clientRecipientRole),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varClientRecipientEmail,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.ClientRecipientEmail),
                            Text(_cfg.Lifecycle.clientRecipientEmail),
                            Text(_cfg.lifecycle.ClientRecipientEmail),
                            Text(_cfg.lifecycle.clientRecipientEmail),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varEstStartDate,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.EstimationStartedAt),
                            Text(_cfg.Lifecycle.estimationStartedAt),
                            Text(_cfg.lifecycle.EstimationStartedAt),
                            Text(_cfg.lifecycle.estimationStartedAt),
                            If(_projRec.HasStartDate, Text(_projRec.StartDateVal, "yyyy-mm-dd"), Text(Today(), "yyyy-mm-dd"))
                        ),
                        Text(Today(), "yyyy-mm-dd")
                    )
                );
                Set(
                    varSentSdmDate,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SentToSdmAt),
                            Text(_cfg.Lifecycle.sentToSdmAt),
                            Text(_cfg.lifecycle.SentToSdmAt),
                            Text(_cfg.lifecycle.sentToSdmAt),
                            ""
                        ),
                        ""
                    )
                );
                Set(varLcSentSdmAt, varSentSdmDate);
                Set(
                    varSentClientDate,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.SentToClientAt),
                            Text(_cfg.Lifecycle.sentToClientAt),
                            Text(_cfg.lifecycle.SentToClientAt),
                            Text(_cfg.lifecycle.sentToClientAt),
                            ""
                        ),
                        ""
                    )
                );
                Set(varLcSentClientAt, varSentClientDate);
                Set(
                    varDecisionDate,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.DecisionAt),
                            Text(_cfg.Lifecycle.decisionAt),
                            Text(_cfg.lifecycle.DecisionAt),
                            Text(_cfg.lifecycle.decisionAt),
                            ""
                        ),
                        ""
                    )
                );
                Set(varLcDecisionAt, varDecisionDate);
                Set(
                    varDecisionNotes,
                    IfError(
                        Coalesce(
                            Text(_cfg.Lifecycle.DecisionNotes),
                            Text(_cfg.Lifecycle.decisionNotes),
                            Text(_cfg.lifecycle.DecisionNotes),
                            Text(_cfg.lifecycle.decisionNotes),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varObjective,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Objective),
                            Text(_cfg.ProposalDetails.objective),
                            Text(_cfg.details.Objective),
                            Text(_cfg.details.objective),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varScope,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Scope),
                            Text(_cfg.ProposalDetails.scope),
                            Text(_cfg.details.Scope),
                            Text(_cfg.details.scope),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varOutOfScope,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.OutOfScope),
                            Text(_cfg.ProposalDetails.outOfScope),
                            Text(_cfg.details.OutOfScope),
                            Text(_cfg.details.outOfScope),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varAssumptions,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Assumptions),
                            Text(_cfg.ProposalDetails.assumptions),
                            Text(_cfg.details.Assumptions),
                            Text(_cfg.details.assumptions),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varResponsibilities,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Responsibilities),
                            Text(_cfg.ProposalDetails.responsibilities),
                            Text(_cfg.details.Responsibilities),
                            Text(_cfg.details.responsibilities),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varDeliverables,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Deliverables),
                            Text(_cfg.ProposalDetails.deliverables),
                            Text(_cfg.details.Deliverables),
                            Text(_cfg.details.deliverables),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varRisks,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.Risks),
                            Text(_cfg.ProposalDetails.risks),
                            Text(_cfg.details.Risks),
                            Text(_cfg.details.risks),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varEstimatedDuration,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.EstimatedDuration),
                            Text(_cfg.ProposalDetails.estimatedDuration),
                            Text(_cfg.details.EstimatedDuration),
                            Text(_cfg.details.estimatedDuration),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varPaymentTerms,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.PaymentTerms),
                            Text(_cfg.ProposalDetails.paymentTerms),
                            Text(_cfg.details.PaymentTerms),
                            Text(_cfg.details.paymentTerms),
                            ""
                        ),
                        ""
                    )
                );
                Set(
                    varBillingMilestones,
                    IfError(
                        Coalesce(
                            Text(_cfg.ProposalDetails.BillingMilestones),
                            Text(_cfg.ProposalDetails.billingMilestones),
                            Text(_cfg.details.BillingMilestones),
                            Text(_cfg.details.billingMilestones),
                            ""
                        ),
                        ""
                    )
                );
                ClearCollect(colActivityDefs, colDefaultActivityDefs);
                With(
                    {
                        _rawActArr: If(
                            !IsBlank(_cfg.CustomActivities),
                            _cfg.CustomActivities,
                            !IsBlank(_cfg.Activities),
                            _cfg.Activities,
                            _cfg.activities
                        )
                    },
                    If(
                        !IsBlank(_rawActArr) && IfError(CountRows(Table(_rawActArr)), 0) > 0,
                        With(
                            {
                                _parsedActs: Filter(
                                    ForAll(
                                        Table(_rawActArr) As _ca,
                                        {
                                            ActName: IfError(Trim(Coalesce(Text(_ca.Value.Name), Text(_ca.Value.name), "")), ""),
                                            HasCoeff: IfError(!IsBlank(_ca.Value.Coefficient) || !IsBlank(_ca.Value.coefficient), false),
                                            CoeffRaw: IfError(
                                                If(
                                                    !IsBlank(_ca.Value.Coefficient),
                                                    Value(_ca.Value.Coefficient),
                                                    !IsBlank(_ca.Value.coefficient),
                                                    Value(_ca.Value.coefficient),
                                                    0
                                                ),
                                                0
                                            ),
                                            RateRaw: IfError(
                                                If(
                                                    !IsBlank(_ca.Value.HourlyRate),
                                                    Value(_ca.Value.HourlyRate),
                                                    !IsBlank(_ca.Value.hourlyRate),
                                                    Value(_ca.Value.hourlyRate),
                                                    0
                                                ),
                                                0
                                            )
                                        }
                                    ),
                                    !IsBlank(ActName)
                                )
                            },
                            ClearCollect(
                                colActivityDefs,
                                ForAll(
                                    colDefaultActivityDefs As _defAct,
                                    With(
                                        {
                                            _ovAct: LookUp(_parsedActs, Lower(Trim(ActName)) = Lower(Trim(_defAct.Name)))
                                        },
                                        {
                                            Order: _defAct.Order,
                                            Name: _defAct.Name,
                                            Coeff: If(
                                                !IsBlank(_ovAct) && _ovAct.HasCoeff,
                                                If(Abs(_ovAct.CoeffRaw) > 1, _ovAct.CoeffRaw / 100, _ovAct.CoeffRaw),
                                                _defAct.Coeff
                                            ),
                                            DefaultRate: If(
                                                !IsBlank(_ovAct) && _ovAct.RateRaw > 0,
                                                _ovAct.RateRaw,
                                                _defAct.DefaultRate
                                            ),
                                            DefaultProfile: _defAct.DefaultProfile,
                                            Kind: _defAct.Kind
                                        }
                                    )
                                )
                            );
                            With(
                                {
                                    _extraActs: Filter(
                                        _parsedActs,
                                        IsBlank(LookUp(colDefaultActivityDefs, Lower(Trim(Name)) = Lower(Trim(ActName))))
                                    )
                                },
                                If(
                                    CountRows(_extraActs) > 0,
                                    Collect(
                                        colActivityDefs,
                                        ForAll(
                                            Sequence(CountRows(_extraActs)) As _eaIdx,
                                            With(
                                                {
                                                    _custAct: Index(_extraActs, _eaIdx.Value)
                                                },
                                                {
                                                    Order: CountRows(colDefaultActivityDefs) + _eaIdx.Value,
                                                    Name: _custAct.ActName,
                                                    Coeff: If(Abs(_custAct.CoeffRaw) > 1, _custAct.CoeffRaw / 100, _custAct.CoeffRaw),
                                                    DefaultRate: If(_custAct.RateRaw > 0, _custAct.RateRaw, 115.68),
                                                    DefaultProfile: "Senior AD04",
                                                    Kind: "DERIVED"
                                                }
                                            )
                                        )
                                    )
                                )
                            )
                        )
                    )
                );
                With(
                    {
                        _rawProfArr: If(
                            !IsBlank(_cfg.CustomProfiles),
                            _cfg.CustomProfiles,
                            !IsBlank(_cfg.ProfessionalProfiles),
                            _cfg.ProfessionalProfiles,
                            !IsBlank(_cfg.Profiles),
                            _cfg.Profiles,
                            _cfg.profiles
                        )
                    },
                    If(
                        !IsBlank(_rawProfArr) && IfError(CountRows(Table(_rawProfArr)), 0) > 0,
                        With(
                            {
                                _parsedProfs: Filter(
                                    ForAll(
                                        Table(_rawProfArr) As _pr,
                                        {
                                            ProfName: IfError(Trim(Coalesce(Text(_pr.Value.Name), Text(_pr.Value.name), "")), ""),
                                            RateRaw: IfError(
                                                If(
                                                    !IsBlank(_pr.Value.HourlyRate),
                                                    Value(_pr.Value.HourlyRate),
                                                    !IsBlank(_pr.Value.hourlyRate),
                                                    Value(_pr.Value.hourlyRate),
                                                    !IsBlank(_pr.Value.saleRate),
                                                    Value(_pr.Value.saleRate),
                                                    0
                                                ),
                                                0
                                            ),
                                            CapRaw: IfError(
                                                If(
                                                    !IsBlank(_pr.Value.ParallelCapacity),
                                                    Value(_pr.Value.ParallelCapacity),
                                                    !IsBlank(_pr.Value.parallelCapacity),
                                                    Value(_pr.Value.parallelCapacity),
                                                    1
                                                ),
                                                1
                                            )
                                        }
                                    ),
                                    !IsBlank(ProfName)
                                )
                            },
                            ClearCollect(
                                colEffectiveProfiles,
                                ForAll(
                                    colMasterProfiles As _mp,
                                    With(
                                        {
                                            _ovProf: LookUp(_parsedProfs, Lower(Trim(ProfName)) = Lower(Trim(_mp.Name)))
                                        },
                                        {
                                            Order: _mp.Order,
                                            Code: _mp.Code,
                                            Name: _mp.Name,
                                            Rate: If(!IsBlank(_ovProf) && _ovProf.RateRaw > 0, _ovProf.RateRaw, _mp.Rate),
                                            Capacity: If(!IsBlank(_ovProf), Max(1, _ovProf.CapRaw), _mp.Capacity),
                                            DailyHours: _mp.DailyHours
                                        }
                                    )
                                )
                            );
                            With(
                                {
                                    _extraCustProfs: Filter(
                                        _parsedProfs,
                                        IsBlank(LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(ProfName))))
                                    )
                                },
                                If(
                                    CountRows(_extraCustProfs) > 0,
                                    Collect(
                                        colEffectiveProfiles,
                                        ForAll(
                                            Sequence(CountRows(_extraCustProfs)) As _cpIdx,
                                            With(
                                                {
                                                    _cp: Index(_extraCustProfs, _cpIdx.Value)
                                                },
                                                {
                                                    Order: CountRows(colMasterProfiles) + _cpIdx.Value,
                                                    Code: "CUSTOM",
                                                    Name: _cp.ProfName,
                                                    Rate: If(_cp.RateRaw > 0, _cp.RateRaw, 115.68),
                                                    Capacity: Max(1, _cp.CapRaw),
                                                    DailyHours: 8
                                                }
                                            )
                                        )
                                    )
                                )
                            )
                        )
                    )
                );
                With(
                    {
                        _rawAsgArr: If(
                            !IsBlank(_cfg.ActivityAssignments),
                            _cfg.ActivityAssignments,
                            _cfg.assignments
                        )
                    },
                    If(
                        !IsBlank(_rawAsgArr) && IfError(CountRows(Table(_rawAsgArr)), 0) > 0,
                        ClearCollect(
                            colSavedAssignments,
                            Filter(
                                ForAll(
                                    Table(_rawAsgArr) As _asg,
                                    {
                                        RequirementCode: IfError(Trim(Coalesce(Text(_asg.Value.RequirementCode), Text(_asg.Value.requirementCode), "")), ""),
                                        ActivityName: IfError(Trim(Coalesce(Text(_asg.Value.ActivityName), Text(_asg.Value.activityName), "")), ""),
                                        ProfessionalProfile: IfError(Trim(Coalesce(Text(_asg.Value.ProfessionalProfile), Text(_asg.Value.professionalProfile), "")), ""),
                                        HasOverride: IfError(!IsBlank(_asg.Value.HoursOverride) || !IsBlank(_asg.Value.hoursOverride), false),
                                        HoursOverride: IfError(
                                            If(
                                                !IsBlank(_asg.Value.HoursOverride),
                                                Value(_asg.Value.HoursOverride),
                                                !IsBlank(_asg.Value.hoursOverride),
                                                Value(_asg.Value.hoursOverride),
                                                0
                                            ),
                                            0
                                        )
                                    }
                                ),
                                !IsBlank(RequirementCode) && !IsBlank(ActivityName)
                            )
                        )
                    )
                );
                ClearCollect(
                    colProjectTaxes,
                    { Name: "PIS", Percent: 0.0065 },
                    { Name: "COFINS", Percent: 0.03 },
                    { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
                );
                With(
                    {
                        _rawTaxArr: If(!IsBlank(_cfg.Taxes), _cfg.Taxes, _cfg.taxes)
                    },
                    If(
                        !IsBlank(_rawTaxArr) && IfError(CountRows(Table(_rawTaxArr)), 0) > 0,
                        ClearCollect(
                            colProjectTaxes,
                            ForAll(
                                Table(_rawTaxArr) As _tx,
                                With(
                                    {
                                        _txName: IfError(Coalesce(Text(_tx.Value.Name), Text(_tx.Value.name), "Imposto"), "Imposto"),
                                        _txPct: IfError(
                                            If(
                                                !IsBlank(_tx.Value.Percent),
                                                Value(_tx.Value.Percent),
                                                !IsBlank(_tx.Value.percent),
                                                Value(_tx.Value.percent),
                                                0
                                            ),
                                            0
                                        )
                                    },
                                    {
                                        Name: _txName,
                                        Percent: If(Abs(_txPct) > 1, _txPct / 100, _txPct)
                                    }
                                )
                            )
                        )
                    )
                )
            );
            ${indentLines(stripSemi(fxReloadProjectReqs()), 12)};
            Set(
                varDraftItemReqLabel,
                If(
                    CountRows(colProjReqs) > 0,
                    Coalesce(First(colProjReqs).'Código RQ', "RQ-01") & " — " & Coalesce(First(colProjReqs).Título, ""),
                    ""
                )
            );
            ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 12)};
            ${indentLines(stripSemi(fxReloadProjectEstimates()), 12)};
            ${indentLines(stripSemi(fxReloadProjectHolidays()), 12)};
            ${indentLines(stripSemi(fxReloadProjectSchedule()), 12)};
            ${indentLines(stripSemi(fxRecalculateMemory()), 12)},
            Set(varCurrentProjectId, ${BLANK_GUID_FX});
            Set(varProjectStartDate, Today());
            Set(varProjName, "Novo Orçamento");
            Set(varClientName, "");
            Set(varProposalCode, "");
            Set(varMarginPct, 35);
            Set(varSafetyPct, 40);
            Set(varTaxPct, 11.05);
            Set(varAdditionalPct, 5);
            Set(varValidityDays, 30);
            Set(varWorkHoursDay, 8);
            Set(varStage, "Em Estimativa");
            Set(varLcStage, "Em Estimativa");
            Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));
            Set(varSdmName, "");
            Set(varSentSdmDate, "");
            Set(varLcSentSdmAt, "");
            Set(varClientRecipientName, "");
            Set(varClientRecipientRole, "");
            Set(varClientRecipientEmail, "");
            Set(varSentClientDate, "");
            Set(varLcSentClientAt, "");
            Set(varDecisionDate, "");
            Set(varLcDecisionAt, "");
            Set(varDecisionNotes, "");
            Set(varObjective, "");
            Set(varScope, "");
            Set(varOutOfScope, "");
            Set(varAssumptions, "");
            Set(varResponsibilities, "");
            Set(varDeliverables, "");
            Set(varRisks, "");
            Set(varEstimatedDuration, "");
            Set(varPaymentTerms, "");
            Set(varBillingMilestones, "");
            ClearCollect(colActivityDefs, colDefaultActivityDefs);
            ClearCollect(
                colProjectTaxes,
                { Name: "PIS", Percent: 0.0065 },
                { Name: "COFINS", Percent: 0.03 },
                { Name: "Tributos adicionais não detalhados", Percent: 0.074 }
            );
            Set(varDraftItemReqLabel, "");
            Set(varScheduleStartDate, Today());
            Set(varSchedMinDate, Today());
            Set(varSchedMaxDate, Today());
            Set(varSchedSpanDays, 1);
            Clear(colProjReqs);
            Clear(colProjItemsRaw);
            Clear(colProjItems);
            Clear(colProjEstimates);
            Clear(colProjHolidays);
            Clear(colProjSchedule);
            Clear(colReqDirectSummary);
            Clear(colCalcMatrix);
            Clear(colOverviewActivities);
            Set(varTotalDirectAvgHours, 0);
            Set(varOptSubHours, 0);
            Set(varAvgSubHours, 0);
            Set(varPessSubHours, 0);
            Set(varOptSafetyHours, 0);
            Set(varAvgSafetyHours, 0);
            Set(varPessSafetyHours, 0);
            Set(varOptRoundedHours, 0);
            Set(varAvgRoundedHours, 0);
            Set(varPessRoundedHours, 0);
            Set(varOptBaseCost, 0);
            Set(varAvgBaseCost, 0);
            Set(varPessBaseCost, 0);
            Set(varOptAdjustedCost, 0);
            Set(varAvgAdjustedCost, 0);
            Set(varPessAdjustedCost, 0);
            Set(varOptEstimatedPrice, 0);
            Set(varAvgEstimatedPrice, 0);
            Set(varPessEstimatedPrice, 0)
        )
    )
);`;
}

function fxSyncRequirementEstimatesUpsertOnly(reqIdExpr) {
    return `ForAll(
    Filter(colCalcMatrix, ReqId = ${reqIdExpr}) As _cm,
    With(
        {
            _exEstId: LookUp(
                'Estimativas de Atividade',
                Requisito.Requisito = ${reqIdExpr} && Lower(Trim('Nome da atividade')) = Lower(Trim(_cm.ActivityName))
            ).'Estimativa de Atividade'
        },
        If(
            !IsBlank(_exEstId),
            Patch('Estimativas de Atividade', LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _exEstId), {
                'Código RQ': _cm.ReqCode,
                Ordem: _cm.ActivityOrder,
                'Tipo de atividade': _cm.ActivityName,
                'Esforço otimista (h)': Round(_cm.RawOptHours, 2),
                'Esforço provável (h)': Round(_cm.RawAvgHours, 2),
                'Esforço pessimista (h)': Round(_cm.RawPessHours, 2)
            }),
            If(
                _cm.RawAvgHours > 0 || _cm.AvgHours > 0,
                Patch('Estimativas de Atividade', Defaults('Estimativas de Atividade'), {
                    'Nome da atividade': _cm.ActivityName,
                    'Tipo de atividade': _cm.ActivityName,
                    'Código RQ': _cm.ReqCode,
                    Ordem: _cm.ActivityOrder,
                    'Esforço otimista (h)': Round(_cm.RawOptHours, 2),
                    'Esforço provável (h)': Round(_cm.RawAvgHours, 2),
                    'Esforço pessimista (h)': Round(_cm.RawPessHours, 2),
                    Requisito: LookUp(Requisitos, Requisito = ${reqIdExpr}),
                    'Perfil Profissional': LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_cm.ProfileName)))
                })
            )
        )
    )
)`;
}

function fxSyncRequirementEstimates(reqIdExpr) {
    return `${fxSyncRequirementEstimatesUpsertOnly(reqIdExpr)};
Refresh('Estimativas de Atividade');
${fxReloadProjectEstimates()}`;
}

function fxSyncAllEstimatesToDataverse() {
    return `If(
    !IsBlank(varCurrentProjectId),
    Refresh('Taxas de Complexidade');
    Refresh('Perfis Profissionais');
    If(
        CountRows('Perfis Profissionais') = 0,
        ForAll(
            colOfficialProfiles As _opAuto,
            Patch(
                'Perfis Profissionais',
                Defaults('Perfis Profissionais'),
                {
                    'Nome do perfil': _opAuto.Name,
                    Especialidade: _opAuto.Code,
                    'Custo por hora': _opAuto.Rate,
                    'Valor de venda por hora': _opAuto.Rate,
                    'Horas produtivas por dia': 8,
                    'Capacidade paralela': Max(1, 1)
                }
            )
        );
        Refresh('Perfis Profissionais')
    );
    Refresh(Requisitos);
    Refresh('FitGap Items');
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxReloadProjectReqs()), 4)};
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ForAll(
        colProjReqs As _rqGen,
        ForAll(
            Filter(colCalcMatrix, ReqId = _rqGen.ReqId) As _cmGen,
            With(
                {
                    _exEstIdGen: LookUp(
                        'Estimativas de Atividade',
                        Requisito.Requisito = _rqGen.ReqId && Lower(Trim('Nome da atividade')) = Lower(Trim(_cmGen.ActivityName))
                    ).'Estimativa de Atividade',
                    _exHasProfGen: !IsBlank(
                        LookUp(
                            'Estimativas de Atividade',
                            Requisito.Requisito = _rqGen.ReqId && Lower(Trim('Nome da atividade')) = Lower(Trim(_cmGen.ActivityName))
                        ).'Perfil Profissional'
                    )
                },
                If(
                    !IsBlank(_exEstIdGen),
                    If(
                        _exHasProfGen,
                        Patch(
                            'Estimativas de Atividade',
                            LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _exEstIdGen),
                            {
                                'Código RQ': _cmGen.ReqCode,
                                Ordem: _cmGen.ActivityOrder,
                                'Tipo de atividade': _cmGen.ActivityName,
                                'Esforço otimista (h)': Round(_cmGen.RawOptHours, 2),
                                'Esforço provável (h)': Round(_cmGen.RawAvgHours, 2),
                                'Esforço pessimista (h)': Round(_cmGen.RawPessHours, 2)
                            }
                        ),
                        Patch(
                            'Estimativas de Atividade',
                            LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _exEstIdGen),
                            {
                                'Código RQ': _cmGen.ReqCode,
                                Ordem: _cmGen.ActivityOrder,
                                'Tipo de atividade': _cmGen.ActivityName,
                                'Esforço otimista (h)': Round(_cmGen.RawOptHours, 2),
                                'Esforço provável (h)': Round(_cmGen.RawAvgHours, 2),
                                'Esforço pessimista (h)': Round(_cmGen.RawPessHours, 2),
                                'Perfil Profissional': LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_cmGen.ProfileName)))
                            }
                        )
                    ),
                    Patch(
                        'Estimativas de Atividade',
                        Defaults('Estimativas de Atividade'),
                        {
                            'Nome da atividade': _cmGen.ActivityName,
                            'Tipo de atividade': _cmGen.ActivityName,
                            'Código RQ': _cmGen.ReqCode,
                            Ordem: _cmGen.ActivityOrder,
                            'Esforço otimista (h)': Round(_cmGen.RawOptHours, 2),
                            'Esforço provável (h)': Round(_cmGen.RawAvgHours, 2),
                            'Esforço pessimista (h)': Round(_cmGen.RawPessHours, 2),
                            Requisito: LookUp(Requisitos, Requisito = _rqGen.ReqId),
                            'Perfil Profissional': LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_cmGen.ProfileName)))
                        }
                    )
                )
            )
        )
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "9 atividades por RQ regeradas e sincronizadas em 'Estimativas de Atividade' no Dataverse.")
);`;
}

function fxSaveCurrentProjectToDataverse() {
    return `If(
    !IsBlank(varCurrentProjectId),
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    With(
        {
            _mSave: Round(If(Abs(varMarginPct) > 1, varMarginPct, varMarginPct * 100), 2),
            _sSave: Round(If(Abs(varSafetyPct) > 1, varSafetyPct, varSafetyPct * 100), 2),
            _tSave: Round(If(Abs(varTaxPct) > 1, varTaxPct, varTaxPct * 100), 4),
            _aSave: Round(If(Abs(varAdditionalPct) > 1, varAdditionalPct, varAdditionalPct * 100), 2),
            _serializedCfg: JSON(
                {
                    schemaVersion: 3,
                    code: Trim(varProposalCode),
                    ProposalCode: Trim(varProposalCode),
                    validityDays: Coalesce(varValidityDays, 30),
                    ValidityDays: Coalesce(varValidityDays, 30),
                    workHoursPerDay: Coalesce(varWorkHoursDay, 8),
                    WorkHoursPerDay: Coalesce(varWorkHoursDay, 8),
                    additionalChargePercent: If(Abs(varAdditionalPct) > 1, varAdditionalPct / 100, varAdditionalPct),
                    lifecycle: {
                        Stage: Coalesce(varStage, "Em Estimativa"),
                        EstimationStartedAt: Coalesce(varEstStartDate, Text(Today(), "yyyy-mm-dd")),
                        SentToSdmAt: Coalesce(varSentSdmDate, ""),
                        SdmName: Coalesce(varSdmName, ""),
                        SentToClientAt: Coalesce(varSentClientDate, ""),
                        ClientRecipientName: Coalesce(varClientRecipientName, ""),
                        ClientRecipientRole: Coalesce(varClientRecipientRole, ""),
                        ClientRecipientEmail: Coalesce(varClientRecipientEmail, ""),
                        DecisionAt: Coalesce(varDecisionDate, ""),
                        DecisionNotes: Coalesce(varDecisionNotes, "")
                    },
                    Lifecycle: {
                        Stage: Coalesce(varStage, "Em Estimativa"),
                        EstimationStartedAt: Coalesce(varEstStartDate, Text(Today(), "yyyy-mm-dd")),
                        SentToSdmAt: Coalesce(varSentSdmDate, ""),
                        SdmName: Coalesce(varSdmName, ""),
                        SentToClientAt: Coalesce(varSentClientDate, ""),
                        ClientRecipientName: Coalesce(varClientRecipientName, ""),
                        ClientRecipientRole: Coalesce(varClientRecipientRole, ""),
                        ClientRecipientEmail: Coalesce(varClientRecipientEmail, ""),
                        DecisionAt: Coalesce(varDecisionDate, ""),
                        DecisionNotes: Coalesce(varDecisionNotes, "")
                    },
                    cachedSummary: {
                        averageHours: varAvgRoundedHours,
                        optimisticHours: varOptRoundedHours,
                        pessimisticHours: varPessRoundedHours,
                        estimatedPrice: Round(varAvgEstimatedPrice, 2),
                        requirementsCount: CountRows(colProjReqs),
                        itemsCount: CountRows(colProjItems)
                    },
                    CachedSummary: {
                        AverageHours: varAvgRoundedHours,
                        OptimisticHours: varOptRoundedHours,
                        PessimisticHours: varPessRoundedHours,
                        EstimatedPrice: Round(varAvgEstimatedPrice, 2),
                        RequirementsCount: CountRows(colProjReqs),
                        ItemsCount: CountRows(colProjItems)
                    },
                    activities: ForAll(
                        colActivityDefs As _actSer,
                        {
                            Name: _actSer.Name,
                            Coefficient: _actSer.Coeff,
                            HourlyRate: _actSer.DefaultRate
                        }
                    ),
                    CustomActivities: ForAll(
                        colActivityDefs As _actSer2,
                        {
                            Name: _actSer2.Name,
                            Coefficient: _actSer2.Coeff,
                            HourlyRate: _actSer2.DefaultRate
                        }
                    ),
                    profiles: ForAll(
                        colEffectiveProfiles As _profSer,
                        {
                            Name: _profSer.Name,
                            HourlyRate: _profSer.Rate,
                            ParallelCapacity: _profSer.Capacity
                        }
                    ),
                    ProfessionalProfiles: ForAll(
                        colEffectiveProfiles As _profSer2,
                        {
                            Name: _profSer2.Name,
                            HourlyRate: _profSer2.Rate,
                            ParallelCapacity: _profSer2.Capacity
                        }
                    ),
                    CustomProfiles: ForAll(
                        colEffectiveProfiles As _profSer3,
                        {
                            Name: _profSer3.Name,
                            HourlyRate: _profSer3.Rate,
                            ParallelCapacity: _profSer3.Capacity
                        }
                    ),
                    assignments: If(
                        CountRows(colCalcMatrix) > 0,
                        ForAll(
                            colCalcMatrix As _cmSer,
                            {
                                RequirementCode: _cmSer.ReqCode,
                                ActivityName: _cmSer.ActivityName,
                                ProfessionalProfile: _cmSer.ProfileName,
                                HoursOverride: If(_cmSer.HasOverride, _cmSer.AvgHours, ${BLANK_NUMBER_FX})
                            }
                        ),
                        ForAll(
                            colSavedAssignments As _saSer,
                            {
                                RequirementCode: _saSer.RequirementCode,
                                ActivityName: _saSer.ActivityName,
                                ProfessionalProfile: _saSer.ProfessionalProfile,
                                HoursOverride: If(_saSer.HasOverride, _saSer.HoursOverride, ${BLANK_NUMBER_FX})
                            }
                        )
                    ),
                    ActivityAssignments: If(
                        CountRows(colCalcMatrix) > 0,
                        ForAll(
                            colCalcMatrix As _cmSer2,
                            {
                                RequirementCode: _cmSer2.ReqCode,
                                ActivityName: _cmSer2.ActivityName,
                                ProfessionalProfile: _cmSer2.ProfileName,
                                HoursOverride: If(_cmSer2.HasOverride, _cmSer2.AvgHours, ${BLANK_NUMBER_FX})
                            }
                        ),
                        ForAll(
                            colSavedAssignments As _saSer2,
                            {
                                RequirementCode: _saSer2.RequirementCode,
                                ActivityName: _saSer2.ActivityName,
                                ProfessionalProfile: _saSer2.ProfessionalProfile,
                                HoursOverride: If(_saSer2.HasOverride, _saSer2.HoursOverride, ${BLANK_NUMBER_FX})
                            }
                        )
                    ),
                    taxes: ForAll(
                        colProjectTaxes As _taxSer,
                        {
                            name: _taxSer.Name,
                            percent: _taxSer.Percent
                        }
                    ),
                    Taxes: ForAll(
                        colProjectTaxes As _taxSer2,
                        {
                            Name: _taxSer2.Name,
                            Percent: _taxSer2.Percent
                        }
                    ),
                    details: {
                        objective: Coalesce(varObjective, ""),
                        scope: Coalesce(varScope, ""),
                        outOfScope: Coalesce(varOutOfScope, ""),
                        assumptions: Coalesce(varAssumptions, ""),
                        responsibilities: Coalesce(varResponsibilities, ""),
                        deliverables: Coalesce(varDeliverables, ""),
                        risks: Coalesce(varRisks, ""),
                        estimatedDuration: Coalesce(varEstimatedDuration, ""),
                        paymentTerms: Coalesce(varPaymentTerms, ""),
                        billingMilestones: Coalesce(varBillingMilestones, "")
                    },
                    ProposalDetails: {
                        Objective: Coalesce(varObjective, ""),
                        Scope: Coalesce(varScope, ""),
                        OutOfScope: Coalesce(varOutOfScope, ""),
                        Assumptions: Coalesce(varAssumptions, ""),
                        Responsibilities: Coalesce(varResponsibilities, ""),
                        Deliverables: Coalesce(varDeliverables, ""),
                        Risks: Coalesce(varRisks, ""),
                        EstimatedDuration: Coalesce(varEstimatedDuration, ""),
                        PaymentTerms: Coalesce(varPaymentTerms, ""),
                        BillingMilestones: Coalesce(varBillingMilestones, ""),
                        ValidityDays: Coalesce(varValidityDays, 30)
                    }
                },
                JSONFormat.Compact
            )
        },
        Patch(Projetos, LookUp(Projetos, Projeto = varCurrentProjectId), {
            'Nome do projeto': If(IsBlank(Trim(varProjName)), "Orçamento Semantix", Trim(varProjName)),
            Cliente: Trim(varClientName),
            'Margem (%)': _mSave,
            'Coeficiente de segurança (%)': _sSave,
            'Impostos (%)': _tSave,
            'Adicional (%)': _aSave,
            'Configurações da proposta': _serializedCfg
        })
    );
    ForAll(
        colProjReqs As _rqSyncAll,
        ${indentLines(fxSyncRequirementEstimatesUpsertOnly("_rqSyncAll.ReqId"), 8)}
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Orçamento recalculado e gravado com sucesso no Microsoft Dataverse (" & Text(varAvgRoundedHours, "0.0") & " h).")
);`;
}

function fxRefreshAllFromDataverse(screenPrefix, extraResetFx) {
    const resetHdrTail = screenPrefix
        ? `\nReset(${screenPrefix}_txtHdrProject);\nReset(${screenPrefix}_txtHdrClient);\nReset(${screenPrefix}_txtHdrCode);`
        : "";
    const extraTail = extraResetFx ? `\n${stripSemi(extraResetFx)};` : "";
    return `Refresh(Projetos);
Refresh(Requisitos);
Refresh('FitGap Items');
Refresh('Estimativas de Atividade');
Refresh('Perfis Profissionais');
Refresh('Taxas de Complexidade');
Refresh(Feriados);
Refresh('Item de Cronogramas');
${fxRefreshMasterCatalogs()}
${fxBuildPortfolioLive()}
With(
    {
        _reloadedProjId: If(
            !IsBlank(varCurrentProjectId),
            LookUp(Projetos, Projeto = varCurrentProjectId).Projeto,
            ${BLANK_GUID_FX}
        )
    },
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("Coalesce(_reloadedProjId, First(Projetos).Projeto)")), 4)}
);${resetHdrTail}${extraTail}
Set(varStatus, "Dados sincronizados diretamente das 8 tabelas atos_* do Microsoft Dataverse.");`;
}

function fxCreateNewBudgetQuick(navigateToOverview, screenPrefix, extraResetFx) {
    const resetHdr = screenPrefix
        ? `\nReset(${screenPrefix}_txtHdrProject);\nReset(${screenPrefix}_txtHdrClient);\nReset(${screenPrefix}_txtHdrCode);`
        : "";
    const extraTail = !navigateToOverview && extraResetFx ? `\n${stripSemi(extraResetFx)};` : "";
    const navTail = navigateToOverview ? "\nNavigate(ScrOverview, ScreenTransition.Fade);" : "";
    return `With(
    {
        _newCode: "PROP-" & Text(Now(), "yyyymmdd-hhmm"),
        _todayIso: Text(Today(), "yyyy-mm-dd")
    },
    Set(
        varNewProjId,
        Patch(Projetos, Defaults(Projetos), {
            'Nome do projeto': "Novo Orçamento Dynamics 365",
                Cliente: "Novo Cliente",
                'Data de início': Today(),
                'Coeficiente de segurança (%)': 40,
                'Margem (%)': 35,
                'Impostos (%)': 11.05,
                'Adicional (%)': 5,
                'Configurações da proposta': JSON(
                    {
                        schemaVersion: 3,
                        code: _newCode,
                        ProposalCode: _newCode,
                        validityDays: 30,
                        workHoursPerDay: 8,
                        additionalChargePercent: 0.05,
                        lifecycle: {
                            Stage: "Em Estimativa",
                            EstimationStartedAt: _todayIso,
                            SdmName: "",
                            ClientRecipientName: ""
                        },
                        Lifecycle: {
                            Stage: "Em Estimativa",
                            EstimationStartedAt: _todayIso,
                            SdmName: "",
                            ClientRecipientName: ""
                        },
                        cachedSummary: {
                            averageHours: 0,
                            optimisticHours: 0,
                            pessimisticHours: 0,
                            estimatedPrice: 0,
                            requirementsCount: 0,
                            itemsCount: 0
                        }
                    },
                    JSONFormat.Compact
                )
        }).Projeto
    );
    Refresh(Projetos);
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("varNewProjId")), 4)};
    Set(varStatus, "Novo orçamento '" & _newCode & "' criado na tabela Projetos do Dataverse.")
);${resetHdr}${extraTail}${navTail}`;
}

function buildStaticCatalogsLines() {
    const profilesLines = OFFICIAL_PROFILES.map(
        (p) => `            { Order: ${p.order}, Code: "${p.code}", Name: "${p.name}", Rate: ${p.rate.toFixed(2)} }`
    ).join(",\n");

    const platformsLines = PLATFORMS.map(
        (p) => `            { Value: "${p}" }`
    ).join(",\n");

    const categoriesLines = CATEGORIES.map(
        (c) => `            { Value: "${c}" }`
    ).join(",\n");

    const stageLines = STAGE_FILTERS.map(
        (s) => `            { Value: "${s}" }`
    ).join(",\n");

    const actLines = DEFAULT_ACTIVITIES.map(
        (a) =>
            `            { Order: ${a.order}, Name: "${a.name}", Coeff: ${a.coeff.toFixed(2)}, DefaultRate: ${a.defaultRate.toFixed(2)}, DefaultProfile: "${a.defaultProfile}", Kind: "${a.kind}" }`
    ).join(",\n");

    const rateLines = DEFAULT_COMPLEXITY_RATES.map(
        (r) =>
            `            { Category: "${r.category}", Complexity: "${r.complexity}", Opt: ${r.opt}, Pess: ${r.pess} }`
    ).join(",\n");

    return {
        profilesLines,
        platformsLines,
        categoriesLines,
        stageLines,
        actLines,
        rateLines
    };
}

function fxInitialPortfolioAutoSync() {
    return `If(
    !varInitialDataverseSyncDone,
    Set(varInitialDataverseSyncDone, true);
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos).Projeto")), 4)};
    Reset(s00_txtHdrProject);
    Reset(s00_txtHdrClient);
    Reset(s00_txtHdrCode);
    Set(varStatus, "Conectado diretamente às 8 tabelas atos_* do Microsoft Dataverse (" & CountRows(colPortfolioLive) & " orçamentos).")
)`;
}

function buildAppFxYaml() {
    const {
        profilesLines,
        platformsLines,
        categoriesLines,
        stageLines,
        actLines,
        rateLines
    } = buildStaticCatalogsLines();

    const zeroGuid = 'GUID("00000000-0000-0000-0000-000000000000")';

    const onStartBody = [
        `Set(varCurrentProjectId, ${BLANK_GUID_FX});`,
        `Set(varNewProjId, ${BLANK_GUID_FX});`,
        `Set(varSelectedReqId, ${BLANK_GUID_FX});`,
        `Set(varEditingItemId, ${BLANK_GUID_FX});`,
        `Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});`,
        `Set(varProjectStartDate, Today());`,
        `Set(varScheduleStartDate, Today());`,
        `Set(varSchedMinDate, Today());`,
        `Set(varSchedMaxDate, Today());`,
        `Set(varSchedSpanDays, 1);`,
        `Set(varStatus, "Conectado diretamente às 8 tabelas atos_* do Microsoft Dataverse.");`,
        `Set(varProjName, "Novo Orçamento");`,
        `Set(varClientName, "");`,
        `Set(varProposalCode, "");`,
        `Set(varStage, "Em Estimativa");`,
        `Set(varLcStage, "Em Estimativa");`,
        `Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));`,
        `Set(varSdmName, "");`,
        `Set(varSentSdmDate, "");`,
        `Set(varLcSentSdmAt, "");`,
        `Set(varClientRecipientName, "");`,
        `Set(varClientRecipientRole, "");`,
        `Set(varClientRecipientEmail, "");`,
        `Set(varSentClientDate, "");`,
        `Set(varLcSentClientAt, "");`,
        `Set(varDecisionDate, "");`,
        `Set(varLcDecisionAt, "");`,
        `Set(varDecisionNotes, "");`,
        `Set(varSelectedStageFilter, "Todas as etapas");`,
        `Set(varEditingItemKey, "");`,
        `Set(varDraftItemReqLabel, "");`,
        `Set(varDraftItemDesc, "");`,
        `Set(varDraftItemPlatform, "Dynamics 365 Sales");`,
        `Set(varDraftItemCat, "Desenvolvimento");`,
        `Set(varDraftItemComp, "Média");`,
        `Set(varSettingsTab, "FIN");`,
        `Set(varProposalTab, "OBJ_ESC");`,
        `Set(varTeamReqFilter, "Todos os requisitos");`,
        `Set(varSchedReqFilter, "Todos os requisitos");`,
        `Set(varSchedProfileFilter, "Todos os perfis");`,
        `Set(varCompCatFilter, "Todas as categorias");`,
        `Set(varNlqQuery, "Resumo do funil");`,
        `Set(varNlqIntentTitle, "Funil Executivo da Carteira");`,
        `Set(varNlqAnswer, "");`,
        `Set(varNlqHdrBadge, "ETAPA");`,
        `Set(varNlqHdr1, "ETAPA COMERCIAL");`,
        `Set(varNlqHdr2, "ORÇAMENTOS");`,
        `Set(varNlqHdr3, "HORAS MÉDIAS");`,
        `Set(varNlqHdr4, "VALOR TOTAL (R$)");`,
        `Set(varNlqHdr5, "% CARTEIRA");`,
        `Set(varMarginPct, 35);`,
        `Set(varSafetyPct, 40);`,
        `Set(varTaxPct, 11.05);`,
        `Set(varAdditionalPct, 5);`,
        `Set(varValidityDays, 30);`,
        `Set(varWorkHoursDay, 8);`,
        `Set(varObjective, "");`,
        `Set(varScope, "");`,
        `Set(varOutOfScope, "");`,
        `Set(varAssumptions, "");`,
        `Set(varResponsibilities, "");`,
        `Set(varDeliverables, "");`,
        `Set(varRisks, "");`,
        `Set(varPaymentTerms, "");`,
        `Set(varEstimatedDuration, "");`,
        `Set(varBillingMilestones, "");`,
        `Set(varTotalDirectAvgHours, 0);`,
        `Set(varOptSubHours, 0);`,
        `Set(varAvgSubHours, 0);`,
        `Set(varPessSubHours, 0);`,
        `Set(varOptSafetyHours, 0);`,
        `Set(varAvgSafetyHours, 0);`,
        `Set(varPessSafetyHours, 0);`,
        `Set(varOptRoundedHours, 0);`,
        `Set(varAvgRoundedHours, 0);`,
        `Set(varPessRoundedHours, 0);`,
        `Set(varOptBaseCost, 0);`,
        `Set(varAvgBaseCost, 0);`,
        `Set(varPessBaseCost, 0);`,
        `Set(varOptAdjustedCost, 0);`,
        `Set(varAvgAdjustedCost, 0);`,
        `Set(varPessAdjustedCost, 0);`,
        `Set(varOptEstimatedPrice, 0);`,
        `Set(varAvgEstimatedPrice, 0);`,
        `Set(varPessEstimatedPrice, 0);`,
        `ClearCollect(\n            colOfficialProfiles,\n${profilesLines}\n        );`,
        `ClearCollect(\n            colPlatforms,\n${platformsLines}\n        );`,
        `ClearCollect(\n            colCategories,\n${categoriesLines}\n        );`,
        `ClearCollect(\n            colStageFilters,\n${stageLines}\n        );`,
        `ClearCollect(\n            colDefaultActivityDefs,\n${actLines}\n        );`,
        `ClearCollect(colActivityDefs, colDefaultActivityDefs);`,
        `ClearCollect(\n            colProjectTaxes,\n            { Name: "PIS", Percent: 0.0065 },\n            { Name: "COFINS", Percent: 0.03 },\n            { Name: "Tributos adicionais não detalhados", Percent: 0.074 }\n        );`,
        `ClearCollect(\n            colDefaultComplexityRates,\n${rateLines}\n        );`,
        `ClearCollect(colEffectiveRates, colDefaultComplexityRates);`,
        `ClearCollect(\n            colMasterProfiles,\n            ForAll(\n                colOfficialProfiles As _opInit,\n                {\n                    Order: _opInit.Order,\n                    Code: _opInit.Code,\n                    Name: _opInit.Name,\n                    Rate: _opInit.Rate,\n                    Capacity: 1,\n                    DailyHours: 8\n                }\n            )\n        );`,
        `ClearCollect(colEffectiveProfiles, colMasterProfiles);`,
        `ClearCollect(colGlobalProfiles, colMasterProfiles);`,
        `ClearCollect(colPrevProjectOnlyProfiles, Filter(colMasterProfiles, false));`,
        `ClearCollect(\n            colFunnelStages,\n            ForAll(\n                Table(\n                    { StageOrder: 1, Stage: "Em Estimativa" },\n                    { StageOrder: 2, Stage: "Em Revisão SDM" },\n                    { StageOrder: 3, Stage: "Enviada ao Cliente" },\n                    { StageOrder: 4, Stage: "Go" },\n                    { StageOrder: 5, Stage: "No-Go" }\n                ) As _fsInit,\n                {\n                    StageOrder: _fsInit.StageOrder,\n                    Stage: _fsInit.Stage,\n                    StageCount: 0,\n                    StageHours: 0,\n                    StageValue: 0,\n                    SharePct: 0\n                }\n            )\n        );`,
        `Set(varFunnelMaxStageValue, 1);`,
        `ClearCollect(\n            colPortfolioLive,\n            {\n                ProjectId: ${zeroGuid},\n                ProposalCode: "",\n                Name: "",\n                Client: "",\n                StartDate: Today(),\n                Stage: "",\n                SdmName: "",\n                ClientRecipientName: "",\n                ClientRecipientRole: "",\n                ClientRecipientEmail: "",\n                EstimationStartedAt: "",\n                SentToSdmAt: "",\n                SentToClientAt: "",\n                DecisionAt: "",\n                DecisionNotes: "",\n                MarginPct: 0,\n                SafetyPct: 0,\n                TaxPct: 0,\n                AdditionalPct: 0,\n                AverageHours: 0,\n                EstimatedPrice: 0\n            }\n        );`,
        `Clear(colPortfolioLive);`,
        `ClearCollect(\n            colProjReqs,\n            {\n                Requisito: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                'Código RQ': "",\n                Título: "",\n                Descrição: "",\n                Ordem: 1\n            }\n        );`,
        `Clear(colProjReqs);`,
        `ClearCollect(\n            colProjItemsRaw,\n            {\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                HasMeasuredOpt: false,\n                MeasuredPess: 0,\n                HasMeasuredPess: false\n            }\n        );`,
        `Clear(colProjItemsRaw);`,
        `ClearCollect(\n            colProjItems,\n            {\n                RowKey: "",\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                ReqCode: "",\n                ReqTitle: "",\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                MeasuredPess: 0,\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                Bucket: ""\n            }\n        );`,
        `Clear(colProjItems);`,
        `ClearCollect(\n            colProjEstimates,\n            {\n                'Estimativa de Atividade': ${zeroGuid},\n                EstimateId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                'Código RQ': "",\n                Ordem: 1,\n                'Nome da atividade': "",\n                'Tipo de atividade': "",\n                'Esforço otimista (h)': 0,\n                'Esforço provável (h)': 0,\n                'Esforço pessimista (h)': 0,\n                'Horas ajustadas': 0,\n                HasAdjustedHours: false,\n                AdjustedHoursVal: 0,\n                ProfileId: ${zeroGuid},\n                ProfileName: "",\n                ProfileSaleRate: 0,\n                ProfileCostRate: 0\n            }\n        );`,
        `Clear(colProjEstimates);`,
        `ClearCollect(\n            colProjHolidays,\n            {\n                HolidayId: ${zeroGuid},\n                'Nome do feriado': "",\n                'Data do feriado': Today(),\n                ProjectRefId: ${zeroGuid},\n                IsGlobal: true\n            }\n        );`,
        `Clear(colProjHolidays);`,
        `ClearCollect(\n            colProjSchedule,\n            {\n                ScheduleId: "",\n                LineIdentifier: "",\n                ReqCode: "",\n                ReqTitle: "",\n                ReqOrder: 1,\n                ActivityOrder: 1,\n                ActivityName: "",\n                ProfileName: "",\n                Hours: 0,\n                ParallelGroup: 1,\n                StartDate: Today(),\n                EndDate: Today()\n            }\n        );`,
        `Clear(colProjSchedule);`,
        `ClearCollect(\n            colReqDirectSummary,\n            {\n                ReqId: ${zeroGuid},\n                Order: 1,\n                Code: "",\n                Title: "",\n                FuncO: 0,\n                FuncP: 0,\n                DevO: 0,\n                DevP: 0,\n                InstO: 0,\n                InstP: 0,\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                ItemCount: 0,\n                SharePct: 0\n            }\n        );`,
        `Clear(colReqDirectSummary);`,
        `ClearCollect(\n            colCalcMatrix,\n            {\n                ReqId: ${zeroGuid},\n                ReqCode: "",\n                ActivityOrder: 1,\n                ActivityName: "",\n                ProfileName: "",\n                Rate: 0,\n                RawOptHours: 0,\n                RawAvgHours: 0,\n                RawPessHours: 0,\n                OptHours: 0,\n                AvgHours: 0,\n                PessHours: 0,\n                OptCost: 0,\n                AvgCost: 0,\n                PessCost: 0,\n                HasOverride: false\n            }\n        );`,
        `Clear(colCalcMatrix);`,
        `ClearCollect(\n            colOverviewActivities,\n            {\n                Order: 1,\n                RowKind: "",\n                ActivityName: "",\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                Rate: 0,\n                AvgCost: 0\n            }\n        );`,
        `Clear(colOverviewActivities);`,
        `ClearCollect(\n            colSavedAssignments,\n            { RequirementCode: "", ActivityName: "", ProfessionalProfile: "", HasOverride: false, HoursOverride: 0 }\n        );`,
        `Clear(colSavedAssignments);`,
        `ClearCollect(\n            colNlqRows,\n            { RowOrder: 1, Badge: "", Col1: "", Col2: "", Col3: "", Col4: "", Col5: "", Highlight: false }\n        );`,
        `Clear(colNlqRows);`,
        `Set(varInitialDataverseSyncDone, false)`
    ].join("\n");

    const indentedOnStart = onStartBody
        .split(/\r?\n/)
        .map((ln, idx) => (idx === 0 ? `        =${ln}` : `        ${ln}`))
        .join("\n");

    return `App As appinfo:
    BackEnabled: =true
    OnStart: |-
${indentedOnStart}
    StartScreen: =ScrPortfolio
    Theme: =PowerAppsTheme

    Host As hostControl.DefaultHostControlVariant:
        OnCancel: =false
        OnEdit: =false
        OnNew: =false
        OnSave: =false
        OnView: =false
`;
}

module.exports = {
    fxRefreshMasterCatalogs,
    fxRefreshFunnelSummary,
    fxReloadProjectReqs,
    fxReloadProjectItemsRaw,
    fxReloadProjectEstimates,
    fxReloadProjectHolidays,
    fxReloadProjectSchedule,
    fxBuildPortfolioLive,
    fxRecalculateMemory,
    fxLoadProjectAndRecalc,
    fxSyncRequirementEstimatesUpsertOnly,
    fxSyncRequirementEstimates,
    fxSyncAllEstimatesToDataverse,
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxCreateNewBudgetQuick,
    fxInitialPortfolioAutoSync,
    buildAppFxYaml
};
