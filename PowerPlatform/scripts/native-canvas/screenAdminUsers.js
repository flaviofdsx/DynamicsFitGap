"use strict";

/**
 * Hub Aba 6 — Administração de Usuários Multiperfil, Catálogos Globais (Perfis & Tarifas + Matriz de Complexidade),
 * Parâmetros Portáveis & Auditoria Push (ScrAdminUsers, prefixo "s10").
 *
 * Acesso restrito a varAuthIsAdmin via renderHubShell("s10", "ADMIN", ...):
 *   1. USUARIOS: Galeria filtrável de usuários + formulário multiperfil (5 toggles cumulativos)
 *   2. PERFIS: Catálogo corporativo global ARC/AD/PM (s10_galProfiles), sem Patch em Projetos
 *   3. COMPLEXIDADE: Matriz global de complexidade (s10_galRates), sem Patch em Projetos
 *   4. PARAMETROS: Configuração genérica e portável de ambiente + botão "Inicializar / Restaurar Master Data Padrão"
 *   5. AUDITORIA: Histórico completo de notificações push e decisões (Aprovada, Rejeitada, Pendente, Substituída, Informativa)
 */

const { indentLines, yamlProp, fxAdoBridgeUrlExpr } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxEnsureMasterDataInTenant,
    fxRefreshMasterCatalogs,
    fxReloadProjectEstimates,
    fxRecalculateMemory,
    fxRefreshUsersAndParams,
    fxRefreshMyPushNotifications
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function buildRoleToggleFx(roleCode) {
    const rolesOrder = ["ADMIN", "PM", "ANALISTA", "ARQUITETO", "SDM"];
    const tableEntries = rolesOrder
        .map((code) => {
            const flagExpr = `";${code};" in (";" & Upper(Trim(varEditUserRolesStr)) & ";")`;
            const nextExpr = code === roleCode ? `!(${flagExpr})` : flagExpr;
            return `                { C: "${code}", On: ${nextExpr} }`;
        })
        .join(",\n");

    return `With(
    {
        _nextRolesStr: Concat(
            Filter(
                Table(
${tableEntries}
                ),
                On
            ),
            C,
            ";"
        )
    },
    Set(varEditUserRolesStr, If(IsBlank(_nextRolesStr), "ANALISTA", _nextRolesStr))
)`;
}

function renderRoleToggleButton(ctrlName, roleCode, labelText, x, y, width) {
    const isSelExpr = `";${roleCode};" in (";" & Upper(Trim(varEditUserRolesStr)) & ";")`;
    const toggleFx = buildRoleToggleFx(roleCode);

    return `            ${ctrlName} As button:
                BorderColor: =If(${isSelExpr}, RGBA(127, 240, 255, 1), RGBA(198, 182, 238, 1))
                BorderThickness: =If(${isSelExpr}, 2, 1)
                Color: =If(${isSelExpr}, RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
                Fill: =If(${isSelExpr}, RGBA(90, 23, 154, 1), RGBA(244, 239, 255, 1))
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", toggleFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.2
                Text: =If(${isSelExpr}, "✓ ${labelText}", "${labelText}")
                Width: =${width}
                X: =${x}
                Y: =${y}`;
}

function buildScrAdminUsers() {
    const resetUserFormControlsFx = [
        "Reset(s10_txtUserName)",
        "Reset(s10_txtUserEmail)",
        "Reset(s10_ddUserTier)",
        "Reset(s10_txtUserBaseCapPct)",
        "Reset(s10_txtUserPass)",
        "Reset(s10_ddUserActive)",
        "Reset(s10_txtUserChatId)"
    ].join(";\n");

    const resetParamControlsFx = [
        "Reset(s10_ddPushMode)",
        "Reset(s10_txtSdmDefaultName)",
        "Reset(s10_txtSdmDefaultEmail)",
        "Reset(s10_txtArchExtraEmail)",
        "Reset(s10_txtSenderMailbox)",
        "Reset(s10_txtTestMailbox)",
        "Reset(s10_txtAdoOrgUrl)",
        "Reset(s10_txtAdoPat)",
        "Reset(s10_ddAdoDefaultMode)",
        "Reset(s10_txtAdoDefaultProject)",
        "Reset(s10_ddAdoProcess)",
        "Reset(s10_txtAdoWorkItemTypes)",
        "Reset(s10_txtAdoAreaBase)",
        "Reset(s10_txtDefaultDomain)",
        "Reset(s10_txtEnvBaseUrl)",
        "Reset(s10_txtChatWebhook)"
    ].join(";\n");

    const resetCatalogNewProfControlsFx = [
        "Reset(s10_txtNewProfName)",
        "Reset(s10_txtNewProfCost)",
        "Reset(s10_txtNewProfSale)",
        "Reset(s10_txtNewProfCap)"
    ].join(";\n");

    const extraResetFx = [
        "If(!(varAdminTab in [\"USUARIOS\", \"PERFIS\", \"COMPLEXIDADE\", \"PARAMETROS\", \"AUDITORIA\"]), Set(varAdminTab, \"USUARIOS\"))",
        "Reset(s10_txtUserFilter)",
        resetUserFormControlsFx,
        resetParamControlsFx,
        "Reset(s10_ddCompCat)",
        resetCatalogNewProfControlsFx
    ].join(";\n");

    const extraOnVisibleFx = [
        stripSemi(fxEnsureMasterDataInTenant()),
        stripSemi(fxRefreshUsersAndParams()),
        `If(
    IsBlank(Trim(varEditingUserGuidStr)),
    With(
        {
            _curLoggedUser: LookUp(colFitGapUsers, Lower(Trim(Email)) = Lower(Trim(varCurrentUserEmail)))
        },
        If(
            !IsBlank(_curLoggedUser) && !IsBlank(_curLoggedUser.UserGuidStr),
            Set(varEditingUserGuidStr, _curLoggedUser.UserGuidStr);
            Set(varEditUserName, _curLoggedUser.FullName);
            Set(varEditUserEmail, _curLoggedUser.Email);
            Set(varEditUserTier, If(!IsBlank(Trim(_curLoggedUser.Tier)), _curLoggedUser.Tier, "ARC06"));
            Set(varEditUserBaseCapPct, Text(Round(Coalesce(_curLoggedUser.BaseCapPct, If(Upper(Trim(_curLoggedUser.Tier)) in ["SDM", "ADMIN"], 0, 100)), 0)));
            Set(varEditUserPass, _curLoggedUser.AccessPass);
            Set(varEditUserActive, If(_curLoggedUser.ActiveFlag = "Não", "Não", "Sim"));
            Set(varEditUserChatId, _curLoggedUser.GoogleChatId);
            Set(varEditUserRolesStr, If(!IsBlank(Trim(_curLoggedUser.Roles)), _curLoggedUser.Roles, "ADMIN;ARQUITETO"));
            ${indentLines(resetUserFormControlsFx, 12).trimStart()}
        )
    )
)`,
        "Set(varAdminFeedback, \"\")",
        resetParamControlsFx
    ].join(";\n");

    const newUserActionFx = [
        "Set(varEditingUserGuidStr, \"\")",
        "Set(varEditUserName, \"\")",
        "Set(varEditUserEmail, \"\")",
        "Set(varEditUserTier, \"AD04\")",
        "Set(varEditUserBaseCapPct, \"100\")",
        "Set(varEditUserPass, \"Semantix@2026\")",
        "Set(varEditUserActive, \"Sim\")",
        "Set(varEditUserChatId, \"\")",
        "Set(varEditUserRolesStr, \"ANALISTA\")",
        "Set(varAdminFeedback, \"Modo de criação de novo usuário ativado.\")",
        resetUserFormControlsFx
    ].join(";\n");

    const editUserRowActionFx = [
        "Set(varEditingUserGuidStr, ThisItem.UserGuidStr)",
        "Set(varEditUserName, ThisItem.FullName)",
        "Set(varEditUserEmail, ThisItem.Email)",
        "Set(varEditUserTier, If(!IsBlank(Trim(ThisItem.Tier)), ThisItem.Tier, \"AD04\"))",
        "Set(varEditUserBaseCapPct, Text(Round(Coalesce(ThisItem.BaseCapPct, If(Upper(Trim(ThisItem.Tier)) in [\"SDM\", \"ADMIN\"], 0, 100)), 0)))",
        "Set(varEditUserPass, ThisItem.AccessPass)",
        "Set(varEditUserActive, If(ThisItem.ActiveFlag = \"Não\", \"Não\", \"Sim\"))",
        "Set(varEditUserChatId, ThisItem.GoogleChatId)",
        "Set(varEditUserRolesStr, If(!IsBlank(Trim(ThisItem.Roles)), ThisItem.Roles, \"ANALISTA\"))",
        "Set(varAdminFeedback, \"Editando usuário: \" & ThisItem.FullName)",
        resetUserFormControlsFx
    ].join(";\n");

    const saveUserActionFx = `With(
    {
        _uName: Trim(s10_txtUserName.Text),
        _uEmail: Lower(Trim(s10_txtUserEmail.Text)),
        _uTier: Upper(Trim(Coalesce(s10_ddUserTier.Selected.Value, "AD04"))),
        _uBaseCapPct: Min(
            100,
            Max(
                0,
                Round(
                    If(
                        IsBlank(Trim(s10_txtUserBaseCapPct.Text)),
                        If(Upper(Trim(Coalesce(s10_ddUserTier.Selected.Value, "AD04"))) in ["SDM", "ADMIN"], 0, 100),
                        IfError(Value(s10_txtUserBaseCapPct.Text), 100)
                    ),
                    2
                )
            )
        ),
        _uPass: If(IsBlank(Trim(s10_txtUserPass.Text)), "Semantix@2026", Trim(s10_txtUserPass.Text)),
        _uActive: Coalesce(s10_ddUserActive.Selected.Value, "Sim"),
        _uChat: Trim(s10_txtUserChatId.Text),
        _uRoles: If(IsBlank(Trim(varEditUserRolesStr)), "ANALISTA", Upper(Trim(varEditUserRolesStr)))
    },
    If(
        IsBlank(_uName) || IsBlank(_uEmail),
        Set(varAdminFeedback, "Informe obrigatoriamente o nome completo e o e-mail corporativo."),
        Set(varActionModalTitle, "Salvando cadastro e perfis do usuário...");
        Set(varActionModalDoneTitle, "Usuário salvo com sucesso!");
        Set(varActionDoneTick, false);
        Set(varActionModalPhase, "LOADING");
        With(
            {
                _savedUsrId: Patch(
                    'Usuários FitGap',
                    Coalesce(
                        If(
                            !IsBlank(Trim(varEditingUserGuidStr)),
                            LookUp('Usuários FitGap', 'Usuário FitGap' = GUID(Trim(varEditingUserGuidStr))),
                            Blank()
                        ),
                        LookUp('Usuários FitGap', Lower(Trim('E-mail')) = _uEmail),
                        Defaults('Usuários FitGap')
                    ),
                    {
                        'Nome completo': Left(_uName, 195),
                        'E-mail': Left(_uEmail, 195),
                        'Nível / Cargo': Left(_uTier, 45),
                        'Perfis de acesso': Left(_uRoles, 195),
                        'Capacidade base (%)': _uBaseCapPct,
                        'Senha de acesso': Left(_uPass, 195),
                        'Ativo': _uActive,
                        'Identificador Google Chat': Left(_uChat, 295)
                    }
                ).'Usuário FitGap'
            },
            Refresh('Usuários FitGap');
            ${indentLines(stripSemi(fxRefreshUsersAndParams()), 12)};
            If(!IsBlank(_savedUsrId), Set(varEditingUserGuidStr, Text(_savedUsrId)));
            Set(varEditUserBaseCapPct, Text(Round(_uBaseCapPct, 0)));
            Reset(s10_txtUserBaseCapPct);
            Set(varAdminFeedback, "Usuário '" & _uName & "' salvo com sucesso (" & _uRoles & ").");
            Set(varStatus, "Cadastro de usuários atualizado.")
        );
        Set(varActionModalPhase, "DONE");
        Set(varActionDoneTick, true)
    )
)`;

    const saveParamsActionFx = fxWithActionFeedback(
        "\"Salvando parâmetros do ambiente...\"",
        "\"Parâmetros salvos com sucesso!\"",
        `With(
    {
        _pMode: Coalesce(s10_ddPushMode.Selected.Value, "PUSH_ATIVO"),
        _pSdmName: If(IsBlank(Trim(s10_txtSdmDefaultName.Text)), "Fernando Guilhem", Trim(s10_txtSdmDefaultName.Text)),
        _pSdmEmail: If(IsBlank(Trim(s10_txtSdmDefaultEmail.Text)), "fernando.guilhem@semantix.ai", Lower(Trim(s10_txtSdmDefaultEmail.Text))),
        _pArchExtra: Lower(Trim(s10_txtArchExtraEmail.Text)),
        _pSender: Trim(s10_txtSenderMailbox.Text),
        _pTestMbx: Lower(Trim(s10_txtTestMailbox.Text)),
        _pDomain: If(IsBlank(Trim(s10_txtDefaultDomain.Text)), "@semantix.ai", Lower(Trim(s10_txtDefaultDomain.Text))),
        _pEnvUrl: Trim(s10_txtEnvBaseUrl.Text),
        _pWebhook: Trim(s10_txtChatWebhook.Text)
    },
    With(
        {
            _savedParamId: Patch(
                'Parâmetros FitGap',
                Coalesce(
                    If(
                        !IsBlank(Trim(varParamGuidStr)),
                        LookUp('Parâmetros FitGap', 'Parâmetro FitGap' = GUID(Trim(varParamGuidStr))),
                        Blank()
                    ),
                    LookUp('Parâmetros FitGap', 'Chave de configuração' = "GLOBAL"),
                    Defaults('Parâmetros FitGap')
                ),
                {
                    'Chave de configuração': "GLOBAL",
                    'Modo de disparo de e-mail': _pMode,
                    'Nome SDM padrão': Left(_pSdmName, 195),
                    'Caixa de correio SDM padrão': Left(_pSdmEmail, 245),
                    'Caixa adicional Validação Técnica': Left(_pArchExtra, 495),
                    'Caixa de correio remetente': Left(_pSender, 245),
                    'Caixa de correio de homologação': Left(_pTestMbx, 245),
                    'Domínio de e-mail padrão': Left(_pDomain, 115),
                    'URL base do ambiente': Left(_pEnvUrl, 295),
                    'Webhook Google Chat (Fase 2)': Left(_pWebhook, 495)
                }
            ).'Parâmetro FitGap'
        },
        Refresh('Parâmetros FitGap');
        ${indentLines(stripSemi(fxRefreshUsersAndParams()), 8)};
        If(!IsBlank(_savedParamId), Set(varParamGuidStr, Text(_savedParamId)));
        ${indentLines(resetParamControlsFx, 8)};
        Set(varAdminFeedback, "Parâmetros portáveis do ambiente salvos com sucesso.");
        Set(varStatus, "Parâmetros de notificações e ambiente atualizados.")
    )
)`
    );

    const preserveCustomProfilesTailFx = `With(
    {
        _missingCustProfs: Filter(
            colPrevProjectOnlyProfiles As _pCust,
            IsBlank(LookUp(colMasterProfiles, Lower(Trim(Name)) = Lower(Trim(_pCust.Name))))
        )
    },
    If(
        CountRows(_missingCustProfs) > 0,
        Collect(colEffectiveProfiles, _missingCustProfs)
    )
)`;

    const capturePrevProfilesBeforeCatalogRefreshFx = `ClearCollect(
    colPrevProjectOnlyProfiles,
    If(
        !IsBlank(varCurrentProjectId) && Coalesce(varStage, "Em Estimativa") <> "Em Estimativa",
        colEffectiveProfiles,
        Filter(colEffectiveProfiles, Code = "CUSTOM")
    )
)`;

    const refreshInMemoryDraftIfEstimatingFx = `If(
    !IsBlank(varCurrentProjectId) && Coalesce(varStage, "Em Estimativa") = "Em Estimativa",
    ${indentLines(preserveCustomProfilesTailFx, 4).trimStart()};
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4).trimStart()};
    ${indentLines(stripSemi(fxRecalculateMemory()), 4).trimStart()},
    If(
        !IsBlank(varCurrentProjectId),
        ClearCollect(colEffectiveProfiles, colPrevProjectOnlyProfiles)
    )
)`;

    const restoreMasterDataFx = fxWithActionFeedback(
        "\"Sincronizando dados mestres padrão...\"",
        "\"Dados mestres sincronizados!\"",
        `${capturePrevProfilesBeforeCatalogRefreshFx};
${stripSemi(fxEnsureMasterDataInTenant())};
IfError(Refresh('Perfis Profissionais'), false);
IfError(Refresh('Taxas de Complexidade'), false);
${stripSemi(fxRefreshUsersAndParams())};
${stripSemi(fxRefreshMasterCatalogs())};
${refreshInMemoryDraftIfEstimatingFx};
${resetParamControlsFx};
Set(varAdminFeedback, "Master Data básicos verificados e provisionados com sucesso.");
Notify("Master Data básicos verificados e provisionados com sucesso.", NotificationType.Success)`
    );

    const usersFilterItemsFx = `Filter(
    colFitGapUsers,
    IsBlank(Trim(s10_txtUserFilter.Text)) ||
    (Lower(Trim(s10_txtUserFilter.Text)) in Lower(FullName & " " & Email & " " & Tier & " " & Roles))
)`;

    const editNoPrivBtnModeFx = "If(!varPrivacyMode, DisplayMode.Edit, DisplayMode.Disabled)";

    const syncOfficialProfilesFx = `Set(varActionModalTitle, "Restaurando perfis oficiais Semantix...");
Set(varActionModalDoneTitle, "Perfis oficiais restaurados!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
ForAll(
    colOfficialProfiles As _opSync,
    With(
        {
            _exProfCap: LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_opSync.Name))).'Capacidade paralela'
        },
        With(
            {
                _capKeep: If(!IsBlank(_exProfCap), RoundDown(Value(_exProfCap), 0), 1)
            },
            Patch(
                'Perfis Profissionais',
                Coalesce(
                    LookUp('Perfis Profissionais', Lower(Trim('Nome do perfil')) = Lower(Trim(_opSync.Name))),
                    Defaults('Perfis Profissionais')
                ),
                {
                    'Nome do perfil': _opSync.Name,
                    Especialidade: _opSync.Code,
                    'Custo por hora': _opSync.Rate,
                    'Valor de venda por hora': _opSync.Rate,
                    'Horas produtivas por dia': 8,
                    'Capacidade paralela': Max(1, _capKeep)
                }
            )
        )
    )
);
${capturePrevProfilesBeforeCatalogRefreshFx};
Refresh('Perfis Profissionais');
${stripSemi(fxRefreshMasterCatalogs())};
${refreshInMemoryDraftIfEstimatingFx};
Set(varAdminFeedback, "Perfis oficiais Semantix ARC/AD/PM restaurados com sucesso.");
Set(varStatus, "Catálogo global de perfis e tarifas atualizado.");
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const addProfileFx = `Set(varActionModalTitle, "Cadastrando perfil profissional...");
Set(varActionModalDoneTitle, "Perfil cadastrado com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _pName: If(IsBlank(Trim(s10_txtNewProfName.Text)), "Especialista Customizado", Trim(s10_txtNewProfName.Text)),
        _pCost: If(!varPrivacyMode && !IsBlank(Trim(s10_txtNewProfCost.Text)), Value(Trim(s10_txtNewProfCost.Text)), 115.68),
        _pSale: If(!varPrivacyMode && !IsBlank(Trim(s10_txtNewProfSale.Text)), Value(Trim(s10_txtNewProfSale.Text)), 115.68),
        _pCap: If(!IsBlank(Trim(s10_txtNewProfCap.Text)), RoundDown(Value(Trim(s10_txtNewProfCap.Text)), 0), 1)
    },
    Patch(
        'Perfis Profissionais',
        Defaults('Perfis Profissionais'),
        {
            'Nome do perfil': _pName,
            Especialidade: "ARC/AD/PM",
            'Custo por hora': _pCost,
            'Valor de venda por hora': _pSale,
            'Horas produtivas por dia': 8,
            'Capacidade paralela': Max(1, _pCap)
        }
    );
    Reset(s10_txtNewProfName);
    Reset(s10_txtNewProfCost);
    Reset(s10_txtNewProfSale);
    Reset(s10_txtNewProfCap);
    ${indentLines(capturePrevProfilesBeforeCatalogRefreshFx, 4).trimStart()};
    Refresh('Perfis Profissionais');
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4).trimStart()};
    ${indentLines(refreshInMemoryDraftIfEstimatingFx, 4).trimStart()};
    Set(varAdminFeedback, "Perfil '" & _pName & "' cadastrado com sucesso.");
    Set(varStatus, "Perfil '" & _pName & "' incluído no catálogo global.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const saveProfileRowFx = `Set(varActionModalTitle, "Salvando perfil profissional...");
Set(varActionModalDoneTitle, "Perfil atualizado com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _profId: ThisItem.'Perfil Profissional',
        _rName: If(IsBlank(Trim(s10_txtProfRowName.Text)), Coalesce(ThisItem.'Nome do perfil', "Senior AD04"), Trim(s10_txtProfRowName.Text)),
        _rCost: If(!varPrivacyMode && !IsBlank(Trim(s10_txtProfRowCost.Text)), Value(Trim(s10_txtProfRowCost.Text)), If(!IsBlank(ThisItem.'Custo por hora'), Value(ThisItem.'Custo por hora'), 115.68)),
        _rSale: If(!varPrivacyMode && !IsBlank(Trim(s10_txtProfRowSale.Text)), Value(Trim(s10_txtProfRowSale.Text)), If(!IsBlank(ThisItem.'Valor de venda por hora'), Value(ThisItem.'Valor de venda por hora'), 115.68)),
        _rCap: If(!IsBlank(Trim(s10_txtProfRowCap.Text)), RoundDown(Value(Trim(s10_txtProfRowCap.Text)), 0), If(!IsBlank(ThisItem.'Capacidade paralela'), RoundDown(Value(ThisItem.'Capacidade paralela'), 0), 1))
    },
    Patch(
        'Perfis Profissionais',
        LookUp('Perfis Profissionais', 'Perfil Profissional' = _profId),
        {
            'Nome do perfil': _rName,
            'Custo por hora': _rCost,
            'Valor de venda por hora': _rSale,
            'Capacidade paralela': Max(1, _rCap)
        }
    );
    ${indentLines(capturePrevProfilesBeforeCatalogRefreshFx, 4).trimStart()};
    Refresh('Perfis Profissionais');
    Reset(s10_txtProfRowName);
    Reset(s10_txtProfRowCost);
    Reset(s10_txtProfRowSale);
    Reset(s10_txtProfRowCap);
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4).trimStart()};
    ${indentLines(refreshInMemoryDraftIfEstimatingFx, 4).trimStart()};
    Set(varAdminFeedback, "Perfil '" & _rName & "' atualizado com sucesso.");
    Set(varStatus, "Perfil '" & _rName & "' atualizado no catálogo global.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const compFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todas as categorias" }) },
        { Items: colCategories }
    ),
    Items
)`;

    const seedDefaultRatesFx = `Set(varActionModalTitle, "Restaurando matriz padrão de complexidade...");
Set(varActionModalDoneTitle, "Matriz de complexidade restaurada!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
ForAll(
    colDefaultComplexityRates As _dr,
    Patch(
        'Taxas de Complexidade',
        Coalesce(
            LookUp('Taxas de Complexidade', Categoria = _dr.Category && Complexidade = _dr.Complexity),
            Defaults('Taxas de Complexidade')
        ),
        {
            Name: _dr.Category & " - " & _dr.Complexity,
            Categoria: _dr.Category,
            Complexidade: _dr.Complexity,
            'Horas Otimistas': _dr.Opt,
            'Horas Pessimistas': _dr.Pess
        }
    )
);
${capturePrevProfilesBeforeCatalogRefreshFx};
Refresh('Taxas de Complexidade');
${stripSemi(fxRefreshMasterCatalogs())};
${refreshInMemoryDraftIfEstimatingFx};
Set(varAdminFeedback, "Matriz padrão de complexidade restaurada com sucesso.");
Set(varStatus, "Matriz corporativa de complexidade restaurada.");
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const saveRateRowFx = `Set(varActionModalTitle, "Salvando faixa de complexidade...");
Set(varActionModalDoneTitle, "Faixa atualizada com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _catKey: ThisItem.Category,
        _compKey: ThisItem.Complexity,
        _optVal: If(!IsBlank(Trim(s10_txtRateRowOpt.Text)), Value(Trim(s10_txtRateRowOpt.Text)), ThisItem.Opt),
        _pessVal: If(!IsBlank(Trim(s10_txtRateRowPess.Text)), Value(Trim(s10_txtRateRowPess.Text)), ThisItem.Pess)
    },
    Patch(
        'Taxas de Complexidade',
        Coalesce(
            LookUp('Taxas de Complexidade', Categoria = _catKey && Complexidade = _compKey),
            Defaults('Taxas de Complexidade')
        ),
        {
            Name: _catKey & " - " & _compKey,
            Categoria: _catKey,
            Complexidade: _compKey,
            'Horas Otimistas': _optVal,
            'Horas Pessimistas': _pessVal
        }
    );
    ${indentLines(capturePrevProfilesBeforeCatalogRefreshFx, 4).trimStart()};
    Refresh('Taxas de Complexidade');
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4).trimStart()};
    Reset(s10_txtRateRowOpt);
    Reset(s10_txtRateRowPess);
    ${indentLines(refreshInMemoryDraftIfEstimatingFx, 4).trimStart()};
    Set(varAdminFeedback, "Faixa '" & _catKey & " • " & _compKey & "' atualizada com sucesso.");
    Set(varStatus, "Faixa '" & _catKey & " • " & _compKey & "' atualizada na matriz global.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const roleButtonsYaml = [
        renderRoleToggleButton("s10_btnRoleAdmin", "ADMIN", "Administrador (ADMIN)", 20, 316, 202),
        renderRoleToggleButton("s10_btnRolePm", "PM", "Project Manager (PM)", 234, 316, 202),
        renderRoleToggleButton("s10_btnRoleAnalyst", "ANALISTA", "Analista (ANALISTA)", 448, 316, 202),
        renderRoleToggleButton("s10_btnRoleArch", "ARQUITETO", "Validador Técnico (ARC/AD05)", 20, 362, 308),
        renderRoleToggleButton("s10_btnRoleSdm", "SDM", "Service Delivery Manager (SDM)", 342, 362, 308)
    ].join("\n\n");

    const bodyYaml = `    s10_cntAdminSubtabs As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =46
        Width: =1326
        X: =20
        Y: =96

        s10_btnTabUsers As button:
            BorderColor: =If(varAdminTab = "USUARIOS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varAdminTab = "USUARIOS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varAdminTab = "USUARIOS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varAdminTab, "USUARIOS")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Usuários & Acessos"
            Width: =176
            X: =8
            Y: =7

        s10_btnTabProfiles As button:
            BorderColor: =If(varAdminTab = "PERFIS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varAdminTab = "PERFIS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varAdminTab = "PERFIS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminTab, "PERFIS");
                ${indentLines(resetCatalogNewProfControlsFx, 16).trimStart()}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Perfis & Tarifas"
            Width: =172
            X: =192
            Y: =7

        s10_btnTabComplexity As button:
            BorderColor: =If(varAdminTab = "COMPLEXIDADE", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varAdminTab = "COMPLEXIDADE", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varAdminTab = "COMPLEXIDADE", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminTab, "COMPLEXIDADE");
                Reset(s10_ddCompCat)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Matriz de Complexidade"
            Width: =204
            X: =372
            Y: =7

        s10_btnTabParams As button:
            BorderColor: =If(varAdminTab = "PARAMETROS", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varAdminTab = "PARAMETROS", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varAdminTab = "PARAMETROS", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminTab, "PARAMETROS");
                ${indentLines(resetParamControlsFx, 16).trimStart()}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Parâmetros & Portabilidade"
            Width: =220
            X: =584
            Y: =7

        s10_btnTabAudit As button:
            BorderColor: =If(varAdminTab = "AUDITORIA", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varAdminTab = "AUDITORIA", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varAdminTab = "AUDITORIA", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminTab, "AUDITORIA");
                ${indentLines(stripSemi(fxRefreshMyPushNotifications()), 16).trimStart()}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Histórico Push & Decisões"
            Width: =216
            X: =812
            Y: =7

        s10_lblAdminFeedback As label:
            Align: =Align.Right
            Color: =RGBA(16, 124, 65, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =8
            Text: =varAdminFeedback
            Width: =282
            X: =1036
            Y: =7

    s10_cntUsersTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(0, 0, 0, 0)
        Height: =604
        Visible: =varAdminTab = "USUARIOS"
        Width: =1326
        X: =20
        Y: =150

        s10_cntUsersListCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =604
            Width: =640
            X: =0
            Y: =0

            s10_rectUsersHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =38
                Width: =640
                X: =0
                Y: =0

            s10_lblUsersHdr As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.5
                Text: ="Usuários Cadastrados (" & Text(CountRows(colFitGapUsers)) & ")"
                Width: =612
                X: =14
                Y: =7

            s10_txtUserFilter As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Filtrar por nome, e-mail, cargo ou perfil..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8.8
                Width: =456
                X: =14
                Y: =48

            s10_btnNewUser As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", newUserActionFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="+ Novo Usuário"
                Width: =148
                X: =478
                Y: =48

            s10_galUsers As gallery.galleryVertical:
                Height: =500
${yamlProp("Items", usersFilterItemsFx, 16)}
                Layout: =Layout.Vertical
                ShowScrollbar: =true
                TemplatePadding: =4
                TemplateSize: =72
                Width: =620
                X: =10
                Y: =92

                s10_rectUserItemBg As rectangle:
                    BorderColor: =If(varEditingUserGuidStr = ThisItem.UserGuidStr && !IsBlank(varEditingUserGuidStr), RGBA(127, 53, 253, 1), RGBA(225, 216, 245, 1))
                    BorderThickness: =1
                    Fill: =If(varEditingUserGuidStr = ThisItem.UserGuidStr && !IsBlank(varEditingUserGuidStr), RGBA(244, 239, 255, 1), RGBA(251, 250, 253, 1))
                    Height: =66
                    Width: =612
                    X: =0
                    Y: =0

                s10_lblUserRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =9.2
                    Text: =ThisItem.FullName
                    Width: =260
                    X: =12
                    Y: =6

                s10_btnUserRowTier As button:
                    BorderThickness: =0
                    Color: =RGBA(127, 240, 255, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(37, 8, 74, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =20
                    RadiusBottomLeft: =10
                    RadiusBottomRight: =10
                    RadiusTopLeft: =10
                    RadiusTopRight: =10
                    Size: =7.2
                    Text: =ThisItem.Tier
                    Width: =72
                    X: =278
                    Y: =7

                s10_btnUserRowActive As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.ActiveFlag = "Sim", RGBA(16, 124, 65, 1), RGBA(148, 163, 184, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =20
                    RadiusBottomLeft: =10
                    RadiusBottomRight: =10
                    RadiusTopLeft: =10
                    RadiusTopRight: =10
                    Size: =7
                    Text: =If(ThisItem.ActiveFlag = "Sim", "Ativo", "Inativo")
                    Width: =68
                    X: =356
                    Y: =7

                s10_lblUserRowMeta As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =26
                    Size: =7.8
                    Text: =ThisItem.Email & "  •  Perfis: " & ThisItem.Roles & "  •  Cap.: " & Text(Round(Coalesce(ThisItem.BaseCapPct, 100), 0)) & "%"
                    Width: =496
                    X: =12
                    Y: =32

                s10_btnEditUserRow As button:
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    Fill: =RGBA(255, 255, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =34
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", editUserRowActionFx, 20)}
                    RadiusBottomLeft: =6
                    RadiusBottomRight: =6
                    RadiusTopLeft: =6
                    RadiusTopRight: =6
                    Size: =8
                    Text: ="Editar"
                    Width: =84
                    X: =516
                    Y: =16

        s10_cntUserFormCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =604
            Width: =670
            X: =656
            Y: =0

            s10_rectUserFormHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =38
                Width: =670
                X: =0
                Y: =0

            s10_lblUserFormHdr As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9.5
                Text: =If(IsBlank(varEditingUserGuidStr), "Cadastrar Novo Usuário", "Editar Usuário Selecionado")
                Width: =638
                X: =16
                Y: =7

            s10_lblUserNameCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Nome Completo"
                Width: =305
                X: =20
                Y: =50

            s10_txtUserName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserName
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="Ex.: Nome Sobrenome"
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =9
                Width: =305
                X: =20
                Y: =70

            s10_lblUserEmailCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="E-mail Corporativo"
                Width: =305
                X: =345
                Y: =50

            s10_txtUserEmail As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserEmail
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="nome.sobrenome@semantix.ai"
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =9
                Width: =305
                X: =345
                Y: =70

            s10_lblUserTierCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Nível / Cargo"
                Width: =150
                X: =20
                Y: =120

            s10_ddUserTier As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserTier
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Items: =["ARC06","ARC05","AD05","AD04","AD03","AD02","AD01","IN01","PM06","PM05","PM04","SDM","ADMIN"]
                OnChange: |-
                    =If(
                        IsBlank(Trim(varEditingUserGuidStr)),
                        Set(varEditUserBaseCapPct, If(Upper(Trim(Self.Selected.Value)) in ["SDM", "ADMIN"], "0", "100"));
                        Reset(s10_txtUserBaseCapPct)
                    )
                Size: =9
                Value: =Value
                Width: =150
                X: =20
                Y: =140

            s10_lblUserBaseCapPctCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Capacidade base (%)"
                Width: =140
                X: =182
                Y: =120

            s10_txtUserBaseCapPct As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserBaseCapPct
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =36
                HintText: ="0 a 100"
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =9
                Width: =140
                X: =182
                Y: =140

            s10_lblUserPassCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Senha Inicial / Redefinição"
                Width: =184
                X: =334
                Y: =120

            s10_txtUserPass As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserPass
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="Senha de acesso..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =9
                Width: =184
                X: =334
                Y: =140

            s10_lblUserActiveCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Status"
                Width: =120
                X: =530
                Y: =120

            s10_ddUserActive As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserActive
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Items: =["Sim","Não"]
                Size: =9
                Value: =Value
                Width: =120
                X: =530
                Y: =140

            s10_lblUserChatCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Identificador Google Chat (Fase 2 — opcional)"
                Width: =630
                X: =20
                Y: =190

            s10_txtUserChatId As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varEditUserChatId
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                HintText: ="users/123456789 ou e-mail do chat corporativo..."
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =9
                Width: =630
                X: =20
                Y: =210

            s10_lblRolesSectionCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                Size: =8.6
                Text: ="PERFIS DE ACESSO CUMULATIVOS (SELECIONE UM OU MAIS PERFIS)"
                Width: =630
                X: =20
                Y: =264

            s10_lblRolesActivePreview As label:
                Color: =RGBA(48, 34, 82, 1)
                FontWeight: =FontWeight.Semibold
                Height: =22
                Size: =8.2
                Text: ="Perfis atribuídos: " & Coalesce(varEditUserRolesStr, "ANALISTA")
                Width: =630
                X: =20
                Y: =286

${roleButtonsYaml}

            s10_lblRoleRulesHint As label:
                Color: =RGBA(98, 86, 132, 1)
                Fill: =RGBA(246, 242, 255, 1)
                FontWeight: =FontWeight.Normal
                Height: =118
                Size: =7.8
                Text: ="• Um mesmo usuário pode acumular múltiplos perfis (ex.: ADMIN;ARQUITETO ou PM;ANALISTA)." & Char(10) & "• O seletor de Responsável pela Estimativa inclui automaticamente usuários ativos com perfil ANALISTA, ARQUITETO ou ADMIN (além dos cargos técnicos ARC/AD/IN)." & Char(10) & "• Usuários com cargos ARC06, ARC05 ou AD05 recebem alçada automática de Validação Técnica."
                Width: =630
                X: =20
                Y: =408

            s10_btnSaveUser As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =46
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", saveUserActionFx, 16)}
                RadiusBottomLeft: =8
                RadiusBottomRight: =8
                RadiusTopLeft: =8
                RadiusTopRight: =8
                Size: =10
                Text: ="Salvar Usuário"
                Width: =630
                X: =20
                Y: =542

    s10_cntParamsTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =604
        Visible: =varAdminTab = "PARAMETROS"
        Width: =1326
        X: =20
        Y: =150

        s10_rectParamsHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =44
            Width: =1326
            X: =0
            Y: =0

        s10_lblParamsHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =10
            Text: =If(Coalesce(varAdminParamSection, "GERAL") = "ADO", "Configurações Globais: Azure DevOps Boards", "Configurações Globais: Notificações & Portabilidade")
            Width: =480
            X: =18
            Y: =10

        s10_btnParamSecGeneral As button:
            BorderColor: =If(Coalesce(varAdminParamSection, "GERAL") = "GERAL", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            BorderThickness: =If(Coalesce(varAdminParamSection, "GERAL") = "GERAL", 2, 1)
            Color: =If(Coalesce(varAdminParamSection, "GERAL") = "GERAL", RGBA(255, 255, 255, 1), RGBA(198, 182, 238, 1))
            Fill: =If(Coalesce(varAdminParamSection, "GERAL") = "GERAL", RGBA(90, 23, 154, 1), RGBA(37, 8, 74, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminParamSection, "GERAL")
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8.2
            Text: ="1. Notificações & Ambiente"
            Width: =240
            X: =820
            Y: =6

        s10_btnParamSecAdo As button:
            BorderColor: =If(varAdminParamSection = "ADO", RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
            BorderThickness: =If(varAdminParamSection = "ADO", 2, 1)
            Color: =If(varAdminParamSection = "ADO", RGBA(255, 255, 255, 1), RGBA(198, 182, 238, 1))
            Fill: =If(varAdminParamSection = "ADO", RGBA(90, 23, 154, 1), RGBA(37, 8, 74, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: |-
                =Set(varAdminParamSection, "ADO")
            RadiusBottomLeft: =4
            RadiusBottomRight: =4
            RadiusTopLeft: =4
            RadiusTopRight: =4
            Size: =8.2
            Text: ="2. Azure DevOps Boards"
            Width: =240
            X: =1070
            Y: =6

        s10_lblPushModeCap As label:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Modo de Operação das Notificações Push"
            Width: =620
            X: =24
            Y: =58

        s10_ddPushMode As dropdown:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Coalesce(If(varParamPushMode in ["PUSH_ATIVO", "PUSH_HOMOLOGACAO", "FILA_APENAS"], varParamPushMode, Blank()), "PUSH_ATIVO")
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            Items: =["PUSH_ATIVO", "PUSH_HOMOLOGACAO", "FILA_APENAS"]
            Size: =9
            Value: =Value
            Width: =620
            X: =24
            Y: =78

        s10_lblDefaultDomainCap As label:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Domínio de E-mail Padrão"
            Width: =620
            X: =682
            Y: =58

        s10_txtDefaultDomain As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamDefaultDomain
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Ex.: @semantix.ai"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =682
            Y: =78

        s10_lblSdmNameCap As label:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Nome do SDM Padrão"
            Width: =620
            X: =24
            Y: =128

        s10_txtSdmDefaultName As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamSdmDefaultName
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Ex.: Fernando Guilhem"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =24
            Y: =148

        s10_lblSdmEmailCap As label:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="E-mail / Conta do SDM Padrão"
            Width: =620
            X: =682
            Y: =128

        s10_txtSdmDefaultEmail As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamSdmDefaultEmail
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Ex.: fernando.guilhem@semantix.ai"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =682
            Y: =148

        s10_lblArchExtraCap As label:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="E-mails Adicionais de Validação Técnica (opcional)"
            Width: =620
            X: =24
            Y: =198

        s10_txtArchExtraEmail As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamArchExtraEmail
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Informe múltiplos e-mails separados por ponto e vírgula"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =24
            Y: =218

        s10_lblEnvBaseUrlCap As label:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="URL Base do Ambiente (p/ exportação .docx e .xlsx em qualquer organização)"
            Width: =620
            X: =682
            Y: =198

        s10_txtEnvBaseUrl As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamEnvBaseUrl
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Ex.: https://org.crm2.dynamics.com"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =682
            Y: =218

        s10_lblSenderMbxCap As label:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Identificador / Caixa Remetente (opcional p/ conector externo)"
            Width: =620
            X: =24
            Y: =268

        s10_txtSenderMailbox As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamSenderMailbox
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Opcional — deixe em branco para usar Push Interno"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =24
            Y: =288

        s10_lblTestMbxCap As label:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Conta de Homologação / Redirecionamento"
            Width: =620
            X: =682
            Y: =268

        s10_txtTestMailbox As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamTestMailbox
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="Conta para testes quando em modo PUSH_HOMOLOGACAO"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =620
            X: =682
            Y: =288

        s10_lblChatWebhookCap As label:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Webhook Google Chat — Fase 2"
            Width: =1278
            X: =24
            Y: =338

        s10_txtChatWebhook As text:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =varParamGoogleChatWebhook
            Fill: =RGBA(251, 250, 253, 1)
            Height: =36
            HintText: ="URL de integração futura para alertas simultâneos no Google Chat..."
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9
            Width: =1278
            X: =24
            Y: =358

        s10_cntPortabilityBanner As groupContainer.manualLayoutContainer:
            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(218, 206, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(244, 239, 255, 1)
            Height: =116
            Width: =1278
            X: =24
            Y: =406

            s10_lblPortTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8.8
                Text: ="PORTABILIDADE AUTOMÁTICA ENTRE AMBIENTES (ZERO RECONFIGURAÇÃO MANUAL)"
                Width: =1242
                X: =18
                Y: =10

            s10_lblPortDesc As label:
                Color: =RGBA(48, 34, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =72
                Size: =8.2
                Text: ="Ao publicar a solução em um novo ambiente de homologação ou produção, o Estimatix verifica e inicializa automaticamente as 33 taxas de complexidade, os 9 perfis oficiais Semantix ARC/AD/PM, os feriados nacionais, os parâmetros globais e as contas administrativas iniciais. Utilize o botão ao lado para revalidar ou restaurar registros básicos a qualquer momento sem sobrescrever customizações existentes."
                Width: =1242
                X: =18
                Y: =34

        s10_btnSaveParams As button:\n            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =48
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", saveParamsActionFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =9.5
            Text: ="Salvar Parâmetros do Ambiente"
            Width: =620
            X: =24
            Y: =538

        s10_btnRestoreMasterData As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =2
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =48
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", restoreMasterDataFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =9.2
            Text: ="Inicializar / Restaurar Master Data Padrão"
            Width: =620
            X: =682
            Y: =538


            Visible: =Coalesce(varAdminParamSection, "GERAL") = "GERAL"


        s10_cntAdoParamsPanel As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            Height: =560
            Visible: =varAdminParamSection = "ADO"
            Width: =1326
            X: =0
            Y: =44

            s10_lblAdoOrgCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="URL ou Nome da Organização Azure DevOps"
                Width: =620
                X: =24
                Y: =14

            s10_txtAdoOrgUrl As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varParamAdoOrgUrl
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Size: =9
                Width: =620
                X: =24
                Y: =34

            s10_lblAdoPatCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Token PAT Azure DevOps (Apenas Admins visualizam/alteram)"
                Width: =500
                X: =680
                Y: =14

            s10_txtAdoPat As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varParamAdoPat
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Mode: =If(varShowAdoPatPlain, TextMode.SingleLine, TextMode.Password)
                Size: =9
                Width: =500
                X: =680
                Y: =34

            s10_btnToggleAdoPat As button:
                BorderColor: =RGBA(90, 23, 154, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: |-
                    =Set(varShowAdoPatPlain, !varShowAdoPatPlain)
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.2
                Text: =If(varShowAdoPatPlain, "Ocultar", "Mostrar")
                Width: =110
                X: =1190
                Y: =34

            s10_lblAdoModeCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Modo Padrão de Integração"
                Width: =300
                X: =24
                Y: =84

            s10_ddAdoDefaultMode As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(If(varParamAdoDefaultMode in ["PROJETO_EXISTENTE", "CRIAR_NOVO_PROJETO"], varParamAdoDefaultMode, Blank()), "PROJETO_EXISTENTE")
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Items: =["PROJETO_EXISTENTE", "CRIAR_NOVO_PROJETO"]
                Size: =9
                Value: =Value
                Width: =300
                X: =24
                Y: =104

            s10_lblAdoProjCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Projeto Padrão no Azure DevOps"
                Width: =300
                X: =344
                Y: =84

            s10_txtAdoDefaultProject As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varParamAdoDefaultProject
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Size: =9
                Width: =300
                X: =344
                Y: =104

            s10_lblAdoAreaCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Sub-área / Caminho Base opcional"
                Width: =620
                X: =680
                Y: =84

            s10_txtAdoAreaBase As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varParamAdoAreaBase
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Size: =9
                Width: =620
                X: =680
                Y: =104

            s10_lblAdoProcCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Processo Azure DevOps"
                Width: =300
                X: =24
                Y: =154

            s10_ddAdoProcess As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Coalesce(If(varParamAdoProcess in ["Agile", "Scrum", "CMMI", "Basic"], varParamAdoProcess, Blank()), "Agile")
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Items: =["Agile", "Scrum", "CMMI", "Basic"]
                Size: =9
                Value: =Value
                Width: =300
                X: =24
                Y: =174
                OnSelect: |-
                    =Set(varParamAdoWorkItemTypes, If(Self.Selected.Value = "Agile", "Epic;Feature;User Story", Self.Selected.Value = "Scrum", "Epic;Feature;Product Backlog Item", Self.Selected.Value = "CMMI", "Epic;Feature;Requirement", "Epic;Issue;Task"))

            s10_lblAdoWiTypesCap As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =18
                Size: =8.2
                Text: ="Mapeamento Epic;Feature;Item da RQ"
                Width: =956
                X: =344
                Y: =154

            s10_txtAdoWorkItemTypes As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varParamAdoWorkItemTypes
                Fill: =RGBA(251, 250, 253, 1)
                Height: =36
                Size: =9
                Width: =956
                X: =344
                Y: =174

            s10_lblAdoPatBanner As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Normal
                Height: =40
                Size: =8.5
                Text: ="Requisitos mínimos do PAT (Personal Access Token): 'Work Items: Read & Write'. Para criar automaticamente um novo Team Project, adicione 'Project and Team: Read & Write'."
                Width: =1276
                X: =24
                Y: =234

            s10_btnSaveAdoParams As button:
                BorderColor: =RGBA(90, 23, 154, 1)
                BorderThickness: =1
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
                OnSelect: |-
                    =Set(varActionModalTitle, "Salvando configurações Azure DevOps...");
                    Set(varActionModalDoneTitle, "Configurações Azure DevOps atualizadas com sucesso!");
                    Set(varActionDoneTick, false);
                    Set(varActionModalPhase, "LOADING");
                    If(!IsBlank(LookUp('Parâmetros FitGap', Nome = "GLOBAL")),
                        Patch('Parâmetros FitGap', LookUp('Parâmetros FitGap', Nome = "GLOBAL"), {
                            'URL da Organização Azure DevOps': s10_txtAdoOrgUrl.Text,
                            'Token PAT Azure DevOps': If(s10_txtAdoPat.Text <> varParamAdoPat, s10_txtAdoPat.Text, varParamAdoPat),
                            'Modo padrão Azure DevOps': s10_ddAdoDefaultMode.Selected.Value,
                            'Projeto padrão Azure DevOps': s10_txtAdoDefaultProject.Text,
                            'Processo Azure DevOps': s10_ddAdoProcess.Selected.Value,
                            'Tipos de Work Item Azure DevOps': s10_txtAdoWorkItemTypes.Text,
                            'Area Path base Azure DevOps': s10_txtAdoAreaBase.Text
                        })
                    );
                    ClearCollect(colMasterParams, 'Parâmetros FitGap');
                    With({ _pRec: LookUp(colMasterParams, Nome = "GLOBAL") },
                        Set(varParamAdoOrgUrl, Coalesce(_pRec.'URL da Organização Azure DevOps', ""));
                        Set(varParamAdoPat, If(varAuthIsAdmin, _pRec.'Token PAT Azure DevOps', ""));
                        Set(varParamHasAdoPat, !IsBlank(Trim(_pRec.'Token PAT Azure DevOps')));
                        Set(varParamAdoDefaultMode, Coalesce(_pRec.'Modo padrão Azure DevOps', "PROJETO_EXISTENTE"));
                        Set(varParamAdoDefaultProject, Coalesce(_pRec.'Projeto padrão Azure DevOps', ""));
                        Set(varParamAdoProcess, Coalesce(_pRec.'Processo Azure DevOps', "Agile"));
                        Set(varParamAdoWorkItemTypes, Coalesce(_pRec.'Tipos de Work Item Azure DevOps', "Epic;Feature;User Story"));
                        Set(varParamAdoAreaBase, Coalesce(_pRec.'Area Path base Azure DevOps', ""))
                    );
                    Set(varActionModalPhase, "DONE");
                    Set(varActionDoneTick, true)
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Text: ="Salvar Parâmetros Azure DevOps"
                Width: =320
                X: =24
                Y: =294

            s10_btnTestAdoConn As button:
                BorderColor: =RGBA(127, 240, 255, 1)
                BorderThickness: =2
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(255, 255, 255, 1)
                OnSelect: |-
                    =Select(s10_btnSaveAdoParams);
                    Launch(${fxAdoBridgeUrlExpr()} & "?data=" & EncodeUrl("mode=test"), {}, LaunchTarget.New)
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Text: ="Testar Conexão Azure DevOps"
                Width: =280
                X: =360
                Y: =294


    s10_cntAuditTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =604
        Visible: =varAdminTab = "AUDITORIA"
        Width: =1326
        X: =20
        Y: =150

        s10_rectAuditHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =44
            Width: =1326
            X: =0
            Y: =0

        s10_lblAuditHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =26
            Size: =10
            Text: ="Histórico de Notificações Push & Decisões Registradas (" & Text(CountRows(colAllPushAudit)) & ")"
            Width: =900
            X: =18
            Y: =9

        s10_btnRefreshAudit As button:
            BorderColor: =RGBA(127, 240, 255, 1)
            BorderThickness: =1
            Color: =RGBA(127, 240, 255, 1)
            Fill: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", stripSemi(fxRefreshMyPushNotifications()), 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Atualizar Histórico"
            Width: =168
            X: =1140
            Y: =7

        s10_lblAuditSub As label:
            Color: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Semibold
            Height: =24
            Size: =8.2
            Text: ="Rastreabilidade integral de disparos por etapa, destinatários, aprovações, devoluções e pareceres executivos."
            Width: =1290
            X: =18
            Y: =50

        s10_lblAuditEmpty As label:
            Align: =Align.Center
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Semibold
            Height: =48
            Size: =10
            Text: ="Nenhuma notificação push registrada até o momento."
            Visible: =CountRows(colAllPushAudit) = 0
            Width: =1290
            X: =18
            Y: =240

        s10_galPushAudit As gallery.galleryVertical:
            Height: =510
            Items: =colAllPushAudit
            Layout: =Layout.Vertical
            ShowScrollbar: =true
            TemplatePadding: =4
            TemplateSize: =88
            Visible: =CountRows(colAllPushAudit) > 0
            Width: =1306
            X: =10
            Y: =80

            s10_rectAuditRowBg As rectangle:
                BorderColor: =RGBA(225, 216, 245, 1)
                BorderThickness: =1
                Fill: =RGBA(251, 250, 253, 1)
                Height: =82
                Width: =1296
                X: =0
                Y: =0

            s10_btnAuditStatusBadge As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =Switch(ThisItem.Status, "Aprovada", RGBA(16, 124, 65, 1), "Rejeitada", RGBA(197, 48, 48, 1), "Pendente", RGBA(127, 53, 253, 1), "Substituída", RGBA(100, 116, 139, 1), RGBA(37, 8, 74, 1))
                FontWeight: =FontWeight.Bold
                Height: =22
                RadiusBottomLeft: =11
                RadiusBottomRight: =11
                RadiusTopLeft: =11
                RadiusTopRight: =11
                Size: =7.4
                Text: =Coalesce(ThisItem.Status, "Pendente")
                Width: =118
                X: =12
                Y: =8

            s10_btnAuditStageBadge As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                RadiusBottomLeft: =11
                RadiusBottomRight: =11
                RadiusTopLeft: =11
                RadiusTopRight: =11
                Size: =7.2
                Text: =Coalesce(ThisItem.EtapaCorrespondente, "-")
                Width: =168
                X: =138
                Y: =8

            s10_lblAuditSubject As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =24
                Size: =9
                Text: =ThisItem.ProposalCode & " — " & ThisItem.Subject
                Width: =620
                X: =314
                Y: =7

            s10_lblAuditEventMeta As label:
                Align: =Align.Right
                Color: =RGBA(110, 96, 145, 1)
                FontWeight: =FontWeight.Semibold
                Height: =24
                Size: =7.8
                Text: =ThisItem.EventCode & " • " & ThisItem.SentAt
                Width: =340
                X: =942
                Y: =7

            s10_lblAuditTargets As label:
                Color: =RGBA(48, 34, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =20
                Size: =7.8
                Text: ="Destinatários: " & Coalesce(ThisItem.TargetNames, "-") & If(!IsBlank(Trim(ThisItem.TargetEmails)), " (" & ThisItem.TargetEmails & ")", "") & " • Disparado por: " & Coalesce(ThisItem.SentBy, "-")
                Width: =1270
                X: =12
                Y: =34

            s10_lblAuditDecision As label:
                Color: =If(!IsBlank(Trim(ThisItem.RespondedBy)), RGBA(18, 4, 42, 1), RGBA(110, 96, 145, 1))
                FontWeight: =FontWeight.Semibold
                Height: =22
                Size: =7.8
                Text: =If(!IsBlank(Trim(ThisItem.RespondedBy)), "Respondido por " & ThisItem.RespondedBy & " em " & ThisItem.RespondedAt & If(!IsBlank(Trim(ThisItem.DecisionComment)), " • Parecer: " & ThisItem.DecisionComment, ""), "Aguardando decisão ou registro informativo.")
                Width: =1270
                X: =12
                Y: =56

    s10_cntProfilesTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =604
        Visible: =varAdminTab = "PERFIS"
        Width: =1326
        X: =20
        Y: =150

        s10_cntProfBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =102
            Width: =1326
            X: =0
            Y: =0

            s10_lblProfHint As label:
                Color: =If(varPrivacyMode, RGBA(90, 23, 154, 1), RGBA(18, 4, 42, 1))
                FontWeight: =FontWeight.Semibold
                Height: =28
                Size: =8.8
                Text: =If(varPrivacyMode, "Modo Reunião ativo: tarifas e custos R$/h estão protegidos com máscara visual (••••).", "Catálogo Corporativo Global de Perfis Profissionais (Semantix ARC / AD / PM — aplicado a novos orçamentos)")
                Width: =1020
                X: =16
                Y: =10

            s10_btnSyncOfficialProfs As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =DisplayMode.Edit
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", syncOfficialProfilesFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Restaurar Perfis Oficiais"
                Width: =260
                X: =1050
                Y: =8

            s10_txtNewProfName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                DisplayMode: =${editNoPrivBtnModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
                HintText: ="Novo perfil profissional (ex.: Consultor Especialista)..."
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Width: =520
                X: =16
                Y: =54

            s10_txtNewProfCost As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
                HintText: ="Custo/h (R$)"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Visible: =!varPrivacyMode
                Width: =180
                X: =550
                Y: =54

            s10_btnNewProfCostMask As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.8
                Text: ="R$ ••••"
                Visible: =varPrivacyMode
                Width: =180
                X: =550
                Y: =54

            s10_txtNewProfSale As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
                HintText: ="Venda/h (R$)"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Visible: =!varPrivacyMode
                Width: =180
                X: =744
                Y: =54

            s10_btnNewProfSaleMask As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.8
                Text: ="R$ ••••"
                Visible: =varPrivacyMode
                Width: =180
                X: =744
                Y: =54

            s10_txtNewProfCap As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: ="1"
                DisplayMode: =${editNoPrivBtnModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
                HintText: ="Cap. >= 1"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Width: =140
                X: =938
                Y: =54

            s10_btnAddProfile As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editNoPrivBtnModeFx}
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addProfileFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="+ Adicionar Perfil"
                Width: =218
                X: =1092
                Y: =54

        s10_cntProfilesList As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =494
            Width: =1326
            X: =0
            Y: =110

            s10_rectProfHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =1326
                X: =0
                Y: =0

            s10_lblProfColName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="NOME DO PERFIL PROFISSIONAL"
                Width: =520
                X: =16
                Y: =0

            s10_lblProfColCost As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CUSTO / HORA (R$)"
                Width: =180
                X: =550
                Y: =0

            s10_lblProfColSale As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="TARIFA / HORA (R$)"
                Width: =180
                X: =744
                Y: =0

            s10_lblProfColCap As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CAP. PARALELA"
                Width: =140
                X: =938
                Y: =0

            s10_lblProfColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="AÇÃO"
                Width: =218
                X: =1092
                Y: =0

            s10_galProfiles As gallery.galleryVertical:
                Height: =458
                Items: =Sort('Perfis Profissionais', 'Nome do perfil', SortOrder.Ascending)
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =48
                Width: =1326
                X: =0
                Y: =36

                s10_rectProfSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =47

                s10_txtProfRowName As text:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Coalesce(ThisItem.'Nome do perfil', "")
                    Fill: =RGBA(251, 250, 253, 1)
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Width: =520
                    X: =16
                    Y: =9

                s10_txtProfRowCost As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =If(!IsBlank(ThisItem.'Custo por hora'), Text(Round(Value(ThisItem.'Custo por hora'), 2)), "0")
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Visible: =!varPrivacyMode
                    Width: =180
                    X: =550
                    Y: =9

                s10_btnProfRowCostMask As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.5
                    Text: ="R$ ••••"
                    Visible: =varPrivacyMode
                    Width: =180
                    X: =550
                    Y: =9

                s10_txtProfRowSale As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =If(!IsBlank(ThisItem.'Valor de venda por hora'), Text(Round(Value(ThisItem.'Valor de venda por hora'), 2)), "0")
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Visible: =!varPrivacyMode
                    Width: =180
                    X: =744
                    Y: =9

                s10_btnProfRowSaleMask As button:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.5
                    Text: ="R$ ••••"
                    Visible: =varPrivacyMode
                    Width: =180
                    X: =744
                    Y: =9

                s10_txtProfRowCap As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Max(1, If(!IsBlank(ThisItem.'Capacidade paralela'), Value(ThisItem.'Capacidade paralela'), 1)))
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Width: =140
                    X: =938
                    Y: =9

                s10_btnSaveProfRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =DisplayMode.Edit
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveProfileRowFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =8
                    Text: ="Salvar Perfil"
                    Width: =218
                    X: =1092
                    Y: =9

    s10_cntComplexityTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =604
        Visible: =varAdminTab = "COMPLEXIDADE"
        Width: =1326
        X: =20
        Y: =150

        s10_cntCompBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =58
            Width: =1326
            X: =0
            Y: =0

            s10_lblCompCatCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =28
                Size: =8.5
                Text: ="Categoria Fit-Gap:"
                Width: =124
                X: =16
                Y: =15

            s10_ddCompCat As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varCompCatFilter
                Fill: =RGBA(251, 250, 253, 1)
                Height: =34
${yamlProp("Items", compFilterItemsFx, 16)}
                OnChange: =Set(varCompCatFilter, Self.Selected.Value)
                Size: =9
                Value: =Value
                Width: =360
                X: =144
                Y: =12

            s10_lblCompHint As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =34
                Size: =8.2
                Text: ="Horas padrão globais por categoria e complexidade em Dynamics 365 & Power Platform"
                Width: =500
                X: =524
                Y: =12

            s10_btnSyncDefaultRates As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =DisplayMode.Edit
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", seedDefaultRatesFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Restaurar Matriz Padrão"
                Width: =264
                X: =1046
                Y: =12

        s10_cntRatesCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =538
            Width: =1326
            X: =0
            Y: =66

            s10_rectRateHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =1326
                X: =0
                Y: =0

            s10_lblRateColCat As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CATEGORIA"
                Width: =340
                X: =16
                Y: =0

            s10_lblRateColComp As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="COMPLEXIDADE"
                Width: =300
                X: =372
                Y: =0

            s10_lblRateColOpt As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="HORAS OTIMISTAS"
                Width: =156
                X: =688
                Y: =0

            s10_lblRateColPess As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="HORAS PESSIMISTAS"
                Width: =156
                X: =860
                Y: =0

            s10_lblRateColAvg As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="MÉDIA"
                Width: =104
                X: =1030
                Y: =0

            s10_lblRateColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="AÇÃO"
                Width: =160
                X: =1150
                Y: =0

            s10_galRates As gallery.galleryVertical:
                Height: =502
                Items: |-
                    =Filter(
                        colEffectiveRates,
                        IsBlank(s10_ddCompCat.Selected.Value) ||
                        s10_ddCompCat.Selected.Value = "Todas as categorias" ||
                        Category = s10_ddCompCat.Selected.Value
                    )
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =46
                Width: =1326
                X: =0
                Y: =36

                s10_rectRateSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =45

                s10_lblRateRowCat As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =9
                    Text: =ThisItem.Category
                    Width: =340
                    X: =16
                    Y: =8

                s10_btnRateRowComp As button:
                    BorderColor: =RGBA(127, 53, 253, 1)
                    BorderThickness: =1
                    Color: =RGBA(90, 23, 154, 1)
                    DisplayMode: =DisplayMode.View
                    Fill: =RGBA(244, 239, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =26
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8
                    Text: =ThisItem.Complexity
                    Width: =260
                    X: =372
                    Y: =10

                s10_txtRateRowOpt As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(ThisItem.Opt)
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Width: =156
                    X: =688
                    Y: =8

                s10_txtRateRowPess As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(ThisItem.Pess)
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =9
                    Width: =156
                    X: =860
                    Y: =8

                s10_lblRateRowAvg As label:
                    Align: =Align.Right
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =9
                    Text: =Text((If(!IsBlank(Trim(s10_txtRateRowOpt.Text)), Value(Trim(s10_txtRateRowOpt.Text)), ThisItem.Opt) + If(!IsBlank(Trim(s10_txtRateRowPess.Text)), Value(Trim(s10_txtRateRowPess.Text)), ThisItem.Pess)) / 2, "0.0") & " h"
                    Width: =104
                    X: =1030
                    Y: =8

                s10_btnSaveRateRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =DisplayMode.Edit
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveRateRowFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =8
                    Text: ="Salvar Taxa"
                    Width: =160
                    X: =1150
                    Y: =8`;

    return renderHubShell("s10", "ADMIN", {
        screenName: "ScrAdminUsers",
        extraResetFx,
        extraOnVisibleFx,
        bodyYaml
    });
}

module.exports = {
    buildScrAdminUsers
};
