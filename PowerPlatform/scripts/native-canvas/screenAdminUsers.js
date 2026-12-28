"use strict";

/**
 * Hub Aba 4 — Administração de Usuários Multiperfil, Parâmetros Portáveis & Auditoria Push
 * (ScrAdminUsers, prefixo "s10").
 *
 * Acesso restrito a varAuthIsAdmin via renderHubShell("s10", "ADMIN", ...):
 *   1. USUARIOS: Galeria filtrável de usuários + formulário multiperfil (5 toggles cumulativos)
 *   2. PARAMETROS: Configuração genérica e portável de ambiente + botão "Inicializar / Restaurar Master Data Padrão"
 *   3. AUDITORIA: Histórico completo de notificações push e decisões (Aprovada, Rejeitada, Pendente, Substituída, Informativa)
 */

const { indentLines, yamlProp } = require("./constants");
const { renderHubShell } = require("./shell");
const {
    fxWithActionFeedback,
    fxEnsureMasterDataInTenant,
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
        "Reset(s10_txtDefaultDomain)",
        "Reset(s10_txtEnvBaseUrl)",
        "Reset(s10_txtChatWebhook)"
    ].join(";\n");

    const extraResetFx = [
        "Reset(s10_txtUserFilter)",
        resetUserFormControlsFx,
        resetParamControlsFx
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

    const restoreMasterDataFx = fxWithActionFeedback(
        "\"Sincronizando dados mestres padrão...\"",
        "\"Dados mestres sincronizados!\"",
        `${stripSemi(fxEnsureMasterDataInTenant())};
${stripSemi(fxRefreshUsersAndParams())};
${resetParamControlsFx};
Set(varAdminFeedback, "Master Data básicos verificados e provisionados com sucesso.");
Notify("Master Data básicos verificados e provisionados com sucesso.", NotificationType.Success)`
    );

    const usersFilterItemsFx = `Filter(
    colFitGapUsers,
    IsBlank(Trim(s10_txtUserFilter.Text)) ||
    (Lower(Trim(s10_txtUserFilter.Text)) in Lower(FullName & " " & Email & " " & Tier & " " & Roles))
)`;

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
            Size: =8.5
            Text: ="Usuários & Perfis"
            Width: =230
            X: =8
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
            Size: =8.5
            Text: ="Parâmetros & Portabilidade"
            Width: =310
            X: =246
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
            Size: =8.5
            Text: ="Histórico Push & Decisões"
            Width: =330
            X: =564
            Y: =7

        s10_lblAdminFeedback As label:
            Align: =Align.Right
            Color: =RGBA(16, 124, 65, 1)
            FontWeight: =FontWeight.Semibold
            Height: =32
            Size: =8.2
            Text: =varAdminFeedback
            Width: =410
            X: =904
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
            Height: =42
            Width: =1326
            X: =0
            Y: =0

        s10_lblParamsHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =10
            Text: ="Notificações Push, Contas Padrão & Portabilidade Entre Ambientes"
            Width: =980
            X: =18
            Y: =9

        s10_lblPushModeCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Modo de Operação das Notificações Push"
            Width: =620
            X: =24
            Y: =58

        s10_ddPushMode As dropdown:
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
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Domínio de E-mail Padrão"
            Width: =620
            X: =682
            Y: =58

        s10_txtDefaultDomain As text:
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
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Nome do SDM Padrão"
            Width: =620
            X: =24
            Y: =128

        s10_txtSdmDefaultName As text:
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
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="E-mail / Conta do SDM Padrão"
            Width: =620
            X: =682
            Y: =128

        s10_txtSdmDefaultEmail As text:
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

        s10_lblArchExtraCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="E-mails Adicionais de Validação Técnica (opcional)"
            Width: =620
            X: =24
            Y: =198

        s10_txtArchExtraEmail As text:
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
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="URL Base do Ambiente (p/ exportação .docx e .xlsx em qualquer organização)"
            Width: =620
            X: =682
            Y: =198

        s10_txtEnvBaseUrl As text:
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

        s10_lblSenderMbxCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Identificador / Caixa Remetente (opcional p/ conector externo)"
            Width: =620
            X: =24
            Y: =268

        s10_txtSenderMailbox As text:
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

        s10_lblTestMbxCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Conta de Homologação / Redirecionamento"
            Width: =620
            X: =682
            Y: =268

        s10_txtTestMailbox As text:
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
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.2
            Text: ="Webhook Google Chat — Fase 2"
            Width: =1278
            X: =24
            Y: =338

        s10_txtChatWebhook As text:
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

        s10_btnSaveParams As button:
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
                Y: =56`;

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
