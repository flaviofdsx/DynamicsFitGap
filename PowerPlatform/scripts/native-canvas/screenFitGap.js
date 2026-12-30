"use strict";

/**
 * Etapa 1 do Workspace — Tela Escopo & Fit-Gap (ScrFitGap, prefixo "s02").
 *
 * Controles nativos em largura total (1366 x 768) e zero jargão técnico:
 *   - renderWorkspaceShell("s02", 1, ...)
 *   - s02_cntScopeToolbar (X=20, Y=112, Width=1326, Height=52): resumo ao vivo, badge tecnológico,
 *     s02_btnOpenTemplates ("+ Pacote Padrão"), s02_btnGoOverview ("Ver Resumo Executivo →")
 *     e s02_btnOpenItemDrawer ("+ Novo Item")
 *   - s02_cntMasterReqs (X=20, Y=174, Width=400, Height=580): header escuro com s02_btnAllReqs,
 *     faixa rápida de criação de RQ (s02_txtReqCode, s02_txtReqTitle, s02_btnSaveReq) e s02_galReqs
 *     com reordenação rápida (s02_btnReqUp "↑" / s02_btnReqDown "↓")
 *   - s02_cntDetailItems (X=434, Y=174, Width=912, Height=580): header escuro com s02_btnToggleAllItems,
 *     barra de busca e filtros (s02_txtItemSearch, s02_ddFilterCat, s02_ddFilterComp, s02_btnClearItemFilters),
 *     barra contextual de edição em lote (s02_cntBatchBar) e s02_galItems (TemplateSize=84) com s02_btnSelItem
 *   - s02_cntItemDrawerOverlay (0,0,1366,768) + s02_cntItemDrawer (X=786, Y=0, Width=580, Height=768)
 *   - s02_cntTemplatesOverlay (0,0,1366,768) + s02_cntTemplatesModal (X=243, Y=124, Width=880, Height=520)
 */

const { BLANK_GUID_FX, fxBridgeUrlExpr, fxCanEditActiveProjectExpr, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxReloadProjectAttachments,
    fxSaveAttachmentsFromControl,
    fxReloadProjectReqs,
    fxReloadProjectItemsRaw,
    fxNormalizeAndSyncReqsOrder,
    fxNormalizeReqItemsOrder,
    fxReloadProjectEstimates,
    fxReloadProjectSchedule,
    fxRecalculateMemory,
    fxSyncRequirementEstimatesUpsertOnly,
    fxSyncRequirementEstimates,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function buildScrFitGap() {
    const canEditScopeExpr = `varCanEditEstimate && (${fxCanEditActiveProjectExpr()}) && (Coalesce(varAuthIsPm, false) || !(!varCanApproveTechVal && Coalesce(varStage, "Em Estimativa") <> "Em Estimativa"))`;
    const editScopeDisplayModeFx = `If(${canEditScopeExpr}, DisplayMode.Edit, DisplayMode.Disabled)`;
    const viewOrEditScopeDisplayModeFx = `If(${canEditScopeExpr}, DisplayMode.Edit, DisplayMode.View)`;
    const canUploadSupportExpr = `(varCanCreateBudget || (varAuthIsAnalyst && Coalesce(varStage, "Em Estimativa") = "Em Estimativa")) && (${fxCanEditActiveProjectExpr()})`;
    const supportUploadDisplayModeFx = `If(${canUploadSupportExpr}, DisplayMode.Edit, DisplayMode.Disabled)`;
    const openSupportDocsFx = `Set(varShowProjMetaModal, false);
Set(varShowItemDrawer, false);
Set(varShowTemplatesModal, false);
${stripSemi(fxReloadProjectAttachments())};
Set(varShowSupportDocs, true)`;
    const downloadSupportDocFx = `Launch(${fxBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=attachment&attachmentId=" & ThisItem.AttachGuidStr), {}, LaunchTarget.New)`;
    const saveSupportUploadFx = `If(
    !(${canUploadSupportExpr}),
    Set(varStatus, "Envio de anexos bloqueado: orçamento travado neste estágio para o seu perfil."),
    CountRows(s02_attSupportUpload.Attachments) = 0,
    Set(varStatus, "Selecione ao menos um arquivo antes de salvar os anexos de apoio."),
    ${indentLines(
        fxWithActionFeedback(
            "\"Enviando documentos de apoio...\"",
            "\"Anexo(s) de apoio salvo(s)!\"",
            `${stripSemi(fxSaveAttachmentsFromControl("s02_attSupportUpload", "Apoio PM"))};\nSet(varStatus, "Anexo(s) de apoio salvo(s) com sucesso.")`
        ),
        4
    ).trimStart()}
)`;

    const saveReqFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de adicionar requisitos ao escopo."),
    Set(varActionModalTitle, "Adicionando requisito ao escopo...");
    Set(varActionModalDoneTitle, "Requisito salvo com sucesso!");
    Set(varActionDoneTick, false);
    Set(varActionModalPhase, "LOADING");
    With(
        {
            _codeIn: "RQ-" & Text(CountRows(colProjReqs) + 1),
            _titleIn: If(
                IsBlank(Trim(s02_txtReqTitle.Text)),
                "Novo Requisito Funcional Dynamics 365",
                Trim(s02_txtReqTitle.Text)
            ),
            _ordIn: CountRows(colProjReqs) + 1
        },
        Patch(Requisitos, Defaults(Requisitos), {
            'Código RQ': _codeIn,
            Título: _titleIn,
            Ordem: _ordIn,
            'Tipo Fit-Gap': "Gap",
            Projeto: LookUp(Projetos, Projeto = varCurrentProjectId)
        });
        Refresh(Requisitos);
        ${indentLines(stripSemi(fxNormalizeAndSyncReqsOrder()), 8)};
        Set(varDraftItemReqLabel, _codeIn & " — " & _titleIn);
        Reset(s02_ddReq);
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Refresh('Item de Cronogramas');
        ${indentLines(stripSemi(fxReloadProjectSchedule()), 8)};
        Reset(s02_txtReqCode);
        Reset(s02_txtReqTitle);
        Set(varStatus, "Requisito '" & _codeIn & " — " & _titleIn & "' adicionado ao escopo.")
    );
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true)
)`;

    const pickReqMoveFx = `Set(varMovingItemId, ${BLANK_GUID_FX});
Set(varMovingReqId, If(varMovingReqId = ThisItem.ReqId, ${BLANK_GUID_FX}, ThisItem.ReqId));
Set(
    varStatus,
    If(
        IsBlank(varMovingReqId),
        "Movimentação de requisito cancelada.",
        "Clique em 'Soltar aqui' no requisito de destino para reposicionar " & ThisItem.Code & "."
    )
)`;

    const cancelMoveFx = `Set(varMovingReqId, ${BLANK_GUID_FX});
Set(varMovingItemId, ${BLANK_GUID_FX});
Set(varStatus, "Movimentação cancelada.")`;

    const moveReqUpFx = `With(
    {
        _sortedReqsUp: Sort(colProjReqs, Ordem, SortOrder.Ascending)
    },
    With(
        {
            _idxReqsUp: ForAll(
                Sequence(CountRows(_sortedReqsUp)) As _seqUp,
                With(
                    {
                        _rUp: Index(_sortedReqsUp, _seqUp.Value)
                    },
                    {
                        Pos: _seqUp.Value,
                        ReqId: _rUp.ReqId,
                        Ordem: _rUp.Ordem
                    }
                )
            )
        },
        With(
            {
                _curUp: LookUp(_idxReqsUp, ReqId = ThisItem.ReqId)
            },
            If(
                !IsBlank(_curUp) && _curUp.Pos > 1,
                ${indentLines(
                    fxWithActionFeedback(
                        "\"Reposicionando requisito e renumerando itens...\"",
                        "\"Sequência de requisitos atualizada!\"",
                        `With(
    {
        _prevUp: LookUp(_idxReqsUp, Pos = _curUp.Pos - 1)
    },
    Patch(
        Requisitos,
        LookUp(Requisitos, Requisito = _curUp.ReqId),
        { Ordem: _curUp.Pos - 1 }
    );
    Patch(
        Requisitos,
        LookUp(Requisitos, Requisito = _prevUp.ReqId),
        { Ordem: _curUp.Pos }
    );
    ForAll(
        Filter(_idxReqsUp, Pos <> _curUp.Pos && Pos <> _prevUp.Pos) As _normUp,
        If(
            _normUp.Ordem <> _normUp.Pos,
            Patch(
                Requisitos,
                LookUp(Requisitos, Requisito = _normUp.ReqId),
                { Ordem: _normUp.Pos }
            )
        )
    );
    Set(varMovingReqId, ${BLANK_GUID_FX});
    ${indentLines(stripSemi(fxNormalizeAndSyncReqsOrder()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Reset(s02_ddReq);
    Set(varStatus, "Sequência de requisitos e numeração dos itens atualizadas.")
)`
                    ),
                    16
                ).trimStart()},
                Set(varStatus, "O requisito " & ThisItem.Code & " já está na primeira posição.")
            )
        )
    )
)`;

    const moveReqDownFx = `With(
    {
        _sortedReqsDn: Sort(colProjReqs, Ordem, SortOrder.Ascending)
    },
    With(
        {
            _idxReqsDn: ForAll(
                Sequence(CountRows(_sortedReqsDn)) As _seqDn,
                With(
                    {
                        _rDn: Index(_sortedReqsDn, _seqDn.Value)
                    },
                    {
                        Pos: _seqDn.Value,
                        ReqId: _rDn.ReqId,
                        Ordem: _rDn.Ordem
                    }
                )
            )
        },
        With(
            {
                _curDn: LookUp(_idxReqsDn, ReqId = ThisItem.ReqId)
            },
            If(
                !IsBlank(_curDn) && _curDn.Pos < CountRows(_idxReqsDn),
                ${indentLines(
                    fxWithActionFeedback(
                        "\"Reposicionando requisito e renumerando itens...\"",
                        "\"Sequência de requisitos atualizada!\"",
                        `With(
    {
        _nextDn: LookUp(_idxReqsDn, Pos = _curDn.Pos + 1)
    },
    Patch(
        Requisitos,
        LookUp(Requisitos, Requisito = _curDn.ReqId),
        { Ordem: _curDn.Pos + 1 }
    );
    Patch(
        Requisitos,
        LookUp(Requisitos, Requisito = _nextDn.ReqId),
        { Ordem: _curDn.Pos }
    );
    ForAll(
        Filter(_idxReqsDn, Pos <> _curDn.Pos && Pos <> _nextDn.Pos) As _normDn,
        If(
            _normDn.Ordem <> _normDn.Pos,
            Patch(
                Requisitos,
                LookUp(Requisitos, Requisito = _normDn.ReqId),
                { Ordem: _normDn.Pos }
            )
        )
    );
    Set(varMovingReqId, ${BLANK_GUID_FX});
    ${indentLines(stripSemi(fxNormalizeAndSyncReqsOrder()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Reset(s02_ddReq);
    Set(varStatus, "Sequência de requisitos e numeração dos itens atualizadas.")
)`
                    ),
                    16
                ).trimStart()},
                Set(varStatus, "O requisito " & ThisItem.Code & " já está na última posição.")
            )
        )
    )
)`;

    const dropReqHereFx = `With(
    {
        _sortedReqsDrp: Sort(colProjReqs, Ordem, SortOrder.Ascending)
    },
    With(
        {
            _idxReqsDrp: ForAll(
                Sequence(CountRows(_sortedReqsDrp)) As _seqDrp,
                With(
                    {
                        _rDrp: Index(_sortedReqsDrp, _seqDrp.Value)
                    },
                    {
                        Pos: _seqDrp.Value,
                        ReqId: _rDrp.ReqId,
                        Ordem: _rDrp.Ordem
                    }
                )
            )
        },
        With(
            {
                _srcRqDrp: LookUp(_idxReqsDrp, ReqId = varMovingReqId),
                _dstRqDrp: LookUp(_idxReqsDrp, ReqId = ThisItem.ReqId)
            },
            If(
                !IsBlank(_srcRqDrp) && !IsBlank(_dstRqDrp) && _srcRqDrp.Pos <> _dstRqDrp.Pos,
                ${indentLines(
                    fxWithActionFeedback(
                        "\"Reposicionando requisito e recalculando escopo...\"",
                        "\"Requisito reposicionado com sucesso!\"",
                        `ForAll(
    _idxReqsDrp As _rowDrp,
    With(
        {
            _targetOrd: If(
                _rowDrp.ReqId = _srcRqDrp.ReqId,
                _dstRqDrp.Pos,
                _srcRqDrp.Pos < _dstRqDrp.Pos && _rowDrp.Pos > _srcRqDrp.Pos && _rowDrp.Pos <= _dstRqDrp.Pos,
                _rowDrp.Pos - 1,
                _srcRqDrp.Pos > _dstRqDrp.Pos && _rowDrp.Pos >= _dstRqDrp.Pos && _rowDrp.Pos < _srcRqDrp.Pos,
                _rowDrp.Pos + 1,
                _rowDrp.Pos
            )
        },
        If(
            _rowDrp.Ordem <> _targetOrd,
            Patch(
                Requisitos,
                LookUp(Requisitos, Requisito = _rowDrp.ReqId),
                { Ordem: _targetOrd }
            )
        )
    )
);
Set(varMovingReqId, ${BLANK_GUID_FX});
${stripSemi(fxNormalizeAndSyncReqsOrder())};
${stripSemi(fxSaveCurrentProjectToDataverse())};
Refresh('Item de Cronogramas');
${stripSemi(fxReloadProjectSchedule())};
Set(
    varDraftItemReqLabel,
    If(
        CountRows(colProjReqs) > 0,
        Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
        ""
    )
);
Reset(s02_ddReq);
Set(varStatus, "Requisito reposicionado e numeração RQ / Cronograma atualizados.")`
                    ),
                    16
                ).trimStart()},
                Set(varMovingReqId, ${BLANK_GUID_FX})
            )
        )
    )
)`;

    const reqDropdownItemsFx = `ForAll(
    Sort(colProjReqs, Ordem, SortOrder.Ascending) As _rqOpt,
    {
        Value: Coalesce(_rqOpt.'Código RQ', "RQ-1") & " — " & Coalesce(_rqOpt.Título, ""),
        Label: Coalesce(_rqOpt.'Código RQ', "RQ-1") & " — " & Coalesce(_rqOpt.Título, ""),
        ReqId: _rqOpt.ReqId,
        ReqCode: Coalesce(_rqOpt.'Código RQ', "RQ-1")
    }
)`;

    const platformItemsFx = `If(
    !IsBlank(Trim(varDraftItemPlatform)) && IsBlank(LookUp(colPlatforms, Value = varDraftItemPlatform)),
    Ungroup(
        Table(
            { Items: Table({ Value: varDraftItemPlatform }) },
            { Items: colPlatforms }
        ),
        Items
    ),
    colPlatforms
)`;

    const compDropdownItemsFx = `ForAll(
    Filter(colEffectiveRates, Lower(Trim(Category)) = Lower(Trim(s02_ddCat.Selected.Value))) As _rtOpt,
    {
        Value: _rtOpt.Complexity,
        Opt: _rtOpt.Opt,
        Pess: _rtOpt.Pess
    }
)`;

    const batchCompDropdownItemsFx = `ForAll(
    Filter(colEffectiveRates, Lower(Trim(Category)) = Lower(Trim(s02_ddBatchCat.Selected.Value))) As _bRtOpt,
    {
        Value: _bRtOpt.Complexity
    }
)`;

    const itemHoursPreviewFx = `"Prévia de esforço (" & Coalesce(s02_ddCat.Selected.Value, "-") & " • " & Coalesce(s02_ddComp.Selected.Value, "-") & "):   Otimista " & Text(Coalesce(s02_ddComp.Selected.Opt, 0), "0.0") & " h   •   Média " & Text((Coalesce(s02_ddComp.Selected.Opt, 0) + Coalesce(s02_ddComp.Selected.Pess, 0)) / 2, "0.0") & " h   •   Pessimista " & Text(Coalesce(s02_ddComp.Selected.Pess, 0), "0.0") & " h"`;

    const clearItemFormFx = `With(
    {
        _prefRq: If(!IsBlank(varSelectedReqId), LookUp(colProjReqs, ReqId = varSelectedReqId), Blank())
    },
    Set(
        varDraftItemReqLabel,
        If(
            !IsBlank(_prefRq),
            Coalesce(_prefRq.'Código RQ', "RQ-1") & " — " & Coalesce(_prefRq.Título, ""),
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    )
);
Set(varEditingItemId, ${BLANK_GUID_FX});
Set(varEditingItemKey, "");
Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
Set(varDraftItemDesc, "");
Set(varDraftItemPlatform, "Dynamics 365 Sales");
Set(varDraftItemCat, "Desenvolvimento");
Set(varDraftItemComp, "Média");
Reset(s02_ddReq);
Reset(s02_ddPlatform);
Reset(s02_ddCat);
Reset(s02_ddComp);
Reset(s02_txtItemDesc);
Set(varStatus, "Formulário pronto para novo item Fit-Gap.")`;

    const openNewItemDrawerFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de cadastrar itens Fit-Gap."),
    CountRows(colProjReqs) = 0,
    Set(varStatus, "Crie pelo menos um requisito (+ Criar) antes de adicionar um item Fit-Gap."),
    ${indentLines(stripSemi(clearItemFormFx), 4)};
    Set(varShowProjMetaModal, false);
    Set(varShowTemplatesModal, false);
    Set(varShowSupportDocs, false);
    Set(varShowItemDrawer, true)
)`;

    const saveItemFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de salvar um item Fit-Gap."),
    IsBlank(s02_ddReq.Selected.ReqId),
    Set(varStatus, "Selecione um requisito válido antes de salvar o item Fit-Gap."),
    Set(varActionModalTitle, "Salvando item Fit-Gap e recalculando...");
    Set(varActionModalDoneTitle, "Item Fit-Gap salvo com sucesso!");
    Set(varActionDoneTick, false);
    Set(varActionModalPhase, "LOADING");
    With(
        {
            _targetReqId: s02_ddReq.Selected.ReqId,
            _targetReqCode: Coalesce(s02_ddReq.Selected.ReqCode, "RQ-1"),
            _targetReqLabel: Coalesce(s02_ddReq.Selected.Label, ""),
            _prevReqId: varEditingItemPrevReqId,
            _nextTargetOrd: CountRows(Filter(colProjItems, ReqId = s02_ddReq.Selected.ReqId)) + 1,
            _curEditOrd: Coalesce(LookUp(colProjItems, ItemId = varEditingItemId).ItemOrder, 1),
            _descClean: If(
                IsBlank(Trim(s02_txtItemDesc.Text)),
                s02_ddCat.Selected.Value & " em " & s02_ddPlatform.Selected.Value,
                Trim(s02_txtItemDesc.Text)
            ),
            _platVal: Coalesce(s02_ddPlatform.Selected.Value, "Dynamics 365 Sales"),
            _catVal: Coalesce(s02_ddCat.Selected.Value, "Desenvolvimento"),
            _compVal: Coalesce(s02_ddComp.Selected.Value, "Média")
        },
        If(
            IsBlank(varEditingItemId),
            Patch('FitGap Items', Defaults('FitGap Items'), {
                'FitGap Item (atos_fitgapitem)': Left(_descClean, 800),
                Descrição: _descClean,
                Ordem: _nextTargetOrd,
                'Código do Item': Left(_targetReqCode & "." & Text(_nextTargetOrd), 48),
                'Plataforma ou recurso': _platVal,
                Categoria: _catVal,
                Complexidade: _compVal,
                Requisito: LookUp(Requisitos, Requisito = _targetReqId)
            }),
            Patch(
                'FitGap Items',
                LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = varEditingItemId),
                {
                    'FitGap Item (atos_fitgapitem)': Left(_descClean, 800),
                    Descrição: _descClean,
                    Ordem: If(!IsBlank(_prevReqId) && _prevReqId <> _targetReqId, _nextTargetOrd, _curEditOrd),
                    'Plataforma ou recurso': _platVal,
                    Categoria: _catVal,
                    Complexidade: _compVal,
                    Requisito: LookUp(Requisitos, Requisito = _targetReqId)
                }
            )
        );
        Refresh('FitGap Items');
        ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_targetReqId")), 8)};
        If(
            !IsBlank(_prevReqId) && _prevReqId <> _targetReqId,
            ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_prevReqId")), 12)}
        );
        ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_targetReqId")), 8)};
        If(
            !IsBlank(_prevReqId) && _prevReqId <> _targetReqId,
            If(
                !IsBlank(LookUp(Requisitos, Requisito = _prevReqId).Requisito),
                If(
                    CountRows(Filter(colProjItems, ReqId = _prevReqId)) = 0,
                    ForAll(
                        ForAll(
                            Filter('Estimativas de Atividade', Requisito.Requisito = _prevReqId) As _oldEst0,
                            { EstId: _oldEst0.'Estimativa de Atividade' }
                        ) As _oldEst,
                        RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _oldEst.EstId)
                    );
                    RemoveIf('Estimativas de Atividade', Requisito.Requisito = _prevReqId),
                    ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_prevReqId")), 20)}
                )
            )
        );
        Refresh('Estimativas de Atividade');
        ${indentLines(stripSemi(fxReloadProjectEstimates()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Refresh('Item de Cronogramas');
        ${indentLines(stripSemi(fxReloadProjectSchedule()), 8)};
        Set(varDraftItemReqLabel, _targetReqLabel);
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
        Set(varDraftItemDesc, "");
        Set(varDraftItemPlatform, "Dynamics 365 Sales");
        Set(varDraftItemCat, "Desenvolvimento");
        Set(varDraftItemComp, "Média");
        Reset(s02_ddReq);
        Reset(s02_ddPlatform);
        Reset(s02_ddCat);
        Reset(s02_ddComp);
        Reset(s02_txtItemDesc);
        Set(varShowItemDrawer, false);
        Set(varStatus, "Item Fit-Gap salvo e estimativas atualizadas para " & _targetReqCode & ".")
    );
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true)
)`;

    const deleteReqFx = `Set(varActionModalTitle, "Removendo item e atualizando cálculos...");
Set(varActionModalDoneTitle, "Item removido com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _delRqId: ThisItem.ReqId,
        _delRqCode: ThisItem.Code
    },
    If(varMovingReqId = _delRqId, Set(varMovingReqId, ${BLANK_GUID_FX}));
    If(
        !IsBlank(varMovingItemId) && LookUp(colProjItems, ItemId = varMovingItemId).ReqId = _delRqId,
        Set(varMovingItemId, ${BLANK_GUID_FX})
    );
    ForAll(
        Filter(colProjItems, ReqId = _delRqId) As _delSelIt,
        RemoveIf(colSelectedItemIds, ItemId = _delSelIt.ItemId)
    );
    ForAll(
        ForAll(
            Filter('Estimativas de Atividade', Requisito.Requisito = _delRqId) As _estDel0,
            { EstId: _estDel0.'Estimativa de Atividade' }
        ) As _estDel,
        RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _estDel.EstId)
    );
    RemoveIf('Estimativas de Atividade', Requisito.Requisito = _delRqId);
    RemoveIf('FitGap Items', Requisito.Requisito = _delRqId);
    RemoveIf(Requisitos, Requisito = _delRqId);
    If(varSelectedReqId = _delRqId, Set(varSelectedReqId, ${BLANK_GUID_FX}));
    If(
        varEditingItemPrevReqId = _delRqId,
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
        Set(varShowItemDrawer, false)
    );
    Refresh(Requisitos);
    Refresh('FitGap Items');
    Refresh('Estimativas de Atividade');
    ${indentLines(stripSemi(fxNormalizeAndSyncReqsOrder()), 4)};
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-1") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Reset(s02_ddReq);
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(varStatus, "Requisito " & _delRqCode & " e seus itens foram removidos e a sequência RQ foi atualizada.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const selectReqRowFx = `Set(varSelectedReqId, If(varSelectedReqId = ThisItem.ReqId, ${BLANK_GUID_FX}, ThisItem.ReqId));
Set(varDraftItemReqLabel, ThisItem.Code & " — " & ThisItem.Title);
Reset(s02_ddReq)`;

    const editItemSelectFx = `Set(varEditingItemId, ThisItem.ItemId);
Set(varEditingItemKey, ThisItem.RowKey);
Set(varEditingItemPrevReqId, ThisItem.ReqId);
Set(varDraftItemReqLabel, ThisItem.ReqCode & " — " & ThisItem.ReqTitle);
Set(varDraftItemDesc, ThisItem.Description);
Set(varDraftItemPlatform, ThisItem.Platform);
Set(varDraftItemCat, ThisItem.Category);
Set(varDraftItemComp, ThisItem.Complexity);
Reset(s02_ddReq);
Reset(s02_ddPlatform);
Reset(s02_ddCat);
Reset(s02_ddComp);
Reset(s02_txtItemDesc);
Set(varShowProjMetaModal, false);
Set(varShowTemplatesModal, false);
Set(varShowSupportDocs, false);
Set(varShowItemDrawer, true);
Set(varStatus, "Editando item Fit-Gap de " & ThisItem.ReqCode & ".")`;

    const deleteItemFx = `Set(varActionModalTitle, "Removendo item e atualizando cálculos...");
Set(varActionModalDoneTitle, "Item removido com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _itemId: ThisItem.ItemId,
        _itemReqId: ThisItem.ReqId,
        _itemReqCode: ThisItem.ReqCode,
        _deletedRowKey: ThisItem.RowKey
    },
    If(varMovingItemId = _itemId, Set(varMovingItemId, ${BLANK_GUID_FX}));
    RemoveIf(colSelectedItemIds, ItemId = _itemId);
    RemoveIf('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _itemId);
    If(
        varEditingItemKey = _deletedRowKey,
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
        Set(varShowItemDrawer, false)
    );
    Refresh('FitGap Items');
    ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_itemReqId")), 4)};
    If(
        !IsBlank(LookUp(Requisitos, Requisito = _itemReqId).Requisito),
        If(
            CountRows(Filter(colProjItems, ReqId = _itemReqId)) = 0,
            ForAll(
                ForAll(
                    Filter('Estimativas de Atividade', Requisito.Requisito = _itemReqId) As _delZeroEst0,
                    { EstId: _delZeroEst0.'Estimativa de Atividade' }
                ) As _delZeroEst,
                RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _delZeroEst.EstId)
            );
            RemoveIf('Estimativas de Atividade', Requisito.Requisito = _itemReqId);
            Refresh('Estimativas de Atividade');
            ${indentLines(stripSemi(fxReloadProjectEstimates()), 12)},
            ${indentLines(stripSemi(fxSyncRequirementEstimates("_itemReqId")), 12)}
        )
    );
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(varStatus, "Item Fit-Gap removido e numeração recalculada para " & _itemReqCode & ".")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const pickItemMoveFx = `Set(varMovingReqId, ${BLANK_GUID_FX});
Set(varMovingItemId, If(varMovingItemId = ThisItem.ItemId, ${BLANK_GUID_FX}, ThisItem.ItemId));
Set(
    varStatus,
    If(
        IsBlank(varMovingItemId),
        "Movimentação de item cancelada.",
        "Clique em 'Soltar aqui' no item de destino (mesmo ou outro requisito) para mover " & Coalesce(ThisItem.ItemCode, ThisItem.ReqCode) & "."
    )
)`;

    const moveItemUpFx = `With(
    {
        _sibItemsUp: Sort(
            Filter(colProjItems, ReqId = ThisItem.ReqId),
            ItemOrder,
            SortOrder.Ascending
        )
    },
    With(
        {
            _curItUp: LookUp(_sibItemsUp, ItemId = ThisItem.ItemId)
        },
        If(
            !IsBlank(_curItUp) && _curItUp.ItemOrder > 1,
            ${indentLines(
                fxWithActionFeedback(
                    "\"Reposicionando item Fit-Gap...\"",
                    "\"Item reposicionado!\"",
                    `With(
    {
        _prevItUp: LookUp(_sibItemsUp, ItemOrder = _curItUp.ItemOrder - 1)
    },
    ForAll(
        _sibItemsUp As _sibUp,
        Patch(
            'FitGap Items',
            LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _sibUp.ItemId),
            {
                Ordem: If(
                    _sibUp.ItemId = _curItUp.ItemId,
                    _curItUp.ItemOrder - 1,
                    _sibUp.ItemId = _prevItUp.ItemId,
                    _curItUp.ItemOrder,
                    _sibUp.ItemOrder
                )
            }
        )
    );
    Set(varMovingItemId, ${BLANK_GUID_FX});
    ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_curItUp.ReqId")), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(varStatus, "Item Fit-Gap movido para cima e renumerado.")
)`
                ),
                12
            ).trimStart()},
            Set(varStatus, "O item " & Coalesce(ThisItem.ItemCode, ThisItem.ReqCode) & " já é o primeiro deste requisito.")
        )
    )
)`;

    const moveItemDownFx = `With(
    {
        _sibItemsDn: Sort(
            Filter(colProjItems, ReqId = ThisItem.ReqId),
            ItemOrder,
            SortOrder.Ascending
        )
    },
    With(
        {
            _curRowDn: LookUp(_sibItemsDn, ItemId = ThisItem.ItemId)
        },
        If(
            !IsBlank(_curRowDn) && _curRowDn.ItemOrder < CountRows(_sibItemsDn),
            ${indentLines(
                fxWithActionFeedback(
                    "\"Reposicionando item Fit-Gap...\"",
                    "\"Item reposicionado!\"",
                    `With(
    {
        _nextItDn: LookUp(_sibItemsDn, ItemOrder = _curRowDn.ItemOrder + 1)
    },
    ForAll(
        _sibItemsDn As _sibDn,
        Patch(
            'FitGap Items',
            LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _sibDn.ItemId),
            {
                Ordem: If(
                    _sibDn.ItemId = _curRowDn.ItemId,
                    _curRowDn.ItemOrder + 1,
                    _sibDn.ItemId = _nextItDn.ItemId,
                    _curRowDn.ItemOrder,
                    _sibDn.ItemOrder
                )
            }
        )
    );
    Set(varMovingItemId, ${BLANK_GUID_FX});
    ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_curRowDn.ReqId")), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Refresh('Item de Cronogramas');
    ${indentLines(stripSemi(fxReloadProjectSchedule()), 4)};
    Set(varStatus, "Item Fit-Gap movido para baixo e renumerado.")
)`
                ),
                12
            ).trimStart()},
            Set(varStatus, "O item " & Coalesce(ThisItem.ItemCode, ThisItem.ReqCode) & " já é o último deste requisito.")
        )
    )
)`;

    const dropItemHereFx = `With(
    {
        _srcIt: LookUp(colProjItems, ItemId = varMovingItemId),
        _dstReqId: ThisItem.ReqId,
        _dstOrder: ThisItem.ItemOrder,
        _dstItemId: ThisItem.ItemId
    },
    If(
        !IsBlank(_srcIt) && _srcIt.ItemId <> _dstItemId,
        ${indentLines(
            fxWithActionFeedback(
                "\"Movendo item Fit-Gap e renumerando...\"",
                "\"Item reposicionado com sucesso!\"",
                `With(
    {
        _srcReqId: _srcIt.ReqId,
        _srcOrder: _srcIt.ItemOrder,
        _srcItemId: _srcIt.ItemId
    },
    If(
        _srcReqId = _dstReqId,
        With(
            {
                _sameSibs: Sort(Filter(colProjItems, ReqId = _dstReqId), ItemOrder, SortOrder.Ascending)
            },
            ForAll(
                _sameSibs As _sSib,
                Patch(
                    'FitGap Items',
                    LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _sSib.ItemId),
                    {
                        Ordem: If(
                            _sSib.ItemId = _srcItemId,
                            _dstOrder,
                            _srcOrder < _dstOrder && _sSib.ItemOrder > _srcOrder && _sSib.ItemOrder <= _dstOrder,
                            _sSib.ItemOrder - 1,
                            _srcOrder > _dstOrder && _sSib.ItemOrder >= _dstOrder && _sSib.ItemOrder < _srcOrder,
                            _sSib.ItemOrder + 1,
                            _sSib.ItemOrder
                        )
                    }
                )
            );
            Set(varMovingItemId, ${BLANK_GUID_FX});
            ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_dstReqId")), 12)};
            ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 12)};
            Refresh('Item de Cronogramas');
            ${indentLines(stripSemi(fxReloadProjectSchedule()), 12)};
            Set(varStatus, "Item Fit-Gap reposicionado e códigos renumerados.")
        ),
        With(
            {
                _dstSibs: Sort(Filter(colProjItems, ReqId = _dstReqId), ItemOrder, SortOrder.Ascending),
                _srcRemSibs: Sort(Filter(colProjItems, ReqId = _srcReqId && ItemId <> _srcItemId), ItemOrder, SortOrder.Ascending)
            },
            ForAll(
                _dstSibs As _dSib,
                Patch(
                    'FitGap Items',
                    LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _dSib.ItemId),
                    {
                        Ordem: If(_dSib.ItemOrder >= _dstOrder, _dSib.ItemOrder + 1, _dSib.ItemOrder)
                    }
                )
            );
            Patch(
                'FitGap Items',
                LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _srcItemId),
                {
                    Ordem: _dstOrder,
                    Requisito: LookUp(Requisitos, Requisito = _dstReqId)
                }
            );
            If(
                CountRows(_srcRemSibs) > 0,
                ForAll(
                    Sequence(CountRows(_srcRemSibs)) As _remSeq,
                    With(
                        {
                            _remRow: Index(_srcRemSibs, _remSeq.Value)
                        },
                        Patch(
                            'FitGap Items',
                            LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _remRow.ItemId),
                            {
                                Ordem: _remSeq.Value
                            }
                        )
                    )
                )
            );
            Set(varMovingItemId, ${BLANK_GUID_FX});
            ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_srcReqId")), 12)};
            ${indentLines(stripSemi(fxNormalizeReqItemsOrder("_dstReqId")), 12)};
            ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_dstReqId")), 12)};
            If(
                !IsBlank(LookUp(Requisitos, Requisito = _srcReqId).Requisito),
                If(
                    CountRows(Filter(colProjItems, ReqId = _srcReqId)) = 0,
                    ForAll(
                        ForAll(
                            Filter('Estimativas de Atividade', Requisito.Requisito = _srcReqId) As _mvZeroEst0,
                            { EstId: _mvZeroEst0.'Estimativa de Atividade' }
                        ) As _mvZeroEst,
                        RemoveIf('Item de Cronogramas', 'Estimativa de Atividade'.'Estimativa de Atividade' = _mvZeroEst.EstId)
                    );
                    RemoveIf('Estimativas de Atividade', Requisito.Requisito = _srcReqId),
                    ${indentLines(stripSemi(fxSyncRequirementEstimatesUpsertOnly("_srcReqId")), 20)}
                )
            );
            Refresh('Estimativas de Atividade');
            ${indentLines(stripSemi(fxReloadProjectEstimates()), 12)};
            ${indentLines(stripSemi(fxRecalculateMemory()), 12)};
            ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 12)};
            Refresh('Item de Cronogramas');
            ${indentLines(stripSemi(fxReloadProjectSchedule()), 12)};
            Set(varStatus, "Item Fit-Gap movido entre requisitos e estimativas atualizadas.")
        )
    )
)`
            ),
            8
        ).trimStart()},
        Set(varMovingItemId, ${BLANK_GUID_FX})
    )
)`;

    const filteredItemsExpr = `Filter(
    colProjItems,
    (IsBlank(varSelectedReqId) || ReqId = varSelectedReqId) &&
    (IsBlank(Trim(s02_txtItemSearch.Text)) || Lower(Trim(s02_txtItemSearch.Text)) in Lower(Coalesce(ItemCode, "") & " " & Coalesce(Description, "") & " " & Coalesce(Title, "") & " " & Coalesce(ReqCode, "") & " " & Coalesce(ReqTitle, "") & " " & Coalesce(Platform, "") & " " & Coalesce(Category, ""))) &&
    (IsBlank(s02_ddFilterCat.Selected.Value) || s02_ddFilterCat.Selected.Value = "Todas as categorias" || Lower(Trim(Category)) = Lower(Trim(s02_ddFilterCat.Selected.Value))) &&
    (IsBlank(s02_ddFilterComp.Selected.Value) || s02_ddFilterComp.Selected.Value = "Todas as complexidades" || Lower(Trim(Complexity)) = Lower(Trim(s02_ddFilterComp.Selected.Value)))
)`;

    const filteredItemsCountFx = `CountRows(\n${indentLines(filteredItemsExpr, 4)}\n)`;

    const clearItemFiltersFx = `Set(varFitGapSearch, "");
Set(varFitGapFilterCat, "Todas as categorias");
Set(varFitGapFilterComp, "Todas as complexidades");
Reset(s02_txtItemSearch);
Reset(s02_ddFilterCat);
Reset(s02_ddFilterComp);
Set(varStatus, "Filtros de busca de itens Fit-Gap limpos.")`;

    const toggleAllItemsFx = `With(
    {
        _visItems: ${indentLines(filteredItemsExpr, 8).trim()}
    },
    If(
        CountRows(colSelectedItemIds) > 0,
        Clear(colSelectedItemIds);
        Set(varStatus, "Seleção em lote limpa."),
        If(
            CountRows(_visItems) > 0,
            ClearCollect(
                colSelectedItemIds,
                ForAll(
                    Filter(_visItems, !IsBlank(ItemId)) As _vi,
                    { ItemId: _vi.ItemId }
                )
            );
            Set(varStatus, CountRows(colSelectedItemIds) & " item(ns) selecionado(s) para edição em lote.")
        )
    )
)`;

    const toggleRowItemFx = `If(
    !IsBlank(LookUp(colSelectedItemIds, ItemId = ThisItem.ItemId)),
    RemoveIf(colSelectedItemIds, ItemId = ThisItem.ItemId),
    If(!IsBlank(ThisItem.ItemId), Collect(colSelectedItemIds, { ItemId: ThisItem.ItemId }))
)`;

    const applyBatchItemsFx = `If(
    CountRows(colSelectedItemIds) = 0,
    Set(varStatus, "Selecione ao menos um item Fit-Gap para aplicar a edição em lote."),
    Set(varActionModalTitle, "Atualizando itens em lote...");
    Set(varActionModalDoneTitle, "Itens atualizados em lote!");
    Set(varActionDoneTick, false);
    Set(varActionModalPhase, "LOADING");
    With(
        {
            _bCat: Coalesce(s02_ddBatchCat.Selected.Value, "Desenvolvimento"),
            _bComp: Coalesce(s02_ddBatchComp.Selected.Value, "Média"),
            _bPlat: Coalesce(s02_ddBatchPlat.Selected.Value, "Dynamics 365 Sales"),
            _bTotal: CountRows(colSelectedItemIds)
        },
        ForAll(
            colSelectedItemIds As _selIt,
            If(
                !IsBlank(LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _selIt.ItemId).'FitGap Item (atos_fitgapitemid)'),
                Patch(
                    'FitGap Items',
                    LookUp('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _selIt.ItemId),
                    {
                        Categoria: _bCat,
                        Complexidade: _bComp,
                        'Plataforma ou recurso': _bPlat
                    }
                )
            )
        );
        Clear(colSelectedItemIds);
        Refresh('FitGap Items');
        ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Set(varStatus, _bTotal & " item(ns) atualizado(s) em lote (" & _bCat & " • " & _bComp & ").")
    );
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true)
)`;

    const insertAcceleratorPackFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de inserir um pacote padrão no escopo."),
    Set(varActionModalTitle, "Inserindo pacote padrão de requisitos...");
    Set(varActionModalDoneTitle, "Pacote inserido com sucesso!");
    Set(varActionDoneTick, false);
    Set(varActionModalPhase, "LOADING");
    With(
        {
            _pkId: ThisItem.PackId,
            _pkTitle: ThisItem.PackTitle,
            _newRqCode: "RQ-" & Text(CountRows(colProjReqs) + 1),
            _newRqTitle: ThisItem.ReqTitle,
            _newRqOrd: CountRows(colProjReqs) + 1
        },
        Set(
            varSelectedReqId,
            Patch(
                Requisitos,
                Defaults(Requisitos),
                {
                    'Código RQ': _newRqCode,
                    Título: _newRqTitle,
                    Ordem: _newRqOrd,
                    'Tipo Fit-Gap': "Gap",
                    Projeto: LookUp(Projetos, Projeto = varCurrentProjectId)
                }
            ).Requisito
        );
        Refresh(Requisitos);
        With(
            {
                _packItems: Filter(colAcceleratorItems, PackId = _pkId)
            },
            If(
                !IsBlank(varSelectedReqId) && CountRows(_packItems) > 0,
                ForAll(
                    Sequence(CountRows(_packItems)) As _pkSeq,
                    With(
                        {
                            _pkIt: Index(_packItems, _pkSeq.Value)
                        },
                        Patch(
                            'FitGap Items',
                            Defaults('FitGap Items'),
                            {
                                'FitGap Item (atos_fitgapitem)': Left(_pkIt.Title, 95),
                                Descrição: _pkIt.Title,
                                Ordem: _pkSeq.Value,
                                'Código do Item': Left(_newRqCode & "." & Text(_pkSeq.Value), 48),
                                'Plataforma ou recurso': _pkIt.Platform,
                                Categoria: _pkIt.Category,
                                Complexidade: _pkIt.Complexity,
                                Requisito: LookUp(Requisitos, Requisito = varSelectedReqId)
                            }
                        )
                    )
                );
                Refresh('FitGap Items')
            )
        );
        ${indentLines(stripSemi(fxNormalizeAndSyncReqsOrder()), 8)};
        If(
            !IsBlank(varSelectedReqId),
            ${indentLines(stripSemi(fxNormalizeReqItemsOrder("varSelectedReqId")), 12)};
            ${indentLines(stripSemi(fxSyncRequirementEstimates("varSelectedReqId")), 12)}
        );
        Set(varDraftItemReqLabel, _newRqCode & " — " & _newRqTitle);
        Reset(s02_ddReq);
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Refresh('Item de Cronogramas');
        ${indentLines(stripSemi(fxReloadProjectSchedule()), 8)};
        Set(varShowTemplatesModal, false);
        Set(varStatus, "Pacote '" & _pkTitle & "' inserido com sucesso.")
    );
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true)
)`;

    const detailTitleFx = `"ITENS FIT-GAP (" & CountRows(\n${indentLines(filteredItemsExpr, 4)}\n) & ")" & If(!IsBlank(varSelectedReqId), "  •  RQ: " & Coalesce(LookUp(colProjReqs, ReqId = varSelectedReqId).'Código RQ', ""), "")`;

    const bodyYaml = `    s02_cntScopeToolbar As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =52
        Width: =1326
        X: =20
        Y: =112

        s02_lblScopeSummary As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =32
            Size: =8.8
            Text: =CountRows(colProjReqs) & " requisito(s)  •  " & CountRows(colProjItems) & " item(ns) Fit-Gap  •  " & Text(Coalesce(varTotalDirectAvgHours, 0), "0.0") & " h diretas médias"
            Width: =334
            X: =12
            Y: =10

        s02_btnScopeTechBadge As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            DisplayMode: =DisplayMode.View
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            RadiusBottomLeft: =15
            RadiusBottomRight: =15
            RadiusTopLeft: =15
            RadiusTopRight: =15
            Size: =7.4
            Text: ="Tecnologia: Dynamics 365 & Power Platform"
            Width: =232
            X: =352
            Y: =11

        s02_btnOpenSupportDocs As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openSupportDocsFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Anexos de Apoio (" & Text(CountRows(Filter(colProjectAttachments, Category = "Apoio PM"))) & ")"
            Width: =174
            X: =592
            Y: =9

        s02_btnOpenTemplates As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            DisplayMode: =${editScopeDisplayModeFx}
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
            OnSelect: |-
                =Set(varShowProjMetaModal, false);
                Set(varShowItemDrawer, false);
                Set(varShowSupportDocs, false);
                Set(varShowTemplatesModal, true)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.3
            Text: ="+ Pacote Padrão"
            Width: =166
            X: =774
            Y: =9

        s02_btnGoOverview As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varShowProjMetaModal, false);
                Set(varShowItemDrawer, false);
                Set(varShowTemplatesModal, false);
                Set(varShowSupportDocs, false);
                Set(varOverviewTab, "RESUMO");
                Navigate(ScrOverview, ScreenTransition.Fade)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.3
            Text: ="Ver Resumo Executivo →"
            Width: =190
            X: =948
            Y: =9

        s02_btnOpenItemDrawer As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
            DisplayMode: =${editScopeDisplayModeFx}
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =34
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openNewItemDrawerFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9
            Text: ="+ Novo Item"
            Width: =168
            X: =1146
            Y: =9

    s02_cntMasterReqs As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =580
        Width: =400
        X: =20
        Y: =174

        s02_rectMasterHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =400
            X: =0
            Y: =0

        s02_lblMasterTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =9
            Text: ="REQUISITOS (" & CountRows(colProjReqs) & ")"
            Width: =246
            X: =12
            Y: =0

        s02_btnAllReqs As button:
            BorderThickness: =0
            Color: =If(IsBlank(varSelectedReqId), RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
            Fill: =If(IsBlank(varSelectedReqId), RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", `Set(varSelectedReqId, ${BLANK_GUID_FX})`, 12)}
            RadiusBottomLeft: =12
            RadiusBottomRight: =12
            RadiusTopLeft: =12
            RadiusTopRight: =12
            Size: =8
            Text: ="Todos (" & CountRows(colProjItems) & ")"
            Width: =120
            X: =268
            Y: =6

        s02_cntQuickReqBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(248, 245, 255, 1)
            Height: =50
            Width: =400
            X: =0
            Y: =38

            s02_txtReqCode As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Default: ="RQ-" & Text(CountRows(colProjReqs) + 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HintText: ="RQ-1"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Width: =74
                X: =10
                Y: =10

            s02_txtReqTitle As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =30
                HintText: ="Novo requisito..."
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Width: =212
                X: =90
                Y: =10

            s02_btnSaveReq As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveReqFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Text: ="+ Criar"
                Width: =82
                X: =308
                Y: =10

        s02_lblEmptyReqs As label:
            Align: =Align.Center
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =92
            Size: =8.5
            Text: ="Nenhum requisito cadastrado neste orçamento. Informe o título acima, clique em '+ Criar' ou utilize '+ Pacote Padrão'."
            Visible: =CountRows(colReqDirectSummary) = 0
            Width: =356
            X: =22
            Y: =210

        s02_galReqs As gallery.galleryVertical:
            Height: =490
            Items: =Sort(colReqDirectSummary, Order, SortOrder.Ascending)
            Layout: =Layout.Vertical
            TemplateFill: =If(varMovingReqId = ThisItem.ReqId, RGBA(224, 249, 255, 1), varSelectedReqId = ThisItem.ReqId, RGBA(243, 237, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =60
            Visible: =CountRows(colReqDirectSummary) > 0
            Width: =400
            X: =0
            Y: =88

            s02_rectMasterSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =400
                X: =0
                Y: =59

            s02_btnSelectReq As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =If(varSelectedReqId = ThisItem.ReqId, RGBA(127, 53, 253, 1), RGBA(90, 23, 154, 1))
                FontWeight: =FontWeight.Bold
                Height: =24
${yamlProp("OnSelect", selectReqRowFx, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: =ThisItem.Code
                Width: =62
                X: =8
                Y: =6

            s02_lblMasterReqMeta As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
${yamlProp("OnSelect", selectReqRowFx, 16)}
                Size: =7.3
                Text: =ThisItem.ItemCount & " it. • " & Text(ThisItem.Avg, "0.0") & "h"
                Width: =62
                X: =8
                Y: =34

            s02_lblMasterReqTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =48
${yamlProp("OnSelect", selectReqRowFx, 16)}
                Size: =8.2
                Text: =ThisItem.Title
                Width: =156
                X: =76
                Y: =6

            s02_btnReqDropHere As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", dropReqHereFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =2
                PaddingRight: =2
                PaddingTop: =0
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =7.2
                Text: ="Soltar aqui"
                Visible: =!IsBlank(varMovingReqId) && varMovingReqId <> ThisItem.ReqId
                Width: =68
                X: =236
                Y: =18

            s02_btnReqMovePick As button:
                BorderColor: =If(varMovingReqId = ThisItem.ReqId, RGBA(127, 240, 255, 1), RGBA(198, 182, 238, 1))
                BorderThickness: =1
                Color: =If(varMovingReqId = ThisItem.ReqId, RGBA(18, 4, 42, 1), RGBA(90, 23, 154, 1))
                DisplayMode: =If(CountRows(colReqDirectSummary) <= 1 || !(${canEditScopeExpr}), DisplayMode.Disabled, DisplayMode.Edit)
                Fill: =If(varMovingReqId = ThisItem.ReqId, RGBA(127, 240, 255, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =24
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", pickReqMoveFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: =If(varMovingReqId = ThisItem.ReqId, "✕", "⇅")
                Width: =24
                X: =308
                Y: =18

            s02_btnReqUp As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =If(CountRows(colReqDirectSummary) <= 1 || !(${canEditScopeExpr}), DisplayMode.Disabled, DisplayMode.Edit)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", moveReqUpFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: ="↑"
                Width: =24
                X: =336
                Y: =6

            s02_btnReqDown As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =If(CountRows(colReqDirectSummary) <= 1 || !(${canEditScopeExpr}), DisplayMode.Disabled, DisplayMode.Edit)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", moveReqDownFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: ="↓"
                Width: =24
                X: =336
                Y: =32

            s02_icoTrashReq As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Height: =20
                Icon: =Icon.Trash
${yamlProp("OnSelect", deleteReqFx, 16)}
                Width: =20
                X: =368
                Y: =20

    s02_cntDetailItems As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =580
        Width: =912
        X: =434
        Y: =174

        s02_rectDetailHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =38
            Width: =912
            X: =0
            Y: =0

        s02_btnToggleAllItems As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =If(CountRows(colSelectedItemIds) > 0, RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
            DisplayMode: =${editScopeDisplayModeFx}
            Fill: =If(CountRows(colSelectedItemIds) > 0, RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", toggleAllItemsFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =7.8
            Text: =If(CountRows(colSelectedItemIds) > 0, "Limpar (" & CountRows(colSelectedItemIds) & ")", "Selecionar Visíveis")
            Width: =138
            X: =12
            Y: =6

        s02_lblDetailTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =9
${yamlProp("Text", detailTitleFx, 12)}
            Width: =296
            X: =158
            Y: =0

        s02_btnCancelMove As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Fill: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", cancelMoveFx, 12)}
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =7.8
            Text: ="✕ Cancelar movimentação"
            Visible: =!IsBlank(varMovingReqId) || !IsBlank(varMovingItemId)
            Width: =170
            X: =462
            Y: =6

        s02_lblDetailHoursHdr As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="HORAS O / M / P   |   ORDEM & AÇÕES"
            Width: =260
            X: =640
            Y: =0

        s02_cntItemFilterBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(248, 245, 255, 1)
            Height: =44
            Width: =912
            X: =0
            Y: =38

            s02_txtItemSearch As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varFitGapSearch
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
                HintText: ="Buscar por descrição, código ou plataforma..."
                OnChange: =Set(varFitGapSearch, Self.Text)
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Width: =346
                X: =10
                Y: =6

            s02_ddFilterCat As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varFitGapFilterCat
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
                Items: =colCatFilterOpts
                OnChange: =Set(varFitGapFilterCat, Self.Selected.Value)
                Size: =8.2
                Value: =Value
                Width: =226
                X: =364
                Y: =6

            s02_ddFilterComp As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varFitGapFilterComp
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
                Items: =colCompFilterOpts
                OnChange: =Set(varFitGapFilterComp, Self.Selected.Value)
                Size: =8.2
                Value: =Value
                Width: =222
                X: =598
                Y: =6

            s02_btnClearItemFilters As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", clearItemFiltersFx, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: ="Limpar"
                Width: =74
                X: =828
                Y: =6

        s02_cntBatchBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(243, 235, 255, 1)
            Height: =46
            Visible: =CountRows(colSelectedItemIds) > 0
            Width: =912
            X: =0
            Y: =82

            s02_lblBatchCount As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                Size: =8.2
                Text: =CountRows(colSelectedItemIds) & " selecionado(s)"
                Width: =100
                X: =10
                Y: =7

            s02_ddBatchCat As dropdown:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varBatchCat
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
                Items: =colCategories
                OnChange: =Set(varBatchCat, Self.Selected.Value)
                Size: =8.2
                Value: =Value
                Width: =176
                X: =114
                Y: =7

            s02_ddBatchComp As dropdown:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varBatchComp
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
${yamlProp("Items", batchCompDropdownItemsFx, 16)}
                OnChange: =Set(varBatchComp, Self.Selected.Value)
                Size: =8.2
                Value: =Value
                Width: =160
                X: =296
                Y: =7

            s02_ddBatchPlat As dropdown:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varBatchPlatform
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(255, 255, 255, 1)
                Height: =32
                Items: =colPlatforms
                OnChange: =Set(varBatchPlatform, Self.Selected.Value)
                Size: =8.2
                Value: =Value
                Width: =220
                X: =462
                Y: =7

            s02_btnApplyBatchItems As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", applyBatchItemsFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8
                Text: ="Aplicar ao Lote"
                Width: =128
                X: =690
                Y: =7

            s02_btnClearBatchItems As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: |-
                    =Clear(colSelectedItemIds);
                    Set(varStatus, "Edição em lote cancelada.")
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8
                Text: ="Cancelar"
                Width: =78
                X: =824
                Y: =7

        s02_cntEmptyItems As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(232, 224, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =196
${yamlProp("Visible", `${filteredItemsCountFx} = 0`, 12)}
            Width: =612
            X: =150
            Y: =210

            s02_lblEmptyItemsTitle As label:
                Align: =Align.Center
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                Size: =11
                Text: ="Nenhum item Fit-Gap para exibir"
                Width: =564
                X: =24
                Y: =26

            s02_lblEmptyItemsSub As label:
                Align: =Align.Center
                Color: =RGBA(98, 86, 132, 1)
                Height: =58
                Size: =9
                Text: =If(CountRows(colProjReqs) = 0, "Adicione primeiro um requisito na coluna à esquerda (+ Criar) ou insira um '+ Pacote Padrão' em Dynamics 365 & Power Platform.", If(CountRows(colProjItems) > 0, "Nenhum item corresponde aos filtros atuais. Clique em 'Limpar' na barra de busca acima.", "Clique em '+ Novo Item' para cadastrar regras de negócio, automações, formulários, relatórios ou integrações deste requisito."))
                Width: =564
                X: =24
                Y: =60

            s02_btnEmptyAddItem As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openNewItemDrawerFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="+ Adicionar Item Fit-Gap"
                Visible: =CountRows(colProjReqs) > 0
                Width: =232
                X: =190
                Y: =132

        s02_galItems As gallery.galleryVertical:
            Height: =If(CountRows(colSelectedItemIds) > 0, 452, 498)
${yamlProp("Items", filteredItemsExpr, 12)}
            Layout: =Layout.Vertical
            TemplateFill: =If(varMovingItemId = ThisItem.ItemId, RGBA(224, 249, 255, 1), !IsBlank(varEditingItemKey) && ThisItem.RowKey = varEditingItemKey, RGBA(243, 237, 255, 1), !IsBlank(LookUp(colSelectedItemIds, ItemId = ThisItem.ItemId)), RGBA(246, 242, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =84
${yamlProp("Visible", `${filteredItemsCountFx} > 0`, 12)}
            Width: =912
            X: =0
            Y: =If(CountRows(colSelectedItemIds) > 0, 128, 82)

            s02_rectItemSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =912
                X: =0
                Y: =83

            s02_btnSelItem As button:
                BorderColor: =If(!IsBlank(LookUp(colSelectedItemIds, ItemId = ThisItem.ItemId)), RGBA(127, 53, 253, 1), RGBA(184, 168, 224, 1))
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =If(!IsBlank(LookUp(colSelectedItemIds, ItemId = ThisItem.ItemId)), RGBA(127, 53, 253, 1), RGBA(251, 250, 253, 1))
                FontWeight: =FontWeight.Bold
                Height: =26
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", toggleRowItemFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.5
                Text: =If(!IsBlank(LookUp(colSelectedItemIds, ItemId = ThisItem.ItemId)), "✓", "")
                Width: =26
                X: =10
                Y: =29

            s02_btnItemRqBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", editItemSelectFx, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.6
                Text: =Coalesce(If(!IsBlank(Trim(ThisItem.ItemCode)), ThisItem.ItemCode, Blank()), ThisItem.ReqCode)
                Width: =78
                X: =44
                Y: =8

            s02_btnItemPlatBadge As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =22
                HoverColor: =RGBA(90, 23, 154, 1)
                HoverFill: =RGBA(235, 226, 255, 1)
${yamlProp("OnSelect", editItemSelectFx, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.8
                Text: =ThisItem.Platform
                Width: =236
                X: =128
                Y: =8

            s02_btnItemCatBadge As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(102, 228, 246, 1)
${yamlProp("OnSelect", editItemSelectFx, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =7.8
                Text: =ThisItem.Category & " • " & ThisItem.Complexity
                Width: =232
                X: =370
                Y: =8

            s02_lblItemDescRow As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Normal
                Height: =44
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Size: =8.6
                Text: =ThisItem.Description
                Width: =558
                X: =44
                Y: =34

            s02_lblItemOmp As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Size: =8.4
                Text: =Text(ThisItem.Opt, "0.0") & " / " & Text(ThisItem.Avg, "0.0") & " / " & Text(ThisItem.Pess, "0.0") & " h"
                Width: =114
                X: =608
                Y: =23

            s02_btnItemDropHere As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", dropItemHereFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =2
                PaddingRight: =2
                PaddingTop: =0
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =7.3
                Text: ="Soltar aqui"
                Visible: =!IsBlank(varMovingItemId) && varMovingItemId <> ThisItem.ItemId
                Width: =72
                X: =728
                Y: =29

            s02_btnItemMovePick As button:
                BorderColor: =If(varMovingItemId = ThisItem.ItemId, RGBA(127, 240, 255, 1), RGBA(198, 182, 238, 1))
                BorderThickness: =1
                Color: =If(varMovingItemId = ThisItem.ItemId, RGBA(18, 4, 42, 1), RGBA(90, 23, 154, 1))
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =If(varMovingItemId = ThisItem.ItemId, RGBA(127, 240, 255, 1), RGBA(246, 242, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =26
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", pickItemMoveFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: =If(varMovingItemId = ThisItem.ItemId, "✕", "⇅")
                Width: =24
                X: =804
                Y: =29

            s02_btnItemUp As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", moveItemUpFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: ="↑"
                Width: =24
                X: =832
                Y: =14

            s02_btnItemDown As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", moveItemDownFx, 16)}
                PaddingBottom: =0
                PaddingLeft: =0
                PaddingRight: =0
                PaddingTop: =0
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8
                Text: ="↓"
                Width: =24
                X: =832
                Y: =44

            s02_icoEditItem As icon.Edit:
                Color: =RGBA(90, 23, 154, 1)
                Height: =20
                Icon: =Icon.Edit
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Width: =20
                X: =860
                Y: =31

            s02_icoTrashItem As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Height: =20
                Icon: =Icon.Trash
${yamlProp("OnSelect", deleteItemFx, 16)}
                Width: =20
                X: =884
                Y: =31`;

    const overlayYaml = `    s02_cntItemDrawerOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.58)
        Height: =768
        Visible: =varShowItemDrawer
        Width: =1366
        X: =0
        Y: =0

        s02_btnDrawerBackdrop As button:
            BorderThickness: =0
            Color: =RGBA(0, 0, 0, 0)
            Fill: =RGBA(0, 0, 0, 0)
            Height: =768
            HoverColor: =RGBA(0, 0, 0, 0)
            HoverFill: =RGBA(0, 0, 0, 0)
            OnSelect: =Set(varShowItemDrawer, false)
            PressedColor: =RGBA(0, 0, 0, 0)
            PressedFill: =RGBA(0, 0, 0, 0)
            Text: =""
            Width: =786
            X: =0
            Y: =0

        s02_cntItemDrawer As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =768
            Width: =580
            X: =786
            Y: =0

            s02_rectDrawerHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =56
                Width: =580
                X: =0
                Y: =0

            s02_lblDrawerTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =26
                Size: =11.5
                Text: =If(IsBlank(varEditingItemKey), "Novo Item Fit-Gap", "Editar Item Fit-Gap")
                Width: =480
                X: =24
                Y: =7

            s02_lblDrawerSub As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
                Text: ="Escopo avaliado em Dynamics 365 & Power Platform"
                Width: =480
                X: =24
                Y: =32

            s02_btnCloseDrawerHdr As button:
                BorderColor: =RGBA(90, 23, 154, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowItemDrawer, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =10
                Text: ="✕"
                Width: =36
                X: =520
                Y: =11

            s02_lblItemReqCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Requisito (RQ)"
                Width: =532
                X: =24
                Y: =70

            s02_ddReq As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDraftItemReqLabel
                DisplayMode: =${viewOrEditScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
${yamlProp("Items", reqDropdownItemsFx, 16)}
                Size: =9.5
                Value: =Value
                Width: =532
                X: =24
                Y: =92

            s02_lblItemPlatCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Solução Dynamics 365 / Power Platform"
                Width: =532
                X: =24
                Y: =138

            s02_ddPlatform As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDraftItemPlatform
                DisplayMode: =${viewOrEditScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
${yamlProp("Items", platformItemsFx, 16)}
                Size: =9.5
                Value: =Value
                Width: =532
                X: =24
                Y: =160

            s02_lblItemCatCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Categoria Fit-Gap"
                Width: =258
                X: =24
                Y: =206

            s02_ddCat As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDraftItemCat
                DisplayMode: =${viewOrEditScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Items: =colCategories
                Size: =9.5
                Value: =Value
                Width: =258
                X: =24
                Y: =228

            s02_lblItemCompCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Complexidade"
                Width: =258
                X: =298
                Y: =206

            s02_ddComp As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDraftItemComp
                DisplayMode: =${viewOrEditScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
${yamlProp("Items", compDropdownItemsFx, 16)}
                Size: =9.5
                Value: =Value
                Width: =258
                X: =298
                Y: =228

            s02_rectPreviewCard As rectangle:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderStyle: =BorderStyle.Solid
                BorderThickness: =1
                Fill: =RGBA(244, 239, 255, 1)
                Height: =52
                Width: =532
                X: =24
                Y: =278

            s02_lblItemHoursPreview As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =52
                PaddingLeft: =14
                PaddingRight: =14
                Size: =8.5
${yamlProp("Text", itemHoursPreviewFx, 16)}
                Width: =532
                X: =24
                Y: =278

            s02_lblItemDescCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                Size: =8.5
                Text: ="Descrição Técnica e Funcional do Item Fit-Gap"
                Width: =532
                X: =24
                Y: =340

            s02_txtItemDesc As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varDraftItemDesc
                DisplayMode: =${viewOrEditScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =296
                HintText: ="Descreva a regra de negócio, automação, formulário, relatório ou integração..."
                Mode: =TextMode.MultiLine
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.5
                Width: =532
                X: =24
                Y: =364

            s02_rectDrawerFooterSep As rectangle:
                Fill: =RGBA(225, 216, 245, 1)
                Height: =1
                Width: =580
                X: =0
                Y: =670

            s02_btnCancelItem As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                FontWeight: =FontWeight.Semibold
                Height: =38
                HoverColor: =RGBA(90, 23, 154, 1)
                HoverFill: =RGBA(240, 234, 255, 1)
${yamlProp("OnSelect", clearItemFormFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.8
                Text: ="Limpar"
                Width: =118
                X: =24
                Y: =682

            s02_btnCloseDrawer As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(55, 45, 82, 1)
                Fill: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =38
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(244, 239, 255, 1)
                OnSelect: =Set(varShowItemDrawer, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.8
                Text: ="Cancelar"
                Width: =124
                X: =280
                Y: =682

            s02_btnSaveItem As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editScopeDisplayModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveItemFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9.2
                Text: ="Salvar Item"
                Width: =142
                X: =414
                Y: =682

    s02_cntTemplatesOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.62)
        Height: =768
        Visible: =varShowTemplatesModal
        Width: =1366
        X: =0
        Y: =0

        s02_cntTemplatesModal As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(255, 255, 255, 1)
            Height: =520
            Visible: =varShowTemplatesModal
            Width: =880
            X: =243
            Y: =124

            s02_rectTemplatesHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =54
                Width: =880
                X: =0
                Y: =0

            s02_lblTemplatesTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =11
                Text: ="Biblioteca de Pacotes Padrão — Dynamics 365 & Power Platform"
                Width: =720
                X: =20
                Y: =6

            s02_lblTemplatesSub As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
                Text: ="Selecione um acelerador para criar automaticamente o requisito e seus itens pré-calibrados"
                Width: =720
                X: =20
                Y: =30

            s02_btnCloseTemplates As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowTemplatesModal, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Fechar"
                Width: =96
                X: =764
                Y: =11

            s02_galAccelPacks As gallery.galleryVertical:
                Height: =438
                Items: =colAcceleratorPacks
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =82
                Width: =848
                X: =16
                Y: =66

                s02_rectPackSep As rectangle:
                    Fill: =RGBA(235, 228, 248, 1)
                    Height: =1
                    Width: =848
                    X: =0
                    Y: =81

                s02_lblPackTitle As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =24
                    Size: =9.8
                    Text: =ThisItem.PackTitle
                    Width: =520
                    X: =14
                    Y: =10

                s02_btnPackCountBadge As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =24
                    RadiusBottomLeft: =12
                    RadiusBottomRight: =12
                    RadiusTopLeft: =12
                    RadiusTopRight: =12
                    Size: =7.8
                    Text: =ThisItem.ItemCount & " itens"
                    Width: =104
                    X: =542
                    Y: =10

                s02_lblPackSummary As label:
                    Color: =RGBA(98, 86, 132, 1)
                    FontWeight: =FontWeight.Normal
                    Height: =38
                    Size: =8.5
                    Text: =ThisItem.PackSummary
                    Width: =632
                    X: =14
                    Y: =36

                s02_btnInsertPack As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =${editScopeDisplayModeFx}
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =38
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", insertAcceleratorPackFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8.5
                    Text: ="Inserir no Escopo"
                    Width: =170
                    X: =664
                    Y: =22

    s02_cntSupportDocsOverlay As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(18, 4, 42, 0.62)
        Height: =768
        Visible: =Coalesce(varShowSupportDocs, false)
        Width: =1366
        X: =0
        Y: =0

        s02_cntSupportDocsModal As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =2
            Fill: =RGBA(255, 255, 255, 1)
            Height: =580
            Visible: =Coalesce(varShowSupportDocs, false)
            Width: =880
            X: =243
            Y: =94

            s02_rectSupportDocsHdr As rectangle:
                Fill: =RGBA(18, 4, 42, 1)
                Height: =52
                Width: =880
                X: =0
                Y: =0

            s02_lblSupportDocsTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =10.8
                Text: ="Anexos de Suporte p/ Estimativa (" & Text(CountRows(Filter(colProjectAttachments, Category = "Apoio PM"))) & ")"
                Width: =640
                X: =20
                Y: =6

            s02_lblSupportDocsSub As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
                Size: =7.8
                Text: ="Documentos de apoio (RFP, escopo, planilhas e referências) vinculados ao orçamento"
                Width: =640
                X: =20
                Y: =28

            s02_btnRefreshSupportDocs As button:
                BorderColor: =RGBA(127, 240, 255, 1)
                BorderThickness: =1
                Color: =RGBA(127, 240, 255, 1)
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Semibold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", fxReloadProjectAttachments(), 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: ="Atualizar"
                Width: =92
                X: =672
                Y: =10

            s02_btnCloseSupportDocs As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: =Set(varShowSupportDocs, false)
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Fechar"
                Width: =92
                X: =772
                Y: =10

            s02_lblSupportDocsEmpty As label:
                Align: =Align.Center
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =48
                Size: =9.5
                Text: ="Nenhum anexo de apoio cadastrado neste orçamento."
                Visible: =CountRows(Filter(colProjectAttachments, Category = "Apoio PM")) = 0
                Width: =840
                X: =20
                Y: =156

            s02_galSupportDocs As gallery.galleryVertical:
                Height: =288
                Items: =Filter(colProjectAttachments, Category = "Apoio PM")
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =56
                Visible: =CountRows(Filter(colProjectAttachments, Category = "Apoio PM")) > 0
                Width: =848
                X: =16
                Y: =62

                s02_rectSupDocSep As rectangle:
                    Fill: =RGBA(235, 228, 248, 1)
                    Height: =1
                    Width: =848
                    X: =0
                    Y: =55

                s02_lblSupDocName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =9.2
                    Text: =ThisItem.FileName
                    Width: =680
                    X: =12
                    Y: =6

                s02_lblSupDocMeta As label:
                    Color: =RGBA(98, 86, 132, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =20
                    Size: =7.8
                    Text: =If(ThisItem.SizeKb > 0, Text(ThisItem.SizeKb, "0.0") & " KB  •  ", "") & "Enviado por: " & Coalesce(ThisItem.UploadedBy, "-") & "  •  " & Coalesce(ThisItem.UploadedAt, "-")
                    Width: =690
                    X: =12
                    Y: =28

                s02_btnDlSupportDoc As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =32
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", downloadSupportDocFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8.5
                    Text: ="Baixar"
                    Width: =116
                    X: =716
                    Y: =12

            s02_rectSupUploadSep As rectangle:
                Fill: =RGBA(225, 216, 245, 1)
                Height: =1
                Width: =880
                X: =0
                Y: =358

            s02_lblSupUploadCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.5
                Text: ="Adicionar Novos Documentos de Apoio (RFP, Escopo, Planilhas)"
                Width: =840
                X: =20
                Y: =368

            s02_attSupportUpload As attachments:
                AddAttachmentText: ="Anexar documento de apoio"
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${supportUploadDisplayModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =118
                MaxAttachments: =6
                MaxAttachmentSize: =7
                NoAttachmentsText: ="Nenhum arquivo de apoio anexado"
                Size: =8.5
                Width: =840
                X: =20
                Y: =392

            s02_lblSupUploadHint As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =36
                Size: =7.8
                Text: =If(${canUploadSupportExpr}, "Selecione os arquivos acima e clique em 'Salvar Anexos de Apoio'.", If(Coalesce(varStage, "Em Estimativa") = "Go", "Orçamento congelado no Go: anexos de apoio somente leitura para este perfil.", Coalesce(varStage, "Em Estimativa") = "No-Go", "Orçamento encerrado (No-Go): anexos de apoio somente leitura.", "Envio de novos anexos habilitado para PM/Arquitetura ou para o Analista na etapa Em Estimativa."))
                Width: =590
                X: =20
                Y: =524

            s02_btnSaveSupportUpload As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${supportUploadDisplayModeFx}
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", saveSupportUploadFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.8
                Text: ="Salvar Anexos de Apoio"
                Width: =236
                X: =624
                Y: =524`;

    const extraResetFx = [
        "Reset(s02_txtReqCode);",
        "Reset(s02_txtReqTitle);",
        "Reset(s02_txtItemSearch);",
        "Reset(s02_ddFilterCat);",
        "Reset(s02_ddFilterComp);",
        "Reset(s02_ddBatchCat);",
        "Reset(s02_ddBatchComp);",
        "Reset(s02_ddBatchPlat);",
        "Reset(s02_ddReq);",
        "Reset(s02_ddPlatform);",
        "Reset(s02_ddCat);",
        "Reset(s02_ddComp);",
        "Reset(s02_txtItemDesc);",
        "Reset(s02_attSupportUpload);"
    ].join("\n");

    return renderWorkspaceShell("s02", 1, {
        screenName: "ScrFitGap",
        extraResetFx,
        extraOnVisibleFx: `Set(varShowItemDrawer, false);\nSet(varShowTemplatesModal, false);\nSet(varShowSupportDocs, false);\nSet(varMovingReqId, ${BLANK_GUID_FX});\nSet(varMovingItemId, ${BLANK_GUID_FX})`,
        bodyYaml,
        overlayYaml
    });
}

module.exports = {
    buildScrFitGap
};
