"use strict";

/**
 * Etapa 2 do Workspace — Tela Premissas & Catálogos (ScrSettings, prefixo "s04").
 *
 * Navegação controlada por renderStep2SegmentedBar("s04", "SETTINGS") em varSettingsTab:
 *   - FIN (s04_cntFin): s04_txtSafety, s04_txtMargin, s04_txtAdditional, s04_txtWorkHours,
 *     s04_lblTaxTotal, s04_btnSaveFin ("Salvar Premissas"), s04_galActCoeffs (Width=760)
 *     e s04_galTaxes + adição de imposto (Width=546), com /100 incondicional para % e
 *     proteção Modo Reunião (varPrivacyMode -> "••••" / "R$ ••••").
 *   - PROF (s04_cntProf): Catálogo ARC/AD/PM com s04_galProfiles (Width=1326), Max(1, ...),
 *     s04_btnSyncOfficialProfs ("Restaurar Perfis Oficiais") e proteção Modo Reunião.
 *   - COMP (s04_cntComp): s04_ddCompCat (Value=Value), s04_galRates (Width=1326) e
 *     s04_btnSyncDefaultRates ("Restaurar Matriz Padrão").
 *   - HOL (s04_cntHol): s04_dpHolDate + s04_txtHolName + "+ Adicionar Feriado" +
 *     "Carregar Feriados Nacionais" + s04_galHolidays (Width=1326).
 */

const { fxCanEditActiveProjectExpr, yamlProp, indentLines } = require("./constants");
const { renderWorkspaceShell, renderStep2SegmentedBar } = require("./shell");
const {
    fxWithActionFeedback,
    fxRefreshMasterCatalogs,
    fxReloadProjectEstimates,
    fxReloadProjectHolidays,
    fxRecalculateMemory,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function buildScrSettings() {
    const canEditProjFx = fxCanEditActiveProjectExpr();
    const editBtnModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.Disabled)`;
    const editInputModeFx = `If(${canEditProjFx}, DisplayMode.Edit, DisplayMode.View)`;
    const editNoPrivBtnModeFx = `If(${canEditProjFx} && !varPrivacyMode, DisplayMode.Edit, DisplayMode.Disabled)`;
    const saveFinParamsCoreFx = `If(!IsBlank(Trim(s04_txtSafety.Text)), Set(varSafetyPct, Value(Trim(s04_txtSafety.Text))));
If(!varPrivacyMode && !IsBlank(Trim(s04_txtMargin.Text)), Set(varMarginPct, Value(Trim(s04_txtMargin.Text))));
If(!varPrivacyMode && !IsBlank(Trim(s04_txtAdditional.Text)), Set(varAdditionalPct, Value(Trim(s04_txtAdditional.Text))));
If(!IsBlank(Trim(s04_txtWorkHours.Text)), Set(varWorkHoursDay, Max(1, Value(Trim(s04_txtWorkHours.Text)))));
Set(varTaxPct, Round(Coalesce(Sum(colProjectTaxes, Percent), 0) * 100, 4));
${stripSemi(fxSaveCurrentProjectToDataverse())};
If(
    !IsBlank(varCurrentProjectId),
    Set(varStatus, "Premissas financeiras, atividades e impostos salvos com sucesso."),
    Set(varStatus, "Premissas atualizadas na sessão. Selecione um orçamento para gravar.")
)`;

    const saveFinParamsFx = fxWithActionFeedback(
        "\"Salvando premissas financeiras...\"",
        "\"Premissas financeiras salvas!\"",
        saveFinParamsCoreFx
    );

    const applyActCoeffFx = `With(
    {
        _cPctIn: If(!IsBlank(Trim(s04_txtActCoeffPct.Text)), Value(Trim(s04_txtActCoeffPct.Text)), Round(ThisItem.Coeff * 100, 1)),
        _rIn: If(!varPrivacyMode && !IsBlank(Trim(s04_txtActRate.Text)), Value(Trim(s04_txtActRate.Text)), ThisItem.DefaultRate)
    },
    Patch(
        colActivityDefs,
        LookUp(colActivityDefs, Order = ThisItem.Order),
        {
            Coeff: Max(0, _cPctIn) / 100,
            DefaultRate: If(_rIn > 0, _rIn, ThisItem.DefaultRate)
        }
    );
    Reset(s04_txtActCoeffPct);
    Reset(s04_txtActRate);
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Coeficiente de '" & ThisItem.Name & "' atualizado; clique em 'Salvar Premissas' para gravar no orçamento.")
)`;

    const addTaxFx = `With(
    {
        _txNameIn: If(IsBlank(Trim(s04_txtNewTaxName.Text)), "Tributo Complementar", Trim(s04_txtNewTaxName.Text)),
        _txPctIn: If(!IsBlank(Trim(s04_txtNewTaxPct.Text)), Value(Trim(s04_txtNewTaxPct.Text)), 0)
    },
    Collect(
        colProjectTaxes,
        {
            Name: _txNameIn,
            Percent: Max(0, _txPctIn) / 100
        }
    );
    Set(varTaxPct, Round(Coalesce(Sum(colProjectTaxes, Percent), 0) * 100, 4));
    Reset(s04_txtNewTaxName);
    Reset(s04_txtNewTaxPct);
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Tributo '" & _txNameIn & "' adicionado (Total Gross-Up: " & If(varPrivacyMode, "••••", Text(varTaxPct, "0.00") & "%") & ").")
)`;

    const applyTaxRowFx = `With(
    {
        _rowPctIn: If(!IsBlank(Trim(s04_txtRowTaxPct.Text)), Value(Trim(s04_txtRowTaxPct.Text)), Round(ThisItem.Percent * 100, 2))
    },
    Patch(
        colProjectTaxes,
        ThisItem,
        {
            Percent: Max(0, _rowPctIn) / 100
        }
    );
    Reset(s04_txtRowTaxPct);
    Set(varTaxPct, Round(Coalesce(Sum(colProjectTaxes, Percent), 0) * 100, 4));
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Alíquota de '" & ThisItem.Name & "' atualizada (Total Gross-Up: " & If(varPrivacyMode, "••••", Text(varTaxPct, "0.00") & "%") & ").")
)`;

    const deleteTaxRowFx = `Remove(colProjectTaxes, ThisItem);
Set(varTaxPct, Round(Coalesce(Sum(colProjectTaxes, Percent), 0) * 100, 4));
${stripSemi(fxRecalculateMemory())};
Set(varStatus, "Tributo removido da composição do orçamento.")`;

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
ClearCollect(colPrevProjectOnlyProfiles, Filter(colEffectiveProfiles, Code = "CUSTOM"));
Refresh('Perfis Profissionais');
${stripSemi(fxRefreshMasterCatalogs())};
${preserveCustomProfilesTailFx};
If(
    !IsBlank(varCurrentProjectId),
    ${indentLines(stripSemi(fxReloadProjectEstimates()), 4)}
);
${stripSemi(fxRecalculateMemory())};
${stripSemi(fxSaveCurrentProjectToDataverse())};
Set(varStatus, "Perfis oficiais Semantix ARC/AD/PM restaurados com sucesso.");
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const addProfileFx = `Set(varActionModalTitle, "Cadastrando perfil profissional...");
Set(varActionModalDoneTitle, "Perfil cadastrado com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _pName: If(IsBlank(Trim(s04_txtNewProfName.Text)), "Especialista Customizado", Trim(s04_txtNewProfName.Text)),
        _pCost: If(!varPrivacyMode && !IsBlank(Trim(s04_txtNewProfCost.Text)), Value(Trim(s04_txtNewProfCost.Text)), 115.68),
        _pSale: If(!varPrivacyMode && !IsBlank(Trim(s04_txtNewProfSale.Text)), Value(Trim(s04_txtNewProfSale.Text)), 115.68),
        _pCap: If(!IsBlank(Trim(s04_txtNewProfCap.Text)), RoundDown(Value(Trim(s04_txtNewProfCap.Text)), 0), 1)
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
    Reset(s04_txtNewProfName);
    Reset(s04_txtNewProfCost);
    Reset(s04_txtNewProfSale);
    Reset(s04_txtNewProfCap);
    ClearCollect(colPrevProjectOnlyProfiles, Filter(colEffectiveProfiles, Code = "CUSTOM"));
    Refresh('Perfis Profissionais');
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(preserveCustomProfilesTailFx, 4)};
    If(
        !IsBlank(varCurrentProjectId),
        ${indentLines(stripSemi(fxReloadProjectEstimates()), 8)}
    );
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Perfil '" & _pName & "' cadastrado com sucesso.")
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
        _rName: If(IsBlank(Trim(s04_txtProfRowName.Text)), Coalesce(ThisItem.'Nome do perfil', "Senior AD04"), Trim(s04_txtProfRowName.Text)),
        _rCost: If(!varPrivacyMode && !IsBlank(Trim(s04_txtProfRowCost.Text)), Value(Trim(s04_txtProfRowCost.Text)), If(!IsBlank(ThisItem.'Custo por hora'), Value(ThisItem.'Custo por hora'), 115.68)),
        _rSale: If(!varPrivacyMode && !IsBlank(Trim(s04_txtProfRowSale.Text)), Value(Trim(s04_txtProfRowSale.Text)), If(!IsBlank(ThisItem.'Valor de venda por hora'), Value(ThisItem.'Valor de venda por hora'), 115.68)),
        _rCap: If(!IsBlank(Trim(s04_txtProfRowCap.Text)), RoundDown(Value(Trim(s04_txtProfRowCap.Text)), 0), If(!IsBlank(ThisItem.'Capacidade paralela'), RoundDown(Value(ThisItem.'Capacidade paralela'), 0), 1))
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
    ClearCollect(colPrevProjectOnlyProfiles, Filter(colEffectiveProfiles, Code = "CUSTOM"));
    Refresh('Perfis Profissionais');
    Reset(s04_txtProfRowName);
    Reset(s04_txtProfRowCost);
    Reset(s04_txtProfRowSale);
    Reset(s04_txtProfRowCap);
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    ${indentLines(preserveCustomProfilesTailFx, 4)};
    If(
        !IsBlank(varCurrentProjectId),
        ${indentLines(stripSemi(fxReloadProjectEstimates()), 8)}
    );
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    ${indentLines(stripSemi(fxSaveCurrentProjectToDataverse()), 4)};
    Set(varStatus, "Perfil '" & _rName & "' atualizado com sucesso.")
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
Refresh('Taxas de Complexidade');
${stripSemi(fxRefreshMasterCatalogs())};
${stripSemi(fxRecalculateMemory())};
Set(varStatus, "Matriz padrão de complexidade restaurada com sucesso.");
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
        _optVal: If(!IsBlank(Trim(s04_txtRateRowOpt.Text)), Value(Trim(s04_txtRateRowOpt.Text)), ThisItem.Opt),
        _pessVal: If(!IsBlank(Trim(s04_txtRateRowPess.Text)), Value(Trim(s04_txtRateRowPess.Text)), ThisItem.Pess)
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
    Refresh('Taxas de Complexidade');
    ${indentLines(stripSemi(fxRefreshMasterCatalogs()), 4)};
    Reset(s04_txtRateRowOpt);
    Reset(s04_txtRateRowPess);
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Faixa '" & _catKey & " • " & _compKey & "' atualizada com sucesso.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const addHolidayFx = `Set(varActionModalTitle, "Adicionando feriado ao calendário...");
Set(varActionModalDoneTitle, "Feriado adicionado com sucesso!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _holName: If(IsBlank(Trim(s04_txtHolName.Text)), "Feriado Corporativo", Trim(s04_txtHolName.Text)),
        _holDate: Coalesce(s04_dpHolDate.SelectedDate, Today())
    },
    Patch(
        Feriados,
        Defaults(Feriados),
        {
            'Nome do feriado': _holName,
            'Data do feriado': _holDate,
            'Projeto (vazio = global)': If(!IsBlank(varCurrentProjectId), LookUp(Projetos, Projeto = varCurrentProjectId), Blank())
        }
    );
    Reset(s04_txtHolName);
    Reset(s04_dpHolDate);
    Refresh(Feriados);
    ${indentLines(stripSemi(fxReloadProjectHolidays()), 4)};
    Set(varStatus, "Feriado '" & _holName & "' adicionado ao calendário útil.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const genNationalHolidaysFx = `Set(varActionModalTitle, "Carregando feriados nacionais...");
Set(varActionModalDoneTitle, "Feriados nacionais carregados!");
Set(varActionDoneTick, false);
Set(varActionModalPhase, "LOADING");
With(
    {
        _yr: Year(Coalesce(varProjectStartDate, Today()))
    },
    ForAll(
        Table(
            { Title: "Confraternização Universal", DateVal: Date(_yr, 1, 1) },
            { Title: "Tiradentes", DateVal: Date(_yr, 4, 21) },
            { Title: "Dia do Trabalho", DateVal: Date(_yr, 5, 1) },
            { Title: "Independência do Brasil", DateVal: Date(_yr, 9, 7) },
            { Title: "Nossa Senhora Aparecida", DateVal: Date(_yr, 10, 12) },
            { Title: "Finados", DateVal: Date(_yr, 11, 2) },
            { Title: "Proclamação da República", DateVal: Date(_yr, 11, 15) },
            { Title: "Dia da Consciência Negra", DateVal: Date(_yr, 11, 20) },
            { Title: "Natal", DateVal: Date(_yr, 12, 25) }
        ) As _nat,
        If(
            IsBlank(LookUp(colProjHolidays, Text('Data do feriado', "yyyy-mm-dd") = Text(_nat.DateVal, "yyyy-mm-dd"))),
            Patch(
                Feriados,
                Defaults(Feriados),
                {
                    'Nome do feriado': _nat.Title,
                    'Data do feriado': _nat.DateVal,
                    'Projeto (vazio = global)': If(!IsBlank(varCurrentProjectId), LookUp(Projetos, Projeto = varCurrentProjectId), Blank())
                }
            )
        )
    );
    Refresh(Feriados);
    ${indentLines(stripSemi(fxReloadProjectHolidays()), 4)};
    Set(varStatus, "Feriados nacionais de " & Text(_yr) & " carregados no calendário útil.")
);
Set(varActionModalPhase, "DONE");
Set(varActionDoneTick, true)`;

    const deleteHolidayFx = `RemoveIf(Feriados, Feriado = ThisItem.HolidayId);
Refresh(Feriados);
${stripSemi(fxReloadProjectHolidays())};
Set(varStatus, "Feriado removido do calendário útil.")`;

    const bodyYaml = `${renderStep2SegmentedBar("s04", "SETTINGS")}

    s04_cntFin As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =594
        Visible: =varSettingsTab = "FIN"
        Width: =1326
        X: =20
        Y: =162

        s04_cntFinTopCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =72
            Width: =1326
            X: =0
            Y: =0

            s04_lblSafetyCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Segurança (%)"
                Width: =176
                X: =16
                Y: =8

            s04_txtSafety As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varSafetyPct, 40))
                DisplayMode: =${editInputModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
${yamlProp("OnChange", `If(!IsBlank(Trim(Self.Text)), Set(varSafetyPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9.5
                Width: =176
                X: =16
                Y: =28

            s04_lblMarginCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Margem (%)"
                Width: =176
                X: =208
                Y: =8

            s04_txtMargin As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varMarginPct, 35))
                DisplayMode: =${editInputModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
${yamlProp("OnChange", `If(!varPrivacyMode && !IsBlank(Trim(Self.Text)), Set(varMarginPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9.5
                Visible: =!varPrivacyMode
                Width: =176
                X: =208
                Y: =28

            s04_btnMarginMask As button:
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
                Size: =9.5
                Text: ="••••"
                Visible: =varPrivacyMode
                Width: =176
                X: =208
                Y: =28

            s04_lblAddCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Adicional (%)"
                Width: =176
                X: =400
                Y: =8

            s04_txtAdditional As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varAdditionalPct, 5))
                DisplayMode: =${editInputModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
${yamlProp("OnChange", `If(!varPrivacyMode && !IsBlank(Trim(Self.Text)), Set(varAdditionalPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9.5
                Visible: =!varPrivacyMode
                Width: =176
                X: =400
                Y: =28

            s04_btnAdditionalMask As button:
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
                Size: =9.5
                Text: ="••••"
                Visible: =varPrivacyMode
                Width: =176
                X: =400
                Y: =28

            s04_lblWorkHoursCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Horas Úteis / Dia"
                Width: =164
                X: =592
                Y: =8

            s04_txtWorkHours As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varWorkHoursDay, 8))
                DisplayMode: =${editInputModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =34
                OnChange: =If(!IsBlank(Trim(Self.Text)), Set(varWorkHoursDay, Max(1, Value(Trim(Self.Text)))))
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9.5
                Width: =164
                X: =592
                Y: =28

            s04_lblTaxCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Impostos Gross-Up"
                Width: =220
                X: =774
                Y: =8

            s04_lblTaxTotal As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =11
                Text: =If(varPrivacyMode, "••••", Text(Round(Coalesce(varTaxPct, 11.05), 2)) & "%")
                Width: =220
                X: =774
                Y: =28

            s04_btnSaveFin As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editBtnModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =38
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveFinParamsFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =9
                Text: ="Salvar Premissas"
                Width: =294
                X: =1016
                Y: =22

        s04_cntActCoeffsCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =512
            Width: =760
            X: =0
            Y: =82

            s04_rectActHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =760
                X: =0
                Y: =0

            s04_lblActHdrTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
                Text: ="Coeficientes e Tarifas Padrão por Atividade"
                Width: =370
                X: =14
                Y: =0

            s04_lblActHdrCoeff As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =7.8
                Text: ="COEF. (%)"
                Width: =100
                X: =396
                Y: =0

            s04_lblActHdrRate As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =7.8
                Text: ="TARIFA (R$/h)"
                Width: =120
                X: =508
                Y: =0

            s04_lblActHdrAction As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =7.8
                Text: ="AÇÃO"
                Width: =104
                X: =642
                Y: =0

            s04_galActCoeffs As gallery.galleryVertical:
                Height: =476
                Items: =colActivityDefs
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =50
                Width: =760
                X: =0
                Y: =36

                s04_rectActSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =760
                    X: =0
                    Y: =49

                s04_lblActRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =8.8
                    Text: =ThisItem.Name
                    Width: =370
                    X: =14
                    Y: =5

                s04_lblActRowProf As label:
                    Color: =RGBA(98, 86, 132, 1)
                    FontWeight: =FontWeight.Normal
                    Height: =18
                    Size: =7.8
                    Text: =ThisItem.DefaultProfile & If(ThisItem.Kind = "DERIVED", "  •  Derivada (% Funcional + Desenvolvimento)", "  •  Direta Fit-Gap")
                    Width: =370
                    X: =14
                    Y: =26

                s04_txtActCoeffPct As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(ThisItem.Coeff * 100, 1))
                    DisplayMode: =If(${canEditProjFx} && ThisItem.Kind = "DERIVED", DisplayMode.Edit, DisplayMode.View)
                    Fill: =If(ThisItem.Kind = "DERIVED", RGBA(251, 250, 253, 1), RGBA(242, 240, 248, 1))
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.5
                    Width: =100
                    X: =396
                    Y: =10

                s04_txtActRate As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(ThisItem.DefaultRate, 2))
                    DisplayMode: =${editInputModeFx}
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.5
                    Visible: =!varPrivacyMode
                    Width: =120
                    X: =508
                    Y: =10

                s04_btnActRateMask As button:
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
                    Size: =8.2
                    Text: ="R$ ••••"
                    Visible: =varPrivacyMode
                    Width: =120
                    X: =508
                    Y: =10

                s04_btnApplyActCoeff As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
                    DisplayMode: =${editBtnModeFx}
                    Fill: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", applyActCoeffFx, 20)}
                    RadiusBottomLeft: =5
                    RadiusBottomRight: =5
                    RadiusTopLeft: =5
                    RadiusTopRight: =5
                    Size: =8
                    Text: ="Aplicar"
                    Width: =104
                    X: =642
                    Y: =10

        s04_cntTaxesCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =512
            Width: =546
            X: =780
            Y: =82

            s04_rectTaxHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =546
                X: =0
                Y: =0

            s04_lblTaxHdrTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8.5
                Text: ="Composição de Impostos Gross-Up (" & If(varPrivacyMode, "••••", Text(Round(Coalesce(varTaxPct, 11.05), 2)) & "%") & ")"
                Width: =518
                X: =14
                Y: =0

            s04_txtNewTaxName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                DisplayMode: =${editNoPrivBtnModeFx}
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                HintText: ="Novo tributo (ISS, PIS, COFINS...)"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Width: =268
                X: =14
                Y: =46

            s04_txtNewTaxPct As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
                HintText: ="Alíq. %"
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Visible: =!varPrivacyMode
                Width: =104
                X: =292
                Y: =46

            s04_btnNewTaxPctMask As button:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(90, 23, 154, 1)
                DisplayMode: =DisplayMode.View
                Fill: =RGBA(244, 239, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =8.5
                Text: ="••••"
                Visible: =varPrivacyMode
                Width: =104
                X: =292
                Y: =46

            s04_btnAddTax As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editNoPrivBtnModeFx}
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addTaxFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8
                Text: ="+ Imposto"
                Width: =126
                X: =406
                Y: =46

            s04_galTaxes As gallery.galleryVertical:
                Height: =424
                Items: =colProjectTaxes
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =48
                Width: =546
                X: =0
                Y: =88

                s04_rectTaxRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =546
                    X: =0
                    Y: =47

                s04_lblTaxRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =34
                    Size: =8.8
                    Text: =ThisItem.Name
                    Width: =268
                    X: =14
                    Y: =7

                s04_txtRowTaxPct As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(ThisItem.Percent * 100, 2))
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =8.5
                    Visible: =!varPrivacyMode
                    Width: =104
                    X: =292
                    Y: =9

                s04_btnRowTaxPctMask As button:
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
                    Text: ="••••"
                    Visible: =varPrivacyMode
                    Width: =104
                    X: =292
                    Y: =9

                s04_btnApplyTaxRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =${editNoPrivBtnModeFx}
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    HoverColor: =RGBA(255, 255, 255, 1)
                    HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", applyTaxRowFx, 20)}
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =7.8
                    Text: ="Aplicar"
                    Width: =88
                    X: =406
                    Y: =9

                s04_icoDelTax As icon.Trash:
                    Color: =RGBA(180, 35, 24, 1)
                    DisplayMode: =${editNoPrivBtnModeFx}
                    Height: =20
                    Icon: =Icon.Trash
${yamlProp("OnSelect", deleteTaxRowFx, 20)}
                    Visible: =!varPrivacyMode
                    Width: =20
                    X: =508
                    Y: =14

    s04_cntProf As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =594
        Visible: =varSettingsTab = "PROF"
        Width: =1326
        X: =20
        Y: =162

        s04_cntProfBar As groupContainer.manualLayoutContainer:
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

            s04_lblProfHint As label:
                Color: =If(varPrivacyMode, RGBA(90, 23, 154, 1), RGBA(18, 4, 42, 1))
                FontWeight: =FontWeight.Semibold
                Height: =28
                Size: =9
                Text: =If(varPrivacyMode, "Modo Reunião ativo: tarifas e custos R$/h estão protegidos com máscara visual (••••).", "Catálogo Corporativo de Perfis Profissionais (9 faixas oficiais Semantix ARC / AD / PM)")
                Width: =860
                X: =16
                Y: =10

            s04_btnSyncOfficialProfs As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editBtnModeFx}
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

            s04_txtNewProfName As text:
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

            s04_txtNewProfCost As text:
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

            s04_btnNewProfCostMask As button:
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

            s04_txtNewProfSale As text:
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

            s04_btnNewProfSaleMask As button:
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

            s04_txtNewProfCap As text:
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

            s04_btnAddProfile As button:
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

        s04_cntProfilesList As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =484
            Width: =1326
            X: =0
            Y: =110

            s04_rectProfHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =1326
                X: =0
                Y: =0

            s04_lblProfColName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="NOME DO PERFIL PROFISSIONAL"
                Width: =520
                X: =16
                Y: =0

            s04_lblProfColCost As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CUSTO / HORA (R$)"
                Width: =180
                X: =550
                Y: =0

            s04_lblProfColSale As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="TARIFA / HORA (R$)"
                Width: =180
                X: =744
                Y: =0

            s04_lblProfColCap As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CAP. PARALELA"
                Width: =140
                X: =938
                Y: =0

            s04_lblProfColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="AÇÃO"
                Width: =218
                X: =1092
                Y: =0

            s04_galProfiles As gallery.galleryVertical:
                Height: =448
                Items: =Sort('Perfis Profissionais', 'Nome do perfil', SortOrder.Ascending)
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =48
                Width: =1326
                X: =0
                Y: =36

                s04_rectProfSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =47

                s04_txtProfRowName As text:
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

                s04_txtProfRowCost As text:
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

                s04_btnProfRowCostMask As button:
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

                s04_txtProfRowSale As text:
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

                s04_btnProfRowSaleMask As button:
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

                s04_txtProfRowCap As text:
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

                s04_btnSaveProfRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =${editBtnModeFx}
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

    s04_cntComp As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =594
        Visible: =varSettingsTab = "COMP"
        Width: =1326
        X: =20
        Y: =162

        s04_cntCompBar As groupContainer.manualLayoutContainer:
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

            s04_lblCompCatCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =28
                Size: =8.5
                Text: ="Categoria Fit-Gap:"
                Width: =124
                X: =16
                Y: =15

            s04_ddCompCat As dropdown:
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

            s04_lblCompHint As label:
                Color: =RGBA(98, 86, 132, 1)
                FontWeight: =FontWeight.Semibold
                Height: =34
                Size: =8.2
                Text: ="Horas padrão por categoria e faixa de complexidade em Dynamics 365 & Power Platform"
                Width: =500
                X: =524
                Y: =12

            s04_btnSyncDefaultRates As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editBtnModeFx}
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

        s04_cntRatesCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =528
            Width: =1326
            X: =0
            Y: =66

            s04_rectRateHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =1326
                X: =0
                Y: =0

            s04_lblRateColCat As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="CATEGORIA"
                Width: =340
                X: =16
                Y: =0

            s04_lblRateColComp As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="COMPLEXIDADE"
                Width: =300
                X: =372
                Y: =0

            s04_lblRateColOpt As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="HORAS OTIMISTAS"
                Width: =156
                X: =688
                Y: =0

            s04_lblRateColPess As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="HORAS PESSIMISTAS"
                Width: =156
                X: =860
                Y: =0

            s04_lblRateColAvg As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="MÉDIA"
                Width: =104
                X: =1030
                Y: =0

            s04_lblRateColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="AÇÃO"
                Width: =160
                X: =1150
                Y: =0

            s04_galRates As gallery.galleryVertical:
                Height: =492
                Items: |-
                    =Filter(
                        colEffectiveRates,
                        IsBlank(s04_ddCompCat.Selected.Value) ||
                        s04_ddCompCat.Selected.Value = "Todas as categorias" ||
                        Category = s04_ddCompCat.Selected.Value
                    )
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =46
                Width: =1326
                X: =0
                Y: =36

                s04_rectRateSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =45

                s04_lblRateRowCat As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =9
                    Text: =ThisItem.Category
                    Width: =340
                    X: =16
                    Y: =8

                s04_btnRateRowComp As button:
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

                s04_txtRateRowOpt As text:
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

                s04_txtRateRowPess As text:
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

                s04_lblRateRowAvg As label:
                    Align: =Align.Right
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =9
                    Text: =Text((If(!IsBlank(Trim(s04_txtRateRowOpt.Text)), Value(Trim(s04_txtRateRowOpt.Text)), ThisItem.Opt) + If(!IsBlank(Trim(s04_txtRateRowPess.Text)), Value(Trim(s04_txtRateRowPess.Text)), ThisItem.Pess)) / 2, "0.0") & " h"
                    Width: =104
                    X: =1030
                    Y: =8

                s04_btnSaveRateRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    DisplayMode: =${editBtnModeFx}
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
                    Y: =8

    s04_cntHol As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =594
        Visible: =varSettingsTab = "HOL"
        Width: =1326
        X: =20
        Y: =162

        s04_cntHolBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =64
            Width: =1326
            X: =0
            Y: =0

            s04_lblHolDateCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Data do Feriado"
                Width: =190
                X: =16
                Y: =6

            s04_dpHolDate As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Today()
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                Size: =9
                Width: =190
                X: =16
                Y: =24

            s04_lblHolNameCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Nome do Feriado"
                Width: =560
                X: =222
                Y: =6

            s04_txtHolName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                HintText: ="Ex.: Aniversário do Município, Emenda Corporativa..."
                RadiusBottomLeft: =4
                RadiusBottomRight: =4
                RadiusTopLeft: =4
                RadiusTopRight: =4
                Size: =9
                Width: =560
                X: =222
                Y: =24

            s04_btnAddHoliday As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                DisplayMode: =${editBtnModeFx}
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addHolidayFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="+ Adicionar Feriado"
                Width: =234
                X: =800
                Y: =22

            s04_btnGenNationalHolidays As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                DisplayMode: =${editBtnModeFx}
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", genNationalHolidaysFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Carregar Feriados Nacionais"
                Width: =264
                X: =1046
                Y: =22

        s04_cntHolCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =522
            Width: =1326
            X: =0
            Y: =72

            s04_rectHolHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =36
                Width: =1326
                X: =0
                Y: =0

            s04_lblHolColDate As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="DATA"
                Width: =180
                X: =16
                Y: =0

            s04_lblHolColName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="FERIADO"
                Width: =820
                X: =210
                Y: =0

            s04_lblHolColScope As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="ABRANGÊNCIA"
                Width: =160
                X: =1046
                Y: =0

            s04_lblHolColAction As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                Size: =8
                Text: ="AÇÃO"
                Width: =84
                X: =1224
                Y: =0

            s04_lblEmptyHolidays As label:
                Align: =Align.Center
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =54
                Size: =9.5
                Text: ="Nenhum feriado cadastrado para este orçamento. Utilize '+ Adicionar Feriado' ou 'Carregar Feriados Nacionais'."
                Visible: =CountRows(colProjHolidays) = 0
                Width: =960
                X: =183
                Y: =210

            s04_galHolidays As gallery.galleryVertical:
                Height: =486
                Items: =Sort(colProjHolidays, 'Data do feriado', SortOrder.Ascending)
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =46
                Visible: =CountRows(colProjHolidays) > 0
                Width: =1326
                X: =0
                Y: =36

                s04_rectHolSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1326
                    X: =0
                    Y: =45

                s04_lblHolRowDate As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =9
                    Text: =If(!IsBlank(ThisItem.'Data do feriado'), Text(ThisItem.'Data do feriado', "dd/mm/yyyy"), "-")
                    Width: =180
                    X: =16
                    Y: =8

                s04_lblHolRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =9
                    Text: =Coalesce(ThisItem.'Nome do feriado', "Feriado")
                    Width: =820
                    X: =210
                    Y: =8

                s04_btnHolRowScope As button:
                    BorderThickness: =0
                    Color: =If(ThisItem.IsGlobal, RGBA(18, 4, 42, 1), RGBA(255, 255, 255, 1))
                    DisplayMode: =DisplayMode.View
                    Fill: =If(ThisItem.IsGlobal, RGBA(127, 240, 255, 1), RGBA(90, 23, 154, 1))
                    FontWeight: =FontWeight.Bold
                    Height: =24
                    RadiusBottomLeft: =10
                    RadiusBottomRight: =10
                    RadiusTopLeft: =10
                    RadiusTopRight: =10
                    Size: =7.8
                    Text: =If(ThisItem.IsGlobal, "Global", "Orçamento")
                    Width: =126
                    X: =1046
                    Y: =11

                s04_icoDelHoliday As icon.Trash:
                    Color: =RGBA(180, 35, 24, 1)
                    DisplayMode: =${editBtnModeFx}
                    Height: =22
                    Icon: =Icon.Trash
${yamlProp("OnSelect", deleteHolidayFx, 20)}
                    Width: =22
                    X: =1255
                    Y: =12`;

    const extraResetFx = [
        "Reset(s04_txtSafety)",
        "Reset(s04_txtMargin)",
        "Reset(s04_txtAdditional)",
        "Reset(s04_txtWorkHours)",
        "Reset(s04_txtNewTaxName)",
        "Reset(s04_txtNewTaxPct)",
        "Reset(s04_txtNewProfName)",
        "Reset(s04_txtNewProfCost)",
        "Reset(s04_txtNewProfSale)",
        "Reset(s04_txtNewProfCap)",
        "Reset(s04_ddCompCat)",
        "Reset(s04_dpHolDate)",
        "Reset(s04_txtHolName)"
    ].join(";\n");

    return renderWorkspaceShell("s04", 2, {
        screenName: "ScrSettings",
        bodyYaml,
        extraResetFx,
        customSaveFx: saveFinParamsCoreFx
    });
}

module.exports = {
    buildScrSettings
};
