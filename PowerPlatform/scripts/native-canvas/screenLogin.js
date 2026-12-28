"use strict";

/**
 * Tela Inicial de Autenticação Individual (ScrLogin, prefixo "s09").
 *
 * Layout dark-executive Semantix AI (1366 x 768):
 *   - Painel esquerdo (s09_cntLeftPanel: X=48, Y=72, Width=620, Height=632):
 *     identidade Semantix AI + busca rápida e galeria nativa s09_galQuickUsers de usuários ativos.
 *   - Card direito de login (s09_cntRightCard: X=700, Y=72, Width=618, Height=632):
 *     credenciais individuais (e-mail + senha), abertura automática da Central Push quando
 *     varMyPendingPushCount > 0 e modal de autoatendimento "Alterar Minha Senha".
 */

const { SEMANTIX_LOGO_SVG, indentLines, yamlProp } = require("./constants");
const {
    fxWithActionFeedback,
    fxEnsureMasterDataInTenant,
    fxRefreshUsersAndParams,
    fxLoginWithCredentials
} = require("./engineFormulas");
const {
    renderActionDoneTimer,
    renderActionFeedbackOverlay
} = require("./shell");

function stripSemi(fx) {
    return String(fx || "").trim().replace(/;+\s*$/, "");
}

function buildScrLogin() {
    const logoSvgFormula = `"data:image/svg+xml;utf8," & EncodeUrl("${SEMANTIX_LOGO_SVG}")`;

    const onVisibleFx = [
        stripSemi(fxEnsureMasterDataInTenant()),
        stripSemi(fxRefreshUsersAndParams()),
        "Set(varLoginError, \"\")",
        "Set(varShowChangePass, false)",
        "Set(varChangePassMsg, \"\")",
        "Set(varChangePassIsErr, false)",
        "Reset(s09_txtSearchUser)",
        "Reset(s09_txtLoginPass)"
    ].join(";\n");

    const quickUsersItemsFx = `Filter(
    colFitGapUsers,
    ActiveFlag = "Sim" &&
    (
        IsBlank(Trim(s09_txtSearchUser.Text)) ||
        (Lower(Trim(s09_txtSearchUser.Text)) in Lower(FullName & " " & Email & " " & Tier & " " & Roles))
    )
)`;

    const pickUserFx = `Set(varLoginPickedEmail, ThisItem.Email);
Set(varLoginError, "");
Reset(s09_txtLoginEmail)`;

    const loginActionFx = `Set(varActionModalTitle, "Autenticando acesso e permissões...");
Set(varActionModalDoneTitle, "Acesso liberado! Bem-vindo(a).");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
${stripSemi(fxLoginWithCredentials("s09_txtLoginEmail.Text", "s09_txtLoginPass.Text"))};
If(
    varIsAuthenticated,
    Set(varActionModalPhase, "DONE");
    Set(varActionDoneTick, true);
    If(varMyPendingPushCount > 0, Set(varShowPushCenter, true), Set(varShowPushCenter, false));
    Navigate(ScrPortfolio, ScreenTransition.Fade),
    Set(varActionModalPhase, "");
    Set(varLoginError, "E-mail, senha inválidos ou usuário inativo.")
)`;

    const openChangePassFx = `Set(varShowChangePass, !varShowChangePass);
Set(varChangePassMsg, "");
Set(varChangePassIsErr, false);
Reset(s09_txtCpEmail);
Reset(s09_txtCpCurPass);
Reset(s09_txtCpNewPass)`;

    const syncUsersLoginFx = `${stripSemi(fxEnsureMasterDataInTenant())};
${stripSemi(fxRefreshUsersAndParams())};
Set(varLoginError, "")`;

    const validChangePassFx = fxWithActionFeedback(
        "\"Atualizando sua senha de acesso...\"",
        "\"Senha alterada com sucesso!\"",
        `Patch(
    'Usuários FitGap',
    LookUp('Usuários FitGap', 'Usuário FitGap' = GUID(_cpMatch.UserGuidStr)),
    {
        'Senha de acesso': _cpNewIn
    }
);
Refresh('Usuários FitGap');
${stripSemi(fxRefreshUsersAndParams())};
Set(varLoginPickedEmail, _cpEmailIn);
Reset(s09_txtLoginEmail);
Reset(s09_txtCpCurPass);
Reset(s09_txtCpNewPass);
Set(varChangePassIsErr, false);
Set(varChangePassMsg, "Senha atualizada com sucesso! Utilize a nova senha para entrar no Estimatix.")`
    );

    const confirmChangePassFx = `With(
    {
        _cpEmailIn: Lower(Trim(s09_txtCpEmail.Text)),
        _cpCurIn: s09_txtCpCurPass.Text,
        _cpNewIn: Trim(s09_txtCpNewPass.Text)
    },
    With(
        {
            _cpMatch: LookUp(
                colFitGapUsers,
                ActiveFlag = "Sim" &&
                !IsBlank(_cpEmailIn) &&
                !IsBlank(_cpCurIn) &&
                Lower(Trim(Email)) = _cpEmailIn &&
                AccessPass = _cpCurIn
            )
        },
        If(
            IsBlank(_cpEmailIn) || IsBlank(_cpCurIn) || IsBlank(_cpNewIn),
            Set(varChangePassIsErr, true);
            Set(varChangePassMsg, "Preencha o e-mail corporativo, a senha atual e a nova senha."),
            Len(_cpNewIn) < 6,
            Set(varChangePassIsErr, true);
            Set(varChangePassMsg, "A nova senha deve possuir pelo menos 6 caracteres."),
            IsBlank(_cpMatch) || IsBlank(_cpMatch.UserGuidStr),
            Set(varChangePassIsErr, true);
            Set(varChangePassMsg, "E-mail ou senha atual não conferem para um usuário ativo."),
${indentLines(validChangePassFx, 12)}
        )
    )
)`;

    return `ScrLogin As screen:
    Fill: =RGBA(18, 4, 42, 1)
    LoadingSpinnerColor: =RGBA(127, 240, 255, 1)
${yamlProp("OnVisible", onVisibleFx, 4)}

${renderActionDoneTimer("s09")}

    s09_rectTopAccent As rectangle:
        Fill: =RGBA(127, 53, 253, 1)
        Height: =4
        Width: =1366
        X: =0
        Y: =0

    s09_cntLeftPanel As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(90, 23, 154, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(37, 8, 74, 1)
        Height: =632
        Width: =620
        X: =48
        Y: =72

        s09_imgLogo As image:
            Height: =44
${yamlProp("Image", logoSvgFormula, 12)}
            ImagePosition: =ImagePosition.Fit
            Width: =46
            X: =24
            Y: =22

        s09_lblTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =28
            Size: =16
            Text: ="Semantix | Estimatix"
            Width: =514
            X: =82
            Y: =18

        s09_lblSubtitle As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =36
            Size: =8.4
            Text: ="Governança de Estimativas, Validação Técnica e Aprovações Push em Dynamics 365 & Power Platform"
            Width: =514
            X: =82
            Y: =46

        s09_rectLeftDiv As rectangle:
            Fill: =RGBA(90, 23, 154, 1)
            Height: =1
            Width: =572
            X: =24
            Y: =92

        s09_lblQuickHeader As label:
            Color: =RGBA(218, 206, 248, 1)
            FontWeight: =FontWeight.Bold
            Height: =22
            Size: =8.2
            Text: ="USUÁRIOS ATIVOS HABILITADOS NO ESTIMATIX"
            Width: =572
            X: =24
            Y: =104

        s09_txtSearchUser As text:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(255, 255, 255, 1)
            Default: =""
            Fill: =RGBA(18, 4, 42, 1)
            Height: =36
            HintText: ="Buscar usuário por nome, e-mail ou cargo..."
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9.2
            Width: =572
            X: =24
            Y: =130

        s09_galQuickUsers As gallery.galleryVertical:
            Height: =436
${yamlProp("Items", quickUsersItemsFx, 12)}
            Layout: =Layout.Vertical
            ShowScrollbar: =true
            TemplatePadding: =4
            TemplateSize: =74
            Width: =572
            X: =24
            Y: =176

            s09_rectUserRowBg As rectangle:
                BorderColor: =If(Lower(Trim(varLoginPickedEmail)) = Lower(Trim(ThisItem.Email)), RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                BorderThickness: =1
                Fill: =If(Lower(Trim(varLoginPickedEmail)) = Lower(Trim(ThisItem.Email)), RGBA(90, 23, 154, 0.55), RGBA(18, 4, 42, 0.85))
                Height: =68
                Width: =564
                X: =0
                Y: =0

            s09_lblQuickName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =9.5
                Text: =ThisItem.FullName
                Width: =196
                X: =12
                Y: =8

            s09_btnQuickTier As button:
                BorderThickness: =0
                Color: =RGBA(127, 240, 255, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =20
                PaddingBottom: =0
                PaddingLeft: =4
                PaddingRight: =4
                PaddingTop: =0
                RadiusBottomLeft: =10
                RadiusBottomRight: =10
                RadiusTopLeft: =10
                RadiusTopRight: =10
                Size: =7.2
                Text: =Coalesce(ThisItem.Tier, "PERFIL")
                Width: =64
                X: =214
                Y: =9

            s09_btnQuickRoles As button:
                BorderColor: =RGBA(127, 53, 253, 1)
                BorderThickness: =1
                Color: =RGBA(218, 206, 248, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(37, 8, 74, 1)
                FontWeight: =FontWeight.Semibold
                Height: =20
                PaddingBottom: =0
                PaddingLeft: =6
                PaddingRight: =6
                PaddingTop: =0
                RadiusBottomLeft: =10
                RadiusBottomRight: =10
                RadiusTopLeft: =10
                RadiusTopRight: =10
                Size: =6.8
                Text: =Substitute(ThisItem.Roles, ";", " + ")
                Width: =178
                X: =284
                Y: =9

            s09_lblQuickEmail As label:
                Color: =RGBA(186, 170, 228, 1)
                FontWeight: =FontWeight.Normal
                Height: =22
                Size: =8.2
                Text: =ThisItem.Email
                Width: =448
                X: =12
                Y: =34

            s09_btnPickUser As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(127, 53, 253, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(18, 4, 42, 1)
                HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", pickUserFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8
                Text: ="Selecionar"
                Width: =84
                X: =470
                Y: =17

    s09_cntRightCard As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 53, 253, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(251, 250, 253, 1)
        Height: =632
        Width: =618
        X: =700
        Y: =72

        s09_rectRightHdr As rectangle:
            Fill: =RGBA(37, 8, 74, 1)
            Height: =68
            Width: =618
            X: =0
            Y: =0

        s09_lblRightHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =24
            Size: =13
            Text: ="Acesso Individual ao Estimatix"
            Width: =562
            X: =28
            Y: =12

        s09_lblRightHdrSub As label:
            Color: =RGBA(127, 240, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =20
            Size: =8.4
            Text: ="Identifique-se com seu e-mail corporativo e senha para acessar sua carteira e pendências"
            Width: =562
            X: =28
            Y: =36

        s09_lblEmailCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =9
            Text: ="E-mail Corporativo"
            Width: =546
            X: =36
            Y: =96

        s09_txtLoginEmail As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Coalesce(varLoginPickedEmail, "")
            Fill: =RGBA(255, 255, 255, 1)
            Height: =42
            HintText: ="nome.sobrenome@semantix.ai"
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =10.2
            Width: =546
            X: =36
            Y: =120

        s09_lblPassCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =20
            Size: =9
            Text: ="Senha de Acesso"
            Width: =546
            X: =36
            Y: =180

        s09_txtLoginPass As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(255, 255, 255, 1)
            Height: =42
            HintText: ="Digite sua senha de acesso"
            Mode: =TextMode.Password
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =10.2
            Width: =546
            X: =36
            Y: =204

        s09_lblLoginError As label:
            Color: =RGBA(185, 28, 28, 1)
            Fill: =RGBA(254, 226, 226, 1)
            FontWeight: =FontWeight.Semibold
            Height: =44
            Size: =8.8
            Text: =varLoginError
            Visible: =!IsBlank(varLoginError)
            Width: =546
            X: =36
            Y: =262

        s09_btnLogin As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =46
            HoverColor: =RGBA(18, 4, 42, 1)
            HoverFill: =RGBA(127, 240, 255, 1)
${yamlProp("OnSelect", loginActionFx, 12)}
            RadiusBottomLeft: =8
            RadiusBottomRight: =8
            RadiusTopLeft: =8
            RadiusTopRight: =8
            Size: =11
            Text: ="Entrar no Estimatix"
            Width: =546
            X: =36
            Y: =322

        s09_btnOpenChangePass As button:
            BorderColor: =RGBA(127, 53, 253, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =38
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", openChangePassFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9
            Text: ="Alterar Minha Senha"
            Width: =264
            X: =36
            Y: =382

        s09_btnSyncUsersLogin As button:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(90, 23, 154, 1)
            Fill: =RGBA(244, 239, 255, 1)
            FontWeight: =FontWeight.Semibold
            Height: =38
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(90, 23, 154, 1)
${yamlProp("OnSelect", syncUsersLoginFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =9
            Text: ="Sincronizar Usuários"
            Width: =264
            X: =318
            Y: =382

        s09_cntRbacInfo As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(218, 206, 248, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(244, 239, 255, 1)
            Height: =164
            Width: =546
            X: =36
            Y: =440

            s09_lblRbacInfoTitle As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =22
                Size: =8.6
                Text: ="GOVERNANÇA MULTIPERFIL & DECISÕES RÁPIDAS"
                Width: =514
                X: =16
                Y: =12

            s09_lblRbacInfoBody As label:
                Color: =RGBA(48, 34, 82, 1)
                FontWeight: =FontWeight.Normal
                Height: =114
                Size: =8.2
                Text: ="• Perfis cumulativos: Administrador, Project Manager, Analista de Estimativa, Validador Técnico e SDM." & Char(10) & "• Ao autenticar, notificações push pendentes da sua etapa abrem automaticamente com resumo executivo e botões de aprovação ou devolução." & Char(10) & "• Ambientes novos inicializam catálogos, tarifas, feriados e parâmetros automaticamente no primeiro acesso."
                Width: =514
                X: =16
                Y: =38

    s09_cntChangePassModal As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(127, 240, 255, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =2
        Fill: =RGBA(251, 250, 253, 1)
        Height: =496
        Visible: =Coalesce(varShowChangePass, false)
        Width: =600
        X: =383
        Y: =134

        s09_rectCpHdr As rectangle:
            Fill: =RGBA(18, 4, 42, 1)
            Height: =46
            Width: =600
            X: =0
            Y: =0

        s09_lblCpHdrTitle As label:
            Color: =RGBA(255, 255, 255, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            Size: =10.5
            Text: ="Alterar Minha Senha de Acesso"
            Width: =450
            X: =20
            Y: =8

        s09_btnCloseChangePass As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =30
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varShowChangePass, false)
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.2
            Text: ="Fechar"
            Width: =88
            X: =496
            Y: =8

        s09_lblCpEmailCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.5
            Text: ="Seu E-mail Corporativo"
            Width: =544
            X: =28
            Y: =64

        s09_txtCpEmail As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =Coalesce(If(!IsBlank(Trim(s09_txtLoginEmail.Text)), Trim(s09_txtLoginEmail.Text), Blank()), varLoginPickedEmail, "")
            Fill: =RGBA(255, 255, 255, 1)
            Height: =38
            HintText: ="nome.sobrenome@semantix.ai"
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9.5
            Width: =544
            X: =28
            Y: =86

        s09_lblCpCurPassCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.5
            Text: ="Senha Atual"
            Width: =544
            X: =28
            Y: =138

        s09_txtCpCurPass As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(255, 255, 255, 1)
            Height: =38
            HintText: ="Digite sua senha atual..."
            Mode: =TextMode.Password
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9.5
            Width: =544
            X: =28
            Y: =160

        s09_lblCpNewPassCap As label:
            Color: =RGBA(18, 4, 42, 1)
            FontWeight: =FontWeight.Bold
            Height: =18
            Size: =8.5
            Text: ="Nova Senha (mínimo de 6 caracteres)"
            Width: =544
            X: =28
            Y: =212

        s09_txtCpNewPass As text:
            BorderColor: =RGBA(198, 182, 238, 1)
            BorderThickness: =1
            Color: =RGBA(18, 4, 42, 1)
            Default: =""
            Fill: =RGBA(255, 255, 255, 1)
            Height: =38
            HintText: ="Digite a nova senha..."
            Mode: =TextMode.Password
            RadiusBottomLeft: =5
            RadiusBottomRight: =5
            RadiusTopLeft: =5
            RadiusTopRight: =5
            Size: =9.5
            Width: =544
            X: =28
            Y: =234

        s09_lblCpFeedback As label:
            Color: =If(varChangePassIsErr, RGBA(185, 28, 28, 1), RGBA(16, 124, 65, 1))
            Fill: =If(varChangePassIsErr, RGBA(254, 226, 226, 1), RGBA(220, 252, 231, 1))
            FontWeight: =FontWeight.Semibold
            Height: =52
            Size: =8.5
            Text: =varChangePassMsg
            Visible: =!IsBlank(varChangePassMsg)
            Width: =544
            X: =28
            Y: =286

        s09_btnConfirmChangePass As button:
            BorderThickness: =0
            Color: =RGBA(255, 255, 255, 1)
            Fill: =RGBA(90, 23, 154, 1)
            FontWeight: =FontWeight.Bold
            Height: =44
            HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", confirmChangePassFx, 12)}
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =10
            Text: ="Confirmar Nova Senha"
            Width: =544
            X: =28
            Y: =356

        s09_lblCpHint As label:
            Color: =RGBA(110, 96, 145, 1)
            FontWeight: =FontWeight.Normal
            Height: =56
            Size: =8
            Text: ="A alteração entra em vigor imediatamente para todos os acessos futuros da sua conta."
            Width: =544
            X: =28
            Y: =414

${renderActionFeedbackOverlay("s09")}
`;
}

module.exports = {
    buildScrLogin
};
