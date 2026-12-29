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
    LIFECYCLE_STAGES,
    STAGE_FILTERS,
    ACCESS_ROLES,
    NATIONAL_HOLIDAYS_SEED,
    DEFAULT_ACTIVITIES,
    DEFAULT_COMPLEXITY_RATES,
    ACCELERATOR_TEMPLATES,
    BLANK_GUID_FX,
    BLANK_NUMBER_FX,
    BLANK_DATE_FX,
    fxCanEditActiveProjectExpr,
    indentLines
} = require("./constants");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function fxWithActionFeedback(loadingTitleExpr, doneTitleExpr, innerFx) {
    return `Set(varActionModalTitle, ${loadingTitleExpr});
Set(varActionModalDoneTitle, ${doneTitleExpr});
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
${stripSemi(innerFx)};
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;
}

function fxCalcOpenBusinessMinutesExpr(startDtExpr, endDtExpr) {
    return `With(
    {
        _bStartDt: ${startDtExpr},
        _bEndDt: ${endDtExpr}
    },
    If(
        IsBlank(_bStartDt) || IsBlank(_bEndDt) || _bEndDt <= _bStartDt,
        0,
        With(
            {
                _sDay: Date(Year(_bStartDt), Month(_bStartDt), Day(_bStartDt)),
                _eDay: Date(Year(_bEndDt), Month(_bEndDt), Day(_bEndDt)),
                _sMinOfDay: Hour(_bStartDt) * 60 + Minute(_bStartDt),
                _eMinOfDay: Hour(_bEndDt) * 60 + Minute(_bEndDt)
            },
            With(
                {
                    _spanDays: Min(730, Max(0, DateDiff(_sDay, _eDay, TimeUnit.Days)))
                },
                Coalesce(
                    Sum(
                        ForAll(
                            Sequence(_spanDays + 1, 0, 1) As _bIdx,
                            With(
                                {
                                    _curD: DateAdd(_sDay, _bIdx.Value, TimeUnit.Days),
                                    _winStart: If(_bIdx.Value = 0, _sMinOfDay, 540),
                                    _winEnd: If(_bIdx.Value = _spanDays, _eMinOfDay, 1080)
                                },
                                With(
                                    {
                                        _isBiz: Weekday(_curD, StartOfWeek.Monday) <= 5 &&
                                            IsBlank(
                                                LookUp(
                                                    colProjHolidays,
                                                    Date(Year('Data do feriado'), Month('Data do feriado'), Day('Data do feriado')) = _curD
                                                )
                                            ) &&
                                            IsBlank(
                                                LookUp(
                                                    colNationalHolidaysSeed,
                                                    DateIso = Text(_curD, "yyyy-mm-dd")
                                                )
                                            ),
                                        _mornMin: Max(0, Min(_winEnd, 720) - Max(_winStart, 540)),
                                        _aftMin: Max(0, Min(_winEnd, 1080) - Max(_winStart, 780))
                                    },
                                    {
                                        DayMin: If(_isBiz && _winEnd > _winStart, _mornMin + _aftMin, 0)
                                    }
                                )
                            )
                        ),
                        DayMin
                    ),
                    0
                )
            )
        )
    )
)`;
}

function fxFormatOpenBusinessMinutesExpr(bizMinExpr, isClosedExpr = "false") {
    return `With(
    {
        _totBizMin: Max(0, Coalesce(${bizMinExpr}, 0)),
        _bIsClosed: Coalesce(${isClosedExpr}, false)
    },
    With(
        {
            _bizHrs: Round(_totBizMin / 60, 1),
            _bizDays: Round(_totBizMin / 480, 1)
        },
        Text(_bizHrs, "0.0", "pt-BR") & " h úteis (" & Text(_bizDays, "0.0", "pt-BR") & " d úteis)" & If(_bIsClosed, " • Encerrado", "")
    )
)`;
}

function fxCalcOpenBusinessHoursExpr(startDtExpr, endDtExpr, isClosedExpr = "false") {
    return fxFormatOpenBusinessMinutesExpr(
        fxCalcOpenBusinessMinutesExpr(startDtExpr, endDtExpr),
        isClosedExpr
    );
}

function fxFormatDateTimeIsoExpr(dtExpr = "Now()") {
    return `With({ _dtIso: ${dtExpr} }, Text(Year(_dtIso), "0000") & "-" & Right("0" & Text(Month(_dtIso)), 2) & "-" & Right("0" & Text(Day(_dtIso)), 2) & "T" & Right("0" & Text(Hour(_dtIso)), 2) & ":" & Right("0" & Text(Minute(_dtIso)), 2) & ":" & Right("0" & Text(Second(_dtIso)), 2))`;
}

function fxFormatDateTimeBrExpr(dtExpr = "Now()") {
    return `With({ _dtBr: ${dtExpr} }, Right("0" & Text(Day(_dtBr)), 2) & "/" & Right("0" & Text(Month(_dtBr)), 2) & "/" & Text(Year(_dtBr), "0000") & " " & Right("0" & Text(Hour(_dtBr)), 2) & ":" & Right("0" & Text(Minute(_dtBr)), 2))`;
}

function fxFormatCompactTimeIdExpr(dtExpr = "Now()") {
    return `With({ _dtId: ${dtExpr} }, Right("0" & Text(Hour(_dtId)), 2) & Right("0" & Text(Minute(_dtId)), 2) & Right("0" & Text(Second(_dtId)), 2))`;
}

function fxResolveOpenEndDtExpr(stageExpr, decIsoExpr, decTsExpr, decAtExpr) {
    return `If(
    (${stageExpr}) in ["Go", "No-Go"],
    With(
        {
            _dIso: Substitute(Trim(Coalesce(${decIsoExpr}, "")), ":nn", ":00"),
            _dTs: Substitute(Trim(Coalesce(${decTsExpr}, "")), ":nn", ":00"),
            _dAt: Trim(Coalesce(${decAtExpr}, ""))
        },
        Coalesce(
            If(!IsBlank(_dIso), IfError(DateTimeValue(_dIso), Blank()), Blank()),
            If(
                Len(_dTs) >= 16 && Mid(_dTs, 3, 1) = "/" && Mid(_dTs, 6, 1) = "/",
                IfError(
                    DateTime(
                        Value(Mid(_dTs, 7, 4)),
                        Value(Mid(_dTs, 4, 2)),
                        Value(Left(_dTs, 2)),
                        Value(Mid(_dTs, 12, 2)),
                        IfError(Value(Mid(_dTs, 15, 2)), 0),
                        0
                    ),
                    Blank()
                ),
                !IsBlank(_dTs),
                IfError(DateTimeValue(_dTs, "pt-BR"), IfError(DateTimeValue(_dTs), Blank())),
                Blank()
            ),
            If(
                Len(_dAt) >= 10 && Mid(_dAt, 5, 1) = "-",
                IfError(
                    DateTime(Value(Left(_dAt, 4)), Value(Mid(_dAt, 6, 2)), Value(Mid(_dAt, 9, 2)), 18, 0, 0),
                    Blank()
                ),
                Blank()
            ),
            Now()
        )
    ),
    Now()
)`;
}

function fxFormatElapsedMinutes(minExpr) {
    const cleanExpr = String(minExpr || "0").trim();
    if (cleanExpr === "varEstElapsedMin") {
        return `If(
    !IsBlank(Trim(varOpenBizLabel)),
    varOpenBizLabel,
    ${indentLines(fxFormatOpenBusinessMinutesExpr("varEstElapsedMin", 'varStage in ["Go", "No-Go"]'), 4).trimStart()}
)`;
    }
    const rowFieldMatch = cleanExpr.match(/^([A-Za-z0-9_]+)\.EstElapsedMin$/);
    if (rowFieldMatch) {
        const recAlias = rowFieldMatch[1];
        return `If(
    !IsBlank(Trim(${recAlias}.OpenBizLabel)),
    ${recAlias}.OpenBizLabel,
    ${indentLines(fxFormatOpenBusinessMinutesExpr(`Coalesce(${recAlias}.OpenBizMinutes, ${recAlias}.EstElapsedMin, 0)`, `${recAlias}.Stage in ["Go", "No-Go"]`), 4).trimStart()}
)`;
    }
    return fxFormatOpenBusinessMinutesExpr(cleanExpr, "false");
}

function fxEnsureMasterDataInTenant() {
    return `IfError(
    If(
        IsEmpty(Filter('Taxas de Complexidade', !IsBlank('Taxa de Complexidade'))),
        CountRows(
            ForAll(
                colDefaultComplexityRates As _drSeed,
                Patch(
                    'Taxas de Complexidade',
                    Defaults('Taxas de Complexidade'),
                    {
                        Name: _drSeed.Category & " - " & _drSeed.Complexity,
                        Categoria: _drSeed.Category,
                        Complexidade: _drSeed.Complexity,
                        'Horas Otimistas': _drSeed.Opt,
                        'Horas Pessimistas': _drSeed.Pess
                    }
                )
            )
        ) >= 0 && Refresh('Taxas de Complexidade'),
        true
    ),
    false
);
IfError(
    If(
        IsEmpty(Filter('Perfis Profissionais', !IsBlank('Perfil Profissional'))),
        CountRows(
            ForAll(
                colOfficialProfiles As _opSeed,
                Patch(
                    'Perfis Profissionais',
                    Defaults('Perfis Profissionais'),
                    {
                        'Nome do perfil': _opSeed.Name,
                        Especialidade: _opSeed.Code,
                        'Custo por hora': _opSeed.Rate,
                        'Valor de venda por hora': _opSeed.Rate,
                        'Horas produtivas por dia': 8,
                        'Capacidade paralela': 1
                    }
                )
            )
        ) >= 0 && Refresh('Perfis Profissionais'),
        true
    ),
    false
);
IfError(
    If(
        IsEmpty(Filter(Feriados, !IsBlank(Feriado))),
        CountRows(
            ForAll(
                colNationalHolidaysSeed As _holSeed,
                Patch(
                    Feriados,
                    Defaults(Feriados),
                    {
                        'Nome do feriado': _holSeed.Name,
                        'Data do feriado': DateValue(_holSeed.DateIso, "en-US")
                    }
                )
            )
        ) >= 0 && Refresh(Feriados),
        true
    ),
    false
);
IfError(
    If(
        IsEmpty(Filter('Parâmetros FitGap', !IsBlank('Parâmetro FitGap'))),
        !IsBlank(
            Patch(
                'Parâmetros FitGap',
                Defaults('Parâmetros FitGap'),
                {
                    'Chave de configuração': "GLOBAL",
                    'Modo de disparo de e-mail': "PUSH_ATIVO",
                    'Caixa de correio SDM padrão': "fernando.guilhem@semantix.ai",
                    'Nome SDM padrão': "Fernando Guilhem",
                    'Domínio de e-mail padrão': "@semantix.ai",
                    'Caixa de correio remetente': "",
                    'Caixa de correio de homologação': "",
                    'Caixa adicional Validação Técnica': "",
                    'URL base do ambiente': "",
                    'Modo padrão Azure DevOps': "PROJETO_EXISTENTE",
                    'Processo Azure DevOps': "Agile",
                    'Tipos de Work Item Azure DevOps': "Epic;Feature;User Story",
                    'Webhook Google Chat (Fase 2)': ""
                }
            ).'Parâmetro FitGap'
        ) && Refresh('Parâmetros FitGap'),
        true
    ),
    false
);
IfError(
    If(
        IsEmpty(Filter('Usuários FitGap', !IsBlank('Usuário FitGap'))),
        !IsBlank(
            Patch(
                'Usuários FitGap',
                Defaults('Usuários FitGap'),
                {
                    'Nome completo': "Flavio Dantas",
                    'E-mail': "flavio.dantas@semantix.ai",
                    'Nível / Cargo': "ARC06",
                    'Perfis de acesso': "ADMIN;ARQUITETO",
                    'Capacidade base (%)': 100,
                    'Senha de acesso': "Semantix@2026",
                    'Ativo': "Sim",
                    'Identificador Google Chat': ""
                }
            ).'Usuário FitGap'
        ) &&
        !IsBlank(
            Patch(
                'Usuários FitGap',
                Defaults('Usuários FitGap'),
                {
                    'Nome completo': "Fernando Guilhem",
                    'E-mail': "fernando.guilhem@semantix.ai",
                    'Nível / Cargo': "SDM",
                    'Perfis de acesso': "SDM",
                    'Capacidade base (%)': 0,
                    'Senha de acesso': "Semantix@2026",
                    'Ativo': "Sim",
                    'Identificador Google Chat': ""
                }
            ).'Usuário FitGap'
        ) && Refresh('Usuários FitGap'),
        With(
            {
                _flavioRow: LookUp('Usuários FitGap', Lower(Trim('E-mail')) = "flavio.dantas@semantix.ai")
            },
            If(
                !IsBlank(_flavioRow) &&
                (
                    !( ";ADMIN;" in (";" & Upper(Trim(Coalesce(_flavioRow.'Perfis de acesso', ""))) & ";") ) ||
                    !( ";ARQUITETO;" in (";" & Upper(Trim(Coalesce(_flavioRow.'Perfis de acesso', ""))) & ";") )
                ),
                !IsBlank(
                    Patch(
                        'Usuários FitGap',
                        _flavioRow,
                        {
                            'Nível / Cargo': Coalesce(If(IsBlank(Trim(_flavioRow.'Nível / Cargo')), Blank(), _flavioRow.'Nível / Cargo'), "ARC06"),
                            'Perfis de acesso': "ADMIN;ARQUITETO",
                            'Ativo': "Sim"
                        }
                    ).'Usuário FitGap'
                ) && Refresh('Usuários FitGap'),
                true
            )
        )
    ),
    false
);`;
}

function fxRefreshUsersAndParams() {
    return `IfError(Refresh('Usuários FitGap'), false);
IfError(Refresh('Parâmetros FitGap'), false);
IfError(
    CountRows(
        ClearCollect(
            colFitGapUsers,
            Sort(
                ForAll(
                    Filter('Usuários FitGap', !IsBlank('Usuário FitGap')) As _u,
                    {
                        UserGuidStr: Text(_u.'Usuário FitGap'),
                        FullName: Coalesce(_u.'Nome completo', ""),
                        Email: Lower(Trim(Coalesce(_u.'E-mail', ""))),
                        Tier: Upper(Trim(Coalesce(_u.'Nível / Cargo', ""))),
                        Roles: Upper(Trim(Coalesce(_u.'Perfis de acesso', "ANALISTA"))),
                        BaseCapPct: If(
                            !IsBlank(_u.'Capacidade base (%)'),
                            Value(_u.'Capacidade base (%)'),
                            Upper(Trim(Coalesce(_u.'Nível / Cargo', ""))) in ["SDM", "ADMIN"] || Upper(Trim(Coalesce(_u.'Perfis de acesso', ""))) in ["SDM", "ADMIN"],
                            0,
                            100
                        ),
                        AccessPass: Coalesce(_u.'Senha de acesso', ""),
                        ActiveFlag: Coalesce(_u.'Ativo', "Sim"),
                        GoogleChatId: Coalesce(_u.'Identificador Google Chat', ""),
                        DisplayLabel: Coalesce(_u.'Nome completo', "") & If(!IsBlank(Trim(_u.'Nível / Cargo')), " (" & Upper(Trim(_u.'Nível / Cargo')) & ")", "")
                    }
                ),
                FullName,
                SortOrder.Ascending
            )
        )
    ) >= 0,
    false
);
ClearCollect(
    colNonPmEstimators,
    Filter(
        colFitGapUsers,
        ActiveFlag = "Sim" &&
        (
            ("ANALISTA" in Roles) ||
            ("ARQUITETO" in Roles) ||
            ("ADMIN" in Roles) ||
            (Tier in ["ARC06", "ARC05", "AD05", "AD04", "AD03", "AD02", "AD01", "IN01"])
        )
    )
);
IfError(
    With(
        {
            _paramRows: ForAll(
                Filter('Parâmetros FitGap', !IsBlank('Parâmetro FitGap')) As _pf,
                {
                    ParamGuidStr: Text(_pf.'Parâmetro FitGap'),
                    CfgKey: Upper(Trim(Coalesce(_pf.'Chave de configuração', "GLOBAL"))),
                    PushMode: Trim(Coalesce(_pf.'Modo de disparo de e-mail', "")),
                    SenderMbx: Trim(Coalesce(_pf.'Caixa de correio remetente', "")),
                    TestMbx: Trim(Coalesce(_pf.'Caixa de correio de homologação', "")),
                    SdmEmail: Lower(Trim(Coalesce(_pf.'Caixa de correio SDM padrão', ""))),
                    SdmName: Trim(Coalesce(_pf.'Nome SDM padrão', "")),
                    ArchExtra: Lower(Trim(Coalesce(_pf.'Caixa adicional Validação Técnica', ""))),
                    DefDomain: Lower(Trim(Coalesce(_pf.'Domínio de e-mail padrão', ""))),
                    EnvUrl: Trim(Coalesce(_pf.'URL base do ambiente', "")),
                    AdoOrgUrl: Trim(Coalesce(_pf.'URL da Organização Azure DevOps', "")),
                    AdoPat: If(varAuthIsAdmin, Trim(Coalesce(_pf.'Token PAT Azure DevOps', "")), ""),
                    HasAdoPat: !IsBlank(Trim(Coalesce(_pf.'Token PAT Azure DevOps', ""))),
                    AdoDefMode: Trim(Coalesce(_pf.'Modo padrão Azure DevOps', "PROJETO_EXISTENTE")),
                    AdoDefProj: Trim(Coalesce(_pf.'Projeto padrão Azure DevOps', "")),
                    AdoProc: Trim(Coalesce(_pf.'Processo Azure DevOps', "Agile")),
                    AdoWits: Trim(Coalesce(_pf.'Tipos de Work Item Azure DevOps', "Epic;Feature;User Story")),
                    AdoArea: Trim(Coalesce(_pf.'Area Path base Azure DevOps', "")),
                    ChatHook: Trim(Coalesce(_pf.'Webhook Google Chat (Fase 2)', ""))
                }
            )
        },
        With(
            {
                _globPrm: Coalesce(
                    LookUp(_paramRows, CfgKey = "GLOBAL"),
                    First(_paramRows)
                )
            },
            Set(varParamGuidStr, If(!IsBlank(_globPrm), _globPrm.ParamGuidStr, ""));
            Set(varParamPushMode, If(!IsBlank(_globPrm) && !IsBlank(_globPrm.PushMode), _globPrm.PushMode, "PUSH_ATIVO"));
            Set(varParamSenderMailbox, If(!IsBlank(_globPrm), _globPrm.SenderMbx, ""));
            Set(varParamTestMailbox, If(!IsBlank(_globPrm), _globPrm.TestMbx, ""));
            Set(varParamSdmDefaultEmail, If(!IsBlank(_globPrm) && !IsBlank(_globPrm.SdmEmail), _globPrm.SdmEmail, "fernando.guilhem@semantix.ai"));
            Set(varParamSdmDefaultName, If(!IsBlank(_globPrm) && !IsBlank(_globPrm.SdmName), _globPrm.SdmName, "Fernando Guilhem"));
            Set(varParamArchExtraEmail, If(!IsBlank(_globPrm), _globPrm.ArchExtra, ""));
            Set(varParamDefaultDomain, If(!IsBlank(_globPrm) && !IsBlank(_globPrm.DefDomain), _globPrm.DefDomain, "@semantix.ai"));
            Set(varParamEnvBaseUrl, If(!IsBlank(_globPrm), _globPrm.EnvUrl, ""));
            Set(varAdminParamSection, "GERAL");
            Set(varShowAdoPatPlain, false);
            Set(varParamAdoOrgUrl, If(!IsBlank(_globPrm), _globPrm.AdoOrgUrl, ""));
            Set(varParamAdoPat, If(!IsBlank(_globPrm), _globPrm.AdoPat, ""));
            Set(varParamHasAdoPat, If(!IsBlank(_globPrm), _globPrm.HasAdoPat, false));
            Set(varParamAdoDefaultMode, If(!IsBlank(_globPrm), _globPrm.AdoDefMode, "PROJETO_EXISTENTE"));
            Set(varParamAdoDefaultProject, If(!IsBlank(_globPrm), _globPrm.AdoDefProj, ""));
            Set(varParamAdoProcess, If(!IsBlank(_globPrm), _globPrm.AdoProc, "Agile"));
            Set(varParamAdoWorkItemTypes, If(!IsBlank(_globPrm), _globPrm.AdoWits, "Epic;Feature;User Story"));
            Set(varParamAdoAreaBase, If(!IsBlank(_globPrm), _globPrm.AdoArea, ""));
            Set(varParamGoogleChatWebhook, If(!IsBlank(_globPrm), _globPrm.ChatHook, ""))
        )
    ),
    false
);`;
}

function fxBuildDecisionSummaryExpr() {
    return `Left(
    "Orçamento: " & If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)) & " — " & Coalesce(varProjName, "") &
    " | Cliente: " & Coalesce(If(!IsBlank(Trim(varClientName)), Trim(varClientName), Blank()), If(!IsBlank(Trim(varProjClient)), Trim(varProjClient), Blank()), "-") & Char(10) &
    "PM Criador: " & Coalesce(If(!IsBlank(Trim(varCreatedByPm)), Trim(varCreatedByPm), Blank()), "-") &
    " | Analista: " & Coalesce(If(!IsBlank(Trim(varEstimatorName)), Trim(varEstimatorName), Blank()), "-") &
    " | Tempo em Aberto: " & ${fxFormatElapsedMinutes("varEstElapsedMin")} &
    If(!IsBlank(Trim(varTechValidatedBy)), " | Validador Técnico: " & Trim(varTechValidatedBy), "") & Char(10) &
    "Escopo: " & Text(CountRows(colProjReqs)) & " requisito(s) • " & Text(CountRows(colProjItems)) & " item(ns) Fit-Gap" & Char(10) &
    "Esforço: Otimista " & Text(Coalesce(varOptTotalHours, varOptRoundedHours, 0), "#,##0.0", "pt-BR") & " h | Média " & Text(Coalesce(varAvgTotalHours, varAvgRoundedHours, 0), "#,##0.0", "pt-BR") & " h | Pessimista " & Text(Coalesce(varPessTotalHours, varPessRoundedHours, 0), "#,##0.0", "pt-BR") & " h" & Char(10) &
    "Valor Estimado (Média): R$ " & Text(Coalesce(varAvgEstimatedPrice, 0), "#,##0.00", "pt-BR") &
    " | Margem: " & Text(Coalesce(varMarginPct, 0), "0.0", "pt-BR") & "% | Segurança: " & Text(Coalesce(varSafetyPct, 0), "0.0", "pt-BR") & "%",
    1900
)`;
}

function fxEnqueuePushNotification(opts = {}) {
    const {
        eventCodeExpr = "\"NOTIFICACAO\"",
        stageExpr = "Coalesce(varStage, \"Em Estimativa\")",
        targetRolesExpr = "\"\"",
        requiresDecisionExpr = "\"Sim\"",
        targetEmailsExpr = "\"\"",
        targetNamesExpr = "\"\"",
        subjectExpr = "\"Notificação Estimatix\"",
        summaryExpr = fxBuildDecisionSummaryExpr(),
        messageExpr = "\"\"",
        projGuidStrExpr = "varProjGuidStr",
        supersedePendingDecisionExpr = null,
        markSenderReadExpr = "false"
    } = opts;

    const shouldSupersedeFx = supersedePendingDecisionExpr !== null
        ? `(${supersedePendingDecisionExpr}) || (_enqReqDec = "Sim")`
        : `(_enqReqDec = "Sim")`;

    return `With(
    {
        _enqProjId: If(
            !IsBlank(Trim(${projGuidStrExpr})),
            GUID(Trim(${projGuidStrExpr})),
            varCurrentProjectId
        ),
        _enqReqDec: Coalesce(${requiresDecisionExpr}, "Sim"),
        _enqOrigEmails: Trim(Coalesce(${targetEmailsExpr}, ""))
    },
    If(
        !IsBlank(_enqProjId),
        With(
            {
                _staleNotifs: If(
                    ${shouldSupersedeFx},
                    ForAll(
                        Filter(
                            'Notificações FitGap',
                            Projeto.Projeto = _enqProjId &&
                            'Requer decisão' = "Sim" &&
                            'Status E-mail' = "Pendente"
                        ) As _sn,
                        {
                            StaleId: _sn.'Notificação FitGap'
                        }
                    ),
                    Filter(
                        Table({ StaleId: ${BLANK_GUID_FX} }),
                        false
                    )
                ),
                _enqEffEmails: If(
                    (Upper(Trim(varParamPushMode)) in ["PUSH_HOMOLOGACAO", "HOMOLOGACAO"]) && !IsBlank(Trim(varParamTestMailbox)),
                    Lower(Trim(varParamTestMailbox)),
                    Lower(_enqOrigEmails)
                ),
                _enqInitReadReceipts: If(
                    (${markSenderReadExpr}) &&
                    _enqReqDec = "Não" &&
                    !(Upper(Trim(varParamPushMode)) in ["PUSH_HOMOLOGACAO", "HOMOLOGACAO"]) &&
                    !IsBlank(Trim(varCurrentUserEmail)),
                    ";" & Lower(Trim(varCurrentUserEmail)) & ";",
                    ""
                )
            },
            If(
                CountRows(_staleNotifs) > 0,
                ForAll(
                    _staleNotifs As _stRow,
                    Patch(
                        'Notificações FitGap',
                        LookUp('Notificações FitGap', 'Notificação FitGap' = _stRow.StaleId),
                        {
                            'Status E-mail': "Substituída"
                        }
                    )
                )
            );
            Patch(
                'Notificações FitGap',
                Defaults('Notificações FitGap'),
                {
                    Assunto: Left(Coalesce(${subjectExpr}, "Notificação Estimatix"), 295),
                    Evento: Left(Coalesce(${eventCodeExpr}, "NOTIFICACAO"), 95),
                    'Etapa correspondente': Left(Coalesce(${stageExpr}, "Em Estimativa"), 95),
                    'Perfis alvo': Left(Coalesce(${targetRolesExpr}, ""), 195),
                    'Requer decisão': _enqReqDec,
                    'Resumo para decisão': Left(Coalesce(${summaryExpr}, ""), 1950),
                    'Caixa remetente configurada': If(!IsBlank(Trim(varParamSenderMailbox)), Trim(varParamSenderMailbox), "Push Interno Estimatix"),
                    'Destinatários efetivos (E-mail)': Left(_enqEffEmails, 990),
                    'Destinatários originais': Left(_enqOrigEmails, 990),
                    'Destinatários (Nomes)': Left(Coalesce(${targetNamesExpr}, ""), 990),
                    Mensagem: Left(Coalesce(${messageExpr}, ""), 95000),
                    'Respondido por': _enqInitReadReceipts,
                    'Status E-mail': If(
                        Upper(Trim(varParamPushMode)) in ["FILA_APENAS", "DESATIVADO"],
                        "Registrado na Fila (Push Silencioso)",
                        _enqReqDec = "Sim",
                        "Pendente",
                        "Informativa"
                    ),
                    'Status Google Chat': "Fase 2 - Pendente",
                    'Disparado por': If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), "Sistema"),
                    'Data e hora do disparo': ${fxFormatDateTimeBrExpr("Now()")},
                    Projeto: LookUp(Projetos, Projeto = _enqProjId)
                }
            );
            Refresh('Notificações FitGap')
        )
    )
);`;
}

function fxMarkPushInfoAsRead(pushItemExpr = "ThisItem") {
    return `With(
    {
        _mkNotifGuidStr: Trim(Coalesce(${pushItemExpr}.NotifGuidStr, "")),
        _mkUserMail: Lower(Trim(Coalesce(varCurrentUserEmail, "")))
    },
    If(
        !IsBlank(_mkNotifGuidStr) && !IsBlank(_mkUserMail),
        With(
            {
                _targetGuid: GUID(_mkNotifGuidStr)
            },
            With(
                {
                    _existingGuid: LookUp('Notificações FitGap', 'Notificação FitGap' = _targetGuid).'Notificação FitGap',
                    _rawPrevResp: Coalesce(LookUp('Notificações FitGap', 'Notificação FitGap' = _targetGuid).'Respondido por', "")
                },
                If(
                    !IsBlank(_existingGuid),
                    With(
                        {
                            _prevResp: Trim(_rawPrevResp),
                            _normPrev: ";" & Lower(Substitute(_rawPrevResp, " ", "")) & ";",
                            _mailToken: ";" & _mkUserMail & ";"
                        },
                        If(
                            !(_mailToken in _normPrev),
                            Patch(
                                'Notificações FitGap',
                                LookUp('Notificações FitGap', 'Notificação FitGap' = _targetGuid),
                                {
                                    'Respondido por': Left(
                                        If(
                                            IsBlank(_prevResp),
                                            ";" & _mkUserMail & ";",
                                            EndsWith(_prevResp, ";"),
                                            _prevResp & _mkUserMail & ";",
                                            _prevResp & ";" & _mkUserMail & ";"
                                        ),
                                        1990
                                    ),
                                    'Data e hora da resposta': ${fxFormatDateTimeBrExpr("Now()")}
                                }
                            )
                        )
                    )
                )
            )
        );
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)}
    )
);`;
}

function fxMarkAllInfoPushesAsRead() {
    return `With(
    {
        _mkAllUserMail: Lower(Trim(Coalesce(varCurrentUserEmail, ""))),
        _mkInfoTargets: ForAll(
            Filter(colMyPendingPushes, RequerDecisao <> "Sim" && !IsBlank(Trim(NotifGuidStr))) As _mip,
            {
                TargetGuid: GUID(Trim(_mip.NotifGuidStr))
            }
        )
    },
    If(
        !IsBlank(_mkAllUserMail) && CountRows(_mkInfoTargets) > 0,
        ForAll(
            _mkInfoTargets As _mt,
            With(
                {
                    _exGuid: LookUp('Notificações FitGap', 'Notificação FitGap' = _mt.TargetGuid).'Notificação FitGap',
                    _rawPr: Coalesce(LookUp('Notificações FitGap', 'Notificação FitGap' = _mt.TargetGuid).'Respondido por', "")
                },
                If(
                    !IsBlank(_exGuid),
                    With(
                        {
                            _pR: Trim(_rawPr),
                            _nP: ";" & Lower(Substitute(_rawPr, " ", "")) & ";",
                            _mT: ";" & _mkAllUserMail & ";"
                        },
                        If(
                            !(_mT in _nP),
                            Patch(
                                'Notificações FitGap',
                                LookUp('Notificações FitGap', 'Notificação FitGap' = _mt.TargetGuid),
                                {
                                    'Respondido por': Left(
                                        If(
                                            IsBlank(_pR),
                                            ";" & _mkAllUserMail & ";",
                                            EndsWith(_pR, ";"),
                                            _pR & _mkAllUserMail & ";",
                                            _pR & ";" & _mkAllUserMail & ";"
                                        ),
                                        1990
                                    ),
                                    'Data e hora da resposta': ${fxFormatDateTimeBrExpr("Now()")}
                                }
                            )
                        )
                    )
                )
            )
        );
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)}
    )
);`;
}

function fxDispatchStagePushMatrix(eventKeyLiteral, extraNoteExpr = "\"\"") {
    const rawKey = String(eventKeyLiteral || "").trim();
    const unquotedKey = rawKey.replace(/^"|"$/g, "");
    const knownEvents = [
        "CRIACAO_ORCAMENTO",
        "ATRIBUICAO_ESTIMATIVA",
        "REGRESSAO_ESTIMATIVA",
        "VALIDACAO_TECNICA",
        "REVISAO_SDM",
        "ENVIADA_CLIENTE",
        "DECISAO_GO",
        "DECISAO_NOGO"
    ];
    const isStaticEvent = knownEvents.includes(unquotedKey);

    const buildEventActionFx = (evtName) => {
        if (evtName === "CRIACAO_ORCAMENTO") {
            const analystEnqueue = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"CRIACAO_ORCAMENTO\"",
                    stageExpr: "\"Em Estimativa\"",
                    targetRolesExpr: "\"ANALISTA\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxEstEmail",
                    targetNamesExpr: "_mxEstName",
                    subjectExpr: "\"[Novo Orçamento Criado] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Novo orçamento criado por \" & _mxActor & \" para elaboração da estimativa Fit-Gap.\" & If(!IsBlank(_mxNote), \" Nota: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            const archEnqueue = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"CRIACAO_ORCAMENTO\"",
                    stageExpr: "\"Em Estimativa\"",
                    targetRolesExpr: "\"ARQUITETO\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxArchEmails",
                    targetNamesExpr: "_mxArchNames",
                    subjectExpr: "\"[Novo Orçamento na Carteira] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Novo orçamento registrado por \" & _mxActor & \" (Cliente: \" & Coalesce(varClientName, \"-\") & \").\" & If(!IsBlank(_mxEstName) && _mxEstName <> \"Analista\", \" Analista alocado: \" & _mxEstName & \".\", \"\") & If(!IsBlank(_mxNote), \" Nota: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            return `If(
                !IsBlank(_mxEstEmail),
                ${indentLines(analystEnqueue, 16)}
            );
            ${indentLines(archEnqueue, 12)}`;
        }

        if (evtName === "ATRIBUICAO_ESTIMATIVA") {
            const analystEnqueue = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"ATRIBUICAO_ESTIMATIVA\"",
                    stageExpr: "Coalesce(varStage, \"Em Estimativa\")",
                    targetRolesExpr: "\"ANALISTA\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxEstEmail",
                    targetNamesExpr: "_mxEstName",
                    subjectExpr: "\"[Atribuição de Estimativa] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Você foi alocado(a) na estimativa deste orçamento por \" & _mxActor & \".\" & If(!IsBlank(_mxNote), \" Observação: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            const pmEnqueue = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"ATRIBUICAO_ESTIMATIVA\"",
                    stageExpr: "Coalesce(varStage, \"Em Estimativa\")",
                    targetRolesExpr: "\"PM\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxPmEmails",
                    targetNamesExpr: "_mxPmNames",
                    subjectExpr: "\"[Analista Alocado] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Analista responsável definido como '\" & _mxEstName & \"' por \" & _mxActor & \".\" & If(!IsBlank(_mxNote), \" Observação: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            return `If(
                !IsBlank(_mxEstEmail),
                ${indentLines(analystEnqueue, 16)}
            );
            ${indentLines(pmEnqueue, 12)}`;
        }

        if (evtName === "REGRESSAO_ESTIMATIVA") {
            const analystReg = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"REGRESSAO_ESTIMATIVA\"",
                    stageExpr: "\"Em Estimativa\"",
                    targetRolesExpr: "\"ANALISTA\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxEstEmail",
                    targetNamesExpr: "_mxEstName",
                    subjectExpr: "\"[Retorno para Estimativa] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Orçamento retornado para ajustes na fase 'Em Estimativa' por \" & _mxActor & \".\" & If(!IsBlank(_mxNote), \" Parecer: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "true",
                    markSenderReadExpr: "true"
                })
            );
            const archPmReg = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"REGRESSAO_ESTIMATIVA\"",
                    stageExpr: "\"Em Estimativa\"",
                    targetRolesExpr: "\"ARQUITETO;PM\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxArchPmEmails",
                    targetNamesExpr: "_mxArchPmNames",
                    subjectExpr: "\"[Retorno para Estimativa] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Orçamento retornado para 'Em Estimativa' por \" & _mxActor & \".\" & If(!IsBlank(_mxNote), \" Parecer: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "IsBlank(_mxEstEmail)",
                    markSenderReadExpr: "true"
                })
            );
            return `If(
                !IsBlank(_mxEstEmail),
                ${indentLines(analystReg, 16)}
            );
            ${indentLines(archPmReg, 12)}`;
        }

        if (evtName === "VALIDACAO_TECNICA") {
            const archDecision = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"VALIDACAO_TECNICA\"",
                    stageExpr: "\"Em Validação Técnica\"",
                    targetRolesExpr: "\"ARQUITETO\"",
                    requiresDecisionExpr: "\"Sim\"",
                    targetEmailsExpr: "_mxArchEmails",
                    targetNamesExpr: "_mxArchNames",
                    subjectExpr: "\"[Validação Técnica] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Estimativa submetida para revisão técnica por \" & Coalesce(If(!IsBlank(Trim(varEstimatorName)), Trim(varEstimatorName), Blank()), _mxActor) & \".\" & If(!IsBlank(_mxNote), \" Observação: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "true",
                    markSenderReadExpr: "false"
                })
            );
            const pmInfo = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"VALIDACAO_TECNICA\"",
                    stageExpr: "\"Em Validação Técnica\"",
                    targetRolesExpr: "\"PM\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxPmEmails",
                    targetNamesExpr: "_mxPmNames",
                    subjectExpr: "\"[Informativo • Em Validação Técnica] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Orçamento avançou para 'Em Validação Técnica' (enviado por \" & _mxActor & \"). Aguardando avaliação da Arquitetura.\" & If(!IsBlank(_mxNote), \" Observação: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            return `${indentLines(archDecision, 12)};
            ${indentLines(pmInfo, 12)}`;
        }

        if (evtName === "REVISAO_SDM") {
            const sdmDecision = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"REVISAO_SDM\"",
                    stageExpr: "\"Em Revisão SDM\"",
                    targetRolesExpr: "\"SDM\"",
                    requiresDecisionExpr: "\"Sim\"",
                    targetEmailsExpr: "_mxSdmEmails",
                    targetNamesExpr: "_mxSdmNames",
                    subjectExpr: "\"[Revisão SDM] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Orçamento validado tecnicamente por \" & Coalesce(If(!IsBlank(Trim(varTechValidatedBy)), Trim(varTechValidatedBy), Blank()), _mxActor) & \" e aguarda revisão SDM.\" & If(!IsBlank(_mxNote), \" Parecer: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "true",
                    markSenderReadExpr: "false"
                })
            );
            const archPmInfo = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"REVISAO_SDM\"",
                    stageExpr: "\"Em Revisão SDM\"",
                    targetRolesExpr: "\"ARQUITETO;PM\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxArchPmEmails",
                    targetNamesExpr: "_mxArchPmNames",
                    subjectExpr: "\"[Informativo • Em Revisão SDM] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Validação Técnica concluída por \" & _mxActor & \". Orçamento encaminhado para Revisão SDM.\" & If(!IsBlank(_mxNote), \" Parecer: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "false",
                    markSenderReadExpr: "true"
                })
            );
            return `${indentLines(sdmDecision, 12)};
            ${indentLines(archPmInfo, 12)}`;
        }

        if (evtName === "ENVIADA_CLIENTE") {
            const sentClientInfo = stripSemi(
                fxEnqueuePushNotification({
                    eventCodeExpr: "\"ENVIADA_CLIENTE\"",
                    stageExpr: "\"Enviada ao Cliente\"",
                    targetRolesExpr: "\"ARQUITETO;PM\"",
                    requiresDecisionExpr: "\"Não\"",
                    targetEmailsExpr: "_mxArchPmEmails",
                    targetNamesExpr: "_mxArchPmNames",
                    subjectExpr: "\"[Enviada ao Cliente] \" & _mxCode & \" — \" & Coalesce(varProjName, \"\")",
                    summaryExpr: fxBuildDecisionSummaryExpr(),
                    messageExpr: "\"Revisão SDM aprovada por \" & _mxActor & \". Proposta comercial enviada ao cliente; registre Go ou No-Go ao receber o retorno.\" & If(!IsBlank(_mxNote), \" Nota: \" & _mxNote, \"\")",
                    projGuidStrExpr: "varProjGuidStr",
                    supersedePendingDecisionExpr: "true",
                    markSenderReadExpr: "true"
                })
            );
            return `${indentLines(sentClientInfo, 12)}`;
        }

        const isGoEvt = evtName === "DECISAO_GO";
        const stageName = isGoEvt ? "Go" : "No-Go";
        const decisionInfo = stripSemi(
            fxEnqueuePushNotification({
                eventCodeExpr: `"${evtName}"`,
                stageExpr: `"${stageName}"`,
                targetRolesExpr: "\"PM;ANALISTA;ARQUITETO;SDM\"",
                requiresDecisionExpr: "\"Não\"",
                targetEmailsExpr: "_mxAllStakeholderEmails",
                targetNamesExpr: "_mxAllStakeholderNames",
                subjectExpr: `"[Decisão ${stageName}] " & _mxCode & " — " & Coalesce(varProjName, "")`,
                summaryExpr: fxBuildDecisionSummaryExpr(),
                messageExpr: `"Decisão comercial '${stageName}' registrada por " & Coalesce(If(!IsBlank(Trim(varDecisionAuthor)), Trim(varDecisionAuthor), Blank()), _mxActor) & " em " & Coalesce(varDecisionTimestamp, "") & "." & If(!IsBlank(_mxNote), " Parecer: " & _mxNote, "")`,
                projGuidStrExpr: "varProjGuidStr",
                supersedePendingDecisionExpr: "true",
                markSenderReadExpr: "true"
            })
        );
        return `${indentLines(decisionInfo, 12)}`;
    };

    const dispatchBody = isStaticEvent
        ? buildEventActionFx(unquotedKey)
        : `With(
                {
                    _dynEvKey: Upper(Trim(Coalesce(${rawKey}, "")))
                },
                If(
                    _dynEvKey = "CRIACAO_ORCAMENTO",
                    ${indentLines(buildEventActionFx("CRIACAO_ORCAMENTO"), 8).trimStart()},
                    _dynEvKey = "ATRIBUICAO_ESTIMATIVA",
                    ${indentLines(buildEventActionFx("ATRIBUICAO_ESTIMATIVA"), 8).trimStart()},
                    _dynEvKey = "REGRESSAO_ESTIMATIVA",
                    ${indentLines(buildEventActionFx("REGRESSAO_ESTIMATIVA"), 8).trimStart()},
                    _dynEvKey = "VALIDACAO_TECNICA",
                    ${indentLines(buildEventActionFx("VALIDACAO_TECNICA"), 8).trimStart()},
                    _dynEvKey = "REVISAO_SDM",
                    ${indentLines(buildEventActionFx("REVISAO_SDM"), 8).trimStart()},
                    _dynEvKey = "ENVIADA_CLIENTE",
                    ${indentLines(buildEventActionFx("ENVIADA_CLIENTE"), 8).trimStart()},
                    _dynEvKey = "DECISAO_GO",
                    ${indentLines(buildEventActionFx("DECISAO_GO"), 8).trimStart()},
                    _dynEvKey = "DECISAO_NOGO",
                    ${indentLines(buildEventActionFx("DECISAO_NOGO"), 8).trimStart()}
                )
            )`;

    return `With(
    {
        _mxNote: Trim(Coalesce(${extraNoteExpr}, "")),
        _mxCode: If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)),
        _mxActor: Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), "Sistema"),
        _mxArchUsers: Filter(
            colFitGapUsers,
            ActiveFlag = "Sim" &&
            !IsBlank(Trim(Email)) &&
            (("ARQUITETO" in Roles) || (Tier in ["ARC06", "ARC05", "AD05"]))
        ),
        _mxPmUsers: Filter(
            colFitGapUsers,
            ActiveFlag = "Sim" &&
            !IsBlank(Trim(Email)) &&
            ("PM" in Roles)
        ),
        _mxSdmUsers: Filter(
            colFitGapUsers,
            ActiveFlag = "Sim" &&
            !IsBlank(Trim(Email)) &&
            ("SDM" in Roles)
        ),
        _mxEstLookup: LookUp(colFitGapUsers, ActiveFlag = "Sim" && Lower(Trim(FullName)) = Lower(Trim(varEstimatorName))),
        _mxSdmLookup: LookUp(colFitGapUsers, ActiveFlag = "Sim" && Lower(Trim(FullName)) = Lower(Trim(varSdmName)))
    },
    With(
        {
            _mxArchEmails: Concat(_mxArchUsers, Email, ";") & If(!IsBlank(Trim(varParamArchExtraEmail)), If(CountRows(_mxArchUsers) > 0, ";", "") & Lower(Trim(varParamArchExtraEmail)), ""),
            _mxArchNames: If(CountRows(_mxArchUsers) > 0, Concat(_mxArchUsers, FullName, "; "), "Arquitetura"),
            _mxPmEmails: Concat(_mxPmUsers, Email, ";"),
            _mxPmNames: If(CountRows(_mxPmUsers) > 0, Concat(_mxPmUsers, FullName, "; "), Coalesce(If(!IsBlank(Trim(varCreatedByPm)), Trim(varCreatedByPm), Blank()), "PM")),
            _mxEstEmail: Coalesce(
                If(!IsBlank(Trim(varEstimatorEmail)), Lower(Trim(varEstimatorEmail)), Blank()),
                If(!IsBlank(_mxEstLookup), _mxEstLookup.Email, Blank()),
                ""
            ),
            _mxEstName: Coalesce(
                If(!IsBlank(Trim(varEstimatorName)), Trim(varEstimatorName), Blank()),
                If(!IsBlank(_mxEstLookup), _mxEstLookup.FullName, Blank()),
                "Analista"
            ),
            _mxPrimarySdmEmail: Coalesce(
                If(!IsBlank(Trim(varSdmOwnerEmail)), Lower(Trim(varSdmOwnerEmail)), Blank()),
                If(!IsBlank(_mxSdmLookup) && !IsBlank(_mxSdmLookup.Email), _mxSdmLookup.Email, Blank()),
                If(!IsBlank(Trim(varParamSdmDefaultEmail)), Lower(Trim(varParamSdmDefaultEmail)), Blank()),
                "fernando.guilhem@semantix.ai"
            ),
            _mxPrimarySdmName: Coalesce(
                If(!IsBlank(Trim(varSdmName)), Trim(varSdmName), Blank()),
                If(!IsBlank(_mxSdmLookup) && !IsBlank(_mxSdmLookup.FullName), _mxSdmLookup.FullName, Blank()),
                If(!IsBlank(Trim(varParamSdmDefaultName)), Trim(varParamSdmDefaultName), Blank()),
                "Fernando Guilhem"
            )
        },
        With(
            {
                _mxSdmEmails: Concat(
                    Filter(
                        Table({ E: _mxPrimarySdmEmail }, { E: Concat(_mxSdmUsers, Email, ";") }),
                        !IsBlank(Trim(E))
                    ),
                    E,
                    ";"
                ),
                _mxSdmNames: Concat(
                    Filter(
                        Table({ N: _mxPrimarySdmName }, { N: Concat(_mxSdmUsers, FullName, "; ") }),
                        !IsBlank(Trim(N))
                    ),
                    N,
                    "; "
                ),
                _mxArchPmEmails: Concat(
                    Filter(
                        Table({ E: _mxArchEmails }, { E: _mxPmEmails }),
                        !IsBlank(Trim(E))
                    ),
                    E,
                    ";"
                ),
                _mxArchPmNames: Concat(
                    Filter(
                        Table({ N: _mxArchNames }, { N: _mxPmNames }),
                        !IsBlank(Trim(N))
                    ),
                    N,
                    "; "
                )
            },
            With(
                {
                    _mxAllStakeholderEmails: Concat(
                        Filter(
                            Table({ E: _mxPmEmails }, { E: _mxEstEmail }, { E: _mxArchEmails }, { E: _mxSdmEmails }),
                            !IsBlank(Trim(E))
                        ),
                        E,
                        ";"
                    ),
                    _mxAllStakeholderNames: Concat(
                        Filter(
                            Table({ N: _mxPmNames }, { N: _mxEstName }, { N: _mxArchNames }, { N: _mxSdmNames }),
                            !IsBlank(Trim(N))
                        ),
                        N,
                        "; "
                    )
                },
                ${dispatchBody}
            )
        )
    )
);`;
}

function fxRefreshMyPushNotifications() {
    return `IfError(Refresh('Notificações FitGap'), false);
IfError(Refresh(Projetos), false);
IfError(
    With(
        {
            _projStageMap: ForAll(
                Filter(Projetos, !IsBlank(Projeto)) As _pmp,
                {
                    ProjIdStr: Text(_pmp.Projeto),
                    ProjName: Coalesce(_pmp.'Nome do projeto', "(Sem nome)"),
                    ProposalCode: If(!IsBlank(Trim(_pmp.'Código da proposta')), Trim(_pmp.'Código da proposta'), "S/C"),
                    CurrentStage: If(!IsBlank(Trim(_pmp.'Etapa comercial')), Trim(_pmp.'Etapa comercial'), "Em Estimativa")
                }
            ),
            _rawPushRows: ForAll(
                Filter('Notificações FitGap', !IsBlank('Notificação FitGap')) As _nf,
                {
                    NotifGuidStr: Text(_nf.'Notificação FitGap'),
                    ProjGuidStr: If(!IsBlank(_nf.Projeto), Text(_nf.Projeto.Projeto), ""),
                    Subject: Coalesce(_nf.Assunto, ""),
                    EventCode: Coalesce(_nf.Evento, ""),
                    EtapaCorrespondente: Trim(Coalesce(_nf.'Etapa correspondente', "")),
                    PerfisAlvo: Upper(Trim(Coalesce(_nf.'Perfis alvo', ""))),
                    RequerDecisao: Coalesce(_nf.'Requer decisão', "Não"),
                    DecisionSummary: Coalesce(_nf.'Resumo para decisão', ""),
                    SenderMailbox: Coalesce(_nf.'Caixa remetente configurada', ""),
                    TargetEmails: Lower(Trim(Coalesce(_nf.'Destinatários efetivos (E-mail)', ""))),
                    OriginalEmails: Lower(Trim(Coalesce(_nf.'Destinatários originais', ""))),
                    TargetNames: Coalesce(_nf.'Destinatários (Nomes)', ""),
                    MessageBody: Coalesce(_nf.Mensagem, ""),
                    Status: Coalesce(_nf.'Status E-mail', "Pendente"),
                    ChatStatus: Coalesce(_nf.'Status Google Chat', "Fase 2 - Pendente"),
                    SentBy: Coalesce(_nf.'Disparado por', ""),
                    SentAt: Coalesce(_nf.'Data e hora do disparo', ""),
                    RespondedBy: Coalesce(_nf.'Respondido por', ""),
                    RespondedAt: Coalesce(_nf.'Data e hora da resposta', ""),
                    DecisionComment: Coalesce(_nf.'Parecer da decisão', ""),
                    CreatedOnSort: If(!IsBlank(_nf.'Data de Criação'), _nf.'Data de Criação', Now())
                }
            )
        },
        CountRows(
            ClearCollect(
                colAllPushAudit,
                Sort(
                    ForAll(
                        _rawPushRows As _rn,
                        With(
                            {
                                _pmMatch: LookUp(_projStageMap, ProjIdStr = _rn.ProjGuidStr)
                            },
                            {
                                NotifGuidStr: _rn.NotifGuidStr,
                                ProjGuidStr: _rn.ProjGuidStr,
                                ProjectExists: !IsBlank(_pmMatch),
                                ProjName: If(!IsBlank(_pmMatch), _pmMatch.ProjName, ""),
                                ProposalCode: If(!IsBlank(_pmMatch), _pmMatch.ProposalCode, "S/C"),
                                CurrentProjectStage: If(!IsBlank(_pmMatch), _pmMatch.CurrentStage, ""),
                                StageName: _rn.EtapaCorrespondente,
                                EtapaCorrespondente: _rn.EtapaCorrespondente,
                                EventCode: _rn.EventCode,
                                PerfisAlvo: _rn.PerfisAlvo,
                                RequerDecisao: _rn.RequerDecisao,
                                DecisionSummary: _rn.DecisionSummary,
                                Subject: _rn.Subject,
                                MessageBody: _rn.MessageBody,
                                SenderMailbox: _rn.SenderMailbox,
                                TargetEmails: _rn.TargetEmails,
                                OriginalEmails: _rn.OriginalEmails,
                                TargetNames: _rn.TargetNames,
                                Status: _rn.Status,
                                ChatStatus: _rn.ChatStatus,
                                SentBy: _rn.SentBy,
                                SentAt: _rn.SentAt,
                                RespondedBy: _rn.RespondedBy,
                                RespondedAt: _rn.RespondedAt,
                                DecisionComment: _rn.DecisionComment,
                                CreatedOnSort: _rn.CreatedOnSort
                            }
                        )
                    ),
                    CreatedOnSort,
                    SortOrder.Descending
                )
            )
        ) >= 0
    ),
    false
);
If(
    Upper(Trim(varParamPushMode)) in ["FILA_APENAS", "DESATIVADO"],
    Clear(colMyPendingPushes);
    Set(varMyPendingPushCount, 0),
    ClearCollect(
        colMyPendingPushes,
        Filter(
            colAllPushAudit,
            varIsAuthenticated &&
            ProjectExists &&
            (
                (
                    Status = "Pendente" &&
                    RequerDecisao = "Sim" &&
                    !IsBlank(EtapaCorrespondente) &&
                    CurrentProjectStage = EtapaCorrespondente &&
                    If(
                        (Upper(Trim(varParamPushMode)) in ["PUSH_HOMOLOGACAO", "HOMOLOGACAO"]) && !IsBlank(Trim(varParamTestMailbox)),
                        !IsBlank(Trim(varCurrentUserEmail)) &&
                        ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(TargetEmails), ",", ";"), " ", "") & ";")),
                        (
                            !IsBlank(Trim(varCurrentUserEmail)) &&
                            (
                                ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(TargetEmails), ",", ";"), " ", "") & ";")) ||
                                ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(OriginalEmails), ",", ";"), " ", "") & ";"))
                            )
                        ) ||
                        (
                            EtapaCorrespondente = "Em Validação Técnica" &&
                            ("ARQUITETO" in PerfisAlvo) &&
                            (("ARQUITETO" in varCurrentUserRoles) || (varCurrentUserTier in ["ARC06", "ARC05", "AD05"]))
                        ) ||
                        (
                            EtapaCorrespondente = "Em Revisão SDM" &&
                            ("SDM" in PerfisAlvo) &&
                            ("SDM" in varCurrentUserRoles)
                        )
                    )
                ) ||
                (
                    Status = "Informativa" &&
                    RequerDecisao = "Não" &&
                    !IsBlank(Trim(varCurrentUserEmail)) &&
                    !(
                        (";" & Lower(Trim(varCurrentUserEmail)) & ";") in
                        (";" & Lower(Substitute(Coalesce(RespondedBy, ""), " ", "")) & ";")
                    ) &&
                    If(
                        (Upper(Trim(varParamPushMode)) in ["PUSH_HOMOLOGACAO", "HOMOLOGACAO"]) && !IsBlank(Trim(varParamTestMailbox)),
                        ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(TargetEmails), ",", ";"), " ", "") & ";")),
                        (
                            ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(TargetEmails), ",", ";"), " ", "") & ";")) ||
                            ((";" & Lower(Trim(varCurrentUserEmail)) & ";") in (";" & Substitute(Substitute(Lower(OriginalEmails), ",", ";"), " ", "") & ";"))
                        ) ||
                        (
                            (";ARQUITETO;" in (";" & Substitute(Substitute(Upper(PerfisAlvo), ",", ";"), " ", "") & ";")) &&
                            (("ARQUITETO" in varCurrentUserRoles) || (varCurrentUserTier in ["ARC06", "ARC05", "AD05"]))
                        ) ||
                        (
                            (";PM;" in (";" & Substitute(Substitute(Upper(PerfisAlvo), ",", ";"), " ", "") & ";")) &&
                            ("PM" in varCurrentUserRoles)
                        ) ||
                        (
                            (";SDM;" in (";" & Substitute(Substitute(Upper(PerfisAlvo), ",", ";"), " ", "") & ";")) &&
                            ("SDM" in varCurrentUserRoles)
                        )
                    )
                )
            )
        )
    );
    Set(varMyPendingPushCount, CountRows(colMyPendingPushes))
);`;
}

function fxLoginWithCredentials(emailExpr, passwordExpr) {
    return `${stripSemi(fxRefreshUsersAndParams())};
With(
    {
        _loginMatch: LookUp(
            colFitGapUsers,
            ActiveFlag = "Sim" &&
            !IsBlank(Trim(${emailExpr})) &&
            !IsBlank(${passwordExpr}) &&
            Lower(Trim(Email)) = Lower(Trim(${emailExpr})) &&
            AccessPass = ${passwordExpr}
        )
    },
    If(
        !IsBlank(_loginMatch) && !IsBlank(_loginMatch.UserGuidStr),
        Set(varLoginError, "");
        Set(varIsAuthenticated, true);
        Set(varCurrentUserGuidStr, _loginMatch.UserGuidStr);
        Set(varCurrentUserName, _loginMatch.FullName);
        Set(varCurrentUserEmail, _loginMatch.Email);
        Set(varCurrentUserTier, _loginMatch.Tier);
        Set(
            varCurrentUserRoles,
            If(
                Lower(Trim(_loginMatch.Email)) = "flavio.dantas@semantix.ai" &&
                (
                    !( ";ADMIN;" in (";" & Upper(Trim(_loginMatch.Roles)) & ";") ) ||
                    !( ";ARQUITETO;" in (";" & Upper(Trim(_loginMatch.Roles)) & ";") )
                ),
                "ADMIN;ARQUITETO",
                _loginMatch.Roles
            )
        );
        Set(varAuthIsAdmin, ("ADMIN" in varCurrentUserRoles) || ("ADMINISTRADOR" in varCurrentUserRoles) || (Lower(Trim(_loginMatch.Email)) = "flavio.dantas@semantix.ai"));
        Set(varAuthIsPm, ("PM" in varCurrentUserRoles) || varAuthIsAdmin);
        Set(varAuthIsAnalyst, ("ANALISTA" in varCurrentUserRoles) || varAuthIsAdmin);
        Set(varAuthIsArchitect, ("ARQUITETO" in varCurrentUserRoles) || (varCurrentUserTier in ["ARC06", "ARC05", "AD05"]) || varAuthIsAdmin);
        With(
            {
                _normRoles: ";" & Substitute(Substitute(Upper(Trim(Coalesce(varCurrentUserRoles, ""))), ",", ";"), " ", "") & ";",
                _normTier: Upper(Trim(Coalesce(varCurrentUserTier, "")))
            },
            Set(varAuthIsStrictArchitect, (!IsBlank(Find(";ARQUITETO;", _normRoles)) || _normTier in ["ARC06", "ARC05"]))
        );
        Set(varAuthIsSdm, ("SDM" in varCurrentUserRoles) || varAuthIsAdmin);
        Set(varCanAccessGovernanceAndDelivery, varAuthIsAdmin || varAuthIsPm || varAuthIsArchitect || varAuthIsSdm);
        Set(varCanCreateBudget, varAuthIsAdmin || varAuthIsPm || varAuthIsArchitect);
        Set(varCanEditEstimate, varAuthIsAdmin || varAuthIsPm || varAuthIsArchitect || varAuthIsAnalyst);
        Set(varCanSendToTechVal, varAuthIsAdmin || varAuthIsPm || varAuthIsArchitect || varAuthIsAnalyst);
        Set(varCanApproveTechVal, varAuthIsAdmin || varAuthIsArchitect);
        Set(varCanAdvanceSdm, varAuthIsAdmin || varAuthIsSdm);
        Set(varCanDecideGoNoGo, varAuthIsAdmin || varAuthIsPm || varAuthIsSdm);
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()});
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)};
        Set(varShowPushCenter, CountRows(colMyPendingPushes) > 0);
        Set(varStatus, "Bem-vindo(a), " & varCurrentUserName & " (" & varCurrentUserRoles & ")."),
        Set(varIsAuthenticated, false);
        Set(varLoginError, "E-mail ou senha inválidos, ou usuário inativo.");
        Set(varStatus, "Falha de autenticação: verifique seu e-mail e senha.")
    )
);`;
}

function fxLogoutSession() {
    return `Set(varIsAuthenticated, false);
Set(varLoginError, "");
Set(varCurrentUserGuidStr, "");
Set(varCurrentUserName, "");
Set(varCurrentUserEmail, "");
Set(varCurrentUserTier, "");
Set(varCurrentUserRoles, "");
Set(varAuthIsAdmin, false);
Set(varAuthIsPm, false);
Set(varAuthIsAnalyst, false);
Set(varAuthIsArchitect, false);
Set(varAuthIsStrictArchitect, false);
Set(varAuthIsSdm, false);
Set(varCanAccessGovernanceAndDelivery, false);
Set(varCanCreateBudget, false);
Set(varCanEditEstimate, false);
Set(varCanSendToTechVal, false);
Set(varCanApproveTechVal, false);
Set(varCanAdvanceSdm, false);
Set(varCanDecideGoNoGo, false);
Set(varCanEditActiveProject, false);
Clear(colMyPendingPushes);
Set(varMyPendingPushCount, 0);
Set(varShowPushCenter, false);
Set(varShowLogoutConfirm, false);
Set(varParamAdoPat, "");
Set(varShowAdoPatPlain, false);
Set(varAdminParamSection, "GERAL");
Set(varStatus, "Sessão encerrada com segurança.");`;
}

function fxReloadProjectAttachments() {
    return `With(
    {
        _attProjId: If(
            !IsBlank(Trim(varProjGuidStr)),
            GUID(Trim(varProjGuidStr)),
            varCurrentProjectId
        )
    },
    If(
        !IsBlank(_attProjId),
        ClearCollect(
            colProjectAttachments,
            ForAll(
                Filter('Anexos do Orçamento', Projeto.Projeto = _attProjId) As _at,
                {
                    AttachGuidStr: Text(_at.'Anexo do Orçamento'),
                    FileName: Coalesce(_at.'Nome do arquivo', "Arquivo"),
                    Category: Coalesce(_at.'Categoria do anexo', "Apoio PM"),
                    SizeKb: If(!IsBlank(_at.'Tamanho (KB)'), Round(Value(_at.'Tamanho (KB)'), 1), 0),
                    UploadedBy: Coalesce(_at.'Enviado por', ""),
                    UploadedAt: Coalesce(_at.'Data e hora do envio', "")
                }
            )
        ),
        Clear(colProjectAttachments)
    )
);`;
}

function fxSaveAttachmentsFromControl(ctrlName, categoryLiteral) {
    return `If(
    CountRows(${ctrlName}.Attachments) > 0 && (!IsBlank(Trim(varProjGuidStr)) || !IsBlank(varCurrentProjectId)),
    With(
        {
            _targetAttProjId: If(
                !IsBlank(Trim(varProjGuidStr)),
                GUID(Trim(varProjGuidStr)),
                varCurrentProjectId
            )
        },
        ForAll(
            ${ctrlName}.Attachments As _att,
            With(
                {
                    _createdAtt: Patch(
                        'Anexos do Orçamento',
                        Defaults('Anexos do Orçamento'),
                        {
                            'Nome do arquivo': Left(Coalesce(_att.Name, "anexo.bin"), 250),
                            'Categoria do anexo': "${categoryLiteral}",
                            'Enviado por': Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName),
                            'Data e hora do envio': ${fxFormatDateTimeBrExpr("Now()")},
                            Projeto: LookUp(Projetos, Projeto = _targetAttProjId)
                        }
                    )
                },
                If(
                    !IsBlank(_createdAtt),
                    Patch(
                        'Anexos do Orçamento',
                        _createdAtt,
                        {
                            Arquivo: {
                                FileName: Left(Coalesce(_att.Name, "anexo.bin"), 250),
                                Value: _att.Value
                            }
                        }
                    )
                )
            )
        )
    );
    Reset(${ctrlName});
    Refresh('Anexos do Orçamento');
    ${indentLines(stripSemi(fxReloadProjectAttachments()), 4)}
);`;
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
        With(
            {
                _extraProfs: Filter(
                    _dvProfsScalar,
                    !IsBlank(Trim(ProfName)) &&
                    IsBlank(LookUp(colOfficialProfiles, Lower(Trim(Name)) = Lower(Trim(ProfName))))
                )
            },
            CountRows(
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
                )
            ) >= 0 &&
            If(
                CountRows(_extraProfs) > 0,
                CountRows(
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
                ) >= 0,
                true
            )
        )
    ),
    false
);
ClearCollect(colEffectiveProfiles, colMasterProfiles);
ClearCollect(colGlobalProfiles, colMasterProfiles);`;
}

function fxRefreshFunnelSummary() {
    const stageTableRows = LIFECYCLE_STAGES.map(
        (st, idx) => `                { StageOrder: ${idx + 1}, Stage: "${st}" }`
    ).join(",\n");
    return `With(
    {
        _totPortCnt: CountRows(colPortfolioLive),
        _totPortVal: Coalesce(Sum(colPortfolioLive, EstimatedPrice), 0)
    },
    ClearCollect(
        colFunnelStages,
        ForAll(
            Table(
${stageTableRows}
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
    With(
        {
            _sortedReqs: Sort(
                Sort(
                    ForAll(
                        Filter(Requisitos, Projeto.Projeto = varCurrentProjectId) As _r,
                        {
                            Requisito: _r.Requisito,
                            ReqId: _r.Requisito,
                            RawCode: Trim(Coalesce(_r.'Código RQ', "")),
                            Título: Coalesce(_r.Título, ""),
                            Descrição: Coalesce(_r.Descrição, ""),
                            RawOrder: If(!IsBlank(_r.Ordem), Value(_r.Ordem), 999999)
                        }
                    ),
                    RawCode,
                    SortOrder.Ascending
                ),
                RawOrder,
                SortOrder.Ascending
            )
        },
        If(
            CountRows(_sortedReqs) > 0,
            ClearCollect(
                colProjReqs,
                ForAll(
                    Sequence(CountRows(_sortedReqs)) As _rqSeq,
                    With(
                        {
                            _srq: Index(_sortedReqs, _rqSeq.Value)
                        },
                        {
                            Requisito: _srq.Requisito,
                            ReqId: _srq.ReqId,
                            'Código RQ': "RQ-" & Text(_rqSeq.Value),
                            RawCode: If(!IsBlank(_srq.RawCode), _srq.RawCode, "RQ-" & Text(_rqSeq.Value)),
                            Título: _srq.Título,
                            Descrição: _srq.Descrição,
                            Ordem: _rqSeq.Value
                        }
                    )
                )
            ),
            Clear(colProjReqs)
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
                    Items: With(
                        {
                            _rqRawItems: ForAll(
                                Filter('FitGap Items', Requisito.Requisito = _rqIdRef.ReqId) As _fi,
                                {
                                    ItemId: _fi.'FitGap Item (atos_fitgapitemid)',
                                    ReqId: _rqIdRef.ReqId,
                                    RawOrder: If(!IsBlank(_fi.Ordem), Value(_fi.Ordem), 999999),
                                    RawItemCode: Coalesce(_fi.'Código do Item', ""),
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
                        },
                        With(
                            {
                                _sortedRqItems: Sort(
                                    ForAll(
                                        Sequence(CountRows(_rqRawItems)) As _liIdx,
                                        With(
                                            {
                                                _liRow: Index(_rqRawItems, _liIdx.Value)
                                            },
                                            {
                                                ItemId: _liRow.ItemId,
                                                ReqId: _liRow.ReqId,
                                                RawOrder: _liRow.RawOrder,
                                                SortKey: _liRow.RawOrder * 10000 + _liIdx.Value,
                                                RawItemCode: _liRow.RawItemCode,
                                                Title: _liRow.Title,
                                                Description: _liRow.Description,
                                                Platform: _liRow.Platform,
                                                Category: _liRow.Category,
                                                Complexity: _liRow.Complexity,
                                                MeasuredOpt: _liRow.MeasuredOpt,
                                                HasMeasuredOpt: _liRow.HasMeasuredOpt,
                                                MeasuredPess: _liRow.MeasuredPess,
                                                HasMeasuredPess: _liRow.HasMeasuredPess
                                            }
                                        )
                                    ),
                                    SortKey,
                                    SortOrder.Ascending
                                )
                            },
                            ForAll(
                                Sequence(CountRows(_sortedRqItems)) As _itSeq,
                                With(
                                    {
                                        _sfi: Index(_sortedRqItems, _itSeq.Value)
                                    },
                                    {
                                        ItemId: _sfi.ItemId,
                                        ReqId: _sfi.ReqId,
                                        RawOrder: _sfi.RawOrder,
                                        ItemOrder: _itSeq.Value,
                                        ItemCode: Coalesce(_rqIdRef.'Código RQ', "RQ-" & Text(_rqIdRef.Ordem)) & "." & Text(_itSeq.Value),
                                        RawItemCode: _sfi.RawItemCode,
                                        Title: _sfi.Title,
                                        Description: _sfi.Description,
                                        Platform: _sfi.Platform,
                                        Category: _sfi.Category,
                                        Complexity: _sfi.Complexity,
                                        MeasuredOpt: _sfi.MeasuredOpt,
                                        HasMeasuredOpt: _sfi.HasMeasuredOpt,
                                        MeasuredPess: _sfi.MeasuredPess,
                                        HasMeasuredPess: _sfi.HasMeasuredPess
                                    }
                                )
                            )
                        )
                    )
                }
            ),
            Items
        )
    ),
    Clear(colProjItemsRaw)
);`;
}

function fxNormalizeAndSyncReqsOrder() {
    return `If(
    !IsBlank(varCurrentProjectId),
    Refresh(Requisitos);
    ${indentLines(stripSemi(fxReloadProjectReqs()), 4)};
    If(
        CountRows(colSavedAssignments) > 0 && CountRows(colProjReqs) > 0,
        With(
            {
                _normSaRows: ForAll(
                    colSavedAssignments As _saNorm,
                    With(
                        {
                            _rqByRaw: LookUp(
                                colProjReqs,
                                !IsBlank(Trim(RawCode)) && Lower(Trim(RawCode)) = Lower(Trim(_saNorm.RequirementCode))
                            )
                        },
                        {
                            RequirementCode: If(!IsBlank(_rqByRaw), _rqByRaw.'Código RQ', _saNorm.RequirementCode),
                            ActivityName: _saNorm.ActivityName,
                            ProfessionalProfile: _saNorm.ProfessionalProfile,
                            HasOverride: _saNorm.HasOverride,
                            HoursOverride: _saNorm.HoursOverride
                        }
                    )
                )
            },
            ClearCollect(colSavedAssignments, _normSaRows)
        )
    );
    ForAll(
        colProjReqs As _rqNorm,
        Patch(
            Requisitos,
            LookUp(Requisitos, Requisito = _rqNorm.ReqId),
            {
                Ordem: _rqNorm.Ordem,
                'Código RQ': _rqNorm.'Código RQ'
            }
        )
    );
    ForAll(
        colProjReqs As _rqEstNorm,
        ForAll(
            Filter(
                'Estimativas de Atividade',
                Requisito.Requisito = _rqEstNorm.ReqId && Coalesce('Código RQ', "") <> _rqEstNorm.'Código RQ'
            ) As _eaNorm,
            Patch(
                'Estimativas de Atividade',
                LookUp('Estimativas de Atividade', 'Estimativa de Atividade' = _eaNorm.'Estimativa de Atividade'),
                {
                    'Código RQ': _rqEstNorm.'Código RQ'
                }
            )
        )
    );
    Refresh(Requisitos);
    Refresh('Estimativas de Atividade');
    Refresh('FitGap Items');
    ${indentLines(stripSemi(fxReloadProjectReqs()), 4)};
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ForAll(
        Filter(
            colProjItemsRaw,
            RawOrder <> ItemOrder || Coalesce(RawItemCode, "") <> ItemCode
        ) As _fiCascade,
        Patch(
            'FitGap Items',
            LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _fiCascade.ItemId),
            {
                Ordem: _fiCascade.ItemOrder,
                'Código do Item': Left(_fiCascade.ItemCode, 48)
            }
        )
    );
    Refresh('FitGap Items');
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)}
);`;
}

function fxNormalizeReqItemsOrder(reqIdExpr) {
    return `With(
    {
        _normReqId: ${reqIdExpr}
    },
    If(
        !IsBlank(_normReqId),
        Refresh('FitGap Items');
        With(
            {
                _rqNormMeta: LookUp(colProjReqs, ReqId = _normReqId),
                _rawNormFis: ForAll(
                    Filter('FitGap Items', Requisito.Requisito = _normReqId) As _nfi,
                    {
                        ItemId: _nfi.'FitGap Item (atos_fitgapitemid)',
                        RawOrd: If(!IsBlank(_nfi.Ordem), Value(_nfi.Ordem), 999999)
                    }
                )
            },
            If(
                CountRows(_rawNormFis) > 0,
                With(
                    {
                        _sortedNormFis: Sort(
                            ForAll(
                                Sequence(CountRows(_rawNormFis)) As _niIdx,
                                With(
                                    {
                                        _niRow: Index(_rawNormFis, _niIdx.Value)
                                    },
                                    {
                                        ItemId: _niRow.ItemId,
                                        SortKey: _niRow.RawOrd * 10000 + _niIdx.Value
                                    }
                                )
                            ),
                            SortKey,
                            SortOrder.Ascending
                        )
                    },
                    ForAll(
                        Sequence(CountRows(_sortedNormFis)) As _posIdx,
                        With(
                            {
                                _curNormIt: Index(_sortedNormFis, _posIdx.Value),
                                _newItCode: Coalesce(_rqNormMeta.'Código RQ', "RQ-1") & "." & Text(_posIdx.Value)
                            },
                            Patch(
                                'FitGap Items',
                                LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _curNormIt.ItemId),
                                {
                                    Ordem: _posIdx.Value,
                                    'Código do Item': Left(_newItCode, 48)
                                }
                            )
                        )
                    )
                )
            )
        );
        Refresh('FitGap Items');
        ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxReloadProjectSchedule()), 8)}
    )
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
                                    If(!IsBlank(_rqMatch) && !IsBlank(Trim(_rqMatch.'Código RQ')), _rqMatch.'Código RQ', Blank()),
                                    If(!IsBlank(_estMatch) && !IsBlank(Trim(_estMatch.'Código RQ')), _estMatch.'Código RQ', Blank()),
                                    "RQ-1"
                                ),
                                ReqTitle: If(!IsBlank(_rqMatch), Coalesce(_rqMatch.Título, ""), ""),
                                ReqItemsSummary: If(
                                    !IsBlank(_rqMatch),
                                    Left(
                                        Concat(
                                            Filter(colProjItems, ReqId = _rqMatch.ReqId),
                                            ItemCode & " " & Coalesce(If(!IsBlank(Trim(Title)), Trim(Title), Blank()), Trim(Description), ""),
                                            " • "
                                        ),
                                        180
                                    ),
                                    ""
                                ),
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
        )
    ),
    Clear(colProjSchedule)
);
If(
    CountRows(colProjEstimates) > 0 && CountRows(colProjSchedule) = 0,
    With(
        {
            _synthTasks: Sort(
                Sort(
                    Filter(
                        ForAll(
                            colProjEstimates As _se,
                            With(
                                {
                                    _rqSyn: LookUp(colProjReqs, ReqId = _se.ReqId),
                                    _hSyn: If(
                                        _se.HasAdjustedHours,
                                        _se.AdjustedHoursVal,
                                        Coalesce(_se.'Esforço provável (h)', 0)
                                    )
                                },
                                {
                                    EstimateIdTxt: Text(_se.EstimateId),
                                    ReqCode: Coalesce(
                                        If(!IsBlank(_rqSyn) && !IsBlank(Trim(_rqSyn.'Código RQ')), _rqSyn.'Código RQ', Blank()),
                                        If(!IsBlank(Trim(_se.'Código RQ')), _se.'Código RQ', Blank()),
                                        "RQ-1"
                                    ),
                                    ReqTitle: If(!IsBlank(_rqSyn), Coalesce(_rqSyn.Título, ""), ""),
                                    ReqItemsSummary: If(
                                        !IsBlank(_rqSyn),
                                        Left(
                                            Concat(
                                                Filter(colProjItems, ReqId = _rqSyn.ReqId),
                                                ItemCode & " " & Coalesce(If(!IsBlank(Trim(Title)), Trim(Title), Blank()), Trim(Description), ""),
                                                " • "
                                            ),
                                            180
                                        ),
                                        ""
                                    ),
                                    ReqOrder: If(!IsBlank(_rqSyn), Coalesce(_rqSyn.Ordem, 1), 1),
                                    ActivityOrder: Coalesce(_se.Ordem, 1),
                                    ActivityName: Coalesce(If(IsBlank(Trim(_se.'Nome da atividade')), Blank(), _se.'Nome da atividade'), "Atividade"),
                                    ProfileName: Coalesce(If(IsBlank(Trim(_se.ProfileName)), Blank(), _se.ProfileName), "Senior AD04"),
                                    Hours: _hSyn,
                                    IsPmTask: Lower(Trim(Coalesce(_se.'Nome da atividade', ""))) = "gerenciamento do projeto"
                                }
                            )
                        ),
                        Hours > 0
                    ),
                    ActivityOrder,
                    SortOrder.Ascending
                ),
                ReqOrder,
                SortOrder.Ascending
            ),
            _dayH: Max(1, Coalesce(varWorkHoursDay, 8)),
            _workDaysCal: Filter(
                ForAll(
                    Sequence(730, 0, 1) As _wdIdx,
                    With(
                        {
                            _candDate: DateAdd(varScheduleStartDate, _wdIdx.Value, TimeUnit.Days)
                        },
                        {
                            CalDate: _candDate,
                            IsBizDay: Weekday(_candDate, StartOfWeek.Monday) <= 5 &&
                                IsBlank(LookUp(colProjHolidays, Date(Year('Data do feriado'), Month('Data do feriado'), Day('Data do feriado')) = _candDate))
                        }
                    )
                ),
                IsBizDay
            )
        },
        If(
            CountRows(_synthTasks) > 0 && CountRows(_workDaysCal) > 0,
            ClearCollect(
                colProjSchedule,
                ForAll(
                    Sequence(CountRows(_synthTasks)) As _sIdx,
                    With(
                        {
                            _curT: Index(_synthTasks, _sIdx.Value),
                            _priorNonPmHrs: Coalesce(
                                Sum(
                                    Filter(
                                        FirstN(_synthTasks, _sIdx.Value - 1),
                                        !IsPmTask && ReqCode = Index(_synthTasks, _sIdx.Value).ReqCode
                                    ),
                                    Hours
                                ),
                                0
                            ),
                            _rqOffsetHrs: Coalesce(
                                Sum(
                                    Filter(
                                        FirstN(_synthTasks, _sIdx.Value - 1),
                                        !IsPmTask && ReqCode <> Index(_synthTasks, _sIdx.Value).ReqCode &&
                                        Lower(Trim(ProfileName)) = Lower(Trim(Index(_synthTasks, _sIdx.Value).ProfileName))
                                    ),
                                    Hours
                                ),
                                0
                            ) / Max(
                                1,
                                Coalesce(
                                    LookUp(
                                        colEffectiveProfiles,
                                        Lower(Trim(Name)) = Lower(Trim(Index(_synthTasks, _sIdx.Value).ProfileName))
                                    ).Capacity,
                                    1
                                )
                            )
                        },
                        With(
                            {
                                _startWorkHours: If(_curT.IsPmTask, 0, Max(_priorNonPmHrs, _rqOffsetHrs)),
                                _totalSeqNonPmDays: Max(
                                    1,
                                    RoundUp(
                                        Coalesce(Sum(Filter(_synthTasks, !IsPmTask), Hours), _curT.Hours) / _dayH,
                                        0
                                    )
                                )
                            },
                            With(
                                {
                                    _startDayOneBased: Min(
                                        CountRows(_workDaysCal),
                                        Max(1, RoundDown(_startWorkHours / _dayH, 0) + 1)
                                    ),
                                    _endDayOneBased: Min(
                                        CountRows(_workDaysCal),
                                        If(
                                            _curT.IsPmTask,
                                            Max(1, _totalSeqNonPmDays),
                                            Max(1, RoundUp((_startWorkHours + _curT.Hours) / _dayH, 0))
                                        )
                                    )
                                },
                                {
                                    ScheduleId: "LOCAL|" & _curT.EstimateIdTxt,
                                    LineIdentifier: "FITGAP|" & Lower(_curT.EstimateIdTxt),
                                    ReqCode: _curT.ReqCode,
                                    ReqTitle: _curT.ReqTitle,
                                    ReqItemsSummary: _curT.ReqItemsSummary,
                                    ReqOrder: _curT.ReqOrder,
                                    ActivityOrder: _curT.ActivityOrder,
                                    ActivityName: _curT.ActivityName,
                                    ProfileName: _curT.ProfileName,
                                    Hours: _curT.Hours,
                                    ParallelGroup: 1,
                                    StartDate: Index(_workDaysCal, _startDayOneBased).CalDate,
                                    EndDate: Index(_workDaysCal, Max(_startDayOneBased, _endDayOneBased)).CalDate
                                }
                            )
                        )
                    )
                )
            )
        )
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
    return `If(
    IsEmpty(colProjHolidays),
    IfError(
        CountRows(${indentLines(stripSemi(fxReloadProjectHolidays()), 8).trimStart()}) >= 0,
        false
    )
);
ClearCollect(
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
                        _estStartedRaw: Coalesce(
                            If(!IsBlank(Trim(_p.'Início do ciclo atual')), Trim(_p.'Início do ciclo atual'), Blank()),
                            IfError(Text(_gov.EstStartedIso), Blank()),
                            ""
                        ),
                        _estFinRaw: Coalesce(
                            If(!IsBlank(Trim(_p.'Conclusão da estimativa em')), Trim(_p.'Conclusão da estimativa em'), Blank()),
                            IfError(Text(_gov.EstFinishedIso), Blank()),
                            ""
                        ),
                        _createdIsoRaw: Trim(
                            Coalesce(
                                IfError(Text(_gov.CreatedAtIso), Blank()),
                                IfError(Text(_gov.createdAtIso), Blank()),
                                ""
                            )
                        ),
                        _decIsoRaw: Trim(
                            Coalesce(
                                IfError(Text(_gov.DecisionIso), Blank()),
                                IfError(Text(_gov.decisionIso), Blank()),
                                ""
                            )
                        ),
                        _decTsRaw: Coalesce(
                            If(!IsBlank(Trim(_p.'Data e hora da decisão')), Trim(_p.'Data e hora da decisão'), Blank()),
                            IfError(Text(_gov.DecisionTimestamp), Blank()),
                            ""
                        ),
                        _decAtRaw: Coalesce(
                            IfError(Text(_gov.DecisionAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.DecisionAt), Blank()),
                            IfError(Text(_cfg.Lifecycle.decisionAt), Blank()),
                            IfError(Text(_cfg.lifecycle.DecisionAt), Blank()),
                            IfError(Text(_cfg.lifecycle.decisionAt), Blank()),
                            ""
                        ),
                        _estMinVal: If(
                            !IsBlank(_p.'Tempo de estimativa (min)'),
                            Value(_p.'Tempo de estimativa (min)'),
                            IfError(!IsBlank(_gov.EstElapsedMin), false),
                            IfError(Value(_gov.EstElapsedMin), 0),
                            0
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
                                _stRaw = "Em Validação Técnica" && Len(Trim(_estFinRaw)) >= 10,
                                Left(Trim(_estFinRaw), 10),
                                Trim(_estAtRaw)
                            ),
                            _openStartDt: Coalesce(
                                If(!IsBlank(_createdIsoRaw), IfError(DateTimeValue(Substitute(_createdIsoRaw, ":nn", ":00")), Blank()), Blank()),
                                _p.'Data de Criação',
                                If(!IsBlank(Trim(_estStartedRaw)), IfError(DateTimeValue(Substitute(Trim(_estStartedRaw), ":nn", ":00")), Blank()), Blank()),
                                If(
                                    !IsBlank(_p.'Data de início'),
                                    DateTime(Year(_p.'Data de início'), Month(_p.'Data de início'), Day(_p.'Data de início'), 9, 0, 0),
                                    DateTime(Year(Today()), Month(Today()), Day(Today()), 9, 0, 0)
                                )
                            ),
                            _openEndDt: ${indentLines(fxResolveOpenEndDtExpr("_stRaw", "_decIsoRaw", "_decTsRaw", "_decAtRaw"), 28).trimStart()}
                        },
                        With(
                            {
                                _openBizMin: ${indentLines(fxCalcOpenBusinessMinutesExpr("_openStartDt", "_openEndDt"), 32).trimStart()},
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
                                    _openBizLbl: ${indentLines(fxFormatOpenBusinessMinutesExpr("_openBizMin", '_stRaw in ["Go", "No-Go"]'), 36).trimStart()},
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
                                        WbsCode: Trim(
                                            Coalesce(
                                                If(!IsBlank(Trim(_p.'Código WBS')), Trim(_p.'Código WBS'), Blank()),
                                                IfError(Text(_gov.WbsCode), Blank()),
                                                IfError(Text(_gov.wbsCode), Blank()),
                                                IfError(Text(_cfg.WbsCode), Blank()),
                                                IfError(Text(_cfg.wbsCode), Blank()),
                                                ""
                                            )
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
                                        DecisionAt: _decAtRaw,
                                        DecisionNotes: Coalesce(
                                            IfError(Text(_gov.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.Lifecycle.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.Lifecycle.decisionNotes), Blank()),
                                            IfError(Text(_cfg.lifecycle.DecisionNotes), Blank()),
                                            IfError(Text(_cfg.lifecycle.decisionNotes), Blank()),
                                            ""
                                        ),
                                        CreatedByPm: Coalesce(
                                            If(!IsBlank(Trim(_p.'Criado por')), Trim(_p.'Criado por'), Blank()),
                                            IfError(Text(_gov.CreatedByPm), Blank()),
                                            ""
                                        ),
                                        EstimatorName: Coalesce(
                                            If(!IsBlank(Trim(_p.'Responsável pela estimativa')), Trim(_p.'Responsável pela estimativa'), Blank()),
                                            IfError(Text(_gov.EstimatorName), Blank()),
                                            ""
                                        ),
                                        EstimatorEmail: Lower(
                                            Trim(
                                                Coalesce(
                                                    If(!IsBlank(Trim(_p.'E-mail do responsável')), Trim(_p.'E-mail do responsável'), Blank()),
                                                    IfError(Text(_gov.EstimatorEmail), Blank()),
                                                    ""
                                                )
                                            )
                                        ),
                                        CreatedAtIso: If(
                                            !IsBlank(_createdIsoRaw),
                                            Substitute(_createdIsoRaw, ":nn", ":00"),
                                            !IsBlank(_p.'Data de Criação'),
                                            ${fxFormatDateTimeIsoExpr("_p.'Data de Criação'")},
                                            Substitute(_estStartedRaw, ":nn", ":00")
                                        ),
                                        DecisionIso: _decIsoRaw,
                                        OpenBizMinutes: _openBizMin,
                                        OpenBizLabel: _openBizLbl,
                                        EstStartedIso: _estStartedRaw,
                                        EstFinishedIso: _estFinRaw,
                                        EstElapsedMin: _estMinVal,
                                        EstElapsedLabel: _openBizLbl,
                                        TechValidatedBy: Coalesce(
                                            If(!IsBlank(Trim(_p.'Validado tecnicamente por')), Trim(_p.'Validado tecnicamente por'), Blank()),
                                            IfError(Text(_gov.TechValidatedBy), Blank()),
                                            ""
                                        ),
                                        DecisionTimestamp: _decTsRaw,
                                        DecisionAuthor: Coalesce(
                                            If(!IsBlank(Trim(_p.'Decisão registrada por')), Trim(_p.'Decisão registrada por'), Blank()),
                                            IfError(Text(_gov.DecisionAuthor), Blank()),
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
                                        WbsCode: _pl.WbsCode,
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
                                        CreatedByPm: _pl.CreatedByPm,
                                        EstimatorName: _pl.EstimatorName,
                                        EstimatorEmail: _pl.EstimatorEmail,
                                        CreatedAtIso: _pl.CreatedAtIso,
                                        DecisionIso: _pl.DecisionIso,
                                        OpenBizMinutes: _pl.OpenBizMinutes,
                                        OpenBizLabel: _pl.OpenBizLabel,
                                        EstStartedIso: _pl.EstStartedIso,
                                        EstFinishedIso: _pl.EstFinishedIso,
                                        EstElapsedMin: _pl.EstElapsedMin,
                                        EstElapsedLabel: _pl.EstElapsedLabel,
                                        TechValidatedBy: _pl.TechValidatedBy,
                                        DecisionTimestamp: _pl.DecisionTimestamp,
                                        DecisionAuthor: _pl.DecisionAuthor,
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
    return `Clear(colProjItems);
If(
    CountRows(colProjReqs) > 0 && CountRows(colProjItemsRaw) > 0,
    Collect(
        colProjItems,
        Ungroup(
            ForAll(
                colProjReqs As _rqMem,
                {
                    Items: With(
                        {
                            _rqRawMem: Filter(colProjItemsRaw, ReqId = _rqMem.ReqId)
                        },
                        With(
                            {
                                _sortedMem: Sort(
                                    ForAll(
                                        Sequence(CountRows(_rqRawMem)) As _mIdx,
                                        With(
                                            {
                                                _mIt: Index(_rqRawMem, _mIdx.Value)
                                            },
                                            {
                                                ItemId: _mIt.ItemId,
                                                ReqId: _mIt.ReqId,
                                                SortKey: Coalesce(_mIt.ItemOrder, 999999) * 10000 + _mIdx.Value,
                                                Title: _mIt.Title,
                                                Description: _mIt.Description,
                                                Platform: _mIt.Platform,
                                                Category: _mIt.Category,
                                                Complexity: _mIt.Complexity,
                                                MeasuredOpt: _mIt.MeasuredOpt,
                                                HasMeasuredOpt: _mIt.HasMeasuredOpt,
                                                MeasuredPess: _mIt.MeasuredPess,
                                                HasMeasuredPess: _mIt.HasMeasuredPess
                                            }
                                        )
                                    ),
                                    SortKey,
                                    SortOrder.Ascending
                                )
                            },
                            ForAll(
                                Sequence(CountRows(_sortedMem)) As _itSeq,
                                With(
                                    {
                                        _it: Index(_sortedMem, _itSeq.Value),
                                        _rqCodeNorm: Coalesce(_rqMem.'Código RQ', "RQ-" & Text(Coalesce(_rqMem.Ordem, 1)))
                                    },
                                    With(
                                        {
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
                                                        RowKey: "ITEM-" & Text(_rqMem.Ordem) & "-" & Text(_itSeq.Value) & "-" & Text(_it.ReqId),
                                                        ItemId: _it.ItemId,
                                                        ReqId: _it.ReqId,
                                                        ReqCode: _rqCodeNorm,
                                                        ReqTitle: Coalesce(_rqMem.Título, ""),
                                                        ItemOrder: _itSeq.Value,
                                                        ItemCode: _rqCodeNorm & "." & Text(_itSeq.Value),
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
                        )
                    )
                }
            ),
            Items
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
                    Code: Coalesce(_rq.'Código RQ', "RQ-1"),
                    RawCode: Coalesce(_rq.RawCode, _rq.'Código RQ', ""),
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
If(
    CountRows(colReqDirectSummary) > 0 && CountRows(colActivityDefs) > 0,
    Collect(
        colCalcMatrix,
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
                        _savedAsg: Coalesce(
                            LookUp(
                                colSavedAssignments,
                                Lower(Trim(RequirementCode)) = Lower(Trim(_rqSum.Code)) && Lower(Trim(ActivityName)) = Lower(Trim(_act.Name))
                            ),
                            LookUp(
                                colSavedAssignments,
                                !IsBlank(Trim(_rqSum.RawCode)) && Lower(Trim(RequirementCode)) = Lower(Trim(_rqSum.RawCode)) && Lower(Trim(ActivityName)) = Lower(Trim(_act.Name))
                            )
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
    Set(varOptRoundedHours, Round((_subO + (_subO * _sFrac) + 0.000001) * 2, 0) / 2);
    Set(varAvgRoundedHours, Round((_subM + (_subM * _sFrac) + 0.000001) * 2, 0) / 2);
    Set(varPessRoundedHours, Round((_subP + (_subP * _sFrac) + 0.000001) * 2, 0) / 2);
    Set(varOptTotalHours, varOptRoundedHours);
    Set(varAvgTotalHours, varAvgRoundedHours);
    Set(varPessTotalHours, varPessRoundedHours);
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
With(
    {
        _recalcStartDt: Coalesce(
            If(!IsBlank(Trim(varProjCreatedIso)), IfError(DateTimeValue(Substitute(Trim(varProjCreatedIso), ":nn", ":00")), Blank()), Blank()),
            If(!IsBlank(Trim(varEstStartedIso)), IfError(DateTimeValue(Substitute(Trim(varEstStartedIso), ":nn", ":00")), Blank()), Blank()),
            With(
                {
                    _psd: Coalesce(varProjectStartDate, Today())
                },
                DateTime(Year(_psd), Month(_psd), Day(_psd), 9, 0, 0)
            )
        ),
        _recalcEndDt: ${indentLines(fxResolveOpenEndDtExpr("Coalesce(varStage, \"Em Estimativa\")", "varDecisionIso", "varDecisionTimestamp", "varDecisionDate"), 8).trimStart()}
    },
    With(
        {
            _recalcBizMin: ${indentLines(fxCalcOpenBusinessMinutesExpr("_recalcStartDt", "_recalcEndDt"), 12).trimStart()}
        },
        Set(
            varOpenBizLabel,
            ${indentLines(fxFormatOpenBusinessMinutesExpr("_recalcBizMin", 'Coalesce(varStage, "Em Estimativa") in ["Go", "No-Go"]'), 12).trimStart()}
        );
        If(
            !IsBlank(varCurrentProjectId) && !IsBlank(LookUp(colPortfolioLive, ProjectId = varCurrentProjectId)),
            Patch(
                colPortfolioLive,
                LookUp(colPortfolioLive, ProjectId = varCurrentProjectId),
                {
                    ProposalCode: If(IsBlank(Trim(varProposalCode)), "S/C", Trim(varProposalCode)),
                    WbsCode: Trim(Coalesce(varWbsCode, "")),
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
                    CreatedByPm: Coalesce(varCreatedByPm, ""),
                    EstimatorName: Coalesce(varEstimatorName, ""),
                    EstimatorEmail: Coalesce(varEstimatorEmail, ""),
                    CreatedAtIso: Coalesce(varProjCreatedIso, ""),
                    DecisionIso: Coalesce(varDecisionIso, ""),
                    OpenBizMinutes: _recalcBizMin,
                    OpenBizLabel: varOpenBizLabel,
                    EstStartedIso: Coalesce(varEstStartedIso, ""),
                    EstFinishedIso: Coalesce(varEstFinishedIso, ""),
                    EstElapsedMin: Coalesce(varEstElapsedMin, 0),
                    EstElapsedLabel: varOpenBizLabel,
                    TechValidatedBy: Coalesce(varTechValidatedBy, ""),
                    DecisionTimestamp: Coalesce(varDecisionTimestamp, ""),
                    DecisionAuthor: Coalesce(varDecisionAuthor, ""),
                    MarginPct: Round(varMarginPct, 2),
                    SafetyPct: Round(varSafetyPct, 2),
                    TaxPct: Round(varTaxPct, 4),
                    AdditionalPct: Round(varAdditionalPct, 2),
                    AverageHours: varAvgRoundedHours,
                    EstimatedPrice: Round(varAvgEstimatedPrice, 2),
                    ValidityDays: Max(1, Coalesce(varValidityDays, 30))
                }
            )
        )
    )
);
${fxComputeScheduleBottlenecks()}
${fxRefreshFunnelSummary()}`;
}

function fxLoadProjectAndRecalc(projectIdExpr = "If(!IsBlank(Trim(varProjGuidStr)), GUID(Trim(varProjGuidStr)), varCurrentProjectId)") {
    return `Set(varCurrentProjectId, ${projectIdExpr});
Set(varProjGuidStr, If(!IsBlank(varCurrentProjectId), Text(varCurrentProjectId), ""));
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
Set(varMovingReqId, ${BLANK_GUID_FX});
Set(varMovingItemId, ${BLANK_GUID_FX});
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
                    WbsCol: Coalesce(_prLoad.'Código WBS', ""),
                    SdmCol: Coalesce(_prLoad.'SDM responsável', ""),
                    RecipCol: Coalesce(_prLoad.'Destinatário no cliente', ""),
                    CreatedByCol: Coalesce(_prLoad.'Criado por', ""),
                    EstimatorCol: Coalesce(_prLoad.'Responsável pela estimativa', ""),
                    EstimatorEmailCol: Lower(Trim(Coalesce(_prLoad.'E-mail do responsável', ""))),
                    CreatedOnIsoCol: If(!IsBlank(_prLoad.'Data de Criação'), ${fxFormatDateTimeIsoExpr("_prLoad.'Data de Criação'")}, ""),
                    EstStartIsoCol: Coalesce(_prLoad.'Início do ciclo atual', ""),
                    EstFinIsoCol: Coalesce(_prLoad.'Conclusão da estimativa em', ""),
                    EstElapsedRaw: If(!IsBlank(_prLoad.'Tempo de estimativa (min)'), Value(_prLoad.'Tempo de estimativa (min)'), 0),
                    HasEstElapsed: !IsBlank(_prLoad.'Tempo de estimativa (min)'),
                    TechValCol: Coalesce(_prLoad.'Validado tecnicamente por', ""),
                    DecTsCol: Coalesce(_prLoad.'Data e hora da decisão', ""),
                    DecAuthorCol: Coalesce(_prLoad.'Decisão registrada por', ""),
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
                    WbsCol: "",
                    SdmCol: "",
                    RecipCol: "",
                    CreatedByCol: "",
                    EstimatorCol: "",
                    EstimatorEmailCol: "",
                    CreatedOnIsoCol: "",
                    EstStartIsoCol: "",
                    EstFinIsoCol: "",
                    EstElapsedRaw: 0,
                    HasEstElapsed: false,
                    TechValCol: "",
                    DecTsCol: "",
                    DecAuthorCol: "",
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
            Set(varProjGuidStr, Text(_projRec.ProjId));
            Set(varProjectStartDate, _projRec.StartDateVal);
            Set(varProjName, _projRec.ProjName & If(Len(_projRec.RawGovJson) < 0, "", ""));
            Set(varClientName, _projRec.ClientName);
            Set(varProjClient, _projRec.ClientName);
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
                    varCreatedByPm,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.CreatedByCol)), Trim(_projRec.CreatedByCol), Blank()),
                        IfError(Text(_gov.CreatedByPm), Blank()),
                        ""
                    )
                );
                Set(
                    varEstimatorName,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.EstimatorCol)), Trim(_projRec.EstimatorCol), Blank()),
                        IfError(Text(_gov.EstimatorName), Blank()),
                        ""
                    )
                );
                Set(
                    varEstimatorEmail,
                    Lower(
                        Trim(
                            Coalesce(
                                If(!IsBlank(Trim(_projRec.EstimatorEmailCol)), Trim(_projRec.EstimatorEmailCol), Blank()),
                                IfError(Text(_gov.EstimatorEmail), Blank()),
                                ""
                            )
                        )
                    )
                );
                Set(
                    varEstStartedIso,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.EstStartIsoCol)), Trim(_projRec.EstStartIsoCol), Blank()),
                        IfError(Text(_gov.EstStartedIso), Blank()),
                        ""
                    )
                );
                Set(
                    varEstFinishedIso,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.EstFinIsoCol)), Trim(_projRec.EstFinIsoCol), Blank()),
                        IfError(Text(_gov.EstFinishedIso), Blank()),
                        ""
                    )
                );
                Set(
                    varEstElapsedMin,
                    If(
                        _projRec.HasEstElapsed,
                        _projRec.EstElapsedRaw,
                        IfError(!IsBlank(_gov.EstElapsedMin), false),
                        IfError(Value(_gov.EstElapsedMin), 0),
                        0
                    )
                );
                Set(
                    varTechValidatedBy,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.TechValCol)), Trim(_projRec.TechValCol), Blank()),
                        IfError(Text(_gov.TechValidatedBy), Blank()),
                        ""
                    )
                );
                Set(
                    varDecisionTimestamp,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.DecTsCol)), Trim(_projRec.DecTsCol), Blank()),
                        IfError(Text(_gov.DecisionTimestamp), Blank()),
                        ""
                    )
                );
                Set(
                    varProjCreatedIso,
                    Trim(
                        Coalesce(
                            IfError(Text(_gov.CreatedAtIso), Blank()),
                            IfError(Text(_gov.createdAtIso), Blank()),
                            If(!IsBlank(Trim(_projRec.CreatedOnIsoCol)), Trim(_projRec.CreatedOnIsoCol), Blank()),
                            If(!IsBlank(Trim(_projRec.EstStartIsoCol)), Trim(_projRec.EstStartIsoCol), Blank()),
                            Text(_projRec.StartDateVal, "yyyy-mm-dd") & "T09:00:00"
                        )
                    )
                );
                Set(
                    varDecisionIso,
                    Trim(
                        Coalesce(
                            IfError(Text(_gov.DecisionIso), Blank()),
                            IfError(Text(_gov.decisionIso), Blank()),
                            ""
                        )
                    )
                );
                Set(
                    varDecisionAuthor,
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.DecAuthorCol)), Trim(_projRec.DecAuthorCol), Blank()),
                        IfError(Text(_gov.DecisionAuthor), Blank()),
                        ""
                    )
                );
                Set(
                    varSdmOwnerEmail,
                    Lower(
                        Trim(
                            Coalesce(
                                IfError(Text(_gov.SdmEmail), Blank()),
                                ""
                            )
                        )
                    )
                );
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
                    varWbsCode,
                    Trim(
                        Coalesce(
                            If(!IsBlank(Trim(_projRec.WbsCol)), Trim(_projRec.WbsCol), Blank()),
                            IfError(Text(_gov.WbsCode), Blank()),
                            IfError(Text(_gov.wbsCode), Blank()),
                            IfError(Text(_cfg.WbsCode), Blank()),
                            IfError(Text(_cfg.wbsCode), Blank()),
                            ""
                        )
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
                Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()});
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
                    Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
                    ""
                )
            );
            ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 12)};
            ${indentLines(stripSemi(fxReloadProjectEstimates()), 12)};
            ${indentLines(stripSemi(fxReloadProjectHolidays()), 12)};
            Set(varSimSafetyPct, varSafetyPct);
            Set(varSimMarginPct, varMarginPct);
            ${indentLines(stripSemi(fxRecalculateMemory()), 12)};
            ${indentLines(stripSemi(fxReloadProjectSchedule()), 12)};
            ${indentLines(stripSemi(fxReloadProjectAttachments()), 12)},
            Set(varCurrentProjectId, ${BLANK_GUID_FX});
            Set(varProjGuidStr, "");
            Set(varProjectStartDate, Today());
            Set(varProjName, "Novo Orçamento");
            Set(varClientName, "");
            Set(varProjClient, "");
            Set(varProposalCode, "");
            Set(varWbsCode, "");
            Set(varMarginPct, 35);
            Set(varSafetyPct, 40);
            Set(varTaxPct, 11.05);
            Set(varAdditionalPct, 5);
            Set(varValidityDays, 30);
            Set(varWorkHoursDay, 8);
            Set(varStage, "Em Estimativa");
            Set(varLcStage, "Em Estimativa");
            Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));
            Set(varCreatedByPm, "");
            Set(varEstimatorName, "");
            Set(varEstimatorEmail, "");
            Set(varProjCreatedIso, "");
            Set(varDecisionIso, "");
            Set(varOpenBizLabel, "0,0 h úteis (0,0 d úteis)");
            Set(varEstStartedIso, "");
            Set(varEstFinishedIso, "");
            Set(varEstElapsedMin, 0);
            Set(varTechValidatedBy, "");
            Set(varDecisionTimestamp, "");
            Set(varDecisionAuthor, "");
            Set(varSdmOwnerEmail, "");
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
            Clear(colProjectAttachments);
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
            Set(varOptTotalHours, 0);
            Set(varAvgTotalHours, 0);
            Set(varPessTotalHours, 0);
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
            _execMetaRows: ForAll(
                Filter(Projetos, Projeto = varCurrentProjectId) As _gpInit,
                {
                    ProjGuid: _gpInit.Projeto,
                    'Status da execução': Coalesce(_gpInit.'Status da execução', ""),
                    'Farol da execução': Coalesce(_gpInit.'Farol da execução', "")
                }
            )
        },
        With(
            {
                _projRec: First(Filter(_execMetaRows, !IsBlank(ProjGuid))),
                _mSave: Round(If(Abs(varMarginPct) > 1, varMarginPct, varMarginPct * 100), 2),
                _sSave: Round(If(Abs(varSafetyPct) > 1, varSafetyPct, varSafetyPct * 100), 2),
                _tSave: Round(If(Abs(varTaxPct) > 1, varTaxPct, varTaxPct * 100), 4),
                _aSave: Round(If(Abs(varAdditionalPct) > 1, varAdditionalPct, varAdditionalPct * 100), 2),
                _serializedCfg: JSON(
                {
                    schemaVersion: 3,
                    code: Trim(varProposalCode),
                    ProposalCode: Trim(varProposalCode),
                    wbsCode: Trim(Coalesce(varWbsCode, "")),
                    WbsCode: Trim(Coalesce(varWbsCode, "")),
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
                'Status da execução': If(
                    Coalesce(varStage, "Em Estimativa") = "Go",
                    If(
                        IsBlank(Trim(_projRec.'Status da execução')) || _projRec.'Status da execução' = "Não Iniciado",
                        "Aguardando Kickoff",
                        _projRec.'Status da execução'
                    ),
                    If(!IsBlank(Trim(_projRec.'Status da execução')), _projRec.'Status da execução', "Não Iniciado")
                ),
                'Farol da execução': If(
                    Coalesce(varStage, "Em Estimativa") = "Go",
                    Coalesce(
                        If(!IsBlank(Trim(_projRec.'Farol da execução')), _projRec.'Farol da execução', Blank()),
                        "Verde"
                    ),
                    If(!IsBlank(Trim(_projRec.'Farol da execução')), _projRec.'Farol da execução', "Verde")
                ),
                'Código da proposta': Trim(varProposalCode),
                'Código WBS': Left(Trim(Coalesce(varWbsCode, "")), 95),
                'SDM responsável': Trim(varSdmName),
                'Destinatário no cliente': Trim(varClientRecipientName),
                'Criado por': Left(Trim(Coalesce(varCreatedByPm, "")), 195),
                'Responsável pela estimativa': Left(Trim(Coalesce(varEstimatorName, "")), 195),
                'E-mail do responsável': Left(Lower(Trim(Coalesce(varEstimatorEmail, ""))), 195),
                'Início do ciclo atual': Left(Trim(Coalesce(varEstStartedIso, "")), 58),
                'Conclusão da estimativa em': Left(Trim(Coalesce(varEstFinishedIso, "")), 58),
                'Tempo de estimativa (min)': Round(Max(0, Coalesce(varEstElapsedMin, 0)), 2),
                'Validado tecnicamente por': Left(Trim(Coalesce(varTechValidatedBy, "")), 195),
                'Data e hora da decisão': Left(Trim(Coalesce(varDecisionTimestamp, "")), 58),
                'Decisão registrada por': Left(Trim(Coalesce(varDecisionAuthor, "")), 195),
                'Governança comercial': Left(
                    JSON(
                        {
                            Stage: Coalesce(varStage, "Em Estimativa"),
                            ProposalCode: Trim(varProposalCode),
                            WbsCode: Trim(Coalesce(varWbsCode, "")),
                            ValidityDays: Coalesce(varValidityDays, 30),
                            EstimationStartedAt: Coalesce(varEstStartDate, Text(Today(), "yyyy-mm-dd")),
                            SentToSdmAt: Coalesce(varSentSdmDate, ""),
                            SdmName: Trim(varSdmName),
                            SdmEmail: Lower(Trim(Coalesce(varSdmOwnerEmail, ""))),
                            SentToClientAt: Coalesce(varSentClientDate, ""),
                            ClientRecipientName: Trim(varClientRecipientName),
                            ClientRecipientRole: Trim(varClientRecipientRole),
                            ClientRecipientEmail: Trim(varClientRecipientEmail),
                            DecisionAt: Coalesce(varDecisionDate, ""),
                            DecisionNotes: Left(Coalesce(varDecisionNotes, ""), 2200),
                            CreatedByPm: Trim(Coalesce(varCreatedByPm, "")),
                            EstimatorName: Trim(Coalesce(varEstimatorName, "")),
                            EstimatorEmail: Lower(Trim(Coalesce(varEstimatorEmail, ""))),
                            CreatedAtIso: Trim(Coalesce(varProjCreatedIso, "")),
                            DecisionIso: Trim(Coalesce(varDecisionIso, "")),
                            EstStartedIso: Trim(Coalesce(varEstStartedIso, "")),
                            EstFinishedIso: Trim(Coalesce(varEstFinishedIso, "")),
                            EstElapsedMin: Round(Max(0, Coalesce(varEstElapsedMin, 0)), 2),
                            TechValidatedBy: Trim(Coalesce(varTechValidatedBy, "")),
                            DecisionTimestamp: Trim(Coalesce(varDecisionTimestamp, "")),
                            DecisionAuthor: Trim(Coalesce(varDecisionAuthor, ""))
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
            ${indentLines(fxSyncRequirementEstimatesUpsertOnly("_rqSyncAll.ReqId"), 12)}
        )
    );
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()});
    Set(varStatus, "Alterações salvas com sucesso (" & Text(varAvgRoundedHours, "0.0") & " h • R$ " & Text(varAvgEstimatedPrice, "#,##0.00", "pt-BR") & ").")
);`;
}

function fxTransitionStageWithGovernance(targetStageLiteral, extraNoteExpr = "\"\"") {
    const gateExprByStage = {
        "Em Estimativa": "If(varStage = \"Em Validação Técnica\", varCanApproveTechVal, varStage = \"Em Revisão SDM\", varCanAdvanceSdm, varCanSendToTechVal)",
        "Em Validação Técnica": "varCanSendToTechVal",
        "Em Revisão SDM": "varCanApproveTechVal",
        "Enviada ao Cliente": "varCanAdvanceSdm",
        Go: "varCanDecideGoNoGo",
        "No-Go": "varCanDecideGoNoGo"
    };
    const gateFx = gateExprByStage[targetStageLiteral] || "varAuthIsAdmin";

    let stageBodyFx = "";
    let matrixEventKey = "VALIDACAO_TECNICA";

    if (targetStageLiteral === "Em Validação Técnica") {
        stageBodyFx = `If(
            varStage = "Em Estimativa",
            With(
                {
                    _cycleMinAdd: If(
                        !IsBlank(Trim(varEstStartedIso)),
                        Max(
                            0,
                            ${indentLines(fxCalcOpenBusinessMinutesExpr("IfError(DateTimeValue(Substitute(Trim(varEstStartedIso), \":nn\", \":00\")), Blank())", "Now()"), 28).trimStart()}
                        ),
                        0
                    )
                },
                Set(varEstElapsedMin, Round(Coalesce(varEstElapsedMin, 0) + _cycleMinAdd, 1));
                Set(varEstFinishedIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varEstStartedIso, "")
            )
        );
        If(IsBlank(Trim(varEstimatorName)) && !IsBlank(Trim(varCurrentUserName)), Set(varEstimatorName, Trim(varCurrentUserName)));
        If(IsBlank(Trim(varEstimatorEmail)) && !IsBlank(Trim(varCurrentUserEmail)), Set(varEstimatorEmail, Lower(Trim(varCurrentUserEmail))));
        Set(varStage, "Em Validação Técnica");
        Set(varLcStage, "Em Validação Técnica");
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()})`;
        matrixEventKey = "VALIDACAO_TECNICA";
    } else if (targetStageLiteral === "Em Estimativa") {
        stageBodyFx = `Set(varEstStartedIso, ${fxFormatDateTimeIsoExpr("Now()")});
        Set(varDecisionIso, "");
        Set(varStage, "Em Estimativa");
        Set(varLcStage, "Em Estimativa");
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()})`;
        matrixEventKey = "REGRESSAO_ESTIMATIVA";
    } else if (targetStageLiteral === "Em Revisão SDM") {
        stageBodyFx = `If(
            varStage = "Em Estimativa" && !IsBlank(Trim(varEstStartedIso)),
            With(
                {
                    _cycleMinDirect: Max(
                        0,
                        ${indentLines(fxCalcOpenBusinessMinutesExpr("IfError(DateTimeValue(Substitute(Trim(varEstStartedIso), \":nn\", \":00\")), Blank())", "Now()"), 24).trimStart()}
                    )
                },
                Set(varEstElapsedMin, Round(Coalesce(varEstElapsedMin, 0) + _cycleMinDirect, 1));
                Set(varEstFinishedIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varEstStartedIso, "")
            )
        );
        Set(varTechValidatedBy, Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), varTechValidatedBy));
        Set(varSentSdmDate, If(IsBlank(Trim(varSentSdmDate)), Text(Today(), "yyyy-mm-dd"), varSentSdmDate));
        Set(varLcSentSdmAt, varSentSdmDate);
        If(IsBlank(Trim(varSdmName)), Set(varSdmName, Coalesce(If(!IsBlank(Trim(varParamSdmDefaultName)), Trim(varParamSdmDefaultName), Blank()), "Fernando Guilhem")));
        Set(varStage, "Em Revisão SDM");
        Set(varLcStage, "Em Revisão SDM");
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()})`;
        matrixEventKey = "REVISAO_SDM";
    } else if (targetStageLiteral === "Enviada ao Cliente") {
        stageBodyFx = `Set(varSentClientDate, If(IsBlank(Trim(varSentClientDate)), Text(Today(), "yyyy-mm-dd"), varSentClientDate));
        Set(varLcSentClientAt, varSentClientDate);
        Set(varStage, "Enviada ao Cliente");
        Set(varLcStage, "Enviada ao Cliente");
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()})`;
        matrixEventKey = "ENVIADA_CLIENTE";
    } else {
        const isGo = targetStageLiteral === "Go";
        stageBodyFx = `Set(varDecisionDate, If(IsBlank(Trim(varDecisionDate)), Text(Today(), "yyyy-mm-dd"), varDecisionDate));
        Set(varLcDecisionAt, varDecisionDate);
        Set(varDecisionTimestamp, ${fxFormatDateTimeBrExpr("Now()")});
        Set(varDecisionIso, ${fxFormatDateTimeIsoExpr("Now()")});
        Set(varDecisionAuthor, Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName));
        If(!IsBlank(_trExtraNote), Set(varDecisionNotes, _trExtraNote));
        Set(varStage, "${targetStageLiteral}");
        Set(varLcStage, "${targetStageLiteral}");
        Set(varCanEditActiveProject, ${fxCanEditActiveProjectExpr()});
        Set(varOverviewTab, "APROVACAO")`;
        matrixEventKey = isGo ? "DECISAO_GO" : "DECISAO_NOGO";
    }

    return `If(
    !(${gateFx}),
    Set(varStatus, "Acesso restrito: seu perfil atual não possui alçada para avançar para '${targetStageLiteral}'."),
    !IsBlank(varCurrentProjectId),
    With(
        {
            _trExtraNote: Trim(Coalesce(${extraNoteExpr}, ""))
        },
        ${stageBodyFx};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        ${indentLines(stripSemi(fxDispatchStagePushMatrix(matrixEventKey, "_trExtraNote")), 8)};
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)};
        Set(varStatus, "Etapa atualizada para '${targetStageLiteral}' com notificação registrada.")
    )
);`;
}

function fxRespondPushDecision(pushItemExpr, isApproveBoolLiteral, commentExpr = "\"\"") {
    const isApprove = isApproveBoolLiteral === true || isApproveBoolLiteral === "true";

    const transitionLogicFx = isApprove
        ? `If(
                _pdStage = "Em Estimativa",
                With(
                    {
                        _pdAddMin: If(
                            !IsBlank(Trim(varEstStartedIso)),
                            Max(
                                0,
                                ${indentLines(fxCalcOpenBusinessMinutesExpr("IfError(DateTimeValue(Substitute(Trim(varEstStartedIso), \":nn\", \":00\")), Blank())", "Now()"), 32).trimStart()}
                            ),
                            0
                        )
                    },
                    Set(varEstElapsedMin, Round(Coalesce(varEstElapsedMin, 0) + _pdAddMin, 1));
                    Set(varEstFinishedIso, ${fxFormatDateTimeIsoExpr("Now()")});
                    Set(varEstStartedIso, "")
                );
                If(IsBlank(Trim(varEstimatorName)) && !IsBlank(Trim(varCurrentUserName)), Set(varEstimatorName, Trim(varCurrentUserName)));
                If(IsBlank(Trim(varEstimatorEmail)) && !IsBlank(Trim(varCurrentUserEmail)), Set(varEstimatorEmail, Lower(Trim(varCurrentUserEmail))));
                Set(varStage, "Em Validação Técnica");
                Set(varLcStage, "Em Validação Técnica"),
                _pdStage = "Em Validação Técnica",
                Set(varTechValidatedBy, Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), varTechValidatedBy));
                Set(varSentSdmDate, If(IsBlank(Trim(varSentSdmDate)), Text(Today(), "yyyy-mm-dd"), varSentSdmDate));
                Set(varLcSentSdmAt, varSentSdmDate);
                If(IsBlank(Trim(varSdmName)), Set(varSdmName, Coalesce(If(!IsBlank(Trim(varParamSdmDefaultName)), Trim(varParamSdmDefaultName), Blank()), "Fernando Guilhem")));
                Set(varStage, "Em Revisão SDM");
                Set(varLcStage, "Em Revisão SDM"),
                _pdStage = "Em Revisão SDM",
                Set(varSentClientDate, If(IsBlank(Trim(varSentClientDate)), Text(Today(), "yyyy-mm-dd"), varSentClientDate));
                Set(varLcSentClientAt, varSentClientDate);
                Set(varStage, "Enviada ao Cliente");
                Set(varLcStage, "Enviada ao Cliente"),
                _pdStage = "Enviada ao Cliente",
                Set(varDecisionDate, If(IsBlank(Trim(varDecisionDate)), Text(Today(), "yyyy-mm-dd"), varDecisionDate));
                Set(varLcDecisionAt, varDecisionDate);
                Set(varDecisionTimestamp, ${fxFormatDateTimeBrExpr("Now()")});
                Set(varDecisionIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varDecisionAuthor, Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName));
                If(!IsBlank(_pdComment), Set(varDecisionNotes, _pdComment));
                Set(varStage, "Go");
                Set(varLcStage, "Go")
            )`
        : `If(
                _pdStage = "Em Estimativa",
                If(IsBlank(Trim(varEstStartedIso)), Set(varEstStartedIso, ${fxFormatDateTimeIsoExpr("Now()")}));
                Set(varStage, "Em Estimativa");
                Set(varLcStage, "Em Estimativa"),
                _pdStage = "Em Validação Técnica",
                Set(varEstStartedIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varDecisionIso, "");
                Set(varStage, "Em Estimativa");
                Set(varLcStage, "Em Estimativa"),
                _pdStage = "Em Revisão SDM",
                Set(varEstStartedIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varDecisionIso, "");
                Set(varStage, "Em Estimativa");
                Set(varLcStage, "Em Estimativa"),
                _pdStage = "Enviada ao Cliente",
                Set(varDecisionDate, If(IsBlank(Trim(varDecisionDate)), Text(Today(), "yyyy-mm-dd"), varDecisionDate));
                Set(varLcDecisionAt, varDecisionDate);
                Set(varDecisionTimestamp, ${fxFormatDateTimeBrExpr("Now()")});
                Set(varDecisionIso, ${fxFormatDateTimeIsoExpr("Now()")});
                Set(varDecisionAuthor, Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName));
                If(!IsBlank(_pdComment), Set(varDecisionNotes, _pdComment));
                Set(varStage, "No-Go");
                Set(varLcStage, "No-Go")
            )`;

    const nextMatrixEvtExpr = isApprove
        ? `Switch(_pdStage, "Em Estimativa", "VALIDACAO_TECNICA", "Em Validação Técnica", "REVISAO_SDM", "Em Revisão SDM", "ENVIADA_CLIENTE", "DECISAO_GO")`
        : `Switch(_pdStage, "Em Estimativa", "REGRESSAO_ESTIMATIVA", "Em Validação Técnica", "REGRESSAO_ESTIMATIVA", "Em Revisão SDM", "REGRESSAO_ESTIMATIVA", "DECISAO_NOGO")`;

    return `With(
    {
        _pdNotifGuidStr: Trim(Coalesce(${pushItemExpr}.NotifGuidStr, "")),
        _pdProjGuidStr: Trim(Coalesce(${pushItemExpr}.ProjGuidStr, "")),
        _pdStage: Trim(Coalesce(${pushItemExpr}.StageName, "")),
        _pdComment: Trim(Coalesce(${commentExpr}, ""))
    },
    If(
        !IsBlank(_pdProjGuidStr),
        Set(varProjGuidStr, _pdProjGuidStr);
        IfError(Refresh(Projetos), false);
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("GUID(_pdProjGuidStr)")), 8)};
        If(
            Coalesce(varStage, "Em Estimativa") = _pdStage &&
            If(
                _pdStage = "Em Estimativa", Coalesce(varCanSendToTechVal, false),
                _pdStage = "Em Validação Técnica", Coalesce(varCanApproveTechVal, false),
                _pdStage = "Em Revisão SDM", Coalesce(varCanAdvanceSdm, false),
                _pdStage = "Enviada ao Cliente", Coalesce(varCanDecideGoNoGo, false),
                false
            ),
            If(
                !IsBlank(_pdNotifGuidStr),
                Patch(
                    'Notificações FitGap',
                    LookUp('Notificações FitGap', 'Notificação FitGap' = GUID(_pdNotifGuidStr)),
                    {
                        'Status E-mail': "${isApprove ? "Aprovada" : "Rejeitada"}",
                        'Respondido por': Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), "Usuário"),
                        'Data e hora da resposta': ${fxFormatDateTimeBrExpr("Now()")},
                        'Parecer da decisão': Left(_pdComment, 990)
                    }
                )
            );
            ${indentLines(transitionLogicFx, 4)};
            ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 12)};
            ${indentLines(stripSemi(fxDispatchStagePushMatrix(nextMatrixEvtExpr, "_pdComment")), 12)};
            ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 12)};
            If(
                _pdStage = "Enviada ao Cliente",
                Set(varOverviewTab, "APROVACAO");
                Set(varShowPushCenter, false);
                Set(varStatus, "Decisão '${isApprove ? "Go" : "No-Go"}' registrada. Anexe agora o documento comprobatório (${isApprove ? "PO" : "E-mail"}).");
                Navigate(ScrOverview, ScreenTransition.Fade),
                Set(varStatus, "Decisão '${isApprove ? "Aprovada" : "Rejeitada"}' registrada com sucesso.")
            ),
            ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 12)};
            Set(varStatus, "Esta etapa já foi decidida por outro aprovador ou seu perfil não possui alçada para esta transição.");
            Notify("Esta etapa já foi decidida por outro aprovador ou seu perfil não possui alçada para esta transição.", NotificationType.Warning)
        ),
        ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 8)};
        Set(varStatus, "Esta etapa já foi decidida por outro aprovador ou seu perfil não possui alçada para esta transição.");
        Notify("Esta etapa já foi decidida por outro aprovador ou seu perfil não possui alçada para esta transição.", NotificationType.Warning)
    )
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
IfError(Refresh('Anexos do Orçamento'), false);
${fxRefreshUsersAndParams()}
${fxRefreshMasterCatalogs()}
${fxBuildPortfolioLive()}
${fxRefreshMyPushNotifications()}
IfError(
    With(
        {
            _reloadedProjId: If(
                !IsBlank(varCurrentProjectId),
                LookUp(Projetos, Projeto = varCurrentProjectId).Projeto,
                ${BLANK_GUID_FX}
            )
        },
        ${indentLines(stripSemi(fxLoadProjectAndRecalc("Coalesce(_reloadedProjId, First(Projetos).Projeto)")), 8)};
        true
    ),
    false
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
        _newCode: "PROP-" & Text(Year(Now()), "0000") & Right("0" & Text(Month(Now())), 2) & Right("0" & Text(Day(Now())), 2) & "-" & Right("0" & Text(Hour(Now())), 2) & Right("0" & Text(Minute(Now())), 2),
        _todayIso: Text(Today(), "yyyy-mm-dd"),
        _nowIso: ${fxFormatDateTimeIsoExpr("Now()")}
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
                'Código WBS': "",
                'URL do Board Azure DevOps': "",
                'Metadados Azure DevOps': "",
                'SDM responsável': "",
                'Destinatário no cliente': "",
                'Criado por': Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName),
                'Início do ciclo atual': _nowIso,
                'Tempo de estimativa (min)': 0,
                'Governança comercial': JSON(
                    {
                        Stage: "Em Estimativa",
                        ProposalCode: _newCode,
                        WbsCode: "",
                        ValidityDays: 30,
                        EstimationStartedAt: _todayIso,
                        CreatedByPm: Coalesce(If(!IsBlank(Trim(varCurrentUserName)), Trim(varCurrentUserName), Blank()), User().FullName),
                        CreatedAtIso: _nowIso,
                        DecisionIso: "",
                        EstStartedIso: _nowIso,
                        EstElapsedMin: 0
                    },
                    JSONFormat.Compact
                ),
                'Configurações da proposta': JSON(
                    {
                        schemaVersion: 3,
                        code: _newCode,
                        ProposalCode: _newCode,
                        wbsCode: "",
                        WbsCode: "",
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
    Set(varWbsCode, "");
    Set(varStage, "Em Estimativa");
    Set(varLcStage, "Em Estimativa");
    Set(varCreatedByPm, Coalesce(varCurrentUserName, User().FullName));
    Set(varEstimatorName, "");
    Set(varEstimatorEmail, "");
    Set(varEstStartedIso, ${fxFormatDateTimeIsoExpr("Now()")});
    Set(varProjCreatedIso, varEstStartedIso);
    Set(varDecisionIso, "");
    Set(varOpenBizLabel, "0,0 h úteis (0,0 d úteis)");
    Set(varEstElapsedMin, 0);
    Set(varEstFinishedIso, "");
    Set(varTechValidatedBy, "");
    Set(varDecisionTimestamp, "");
    Set(varDecisionAuthor, "");
    Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));
    Set(varSentSdmDate, "");
    Set(varLcSentSdmAt, "");
    Set(varSentClientDate, "");
    Set(varLcSentClientAt, "");
    Set(varDecisionDate, "");
    Set(varLcDecisionAt, "");
    Set(varDecisionNotes, "");
    Clear(colProjectAttachments);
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
                'Código WBS': "",
                'URL do Board Azure DevOps': "",
                'Metadados Azure DevOps': "",
                'SDM responsável': Trim(varSdmName),
                'Destinatário no cliente': Trim(varClientRecipientName),
                'Criado por': Left(Trim(Coalesce(varCreatedByPm, "")), 195),
                'Responsável pela estimativa': "",
                'E-mail do responsável': "",
                'Início do ciclo atual': varEstStartedIso,
                'Conclusão da estimativa em': "",
                'Tempo de estimativa (min)': 0,
                'Validado tecnicamente por': "",
                'Data e hora da decisão': "",
                'Decisão registrada por': "",
                'Governança comercial': JSON(
                    {
                        Stage: "Em Estimativa",
                        ProposalCode: varProposalCode,
                        WbsCode: "",
                        ValidityDays: Coalesce(varValidityDays, 30),
                        EstimationStartedAt: Text(Today(), "yyyy-mm-dd"),
                        CreatedByPm: Trim(Coalesce(varCreatedByPm, "")),
                        CreatedAtIso: varEstStartedIso,
                        DecisionIso: "",
                        EstStartedIso: varEstStartedIso,
                        EstElapsedMin: 0
                    },
                    JSONFormat.Compact
                ),
                'Configurações da proposta': JSON(
                    {
                        schemaVersion: 3,
                        code: varProposalCode,
                        ProposalCode: varProposalCode,
                        wbsCode: "",
                        WbsCode: "",
                        validityDays: Coalesce(varValidityDays, 30),
                        workHoursPerDay: Coalesce(varWorkHoursDay, 8)
                    },
                    JSONFormat.Compact
                )
            }
        ).Projeto
    );
    Set(varCurrentProjectId, varNewProjId);
    Set(varProjGuidStr, Text(varNewProjId));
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
                                Ordem: Coalesce(_itCl.ItemOrder, 1),
                                'Código do Item': Left(Coalesce(_itCl.ItemCode, ""), 48),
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

    const accessRolesLines = ACCESS_ROLES.map(
        (r) => `            { Code: "${r.Code}", Label: "${r.Label}" }`
    ).join(",\n");

    const nationalHolidaysLines = NATIONAL_HOLIDAYS_SEED.map(
        (h) => `            { DateIso: "${h.DateIso}", Name: "${h.Name}" }`
    ).join(",\n");

    const funnelStagesInitLines = LIFECYCLE_STAGES.map(
        (st, idx) => `                    { StageOrder: ${idx + 1}, Stage: "${st}" }`
    ).join(",\n");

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
        accelItemsLines,
        accessRolesLines,
        nationalHolidaysLines,
        funnelStagesInitLines
    };
}

function fxRecalcDeliveryWeightedPct() {
    return `Set(
    varDeliveryWeightedPct,
    If(
        Coalesce(Sum(colDeliveryReqs, SoldHours), 0) > 0,
        Round(
            Coalesce(Sum(colDeliveryReqs, SoldHours * PctDone), 0) / Sum(colDeliveryReqs, SoldHours),
            1
        ),
        If(
            CountRows(colDeliveryReqs) > 0,
            Round(Coalesce(Average(colDeliveryReqs, PctDone), 0), 1),
            0
        )
    )
);`;
}

function fxRefreshDeliveryWorkspace(projIdExpr = "varSelectedDeliveryProjId") {
    return `Set(varSelectedDeliveryProjId, ${projIdExpr});
If(
    !IsBlank(varSelectedDeliveryProjId),
    IfError(Refresh(Projetos), false);
    IfError(Refresh(Requisitos), false);
    IfError(Refresh('FitGap Items'), false);
    IfError(Refresh('Estimativas de Atividade'), false);
    With(
        {
            _delivProjRows: ForAll(
                Filter(Projetos, Projeto = varSelectedDeliveryProjId) As _dpRow,
                {
                    ProjGuid: _dpRow.Projeto,
                    SafetyRaw: If(!IsBlank(_dpRow.'Coeficiente de segurança (%)'), Value(_dpRow.'Coeficiente de segurança (%)'), 40),
                    NotesRaw: Coalesce(_dpRow.'Notas da execução', "{}")
                }
            )
        },
        With(
            {
                _dpRec: First(Filter(_delivProjRows, !IsBlank(ProjGuid)))
            },
            With(
                {
                    _sPctVal: Coalesce(_dpRec.SafetyRaw, 40),
                    _notesRawStr: Coalesce(_dpRec.NotesRaw, "{}"),
                    _derivedSum: Coalesce(Sum(Filter(colActivityDefs, Kind = "DERIVED"), Coeff), 1.45)
                },
                With(
                    {
                        _sMult: 1 + If(Abs(_sPctVal) > 1, _sPctVal / 100, _sPctVal),
                        _sortedDelivReqs: Sort(
                            Sort(
                                ForAll(
                                    Filter(Requisitos, Projeto.Projeto = varSelectedDeliveryProjId) As _drq,
                                    {
                                        ReqGuid: _drq.Requisito,
                                        RawCode: Trim(Coalesce(_drq.'Código RQ', "")),
                                        ReqTitleTxt: Coalesce(_drq.Título, _drq.Descrição, "Requisito"),
                                        RawOrd: If(!IsBlank(_drq.Ordem), Value(_drq.Ordem), 999999),
                                        PctDoneVal: Min(100, Max(0, If(!IsBlank(_drq.'Percentual concluído'), Value(_drq.'Percentual concluído'), 0))),
                                        DelivStatusTxt: If(!IsBlank(Trim(Coalesce(_drq.'Status da entrega', ""))), Trim(_drq.'Status da entrega'), "Pendente"),
                                        DelivOwnerTxt: Trim(Coalesce(_drq.'Responsável pela entrega', ""))
                                    }
                                ),
                                RawCode,
                                SortOrder.Ascending
                            ),
                            RawOrd,
                            SortOrder.Ascending
                        )
                    },
                    If(
                        CountRows(_sortedDelivReqs) > 0,
                        ClearCollect(
                            colDeliveryReqs,
                            ForAll(
                                Sequence(CountRows(_sortedDelivReqs)) As _drSeq,
                                With(
                                    {
                                        _drItem: Index(_sortedDelivReqs, _drSeq.Value)
                                    },
                                    With(
                                        {
                                            _rqFis: ForAll(
                                                Filter('FitGap Items', Requisito.Requisito = _drItem.ReqGuid) As _dfi,
                                                {
                                                    CatTxt: Coalesce(_dfi.Categoria, "Desenvolvimento"),
                                                    CompTxt: Coalesce(_dfi.Complexidade, "Média"),
                                                    MeasOptVal: If(!IsBlank(_dfi.'Horas otimistas medidas'), Value(_dfi.'Horas otimistas medidas'), 0),
                                                    HasMeasOpt: !IsBlank(_dfi.'Horas otimistas medidas') && Value(_dfi.'Horas otimistas medidas') > 0,
                                                    MeasPessVal: If(!IsBlank(_dfi.'Horas pessimistas medidas'), Value(_dfi.'Horas pessimistas medidas'), 0),
                                                    HasMeasPess: !IsBlank(_dfi.'Horas pessimistas medidas') && Value(_dfi.'Horas pessimistas medidas') > 0
                                                }
                                            ),
                                            _rqEsts: ForAll(
                                                Filter('Estimativas de Atividade', Requisito.Requisito = _drItem.ReqGuid) As _dea,
                                                {
                                                    EffHrs: If(
                                                        !IsBlank(_dea.'Horas ajustadas'),
                                                        Value(_dea.'Horas ajustadas'),
                                                        !IsBlank(_dea.'Esforço provável (h)'),
                                                        Value(_dea.'Esforço provável (h)'),
                                                        0
                                                    )
                                                }
                                            )
                                        },
                                        With(
                                            {
                                                _itemsSoldHrs: Coalesce(
                                                    Sum(
                                                        ForAll(
                                                            _rqFis As _itRow,
                                                            With(
                                                                {
                                                                    _rtMatch: Coalesce(
                                                                        LookUp(
                                                                            colEffectiveRates,
                                                                            Lower(Trim(Category)) = Lower(Trim(_itRow.CatTxt)) &&
                                                                            Lower(Trim(Complexity)) = Lower(Trim(_itRow.CompTxt))
                                                                        ),
                                                                        LookUp(
                                                                            colEffectiveRates,
                                                                            Lower(Trim(Category)) = Lower(Trim(_itRow.CatTxt))
                                                                        ),
                                                                        First(colEffectiveRates)
                                                                    ),
                                                                    _catLow: Lower(Trim(_itRow.CatTxt))
                                                                },
                                                                With(
                                                                    {
                                                                        _stdO: Coalesce(_rtMatch.Opt, 0),
                                                                        _stdP: Coalesce(_rtMatch.Pess, 0),
                                                                        _isInst: _catLow = "instalação / manutenção" || _catLow = "instalacao / manutencao" || _catLow = "instalação" || _catLow = "instalacao"
                                                                    },
                                                                    With(
                                                                        {
                                                                            _effO: If(_itRow.HasMeasOpt, (_stdO + _itRow.MeasOptVal) / 2, _stdO),
                                                                            _effP: If(_itRow.HasMeasPess, (_stdP + _itRow.MeasPessVal) / 2, _stdP)
                                                                        },
                                                                        {
                                                                            SoldItHrs: ((_effO + _effP) / 2) * If(_isInst, 1, 1 + _derivedSum) * _sMult
                                                                        }
                                                                    )
                                                                )
                                                            )
                                                        ),
                                                        SoldItHrs
                                                    ),
                                                    0
                                                ),
                                                _estsSoldHrs: Coalesce(Sum(_rqEsts, EffHrs), 0) * _sMult
                                            },
                                            {
                                                ReqId: _drItem.ReqGuid,
                                                Order: _drSeq.Value,
                                                ReqCode: "RQ-" & Text(_drSeq.Value),
                                                ReqTitle: _drItem.ReqTitleTxt,
                                                SoldHours: Round(If(_itemsSoldHrs > 0, _itemsSoldHrs, _estsSoldHrs), 1),
                                                PctDone: Round(_drItem.PctDoneVal, 1),
                                                DeliveryStatus: _drItem.DelivStatusTxt,
                                                DeliveryOwner: _drItem.DelivOwnerTxt
                                            }
                                        )
                                    )
                                )
                            )
                        ),
                        Clear(colDeliveryReqs)
                    );
                    With(
                        {
                            _notesJson: IfError(
                                ParseJSON(If(IsBlank(Trim(_notesRawStr)), "{}", _notesRawStr)),
                                ParseJSON("{}")
                            )
                        },
                        Set(
                            varDelivRisksText,
                            Coalesce(
                                IfError(Text(_notesJson.risks), Blank()),
                                IfError(Text(_notesJson.Risks), Blank()),
                                ""
                            )
                        );
                        Set(
                            varDelivDecisionsText,
                            Coalesce(
                                IfError(Text(_notesJson.decisions), Blank()),
                                IfError(Text(_notesJson.Decisions), Blank()),
                                ""
                            )
                        );
                        Clear(colDeliveryActionPlan);
                        If(
                            IfError(CountRows(Table(_notesJson.actions)), 0) > 0,
                            ClearCollect(
                                colDeliveryActionPlan,
                                ForAll(
                                    FirstN(Table(_notesJson.actions), 30) As _apRow,
                                    {
                                        ActionId: Coalesce(
                                            IfError(Text(_apRow.Value.id), Blank()),
                                            IfError(Text(_apRow.Value.ActionId), Blank()),
                                            "ACT-" & ${fxFormatCompactTimeIdExpr("Now()")} & "-" & Left(Coalesce(IfError(Text(_apRow.Value.item), Blank()), IfError(Text(_apRow.Value.ItemText), Blank()), "1"), 8)
                                        ),
                                        ItemText: Coalesce(
                                            IfError(Text(_apRow.Value.item), Blank()),
                                            IfError(Text(_apRow.Value.ItemText), Blank()),
                                            ""
                                        ),
                                        OwnerName: Coalesce(
                                            IfError(Text(_apRow.Value.owner), Blank()),
                                            IfError(Text(_apRow.Value.OwnerName), Blank()),
                                            ""
                                        ),
                                        DueDateText: Coalesce(
                                            IfError(Text(_apRow.Value.dueDate), Blank()),
                                            IfError(Text(_apRow.Value.DueDateText), Blank()),
                                            ""
                                        ),
                                        StatusText: Coalesce(
                                            IfError(Text(_apRow.Value.status), Blank()),
                                            IfError(Text(_apRow.Value.StatusText), Blank()),
                                            "Aberto"
                                        )
                                    }
                                )
                            ),
                            IfError(CountRows(Table(_notesJson.Actions)), 0) > 0,
                            ClearCollect(
                                colDeliveryActionPlan,
                                ForAll(
                                    FirstN(Table(_notesJson.Actions), 30) As _apRow2,
                                    {
                                        ActionId: Coalesce(
                                            IfError(Text(_apRow2.Value.id), Blank()),
                                            IfError(Text(_apRow2.Value.ActionId), Blank()),
                                            "ACT-" & ${fxFormatCompactTimeIdExpr("Now()")} & "-" & Left(Coalesce(IfError(Text(_apRow2.Value.item), Blank()), IfError(Text(_apRow2.Value.ItemText), Blank()), "1"), 8)
                                        ),
                                        ItemText: Coalesce(
                                            IfError(Text(_apRow2.Value.item), Blank()),
                                            IfError(Text(_apRow2.Value.ItemText), Blank()),
                                            ""
                                        ),
                                        OwnerName: Coalesce(
                                            IfError(Text(_apRow2.Value.owner), Blank()),
                                            IfError(Text(_apRow2.Value.OwnerName), Blank()),
                                            ""
                                        ),
                                        DueDateText: Coalesce(
                                            IfError(Text(_apRow2.Value.dueDate), Blank()),
                                            IfError(Text(_apRow2.Value.DueDateText), Blank()),
                                            ""
                                        ),
                                        StatusText: Coalesce(
                                            IfError(Text(_apRow2.Value.status), Blank()),
                                            IfError(Text(_apRow2.Value.StatusText), Blank()),
                                            "Aberto"
                                        )
                                    }
                                )
                            )
                        )
                    )
                )
            )
        )
    );
    ${indentLines(stripSemi(fxRecalcDeliveryWeightedPct()), 4)},
    Clear(colDeliveryReqs);
    Clear(colDeliveryActionPlan);
    Set(varDelivRisksText, "");
    Set(varDelivDecisionsText, "");
    Set(varDeliveryWeightedPct, 0)
);`;
}

function fxRefreshCapacityAndKpis() {
    return `IfError(Refresh('Usuários FitGap'), false);
IfError(Refresh('Alocações Nominais'), false);
IfError(Refresh('Férias e Ausências'), false);
IfError(Refresh(Projetos), false);
IfError(Refresh(Feriados), false);
IfError(Refresh('Notificações FitGap'), false);
If(
    IsEmpty(colPortfolioLive),
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4).trimStart()}
);
ClearCollect(
    colTeamUsersCapacity,
    Sort(
        ForAll(
            Filter('Usuários FitGap', !IsBlank('Usuário FitGap') && Coalesce(Ativo, "Sim") <> "Não") As _uCap,
            With(
                {
                    _uTierClean: Upper(Trim(Coalesce(_uCap.'Nível / Cargo', ""))),
                    _uRolesClean: Upper(Trim(Coalesce(_uCap.'Perfis de acesso', "ANALISTA")))
                },
                {
                    UserId: _uCap.'Usuário FitGap',
                    UserName: Coalesce(_uCap.'Nome completo', ""),
                    UserEmail: Lower(Trim(Coalesce(_uCap.'E-mail', ""))),
                    Tier: _uTierClean,
                    Roles: _uRolesClean,
                    BaseCapPct: If(
                        !IsBlank(_uCap.'Capacidade base (%)'),
                        Value(_uCap.'Capacidade base (%)'),
                        _uTierClean = "SDM" || _uRolesClean = "SDM" || _uTierClean = "ADMIN" || _uRolesClean = "ADMIN",
                        0,
                        100
                    ),
                    Active: Coalesce(_uCap.Ativo, "Sim")
                }
            )
        ),
        UserName,
        SortOrder.Ascending
    )
);
With(
    {
        _goProjsScalar: ForAll(
            Filter(
                Projetos,
                !IsBlank(Projeto) &&
                (
                    Trim(Coalesce('Etapa comercial', "")) = "Go" ||
                    (!IsBlank(Trim(Coalesce('Status da execução', ""))) && Trim(Coalesce('Status da execução', "")) <> "Não Iniciado")
                )
            ) As _gp,
            {
                ProjGuid: _gp.Projeto,
                PropCode: If(!IsBlank(Trim(Coalesce(_gp.'Código da proposta', ""))), Trim(_gp.'Código da proposta'), "S/C"),
                WbsTxt: With(
                    {
                        _gpGovW: IfError(ParseJSON(If(IsBlank(Trim(Coalesce(_gp.'Governança comercial', ""))), "{}", _gp.'Governança comercial')), ParseJSON("{}"))
                    },
                    Trim(
                        Coalesce(
                            If(!IsBlank(Trim(Coalesce(_gp.'Código WBS', ""))), Trim(_gp.'Código WBS'), Blank()),
                            IfError(Text(_gpGovW.WbsCode), Blank()),
                            IfError(Text(_gpGovW.wbsCode), Blank()),
                            ""
                        )
                    )
                ),
                ProjTitle: Coalesce(_gp.'Nome do projeto', "(Sem nome)"),
                CliName: Coalesce(_gp.Cliente, "-"),
                SdmOwner: If(!IsBlank(Trim(Coalesce(_gp.'SDM responsável', ""))), Trim(_gp.'SDM responsável'), "-"),
                StageTxt: Trim(Coalesce(_gp.'Etapa comercial', "")),
                ExecStatusTxt: If(
                    !IsBlank(Trim(Coalesce(_gp.'Status da execução', ""))),
                    Trim(_gp.'Status da execução'),
                    "Aguardando Kickoff"
                ),
                ExecRagTxt: If(
                    !IsBlank(Trim(Coalesce(_gp.'Farol da execução', ""))),
                    Trim(_gp.'Farol da execução'),
                    "Verde"
                ),
                ExecStartDt: If(
                    !IsBlank(_gp.'Início da execução'),
                    Date(Year(_gp.'Início da execução'), Month(_gp.'Início da execução'), Day(_gp.'Início da execução')),
                    !IsBlank(_gp.'Data de início'),
                    Date(Year(_gp.'Data de início'), Month(_gp.'Data de início'), Day(_gp.'Data de início')),
                    Today()
                ),
                ExecEndDt: If(
                    !IsBlank(_gp.'Término da execução'),
                    Date(Year(_gp.'Término da execução'), Month(_gp.'Término da execução'), Day(_gp.'Término da execução')),
                    !IsBlank(_gp.'Início da execução'),
                    DateAdd(Date(Year(_gp.'Início da execução'), Month(_gp.'Início da execução'), Day(_gp.'Início da execução')), 30, TimeUnit.Days),
                    DateAdd(Today(), 30, TimeUnit.Days)
                ),
                ExecPctVal: If(!IsBlank(_gp.'Percentual de execução'), Round(Value(_gp.'Percentual de execução'), 1), 0),
                AdoBoardUrl: Trim(Coalesce(_gp.'URL do Board Azure DevOps', "")),
                AdoSyncSummary: With(
                    {
                        _adoMeta: Trim(Coalesce(_gp.'Metadados Azure DevOps', ""))
                    },
                    With(
                        {
                            _idx: If(IsBlank(_adoMeta), 0, Find("""summary"":""", _adoMeta))
                        },
                        Coalesce(
                            If(
                                !IsBlank(_idx) && _idx > 0,
                                With(
                                    {
                                        _st: _idx + 11,
                                        _en: Find("""", _adoMeta, _idx + 11)
                                    },
                                    If(!IsBlank(_en) && _en > _st, Mid(_adoMeta, _st, _en - _st), Blank())
                                ),
                                Blank()
                            ),
                            If(!IsBlank(Trim(Coalesce(_gp.'URL do Board Azure DevOps', ""))), "Board sincronizado no Azure DevOps", "Ainda não sincronizado com o Azure DevOps")
                        )
                    )
                ),
                AdoSavedMode: With(
                    {
                        _adoMeta: Trim(Coalesce(_gp.'Metadados Azure DevOps', ""))
                    },
                    With(
                        {
                            _idx: If(IsBlank(_adoMeta), 0, Find("""mode"":""", _adoMeta))
                        },
                        If(
                            !IsBlank(_idx) && _idx > 0,
                            With(
                                {
                                    _st: _idx + 8,
                                    _en: Find("""", _adoMeta, _idx + 8)
                                },
                                If(!IsBlank(_en) && _en > _st, Mid(_adoMeta, _st, _en - _st), "")
                            ),
                            ""
                        )
                    )
                ),
                AdoSavedTarget: With(
                    {
                        _adoMeta: Trim(Coalesce(_gp.'Metadados Azure DevOps', ""))
                    },
                    With(
                        {
                            _idx: If(IsBlank(_adoMeta), 0, Find("""targetProject"":""", _adoMeta))
                        },
                        If(
                            !IsBlank(_idx) && _idx > 0,
                            With(
                                {
                                    _st: _idx + 17,
                                    _en: Find("""", _adoMeta, _idx + 17)
                                },
                                If(!IsBlank(_en) && _en > _st, Mid(_adoMeta, _st, _en - _st), "")
                            ),
                            ""
                        )
                    )
                )
            }
        )
    },
    With(
        {
            _rawActiveAllocs: Filter(
                ForAll(
                    Filter('Alocações Nominais', !IsBlank('Alocação Nominal')) As _al,
                    With(
                        {
                            _alProjId: If(!IsBlank(_al.Projeto), _al.Projeto.Projeto, ${BLANK_GUID_FX}),
                            _alUserId: If(!IsBlank(_al.Funcionário), _al.Funcionário.'Usuário FitGap', ${BLANK_GUID_FX}),
                            _alStart: If(
                                !IsBlank(_al.'Data de início'),
                                Date(Year(_al.'Data de início'), Month(_al.'Data de início'), Day(_al.'Data de início')),
                                Today()
                            )
                        },
                        With(
                            {
                                _gpMatch: LookUp(_goProjsScalar, ProjGuid = _alProjId),
                                _uMatch: LookUp(colTeamUsersCapacity, UserId = _alUserId),
                                _alEndRaw: If(
                                    !IsBlank(_al.'Data de término'),
                                    Date(Year(_al.'Data de término'), Month(_al.'Data de término'), Day(_al.'Data de término')),
                                    _alStart
                                )
                            },
                            {
                                AllocId: _al.'Alocação Nominal',
                                ProjectId: _alProjId,
                                IsActiveGoProject: !IsBlank(_gpMatch),
                                ProjectCode: If(!IsBlank(_gpMatch), _gpMatch.PropCode, "S/C"),
                                WbsCode: If(!IsBlank(_gpMatch), _gpMatch.WbsTxt, ""),
                                ProjectName: If(!IsBlank(_gpMatch), _gpMatch.ProjTitle, ""),
                                ClientName: If(!IsBlank(_gpMatch), _gpMatch.CliName, ""),
                                UserId: _alUserId,
                                UserEmail: Lower(
                                    Trim(
                                        Coalesce(
                                            If(!IsBlank(Trim(_al.'E-mail do profissional')), _al.'E-mail do profissional', Blank()),
                                            If(!IsBlank(_uMatch), _uMatch.UserEmail, Blank()),
                                            ""
                                        )
                                    )
                                ),
                                UserName: Coalesce(
                                    If(!IsBlank(Trim(_al.'Nome do profissional')), Trim(_al.'Nome do profissional'), Blank()),
                                    If(!IsBlank(_uMatch), _uMatch.UserName, Blank()),
                                    "Profissional"
                                ),
                                CargoSigla: Upper(
                                    Trim(
                                        Coalesce(
                                            If(!IsBlank(Trim(_al.'Cargo / Nível')), _al.'Cargo / Nível', Blank()),
                                            If(!IsBlank(_uMatch), _uMatch.Tier, Blank()),
                                            ""
                                        )
                                    )
                                ),
                                RoleInProject: Coalesce(_al.'Papel no projeto', ""),
                                StartDate: _alStart,
                                EndDate: If(_alEndRaw < _alStart, _alStart, _alEndRaw),
                                AllocPct: If(!IsBlank(_al.'Percentual de alocação (%)'), Value(_al.'Percentual de alocação (%)'), 100),
                                PlannedHrs: If(!IsBlank(_al.'Horas planejadas'), Value(_al.'Horas planejadas'), 0),
                                Notes: Coalesce(_al.Observações, "")
                            }
                        )
                    )
                ),
                IsActiveGoProject
            )
        },
        ClearCollect(
            colNominalAllocations,
            ForAll(
                _rawActiveAllocs As _naClean,
                {
                    AllocId: _naClean.AllocId,
                    ProjectId: _naClean.ProjectId,
                    ProjectCode: _naClean.ProjectCode,
                    WbsCode: _naClean.WbsCode,
                    ProjectName: _naClean.ProjectName,
                    ClientName: _naClean.ClientName,
                    UserId: _naClean.UserId,
                    UserEmail: _naClean.UserEmail,
                    UserName: _naClean.UserName,
                    CargoSigla: _naClean.CargoSigla,
                    RoleInProject: _naClean.RoleInProject,
                    StartDate: _naClean.StartDate,
                    EndDate: _naClean.EndDate,
                    AllocPct: _naClean.AllocPct,
                    PlannedHrs: _naClean.PlannedHrs,
                    Notes: _naClean.Notes
                }
            )
        )
    );
    ClearCollect(
        colGoProjectsDelivery,
        Sort(
            ForAll(
                _goProjsScalar As _gpr,
                With(
                    {
                        _portMatch: LookUp(colPortfolioLive, ProjectId = _gpr.ProjGuid),
                        _alCnt: CountRows(Filter(colNominalAllocations, ProjectId = _gpr.ProjGuid))
                    },
                    {
                        ProjectId: _gpr.ProjGuid,
                        ProposalCode: _gpr.PropCode,
                        WbsCode: _gpr.WbsTxt,
                        ProjectName: _gpr.ProjTitle,
                        ClientName: _gpr.CliName,
                        SdmName: _gpr.SdmOwner,
                        ExecStatus: _gpr.ExecStatusTxt,
                        ExecRag: _gpr.ExecRagTxt,
                        ExecStartDate: _gpr.ExecStartDt,
                        ExecEndDate: _gpr.ExecEndDt,
                        ExecWeightedPct: _gpr.ExecPctVal,
                        AdoBoardUrl: _gpr.AdoBoardUrl,
                        AdoSyncSummary: _gpr.AdoSyncSummary,
                        AdoSavedMode: _gpr.AdoSavedMode,
                        AdoSavedTarget: _gpr.AdoSavedTarget,
                        SoldHoursTotal: If(!IsBlank(_portMatch), Round(Coalesce(_portMatch.AverageHours, 0), 1), 0),
                        AllocCount: _alCnt
                    }
                )
            ),
            ProposalCode,
            SortOrder.Descending
        )
    )
);
ClearCollect(
    colTeamVacations,
    Sort(
        ForAll(
            Filter('Férias e Ausências', !IsBlank('Férias e Ausência')) As _vc,
            With(
                {
                    _vcUserId: If(!IsBlank(_vc.Funcionário), _vc.Funcionário.'Usuário FitGap', ${BLANK_GUID_FX}),
                    _vcStart: If(
                        !IsBlank(_vc.'Data de início'),
                        Date(Year(_vc.'Data de início'), Month(_vc.'Data de início'), Day(_vc.'Data de início')),
                        Today()
                    )
                },
                With(
                    {
                        _vcUserMatch: LookUp(colTeamUsersCapacity, UserId = _vcUserId),
                        _vcEndRaw: If(
                            !IsBlank(_vc.'Data de término'),
                            Date(Year(_vc.'Data de término'), Month(_vc.'Data de término'), Day(_vc.'Data de término')),
                            _vcStart
                        )
                    },
                    {
                        VacId: _vc.'Férias e Ausência',
                        UserId: _vcUserId,
                        UserEmail: Lower(
                            Trim(
                                Coalesce(
                                    If(!IsBlank(Trim(_vc.'E-mail do profissional')), _vc.'E-mail do profissional', Blank()),
                                    If(!IsBlank(_vcUserMatch), _vcUserMatch.UserEmail, Blank()),
                                    ""
                                )
                            )
                        ),
                        UserName: Coalesce(
                            If(!IsBlank(Trim(_vc.'Nome do profissional')), Trim(_vc.'Nome do profissional'), Blank()),
                            If(!IsBlank(_vcUserMatch), _vcUserMatch.UserName, Blank()),
                            "Profissional"
                        ),
                        AbsenceType: If(!IsBlank(Trim(Coalesce(_vc.'Tipo de ausência', ""))), Trim(_vc.'Tipo de ausência'), "Férias"),
                        StartDate: _vcStart,
                        EndDate: If(_vcEndRaw < _vcStart, _vcStart, _vcEndRaw),
                        Notes: Coalesce(_vc.Observação, "")
                    }
                )
            )
        ),
        StartDate,
        SortOrder.Ascending
    )
);
Set(varCapRefYear, If(Coalesce(varCapRefYear, 0) < 2020, Year(Today()), varCapRefYear));
Set(varCapRefMonth, If(Coalesce(varCapRefMonth, 0) < 1 || Coalesce(varCapRefMonth, 0) > 12, Month(Today()), varCapRefMonth));
With(
    {
        _mStart: Date(varCapRefYear, varCapRefMonth, 1),
        _mEnd: DateAdd(DateAdd(Date(varCapRefYear, varCapRefMonth, 1), 1, TimeUnit.Months), -1, TimeUnit.Days),
        _globHolIsos: ForAll(
            Filter(Feriados, IsBlank('Projeto (vazio = global)') && !IsBlank('Data do feriado')) As _gh,
            {
                HolIso: Text(_gh.'Data do feriado', "yyyy-mm-dd")
            }
        )
    },
    With(
        {
            _mTotalDays: Max(1, DateDiff(_mStart, _mEnd, TimeUnit.Days) + 1)
        },
        With(
            {
                _monthDays: ForAll(
                    Sequence(_mTotalDays, 1, 1) As _dSeq,
                    With(
                        {
                            _cDate: DateAdd(_mStart, _dSeq.Value - 1, TimeUnit.Days)
                        },
                        With(
                            {
                                _cIso: Text(_cDate, "yyyy-mm-dd")
                            },
                            {
                                DayNum: _dSeq.Value,
                                CalDate: _cDate,
                                WeekSlot: If(_dSeq.Value <= 7, 1, _dSeq.Value <= 14, 2, _dSeq.Value <= 21, 3, _dSeq.Value <= 28, 4, 5),
                                IsBiz: Weekday(_cDate, StartOfWeek.Monday) <= 5 &&
                                    IsBlank(LookUp(colNationalHolidaysSeed, DateIso = _cIso)) &&
                                    IsBlank(LookUp(_globHolIsos, HolIso = _cIso))
                            }
                        )
                    )
                )
            },
            ClearCollect(
                colCapacityMonthlyGrid,
                ForAll(
                    Filter(colTeamUsersCapacity, Active = "Sim" && BaseCapPct > 0) As _capU,
                    With(
                        {
                            _uMailNorm: Lower(Trim(_capU.UserEmail)),
                            _uBaseFrac: _capU.BaseCapPct / 100
                        },
                        With(
                            {
                                _uVacs: Filter(
                                    colTeamVacations,
                                    !IsBlank(_uMailNorm) && Lower(Trim(UserEmail)) = _uMailNorm
                                ),
                                _uAllocsInMonth: Filter(
                                    colNominalAllocations,
                                    !IsBlank(_uMailNorm) &&
                                    Lower(Trim(UserEmail)) = _uMailNorm &&
                                    StartDate <= _mEnd &&
                                    EndDate >= _mStart
                                )
                            },
                            With(
                                {
                                    _uDayCalc: ForAll(
                                        _monthDays As _md,
                                        With(
                                            {
                                                _hasVac: _md.IsBiz && !IsBlank(
                                                    LookUp(_uVacs, _md.CalDate >= StartDate && _md.CalDate <= EndDate)
                                                ),
                                                _dayPctSum: Coalesce(
                                                    Sum(
                                                        Filter(_uAllocsInMonth, _md.CalDate >= StartDate && _md.CalDate <= EndDate),
                                                        AllocPct
                                                    ),
                                                    0
                                                )
                                            },
                                            {
                                                WeekSlot: _md.WeekSlot,
                                                GrossBiz: If(_md.IsBiz, 1, 0),
                                                VacBiz: If(_hasVac, 1, 0),
                                                NetAvailDayHrs: If(_md.IsBiz && !_hasVac, 8 * _uBaseFrac, 0),
                                                AllocDayHrs: If(_md.IsBiz && !_hasVac, 8 * (_dayPctSum / 100), 0),
                                                IsDailyOver: _md.IsBiz && !_hasVac && (8 * (_dayPctSum / 100)) > 8.01
                                            }
                                        )
                                    )
                                },
                                With(
                                    {
                                        _grossBizD: Coalesce(Sum(_uDayCalc, GrossBiz), 0),
                                        _vacBizD: Coalesce(Sum(_uDayCalc, VacBiz), 0),
                                        _allocHrsTot: Round(Coalesce(Sum(_uDayCalc, AllocDayHrs), 0), 1),
                                        _hasConflict: CountRows(Filter(_uDayCalc, IsDailyOver)) > 0,
                                        _w1Net: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 1), NetAvailDayHrs), 0),
                                        _w1Alloc: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 1), AllocDayHrs), 0),
                                        _w2Net: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 2), NetAvailDayHrs), 0),
                                        _w2Alloc: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 2), AllocDayHrs), 0),
                                        _w3Net: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 3), NetAvailDayHrs), 0),
                                        _w3Alloc: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 3), AllocDayHrs), 0),
                                        _w4Net: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 4), NetAvailDayHrs), 0),
                                        _w4Alloc: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 4), AllocDayHrs), 0),
                                        _w5Net: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 5), NetAvailDayHrs), 0),
                                        _w5Alloc: Coalesce(Sum(Filter(_uDayCalc, WeekSlot = 5), AllocDayHrs), 0)
                                    },
                                    With(
                                        {
                                            _netBizDays: Max(0, _grossBizD - _vacBizD)
                                        },
                                        With(
                                            {
                                                _netAvailH: Round(_netBizDays * 8 * _uBaseFrac, 1)
                                            },
                                            With(
                                                {
                                                    _freeH: Round(Max(0, _netAvailH - _allocHrsTot), 1),
                                                    _utilPct: If(
                                                        _netAvailH > 0,
                                                        Round((_allocHrsTot / _netAvailH) * 100, 0),
                                                        If(_allocHrsTot > 0, 999, 0)
                                                    )
                                                },
                                                {
                                                    UserId: _capU.UserId,
                                                    UserName: _capU.UserName,
                                                    UserEmail: _capU.UserEmail,
                                                    Tier: _capU.Tier,
                                                    BaseCapPct: _capU.BaseCapPct,
                                                    GrossBizDays: _grossBizD,
                                                    VacDaysInMonth: _vacBizD,
                                                    NetAvailHrs: _netAvailH,
                                                    AllocHrs: _allocHrsTot,
                                                    FreeHrs: _freeH,
                                                    UtilPct: _utilPct,
                                                    StatusBadge: If(
                                                        _utilPct > 100 || _hasConflict,
                                                        "Sobrecarga",
                                                        _utilPct >= 70,
                                                        "Saudável",
                                                        _utilPct > 0,
                                                        "Parcial",
                                                        "Disponível"
                                                    ),
                                                    HasDailyConflict: _hasConflict,
                                                    S1Pct: If(_w1Net > 0, Round((_w1Alloc / _w1Net) * 100, 0), If(_w1Alloc > 0, 999, 0)),
                                                    S2Pct: If(_w2Net > 0, Round((_w2Alloc / _w2Net) * 100, 0), If(_w2Alloc > 0, 999, 0)),
                                                    S3Pct: If(_w3Net > 0, Round((_w3Alloc / _w3Net) * 100, 0), If(_w3Alloc > 0, 999, 0)),
                                                    S4Pct: If(_w4Net > 0, Round((_w4Alloc / _w4Net) * 100, 0), If(_w4Alloc > 0, 999, 0)),
                                                    S5Pct: If(_w5Net > 0, Round((_w5Alloc / _w5Net) * 100, 0), If(_w5Alloc > 0, 999, 0)),
                                                    S1HasVac: CountRows(Filter(_uDayCalc, WeekSlot = 1 && VacBiz > 0)) > 0,
                                                    S2HasVac: CountRows(Filter(_uDayCalc, WeekSlot = 2 && VacBiz > 0)) > 0,
                                                    S3HasVac: CountRows(Filter(_uDayCalc, WeekSlot = 3 && VacBiz > 0)) > 0,
                                                    S4HasVac: CountRows(Filter(_uDayCalc, WeekSlot = 4 && VacBiz > 0)) > 0,
                                                    S5HasVac: CountRows(Filter(_uDayCalc, WeekSlot = 5 && VacBiz > 0)) > 0,
                                                    ProjectsSummary: Concat(
                                                        _uAllocsInMonth,
                                                        ProjectCode & If(!IsBlank(Trim(WbsCode)), " [WBS: " & Trim(WbsCode) & "]", "") & " (" & Text(Round(AllocPct, 0)) & "%)",
                                                        ", "
                                                    ),
                                                    ReleaseDateLabel: If(
                                                        CountRows(_uAllocsInMonth) > 0,
                                                        Text(
                                                            First(Sort(_uAllocsInMonth, EndDate, SortOrder.Descending)).EndDate,
                                                            "dd/mm/yyyy"
                                                        ),
                                                        "Livre"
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
            )
        )
    )
);
With(
    {
        _regNotifMap: ForAll(
            Filter(
                'Notificações FitGap',
                !IsBlank(Projeto) &&
                (
                    ("REGRESSAO" in Upper(Coalesce(Evento, ""))) ||
                    ("devolvido" in Lower(Coalesce(Mensagem, "")))
                )
            ) As _rnRow,
            {
                RegProjIdTxt: Text(_rnRow.Projeto.Projeto)
            }
        )
    },
    With(
        {
            _rawKpiRows: Filter(
                ForAll(
                    Filter(colTeamUsersCapacity, Active = "Sim") As _kpiU,
                    With(
                        {
                            _kMail: Lower(Trim(_kpiU.UserEmail)),
                            _kName: Lower(Trim(_kpiU.UserName))
                        },
                        With(
                            {
                                _uBudgets: Filter(
                                    colPortfolioLive,
                                    (!IsBlank(_kMail) && Lower(Trim(EstimatorEmail)) = _kMail) ||
                                    (IsBlank(Trim(EstimatorEmail)) && !IsBlank(_kName) && Lower(Trim(EstimatorName)) = _kName)
                                )
                            },
                            With(
                                {
                                    _actCnt: CountRows(Filter(_uBudgets, Stage = "Em Estimativa")),
                                    _delivBudgets: Filter(
                                        _uBudgets,
                                        Stage in ["Em Validação Técnica", "Em Revisão SDM", "Enviada ao Cliente", "Go", "No-Go"]
                                    ),
                                    _totHrs: Round(Coalesce(Sum(_uBudgets, AverageHours), 0), 1),
                                    _goCnt: CountRows(Filter(_uBudgets, Stage = "Go")),
                                    _noGoCnt: CountRows(Filter(_uBudgets, Stage = "No-Go")),
                                    _bizMinRows: ForAll(
                                        _uBudgets As _bmRow,
                                        {
                                            EffMin: If(
                                                _bmRow.EstElapsedMin > 0,
                                                _bmRow.EstElapsedMin,
                                                Coalesce(_bmRow.OpenBizMinutes, 0)
                                            )
                                        }
                                    )
                                },
                                With(
                                    {
                                        _delivCnt: CountRows(_delivBudgets),
                                        _avgMin: If(
                                            CountRows(_bizMinRows) > 0,
                                            Round(Coalesce(Average(_bizMinRows, EffMin), 0), 1),
                                            0
                                        ),
                                        _delivFlags: ForAll(
                                            _delivBudgets As _dbRow,
                                            {
                                                HasReg: !IsBlank(
                                                    LookUp(_regNotifMap, RegProjIdTxt = Text(_dbRow.ProjectId))
                                                ) ||
                                                ("regressao" in Lower(Coalesce(_dbRow.DecisionNotes, ""))) ||
                                                ("devolvido" in Lower(Coalesce(_dbRow.DecisionNotes, "")))
                                            }
                                        )
                                    },
                                    {
                                        IncludeRow: ("ANALISTA" in _kpiU.Roles) ||
                                            (_kpiU.Tier in ["AD02", "AD03", "AD04", "AD05"]) ||
                                            CountRows(_uBudgets) >= 1,
                                        UserEmail: _kpiU.UserEmail,
                                        UserName: _kpiU.UserName,
                                        Tier: _kpiU.Tier,
                                        ActiveInEstCount: _actCnt,
                                        DeliveredCount: _delivCnt,
                                        TotalQuotedHrs: _totHrs,
                                        AvgEstBizMin: _avgMin,
                                        AvgEstBizLabel: ${indentLines(fxFormatOpenBusinessMinutesExpr("_avgMin", "false"), 40).trimStart()},
                                        FirstTimeRightPct: If(
                                            _delivCnt > 0,
                                            Round((CountRows(Filter(_delivFlags, !HasReg)) / _delivCnt) * 100, 0),
                                            100
                                        ),
                                        GoCount: _goCnt,
                                        NoGoCount: _noGoCnt,
                                        WinRatePct: If(
                                            _goCnt + _noGoCnt > 0,
                                            Round((_goCnt / (_goCnt + _noGoCnt)) * 100, 0),
                                            0
                                        )
                                    }
                                )
                            )
                        )
                    )
                ),
                IncludeRow
            )
        },
        ClearCollect(
            colAnalystKpisGrid,
            ForAll(
                _rawKpiRows As _kr,
                {
                    UserEmail: _kr.UserEmail,
                    UserName: _kr.UserName,
                    Tier: _kr.Tier,
                    ActiveInEstCount: _kr.ActiveInEstCount,
                    DeliveredCount: _kr.DeliveredCount,
                    TotalQuotedHrs: _kr.TotalQuotedHrs,
                    AvgEstBizMin: _kr.AvgEstBizMin,
                    AvgEstBizLabel: _kr.AvgEstBizLabel,
                    FirstTimeRightPct: _kr.FirstTimeRightPct,
                    GoCount: _kr.GoCount,
                    NoGoCount: _kr.NoGoCount,
                    WinRatePct: _kr.WinRatePct
                }
            )
        )
    )
);`;
}

function fxInitialPortfolioAutoSync() {
    return `If(
    !varInitialDataverseSyncDone,
    Set(varInitialDataverseSyncDone, true);
    ${indentLines(stripSemi(fxEnsureMasterDataInTenant()), 4)};
    ${indentLines(stripSemi(fxRefreshUsersAndParams()), 4)};
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(stripSemi(fxBuildPortfolioLive()), 4)};
    ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 4)};
    If(
        CountRows(colPortfolioLive) > 0,
        IfError(
            ${indentLines(stripSemi(fxLoadProjectAndRecalc("First(colPortfolioLive).ProjectId")), 12)};
            true,
            false
        )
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
        accelItemsLines,
        accessRolesLines,
        nationalHolidaysLines,
        funnelStagesInitLines
    } = buildStaticCatalogsLines();

    const zeroGuid = 'GUID("00000000-0000-0000-0000-000000000000")';

    const onStartBody = [
        `Set(varCurrentProjectId, ${BLANK_GUID_FX});`,
        `Set(varProjGuidStr, "");`,
        `Set(varNewProjId, ${BLANK_GUID_FX});`,
        `Set(varSelectedReqId, ${BLANK_GUID_FX});`,
        `Set(varMovingReqId, ${BLANK_GUID_FX});`,
        `Set(varMovingItemId, ${BLANK_GUID_FX});`,
        `Set(varEditingItemId, ${BLANK_GUID_FX});`,
        `Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});`,
        `Set(varIsAuthenticated, false);`,
        `Set(varLoginError, "");`,
        `Set(varCurrentUserGuidStr, "");`,
        `Set(varCurrentUserName, "");`,
        `Set(varCurrentUserEmail, "");`,
        `Set(varCurrentUserTier, "");`,
        `Set(varCurrentUserRoles, "");`,
        `Set(varAuthIsAdmin, false);`,
        `Set(varAuthIsPm, false);`,
        `Set(varAuthIsAnalyst, false);`,
        `Set(varAuthIsArchitect, false);`,
        `Set(varAuthIsStrictArchitect, false);`,
        `Set(varAuthIsSdm, false);`,
        `Set(varCanAccessGovernanceAndDelivery, false);`,
        `Set(varCanCreateBudget, false);`,
        `Set(varCanEditEstimate, false);`,
        `Set(varCanSendToTechVal, false);`,
        `Set(varCanApproveTechVal, false);`,
        `Set(varCanAdvanceSdm, false);`,
        `Set(varCanDecideGoNoGo, false);`,
        `Set(varCanEditActiveProject, false);`,
        `Set(varParamGuidStr, "");`,
        `Set(varParamPushMode, "PUSH_ATIVO");`,
        `Set(varParamSenderMailbox, "");`,
        `Set(varParamTestMailbox, "");`,
        `Set(varParamSdmDefaultEmail, "fernando.guilhem@semantix.ai");`,
        `Set(varParamSdmDefaultName, "Fernando Guilhem");`,
        `Set(varParamArchExtraEmail, "");`,
        `Set(varParamDefaultDomain, "@semantix.ai");`,
        `Set(varParamEnvBaseUrl, "");`,
        `Set(varAdminParamSection, "GERAL");`,
        `Set(varShowAdoPatPlain, false);`,
        `Set(varParamAdoOrgUrl, "");`,
        `Set(varParamAdoPat, "");`,
        `Set(varParamHasAdoPat, false);`,
        `Set(varParamAdoDefaultMode, "PROJETO_EXISTENTE");`,
        `Set(varParamAdoDefaultProject, "");`,
        `Set(varParamAdoProcess, "Agile");`,
        `Set(varParamAdoWorkItemTypes, "Epic;Feature;User Story");`,
        `Set(varParamAdoAreaBase, "");`,
        `Set(varParamGoogleChatWebhook, "");`,
        `Set(varShowPushCenter, false);`,
        `Set(varShowLogoutConfirm, false);
Set(varParamAdoPat, "");
Set(varShowAdoPatPlain, false);
Set(varAdminParamSection, "GERAL");`,
        `Set(varMyPendingPushCount, 0);`,
        `Set(varLoginPickedEmail, "");`,
        `Set(varShowChangePass, false);`,
        `Set(varChangePassMsg, "");`,
        `Set(varChangePassIsErr, false);`,
        `Set(varAdminTab, "USUARIOS");`,
        `Set(varEditingUserGuidStr, "");`,
        `Set(varEditUserRolesStr, "ANALISTA");`,
        `Set(varEditUserName, "");`,
        `Set(varEditUserEmail, "");`,
        `Set(varEditUserTier, "AD04");`,
        `Set(varEditUserBaseCapPct, "100");`,
        `Set(varEditUserPass, "Semantix@2026");`,
        `Set(varEditUserActive, "Sim");`,
        `Set(varEditUserChatId, "");`,
        `Set(varAdminFeedback, "");`,
        `Set(varCapRefYear, 2026);`,
        `Set(varCapRefMonth, 12);`,
        `Set(varCapTierFilter, "Todos");`,
        `Set(varCapStatusFilter, "Todos");`,
        `Set(varCapActiveTab, "CALENDARIO");`,
        `Set(varShowAllocModal, false);`,
        `Set(varEditingAllocId, ${BLANK_GUID_FX});`,
        `Set(varAllocTargetUserEmail, "");`,
        `Set(varSelectedDeliveryProjId, ${BLANK_GUID_FX});`,
        `Set(varDeliveryActiveTab, "RQ_PROGRESS");`,
        `Set(varDelivProjStatusFilter, "Todos");`,
        `Set(varEditingDelivAllocId, ${BLANK_GUID_FX});`,
        `Set(varDelivRisksText, "");`,
        `Set(varDelivDecisionsText, "");`,
        `Set(varDeliveryWeightedPct, 0);`,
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
        `Set(varShowSupportDocs, false);`,
        `Set(varShowSupportDocsModal, false);`,
        `Set(varShowChangePassModal, false);`,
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
        `Set(varProjClient, "");`,
        `Set(varProposalCode, "");`,
        `Set(varWbsCode, "");`,
        `Set(varStage, "Em Estimativa");`,
        `Set(varLcStage, "Em Estimativa");`,
        `Set(varEstStartDate, Text(Today(), "yyyy-mm-dd"));`,
        `Set(varCreatedByPm, "");`,
        `Set(varEstimatorName, "");`,
        `Set(varEstimatorEmail, "");`,
        `Set(varProjCreatedIso, "");`,
        `Set(varDecisionIso, "");`,
        `Set(varOpenBizLabel, "0,0 h úteis (0,0 d úteis)");`,
        `Set(varEstStartedIso, "");`,
        `Set(varEstFinishedIso, "");`,
        `Set(varEstElapsedMin, 0);`,
        `Set(varTechValidatedBy, "");`,
        `Set(varDecisionTimestamp, "");`,
        `Set(varDecisionAuthor, "");`,
        `Set(varSdmOwnerEmail, "");`,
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
        `Set(varActionModalPhase, "");`,
        `Set(varActionModalTitle, "");`,
        `Set(varActionModalDoneTitle, "");`,
        `Set(varActionDoneTick, false);`,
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
        `Set(varOptTotalHours, 0);`,
        `Set(varAvgTotalHours, 0);`,
        `Set(varPessTotalHours, 0);`,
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
        `ClearCollect(\n            colAccessRoles,\n${accessRolesLines}\n        );`,
        `ClearCollect(\n            colNationalHolidaysSeed,\n${nationalHolidaysLines}\n        );`,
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
        `ClearCollect(\n            colFunnelStages,\n            ForAll(\n                Table(\n${funnelStagesInitLines}\n                ) As _fsInit,\n                {\n                    StageOrder: _fsInit.StageOrder,\n                    Stage: _fsInit.Stage,\n                    StageCount: 0,\n                    StageHours: 0,\n                    StageValue: 0,\n                    SharePct: 0\n                }\n            )\n        );`,
        `Set(varFunnelMaxStageValue, 1);`,
        `ClearCollect(\n            colPortfolioLive,\n            {\n                ProjectId: ${zeroGuid},\n                ProposalCode: "",\n                WbsCode: "",\n                Name: "",\n                Client: "",\n                StartDate: Today(),\n                Stage: "",\n                SdmName: "",\n                ClientRecipientName: "",\n                ClientRecipientRole: "",\n                ClientRecipientEmail: "",\n                EstimationStartedAt: "",\n                SentToSdmAt: "",\n                SentToClientAt: "",\n                DecisionAt: "",\n                DecisionNotes: "",\n                CreatedByPm: "",\n                EstimatorName: "",\n                EstimatorEmail: "",\n                CreatedAtIso: "",\n                DecisionIso: "",\n                OpenBizMinutes: 0,\n                OpenBizLabel: "",\n                EstStartedIso: "",\n                EstFinishedIso: "",\n                EstElapsedMin: 0,\n                EstElapsedLabel: "",\n                TechValidatedBy: "",\n                DecisionTimestamp: "",\n                DecisionAuthor: "",\n                MarginPct: 0,\n                SafetyPct: 0,\n                TaxPct: 0,\n                AdditionalPct: 0,\n                AverageHours: 0,\n                EstimatedPrice: 0,\n                ValidityDays: 30,\n                DaysInStage: 0,\n                DaysToExpire: 999,\n                SlaStatus: "NO_PRAZO",\n                SlaLabel: ""\n            }\n        );`,
        `Clear(colPortfolioLive);`,
        `ClearCollect(colPortfolioEnriched, Filter(colPortfolioLive, false));`,
        `ClearCollect(\n            colFitGapUsers,\n            {\n                UserGuidStr: "",\n                FullName: "",\n                Email: "",\n                Tier: "",\n                Roles: "",\n                BaseCapPct: 100,\n                AccessPass: "",\n                ActiveFlag: "Sim",\n                GoogleChatId: "",\n                DisplayLabel: ""\n            }\n        );`,
        `Clear(colFitGapUsers);`,
        `ClearCollect(colNonPmEstimators, Filter(colFitGapUsers, false));`,
        `ClearCollect(\n            colProjectAttachments,\n            {\n                AttachGuidStr: "",\n                FileName: "",\n                Category: "",\n                SizeKb: 0,\n                UploadedBy: "",\n                UploadedAt: ""\n            }\n        );`,
        `Clear(colProjectAttachments);`,
        `ClearCollect(\n            colAllPushAudit,\n            {\n                NotifGuidStr: "",\n                ProjGuidStr: "",\n                ProjectExists: false,\n                ProjName: "",\n                ProposalCode: "",\n                CurrentProjectStage: "",\n                StageName: "",\n                EtapaCorrespondente: "",\n                EventCode: "",\n                PerfisAlvo: "",\n                RequerDecisao: "Sim",\n                DecisionSummary: "",\n                Subject: "",\n                MessageBody: "",\n                SenderMailbox: "",\n                TargetEmails: "",\n                OriginalEmails: "",\n                TargetNames: "",\n                Status: "",\n                ChatStatus: "",\n                SentBy: "",\n                SentAt: "",\n                RespondedBy: "",\n                RespondedAt: "",\n                DecisionComment: "",\n                CreatedOnSort: Now()\n            }\n        );`,
        `Clear(colAllPushAudit);`,
        `ClearCollect(colMyPendingPushes, Filter(colAllPushAudit, false));`,
        `ClearCollect(\n            colProjReqs,\n            {\n                Requisito: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                'Código RQ': "",\n                RawCode: "",\n                Título: "",\n                Descrição: "",\n                Ordem: 1\n            }\n        );`,
        `Clear(colProjReqs);`,
        `ClearCollect(colCloneReqsBackup, Filter(colProjReqs, false));`,
        `ClearCollect(\n            colProjItemsRaw,\n            {\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                RawOrder: 1,\n                ItemOrder: 1,\n                ItemCode: "",\n                RawItemCode: "",\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                HasMeasuredOpt: false,\n                MeasuredPess: 0,\n                HasMeasuredPess: false\n            }\n        );`,
        `Clear(colProjItemsRaw);`,
        `ClearCollect(\n            colProjItems,\n            {\n                RowKey: "",\n                ItemId: ${zeroGuid},\n                ReqId: ${zeroGuid},\n                ReqCode: "",\n                ReqTitle: "",\n                ItemOrder: 1,\n                ItemCode: "",\n                Title: "",\n                Description: "",\n                Platform: "",\n                Category: "",\n                Complexity: "",\n                MeasuredOpt: 0,\n                MeasuredPess: 0,\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                Bucket: ""\n            }\n        );`,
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
        `ClearCollect(\n            colProjSchedule,\n            {\n                ScheduleId: "",\n                LineIdentifier: "",\n                ReqCode: "",\n                ReqTitle: "",\n                ReqItemsSummary: "",\n                ReqOrder: 1,\n                ActivityOrder: 1,\n                ActivityName: "",\n                ProfileName: "",\n                Hours: 0,\n                ParallelGroup: 1,\n                StartDate: Today(),\n                EndDate: Today()\n            }\n        );`,
        `Clear(colProjSchedule);`,
        `ClearCollect(\n            colReqDirectSummary,\n            {\n                ReqId: ${zeroGuid},\n                Order: 1,\n                Code: "",\n                RawCode: "",\n                Title: "",\n                FuncO: 0,\n                FuncP: 0,\n                DevO: 0,\n                DevP: 0,\n                InstO: 0,\n                InstP: 0,\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                ItemCount: 0,\n                SharePct: 0\n            }\n        );`,
        `Clear(colReqDirectSummary);`,
        `ClearCollect(\n            colCalcMatrix,\n            {\n                ReqId: ${zeroGuid},\n                ReqCode: "",\n                ActivityOrder: 1,\n                ActivityName: "",\n                ProfileName: "",\n                Rate: 0,\n                RawOptHours: 0,\n                RawAvgHours: 0,\n                RawPessHours: 0,\n                OptHours: 0,\n                AvgHours: 0,\n                PessHours: 0,\n                OptCost: 0,\n                AvgCost: 0,\n                PessCost: 0,\n                HasOverride: false\n            }\n        );`,
        `Clear(colCalcMatrix);`,
        `ClearCollect(\n            colOverviewActivities,\n            {\n                Order: 1,\n                RowKind: "",\n                ActivityName: "",\n                Opt: 0,\n                Avg: 0,\n                Pess: 0,\n                Rate: 0,\n                AvgCost: 0\n            }\n        );`,
        `Clear(colOverviewActivities);`,
        `ClearCollect(\n            colSavedAssignments,\n            { RequirementCode: "", ActivityName: "", ProfessionalProfile: "", HasOverride: false, HoursOverride: 0 }\n        );`,
        `Clear(colSavedAssignments);`,
        `ClearCollect(\n            colNlqRows,\n            { RowOrder: 1, Badge: "", Col1: "", Col2: "", Col3: "", Col4: "", Col5: "", Highlight: false }\n        );`,
        `Clear(colNlqRows);`,
        `ClearCollect(\n            colTeamUsersCapacity,\n            { UserId: ${zeroGuid}, UserName: "", UserEmail: "", Tier: "", Roles: "", BaseCapPct: 0, Active: "Sim" }\n        );`,
        `Clear(colTeamUsersCapacity);`,
        `ClearCollect(\n            colNominalAllocations,\n            { AllocId: ${zeroGuid}, ProjectId: ${zeroGuid}, ProjectCode: "", WbsCode: "", ProjectName: "", ClientName: "", UserId: ${zeroGuid}, UserEmail: "", UserName: "", CargoSigla: "", RoleInProject: "", StartDate: Today(), EndDate: Today(), AllocPct: 0, PlannedHrs: 0, Notes: "" }\n        );`,
        `Clear(colNominalAllocations);`,
        `ClearCollect(\n            colTeamVacations,\n            { VacId: ${zeroGuid}, UserId: ${zeroGuid}, UserEmail: "", UserName: "", AbsenceType: "", StartDate: Today(), EndDate: Today(), Notes: "" }\n        );`,
        `Clear(colTeamVacations);`,
        `ClearCollect(\n            colCapacityMonthlyGrid,\n            { UserId: ${zeroGuid}, UserName: "", UserEmail: "", Tier: "", BaseCapPct: 0, GrossBizDays: 0, VacDaysInMonth: 0, NetAvailHrs: 0, AllocHrs: 0, FreeHrs: 0, UtilPct: 0, StatusBadge: "", HasDailyConflict: false, S1Pct: 0, S2Pct: 0, S3Pct: 0, S4Pct: 0, S5Pct: 0, S1HasVac: false, S2HasVac: false, S3HasVac: false, S4HasVac: false, S5HasVac: false, ProjectsSummary: "", ReleaseDateLabel: "" }\n        );`,
        `Clear(colCapacityMonthlyGrid);`,
        `ClearCollect(\n            colAnalystKpisGrid,\n            { UserEmail: "", UserName: "", Tier: "", ActiveInEstCount: 0, DeliveredCount: 0, TotalQuotedHrs: 0, AvgEstBizMin: 0, AvgEstBizLabel: "", FirstTimeRightPct: 0, GoCount: 0, NoGoCount: 0, WinRatePct: 0 }\n        );`,
        `Clear(colAnalystKpisGrid);`,
        `ClearCollect(\n            colGoProjectsDelivery,\n            { ProjectId: ${zeroGuid}, ProposalCode: "", WbsCode: "", ProjectName: "", ClientName: "", SdmName: "", ExecStatus: "", ExecRag: "", ExecStartDate: Today(), ExecEndDate: Today(), ExecWeightedPct: 0, SoldHoursTotal: 0, AllocCount: 0, AdoBoardUrl: "", AdoSyncSummary: "", AdoSavedMode: "", AdoSavedTarget: "" }\n        );`,
        `Clear(colGoProjectsDelivery);`,
        `ClearCollect(\n            colDeliveryReqs,\n            { ReqId: ${zeroGuid}, Order: 0, ReqCode: "", ReqTitle: "", SoldHours: 0, PctDone: 0, DeliveryStatus: "", DeliveryOwner: "" }\n        );`,
        `Clear(colDeliveryReqs);`,
        `ClearCollect(\n            colDeliveryActionPlan,\n            { ActionId: "", ItemText: "", OwnerName: "", DueDateText: "", StatusText: "" }\n        );`,
        `Clear(colDeliveryActionPlan);`,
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
    StartScreen: =ScrLogin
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
    fxFormatDateTimeIsoExpr,
    fxFormatDateTimeBrExpr,
    fxFormatCompactTimeIdExpr,
    fxCalcOpenBusinessMinutesExpr,
    fxFormatOpenBusinessMinutesExpr,
    fxCalcOpenBusinessHoursExpr,
    fxFormatElapsedMinutes,
    fxWithActionFeedback,
    fxEnsureMasterDataInTenant,
    fxRefreshUsersAndParams,
    fxLoginWithCredentials,
    fxLogoutSession,
    fxBuildDecisionSummaryExpr,
    fxEnqueuePushNotification,
    fxMarkPushInfoAsRead,
    fxMarkAllInfoPushesAsRead,
    fxDispatchStagePushMatrix,
    fxRefreshMyPushNotifications,
    fxRespondPushDecision,
    fxReloadProjectAttachments,
    fxSaveAttachmentsFromControl,
    fxTransitionStageWithGovernance,
    fxRefreshMasterCatalogs,
    fxRefreshFunnelSummary,
    fxReloadProjectReqs,
    fxReloadProjectItemsRaw,
    fxNormalizeAndSyncReqsOrder,
    fxNormalizeReqItemsOrder,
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
    fxRecalcDeliveryWeightedPct,
    fxRefreshDeliveryWorkspace,
    fxRefreshCapacityAndKpis,
    fxInitialPortfolioAutoSync,
    buildAppFxYaml
};
