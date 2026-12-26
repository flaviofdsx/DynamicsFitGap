"use strict";

/**
 * Etapa 1 do Workspace — Tela Escopo & Fit-Gap (ScrFitGap, prefixo "s02").
 *
 * Controles nativos em largura total (1366 x 768) e zero jargão técnico:
 *   - renderWorkspaceShell("s02", 1, ...)
 *   - s02_cntScopeToolbar (X=20, Y=112, Width=1326, Height=52): resumo ao vivo, badge tecnológico,
 *     s02_btnGoOverview ("Ver Resumo Executivo →") e s02_btnOpenItemDrawer ("+ Novo Item")
 *   - s02_cntMasterReqs (X=20, Y=174, Width=400, Height=580): header escuro com s02_btnAllReqs,
 *     faixa rápida de criação de RQ (s02_txtReqCode, s02_txtReqTitle, s02_btnSaveReq) e s02_galReqs
 *   - s02_cntDetailItems (X=434, Y=174, Width=912, Height=580): header escuro, estado vazio orientativo
 *     e s02_galItems (TemplateSize=84) abrindo a gaveta lateral ao clicar na linha ou em s02_icoEditItem
 *   - s02_cntItemDrawerOverlay (0,0,1366,768) + s02_cntItemDrawer (X=786, Y=0, Width=580, Height=768)
 */

const { BLANK_GUID_FX, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell } = require("./shell");
const {
    fxReloadProjectReqs,
    fxReloadProjectItemsRaw,
    fxReloadProjectEstimates,
    fxRecalculateMemory,
    fxSyncRequirementEstimatesUpsertOnly,
    fxSyncRequirementEstimates,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function buildScrFitGap() {
    const saveReqFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de adicionar requisitos ao escopo."),
    With(
        {
            _codeIn: If(
                IsBlank(Trim(s02_txtReqCode.Text)),
                "RQ-" & Text(CountRows(colProjReqs) + 1, "00"),
                Upper(Trim(s02_txtReqCode.Text))
            ),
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
        ${indentLines(stripSemi(fxReloadProjectReqs()), 8)};
        Set(varDraftItemReqLabel, _codeIn & " — " & _titleIn);
        Reset(s02_ddReq);
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
        ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 8)};
        Reset(s02_txtReqCode);
        Reset(s02_txtReqTitle);
        Set(varStatus, "Requisito '" & _codeIn & " — " & _titleIn & "' adicionado ao escopo.")
    )
)`;

    const reqDropdownItemsFx = `ForAll(
    colProjReqs As _rqOpt,
    {
        Label: Coalesce(_rqOpt.'Código RQ', "RQ-01") & " — " & Coalesce(_rqOpt.Título, ""),
        ReqId: _rqOpt.ReqId,
        ReqCode: Coalesce(_rqOpt.'Código RQ', "RQ-01")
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

    const itemHoursPreviewFx = `"Prévia de esforço (" & Coalesce(s02_ddCat.Selected.Value, "-") & " • " & Coalesce(s02_ddComp.Selected.Value, "-") & "):   Otimista " & Text(Coalesce(s02_ddComp.Selected.Opt, 0), "0.0") & " h   •   Média " & Text((Coalesce(s02_ddComp.Selected.Opt, 0) + Coalesce(s02_ddComp.Selected.Pess, 0)) / 2, "0.0") & " h   •   Pessimista " & Text(Coalesce(s02_ddComp.Selected.Pess, 0), "0.0") & " h"`;

    const clearItemFormFx = `With(
    {
        _prefRq: If(!IsBlank(varSelectedReqId), LookUp(colProjReqs, ReqId = varSelectedReqId), Blank())
    },
    Set(
        varDraftItemReqLabel,
        If(
            !IsBlank(_prefRq),
            Coalesce(_prefRq.'Código RQ', "RQ-01") & " — " & Coalesce(_prefRq.Título, ""),
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-01") & " — " & Coalesce(First(colProjReqs).Título, ""),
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
    Set(varShowItemDrawer, true)
)`;

    const saveItemFx = `If(
    IsBlank(varCurrentProjectId),
    Set(varStatus, "Selecione ou crie um orçamento antes de salvar um item Fit-Gap."),
    IsBlank(s02_ddReq.Selected.ReqId),
    Set(varStatus, "Selecione um requisito válido antes de salvar o item Fit-Gap."),
    With(
        {
            _targetReqId: s02_ddReq.Selected.ReqId,
            _targetReqCode: Coalesce(s02_ddReq.Selected.ReqCode, "RQ"),
            _targetReqLabel: Coalesce(s02_ddReq.Selected.Label, ""),
            _prevReqId: varEditingItemPrevReqId,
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
                    'Plataforma ou recurso': _platVal,
                    Categoria: _catVal,
                    Complexidade: _compVal,
                    Requisito: LookUp(Requisitos, Requisito = _targetReqId)
                }
            )
        );
        Refresh('FitGap Items');
        ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 8)};
        ${indentLines(stripSemi(fxRecalculateMemory()), 8)};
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
    )
)`;

    const deleteReqFx = `With(
    {
        _delRqId: ThisItem.ReqId,
        _delRqCode: ThisItem.Code
    },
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
    ${indentLines(stripSemi(fxReloadProjectReqs()), 4)};
    Set(
        varDraftItemReqLabel,
        If(
            CountRows(colProjReqs) > 0,
            Coalesce(First(colProjReqs).'Código RQ', "RQ-01") & " — " & Coalesce(First(colProjReqs).Título, ""),
            ""
        )
    );
    Reset(s02_ddReq);
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Requisito " & _delRqCode & " e seus itens foram removidos do escopo.")
)`;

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
Set(varShowItemDrawer, true);
Set(varStatus, "Editando item Fit-Gap de " & ThisItem.ReqCode & ".")`;

    const deleteItemFx = `With(
    {
        _itemId: ThisItem.ItemId,
        _itemReqId: ThisItem.ReqId,
        _itemReqCode: ThisItem.ReqCode,
        _deletedRowKey: ThisItem.RowKey
    },
    RemoveIf('FitGap Items', 'FitGap Item (atos_fitgapitemid)' = _itemId);
    If(
        varEditingItemKey = _deletedRowKey,
        Set(varEditingItemId, ${BLANK_GUID_FX});
        Set(varEditingItemKey, "");
        Set(varEditingItemPrevReqId, ${BLANK_GUID_FX});
        Set(varShowItemDrawer, false)
    );
    Refresh('FitGap Items');
    ${indentLines(stripSemi(fxReloadProjectItemsRaw()), 4)};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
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
    Set(varStatus, "Item Fit-Gap removido e estimativas recalculadas para " & _itemReqCode & ".")
)`;

    const filteredItemsCountFx = "CountRows(Filter(colProjItems, IsBlank(varSelectedReqId) || ReqId = varSelectedReqId))";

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
            Size: =9.5
            Text: =CountRows(colProjReqs) & " requisito(s)  •  " & CountRows(colProjItems) & " item(ns) Fit-Gap  •  " & Text(Coalesce(varTotalDirectAvgHours, 0), "0.0") & " h diretas médias"
            Width: =530
            X: =16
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
            Size: =8
            Text: ="Tecnologia: Dynamics 365 & Power Platform"
            Width: =294
            X: =556
            Y: =11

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
                Set(varOverviewTab, "RESUMO");
                Navigate(ScrOverview, ScreenTransition.Fade)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="Ver Resumo Executivo →"
            Width: =212
            X: =864
            Y: =9

        s02_btnOpenItemDrawer As button:
            BorderThickness: =0
            Color: =RGBA(18, 4, 42, 1)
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
            Size: =9.5
            Text: ="+ Novo Item"
            Width: =222
            X: =1088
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
                Color: =RGBA(18, 4, 42, 1)
                Default: ="RQ-" & Text(CountRows(colProjReqs) + 1, "00")
                Fill: =RGBA(255, 255, 255, 1)
                Height: =30
                HintText: ="RQ-01"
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
            Text: ="Nenhum requisito cadastrado neste orçamento. Informe o título acima e clique em '+ Criar' para iniciar o escopo."
            Visible: =CountRows(colReqDirectSummary) = 0
            Width: =356
            X: =22
            Y: =210

        s02_galReqs As gallery.galleryVertical:
            Height: =490
            Items: =colReqDirectSummary
            Layout: =Layout.Vertical
            TemplateFill: =If(varSelectedReqId = ThisItem.ReqId, RGBA(243, 237, 255, 1), RGBA(255, 255, 255, 1))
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
                Width: =68
                X: =10
                Y: =8

            s02_lblMasterReqMeta As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =18
${yamlProp("OnSelect", selectReqRowFx, 16)}
                Size: =7.5
                Text: =ThisItem.ItemCount & " it. • " & Text(ThisItem.Avg, "0.0") & "h"
                Width: =76
                X: =10
                Y: =35

            s02_lblMasterReqTitle As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =48
${yamlProp("OnSelect", selectReqRowFx, 16)}
                Size: =8.5
                Text: =ThisItem.Title
                Width: =270
                X: =88
                Y: =6

            s02_icoTrashReq As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =20
                Icon: =Icon.Trash
${yamlProp("OnSelect", deleteReqFx, 16)}
                Width: =20
                X: =366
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

        s02_lblDetailTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =9
            Text: ="ITENS FIT-GAP (" & ${filteredItemsCountFx} & ")" & If(!IsBlank(varSelectedReqId), "  •  Filtro: " & Coalesce(LookUp(colProjReqs, ReqId = varSelectedReqId).'Código RQ', ""), "")
            Width: =564
            X: =14
            Y: =0

        s02_lblDetailHoursHdr As label:
            Align: =Align.Right
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            Size: =8
            Text: ="HORAS O / M / P   |   AÇÕES"
            Width: =310
            X: =588
            Y: =0

        s02_cntEmptyItems As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(232, 224, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(251, 250, 253, 1)
            Height: =196
            Visible: =${filteredItemsCountFx} = 0
            Width: =612
            X: =150
            Y: =190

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
                Text: =If(CountRows(colProjReqs) = 0, "Adicione primeiro um requisito na coluna à esquerda (+ Criar) e em seguida detalhe as entregas em Dynamics 365 & Power Platform.", "Clique em '+ Novo Item' para cadastrar regras de negócio, automações, formulários, relatórios ou integrações deste requisito.")
                Width: =564
                X: =24
                Y: =60

            s02_btnEmptyAddItem As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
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
            Height: =540
            Items: =Filter(colProjItems, IsBlank(varSelectedReqId) || ReqId = varSelectedReqId)
            Layout: =Layout.Vertical
            TemplateFill: =If(!IsBlank(varEditingItemKey) && ThisItem.RowKey = varEditingItemKey, RGBA(243, 237, 255, 1), RGBA(255, 255, 255, 1))
            TemplatePadding: =0
            TemplateSize: =84
            Visible: =${filteredItemsCountFx} > 0
            Width: =912
            X: =0
            Y: =38

            s02_rectItemSep As rectangle:
                Fill: =RGBA(238, 233, 248, 1)
                Height: =1
                Width: =912
                X: =0
                Y: =83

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
                Size: =7.8
                Text: =ThisItem.ReqCode
                Width: =68
                X: =14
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
                Width: =268
                X: =90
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
                Width: =264
                X: =366
                Y: =8

            s02_lblItemDescRow As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Normal
                Height: =44
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Size: =8.8
                Text: =ThisItem.Description
                Width: =674
                X: =14
                Y: =34

            s02_lblItemOmp As label:
                Align: =Align.Right
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Size: =8.8
                Text: =Text(ThisItem.Opt, "0.0") & " / " & Text(ThisItem.Avg, "0.0") & " / " & Text(ThisItem.Pess, "0.0") & " h"
                Width: =136
                X: =696
                Y: =23

            s02_icoEditItem As icon.Edit:
                Color: =RGBA(90, 23, 154, 1)
                Height: =22
                Icon: =Icon.Edit
${yamlProp("OnSelect", editItemSelectFx, 16)}
                Width: =22
                X: =844
                Y: =31

            s02_icoTrashItem As icon.Trash:
                Color: =RGBA(180, 35, 24, 1)
                Height: =22
                Icon: =Icon.Trash
${yamlProp("OnSelect", deleteItemFx, 16)}
                Width: =22
                X: =876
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
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
${yamlProp("Items", reqDropdownItemsFx, 16)}
                Size: =9.5
                Value: =Label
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
                Y: =682`;

    const extraResetFx = [
        "Reset(s02_txtReqCode);",
        "Reset(s02_txtReqTitle);",
        "Reset(s02_ddReq);",
        "Reset(s02_ddPlatform);",
        "Reset(s02_ddCat);",
        "Reset(s02_ddComp);",
        "Reset(s02_txtItemDesc);"
    ].join("\n");

    return renderWorkspaceShell("s02", 1, {
        screenName: "ScrFitGap",
        extraResetFx,
        extraOnVisibleFx: "Set(varShowItemDrawer, false)",
        bodyYaml,
        overlayYaml
    });
}

module.exports = {
    buildScrFitGap
};
