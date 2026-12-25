"use strict";

/**
 * Motor Power Fx Nativo de Sessão, Sincronização Dataverse e Cálculo Fit-Gap Semantix.
 *
 * Regras críticas garantidas:
 * - Zero Set()/Clear()/ClearCollect() dentro de ForAll().
 * - Leitura ParseJSON dual-case (PascalCase & camelCase) testando !IsBlank(...) ANTES de Value(...)
 *   (pois Value(Blank()) = 0 em Power Fx e Coalesce nunca pula 0).
 * - Preservação integral (round-trip sem perdas) de atos_detalhesproposta:
 *   estimatedDuration, billingMilestones, assignments/ActivityAssignments e profiles/ProfessionalProfiles.
 * - Horas intermediárias sem arredondamento prematuro em colProjItems, colReqDirectSummary e colCalcMatrix;
 *   arredondamento 0,5h apenas no total do cenário e Round(..., 2) apenas na exibição/persistência Dataverse.
 * - Normalização de escala percentual 0..100 para colunas decimais atos_projeto.
 */

const {
    OFFICIAL_PROFILES,
    PLATFORMS,
    CATEGORIES,
    STAGE_FILTERS,
    DEFAULT_ACTIVITIES,
    DEFAULT_COMPLEXITY_RATES,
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
ClearCollect(
    colMasterProfiles,
    ForAll(
        colOfficialProfiles As _op,
        With(
            {
                _dvProf: LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_op.Name)))
            },
            With(
                {
                    _dvSale: If(!IsBlank(_dvProf) && !IsBlank(_dvProf.'Valor de venda por hora'), Value(_dvProf.'Valor de venda por hora'), 0),
                    _dvCost: If(!IsBlank(_dvProf) && !IsBlank(_dvProf.'Custo por hora'), Value(_dvProf.'Custo por hora'), 0),
                    _dvCap: If(!IsBlank(_dvProf) && !IsBlank(_dvProf.'Capacidade paralela'), Value(_dvProf.'Capacidade paralela'), 0),
                    _dvDay: If(!IsBlank(_dvProf) && !IsBlank(_dvProf.'Horas produtivas por dia'), Value(_dvProf.'Horas produtivas por dia'), 0)
                },
                {
                    Order: _op.Order,
                    Code: _op.Code,
                    Name: _op.Name,
                    Rate: If(_dvSale > 0, _dvSale, _dvCost > 0, _dvCost, _op.Rate),
                    Capacity: If(_dvCap > 0, _dvCap, 1),
                    DailyHours: If(_dvDay > 0, _dvDay, 8)
                }
            )
        )
    )
);
ForAll(
    'Perfis Profissionais' As _extraProf,
    If(
        !IsBlank(_extraProf.'Nome do perfil') && IsBlank(LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_extraProf.'Nome do perfil')))),
        With(
            {
                _exSale: If(!IsBlank(_extraProf.'Valor de venda por hora'), Value(_extraProf.'Valor de venda por hora'), 0),
                _exCost: If(!IsBlank(_extraProf.'Custo por hora'), Value(_extraProf.'Custo por hora'), 0),
                _exCap: If(!IsBlank(_extraProf.'Capacidade paralela'), Value(_extraProf.'Capacidade paralela'), 0),
                _exDay: If(!IsBlank(_extraProf.'Horas produtivas por dia'), Value(_extraProf.'Horas produtivas por dia'), 0)
            },
            Collect(
                colMasterProfiles,
                {
                    Order: CountRows(colMasterProfiles) + 1,
                    Code: "CUSTOM",
                    Name: _extraProf.'Nome do perfil',
                    Rate: If(_exSale > 0, _exSale, _exCost > 0, _exCost, 115.68),
                    Capacity: If(_exCap > 0, _exCap, 1),
                    DailyHours: If(_exDay > 0, _exDay, 8)
                }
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

function fxReloadProjectSchedule() {
    return `Set(
    varScheduleStartDate,
    If(
        !IsBlank(varCurrentProject) && !IsBlank(varCurrentProject.'Data de início'),
        Date(
            Year(varCurrentProject.'Data de início'),
            Month(varCurrentProject.'Data de início'),
            Day(varCurrentProject.'Data de início')
        ),
        Today()
    )
);
Clear(colProjScheduleRaw);
ForAll(
    colProjEstimates As _estSched,
    Collect(
        colProjScheduleRaw,
        Filter(
            'Item de Cronogramas',
            'Estimativa de Atividade'.'Estimativa de Atividade' = _estSched.'Estimativa de Atividade' &&
            StartsWith('Identificador da Linha', "FITGAP|")
        )
    )
);
ClearCollect(
    colProjSchedule,
    SortByColumns(
        ForAll(
            colProjScheduleRaw As _sr,
            With(
                {
                    _estMatch: LookUp(
                        colProjEstimates,
                        'Estimativa de Atividade' = _sr.'Estimativa de Atividade'.'Estimativa de Atividade'
                    )
                },
                With(
                    {
                        _rqMatch: If(
                            !IsBlank(_estMatch),
                            LookUp(colProjReqs, Requisito = _estMatch.Requisito.Requisito),
                            Blank()
                        ),
                        _rawS: Coalesce(_sr.'Data de Início', varScheduleStartDate),
                        _rawE: Coalesce(_sr.'Data de Término', _sr.'Data de Início', varScheduleStartDate)
                    },
                    With(
                        {
                            _sDate: Date(Year(_rawS), Month(_rawS), Day(_rawS)),
                            _eDateRaw: Date(Year(_rawE), Month(_rawE), Day(_rawE))
                        },
                        {
                            ScheduleId: Text(_sr.'Item de Cronograma'),
                            LineIdentifier: Coalesce(_sr.'Identificador da Linha', ""),
                            ReqCode: Coalesce(_estMatch.'Código RQ', _rqMatch.'Código RQ', "RQ-01"),
                            ReqTitle: Coalesce(_rqMatch.Título, ""),
                            ReqOrder: Coalesce(_rqMatch.Ordem, 1),
                            ActivityOrder: Coalesce(_sr.Ordem, _estMatch.Ordem, 1),
                            ActivityName: Coalesce(_estMatch.'Nome da atividade', "Atividade"),
                            ProfileName: Coalesce(_estMatch.'Perfil Profissional'.'Nome do perfil', "Senior AD04"),
                            Hours: If(
                                !IsBlank(_sr.'Esforço (Horas)'),
                                Value(_sr.'Esforço (Horas)'),
                                !IsBlank(_estMatch.'Horas ajustadas'),
                                Value(_estMatch.'Horas ajustadas'),
                                !IsBlank(_estMatch.'Esforço provável (h)'),
                                Value(_estMatch.'Esforço provável (h)'),
                                0
                            ),
                            ParallelGroup: Coalesce(_sr.'Grupo de Paralelismo', 1),
                            StartDate: _sDate,
                            EndDate: If(_eDateRaw < _sDate, _sDate, _eDateRaw)
                        }
                    )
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
                mVal: Coalesce(_p.'Margem (%)', 35),
                sVal: Coalesce(_p.'Coeficiente de segurança (%)', 40),
                tVal: Coalesce(_p.'Impostos (%)', 11.05),
                aVal: Coalesce(_p.'Adicional (%)', 5)
            },
            With(
                {
                    _cfg: IfError(ParseJSON(_rawCfg), ParseJSON("{}"))
                },
                {
                    ProjectId: _p.Projeto,
                    ProjectRecord: _p,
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
                    StartDate: _p.'Data de início',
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
                    _rqRec: LookUp(colProjReqs, Requisito = _it.Requisito.Requisito),
                    _cat: Coalesce(_it.Categoria, "Desenvolvimento"),
                    _comp: Coalesce(_it.Complexidade, "Média")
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
                        ),
                        _mO: _it.'Horas otimistas medidas',
                        _mP: _it.'Horas pessimistas medidas'
                    },
                    With(
                        {
                            _stdO: Coalesce(_rt.Opt, 0),
                            _stdP: Coalesce(_rt.Pess, 0)
                        },
                        With(
                            {
                                _calcO: If(!IsBlank(_mO) && Value(_mO) > 0, (_stdO + Value(_mO)) / 2, _stdO),
                                _calcP: If(!IsBlank(_mP) && Value(_mP) > 0, (_stdP + Value(_mP)) / 2, _stdP),
                                _catLow: Lower(Trim(_cat))
                            },
                            {
                                RowKey: "ITEM-" & Text(_idx.Value) & "-" & Text(_it.Requisito.Requisito),
                                ItemRecord: _it,
                                ReqId: _it.Requisito.Requisito,
                                ReqCode: Coalesce(_rqRec.'Código RQ', "RQ-01"),
                                ReqTitle: Coalesce(_rqRec.Título, ""),
                                Title: Coalesce(_it.'FitGap Item (atos_fitgapitem)', _it.Descrição, "Item Fit-Gap"),
                                Description: Coalesce(_it.Descrição, _it.'FitGap Item (atos_fitgapitem)', ""),
                                Platform: Coalesce(_it.'Plataforma ou recurso', "Dynamics 365 Sales"),
                                Category: _cat,
                                Complexity: _comp,
                                MeasuredOpt: _mO,
                                MeasuredPess: _mP,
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
                _fO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "FUNC"), Opt), 0),
                _fP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "FUNC"), Pess), 0),
                _dO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "DEV"), Opt), 0),
                _dP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "DEV"), Pess), 0),
                _iO: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "INST"), Opt), 0),
                _iP: Coalesce(Sum(Filter(colProjItems, ReqId = _rq.Requisito && Bucket = "INST"), Pess), 0),
                _cnt: CountRows(Filter(colProjItems, ReqId = _rq.Requisito))
            },
            With(
                {
                    _totO: _fO + _dO + _iO,
                    _totP: _fP + _dP + _iP,
                    _totM: (_fO + _dO + _iO + _fP + _dP + _iP) / 2
                },
                {
                    ReqId: _rq.Requisito,
                    ReqRecord: _rq,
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
Clear(colCalcMatrix);
ForAll(
    colReqDirectSummary As _rqSum,
    Collect(
        colCalcMatrix,
        ForAll(
            colActivityDefs As _act,
            With(
                {
                    _est: LookUp(
                        colProjEstimates,
                        Requisito.Requisito = _rqSum.ReqId && Lower(Trim('Nome da atividade')) = Lower(Trim(_act.Name))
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
                        _hasEstAdj: !IsBlank(_est) && !IsBlank(_est.'Horas ajustadas'),
                        _hasSavedAdj: IsBlank(_est) && !IsBlank(_savedAsg) && _savedAsg.HasOverride,
                        _dvProfName: If(!IsBlank(_est) && !IsBlank(_est.'Perfil Profissional'), _est.'Perfil Profissional'.'Nome do perfil', ""),
                        _dvProfSale: If(!IsBlank(_est) && !IsBlank(_est.'Perfil Profissional') && !IsBlank(_est.'Perfil Profissional'.'Valor de venda por hora'), Value(_est.'Perfil Profissional'.'Valor de venda por hora'), 0),
                        _dvProfCost: If(!IsBlank(_est) && !IsBlank(_est.'Perfil Profissional') && !IsBlank(_est.'Perfil Profissional'.'Custo por hora'), Value(_est.'Perfil Profissional'.'Custo por hora'), 0)
                    },
                    With(
                        {
                            _hasAdj: _hasEstAdj || _hasSavedAdj,
                            _adjVal: If(_hasEstAdj, Value(_est.'Horas ajustadas'), _savedAsg.HoursOverride),
                            _profName: If(
                                !IsBlank(_dvProfName),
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
    !IsBlank(varCurrentProject) && !IsBlank(LookUp(colPortfolioLive, ProjectId = varCurrentProject.Projeto)),
    Patch(
        colPortfolioLive,
        LookUp(colPortfolioLive, ProjectId = varCurrentProject.Projeto),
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

function fxLoadProjectAndRecalc(projectExpr) {
    return `Set(varCurrentProject, ${projectExpr});
Set(varTeamReqFilter, "Todos os requisitos");
Set(varSchedReqFilter, "Todos os requisitos");
Set(varSchedProfileFilter, "Todos os perfis");
Set(varSelectedReqId, Blank());
Set(varEditingItemRecord, Blank());
Set(varEditingItemKey, "");
Set(varEditingItemPrevReqId, Blank());
Set(varDraftItemDesc, "");
ClearCollect(colEffectiveProfiles, colMasterProfiles);
Clear(colSavedAssignments);
If(
    !IsBlank(varCurrentProject),
    With(
        {
            _rawProjJson: Coalesce(varCurrentProject.'Configurações da proposta', "{}"),
            _mRaw: Coalesce(varCurrentProject.'Margem (%)', 35),
            _sRaw: Coalesce(varCurrentProject.'Coeficiente de segurança (%)', 40),
            _tRaw: Coalesce(varCurrentProject.'Impostos (%)', 11.05),
            _aRaw: Coalesce(varCurrentProject.'Adicional (%)', 5)
        },
        Set(varProjName, Coalesce(varCurrentProject.'Nome do projeto', "Novo Orçamento"));
        Set(varClientName, Coalesce(varCurrentProject.Cliente, ""));
        Set(varMarginPct, Round(If(Abs(_mRaw) > 1, _mRaw, _mRaw * 100), 2));
        Set(varSafetyPct, Round(If(Abs(_sRaw) > 1, _sRaw, _sRaw * 100), 2));
        Set(varTaxPct, Round(If(Abs(_tRaw) > 1, _tRaw, _tRaw * 100), 4));
        Set(varAdditionalPct, Round(If(Abs(_aRaw) > 1, _aRaw, _aRaw * 100), 2));
        With(
            {
                _cfg: IfError(ParseJSON(_rawProjJson), ParseJSON("{}"))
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
                        If(!IsBlank(varCurrentProject.'Data de início'), Text(varCurrentProject.'Data de início', "yyyy-mm-dd"), Text(Today(), "yyyy-mm-dd"))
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
                    ForAll(
                        Table(_rawActArr) As _ca,
                        With(
                            {
                                _caName: IfError(Coalesce(Text(_ca.Value.Name), Text(_ca.Value.name), ""), ""),
                                _caCoeff: IfError(
                                    If(
                                        !IsBlank(_ca.Value.Coefficient),
                                        Value(_ca.Value.Coefficient),
                                        !IsBlank(_ca.Value.coefficient),
                                        Value(_ca.Value.coefficient),
                                        0
                                    ),
                                    0
                                ),
                                _caRate: IfError(
                                    If(
                                        !IsBlank(_ca.Value.HourlyRate),
                                        Value(_ca.Value.HourlyRate),
                                        !IsBlank(_ca.Value.hourlyRate),
                                        Value(_ca.Value.hourlyRate),
                                        0
                                    ),
                                    0
                                )
                            },
                            If(
                                !IsBlank(Trim(_caName)),
                                If(
                                    !IsBlank(LookUp(colActivityDefs, Lower(Trim(Name)) = Lower(Trim(_caName)))),
                                    Patch(
                                        colActivityDefs,
                                        LookUp(colActivityDefs, Lower(Trim(Name)) = Lower(Trim(_caName))),
                                        {
                                            Coeff: If(Abs(_caCoeff) > 1, _caCoeff / 100, _caCoeff),
                                            DefaultRate: If(_caRate > 0, _caRate, LookUp(colActivityDefs, Lower(Trim(Name)) = Lower(Trim(_caName))).DefaultRate)
                                        }
                                    ),
                                    Collect(
                                        colActivityDefs,
                                        {
                                            Order: CountRows(colActivityDefs) + 1,
                                            Name: Trim(_caName),
                                            Coeff: If(Abs(_caCoeff) > 1, _caCoeff / 100, _caCoeff),
                                            DefaultRate: If(_caRate > 0, _caRate, 115.68),
                                            DefaultProfile: "Senior AD04",
                                            Kind: "DERIVED"
                                        }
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
                    ForAll(
                        Table(_rawProfArr) As _pr,
                        With(
                            {
                                _prName: IfError(Coalesce(Text(_pr.Value.Name), Text(_pr.Value.name), ""), ""),
                                _prRate: IfError(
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
                                _prCap: IfError(
                                    If(
                                        !IsBlank(_pr.Value.ParallelCapacity),
                                        Value(_pr.Value.ParallelCapacity),
                                        !IsBlank(_pr.Value.parallelCapacity),
                                        Value(_pr.Value.parallelCapacity),
                                        1
                                    ),
                                    1
                                )
                            },
                            If(
                                !IsBlank(Trim(_prName)),
                                If(
                                    !IsBlank(LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_prName)))),
                                    Patch(
                                        colEffectiveProfiles,
                                        LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_prName))),
                                        {
                                            Rate: If(_prRate > 0, _prRate, LookUp(colEffectiveProfiles, Lower(Trim(Name)) = Lower(Trim(_prName))).Rate),
                                            Capacity: Max(1, _prCap)
                                        }
                                    ),
                                    Collect(
                                        colEffectiveProfiles,
                                        {
                                            Order: CountRows(colEffectiveProfiles) + 1,
                                            Code: "CUSTOM",
                                            Name: Trim(_prName),
                                            Rate: If(_prRate > 0, _prRate, 115.68),
                                            Capacity: Max(1, _prCap),
                                            DailyHours: 8
                                        }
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
                    ForAll(
                        Table(_rawAsgArr) As _asg,
                        With(
                            {
                                _asgReq: IfError(Coalesce(Text(_asg.Value.RequirementCode), Text(_asg.Value.requirementCode), ""), ""),
                                _asgAct: IfError(Coalesce(Text(_asg.Value.ActivityName), Text(_asg.Value.activityName), ""), ""),
                                _asgProf: IfError(Coalesce(Text(_asg.Value.ProfessionalProfile), Text(_asg.Value.professionalProfile), ""), ""),
                                _hasOvr: IfError(!IsBlank(_asg.Value.HoursOverride) || !IsBlank(_asg.Value.hoursOverride), false),
                                _ovrVal: IfError(
                                    If(
                                        !IsBlank(_asg.Value.HoursOverride),
                                        Value(_asg.Value.HoursOverride),
                                        !IsBlank(_asg.Value.hoursOverride),
                                        Value(_asg.Value.hoursOverride),
                                        0
                                    ),
                                    0
                                )
                            },
                            If(
                                !IsBlank(Trim(_asgReq)) && !IsBlank(Trim(_asgAct)),
                                Collect(
                                    colSavedAssignments,
                                    {
                                        RequirementCode: Trim(_asgReq),
                                        ActivityName: Trim(_asgAct),
                                        ProfessionalProfile: Trim(_asgProf),
                                        HasOverride: _hasOvr,
                                        HoursOverride: _ovrVal
                                    }
                                )
                            )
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
                    Clear(colProjectTaxes);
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
                            Collect(
                                colProjectTaxes,
                                {
                                    Name: _txName,
                                    Percent: If(Abs(_txPct) > 1, _txPct / 100, _txPct)
                                }
                            )
                        )
                    )
                )
            )
        )
    );
    ClearCollect(colProjReqs, Filter(Requisitos, Projeto.Projeto = varCurrentProject.Projeto));
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-01") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Clear(colProjItemsRaw);
    ForAll(
        colProjReqs As _rqLoad,
        Collect(colProjItemsRaw, Filter('FitGap Items', Requisito.Requisito = _rqLoad.Requisito))
    );
    Clear(colProjEstimates);
    ForAll(
        colProjReqs As _rqEst,
        Collect(colProjEstimates, Filter('Estimativas de Atividade', Requisito.Requisito = _rqEst.Requisito))
    );
    ClearCollect(
        colProjHolidays,
        Filter(Feriados, IsBlank('Projeto (vazio = global)') || 'Projeto (vazio = global)'.Projeto = varCurrentProject.Projeto)
    );
${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
${indentLines(stripSemi(fxRecalculateMemory()), 4)},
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
    Clear(colProjScheduleRaw);
    Clear(colProjSchedule);
    Clear(colReqDirectSummary);
    Clear(colCalcMatrix);
    Clear(colOverviewActivities)
);`;
}

function fxSyncRequirementEstimatesUpsertOnly(reqRecordVarName) {
    return `ForAll(
    Filter(colCalcMatrix, ReqId = ${reqRecordVarName}.Requisito) As _cm,
    With(
        {
            _exEst: LookUp(
                'Estimativas de Atividade',
                Requisito.Requisito = ${reqRecordVarName}.Requisito && Lower(Trim('Nome da atividade')) = Lower(Trim(_cm.ActivityName))
            ),
            _profRec: LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_cm.ProfileName)))
        },
        If(
            !IsBlank(_exEst),
            Patch('Estimativas de Atividade', _exEst, {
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
                    Requisito: ${reqRecordVarName},
                    'Perfil Profissional': _profRec
                })
            )
        )
    )
)`;
}

function fxReloadProjectEstimates() {
    return `Clear(colProjEstimates);
ForAll(
    colProjReqs As _rqReloadEst,
    Collect(colProjEstimates, Filter('Estimativas de Atividade', Requisito.Requisito = _rqReloadEst.Requisito))
);`;
}

function fxSyncRequirementEstimates(reqRecordVarName) {
    return `${fxSyncRequirementEstimatesUpsertOnly(reqRecordVarName)};
${fxReloadProjectEstimates()}`;
}

function fxSyncAllEstimatesToDataverse() {
    return `If(
    !IsBlank(varCurrentProject),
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
    ClearCollect(colProjReqs, Filter(Requisitos, Projeto.Projeto = varCurrentProject.Projeto));
    Clear(colProjItemsRaw);
    ForAll(
        colProjReqs As _rqLoadGen,
        Collect(colProjItemsRaw, Filter('FitGap Items', Requisito.Requisito = _rqLoadGen.Requisito))
    );
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ForAll(
        colProjReqs As _rqGen,
        ForAll(
            Filter(colCalcMatrix, ReqId = _rqGen.Requisito) As _cmGen,
            With(
                {
                    _exEstGen: LookUp(
                        'Estimativas de Atividade',
                        Requisito.Requisito = _rqGen.Requisito && Lower(Trim('Nome da atividade')) = Lower(Trim(_cmGen.ActivityName))
                    ),
                    _profRecGen: LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_cmGen.ProfileName)))
                },
                If(
                    !IsBlank(_exEstGen),
                    Patch('Estimativas de Atividade', _exEstGen, {
                        'Código RQ': _cmGen.ReqCode,
                        Ordem: _cmGen.ActivityOrder,
                        'Tipo de atividade': _cmGen.ActivityName,
                        'Esforço otimista (h)': Round(_cmGen.RawOptHours, 2),
                        'Esforço provável (h)': Round(_cmGen.RawAvgHours, 2),
                        'Esforço pessimista (h)': Round(_cmGen.RawPessHours, 2),
                        'Perfil Profissional': If(!IsBlank(_exEstGen.'Perfil Profissional'), _exEstGen.'Perfil Profissional', _profRecGen)
                    }),
                    Patch('Estimativas de Atividade', Defaults('Estimativas de Atividade'), {
                        'Nome da atividade': _cmGen.ActivityName,
                        'Tipo de atividade': _cmGen.ActivityName,
                        'Código RQ': _cmGen.ReqCode,
                        Ordem: _cmGen.ActivityOrder,
                        'Esforço otimista (h)': Round(_cmGen.RawOptHours, 2),
                        'Esforço provável (h)': Round(_cmGen.RawAvgHours, 2),
                        'Esforço pessimista (h)': Round(_cmGen.RawPessHours, 2),
                        Requisito: _rqGen,
                        'Perfil Profissional': _profRecGen
                    })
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
    !IsBlank(varCurrentProject),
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
                                HoursOverride: If(_cmSer.HasOverride, _cmSer.AvgHours, Blank())
                            }
                        ),
                        ForAll(
                            colSavedAssignments As _saSer,
                            {
                                RequirementCode: _saSer.RequirementCode,
                                ActivityName: _saSer.ActivityName,
                                ProfessionalProfile: _saSer.ProfessionalProfile,
                                HoursOverride: If(_saSer.HasOverride, _saSer.HoursOverride, Blank())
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
                                HoursOverride: If(_cmSer2.HasOverride, _cmSer2.AvgHours, Blank())
                            }
                        ),
                        ForAll(
                            colSavedAssignments As _saSer2,
                            {
                                RequirementCode: _saSer2.RequirementCode,
                                ActivityName: _saSer2.ActivityName,
                                ProfessionalProfile: _saSer2.ProfessionalProfile,
                                HoursOverride: If(_saSer2.HasOverride, _saSer2.HoursOverride, Blank())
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
        Set(
            varCurrentProject,
            Patch(
                Projetos,
                LookUp(Projetos, Projeto = varCurrentProject.Projeto),
                {
                    'Nome do projeto': If(IsBlank(Trim(varProjName)), "Orçamento Semantix", Trim(varProjName)),
                    Cliente: Trim(varClientName),
                    'Margem (%)': _mSave,
                    'Coeficiente de segurança (%)': _sSave,
                    'Impostos (%)': _tSave,
                    'Adicional (%)': _aSave,
                    'Configurações da proposta': _serializedCfg
                }
            )
        )
    );
    ForAll(
        colProjReqs As _rqSyncAll,
        ${indentLines(fxSyncRequirementEstimatesUpsertOnly("_rqSyncAll"), 8)}
    );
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
If(
    !IsBlank(varCurrentProject),
    With(
        { _reloadedProj: LookUp(Projetos, Projeto = varCurrentProject.Projeto) },
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("Coalesce(_reloadedProj, First(Projetos))")), 8)}
    ),
    ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos)")), 4)}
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
    With(
        {
            _createdProj: Patch(Projetos, Defaults(Projetos), {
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
            })
        },
        Refresh(Projetos);
        ${indentLines(stripSemi(fxBuildPortfolioLive()), 8)};
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("_createdProj")), 8)};
        Set(varStatus, "Novo orçamento '" & _newCode & "' criado na tabela Projetos do Dataverse.")
    )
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
    const {
        profilesLines,
        platformsLines,
        categoriesLines,
        stageLines,
        actLines,
        rateLines
    } = buildStaticCatalogsLines();

    return `If(
    !varInitialDataverseSyncDone || CountRows(colStageFilters) = 0,
    If(
        CountRows(colStageFilters) = 0,
        ClearCollect(
            colStageFilters,
${stageLines}
        );
        Reset(s00_ddStage)
    );
    If(
        CountRows(colOfficialProfiles) = 0,
        ClearCollect(
            colOfficialProfiles,
${profilesLines}
        )
    );
    If(
        CountRows(colPlatforms) = 0,
        ClearCollect(
            colPlatforms,
${platformsLines}
        )
    );
    If(
        CountRows(colCategories) = 0,
        ClearCollect(
            colCategories,
${categoriesLines}
        )
    );
    If(
        CountRows(colDefaultActivityDefs) = 0,
        ClearCollect(
            colDefaultActivityDefs,
${actLines}
        );
        ClearCollect(colActivityDefs, colDefaultActivityDefs)
    );
    If(
        CountRows(colDefaultComplexityRates) = 0,
        ClearCollect(
            colDefaultComplexityRates,
${rateLines}
        );
        ClearCollect(colEffectiveRates, colDefaultComplexityRates)
    );
    Set(varInitialDataverseSyncDone, true);
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    If(
        IsBlank(varCurrentProject),
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(Projetos)")), 8)};
        Reset(s00_txtHdrProject);
        Reset(s00_txtHdrClient);
        Reset(s00_txtHdrCode)
    );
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

    const onStartBody = [
        `Set(varInitialDataverseSyncDone, false);`,
        `Set(varStatus, "Conectado diretamente às 8 tabelas atos_* do Microsoft Dataverse.");`,
        `Set(varSelectedStageFilter, "Todas as etapas");`,
        `Set(varSelectedReqId, Blank());`,
        `Set(varEditingItemRecord, Blank());`,
        `Set(varEditingItemKey, "");`,
        `Set(varEditingItemPrevReqId, Blank());`,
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
        `ClearCollect(\n            colNlqRows,\n            { RowOrder: 1, Badge: "", Col1: "", Col2: "", Col3: "", Col4: "", Col5: "", Highlight: false }\n        );`,
        `Clear(colNlqRows);`,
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
        `ClearCollect(\n            colSavedAssignments,\n            { RequirementCode: "", ActivityName: "", ProfessionalProfile: "", HasOverride: false, HoursOverride: 0 }\n        );`,
        `Clear(colSavedAssignments);`,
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
        `ClearCollect(\n            colFunnelStages,\n            ForAll(\n                Table(\n                    { StageOrder: 1, Stage: "Em Estimativa" },\n                    { StageOrder: 2, Stage: "Em Revisão SDM" },\n                    { StageOrder: 3, Stage: "Enviada ao Cliente" },\n                    { StageOrder: 4, Stage: "Go" },\n                    { StageOrder: 5, Stage: "No-Go" }\n                ) As _fsInit,\n                {\n                    StageOrder: _fsInit.StageOrder,\n                    Stage: _fsInit.Stage,\n                    StageCount: 0,\n                    StageHours: 0,\n                    StageValue: 0,\n                    SharePct: 0\n                }\n            )\n        );`,
        `Set(varFunnelMaxStageValue, 1);`,
        fxRefreshMasterCatalogs(),
        fxBuildPortfolioLive(),
        stripSemi(fxLoadProjectAndRecalc("First(Projetos)")) + ";",
        `Set(varInitialDataverseSyncDone, true)`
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
    fxReloadProjectSchedule,
    fxBuildPortfolioLive,
    fxRecalculateMemory,
    fxLoadProjectAndRecalc,
    fxSyncRequirementEstimatesUpsertOnly,
    fxReloadProjectEstimates,
    fxSyncRequirementEstimates,
    fxSyncAllEstimatesToDataverse,
    fxSaveCurrentProjectToDataverse,
    fxRefreshAllFromDataverse,
    fxCreateNewBudgetQuick,
    fxInitialPortfolioAutoSync,
    buildAppFxYaml
};
