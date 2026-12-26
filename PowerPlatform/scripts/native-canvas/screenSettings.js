"use strict";

/**
 * Tela 04 Parâmetros (ScrSettings) — 100% Nativa conectada ao Microsoft Dataverse.
 *
 * 4 subabas nativas (varSettingsTab = "FIN" | "PROF" | "COMP" | "HOL"):
 *   1. FIN: Margem, Adicional, Segurança, Impostos, Coeficientes de Atividades (s04_galActCoeffs) e Tributos (s04_galTaxes)
 *   2. PROF: 9 Perfis Oficiais Semantix ARC/AD/PM + cadastro/edição em 'Perfis Profissionais' (s04_galProfiles) com Max(1, ...)
 *   3. COMP: Matriz de Complexidade 'Taxas de Complexidade' (OrgOwned) com upsert por chave alternativa (s04_galRates)
 *   4. HOL: Feriados (s04_dpHolidayDate, s04_txtHolidayName, Gerar Feriados Nacionais, s04_galHolidays + s04_icoDelHoliday)
 */

const { yamlProp, indentLines } = require("./constants");
const { renderShell } = require("./shell");
const {
    fxRefreshMasterCatalogs,
    fxReloadProjectEstimates,
    fxReloadProjectHolidays,
    fxRecalculateMemory,
    fxSaveCurrentProjectToDataverse
} = require("./engineFormulas");

function stripSemi(fx) {
    return String(fx).trim().replace(/;+\s*$/, "");
}

function renderSubtabButton(name, x, width, code, labelText) {
    return `        ${name} As button:
            BorderColor: =If(varSettingsTab = "${code}", RGBA(127, 240, 255, 1), RGBA(214, 198, 245, 1))
            BorderThickness: =1
            Color: =If(varSettingsTab = "${code}", RGBA(255, 255, 255, 1), RGBA(90, 23, 154, 1))
            Fill: =If(varSettingsTab = "${code}", RGBA(90, 23, 154, 1), RGBA(246, 242, 255, 1))
            FontWeight: =FontWeight.Bold
            Height: =32
            HoverColor: =RGBA(255, 255, 255, 1)
            HoverFill: =RGBA(127, 53, 253, 1)
            OnSelect: =Set(varSettingsTab, "${code}")
            RadiusBottomLeft: =6
            RadiusBottomRight: =6
            RadiusTopLeft: =6
            RadiusTopRight: =6
            Size: =8.5
            Text: ="${labelText}"
            Width: =${width}
            X: =${x}
            Y: =6`;
}

function buildScrSettings() {
    const saveFinParamsFx = `If(!IsBlank(Trim(s04_txtMarginPct.Text)), Set(varMarginPct, Value(Trim(s04_txtMarginPct.Text))));
If(!IsBlank(Trim(s04_txtAdditionalPct.Text)), Set(varAdditionalPct, Value(Trim(s04_txtAdditionalPct.Text))));
If(!IsBlank(Trim(s04_txtSafetyPct.Text)), Set(varSafetyPct, Value(Trim(s04_txtSafetyPct.Text))));
If(!IsBlank(Trim(s04_txtTaxPct.Text)), Set(varTaxPct, Value(Trim(s04_txtTaxPct.Text))));
${stripSemi(fxSaveCurrentProjectToDataverse())};
Set(varStatus, "Parâmetros financeiros, coeficientes e impostos salvos no projeto Dataverse.")`;

    const applyActCoeffFx = `With(
    {
        _cPctIn: If(!IsBlank(Trim(s04_txtActCoeffPct.Text)), Value(Trim(s04_txtActCoeffPct.Text)), Round(ThisItem.Coeff * 100, 1)),
        _rIn: If(!IsBlank(Trim(s04_txtActRate.Text)), Value(Trim(s04_txtActRate.Text)), ThisItem.DefaultRate)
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
    Set(varStatus, "Coeficiente de '" & ThisItem.Name & "' atualizado em memória; clique em 'Salvar Parâmetros no Projeto' para persistir.")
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
    Set(varTaxPct, Round(Sum(colProjectTaxes, Percent) * 100, 4));
    Reset(s04_txtNewTaxName);
    Reset(s04_txtNewTaxPct);
    Reset(s04_txtTaxPct);
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Tributo '" & _txNameIn & "' adicionado (Impostos totais: " & Text(varTaxPct, "0.00") & "%).")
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
    Set(varTaxPct, Round(Sum(colProjectTaxes, Percent) * 100, 4));
    Reset(s04_txtTaxPct);
    ${indentLines(stripSemi(fxRecalculateMemory()), 4)};
    Set(varStatus, "Alíquota de '" & ThisItem.Name & "' atualizada (Impostos totais: " & Text(varTaxPct, "0.00") & "%).")
)`;

    const deleteTaxRowFx = `Remove(colProjectTaxes, ThisItem);
Set(varTaxPct, Round(Coalesce(Sum(colProjectTaxes, Percent), 0) * 100, 4));
Reset(s04_txtTaxPct);
${stripSemi(fxRecalculateMemory())};
Set(varStatus, "Tributo removido da composição do projeto.")`;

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

    const syncOfficialProfilesFx = `ForAll(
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
Set(varStatus, "9 perfis oficiais Semantix ARC/AD/PM sincronizados em 'Perfis Profissionais' no Dataverse.")`;

    const addProfileFx = `With(
    {
        _pName: If(IsBlank(Trim(s04_txtNewProfName.Text)), "Especialista Customizado", Trim(s04_txtNewProfName.Text)),
        _pCost: If(!IsBlank(Trim(s04_txtNewProfCost.Text)), Value(Trim(s04_txtNewProfCost.Text)), 115.68),
        _pSale: If(!IsBlank(Trim(s04_txtNewProfSale.Text)), Value(Trim(s04_txtNewProfSale.Text)), 115.68),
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
    Set(varStatus, "Perfil '" & _pName & "' cadastrado em 'Perfis Profissionais' no Dataverse.")
)`;

    const saveProfileRowFx = `With(
    {
        _profId: ThisItem.'Perfil Profissional',
        _rName: If(IsBlank(Trim(s04_txtProfRowName.Text)), Coalesce(ThisItem.'Nome do perfil', "Senior AD04"), Trim(s04_txtProfRowName.Text)),
        _rCost: If(!IsBlank(Trim(s04_txtProfRowCost.Text)), Value(Trim(s04_txtProfRowCost.Text)), If(!IsBlank(ThisItem.'Custo por hora'), Value(ThisItem.'Custo por hora'), 115.68)),
        _rSale: If(!IsBlank(Trim(s04_txtProfRowSale.Text)), Value(Trim(s04_txtProfRowSale.Text)), If(!IsBlank(ThisItem.'Valor de venda por hora'), Value(ThisItem.'Valor de venda por hora'), 115.68)),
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
    Set(varStatus, "Perfil '" & _rName & "' atualizado no Dataverse.")
)`;

    const compFilterItemsFx = `Ungroup(
    Table(
        { Items: Table({ Value: "Todas as categorias" }) },
        { Items: colCategories }
    ),
    Items
)`;

    const seedDefaultRatesFx = `ForAll(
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
Set(varStatus, "Matriz padrão sincronizada em 'Taxas de Complexidade' (OrgOwned) no Dataverse.")`;

    const saveRateRowFx = `With(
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
    Set(varStatus, "Taxa '" & _catKey & " • " & _compKey & "' gravada no Dataverse.")
)`;

    const addHolidayFx = `With(
    {
        _holName: If(IsBlank(Trim(s04_txtHolidayName.Text)), "Feriado Corporativo", Trim(s04_txtHolidayName.Text)),
        _holDate: Coalesce(s04_dpHolidayDate.SelectedDate, Today())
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
    Reset(s04_txtHolidayName);
    Reset(s04_dpHolidayDate);
    Refresh(Feriados);
    ${indentLines(stripSemi(fxReloadProjectHolidays()), 4)};
    Set(varStatus, "Feriado '" & _holName & "' gravado na tabela Feriados.")
)`;

    const genNationalHolidaysFx = `With(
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
    Set(varStatus, "Calendário nacional de feriados (" & Text(_yr) & ") gerado na tabela Feriados.")
)`;

    const deleteHolidayFx = `RemoveIf(Feriados, Feriado = ThisItem.HolidayId);
Refresh(Feriados);
${stripSemi(fxReloadProjectHolidays())};
Set(varStatus, "Feriado removido da tabela Feriados no Dataverse.")`;

    const subtabsBar = [
        renderSubtabButton("s04_btnTabFin", 12, 262, "FIN", "1. Financeiro & Atividades"),
        renderSubtabButton("s04_btnTabProf", 284, 286, "PROF", "2. Perfis Semantix ARC/AD/PM"),
        renderSubtabButton("s04_btnTabComp", 580, 274, "COMP", "3. Matriz de Complexidade"),
        renderSubtabButton("s04_btnTabHol", 864, 242, "HOL", "4. Feriados")
    ].join("\n\n");

    const bodyYaml = `    s04_cntSubtabs As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        BorderColor: =RGBA(225, 216, 245, 1)
        BorderStyle: =BorderStyle.Solid
        BorderThickness: =1
        Fill: =RGBA(255, 255, 255, 1)
        Height: =44
        Width: =1118
        X: =234
        Y: =118

${subtabsBar}

    s04_cntFinTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =588
        Visible: =varSettingsTab = "FIN"
        Width: =1118
        X: =234
        Y: =168

        s04_cntFinTopCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =68
            Width: =1118
            X: =0
            Y: =0

            s04_lblMarginCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Margem (%)"
                Width: =170
                X: =14
                Y: =6

            s04_txtMarginPct As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varMarginPct, 35))
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
${yamlProp("OnChange", `If(!IsBlank(Trim(Self.Text)), Set(varMarginPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                Size: =9.5
                Width: =170
                X: =14
                Y: =26

            s04_lblAddCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Adicional (%)"
                Width: =170
                X: =198
                Y: =6

            s04_txtAdditionalPct As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varAdditionalPct, 5))
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
${yamlProp("OnChange", `If(!IsBlank(Trim(Self.Text)), Set(varAdditionalPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                Size: =9.5
                Width: =170
                X: =198
                Y: =26

            s04_lblSafetyCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Segurança (%)"
                Width: =170
                X: =382
                Y: =6

            s04_txtSafetyPct As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varSafetyPct, 40))
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
${yamlProp("OnChange", `If(!IsBlank(Trim(Self.Text)), Set(varSafetyPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                Size: =9.5
                Width: =170
                X: =382
                Y: =26

            s04_lblTaxCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Impostos (%)"
                Width: =170
                X: =566
                Y: =6

            s04_txtTaxPct As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =Text(Coalesce(varTaxPct, 11.05))
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
${yamlProp("OnChange", `If(!IsBlank(Trim(Self.Text)), Set(varTaxPct, Value(Trim(Self.Text)));\n${stripSemi(fxRecalculateMemory())})`, 16)}
                Size: =9.5
                Width: =170
                X: =566
                Y: =26

            s04_btnSaveFinParams As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
                Fill: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =36
                HoverColor: =RGBA(255, 255, 255, 1)
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", saveFinParamsFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="Salvar Parâmetros no Projeto"
                Width: =348
                X: =756
                Y: =22

        s04_cntActCoeffsCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =510
            Width: =618
            X: =0
            Y: =76

            s04_rectActHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =618
                X: =0
                Y: =0

            s04_lblActHdrTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
                Text: ="Coeficientes e Taxas Padrão por Atividade"
                Width: =290
                X: =12
                Y: =0

            s04_lblActHdrCols As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =7.5
                Text: ="COEF (%)   |   TAXA (R$/H)   |   AÇÃO"
                Width: =300
                X: =306
                Y: =0

            s04_galActCoeffs As gallery.galleryVertical:
                Height: =474
                Items: =colActivityDefs
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =50
                Width: =618
                X: =0
                Y: =34

                s04_rectActSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =618
                    X: =0
                    Y: =49

                s04_lblActRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =22
                    Size: =8.5
                    Text: =ThisItem.Name
                    Width: =286
                    X: =12
                    Y: =5

                s04_lblActRowProf As label:
                    Color: =RGBA(98, 86, 132, 1)
                    FontWeight: =FontWeight.Normal
                    Height: =18
                    Size: =7.5
                    Text: =ThisItem.DefaultProfile & If(ThisItem.Kind = "DERIVED", " • Derivada", " • Direta Fit-Gap")
                    Width: =286
                    X: =12
                    Y: =26

                s04_txtActCoeffPct As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(If(Abs(ThisItem.Coeff) > 1, ThisItem.Coeff, ThisItem.Coeff * 100), 1))
                    DisplayMode: =If(ThisItem.Kind = "DERIVED", DisplayMode.Edit, DisplayMode.View)
                    Fill: =If(ThisItem.Kind = "DERIVED", RGBA(251, 250, 253, 1), RGBA(242, 240, 248, 1))
                    Format: =TextFormat.Number
                    Height: =30
                    Size: =8.5
                    Width: =86
                    X: =310
                    Y: =10

                s04_txtActRate As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(ThisItem.DefaultRate, 2))
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    Size: =8.5
                    Width: =104
                    X: =406
                    Y: =10

                s04_btnApplyActCoeff As button:
                    BorderThickness: =0
                    Color: =RGBA(255, 255, 255, 1)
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
                    Width: =86
                    X: =520
                    Y: =10

        s04_cntTaxesCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =510
            Width: =488
            X: =630
            Y: =76

            s04_rectTaxHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =488
                X: =0
                Y: =0

            s04_lblTaxHdrTitle As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8.5
                Text: ="Composição de Tributos Gross-Up (" & Text(Round(varTaxPct, 2)) & "%)"
                Width: =464
                X: =12
                Y: =0

            s04_txtNewTaxName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =30
                HintText: ="Nome do tributo (ISS, PIS...)"
                Size: =8.5
                Width: =232
                X: =12
                Y: =44

            s04_txtNewTaxPct As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =30
                HintText: ="Alíq. %"
                Size: =8.5
                Width: =96
                X: =252
                Y: =44

            s04_btnAddTax As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =30
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addTaxFx, 16)}
                RadiusBottomLeft: =5
                RadiusBottomRight: =5
                RadiusTopLeft: =5
                RadiusTopRight: =5
                Size: =8
                Text: ="+ Tributo"
                Width: =118
                X: =358
                Y: =44

            s04_galTaxes As gallery.galleryVertical:
                Height: =420
                Items: =colProjectTaxes
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =48
                Width: =488
                X: =0
                Y: =86

                s04_rectTaxRowSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =488
                    X: =0
                    Y: =47

                s04_lblTaxRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =34
                    Size: =8.5
                    Text: =ThisItem.Name
                    Width: =232
                    X: =12
                    Y: =7

                s04_txtRowTaxPct As text:
                    Align: =Align.Right
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Text(Round(If(Abs(ThisItem.Percent) > 1, ThisItem.Percent, ThisItem.Percent * 100), 2))
                    Fill: =RGBA(251, 250, 253, 1)
                    Format: =TextFormat.Number
                    Height: =30
                    Size: =8.5
                    Width: =86
                    X: =252
                    Y: =9

                s04_btnApplyTaxRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
                    Fill: =RGBA(127, 240, 255, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
${yamlProp("OnSelect", applyTaxRowFx, 20)}
                    RadiusBottomLeft: =4
                    RadiusBottomRight: =4
                    RadiusTopLeft: =4
                    RadiusTopRight: =4
                    Size: =7.5
                    Text: ="Aplicar"
                    Width: =84
                    X: =348
                    Y: =9

                s04_icoDelTax As icon.Trash:
                    Color: =RGBA(180, 35, 24, 1)
                    Height: =20
                    Icon: =Icon.Trash
${yamlProp("OnSelect", deleteTaxRowFx, 20)}
                    Width: =20
                    X: =448
                    Y: =14

    s04_cntProfTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =588
        Visible: =varSettingsTab = "PROF"
        Width: =1118
        X: =234
        Y: =168

        s04_cntProfBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =104
            Width: =1118
            X: =0
            Y: =0

            s04_lblProfHint As label:
                Color: =RGBA(18, 4, 42, 1)
                FontWeight: =FontWeight.Semibold
                Height: =28
                Size: =9
                Text: ="Catálogo Corporativo 'Perfis Profissionais' (9 faixas oficiais Semantix ARC / AD / PM)"
                Width: =680
                X: =14
                Y: =10

            s04_btnSyncOfficialProfiles As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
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
                Text: ="Sincronizar 9 Perfis Oficiais Semantix no Dataverse"
                Width: =396
                X: =708
                Y: =8

            s04_txtNewProfName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                HintText: ="Novo perfil profissional (ex.: Consultor Especialista)..."
                Size: =9
                Width: =430
                X: =14
                Y: =56

            s04_txtNewProfCost As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
                HintText: ="Custo/h (R$)"
                Size: =9
                Width: =156
                X: =456
                Y: =56

            s04_txtNewProfSale As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
                HintText: ="Venda/h (R$)"
                Size: =9
                Width: =156
                X: =624
                Y: =56

            s04_txtNewProfCap As text:
                Align: =Align.Right
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: ="1"
                Fill: =RGBA(251, 250, 253, 1)
                Format: =TextFormat.Number
                Height: =32
                HintText: ="Cap. >= 1"
                Size: =9
                Width: =118
                X: =792
                Y: =56

            s04_btnAddProfile As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
                Fill: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Bold
                Height: =32
                HoverFill: =RGBA(127, 53, 253, 1)
${yamlProp("OnSelect", addProfileFx, 16)}
                RadiusBottomLeft: =6
                RadiusBottomRight: =6
                RadiusTopLeft: =6
                RadiusTopRight: =6
                Size: =8.5
                Text: ="+ Adicionar Perfil"
                Width: =182
                X: =922
                Y: =56

        s04_cntProfilesList As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =474
            Width: =1118
            X: =0
            Y: =112

            s04_rectProfHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =1118
                X: =0
                Y: =0

            s04_lblProfColName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="NOME DO PERFIL PROFISSIONAL"
                Width: =430
                X: =14
                Y: =0

            s04_lblProfColCost As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="CUSTO / HORA (R$)"
                Width: =156
                X: =456
                Y: =0

            s04_lblProfColSale As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="VENDA / HORA (R$)"
                Width: =156
                X: =624
                Y: =0

            s04_lblProfColCap As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="CAP. PARALELA"
                Width: =118
                X: =792
                Y: =0

            s04_lblProfColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="AÇÃO"
                Width: =182
                X: =922
                Y: =0

            s04_galProfiles As gallery.galleryVertical:
                Height: =438
                Items: =Sort('Perfis Profissionais', 'Nome do perfil', SortOrder.Ascending)
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =48
                Width: =1118
                X: =0
                Y: =34

                s04_rectProfSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1118
                    X: =0
                    Y: =47

                s04_txtProfRowName As text:
                    BorderColor: =RGBA(198, 182, 238, 1)
                    BorderThickness: =1
                    Color: =RGBA(18, 4, 42, 1)
                    Default: =Coalesce(ThisItem.'Nome do perfil', "")
                    Fill: =RGBA(251, 250, 253, 1)
                    Height: =30
                    Size: =9
                    Width: =430
                    X: =14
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
                    Size: =9
                    Width: =156
                    X: =456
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
                    Size: =9
                    Width: =156
                    X: =624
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
                    Size: =9
                    Width: =118
                    X: =792
                    Y: =9

                s04_btnSaveProfRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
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
                    Width: =182
                    X: =922
                    Y: =9

    s04_cntCompTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =588
        Visible: =varSettingsTab = "COMP"
        Width: =1118
        X: =234
        Y: =168

        s04_cntCompBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =60
            Width: =1118
            X: =0
            Y: =0

            s04_lblCompCatCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Filtrar Categoria Fit-Gap"
                Width: =310
                X: =14
                Y: =5

            s04_ddCompCatFilter As dropdown:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =varCompCatFilter
                Fill: =RGBA(251, 250, 253, 1)
                Height: =30
${yamlProp("Items", compFilterItemsFx, 16)}
                OnChange: =Set(varCompCatFilter, Self.Selected.Value)
                Size: =9
                Value: =Value
                Width: =310
                X: =14
                Y: =23

            s04_btnSeedDefaultRates As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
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
                Text: ="Sincronizar Matriz Padrão no Dataverse"
                Width: =318
                X: =786
                Y: =14

        s04_cntRatesCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =518
            Width: =1118
            X: =0
            Y: =68

            s04_rectRateHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =1118
                X: =0
                Y: =0

            s04_lblRateColCat As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="CATEGORIA"
                Width: =280
                X: =14
                Y: =0

            s04_lblRateColComp As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="COMPLEXIDADE"
                Width: =260
                X: =306
                Y: =0

            s04_lblRateColOpt As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="HORAS OTIMISTAS"
                Width: =136
                X: =576
                Y: =0

            s04_lblRateColPess As label:
                Align: =Align.Right
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="HORAS PESSIMISTAS"
                Width: =136
                X: =724
                Y: =0

            s04_lblRateColAvg As label:
                Align: =Align.Right
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="MÉDIA"
                Width: =86
                X: =870
                Y: =0

            s04_lblRateColAct As label:
                Align: =Align.Center
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="AÇÃO"
                Width: =136
                X: =968
                Y: =0

            s04_galRates As gallery.galleryVertical:
                Height: =482
                Items: |-
                    =Filter(
                        colEffectiveRates,
                        IsBlank(s04_ddCompCatFilter.Selected.Value) ||
                        s04_ddCompCatFilter.Selected.Value = "Todas as categorias" ||
                        Category = s04_ddCompCatFilter.Selected.Value
                    )
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =46
                Width: =1118
                X: =0
                Y: =34

                s04_rectRateSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1118
                    X: =0
                    Y: =45

                s04_lblRateRowCat As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =9
                    Text: =ThisItem.Category
                    Width: =280
                    X: =14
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
                    Width: =220
                    X: =306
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
                    Size: =9
                    Width: =136
                    X: =576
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
                    Size: =9
                    Width: =136
                    X: =724
                    Y: =8

                s04_lblRateRowAvg As label:
                    Align: =Align.Right
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =9
                    Text: =Text((If(!IsBlank(Trim(s04_txtRateRowOpt.Text)), Value(Trim(s04_txtRateRowOpt.Text)), ThisItem.Opt) + If(!IsBlank(Trim(s04_txtRateRowPess.Text)), Value(Trim(s04_txtRateRowPess.Text)), ThisItem.Pess)) / 2, "0.0") & " h"
                    Width: =86
                    X: =870
                    Y: =8

                s04_btnSaveRateRow As button:
                    BorderThickness: =0
                    Color: =RGBA(18, 4, 42, 1)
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
                    Width: =136
                    X: =968
                    Y: =8

    s04_cntHolTab As groupContainer.manualLayoutContainer:
        LayoutDirection: =LayoutDirection.Horizontal
        LayoutMode: =LayoutMode.Manual
        Fill: =RGBA(251, 250, 253, 1)
        Height: =588
        Visible: =varSettingsTab = "HOL"
        Width: =1118
        X: =234
        Y: =168

        s04_cntHolBar As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =66
            Width: =1118
            X: =0
            Y: =0

            s04_lblHolDateCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Data do Feriado"
                Width: =180
                X: =14
                Y: =6

            s04_dpHolidayDate As datepicker:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                DefaultDate: =Today()
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                Size: =9
                Width: =180
                X: =14
                Y: =24

            s04_lblHolNameCap As label:
                Color: =RGBA(90, 23, 154, 1)
                FontWeight: =FontWeight.Semibold
                Height: =16
                Size: =8
                Text: ="Nome do Feriado"
                Width: =440
                X: =208
                Y: =6

            s04_txtHolidayName As text:
                BorderColor: =RGBA(198, 182, 238, 1)
                BorderThickness: =1
                Color: =RGBA(18, 4, 42, 1)
                Default: =""
                Fill: =RGBA(251, 250, 253, 1)
                Height: =32
                HintText: ="Ex.: Aniversário do Município, Emenda..."
                Size: =9
                Width: =440
                X: =208
                Y: =24

            s04_btnAddHoliday As button:
                BorderThickness: =0
                Color: =RGBA(18, 4, 42, 1)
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
                Width: =202
                X: =664
                Y: =22

            s04_btnGenNationalHolidays As button:
                BorderThickness: =0
                Color: =RGBA(255, 255, 255, 1)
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
                Text: ="Gerar Feriados Nacionais"
                Width: =226
                X: =878
                Y: =22

        s04_cntHolCard As groupContainer.manualLayoutContainer:
            LayoutDirection: =LayoutDirection.Horizontal
            LayoutMode: =LayoutMode.Manual
            BorderColor: =RGBA(225, 216, 245, 1)
            BorderStyle: =BorderStyle.Solid
            BorderThickness: =1
            Fill: =RGBA(255, 255, 255, 1)
            Height: =512
            Width: =1118
            X: =0
            Y: =74

            s04_rectHolHdr As rectangle:
                Fill: =RGBA(37, 8, 74, 1)
                Height: =34
                Width: =1118
                X: =0
                Y: =0

            s04_lblHolColDate As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="DATA"
                Width: =160
                X: =14
                Y: =0

            s04_lblHolColName As label:
                Color: =RGBA(255, 255, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="FERIADO"
                Width: =680
                X: =184
                Y: =0

            s04_lblHolColScope As label:
                Color: =RGBA(127, 240, 255, 1)
                FontWeight: =FontWeight.Bold
                Height: =34
                Size: =8
                Text: ="ESCOPO"
                Width: =140
                X: =876
                Y: =0

            s04_galHolidays As gallery.galleryVertical:
                Height: =476
                Items: =Sort(colProjHolidays, 'Data do feriado', SortOrder.Ascending)
                Layout: =Layout.Vertical
                TemplateFill: =RGBA(255, 255, 255, 1)
                TemplatePadding: =0
                TemplateSize: =44
                Width: =1118
                X: =0
                Y: =34

                s04_rectHolSep As rectangle:
                    Fill: =RGBA(238, 233, 248, 1)
                    Height: =1
                    Width: =1118
                    X: =0
                    Y: =43

                s04_lblHolRowDate As label:
                    Color: =RGBA(90, 23, 154, 1)
                    FontWeight: =FontWeight.Bold
                    Height: =30
                    Size: =9
                    Text: =If(!IsBlank(ThisItem.'Data do feriado'), Text(ThisItem.'Data do feriado', "dd/mm/yyyy"), "-")
                    Width: =160
                    X: =14
                    Y: =7

                s04_lblHolRowName As label:
                    Color: =RGBA(18, 4, 42, 1)
                    FontWeight: =FontWeight.Semibold
                    Height: =30
                    Size: =9
                    Text: =Coalesce(ThisItem.'Nome do feriado', "Feriado")
                    Width: =680
                    X: =184
                    Y: =7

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
                    Size: =7.5
                    Text: =If(ThisItem.IsGlobal, "Global", "Projeto")
                    Width: =110
                    X: =876
                    Y: =10

                s04_icoDelHoliday As icon.Trash:
                    Color: =RGBA(180, 35, 24, 1)
                    Height: =22
                    Icon: =Icon.Trash
${yamlProp("OnSelect", deleteHolidayFx, 20)}
                    Width: =22
                    X: =1068
                    Y: =11`;

    const extraResetFx = [
        "Reset(s04_txtMarginPct);",
        "Reset(s04_txtAdditionalPct);",
        "Reset(s04_txtSafetyPct);",
        "Reset(s04_txtTaxPct);",
        "Reset(s04_txtNewTaxName);",
        "Reset(s04_txtNewTaxPct);",
        "Reset(s04_txtNewProfName);",
        "Reset(s04_txtNewProfCost);",
        "Reset(s04_txtNewProfSale);",
        "Reset(s04_txtNewProfCap);",
        "Reset(s04_ddCompCatFilter);",
        "Reset(s04_dpHolidayDate);",
        "Reset(s04_txtHolidayName);"
    ].join("\n");

    return renderShell("s04", 4, {
        screenName: "ScrSettings",
        bodyYaml,
        extraResetFx
    });
}

module.exports = {
    buildScrSettings
};
