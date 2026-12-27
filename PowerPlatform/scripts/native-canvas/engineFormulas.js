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
    ACCELERATOR_TEMPLATES,
    BLANK_GUID_FX,
    BLANK_NUMBER_FX,
    BLANK_DATE_FX,
    indentLines
} = require("./constants");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function fxRefreshMasterCatalogs() {
    return `ClearCollect(colEffectiveRates, colDefaultComplexityRates);
ClearCollect(
    colMasterProfiles,
    ForAll(
        colOfficialProfiles As _opFb,
        {
            Order: _opFb.Order,
            Code: _opFb.Code,
            Name: _opFb.Name,
            Rate: _opFb.Rate,
            Capacity: 1,
            DailyHours: 8
        }
    )
);
IfError(
    If(
        CountRows('Taxas de Complexidade') > 0,
        CountRows(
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
            )
        ) >= 0,
        true
    ),
    false
);
IfError(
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
        CountRows(
            ClearCollect(
                colMasterProfiles,
                Ungroup(
                    Table(
                        {
                            Items: ForAll(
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
                        },
                        {
                            Items: With(
                                {
                                    _extraProfs: Filter(
                                        _dvProfsScalar,
                                        !IsBlank(Trim(ProfName)) &&
                                        IsBlank(LookUp(colOfficialProfiles, Lower(Trim(Name)) = Lower(Trim(ProfName))))
                                    )
                                },
                                If(
                                    CountRows(_extraProfs) > 0,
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
                                    ),
                                    Filter(colMasterProfiles, false)
                                )
                            )
                        }
                    ),
                    Items
                )
            )
        ) >= 0
    ),
    false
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
    return `If(
    !IsBlank(varCurrentProjectId),
    ClearCollect(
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
    ),
    Clear(colProjReqs)
);`;
}

function fxReloadProjectItemsRaw() {
    return `If(
    CountRows(colProjReqs) > 0,
    ClearCollect(
        colProjItemsRaw,
        Ungroup(
            ForAll(
                colProjReqs As _rqIdRef,
                {
                    Items: ForAll(
                        Filter('FitGap Items', Requisito.Requisito = _rqIdRef.ReqId) As _fi,
                        {
                            ItemId: _fi.'FitGap Item (atos_fitgapitemid)',
                            ReqId: _rqIdRef.ReqId,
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
                    )
                }
            ),
            Items
        )
    ),
    Clear(colProjItemsRaw)
);`;
}

function fxReloadProjectEstimates() {
    return `If(
    CountRows(colProjReqs) > 0,
    ClearCollect(
        colProjEstimates,
        Ungroup(
            ForAll(
                colProjReqs As _rqEstRef,
                {
                    Items: ForAll(
                        Filter('Estimativas de Atividade', Requisito.Requisito = _rqEstRef.ReqId) As _ea,
                        {
                            'Estimativa de Atividade': _ea.'Estimativa de Atividade',
                            EstimateId: _ea.'Estimativa de Atividade',
                            ReqId: _rqEstRef.ReqId,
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
                            ProfileId: If(!IsBlank(_ea.'Perfil Profissional'), _ea.'Perfil Profissional'.'Perfil Profissional', ${BLANK_GUID_FX}),
                            ProfileName: If(!IsBlank(_ea.'Perfil Profissional'), Coalesce(_ea.'Perfil Profissional'.'Nome do perfil', ""), ""),
                            ProfileSaleRate: If(!IsBlank(_ea.'Perfil Profissional') && !IsBlank(_ea.'Perfil Profissional'.'Valor de venda por hora'), Value(_ea.'Perfil Profissional'.'Valor de venda por hora'), 0),
                            ProfileCostRate: If(!IsBlank(_ea.'Perfil Profissional') && !IsBlank(_ea.'Perfil Profissional'.'Custo por hora'), Value(_ea.'Perfil Profissional'.'Custo por hora'), 0)
                        }
                    )
                }
            ),
            Items
        )
    ),
    Clear(colProjEstimates)
);`;
}

function fxReloadProjectHolidays() {
    return `ClearCollect(
    colProjHolidays,
    ForAll(
        Filter(
            Feriados,
            IsBlank('Projeto (vazio = global)') ||
            (!IsBlank(varCurrentProjectId) && 'Projeto (vazio = global)'.Projeto = varCurrentProjectId)
        ) As _hol,
        {
            HolidayId: _hol.Feriado,
            'Nome do feriado': Coalesce(_hol.'Nome do feriado', "Feriado"),
            'Data do feriado': If(
                !IsBlank(_hol.'Data do feriado'),
                Date(Year(_hol.'Data do feriado'), Month(_hol.'Data do feriado'), Day(_hol.'Data do feriado')),
                ${BLANK_DATE_FX}
            ),
            ProjectRefId: If(!IsBlank(_hol.'Projeto (vazio = global)'), _hol.'Projeto (vazio = global)'.Projeto, ${BLANK_GUID_FX}),
            IsGlobal: IsBlank(_hol.'Projeto (vazio = global)')
        }
    )
);`;
}

function fxReloadProjectSchedule() {
    return `Set(
    varScheduleStartDate,
    Coalesce(varProjectStartDate, Today())
);
If(
    CountRows(colProjEstimates) > 0,
    ClearCollect(
        colProjSchedule,
        Sort(
            Sort(
                Sort(
                    ForAll(
                        Filter(
                            ForAll(
                                Filter('Item de Cronogramas', StartsWith('Identificador da Linha', "FITGAP|")) As _sc,
                                {
                                    ScheduleId: Text(_sc.'Item de Cronograma'),
                                    SchedEstimateId: If(
                                        !IsBlank(_sc.'Estimativa de Atividade'),
                                        _sc.'Estimativa de Atividade'.'Estimativa de Atividade',
                                        ${BLANK_GUID_FX}
                                    ),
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
                            !IsBlank(SchedEstimateId) && !IsBlank(LookUp(colProjEstimates, EstimateId = SchedEstimateId)) && StartsWith(LineIdentifier, "FITGAP|")
                        ) As _sr,
                        With(
                            {
                                _estMatch: LookUp(colProjEstimates, EstimateId = _sr.SchedEstimateId)
                            },
                            With(
                                {
                                    _rqMatch: If(!IsBlank(_estMatch), LookUp(colProjReqs, ReqId = _estMatch.ReqId), Blank()),
                                    _sDate: Coalesce(_sr.StartDateRaw, varScheduleStartDate),
                                    _eDateRaw: Coalesce(_sr.EndDateRaw, _sr.StartDateRaw, varScheduleStartDate)
                                },
                                {
                                    ScheduleId: _sr.ScheduleId,
                                    LineIdentifier: _sr.LineIdentifier,
                                    ReqCode: Coalesce(
                                        If(!IsBlank(_estMatch) && !IsBlank(Trim(_estMatch.'Código RQ')), _estMatch.'Código RQ', Blank()),
                                        If(!IsBlank(_rqMatch) && !IsBlank(Trim(_rqMatch.'Código RQ')), _rqMatch.'Código RQ', Blank()),
                                        "RQ-01"
                                    ),
                                    ReqTitle: If(!IsBlank(_rqMatch), Coalesce(_rqMatch.Título, ""), ""),
                                    ReqOrder: If(!IsBlank(_rqMatch), Coalesce(_rqMatch.Ordem, 1), 1),
                                    ActivityOrder: Coalesce(_sr.Ordem, If(!IsBlank(_estMatch), _estMatch.Ordem, Blank()), 1),
                                    ActivityName: If(!IsBlank(_estMatch) && !IsBlank(Trim(_estMatch.'Nome da atividade')), _estMatch.'Nome da atividade', "Atividade"),
                                    ProfileName: If(!IsBlank(_estMatch) && !IsBlank(Trim(_estMatch.ProfileName)), _estMatch.ProfileName, "Senior AD04"),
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
                    ActivityOrder,
                    SortOrder.Ascending
                ),
                ReqOrder,
                SortOrder.Ascending
            ),
            StartDate,
            SortOrder.Ascending
        )
    ),
    Clear(colProjSchedule)
);
If(
    CountRows(colProjSchedule) > 0,
    Set(varSchedMinDate, Coalesce(First(Sort(colProjSchedule, StartDate, SortOrder.Ascending)).StartDate, varScheduleStartDate));
    Set(varSchedMaxDate, Coalesce(First(Sort(colProjSchedule, EndDate, SortOrder.Descending)).EndDate, varScheduleStartDate));
    Set(varSchedSpanDays, Max(1, DateDiff(varSchedMinDate, varSchedMaxDate, TimeUnit.Days) + 1)),
    Set(varSchedMinDate, varScheduleStartDate);
    Set(varSchedMaxDate, varScheduleStartDate);
    Set(varSchedSpanDays, 1)
);
${fxComputeScheduleBottlenecks()}`;
}

function fxComputeScheduleBottlenecks() {
    return `With(
    {
        _rawLoads: Filter(
            ForAll(
                colEffectiveProfiles As _epB,
                With(
                    {
                        _totH: Round(
                            Coalesce(
                                Sum(
                                    Filter(colCalcMatrix, Lower(Trim(ProfileName)) = Lower(Trim(_epB.Name))),
                                    AvgHours
                                ),
                                0
                            ),
                            1
                        ),
                        _capB: Max(1, RoundDown(Coalesce(_epB.Capacity, 1), 0)),
                        _dayHB: Max(1, Coalesce(varWorkHoursDay, _epB.DailyHours, 8))
                    },
                    With(
                        {
                            _estD: If(_totH > 0, RoundUp(_totH / (_capB * _dayHB), 0), 0),
                            _plusD: If(_totH > 0, RoundUp(_totH / ((_capB + 1) * _dayHB), 0), 0)
                        },
                        {
                            ProfileName: _epB.Name,
                            TotalHours: _totH,
                            Capacity: _capB,
                            DailyHours: _dayHB,
                            EstDays: _estD,
                            DaysWithPlusOne: _plusD,
                            DaysSaved: Max(0, _estD - _plusD)
                        }
                    )
                )
            ),
            TotalHours > 0
        )
    },
    With(
        {
            _maxEstD: Coalesce(Max(_rawLoads, EstDays), 0)
        },
        ClearCollect(
            colScheduleBottlenecks,
            Sort(
                ForAll(
                    _rawLoads As _rl,
                    {
                        ProfileName: _rl.ProfileName,
                        TotalHours: _rl.TotalHours,
                        Capacity: _rl.Capacity,
                        DailyHours: _rl.DailyHours,
                        EstDays: _rl.EstDays,
                        DaysWithPlusOne: _rl.DaysWithPlusOne,
                        DaysSaved: _rl.DaysSaved,
                        IsCritical: _maxEstD > 0 && _rl.EstDays = _maxEstD
                    }
                ),
                EstDays,
                SortOrder.Descending
            )
        )
    )
);`;
}

function fxBuildPortfolioLive() {
    return `ClearCollect(
    colPortfolioLive,
    ForAll(
        Filter(Projetos, !IsBlank(Projeto)) As _p,
        With(
            {
                _rawGov: Coalesce(_p.'Governança comercial', "{}"),
                _rawCfg: Coalesce(_p.'Configurações da proposta', "{}"),
                mVal: If(!IsBlank(_p.'Margem (%)'), Value(_p.'Margem (%)'), 35),
                sVal: If(!IsBlank(_p.'Coeficiente de segurança (%)'), Value(_p.'Coeficiente de segurança (%)'), 40),
                tVal: If(!IsBlank(_p.'Impostos (%)'), Value(_p.'Impostos (%)'), 11.05),
                aVal: If(!IsBlank(_p.'Adicional (%)'), Value(_p.'Adicional (%)'), 5)
            },
            With(
                {
                    _gov: IfError(ParseJSON(If(IsBlank(Trim(_rawGov)), "{}", _rawGov)), ParseJSON("{}")),
                    _cfg: IfError(ParseJSON(_rawCfg), ParseJSON("{}"))
                },
                With(
                    {
                        _stRaw: Coalesce(
                            If(!IsBlank(Trim(_p.'Etapa comercial')), Trim(_p.'Etapa comercial'), Blank()),
                            IfError(Text(_gov.Stage), Blank()),
                            IfError(Text(_gov.stage), Blank()),
                            IfError(Text(_cfg.Lifecycle.Stage), Blank()),
                            IfError(Text(_cfg.Lifecycle.stage), Blank()),
                            IfError(Text(_cfg.lifecycle.Stage), Blank()),
                            IfError(Text(_cfg.lifecycle.stage), Blank()),
                            "Em Estimativa"
                        ),
                        _estAtRaw: Coalesce(
                            IfError(Text(_gov.EstimationStartedAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.EstimationStartedAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.estimationStartedAt), Blank()),
                            IfError(Text(_cfg.lifecycle.EstimationStartedAt), Blank()),
                            IfError(Text(_cfg.lifecycle.estimationStartedAt), Blank()),
                            If(!IsBlank(_p.'Data de início'), Text(_p.'Data de início', "yyyy-mm-dd"), "")
                        ),
                        _sdmAtRaw: Coalesce(
                            IfError(Text(_gov.SentToSdmAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.SentToSdmAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.sentToSdmAt), Blank()),
                            IfError(Text(_cfg.lifecycle.SentToSdmAt), Blank()),
                            IfError(Text(_cfg.lifecycle.sentToSdmAt), Blank()),
                            ""
                        ),
                        _cliAtRaw: Coalesce(
                            IfError(Text(_gov.SentToClientAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.SentToClientAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.sentToClientAt), Blank()),
                            IfError(Text(_cfg.lifecycle.SentToClientAt), Blank()),
                            IfError(Text(_cfg.lifecycle.sentToClientAt), Blank()),
                            ""
                        ),
                        _valDaysRaw: If(
                            IfError(!IsBlank(_gov.ValidityDays), false),
                            Max(1, IfError(Value(_gov.ValidityDays), 30)),
                            IfError(!IsBlank(_cfg.ValidityDays), false),
                            Max(1, IfError(Value(_cfg.ValidityDays), 30)),
                            IfError(!IsBlank(_cfg.validityDays), false),
                            Max(1, IfError(Value(_cfg.validityDays), 30)),
                            IfError(!IsBlank(_cfg.ProposalDetails.ValidityDays), false),
                            Max(1, IfError(Value(_cfg.ProposalDetails.ValidityDays), 30)),
                            30
                        )
                    },
                    With(
                        {
                            _refIso: If(
                                _stRaw = "Enviada ao Cliente" && !IsBlank(Trim(_cliAtRaw)),
                                Trim(_cliAtRaw),
                                _stRaw = "Em Revisão SDM" && !IsBlank(Trim(_sdmAtRaw)),
                                Trim(_sdmAtRaw),
                                Trim(_estAtRaw)
                            )
                        },
                        With(
                            {
                                _daysStage: If(
                                    _stRaw = "Go" || _stRaw = "No-Go",
                                    0,
                                    Len(_refIso) >= 10,
                                    Max(
                                        0,
                                        IfError(
                                            DateDiff(
                                                Date(Value(Left(_refIso, 4)), Value(Mid(_refIso, 6, 2)), Value(Mid(_refIso, 9, 2))),
                                                Today(),
                                                TimeUnit.Days
                                            ),
                                            0
                                        )
                                    ),
                                    0
                                )
                            },
                            With(
                                {
                                    _daysExp: If(_stRaw = "Enviada ao Cliente", _valDaysRaw - _daysStage, 999)
                                },
                                With(
                                    {
                                        _slaStatus: If(
                                            _stRaw = "Go" || _stRaw = "No-Go",
                                            "CONCLUIDO",
                                            (_stRaw = "Enviada ao Cliente" && _daysExp <= 5) || (_stRaw <> "Em Estimativa" && _daysStage >= 15) || _daysStage >= 21,
                                            "CRITICO",
                                            (_stRaw = "Enviada ao Cliente" && _daysExp <= 10) || _daysStage >= 7,
                                            "ATENCAO",
                                            "NO_PRAZO"
                                        )
                                    },
                                    {
                                        ProjectId: _p.Projeto,
                                        ProposalCode: With(
                                            {
                                                _pCode: Coalesce(
                                                    If(!IsBlank(Trim(_p.'Código da proposta')), Trim(_p.'Código da proposta'), Blank()),
                                                    IfError(Text(_gov.ProposalCode), Blank()),
                                                    IfError(Text(_cfg.ProposalCode), Blank()),
                                                    IfError(Text(_cfg.code), Blank())
                                                )
                                            },
                                            If(!IsBlank(_pCode), _pCode, "S/C")
                                        ),
                                        Name: Coalesce(_p.'Nome do projeto', "(Sem nome)"),
                                        Client: Coalesce(_p.Cliente, "-"),
                                        StartDate: If(
                                            !IsBlank(_p.'Data de início'),
                                            Date(Year(_p.'Data de início'), Month(_p.'Data de início'), Day(_p.'Data de início')),
                                            ${BLANK_DATE_FX}
                                        ),
                                        Stage: _stRaw,
                                        SdmName: Coalesce(
                                            If(!IsBlank(Trim(_p.'SDM responsável')), Trim(_p.'SDM responsável'), Blank()),
                                            IfError(Text(_gov.SdmName), Blank()),
                                            IfError(Text(_cfg.Lifecycle.SdmName), Blank()),
                                            IfError(Text(_cfg.Lifecycle.sdmName), Blank()),
                                            IfError(Text(_cfg.lifecycle.SdmName), Blank()),
                                            IfError(Text(_cfg.lifecycle.sdmName), Blank()),
                                            "-"
                                        ),
                                        ClientRecipientName: Coalesce(
                                            If(!IsBlank(Trim(_p.'Destinatário no cliente')), Trim(_p.'Destinatário no cliente'), Blank()),
                                            IfError(Text(_gov.ClientRecipientName), Blank()),
                                            IfError(Text(_cfg.Lifecycle.ClientRecipientName), Blank()),
                                            IfError(Text(_cfg.Lifecycle.clientRecipientName), Blank()),
                                            IfError(Text(_cfg.lifecycle.ClientRecipientName), Blank()),
                                            IfError(Text(_cfg.lifecycle.clientRecipientName), Blank()),
                                            "-"
                                        ),
                                        ClientRecipientRole: Coalesce(
                                            IfError(Text(_gov.ClientRecipientRole), Blank()),
                                            IfError(Text(_cfg.Lifecycle.ClientRecipientRole), Blank()),
                                            IfError(Text(_cfg.Lifecycle.clientRecipientRole), Blank()),
                                            IfError(Text(_cfg.lifecycle.ClientRecipientRole), Blank()),
                                            IfError(Text(_cfg.lifecycle.clientRecipientRole), Blank()),
                                            ""
                                        ),
                                        ClientRecipientEmail: Coalesce(
                                            IfError(Text(_gov.ClientRecipientEmail), Blank()),
                                            IfError(Text(_cfg.Lifecycle.ClientRecipientEmail), Blank()),
                                            IfError(Text(_cfg.Lifecycle.clientRecipientEmail), Blank()),
                                            IfError(Text(_cfg.lifecycle.ClientRecipientEmail), Blank()),
                                            IfError(Text(_cfg.lifecycle.clientRecipientEmail), Blank()),
                                            ""
                                        ),
                                        EstimationStartedAt: _estAtRaw,
                                        SentToSdmAt: _sdmAtRaw,
                                        SentToClientAt: _cliAtRaw,
                                        DecisionAt: Coalesce(
                                            IfError(Text(_gov.DecisionAt), Blank()),
                                            IfError(Text(_cfg.Lifecycle.DecisionAt), Blank()),
                                            IfError(Text(_cfg.Lifecycle.decisionAt), Blank()),
                                            IfError(Text(_cfg.lifecycle.DecisionAt), Blank()),
                                            IfError(Text(_cfg.lifecycle.decisionAt), Blank()),
                                            ""
                                        ),
                                        DecisionNotes: Coalesce(
                                            IfError(Text(_gov.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.Lifecycle.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.Lifecycle.decisionNotes), Blank()),
                                            IfError(Text(_cfg.lifecycle.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.lifecycle.decisionNotes), Blank()),
                                            ""
                                        ),
                                        MarginPct: Round(If(Abs(mVal) > 1, mVal, mVal * 100), 2),
                                        SafetyPct: Round(If(Abs(sVal) > 1, sVal, sVal * 100), 2),
                                        TaxPct: Round(If(Abs(tVal) > 1, tVal, tVal * 100), 4),
                                        AdditionalPct: Round(If(Abs(aVal) > 1, aVal, aVal * 100), 2),
                                        AverageHours: If(
                                            IfError(!IsBlank(_cfg.CachedSummary.AverageHours), false),
                                            IfError(Value(_cfg.CachedSummary.AverageHours), 0),
                                            IfError(!IsBlank(_cfg.cachedSummary.averageHours), false),
                                            IfError(Value(_cfg.cachedSummary.averageHours), 0),
                                            0
                                        ),
                                        EstimatedPrice: If(
                                            IfError(!IsBlank(_cfg.CachedSummary.EstimatedPrice), false),
                                            IfError(Value(_cfg.CachedSummary.EstimatedPrice), 0),
                                            IfError(!IsBlank(_cfg.cachedSummary.estimatedPrice), false),
                                            IfError(Value(_cfg.cachedSummary.estimatedPrice), 0),
                                            0
                                        ),
                                        ValidityDays: _valDaysRaw,
                                        DaysInStage: _daysStage,
                                        DaysToExpire: _daysExp,
                                        SlaStatus: _slaStatus,
                                        SlaLabel: If(Len(Coalesce(_p.'Governança comercial', "")) < 0, "", "") & If(
                                            _slaStatus = "CONCLUIDO",
                                            "Concluído",
                                            _slaStatus = "CRITICO",
                                            If(
                                                _stRaw = "Enviada ao Cliente" && _daysExp <= 5,
                                                If(_daysExp < 0, "Expirada (" & Text(Abs(_daysExp)) & "d)", "Vence em " & Text(_daysExp) & "d"),
                                                "SLA Crítico (" & Text(_daysStage) & "d)"
                                            ),
                                            _slaStatus = "ATENCAO",
                                            If(
                                                _stRaw = "Enviada ao Cliente" && _daysExp <= 10,
                                                "Validade " & Text(_daysExp) & "d",
                                                "Atenção (" & Text(_daysStage) & "d)"
                                            ),
                                            "No Prazo (" & Text(_daysStage) & "d)"
                                        )
                                    }
                                )
                            )
                        )
                    )
                )
            )
        )
    )
);
If(
    CountRows(Filter(colPortfolioLive, AverageHours <= 0 || EstimatedPrice <= 0)) > 0,
    Clear(colPortfolioEnriched);
    IfError(
        CountRows(
            ClearCollect(
                colPortfolioEnriched,
                With(
                    {
                        _allReqs: ForAll(
                            Filter(Requisitos, !IsBlank(Requisito)) As _ar,
                            {
                                ReqId: _ar.Requisito,
                                ProjId: If(!IsBlank(_ar.Projeto), _ar.Projeto.Projeto, ${BLANK_GUID_FX})
                            }
                        ),
                        _allEsts: ForAll(
                            Filter('Estimativas de Atividade', !IsBlank('Estimativa de Atividade')) As _ae,
                            {
                                ReqId: If(!IsBlank(_ae.Requisito), _ae.Requisito.Requisito, ${BLANK_GUID_FX}),
                                ActName: Coalesce(_ae.'Nome da atividade', _ae.'Tipo de atividade', ""),
                                HasOptPess: !IsBlank(_ae.'Esforço otimista (h)') && !IsBlank(_ae.'Esforço pessimista (h)'),
                                OptHrs: If(!IsBlank(_ae.'Esforço otimista (h)'), Value(_ae.'Esforço otimista (h)'), 0),
                                PessHrs: If(!IsBlank(_ae.'Esforço pessimista (h)'), Value(_ae.'Esforço pessimista (h)'), 0),
                                ProbHrs: If(!IsBlank(_ae.'Esforço provável (h)'), Value(_ae.'Esforço provável (h)'), 0),
                                HasAdj: !IsBlank(_ae.'Horas ajustadas'),
                                AdjHrs: If(!IsBlank(_ae.'Horas ajustadas'), Value(_ae.'Horas ajustadas'), 0),
                                ProfName: If(!IsBlank(_ae.'Perfil Profissional'), Coalesce(_ae.'Perfil Profissional'.'Nome do perfil', ""), ""),
                                ProfSale: If(!IsBlank(_ae.'Perfil Profissional') && !IsBlank(_ae.'Perfil Profissional'.'Valor de venda por hora'), Value(_ae.'Perfil Profissional'.'Valor de venda por hora'), 0),
                                ProfCost: If(!IsBlank(_ae.'Perfil Profissional') && !IsBlank(_ae.'Perfil Profissional'.'Custo por hora'), Value(_ae.'Perfil Profissional'.'Custo por hora'), 0)
                            }
                        ),
                        _allItems: ForAll(
                            Filter('FitGap Items', !IsBlank('FitGap Item (atos_fitgapitemid)')) As _ai,
                            {
                                ReqId: If(!IsBlank(_ai.Requisito), _ai.Requisito.Requisito, ${BLANK_GUID_FX}),
                                Cat: Coalesce(_ai.Categoria, "Desenvolvimento"),
                                Comp: Coalesce(_ai.Complexidade, "Média"),
                                HasMeasOpt: !IsBlank(_ai.'Horas otimistas medidas') && Value(_ai.'Horas otimistas medidas') > 0,
                                MeasOpt: If(!IsBlank(_ai.'Horas otimistas medidas'), Value(_ai.'Horas otimistas medidas'), 0),
                                HasMeasPess: !IsBlank(_ai.'Horas pessimistas medidas') && Value(_ai.'Horas pessimistas medidas') > 0,
                                MeasPess: If(!IsBlank(_ai.'Horas pessimistas medidas'), Value(_ai.'Horas pessimistas medidas'), 0)
                            }
                        )
                    },
                    ForAll(
                        colPortfolioLive As _pl,
                        With(
                            {
                                _sFracP: If(Abs(_pl.SafetyPct) > 1, _pl.SafetyPct / 100, _pl.SafetyPct),
                                _mFracP: If(Abs(_pl.MarginPct) > 1, _pl.MarginPct / 100, _pl.MarginPct),
                                _tFracP: If(Abs(_pl.TaxPct) > 1, _pl.TaxPct / 100, _pl.TaxPct),
                                _aFracP: If(Abs(_pl.AdditionalPct) > 1, _pl.AdditionalPct / 100, _pl.AdditionalPct),
                                _pReqs: Filter(_allReqs, !IsBlank(ProjId) && ProjId = _pl.ProjectId)
                            },
                            With(
                                {
                                    _pEsts: Ungroup(
                                        ForAll(
                                            _pReqs As _prq,
                                            {
                                                Items: Filter(_allEsts, !IsBlank(ReqId) && ReqId = _prq.ReqId)
                                            }
                                        ),
                                        Items
                                    ),
                                    _pItems: Ungroup(
                                        ForAll(
                                            _pReqs As _prq2,
                                            {
                                                Items: Filter(_allItems, !IsBlank(ReqId) && ReqId = _prq2.ReqId)
                                            }
                                        ),
                                        Items
                                    )
                                },
                                With(
                                    {
                                        _liveCalc: If(
                                            _pl.AverageHours > 0 && _pl.EstimatedPrice > 0,
                                            {
                                                Hrs: _pl.AverageHours,
                                                Price: _pl.EstimatedPrice
                                            },
                                            CountRows(_pEsts) > 0,
                                            With(
                                                {
                                                    _estScored: ForAll(
                                                        _pEsts As _e,
                                                        With(
                                                            {
                                                                _effH: If(_e.HasAdj, _e.AdjHrs, _e.HasOptPess, (_e.OptHrs + _e.PessHrs) / 2, _e.ProbHrs),
                                                                _mpMatch: LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_e.ProfName))),
                                                                _adMatch: LookUp(colDefaultActivityDefs, Lower(Trim(Name)) = Lower(Trim(_e.ActName)))
                                                            },
                                                            With(
                                                                {
                                                                    _effR: If(
                                                                        !IsBlank(_mpMatch) && _mpMatch.Rate > 0,
                                                                        _mpMatch.Rate,
                                                                        _e.ProfSale > 0,
                                                                        _e.ProfSale,
                                                                        _e.ProfCost > 0,
                                                                        _e.ProfCost,
                                                                        !IsBlank(_adMatch) && _adMatch.DefaultRate > 0,
                                                                        _adMatch.DefaultRate,
                                                                        115.68
                                                                    )
                                                                },
                                                                {
                                                                    EffH: _effH,
                                                                    EffCost: _effH * _effR
                                                                }
                                                            )
                                                        )
                                                    )
                                                },
                                                With(
                                                    {
                                                        _subMEst: Coalesce(Sum(_estScored, EffH), 0),
                                                        _costMEst: Coalesce(Sum(_estScored, EffCost), 0)
                                                    },
                                                    {
                                                        Hrs: Round((_subMEst * (1 + _sFracP) + 0.000001) * 2, 0) / 2,
                                                        Price: Round((_costMEst * (1 + _sFracP) * (1 + _aFracP) * (1 + _mFracP)) / Max(0.01, 1 - _tFracP), 2)
                                                    }
                                                )
                                            ),
                                            CountRows(_pItems) > 0,
                                            With(
                                                {
                                                    _itScored: ForAll(
                                                        _pItems As _pi,
                                                        With(
                                                            {
                                                                _rtMatch: Coalesce(
                                                                    LookUp(
                                                                        colEffectiveRates,
                                                                        Lower(Trim(Category)) = Lower(Trim(_pi.Cat)) && Lower(Trim(Complexity)) = Lower(Trim(_pi.Comp))
                                                                    ),
                                                                    LookUp(colEffectiveRates, Lower(Trim(Category)) = Lower(Trim(_pi.Cat))),
                                                                    First(colEffectiveRates)
                                                                ),
                                                                _cLow: Lower(Trim(_pi.Cat))
                                                            },
                                                            With(
                                                                {
                                                                    _oH: If(_pi.HasMeasOpt, (Coalesce(_rtMatch.Opt, 0) + _pi.MeasOpt) / 2, Coalesce(_rtMatch.Opt, 0)),
                                                                    _pH: If(_pi.HasMeasPess, (Coalesce(_rtMatch.Pess, 0) + _pi.MeasPess) / 2, Coalesce(_rtMatch.Pess, 0))
                                                                },
                                                                {
                                                                    AvgH: (_oH + _pH) / 2,
                                                                    Bucket: If(
                                                                        _cLow = "desenvolvimento",
                                                                        "DEV",
                                                                        _cLow = "instalação / manutenção" || _cLow = "instalacao / manutencao" || _cLow = "instalação" || _cLow = "instalacao",
                                                                        "INST",
                                                                        "FUNC"
                                                                    )
                                                                }
                                                            )
                                                        )
                                                    )
                                                },
                                                With(
                                                    {
                                                        _fAvg: Coalesce(Sum(Filter(_itScored, Bucket = "FUNC"), AvgH), 0),
                                                        _dAvg: Coalesce(Sum(Filter(_itScored, Bucket = "DEV"), AvgH), 0),
                                                        _iAvg: Coalesce(Sum(Filter(_itScored, Bucket = "INST"), AvgH), 0)
                                                    },
                                                    With(
                                                        {
                                                            _actScored: ForAll(
                                                                colDefaultActivityDefs As _da,
                                                                With(
                                                                    {
                                                                        _actH: If(
                                                                            _da.Kind = "FUNC",
                                                                            _fAvg,
                                                                            _da.Kind = "DEV",
                                                                            _dAvg,
                                                                            _da.Kind = "INST",
                                                                            _iAvg,
                                                                            (_fAvg + _dAvg) * _da.Coeff
                                                                        ),
                                                                        _profDefMatch: LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_da.DefaultProfile)))
                                                                    },
                                                                    With(
                                                                        {
                                                                            _actR: If(!IsBlank(_profDefMatch) && _profDefMatch.Rate > 0, _profDefMatch.Rate, _da.DefaultRate > 0, _da.DefaultRate, 115.68)
                                                                        },
                                                                        {
                                                                            ActH: _actH,
                                                                            ActCost: _actH * _actR
                                                                        }
                                                                    )
                                                                )
                                                            )
                                                        },
                                                        With(
                                                            {
                                                                _subMIt: Coalesce(Sum(_actScored, ActH), 0),
                                                                _costMIt: Coalesce(Sum(_actScored, ActCost), 0)
                                                            },
                                                            {
                                                                Hrs: Round((_subMIt * (1 + _sFracP) + 0.000001) * 2, 0) / 2,
                                                                Price: Round((_costMIt * (1 + _sFracP) * (1 + _aFracP) * (1 + _mFracP)) / Max(0.01, 1 - _tFracP), 2)
                                                            }
                                                        )
                                                    )
                                                )
                                            ),
                                            {
                                                Hrs: 0,
                                                Price: 0
                                            }
                                        )
                                    },
                                    {
                                        ProjectId: _pl.ProjectId,
                                        ProposalCode: _pl.ProposalCode,
                                        Name: _pl.Name,
                                        Client: _pl.Client,
                                        StartDate: _pl.StartDate,
                                        Stage: _pl.Stage,
                                        SdmName: _pl.SdmName,
                                        ClientRecipientName: _pl.ClientRecipientName,
                                        ClientRecipientRole: _pl.ClientRecipientRole,
                                        ClientRecipientEmail: _pl.ClientRecipientEmail,
                                        EstimationStartedAt: _pl.EstimationStartedAt,
                                        SentToSdmAt: _pl.SentToSdmAt,
                                        SentToClientAt: _pl.SentToClientAt,
                                        DecisionAt: _pl.DecisionAt,
                                        DecisionNotes: _pl.DecisionNotes,
                                        MarginPct: _pl.MarginPct,
                                        SafetyPct: _pl.SafetyPct,
                                        TaxPct: _pl.TaxPct,
                                        AdditionalPct: _pl.AdditionalPct,
                                        AverageHours: If(_pl.AverageHours > 0, _pl.AverageHours, _liveCalc.Hrs),
                                        EstimatedPrice: If(_pl.EstimatedPrice > 0, _pl.EstimatedPrice, _liveCalc.Price),
                                        ValidityDays: _pl.ValidityDays,
                                        DaysInStage: _pl.DaysInStage,
                                        DaysToExpire: _pl.DaysToExpire,
                                        SlaStatus: _pl.SlaStatus,
                                        SlaLabel: _pl.SlaLabel
                                    }
                                )
                            )
                        )
                    )
                )
            )
        ) >= 0,
        false
    );
    If(
        CountRows(colPortfolioEnriched) = CountRows(colPortfolioLive) && CountRows(colPortfolioEnriched) > 0,
        ClearCollect(colPortfolioLive, colPortfolioEnriched)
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
    Set(varOptRoundedHours, Round((_subO + (_subO * _sFrac) + 0.000001) * 2, 0) / 2);
    Set(varAvgRoundedHours, Round((_subM + (_subM * _sFrac) + 0.000001) * 2, 0) / 2);
    Set(varPessRoundedHours, Round((_subP + (_subP * _sFrac) + 0.000001) * 2, 0) / 2);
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
            EstimatedPrice: Round(varAvgEstimatedPrice, 2),
            ValidityDays: Max(1, Coalesce(varValidityDays, 30))
        }
    )
);
${fxComputeScheduleBottlenecks()}
${fxRefreshFunnelSummary()}`;
}

function fxLoadProjectAndRecalc(projectIdExpr) {
    return `Set(varCurrentProjectId, ${projectIdExpr});
Clear(colSelectedItemIds);
Clear(colSelectedEstIds);
Set(varFitGapSearch, "");
Set(varFitGapFilterCat, "Todas as categorias");
Set(varFitGapFilterComp, "Todas as complexidades");
Set(varSimDiscountPct, 0);
Set(varSimScopeFactorPct, 100);
Set(varTeamReqFilter, "Todos os requisitos");
Set(varSchedReqFilter, "Todos os requisitos");
Set(varSchedProfileFilter, "Todos os perfis");
Set(varSelectedReqId, ${BLANK_GUID_FX});
Set(varEditingItemId, ${BLANK_GUID_FX});
Set(varEditingItemKey, "");
Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
Set(varDraftItemDesc, "");
Set(varDraftItemPlatform, "Dynamics 365 Sales");
Set(varDraftItemCat, "Desenvolvimento");
Set(varDraftItemComp, "Média");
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
                    StageCol: Coalesce(_prLoad.'Etapa comercial', ""),
                    CodeCol: Coalesce(_prLoad.'Código da proposta', ""),
                    SdmCol: Coalesce(_prLoad.'SDM responsável', ""),
                    RecipCol: Coalesce(_prLoad.'Destinatário no cliente', ""),
                    RawGovJson: Coalesce(_prLoad.'Governança comercial', "{}"),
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
                    StageCol: "",
                    CodeCol: "",
                    SdmCol: "",
                    RecipCol: "",
                    RawGovJson: "{}",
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
            Set(varProjName, _projRec.ProjName & If(Len(_projRec.RawGovJson) < 0, "", ""));
            Set(varClientName, _projRec.ClientName);
            Set(varMarginPct, Round(If(Abs(_projRec.MRaw) > 1, _projRec.MRaw, _projRec.MRaw * 100), 2));
            Set(varSafetyPct, Round(If(Abs(_projRec.SRaw) > 1, _projRec.SRaw, _projRec.SRaw * 100), 2));
            Set(varTaxPct, Round(If(Abs(_projRec.TRaw) > 1, _projRec.TRaw, _projRec.TRaw * 100), 4));
            Set(varAdditionalPct, Round(If(Abs(_projRec.ARaw) > 1, _projRec.ARaw, _projRec.ARaw * 100), 2));
            With(
                {
                    _gov: IfError(ParseJSON(If(IsBlank(Trim(_projRec.RawGovJson)), "{}", _projRec.RawGovJson)), ParseJSON("{}")),
                    _cfg: IfError(ParseJSON(_projRec.RawProjJson), ParseJSON("{}"))
                },
                Set(
                    varProposalCode,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.CodeCol)), Trim(_projRec.CodeCol), Blank()),
                        IfError(Text(_gov.ProposalCode), Blank()),
                        IfError(Text(_cfg.ProposalCode), Blank()),
                        IfError(Text(_cfg.code), Blank()),
                        ""
                    )
                );
                Set(
                    varValidityDays,
                    If(
                        IfError(!IsBlank(_gov.ValidityDays), false),
                        IfError(Value(_gov.ValidityDays), 30),
                        IfError(!IsBlank(_cfg.ProposalDetails.ValidityDays), false),
                        IfError(Value(_cfg.ProposalDetails.ValidityDays), 30),
                        IfError(!IsBlank(_cfg.ProposalDetails.validityDays), false),
                        IfError(Value(_cfg.ProposalDetails.validityDays), 30),
                        IfError(!IsBlank(_cfg.ValidityDays), false),
                        IfError(Value(_cfg.ValidityDays), 30),
                        IfError(!IsBlank(_cfg.validityDays), false),
                        IfError(Value(_cfg.validityDays), 30),
                        30
                    )
                );
                Set(
                    varWorkHoursDay,
                    If(
                        IfError(!IsBlank(_cfg.WorkHoursPerDay), false),
                        IfError(Value(_cfg.WorkHoursPerDay), 8),
                        IfError(!IsBlank(_cfg.workHoursPerDay), false),
                        IfError(Value(_cfg.workHoursPerDay), 8),
                        8
                    )
                );
                Set(
                    varStage,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.StageCol)), Trim(_projRec.StageCol), Blank()),
                        IfError(Text(_gov.Stage), Blank()),
                        IfError(Text(_gov.stage), Blank()),
                        IfError(Text(_cfg.Lifecycle.Stage), Blank()),
                        IfError(Text(_cfg.Lifecycle.stage), Blank()),
                        IfError(Text(_cfg.lifecycle.Stage), Blank()),
                        IfError(Text(_cfg.lifecycle.stage), Blank()),
                        "Em Estimativa"
                    )
                );
                Set(varLcStage, varStage);
                Set(
                    varSdmName,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.SdmCol)), Trim(_projRec.SdmCol), Blank()),
                        IfError(Text(_gov.SdmName), Blank()),
                        IfError(Text(_cfg.Lifecycle.SdmName), Blank()),
                        IfError(Text(_cfg.Lifecycle.sdmName), Blank()),
                        IfError(Text(_cfg.lifecycle.SdmName), Blank()),
                        IfError(Text(_cfg.lifecycle.sdmName), Blank()),
                        ""
                    )
                );
                Set(
                    varClientRecipientName,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.RecipCol)), Trim(_projRec.RecipCol), Blank()),
                        IfError(Text(_gov.ClientRecipientName), Blank()),
                        IfError(Text(_cfg.Lifecycle.ClientRecipientName), Blank()),
                        IfError(Text(_cfg.Lifecycle.clientRecipientName), Blank()),
                        IfError(Text(_cfg.lifecycle.ClientRecipientName), Blank()),
                        IfError(Text(_cfg.lifecycle.clientRecipientName), Blank()),
                        ""
                    )
                );
                Set(
                    varClientRecipientRole,
                    Coalesce(
                        IfError(Text(_gov.ClientRecipientRole), Blank()),
                        IfError(Text(_cfg.Lifecycle.ClientRecipientRole), Blank()),
                        IfError(Text(_cfg.Lifecycle.clientRecipientRole), Blank()),
                        IfError(Text(_cfg.lifecycle.ClientRecipientRole), Blank()),
                        IfError(Text(_cfg.lifecycle.clientRecipientRole), Blank()),
                        ""
                    )
                );
                Set(
                    varClientRecipientEmail,
                    Coalesce(
                        IfError(Text(_gov.ClientRecipientEmail), Blank()),
                        IfError(Text(_cfg.Lifecycle.ClientRecipientEmail), Blank()),
                        IfError(Text(_cfg.Lifecycle.clientRecipientEmail), Blank()),
                        IfError(Text(_cfg.lifecycle.ClientRecipientEmail), Blank()),
                        IfError(Text(_cfg.lifecycle.clientRecipientEmail), Blank()),
                        ""
                    )
                );
                Set(
                    varEstStartDate,
                    Coalesce(
                        IfError(Text(_gov.EstimationStartedAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.EstimationStartedAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.estimationStartedAt), Blank()),
                        IfError(Text(_cfg.lifecycle.EstimationStartedAt), Blank()),
                        IfError(Text(_cfg.lifecycle.estimationStartedAt), Blank()),
                        If(_projRec.HasStartDate, Text(_projRec.StartDateVal, "yyyy-mm-dd"), Text(Today(), "yyyy-mm-dd"))
                    )
                );
                Set(
                    varSentSdmDate,
                    Coalesce(
                        IfError(Text(_gov.SentToSdmAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.SentToSdmAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.sentToSdmAt), Blank()),
                        IfError(Text(_cfg.lifecycle.SentToSdmAt), Blank()),
                        IfError(Text(_cfg.lifecycle.sentToSdmAt), Blank()),
                        ""
                    )
                );
                Set(varLcSentSdmAt, varSentSdmDate);
                Set(
                    varSentClientDate,
                    Coalesce(
                        IfError(Text(_gov.SentToClientAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.SentToClientAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.sentToClientAt), Blank()),
                        IfError(Text(_cfg.lifecycle.SentToClientAt), Blank()),
                        IfError(Text(_cfg.lifecycle.sentToClientAt), Blank()),
                        ""
                    )
                );
                Set(varLcSentClientAt, varSentClientDate);
                Set(
                    varDecisionDate,
                    Coalesce(
                        IfError(Text(_gov.DecisionAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.DecisionAt), Blank()),
                        IfError(Text(_cfg.Lifecycle.decisionAt), Blank()),
                        IfError(Text(_cfg.lifecycle.DecisionAt), Blank()),
                        IfError(Text(_cfg.lifecycle.decisionAt), Blank()),
                        ""
                    )
                );
                Set(varLcDecisionAt, varDecisionDate);
                Set(
                    varDecisionNotes,
                    Coalesce(
                        IfError(Text(_gov.DecisionNotes), Blank()),
                        IfError(Text(_cfg.Lifecycle.DecisionNotes), Blank()),
                        IfError(Text(_cfg.Lifecycle.decisionNotes), Blank()),
                        IfError(Text(_cfg.lifecycle.DecisionNotes), Blank()),
                        IfError(Text(_cfg.lifecycle.decisionNotes), Blank()),
                        ""
                    )
                );
                Set(
                    varObjective,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Objective), Blank()),
                        IfError(Text(_cfg.ProposalDetails.objective), Blank()),
                        IfError(Text(_cfg.details.Objective), Blank()),
                        IfError(Text(_cfg.details.objective), Blank()),
                        ""
                    )
                );
                Set(
                    varScope,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Scope), Blank()),
                        IfError(Text(_cfg.ProposalDetails.scope), Blank()),
                        IfError(Text(_cfg.details.Scope), Blank()),
                        IfError(Text(_cfg.details.scope), Blank()),
                        ""
                    )
                );
                Set(
                    varOutOfScope,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.OutOfScope), Blank()),
                        IfError(Text(_cfg.ProposalDetails.outOfScope), Blank()),
                        IfError(Text(_cfg.details.OutOfScope), Blank()),
                        IfError(Text(_cfg.details.outOfScope), Blank()),
                        ""
                    )
                );
                Set(
                    varAssumptions,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Assumptions), Blank()),
                        IfError(Text(_cfg.ProposalDetails.assumptions), Blank()),
                        IfError(Text(_cfg.details.Assumptions), Blank()),
                        IfError(Text(_cfg.details.assumptions), Blank()),
                        ""
                    )
                );
                Set(
                    varResponsibilities,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Responsibilities), Blank()),
                        IfError(Text(_cfg.ProposalDetails.responsibilities), Blank()),
                        IfError(Text(_cfg.details.Responsibilities), Blank()),
                        IfError(Text(_cfg.details.responsibilities), Blank()),
                        ""
                    )
                );
                Set(
                    varDeliverables,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Deliverables), Blank()),
                        IfError(Text(_cfg.ProposalDetails.deliverables), Blank()),
                        IfError(Text(_cfg.details.Deliverables), Blank()),
                        IfError(Text(_cfg.details.deliverables), Blank()),
                        ""
                    )
                );
                Set(
                    varRisks,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.Risks), Blank()),
                        IfError(Text(_cfg.ProposalDetails.risks), Blank()),
                        IfError(Text(_cfg.details.Risks), Blank()),
                        IfError(Text(_cfg.details.risks), Blank()),
                        ""
                    )
                );
                Set(
                    varEstimatedDuration,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.EstimatedDuration), Blank()),
                        IfError(Text(_cfg.ProposalDetails.estimatedDuration), Blank()),
                        IfError(Text(_cfg.details.EstimatedDuration), Blank()),
                        IfError(Text(_cfg.details.estimatedDuration), Blank()),
                        ""
                    )
                );
                Set(
                    varPaymentTerms,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.PaymentTerms), Blank()),
                        IfError(Text(_cfg.ProposalDetails.paymentTerms), Blank()),
                        IfError(Text(_cfg.details.PaymentTerms), Blank()),
                        IfError(Text(_cfg.details.paymentTerms), Blank()),
                        ""
                    )
                );
                Set(
                    varBillingMilestones,
                    Coalesce(
                        IfError(Text(_cfg.ProposalDetails.BillingMilestones), Blank()),
                        IfError(Text(_cfg.ProposalDetails.billingMilestones), Blank()),
                        IfError(Text(_cfg.details.BillingMilestones), Blank()),
                        IfError(Text(_cfg.details.billingMilestones), Blank()),
                        ""
                    )
                );
                ClearCollect(colActivityDefs, colDefaultActivityDefs);
                With(
                    {
                        _rawActArr: If(
                            IfError(!IsBlank(_cfg.CustomActivities), false),
                            _cfg.CustomActivities,
                            IfError(!IsBlank(_cfg.Activities), false),
                            _cfg.Activities,
                            IfError(_cfg.activities, Blank())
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
                                            ActName: Trim(Coalesce(IfError(Text(_ca.Value.Name), Blank()), IfError(Text(_ca.Value.name), Blank()), "")),
                                            HasCoeff: IfError(!IsBlank(_ca.Value.Coefficient), false) || IfError(!IsBlank(_ca.Value.coefficient), false),
                                            CoeffRaw: If(
                                                IfError(!IsBlank(_ca.Value.Coefficient), false),
                                                IfError(Value(_ca.Value.Coefficient), 0),
                                                IfError(!IsBlank(_ca.Value.coefficient), false),
                                                IfError(Value(_ca.Value.coefficient), 0),
                                                0
                                            ),
                                            RateRaw: If(
                                                IfError(!IsBlank(_ca.Value.HourlyRate), false),
                                                IfError(Value(_ca.Value.HourlyRate), 0),
                                                IfError(!IsBlank(_ca.Value.hourlyRate), false),
                                                IfError(Value(_ca.Value.hourlyRate), 0),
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
                            IfError(!IsBlank(_cfg.CustomProfiles), false),
                            _cfg.CustomProfiles,
                            IfError(!IsBlank(_cfg.ProfessionalProfiles), false),
                            _cfg.ProfessionalProfiles,
                            IfError(!IsBlank(_cfg.Profiles), false),
                            _cfg.Profiles,
                            IfError(_cfg.profiles, Blank())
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
                                            ProfName: Trim(Coalesce(IfError(Text(_pr.Value.Name), Blank()), IfError(Text(_pr.Value.name), Blank()), "")),
                                            RateRaw: If(
                                                IfError(!IsBlank(_pr.Value.HourlyRate), false),
                                                IfError(Value(_pr.Value.HourlyRate), 0),
                                                IfError(!IsBlank(_pr.Value.hourlyRate), false),
                                                IfError(Value(_pr.Value.hourlyRate), 0),
                                                IfError(!IsBlank(_pr.Value.saleRate), false),
                                                IfError(Value(_pr.Value.saleRate), 0),
                                                0
                                            ),
                                            CapRaw: If(
                                                IfError(!IsBlank(_pr.Value.ParallelCapacity), false),
                                                IfError(Value(_pr.Value.ParallelCapacity), 1),
                                                IfError(!IsBlank(_pr.Value.parallelCapacity), false),
                                                IfError(Value(_pr.Value.parallelCapacity), 1),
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
                            IfError(!IsBlank(_cfg.ActivityAssignments), false),
                            _cfg.ActivityAssignments,
                            IfError(_cfg.assignments, Blank())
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
                                        RequirementCode: Trim(Coalesce(IfError(Text(_asg.Value.RequirementCode), Blank()), IfError(Text(_asg.Value.requirementCode), Blank()), "")),
                                        ActivityName: Trim(Coalesce(IfError(Text(_asg.Value.ActivityName), Blank()), IfError(Text(_asg.Value.activityName), Blank()), "")),
                                        ProfessionalProfile: Trim(Coalesce(IfError(Text(_asg.Value.ProfessionalProfile), Blank()), IfError(Text(_asg.Value.professionalProfile), Blank()), "")),
                                        HasOverride: IfError(!IsBlank(_asg.Value.HoursOverride), false) || IfError(!IsBlank(_asg.Value.hoursOverride), false),
                                        HoursOverride: If(
                                            IfError(!IsBlank(_asg.Value.HoursOverride), false),
                                            IfError(Value(_asg.Value.HoursOverride), 0),
                                            IfError(!IsBlank(_asg.Value.hoursOverride), false),
                                            IfError(Value(_asg.Value.hoursOverride), 0),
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
                        _rawTaxArr: If(
                            IfError(!IsBlank(_cfg.Taxes), false),
                            _cfg.Taxes,
                            IfError(_cfg.taxes, Blank())
                        )
                    },
                    If(
                        !IsBlank(_rawTaxArr) && IfError(CountRows(Table(_rawTaxArr)), 0) > 0,
                        ClearCollect(
                            colProjectTaxes,
                            ForAll(
                                Table(_rawTaxArr) As _tx,
                                With(
                                    {
                                        _txName: Coalesce(IfError(Text(_tx.Value.Name), Blank()), IfError(Text(_tx.Value.name), Blank()), "Imposto"),
                                        _txPct: If(
                                            IfError(!IsBlank(_tx.Value.Percent), false),
                                            IfError(Value(_tx.Value.Percent), 0),
                                            IfError(!IsBlank(_tx.Value.percent), false),
                                            IfError(Value(_tx.Value.percent), 0),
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
            Set(varSimSafetyPct, varSafetyPct);
            Set(varSimMarginPct, varMarginPct);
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
    Refresh('Estimativas de Atividade');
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
                    _exEstRec: LookUp(
                        colProjEstimates,
                        ReqId = _rqGen.ReqId && Lower(Trim('Nome da atividade')) = Lower(Trim(_cmGen.ActivityName))
                    )
                },
                If(
                    !IsBlank(_exEstRec) && !IsBlank(_exEstRec.EstimateId),
                    If(
                        !IsBlank(_exEstRec.ProfileId),
                        Patch(
                            'Estimativas de Atividade',
                            LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _exEstRec.EstimateId),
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
                            LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _exEstRec.EstimateId),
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
                    If(
                        _cmGen.RawAvgHours > 0 || _cmGen.AvgHours > 0,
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
        )
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Atividades padrão recalculadas para todos os requisitos.")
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
            'Etapa comercial': Coalesce(varStage, "Em Estimativa"),
            'Código da proposta': Trim(varProposalCode),
            'SDM responsável': Trim(varSdmName),
            'Destinatário no cliente': Trim(varClientRecipientName),
            'Governança comercial': Left(
                JSON(
                    {
                        Stage: Coalesce(varStage, "Em Estimativa"),
                        ProposalCode: Trim(varProposalCode),
                        ValidityDays: Coalesce(varValidityDays, 30),
                        EstimationStartedAt: Coalesce(varEstStartDate, Text(Today(), "yyyy-mm-dd")),
                        SentToSdmAt: Coalesce(varSentSdmDate, ""),
                        SdmName: Trim(varSdmName),
                        SentToClientAt: Coalesce(varSentClientDate, ""),
                        ClientRecipientName: Trim(varClientRecipientName),
                        ClientRecipientRole: Trim(varClientRecipientRole),
                        ClientRecipientEmail: Trim(varClientRecipientEmail),
                        DecisionAt: Coalesce(varDecisionDate, ""),
                        DecisionNotes: Left(Coalesce(varDecisionNotes, ""), 2800)
                    },
                    JSONFormat.Compact
                ),
                3990
            ),
            'Configurações da proposta': _serializedCfg
        })
    );
    Refresh(Projetos);
    ForAll(
        colProjReqs As _rqSyncAll,
        ${indentLines(fxSyncRequirementEstimatesUpsertOnly("_rqSyncAll.ReqId"), 8)}
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Alterações salvas com sucesso (" & Text(varAvgRoundedHours, "0.0") & " h • R$ " & Text(varAvgEstimatedPrice, "#,##0.00", "pt-BR") & ").")
);`;
}

function fxRefreshAllFromDataverse(screenPrefix, extraResetFx, isWorkspace = false) {
    const resetHdrTail = screenPrefix && isWorkspace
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
Set(varStatus, "Dados atualizados com sucesso (" & CountRows(colPortfolioLive) & " orçamento(s)).");`;
}

function fxCreateNewBudgetQuick(navigateToFitGap, screenPrefix, extraResetFx, isWorkspace = false) {
    const resetHdr = screenPrefix && isWorkspace
        ? `\nReset(${screenPrefix}_txtHdrProject);\nReset(${screenPrefix}_txtHdrClient);\nReset(${screenPrefix}_txtHdrCode);`
        : "";
    const extraTail = !navigateToFitGap && extraResetFx ? `\n${stripSemi(extraResetFx)};` : "";
    const navTail = navigateToFitGap ? "\nNavigate(ScrFitGap, ScreenTransition.Fade);" : "";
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
                'Etapa comercial': "Em Estimativa",
                'Código da proposta': _newCode,
                'SDM responsável': "",
                'Destinatário no cliente': "",
                'Governança comercial': JSON(
                    {
                        Stage: "Em Estimativa",
                        ProposalCode: _newCode,
                        ValidityDays: 30,
                        EstimationStartedAt: _todayIso
                    },
                    JSONFormat.Compact
                ),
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
    Set(varStatus, "Novo orçamento '" & _newCode & "' criado com sucesso.")
);${resetHdr}${extraTail}${navTail}`;
}

function fxCloneBudget(sourceProjIdExpr) {
    return `${stripSemi(fxLoadProjectAndRecalc(sourceProjIdExpr))};
If(
    !IsBlank(varCurrentProjectId),
    ClearCollect(colCloneReqsBackup, colProjReqs);
    ClearCollect(colCloneItemsBackup, colProjItems);
    ClearCollect(
        colSavedAssignments,
        ForAll(
            colCalcMatrix As _cmCl,
            {
                RequirementCode: _cmCl.ReqCode,
                ActivityName: _cmCl.ActivityName,
                ProfessionalProfile: _cmCl.ProfileName,
                HasOverride: _cmCl.HasOverride,
                HoursOverride: If(_cmCl.HasOverride, _cmCl.AvgHours, 0)
            }
        )
    );
    Set(
        varProposalCode,
        If(
            IsBlank(Trim(varProposalCode)) || Trim(varProposalCode) = "S/C",
            "REV-" & Text(Now(), "hhmm"),
            Trim(varProposalCode) & "-V2"
        )
    );
    Set(varProjName, Trim(Coalesce(varProjName, "Orçamento")) & " (Revisão)");
    Set(varStage, "Em Estimativa");
    Set(varLcStage, "Em Estimativa");
    Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));
    Set(varSentSdmDate, "");
    Set(varLcSentSdmAt, "");
    Set(varSentClientDate, "");
    Set(varLcSentClientAt, "");
    Set(varDecisionDate, "");
    Set(varLcDecisionAt, "");
    Set(varDecisionNotes, "");
    Set(
        varNewProjId,
        Patch(
            Projetos,
            Defaults(Projetos),
            {
                'Nome do projeto': varProjName,
                Cliente: Trim(varClientName),
                'Data de início': Coalesce(varProjectStartDate, Today()),
                'Margem (%)': Round(varMarginPct, 2),
                'Coeficiente de segurança (%)': Round(varSafetyPct, 2),
                'Impostos (%)': Round(varTaxPct, 4),
                'Adicional (%)': Round(varAdditionalPct, 2),
                'Etapa comercial': "Em Estimativa",
                'Código da proposta': varProposalCode,
                'SDM responsável': Trim(varSdmName),
                'Destinatário no cliente': Trim(varClientRecipientName),
                'Governança comercial': JSON(
                    {
                        Stage: "Em Estimativa",
                        ProposalCode: varProposalCode,
                        ValidityDays: Coalesce(varValidityDays, 30),
                        EstimationStartedAt: Text(Today(), "yyyy-mm-dd")
                    },
                    JSONFormat.Compact
                ),
                'Configurações da proposta': JSON(
                    {
                        schemaVersion: 3,
                        code: varProposalCode,
                        ProposalCode: varProposalCode,
                        validityDays: Coalesce(varValidityDays, 30),
                        workHoursPerDay: Coalesce(varWorkHoursDay, 8)
                    },
                    JSONFormat.Compact
                )
            }
        ).Projeto
    );
    Set(varCurrentProjectId, varNewProjId);
    Refresh(Projetos);
    If(
        CountRows(colCloneReqsBackup) > 0,
        ForAll(
            colCloneReqsBackup As _rqCl,
            Patch(
                Requisitos,
                Defaults(Requisitos),
                {
                    'Código RQ': Coalesce(_rqCl.'Código RQ', "RQ-01"),
                    Título: Coalesce(_rqCl.Título, "Requisito"),
                    Descrição: Coalesce(_rqCl.Descrição, ""),
                    Ordem: Coalesce(_rqCl.Ordem, 1),
                    'Tipo Fit-Gap': "Gap",
                    Projeto: LookUp(Projetos, Projeto = varNewProjId)
                }
            )
        );
        Refresh(Requisitos);
        ${indentLines(stripSemi(fxReloadProjectReqs()), 8)};
        If(
            CountRows(colCloneItemsBackup) > 0,
            ForAll(
                colCloneItemsBackup As _itCl,
                With(
                    {
                        _targetRqId: Coalesce(
                            LookUp(colProjReqs, Lower(Trim('Código RQ')) = Lower(Trim(_itCl.ReqCode))).ReqId,
                            First(colProjReqs).ReqId
                        )
                    },
                    If(
                        !IsBlank(_targetRqId),
                        Patch(
                            'FitGap Items',
                            Defaults('FitGap Items'),
                            {
                                'FitGap Item (atos_fitgapitem)': Left(Coalesce(_itCl.Title, _itCl.Description, "Item Fit-Gap"), 95),
                                Descrição: Coalesce(_itCl.Description, _itCl.Title, ""),
                                'Plataforma ou recurso': Coalesce(_itCl.Platform, "Dynamics 365 Sales"),
                                Categoria: Coalesce(_itCl.Category, "Desenvolvimento"),
                                Complexidade: Coalesce(_itCl.Complexity, "Média"),
                                Requisito: LookUp(Requisitos, Requisito = _targetRqId)
                            }
                        )
                    )
                )
            );
            Refresh('FitGap Items');
            ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 12)}
        )
    );
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Orçamento duplicado como '" & varProposalCode & " — " & varProjName & "' (" & Text(varAvgRoundedHours, "0.0") & " h).")
)`;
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

    const catFilterLines = ["Todas as categorias", ...CATEGORIES].map(
        (c) => `            { Value: "${c}" }`
    ).join(",\n");

    const distinctComps = [];
    for (const r of DEFAULT_COMPLEXITY_RATES) {
        if (!distinctComps.includes(r.complexity)) distinctComps.push(r.complexity);
    }
    const compFilterLines = ["Todas as complexidades", ...distinctComps].map(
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

    const accelPacksLines = ACCELERATOR_TEMPLATES.map(
        (pk) =>
            `            { PackId: "${pk.packId}", PackTitle: "${pk.packTitle}", PackSummary: "${pk.packSummary}", ReqTitle: "${pk.reqTitle}", ItemCount: ${pk.items.length} }`
    ).join(",\n");

    const accelItemsArr = [];
    for (const pk of ACCELERATOR_TEMPLATES) {
        for (const it of pk.items) {
            accelItemsArr.push(
                `            { PackId: "${pk.packId}", Title: "${it.title}", Platform: "${it.platform}", Category: "${it.category}", Complexity: "${it.complexity}" }`
            );
        }
    }
    const accelItemsLines = accelItemsArr.join(",\n");

    return {
        profilesLines,
        platformsLines,
        categoriesLines,
        catFilterLines,
        compFilterLines,
        stageLines,
        actLines,
        rateLines,
        accelPacksLines,
        accelItemsLines
    };
}

function fxInitialPortfolioAutoSync() {
    return `If(
    !varInitialDataverseSyncDone,
    Set(varInitialDataverseSyncDone, true);
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    If(
        CountRows(colPortfolioLive) > 0,
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(colPortfolioLive).ProjectId")), 8)}
    );
    Set(varStatus, "Carteira carregada (" & CountRows(colPortfolioLive) & " orçamento(s)).")
)`;
}

function buildAppFxYaml() {
    const {
        profilesLines,
        platformsLines,
        categoriesLines,
        catFilterLines,
        compFilterLines,
        stageLines,
        actLines,
        rateLines,
        accelPacksLines,
        accelItemsLines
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
        `Set(varPrivacyMode, false);`,
        `Set(varShowOnlySlaAlerts, false);`,
        `Set(varShowCompareModal, false);`,
        `Set(varCompareCodeA, "");`,
        `Set(varCompareCodeB, "");`,
        `Set(varShowTemplatesModal, false);`,
        `Set(varShowNewBudgetModal, false);`,
        `Set(varShowProjMetaModal, false);`,
        `Set(varShowItemDrawer, false);`,
        `Set(varOverviewTab, "RESUMO");`,
        `Set(varFunnelDrillStage, "Todas as etapas");`,
        `Set(varFitGapSearch, "");`,
        `Set(varFitGapFilterCat, "Todas as categorias");`,
        `Set(varFitGapFilterComp, "Todas as complexidades");`,
        `Set(varBatchCat, "Desenvolvimento");`,
        `Set(varBatchComp, "Média");`,
        `Set(varBatchPlatform, "Dynamics 365 Sales");`,
        `Set(varBatchTeamProfile, "Senior AD04");`,
        `Set(varSimDiscountPct, 0);`,
        `Set(varSimSafetyPct, 40);`,
        `Set(varSimMarginPct, 35);`,
        `Set(varSimScopeFactorPct, 100);`,
        `Set(varStatus, "Pronto para iniciar ou selecionar um orçamento.");`,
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
        `ClearCollect(\n            colCatFilterOpts,\n${catFilterLines}\n        );`,
        `ClearCollect(\n            colCompFilterOpts,\n${compFilterLines}\n        );`,
        `ClearCollect(\n            colAcceleratorPacks,\n${accelPacksLines}\n        );`,
        `ClearCollect(\n            colAcceleratorItems,\n${accelItemsLines}\n        );`,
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
        `ClearCollect(\n            colPortfolioLive,\n            {\n                ProjectId: ${zeroGuid},\n                ProposalCode: "",\n                Name: "",\n                Client: "",\n                StartDate: Today(),\n                Stage: "",\n                SdmName: "",\n                ClientRecipientName: "",\n                ClientRecipientRole: "",\n                ClientRecipientEmail: "",\n                EstimationStartedAt: "",\n                SentToSdmAt: "",\n                SentToClientAt: "",\n                DecisionAt: "",\n                DecisionNotes: "",\n                MarginPct: 0,\n                SafetyPct: 0,\n                TaxPct: 0,\n                AdditionalPct: 0,\n                AverageHours: 0,\n                EstimatedPrice: 0,\n                ValidityDays: 30,\n                DaysInStage: 0,\n                DaysToExpire: 999,\n                SlaStatus: "NO_PRAZO",\n                SlaLabel: ""\n            }\n        );`,
        `Clear(colPortfolioLive);`,
        `ClearCollect(colPortfolioEnriched, Filter(colPortfolioLive, false));`,
        `ClearCollect(\n            colProjReqs,\n            {\n                Requisito: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                'Código RQ': "",\n                Título: "",\n                Descrição: "",\n                Ordem: 1\n            }\n        );`,
        `Clear(colProjReqs);`,
        `ClearCollect(colCloneReqsBackup, Filter(colProjReqs, false));`,
        `ClearCollect(\n            colProjItemsRaw,\n            {\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                HasMeasuredOpt: false,\n                MeasuredPess: 0,\n                HasMeasuredPess: false\n            }\n        );`,
        `Clear(colProjItemsRaw);`,
        `ClearCollect(\n            colProjItems,\n            {\n                RowKey: "",\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                ReqCode: "",\n                ReqTitle: "",\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                MeasuredPess: 0,\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                Bucket: ""\n            }\n        );`,
        `Clear(colProjItems);`,
        `ClearCollect(colCloneItemsBackup, Filter(colProjItems, false));`,
        `ClearCollect(colSelectedItemIds, { ItemId: ${zeroGuid} });`,
        `Clear(colSelectedItemIds);`,
        `ClearCollect(colSelectedEstIds, { EstimateId: ${zeroGuid} });`,
        `Clear(colSelectedEstIds);`,
        `ClearCollect(\n            colScheduleBottlenecks,\n            {\n                ProfileName: "",\n                TotalHours: 0,\n                Capacity: 1,\n                DailyHours: 8,\n                EstDays: 0,\n                DaysWithPlusOne: 0,\n                DaysSaved: 0,\n                IsCritical: false\n            }\n        );`,
        `Clear(colScheduleBottlenecks);`,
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
    fxComputeScheduleBottlenecks,
    fxBuildPortfolioLive,
    fxRecalculateMemory,
    fxLoadProjectAndRecalc,
    fxCloneBudget,
    fxSyncRequirementEstimatesUpsertOnly,
    fxSyncRequirementEstimates,
    fxSyncAllEstimatesToDataverse,
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxCreateNewBudgetQuick,
    fxInitialPortfolioAutoSync,
    buildAppFxYaml
};
