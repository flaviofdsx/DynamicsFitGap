using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace DynamicsFitGap;

public sealed class MainForm : Form
{
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");
    private static readonly Color CanvasColor = Color.FromArgb(251, 250, 253);
    private static readonly Color SurfaceColor = Color.FromArgb(244, 241, 250);
    private static readonly Color InkColor = Color.FromArgb(22, 18, 31);
    private static readonly Color MutedColor = Color.FromArgb(105, 98, 116);
    private static readonly Color BorderColor = Color.FromArgb(230, 223, 239);
    private static readonly Color BrandColor = Color.FromArgb(90, 23, 154);
    private static readonly Color AccentColor = Color.FromArgb(127, 53, 253);
    private static readonly Color DeepPurpleColor = Color.FromArgb(37, 8, 74);
    private static readonly Color DeepestPurpleColor = Color.FromArgb(18, 4, 42);
    private static readonly Color CyanColor = Color.FromArgb(127, 240, 255);
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private ProjectDocument _project = ProjectFactory.CreateNew();
    private string? _currentFilePath;
    private readonly TextBox _nameInput = new();
    private readonly TextBox _clientInput = new();
    private readonly TextBox _proposalInput = new();
    private readonly DataGridView _requirementsGrid = new();
    private readonly DataGridView _itemsGrid = new();
    private readonly DataGridView _requirementActivitiesGrid = new();
    private readonly DataGridView _activityParametersGrid = new();
    private readonly DataGridView _professionalProfilesGrid = new();
    private readonly DataGridView _taxesGrid = new();
    private readonly DataGridView _complexityRatesGrid = new();
    private readonly DataGridView _holidaysGrid = new();
    private readonly ComboBox _batchCategoryCombo = new();
    private readonly ComboBox _batchComplexityCombo = new();
    private readonly DataGridView _summaryActivitiesGrid = new();
    private readonly DataGridView _summaryRequirementsGrid = new();
    private readonly GanttChartView _ganttChart = new();
    private DataGridView? _activeGrid;
    private readonly Label _statusLabel = new();
    private readonly Panel _pageHost = new();
    private readonly List<Button> _navigationButtons = [];
    private readonly Label[] _scenarioHours = [new(), new(), new()];
    private readonly Label[] _scenarioPrices = [new(), new(), new()];
    private Image? _brandLogo;
    private readonly TextBox _marginInput = new();
    private readonly TextBox _taxInput = new();
    private readonly TextBox _additionalInput = new();
    private readonly TextBox _safetyInput = new();
    private readonly TextBox _objectiveInput = new();
    private readonly TextBox _scopeInput = new();
    private readonly TextBox _outOfScopeInput = new();
    private readonly TextBox _assumptionsInput = new();
    private readonly TextBox _responsibilitiesInput = new();
    private readonly TextBox _deliverablesInput = new();
    private readonly TextBox _risksInput = new();
    private readonly TextBox _durationInput = new();
    private readonly TextBox _paymentTermsInput = new();
    private readonly TextBox _billingMilestonesInput = new();
    private readonly TextBox _validityDaysInput = new();
    private readonly List<ProposalVariableEditor> _proposalEditors = [];
    private readonly DateTimePicker _scheduleStartPicker = new();
    private readonly NumericUpDown _scheduleHoursPerDayInput = new();
    private readonly Label _scheduleSummaryLabel = new();
    private readonly Label _scheduleHelpLabel = new();
    private readonly DataGridView _portfolioGrid = new();
    private readonly TextBox _portfolioSearchInput = new();
    private readonly ComboBox _portfolioStageFilter = new();
    private readonly List<PortfolioSummaryItem> _portfolioItems = [];
    private string? _portfolioFolderPath;
    private readonly ComboBox _lcStageCombo = new();
    private readonly TextBox _lcEstStartInput = new();
    private readonly TextBox _lcSdmNameInput = new();
    private readonly TextBox _lcSentSdmInput = new();
    private readonly TextBox _lcClientRecNameInput = new();
    private readonly TextBox _lcClientRecRoleInput = new();
    private readonly TextBox _lcClientRecEmailInput = new();
    private readonly TextBox _lcSentClientInput = new();
    private readonly TextBox _lcDecisionDateInput = new();
    private readonly TextBox _lcDecisionNotesInput = new();
    private readonly Label _funnelKpiLabel = new();
    private readonly Panel _funnelBarsPanel = new();
    private readonly TextBox _nlqInput = new();
    private readonly Label _nlqAnswerLabel = new();
    private readonly DataGridView _nlqResultsGrid = new();
    private readonly Button _toolbarStageBadgeButton = new();
    private readonly Dictionary<string, Button> _overviewLifecycleButtons = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, Button> _lifecyclePageButtons = new(StringComparer.OrdinalIgnoreCase);
    private readonly Label _overviewLifecycleMetaLabel = new();
    private readonly Label _portfolioSummaryLabel = new();
    private readonly Label _fitGapPreviewLabel = new();
    private Control? _portfolioPageControl;
    private Control? _overviewPageControl;
    private Control? _lifecyclePageControl;
    private bool _updatingProposalEditor;
    private bool _updatingRequirementActivitiesGrid;
    private bool _updatingLifecycleFields;
    private bool _clearingPortfolioFilters;

    public MainForm()
    {
        Text = "Dynamics FitGap Studio | Semantix AI";
        MinimumSize = new Size(1080, 720);
        Size = new Size(1440, 920);
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 9F);
        BackColor = CanvasColor;
        BuildLayout();
        SetProject(_project);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _brandLogo?.Dispose();
            _brandLogo = null;
        }
        base.Dispose(disposing);
    }

    private void BuildLayout()
    {
        var root = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = 1,
            BackColor = BackColor
        };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 236));
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        Controls.Add(root);

        root.Controls.Add(BuildNavigationSidebar(), 0, 0);

        var content = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 3,
            BackColor = CanvasColor,
            Padding = new Padding(18, 0, 18, 14)
        };
        content.RowStyles.Add(new RowStyle(SizeType.Absolute, 54));
        content.RowStyles.Add(new RowStyle(SizeType.Absolute, 104));
        content.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        content.Controls.Add(BuildToolbar(), 0, 0);
        content.Controls.Add(BuildProjectHeader(), 0, 1);
        content.Controls.Add(BuildWorkspacePages(), 0, 2);
        root.Controls.Add(content, 1, 0);
    }

    private Control BuildToolbar()
    {
        var toolbar = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            Padding = new Padding(0, 10, 0, 4),
            BackColor = CanvasColor,
            WrapContents = false
        };

        toolbar.Controls.Add(CreateToolbarButton("Lista de Orçamentos", (_, _) =>
        {
            RefreshPortfolioList();
            if (_portfolioPageControl is not null && _navigationButtons.Count > 0)
                ShowPage(_navigationButtons[0], _portfolioPageControl);
        }));
        toolbar.Controls.Add(CreateToolbarButton("Novo", (_, _) => NewProject()));
        toolbar.Controls.Add(CreateToolbarButton("Abrir arquivo", (_, _) => OpenProject()));
        toolbar.Controls.Add(CreateToolbarButton("Salvar", (_, _) => SaveProject(false)));
        toolbar.Controls.Add(CreateToolbarButton("Salvar como", (_, _) => SaveProject(true)));
        toolbar.Controls.Add(CreateToolbarButton("Exportar técnica", (_, _) => ExportProposal(commercial: false)));
        toolbar.Controls.Add(CreateToolbarButton("Exportar comercial", (_, _) => ExportProposal(commercial: true), primary: true));

        _toolbarStageBadgeButton.Text = $"Fluxo: {LifecycleStages.Estimating}";
        _toolbarStageBadgeButton.AutoSize = true;
        _toolbarStageBadgeButton.Height = 32;
        _toolbarStageBadgeButton.FlatStyle = FlatStyle.Flat;
        _toolbarStageBadgeButton.Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Bold);
        _toolbarStageBadgeButton.BackColor = BrandColor;
        _toolbarStageBadgeButton.ForeColor = Color.White;
        _toolbarStageBadgeButton.Margin = new Padding(2, 0, 8, 0);
        _toolbarStageBadgeButton.Padding = new Padding(9, 0, 9, 0);
        _toolbarStageBadgeButton.Cursor = Cursors.Hand;
        _toolbarStageBadgeButton.FlatAppearance.BorderSize = 0;
        _toolbarStageBadgeButton.Click += (_, _) =>
        {
            if (_lifecyclePageControl is not null && _navigationButtons.Count > 7)
                ShowPage(_navigationButtons[7], _lifecyclePageControl);
        };
        toolbar.Controls.Add(_toolbarStageBadgeButton);

        _statusLabel.Text = "Pronto";
        _statusLabel.ForeColor = MutedColor;
        _statusLabel.AutoSize = true;
        _statusLabel.Margin = new Padding(6, 9, 0, 0);
        toolbar.Controls.Add(_statusLabel);
        return toolbar;
    }

    private static Button CreateToolbarButton(string text, EventHandler click, bool primary = false)
    {
        var button = new Button
        {
            Text = text,
            AutoSize = true,
            Height = 32,
            FlatStyle = FlatStyle.Flat,
            BackColor = primary ? BrandColor : Color.White,
            ForeColor = primary ? Color.White : BrandColor,
            Margin = new Padding(0, 0, 6, 0),
            Padding = new Padding(9, 0, 9, 0),
            Cursor = Cursors.Hand
        };
        button.FlatAppearance.BorderSize = primary ? 0 : 1;
        button.FlatAppearance.BorderColor = BorderColor;
        button.FlatAppearance.MouseOverBackColor = primary ? AccentColor : SurfaceColor;
        button.Click += click;
        return button;
    }

    private Control BuildProjectHeader()
    {
        var header = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 6,
            RowCount = 2,
            Padding = new Padding(18, 10, 18, 8),
            BackColor = Color.White
        };
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 92));
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 42));
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 82));
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 28));
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 92));
        header.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 30));
        header.RowStyles.Add(new RowStyle(SizeType.Absolute, 24));
        header.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var topBar = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            WrapContents = false,
            Margin = new Padding(0)
        };
        topBar.Controls.Add(new Label
        {
            Text = "CONFIGURAÇÃO DA PROPOSTA   •   DYNAMICS 365 & POWER PLATFORM",
            Font = new Font("Segoe UI Semibold", 11F, FontStyle.Bold),
            ForeColor = BrandColor,
            AutoSize = true,
            Margin = new Padding(0, 2, 16, 0)
        });
        header.Controls.Add(topBar, 0, 0);
        header.SetColumnSpan(topBar, 6);

        AddHeaderField(header, "Projeto", _nameInput, 0);
        AddHeaderField(header, "Cliente", _clientInput, 2);
        AddHeaderField(header, "Proposta", _proposalInput, 4);

        _nameInput.TextChanged += (_, _) =>
        {
            _project.Name = _nameInput.Text.Trim();
            RefreshDefaultProposalEditors();
        };
        _clientInput.TextChanged += (_, _) =>
        {
            _project.Client = _clientInput.Text.Trim();
            RefreshDefaultProposalEditors();
        };
        _proposalInput.TextChanged += (_, _) => _project.ProposalCode = _proposalInput.Text.Trim();
        return header;
    }

    private static void AddHeaderField(TableLayoutPanel header, string caption, TextBox input, int column)
    {
        header.Controls.Add(new Label
        {
            Text = caption,
            ForeColor = MutedColor,
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleLeft
        }, column, 1);
        input.AutoSize = false;
        input.Dock = DockStyle.Fill;
        input.Margin = new Padding(0, 7, 16, 7);
        input.BorderStyle = BorderStyle.FixedSingle;
        input.Font = new Font("Segoe UI Semibold", 10F);
        input.BackColor = CanvasColor;
        input.ForeColor = InkColor;
        header.Controls.Add(input, column + 1, 1);
    }

    private Control BuildNavigationSidebar()
    {
        var sidebar = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 3,
            Padding = new Padding(14, 18, 14, 14),
            BackColor = DeepestPurpleColor
        };
        sidebar.RowStyles.Add(new RowStyle(SizeType.Absolute, 160));
        sidebar.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        sidebar.RowStyles.Add(new RowStyle(SizeType.Absolute, 54));

        var brand = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            BackColor = DeepestPurpleColor
        };
        brand.RowStyles.Add(new RowStyle(SizeType.Absolute, 112));
        brand.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var logo = new PictureBox
        {
            Dock = DockStyle.Fill,
            SizeMode = PictureBoxSizeMode.Zoom,
            Margin = new Padding(10, 0, 10, 0),
            Image = _brandLogo = LoadBrandLogo()
        };
        brand.Controls.Add(logo, 0, 0);
        brand.Controls.Add(new Label
        {
            Text = "DYNAMICS FIT-GAP STUDIO",
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleCenter,
            ForeColor = Color.White,
            Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold)
        }, 0, 1);
        sidebar.Controls.Add(brand, 0, 0);

        var nav = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            FlowDirection = FlowDirection.TopDown,
            WrapContents = false,
            AutoScroll = true,
            BackColor = DeepestPurpleColor,
            Padding = new Padding(0, 12, 0, 0)
        };
        sidebar.Controls.Add(nav, 0, 1);

        _portfolioPageControl = BuildPortfolioPage();
        _overviewPageControl = BuildSummaryPage();
        _lifecyclePageControl = BuildLifecyclePage();
        (string Number, string Title, Control Page)[] pages =
        [
            ("00", "Orçamentos", _portfolioPageControl),
            ("01", "Visão geral", _overviewPageControl),
            ("02", "Fit-Gap", BuildFitGapPage()),
            ("03", "Equipe por RQ", BuildRequirementActivitiesPage()),
            ("04", "Parâmetros", BuildSettingsPage()),
            ("05", "Propostas", BuildProposalPage()),
            ("06", "Cronograma", BuildSchedulePage()),
            ("07", "Fluxo & Funil", _lifecyclePageControl),
            ("08", "Busca Natural", BuildNaturalSearchPage())
        ];
        foreach (var (_, _, page) in pages)
        {
            page.Dock = DockStyle.Fill;
            page.Visible = false;
            page.BackColor = CanvasColor;
            _pageHost.Controls.Add(page);
        }

        foreach (var (number, title, page) in pages)
        {
            var button = CreateNavigationButton(number, title);
            _navigationButtons.Add(button);
            nav.Controls.Add(button);
            button.Click += (_, _) =>
            {
                if (ReferenceEquals(page, _portfolioPageControl))
                    RefreshPortfolioList();
                ShowPage(button, page);
            };
        }
        ShowPage(_navigationButtons[1], _overviewPageControl);

        sidebar.Controls.Add(new Label
        {
            Text = "AI  /  CRM DYNAMICS",
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleCenter,
            ForeColor = CyanColor,
            Font = new Font("Segoe UI Semibold", 8F, FontStyle.Bold)
        }, 0, 2);
        return sidebar;
    }

    private Control BuildWorkspacePages()
    {
        _pageHost.Dock = DockStyle.Fill;
        _pageHost.BackColor = CanvasColor;
        return _pageHost;
    }

    private static Button CreateNavigationButton(string number, string title)
    {
        var button = new Button
        {
            Text = $"{number}     {title}",
            Width = 184,
            Height = 36,
            TextAlign = ContentAlignment.MiddleLeft,
            FlatStyle = FlatStyle.Flat,
            BackColor = DeepestPurpleColor,
            ForeColor = Color.FromArgb(201, 169, 255),
            Font = new Font("Segoe UI Semibold", 9F),
            Margin = new Padding(0, 0, 0, 4),
            Padding = new Padding(10, 0, 4, 0),
            Cursor = Cursors.Hand
        };
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = BrandColor;
        return button;
    }

    private void ShowPage(Button selectedButton, Control selectedPage)
    {
        foreach (var button in _navigationButtons)
        {
            var active = ReferenceEquals(button, selectedButton);
            button.BackColor = active ? BrandColor : DeepPurpleColor;
            button.ForeColor = active ? Color.White : Color.FromArgb(201, 169, 255);
        }
        foreach (Control page in _pageHost.Controls)
            page.Visible = ReferenceEquals(page, selectedPage);
        selectedPage.BringToFront();
    }

    private static Image LoadBrandLogo()
    {
        using var stream = typeof(MainForm).Assembly.GetManifestResourceStream(
            "DynamicsFitGap.Templates.SemantixLogoWhite.png")
            ?? throw new InvalidOperationException("O logotipo Semantix não foi incluído na aplicação.");
        using var image = Image.FromStream(stream);
        return new Bitmap(image);
    }

    private Control BuildSchedulePage()
    {
        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            BackColor = BackColor
        };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var controls = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 3,
            BackColor = Color.White,
            Padding = new Padding(12, 8, 12, 6)
        };
        controls.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));
        controls.RowStyles.Add(new RowStyle(SizeType.Absolute, 24));
        controls.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var inputs = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            WrapContents = false,
            BackColor = Color.White
        };
        inputs.Controls.Add(new Label
        {
            Text = "Data de início:",
            AutoSize = true,
            Margin = new Padding(0, 7, 5, 0)
        });
        _scheduleStartPicker.Format = DateTimePickerFormat.Custom;
        _scheduleStartPicker.CustomFormat = "dd/MM/yyyy";
        _scheduleStartPicker.Width = 130;
        _scheduleStartPicker.CalendarForeColor = InkColor;
        _scheduleStartPicker.ValueChanged += (_, _) =>
        {
            _project.ScheduleStartDate = _scheduleStartPicker.Value.Date;
            RefreshSchedule();
        };
        inputs.Controls.Add(_scheduleStartPicker);
        inputs.Controls.Add(new Label
        {
            Text = "Horas por dia:",
            AutoSize = true,
            Margin = new Padding(16, 7, 5, 0)
        });
        _scheduleHoursPerDayInput.Minimum = 1;
        _scheduleHoursPerDayInput.Maximum = 12;
        _scheduleHoursPerDayInput.DecimalPlaces = 1;
        _scheduleHoursPerDayInput.Increment = 0.5m;
        _scheduleHoursPerDayInput.Width = 70;
        _scheduleHoursPerDayInput.BackColor = CanvasColor;
        _scheduleHoursPerDayInput.ForeColor = InkColor;
        _scheduleHoursPerDayInput.ValueChanged += (_, _) =>
        {
            _project.Settings.WorkHoursPerDay = _scheduleHoursPerDayInput.Value;
            RefreshSchedule();
        };
        inputs.Controls.Add(_scheduleHoursPerDayInput);
        controls.Controls.Add(inputs, 0, 0);

        _scheduleSummaryLabel.Dock = DockStyle.Fill;
        _scheduleSummaryLabel.ForeColor = MutedColor;
        _scheduleSummaryLabel.TextAlign = ContentAlignment.MiddleLeft;
        _scheduleSummaryLabel.Text = "O cronograma é recalculado automaticamente a partir do esforço e dos perfis.";
        controls.Controls.Add(_scheduleSummaryLabel, 0, 1);
        _scheduleHelpLabel.Dock = DockStyle.Fill;
        _scheduleHelpLabel.ForeColor = MutedColor;
        _scheduleHelpLabel.TextAlign = ContentAlignment.MiddleLeft;
        _scheduleHelpLabel.Text =
            "Base: horas médias. Fases por RQ: análise → funcional → arquitetura → desenvolvimento → testes → homologação → documentação → instalação. " +
            "Perfis paralelizam conforme capacidade; dias úteis de segunda a sexta, a partir das 09:00.";
        controls.Controls.Add(_scheduleHelpLabel, 0, 2);
        layout.Controls.Add(controls, 0, 0);

        var group = CreateGroupBox("Cronograma Gantt — atividades, requisitos e perfis");
        _ganttChart.Dock = DockStyle.Fill;
        group.Controls.Add(_ganttChart);
        layout.Controls.Add(group, 0, 1);
        return layout;
    }

    private Control BuildSummaryPage()
    {
        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 4,
            Padding = new Padding(0),
            BackColor = BackColor
        };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 76));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 144));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 62));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 38));

        layout.Controls.Add(BuildOverviewLifecycleBar(), 0, 0);

        var cards = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 3,
            RowCount = 1,
            Padding = new Padding(0, 0, 0, 10),
            BackColor = BackColor
        };
        for (var i = 0; i < 3; i++)
            cards.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.333F));
        cards.Controls.Add(CreateScenarioCard("OTIMISTA", 0), 0, 0);
        cards.Controls.Add(CreateScenarioCard("MÉDIA", 1), 1, 0);
        cards.Controls.Add(CreateScenarioCard("PESSIMISTA", 2), 2, 0);
        layout.Controls.Add(cards, 0, 1);

        var activitiesGroup = CreateGroupBox("Esforço e custo por atividade");
        ConfigureGrid(_summaryActivitiesGrid, readOnly: true);
        AddTextColumn(_summaryActivitiesGrid, "Atividade", "Atividade", 205, readOnly: true);
        AddTextColumn(_summaryActivitiesGrid, "Otimista (h)", "Otimista (h)", 105, readOnly: true, "N1");
        AddTextColumn(_summaryActivitiesGrid, "Média (h)", "Média (h)", 105, readOnly: true, "N1");
        AddTextColumn(_summaryActivitiesGrid, "Pessimista (h)", "Pessimista (h)", 110, readOnly: true, "N1");
        AddTextColumn(_summaryActivitiesGrid, "Tarifa/h", "Tarifa/h", 110, readOnly: true, "C2");
        AddTextColumn(_summaryActivitiesGrid, "Custo médio", "Custo médio", 135, readOnly: true, "C2");
        AddTextColumn(_summaryActivitiesGrid, "Preço estimado", "Preço estimado", 145, readOnly: true, "C2");
        activitiesGroup.Controls.Add(_summaryActivitiesGrid);
        layout.Controls.Add(activitiesGroup, 0, 2);

        var requirementsGroup = CreateGroupBox("Esforço direto por requisito");
        ConfigureGrid(_summaryRequirementsGrid, readOnly: true);
        AddTextColumn(_summaryRequirementsGrid, "Código", "Código", 95, readOnly: true);
        AddTextColumn(_summaryRequirementsGrid, "Requisito", "Requisito", 285, readOnly: true);
        AddTextColumn(_summaryRequirementsGrid, "Otimista (h)", "Otimista (h)", 105, readOnly: true, "N1");
        AddTextColumn(_summaryRequirementsGrid, "Média (h)", "Média (h)", 105, readOnly: true, "N1");
        AddTextColumn(_summaryRequirementsGrid, "Pessimista (h)", "Pessimista (h)", 110, readOnly: true, "N1");
        AddTextColumn(_summaryRequirementsGrid, "% Esforço", "% Esforço", 135, readOnly: true);
        _summaryRequirementsGrid.Columns["% Esforço"]!.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;
        AddTextColumn(_summaryRequirementsGrid, "Preço estimado", "Preço estimado", 145, readOnly: true, "C2");
        _summaryRequirementsGrid.CellPainting += SummaryRequirementsGridCellPainting;
        requirementsGroup.Controls.Add(_summaryRequirementsGrid);
        layout.Controls.Add(requirementsGroup, 0, 3);
        return layout;
    }

    private Control BuildOverviewLifecycleBar()
    {
        var barPanel = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = Color.White,
            Margin = new Padding(0, 0, 0, 10),
            Padding = new Padding(14, 6, 12, 5)
        };
        barPanel.Paint += (_, e) =>
        {
            using var borderPen = new Pen(BorderColor);
            e.Graphics.DrawRectangle(borderPen, 0, 0, barPanel.Width - 1, barPanel.Height - 1);
            using var accentBrush = new SolidBrush(AccentColor);
            e.Graphics.FillRectangle(accentBrush, 0, 0, 4, barPanel.Height);
        };

        var inner = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = 2,
            BackColor = Color.White,
            Margin = new Padding(0)
        };
        inner.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        inner.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        inner.RowStyles.Add(new RowStyle(SizeType.Absolute, 31));
        inner.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var stageFlow = new FlowLayoutPanel
        {
            Dock = DockStyle.Fill,
            WrapContents = false,
            BackColor = Color.White,
            Margin = new Padding(0)
        };
        stageFlow.Controls.Add(new Label
        {
            Text = "FLUXO COMERCIAL",
            Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Bold),
            ForeColor = BrandColor,
            AutoSize = true,
            Margin = new Padding(0, 6, 8, 0)
        });

        _overviewLifecycleButtons.Clear();
        (string Label, string Stage)[] stageDefs =
        [
            ("1. Em Estimativa", LifecycleStages.Estimating),
            ("2. Em Revisão SDM", LifecycleStages.SdmReview),
            ("3. Enviada ao Cliente", LifecycleStages.SentToClient),
            ("4. Go", LifecycleStages.Go),
            ("5. No-Go", LifecycleStages.NoGo)
        ];
        foreach (var (label, stage) in stageDefs)
        {
            var captured = stage;
            var btn = new Button
            {
                Text = label,
                AutoSize = true,
                Height = 26,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Bold),
                Margin = new Padding(0, 1, 5, 0),
                Padding = new Padding(6, 0, 6, 0),
                Cursor = Cursors.Hand
            };
            btn.Click += (_, _) => TransitionLifecycleStage(captured);
            _overviewLifecycleButtons[stage] = btn;
            StyleLifecycleStageButton(btn, stage, active: stage == LifecycleStages.Estimating);
            stageFlow.Controls.Add(btn);
        }
        inner.Controls.Add(stageFlow, 0, 0);

        var detailsButton = new Button
        {
            Text = "Detalhes & Funil →",
            AutoSize = true,
            Height = 26,
            FlatStyle = FlatStyle.Flat,
            Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Bold),
            BackColor = DeepPurpleColor,
            ForeColor = CyanColor,
            Margin = new Padding(6, 1, 0, 0),
            Padding = new Padding(8, 0, 8, 0),
            Cursor = Cursors.Hand
        };
        detailsButton.FlatAppearance.BorderSize = 0;
        detailsButton.FlatAppearance.MouseOverBackColor = BrandColor;
        detailsButton.Click += (_, _) =>
        {
            if (_lifecyclePageControl is not null && _navigationButtons.Count > 7)
                ShowPage(_navigationButtons[7], _lifecyclePageControl);
        };
        inner.Controls.Add(detailsButton, 1, 0);

        _overviewLifecycleMetaLabel.Dock = DockStyle.Fill;
        _overviewLifecycleMetaLabel.Font = new Font("Segoe UI", 8.5F);
        _overviewLifecycleMetaLabel.ForeColor = Color.FromArgb(62, 54, 78);
        _overviewLifecycleMetaLabel.TextAlign = ContentAlignment.MiddleLeft;
        _overviewLifecycleMetaLabel.AutoEllipsis = true;
        _overviewLifecycleMetaLabel.Margin = new Padding(0, 1, 0, 0);
        inner.Controls.Add(_overviewLifecycleMetaLabel, 0, 1);
        inner.SetColumnSpan(_overviewLifecycleMetaLabel, 2);

        barPanel.Controls.Add(inner);
        return barPanel;
    }

    private void SummaryRequirementsGridCellPainting(object? sender, DataGridViewCellPaintingEventArgs e)
    {
        if (e.RowIndex < 0 || e.ColumnIndex < 0 || e.Graphics is null)
            return;
        if (_summaryRequirementsGrid.Columns[e.ColumnIndex].Name != "% Esforço")
            return;
        if (_summaryRequirementsGrid.Rows[e.RowIndex].Cells[e.ColumnIndex].Tag is not decimal ratio)
            return;

        e.PaintBackground(e.CellBounds, true);
        var clamped = (float)Math.Clamp(ratio, 0m, 1m);
        var trackRect = new Rectangle(
            e.CellBounds.X + 8,
            e.CellBounds.Bottom - 7,
            Math.Max(10, e.CellBounds.Width - 16),
            4);
        using (var trackBrush = new SolidBrush(Color.FromArgb(230, 215, 255)))
            e.Graphics.FillRectangle(trackBrush, trackRect);
        if (clamped > 0f)
        {
            var fillWidth = Math.Max(2, (int)Math.Round(trackRect.Width * clamped));
            using var fillBrush = new SolidBrush(AccentColor);
            e.Graphics.FillRectangle(fillBrush, trackRect.X, trackRect.Y, fillWidth, trackRect.Height);
        }

        var text = Convert.ToString(e.FormattedValue) ?? "";
        var isSelected = (e.State & DataGridViewElementStates.Selected) != 0;
        var foreColor = isSelected
            ? (e.CellStyle?.SelectionForeColor ?? DeepPurpleColor)
            : (e.CellStyle?.ForeColor ?? InkColor);
        var font = e.CellStyle?.Font ?? _summaryRequirementsGrid.Font;
        var textRect = new Rectangle(
            e.CellBounds.X + 6,
            e.CellBounds.Y + 1,
            Math.Max(10, e.CellBounds.Width - 14),
            Math.Max(12, e.CellBounds.Height - 9));
        TextRenderer.DrawText(
            e.Graphics,
            text,
            font,
            textRect,
            foreColor,
            TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
        e.Handled = true;
    }

    private Control CreateScenarioCard(string title, int index)
    {
        var card = new Panel
        {
            Dock = DockStyle.Fill,
            BackColor = index == 1 ? DeepPurpleColor : Color.White,
            Padding = new Padding(18),
            Margin = new Padding(0, 0, 12, 0)
        };
        card.Paint += (_, e) =>
        {
            using var pen = new Pen(index == 1 ? BrandColor : BorderColor);
            e.Graphics.DrawRectangle(pen, 0, 0, card.Width - 1, card.Height - 1);
            using var accent = new SolidBrush(index == 1 ? CyanColor : BrandColor);
            e.Graphics.FillRectangle(accent, 0, 0, card.Width, 4);
        };

        var heading = new Label
        {
            Text = title,
            Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold),
            ForeColor = index == 1 ? CyanColor : MutedColor,
            AutoSize = true,
            Location = new Point(18, 14)
        };
        _scenarioHours[index] = new Label
        {
            Text = "0,0 h",
            Font = new Font("Segoe UI Semibold", 22F, FontStyle.Bold),
            ForeColor = index == 1 ? Color.White : InkColor,
            AutoSize = true,
            Location = new Point(16, 38)
        };
        _scenarioPrices[index] = new Label
        {
            Text = "Preço estimado: R$ 0,00",
            Font = new Font("Segoe UI", 10F),
            ForeColor = index == 1 ? Color.FromArgb(233, 220, 255) : MutedColor,
            AutoSize = true,
            Location = new Point(18, 90)
        };
        card.Controls.Add(heading);
        card.Controls.Add(_scenarioHours[index]);
        card.Controls.Add(_scenarioPrices[index]);
        return card;
    }

    private Control BuildFitGapPage()
    {
        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 3,
            BackColor = BackColor
        };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 74));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 175));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var topControls = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            BackColor = BackColor,
            Margin = new Padding(0)
        };
        topControls.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));
        topControls.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));

        var row1Buttons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, Margin = new Padding(0) };
        row1Buttons.Controls.Add(CreateActionButton("Adicionar requisito", (_, _) => AddRequirement()));
        row1Buttons.Controls.Add(CreateActionButton("Adicionar item", (_, _) => AddItem()));
        row1Buttons.Controls.Add(CreateActionButton("Excluir selecionado", (_, _) => DeleteSelected()));
        topControls.Controls.Add(row1Buttons, 0, 0);

        var row2Batch = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false, Margin = new Padding(0) };
        row2Batch.Controls.Add(new Label
        {
            Text = "Padrão / Lote:",
            AutoSize = true,
            ForeColor = MutedColor,
            Margin = new Padding(0, 8, 6, 0)
        });
        _batchCategoryCombo.DropDownStyle = ComboBoxStyle.DropDownList;
        _batchCategoryCombo.Width = 150;
        _batchCategoryCombo.Margin = new Padding(0, 4, 6, 0);
        _batchCategoryCombo.Items.AddRange(WorkCategories.All);
        _batchCategoryCombo.SelectedIndexChanged += (_, _) => RefreshFitGapPreview();
        _batchCategoryCombo.SelectedItem = WorkCategories.Development;
        row2Batch.Controls.Add(_batchCategoryCombo);
        _batchComplexityCombo.DropDownStyle = ComboBoxStyle.DropDownList;
        _batchComplexityCombo.Width = 140;
        _batchComplexityCombo.Margin = new Padding(0, 4, 6, 0);
        _batchComplexityCombo.Items.AddRange(WorkCategories.Complexities);
        _batchComplexityCombo.SelectedIndexChanged += (_, _) => RefreshFitGapPreview();
        _batchComplexityCombo.SelectedItem = "Média";
        row2Batch.Controls.Add(_batchComplexityCombo);
        row2Batch.Controls.Add(CreateActionButton("Gerar p/ RQs sem itens", (_, _) => GenerateBatchItems()));

        _fitGapPreviewLabel.AutoSize = true;
        _fitGapPreviewLabel.BackColor = SurfaceColor;
        _fitGapPreviewLabel.ForeColor = DeepPurpleColor;
        _fitGapPreviewLabel.Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Bold);
        _fitGapPreviewLabel.Padding = new Padding(8, 5, 8, 5);
        _fitGapPreviewLabel.Margin = new Padding(4, 2, 0, 0);
        RefreshFitGapPreview();
        row2Batch.Controls.Add(_fitGapPreviewLabel);

        topControls.Controls.Add(row2Batch, 0, 1);
        layout.Controls.Add(topControls, 0, 0);

        var requirementsGroup = CreateGroupBox("Requisitos");
        ConfigureGrid(_requirementsGrid, readOnly: false);
        AddTextColumn(_requirementsGrid, "Código", "Código", 110);
        AddTextColumn(_requirementsGrid, "Nome do requisito", "Nome do requisito", 600);
        _requirementsGrid.Enter += (_, _) => _activeGrid = _requirementsGrid;
        _requirementsGrid.CellEndEdit += (_, e) => RequirementCellEnded(e.RowIndex);
        requirementsGroup.Controls.Add(_requirementsGrid);
        layout.Controls.Add(requirementsGroup, 0, 1);

        var itemsGroup = CreateGroupBox("Itens Fit-Gap (quebra automática de linha habilitada)");
        ConfigureGrid(_itemsGrid, readOnly: false);
        _itemsGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
        _itemsGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
        AddTextColumn(_itemsGrid, "Código do requisito", "Requisito", 110);
        AddTextColumn(_itemsGrid, "Detalhamento", "Item / funcionalidade (descrição detalhada)", 420);
        AddTextColumn(_itemsGrid, "Plataforma ou feature", "Plataforma (D365 / PP)", 220);
        AddComboColumn(_itemsGrid, "Categoria", "Categoria", WorkCategories.All, 195);
        AddComboColumn(_itemsGrid, "Complexidade", "Complexidade", WorkCategories.Complexities, 195);
        AddTextColumn(_itemsGrid, "Padrão otimista (h)", "Padrão otimista (h)", 130, readOnly: true, "N1");
        AddTextColumn(_itemsGrid, "Média (h)", "Média (h)", 90, readOnly: true, "N1");
        AddTextColumn(_itemsGrid, "Padrão pessimista (h)", "Padrão pessimista (h)", 140, readOnly: true, "N1");
        AddTextColumn(_itemsGrid, "Medido otimista (h)", "Medido otimista (h)", 125);
        AddTextColumn(_itemsGrid, "Medido pessimista (h)", "Medido pessimista (h)", 135);
        _itemsGrid.CellEndEdit += (_, e) => ItemCellEnded(e.RowIndex);
        _itemsGrid.Enter += (_, _) => _activeGrid = _itemsGrid;
        _itemsGrid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (_itemsGrid.IsCurrentCellDirty)
                _itemsGrid.CommitEdit(DataGridViewDataErrorContexts.Commit);
        };
        _itemsGrid.CellValueChanged += (_, e) =>
        {
            if (e.RowIndex >= 0 && e.RowIndex < _itemsGrid.Rows.Count)
                ItemCellEnded(e.RowIndex);
        };
        _itemsGrid.DataError += (_, e) =>
        {
            e.ThrowException = false;
            SetStatus("Valor inválido na tabela Fit-Gap.");
        };
        itemsGroup.Controls.Add(_itemsGrid);
        layout.Controls.Add(itemsGroup, 0, 2);
        return layout;
    }

    private Control BuildRequirementActivitiesPage()
    {
        var group = CreateGroupBox("Uma linha por RQ — perfil e horas de cada atividade lado a lado");
        ConfigureGrid(_requirementActivitiesGrid, readOnly: false);
        ConfigureRequirementActivityGridColumns();
        _requirementActivitiesGrid.ColumnHeadersHeight = 42;
        _requirementActivitiesGrid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
        _requirementActivitiesGrid.ColumnHeadersDefaultCellStyle.WrapMode = DataGridViewTriState.True;
        _requirementActivitiesGrid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (_requirementActivitiesGrid.IsCurrentCellDirty)
                _requirementActivitiesGrid.CommitEdit(DataGridViewDataErrorContexts.Commit);
        };
        _requirementActivitiesGrid.CellEndEdit += (_, e) =>
            RequirementActivityCellEnded(e.RowIndex, e.ColumnIndex);
        _requirementActivitiesGrid.CellValueChanged += (_, e) =>
        {
            if (e.RowIndex >= 0 && e.ColumnIndex >= 2 &&
                e.RowIndex < _requirementActivitiesGrid.Rows.Count)
                RequirementActivityCellEnded(e.RowIndex, e.ColumnIndex);
        };
        _requirementActivitiesGrid.DataError += (_, e) =>
        {
            e.ThrowException = false;
            SetStatus("Selecione um perfil profissional válido.");
        };
        group.Controls.Add(_requirementActivitiesGrid);
        return group;
    }

    private void ConfigureRequirementActivityGridColumns()
    {
        _requirementActivitiesGrid.Columns.Clear();
        AddTextColumn(_requirementActivitiesGrid, "Código do requisito", "RQ", 100, readOnly: true);
        AddTextColumn(_requirementActivitiesGrid, "Nome do requisito", "Requisito", 220, readOnly: true);

        var profileNames = _project.Settings.ProfessionalProfiles.Select(x => x.Name).ToArray();
        foreach (var activity in _project.Settings.Activities)
        {
            var profileColumn = new DataGridViewComboBoxColumn
            {
                Name = ProfileColumnName(activity.Name),
                HeaderText = $"{activity.Name}\nPerfil",
                Width = 155,
                DataSource = profileNames,
                FlatStyle = FlatStyle.Flat,
                SortMode = DataGridViewColumnSortMode.NotSortable,
                Tag = activity.Name
            };
            _requirementActivitiesGrid.Columns.Add(profileColumn);
            AddTextColumn(
                _requirementActivitiesGrid,
                HoursColumnName(activity.Name),
                $"{activity.Name}\nHoras (h)",
                90,
                format: "N1");
            _requirementActivitiesGrid.Columns[^1].Tag = activity.Name;
        }
    }

    private static string ProfileColumnName(string activityName) => $"Perfil - {activityName}";
    private static string HoursColumnName(string activityName) => $"Horas - {activityName}";

    private Control BuildSettingsPage()
    {
        var tabs = new TabControl
        {
            Dock = DockStyle.Fill,
            DrawMode = TabDrawMode.OwnerDrawFixed,
            ItemSize = new Size(180, 38),
            Padding = new Point(14, 7),
            BackColor = CanvasColor
        };
        tabs.DrawItem += (_, e) =>
        {
            var selected = e.Index == tabs.SelectedIndex;
            using var brush = new SolidBrush(selected ? BrandColor : SurfaceColor);
            using var pen = new Pen(BorderColor);
            e.Graphics.FillRectangle(brush, e.Bounds);
            e.Graphics.DrawRectangle(pen, e.Bounds.X, e.Bounds.Y, e.Bounds.Width - 1, e.Bounds.Height - 1);
            TextRenderer.DrawText(
                e.Graphics,
                tabs.TabPages[e.Index].Text,
                tabs.Font,
                e.Bounds,
                selected ? Color.White : BrandColor,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis);
        };

        var financialTab = CreateParameterTab("Financeiro");
        var activitiesTab = CreateParameterTab("Atividades");
        var profilesTab = CreateParameterTab("Perfis profissionais");
        var complexityTab = CreateParameterTab("Complexidade");
        var holidaysTab = CreateParameterTab("Feriados");
        tabs.TabPages.AddRange([financialTab, activitiesTab, profilesTab, complexityTab, holidaysTab]);

        var globalGroup = CreateGroupBox("Parâmetros financeiros e de segurança");
        var fields = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 8,
            RowCount = 2,
            Padding = new Padding(8, 5, 8, 2)
        };
        for (var i = 0; i < 4; i++)
        {
            fields.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 130));
            fields.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25));
        }
        fields.RowStyles.Add(new RowStyle(SizeType.Absolute, 22));
        fields.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        AddParameterField(fields, "Margem (%)", _marginInput, 0);
        AddParameterField(fields, "Imposto (%)", _taxInput, 2);
        AddParameterField(fields, "Adicional (%)", _additionalInput, 4);
        AddParameterField(fields, "Segurança (%)", _safetyInput, 6);
        _taxInput.ReadOnly = true;
        foreach (var input in new[] { _marginInput, _taxInput, _additionalInput, _safetyInput })
            input.Leave += (_, _) =>
            {
                ReadGlobalSettings();
                RefreshSummary();
            };
        var financialLayout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            BackColor = CanvasColor,
            Padding = new Padding(0, 4, 0, 0)
        };
        financialLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 150));
        financialLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        globalGroup.Controls.Add(fields);
        financialLayout.Controls.Add(globalGroup, 0, 0);

        var activitiesGroup = CreateGroupBox("Coeficientes de esforço e custo horário (valores por projeto)");
        ConfigureGrid(_activityParametersGrid, readOnly: false);
        AddTextColumn(_activityParametersGrid, "Atividade", "Atividade", 280, readOnly: true);
        AddTextColumn(_activityParametersGrid, "Coeficiente (%)", "Coeficiente (%)", 160, format: "N1");
        AddTextColumn(_activityParametersGrid, "Tarifa por hora (R$)", "Tarifa por hora (R$)", 190, format: "N2");
        _activityParametersGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _activityParametersGrid.Columns[0].FillWeight = 50;
        _activityParametersGrid.Columns[1].FillWeight = 25;
        _activityParametersGrid.Columns[2].FillWeight = 25;
        _activityParametersGrid.CellEndEdit += (_, _) => ActivityParameterCellEnded();
        activitiesGroup.Controls.Add(_activityParametersGrid);
        activitiesTab.Controls.Add(activitiesGroup);

        var taxesGroup = CreateGroupBox("Impostos detalhados");
        var taxesLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        taxesLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));
        taxesLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var taxButtons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        taxButtons.Controls.Add(CreateActionButton("Adicionar imposto", (_, _) => AddTax()));
        taxButtons.Controls.Add(CreateActionButton("Excluir imposto", (_, _) => DeleteTax()));
        taxesLayout.Controls.Add(taxButtons, 0, 0);
        ConfigureGrid(_taxesGrid, readOnly: false);
        AddTextColumn(_taxesGrid, "Imposto", "Imposto", 260);
        AddTextColumn(_taxesGrid, "Alíquota (%)", "Alíquota (%)", 150, format: "N2");
        _taxesGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _taxesGrid.Columns[0].FillWeight = 70;
        _taxesGrid.Columns[1].FillWeight = 30;
        _taxesGrid.CellEndEdit += (_, _) => TaxCellEnded();
        taxesLayout.Controls.Add(_taxesGrid, 0, 1);
        taxesGroup.Controls.Add(taxesLayout);
        financialLayout.Controls.Add(taxesGroup, 0, 1);
        financialTab.Controls.Add(financialLayout);

        var profilesGroup = CreateGroupBox("Perfis profissionais e custo/hora");
        var profilesLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        profilesLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 30));
        profilesLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var profileButtons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        profileButtons.Controls.Add(CreateActionButton("Adicionar perfil", (_, _) => AddProfessionalProfile()));
        profilesLayout.Controls.Add(profileButtons, 0, 0);
        ConfigureGrid(_professionalProfilesGrid, readOnly: false);
        AddTextColumn(_professionalProfilesGrid, "Perfil profissional", "Perfil profissional", 280);
        AddTextColumn(_professionalProfilesGrid, "Tarifa por hora (R$)", "Tarifa por hora (R$)", 190, format: "N2");
        AddTextColumn(_professionalProfilesGrid, "Capacidade paralela", "Paralelos", 100, format: "N0");
        _professionalProfilesGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _professionalProfilesGrid.Columns[0].FillWeight = 55;
        _professionalProfilesGrid.Columns[1].FillWeight = 25;
        _professionalProfilesGrid.Columns[2].FillWeight = 20;
        _professionalProfilesGrid.CellEndEdit += (_, e) => ProfessionalProfileCellEnded(e.RowIndex);
        profilesLayout.Controls.Add(_professionalProfilesGrid, 0, 1);
        profilesGroup.Controls.Add(profilesLayout);
        profilesTab.Controls.Add(profilesGroup);

        var complexityGroup = CreateGroupBox("Tabela de complexidade (horas)");
        ConfigureGrid(_complexityRatesGrid, readOnly: false);
        AddComboColumn(_complexityRatesGrid, "Categoria", "Categoria", WorkCategories.All, 210);
        AddComboColumn(_complexityRatesGrid, "Complexidade", "Complexidade", WorkCategories.Complexities, 210);
        AddTextColumn(_complexityRatesGrid, "Otimista (h)", "Otimista (h)", 140, format: "N1");
        AddTextColumn(_complexityRatesGrid, "Pessimista (h)", "Pessimista (h)", 150, format: "N1");
        _complexityRatesGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _complexityRatesGrid.Columns[0].FillWeight = 32;
        _complexityRatesGrid.Columns[1].FillWeight = 32;
        _complexityRatesGrid.Columns[2].FillWeight = 18;
        _complexityRatesGrid.Columns[3].FillWeight = 18;
        _complexityRatesGrid.CellEndEdit += (_, _) => ComplexityRateCellEnded();
        _complexityRatesGrid.CurrentCellDirtyStateChanged += (_, _) =>
        {
            if (_complexityRatesGrid.IsCurrentCellDirty)
                _complexityRatesGrid.CommitEdit(DataGridViewDataErrorContexts.Commit);
        };
        _complexityRatesGrid.CellValueChanged += (_, _) => ComplexityRateCellEnded();
        _complexityRatesGrid.DataError += (_, e) =>
        {
            e.ThrowException = false;
            SetStatus("Valor inválido na tabela de complexidade.");
        };
        complexityGroup.Controls.Add(_complexityRatesGrid);
        complexityTab.Controls.Add(complexityGroup);

        var holidaysGroup = CreateGroupBox("Calendário de feriados (dias não úteis no cronograma)");
        var holidaysLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        holidaysLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));
        holidaysLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var holidayButtons = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        holidayButtons.Controls.Add(CreateActionButton("Adicionar feriado", (_, _) => AddHoliday()));
        holidayButtons.Controls.Add(CreateActionButton("Excluir feriado", (_, _) => DeleteHoliday()));
        holidayButtons.Controls.Add(CreateActionButton("Carregar feriados nacionais", (_, _) => LoadNationalHolidays()));
        holidaysLayout.Controls.Add(holidayButtons, 0, 0);
        ConfigureGrid(_holidaysGrid, readOnly: false);
        AddTextColumn(_holidaysGrid, "Data", "Data (dd/MM/aaaa)", 160);
        AddTextColumn(_holidaysGrid, "Feriado", "Descrição do feriado", 420);
        _holidaysGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        _holidaysGrid.Columns[0].FillWeight = 28;
        _holidaysGrid.Columns[1].FillWeight = 72;
        _holidaysGrid.CellEndEdit += (_, _) => HolidayCellEnded();
        holidaysLayout.Controls.Add(_holidaysGrid, 0, 1);
        holidaysGroup.Controls.Add(holidaysLayout);
        holidaysTab.Controls.Add(holidaysGroup);

        return tabs;
    }

    private static TabPage CreateParameterTab(string title) =>
        new(title)
        {
            BackColor = CanvasColor,
            Padding = new Padding(10),
            UseVisualStyleBackColor = false
        };

    private Control BuildProposalPage()
    {
        var tabs = new TabControl
        {
            Dock = DockStyle.Fill,
            Padding = new Point(14, 6),
            BackColor = CanvasColor
        };

        var technicalPage = CreateProposalTab("Proposta técnica");
        var technicalLayout = CreateProposalFieldsLayout(4);
        AddProposalField(technicalLayout, "Objetivo e solução", "Objective", _objectiveInput, 0, 0);
        AddProposalField(technicalLayout, "Escopo", "Scope", _scopeInput, 0, 1);
        AddProposalField(technicalLayout, "Premissas", "Assumptions", _assumptionsInput, 1, 0);
        AddProposalField(technicalLayout, "Responsabilidades", "Responsibilities", _responsibilitiesInput, 1, 1);
        AddProposalField(technicalLayout, "Entregáveis", "Deliverables", _deliverablesInput, 2, 0);
        AddProposalField(technicalLayout, "Riscos e dependências", "Risks", _risksInput, 2, 1);
        AddProposalField(technicalLayout, "Prazo estimado", "EstimatedDuration", _durationInput, 3, 0);
        AddProposalField(technicalLayout, "Fora do escopo", "OutOfScope", _outOfScopeInput, 3, 1);
        technicalPage.Controls.Add(technicalLayout);
        tabs.TabPages.Add(technicalPage);

        var commercialPage = CreateProposalTab("Proposta comercial");
        var commercialLayout = CreateProposalFieldsLayout(2);
        AddProposalField(commercialLayout, "Pagamento", "PaymentTerms", _paymentTermsInput, 0, 0);
        AddProposalField(commercialLayout, "Parcelas e faturamento", "BillingMilestones", _billingMilestonesInput, 0, 1);
        AddProposalField(commercialLayout, "Validade da proposta (dias)", "ValidityDays", _validityDaysInput, 1, 0, columnSpan: 2);
        commercialPage.Controls.Add(commercialLayout);
        tabs.TabPages.Add(commercialPage);
        return tabs;
    }

    private static TabPage CreateProposalTab(string title) =>
        new(title)
        {
            BackColor = CanvasColor,
            Padding = new Padding(10),
            UseVisualStyleBackColor = false
        };

    private static TableLayoutPanel CreateProposalFieldsLayout(int rowCount)
    {
        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 2,
            RowCount = rowCount,
            BackColor = CanvasColor
        };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        for (var row = 0; row < rowCount; row++)
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F / rowCount));
        return layout;
    }

    private void AddProposalField(
        TableLayoutPanel layout,
        string title,
        string fieldName,
        TextBox input,
        int row,
        int column,
        int columnSpan = 1)
    {
        var group = CreateGroupBox(title);
        var fieldLayout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill,
            ColumnCount = 1,
            RowCount = 2,
            Padding = new Padding(3)
        };
        fieldLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 24));
        fieldLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        var useDefault = new CheckBox
        {
            Text = "Usar versão padrão",
            AutoSize = true,
            Checked = ProposalTemplates.UsesDefault(_project.ProposalDetails, fieldName),
            ForeColor = BrandColor,
            FlatStyle = FlatStyle.Flat
        };
        input.Dock = DockStyle.Fill;
        input.Multiline = true;
        input.ScrollBars = ScrollBars.Vertical;
        input.BorderStyle = BorderStyle.FixedSingle;
        input.Margin = new Padding(3);
        input.BackColor = CanvasColor;
        input.ForeColor = InkColor;
        var editor = new ProposalVariableEditor(fieldName, input, useDefault);
        _proposalEditors.Add(editor);
        useDefault.CheckedChanged += (_, _) => ProposalDefaultChanged(editor);
        input.TextChanged += (_, _) =>
        {
            if (!_updatingProposalEditor && !useDefault.Checked)
                ProposalTemplates.SetCustomValue(_project.ProposalDetails, fieldName, input.Text);
        };
        fieldLayout.Controls.Add(useDefault, 0, 0);
        fieldLayout.Controls.Add(input, 0, 1);
        group.Controls.Add(fieldLayout);
        layout.Controls.Add(group, column, row);
        layout.SetColumnSpan(group, columnSpan);
    }

    private static void AddParameterField(TableLayoutPanel panel, string caption, TextBox input, int column)
    {
        panel.Controls.Add(new Label
        {
            Text = caption,
            Dock = DockStyle.Fill,
            ForeColor = MutedColor,
            TextAlign = ContentAlignment.MiddleLeft
        }, column, 0);
        input.Dock = DockStyle.Left;
        input.Width = 105;
        input.Margin = new Padding(0, 0, 12, 0);
        input.BackColor = CanvasColor;
        input.ForeColor = InkColor;
        panel.Controls.Add(input, column + 1, 0);
        panel.SetRowSpan(input, 2);
    }

    private static GroupBox CreateGroupBox(string title)
    {
        return new GroupBox
        {
            Text = title,
            Dock = DockStyle.Fill,
            ForeColor = BrandColor,
            BackColor = Color.White,
            Padding = new Padding(12),
            Font = new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold)
        };
    }

    private static Button CreateActionButton(string text, EventHandler click)
    {
        var button = new Button
        {
            Text = text,
            AutoSize = true,
            Height = 32,
            FlatStyle = FlatStyle.Flat,
            BackColor = BrandColor,
            ForeColor = Color.White,
            Margin = new Padding(0, 0, 8, 0),
            Padding = new Padding(10, 0, 10, 0),
            Cursor = Cursors.Hand
        };
        button.FlatAppearance.BorderSize = 0;
        button.FlatAppearance.MouseOverBackColor = AccentColor;
        button.Click += click;
        return button;
    }

    private static void ConfigureGrid(DataGridView grid, bool readOnly)
    {
        grid.Dock = DockStyle.Fill;
        grid.BackgroundColor = Color.White;
        grid.BorderStyle = BorderStyle.None;
        grid.EnableHeadersVisualStyles = false;
        grid.ColumnHeadersDefaultCellStyle.BackColor = SurfaceColor;
        grid.ColumnHeadersDefaultCellStyle.ForeColor = BrandColor;
        grid.ColumnHeadersDefaultCellStyle.SelectionBackColor = SurfaceColor;
        grid.ColumnHeadersDefaultCellStyle.SelectionForeColor = BrandColor;
        grid.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
        grid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(230, 215, 255);
        grid.DefaultCellStyle.SelectionForeColor = DeepPurpleColor;
        grid.DefaultCellStyle.ForeColor = InkColor;
        grid.GridColor = BorderColor;
        grid.AlternatingRowsDefaultCellStyle.BackColor = CanvasColor;
        grid.DefaultCellStyle.Padding = new Padding(4, 0, 4, 0);
        grid.ColumnHeadersHeight = 34;
        grid.RowTemplate.Height = 32;
        grid.RowHeadersVisible = false;
        grid.AllowUserToAddRows = false;
        grid.AllowUserToDeleteRows = false;
        grid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.None;
        grid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.None;
        grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        grid.MultiSelect = false;
        grid.ReadOnly = readOnly;
    }

    private static void AddTextColumn(
        DataGridView grid,
        string name,
        string header,
        int width,
        bool readOnly = false,
        string? format = null)
    {
        var column = new DataGridViewTextBoxColumn
        {
            Name = name,
            HeaderText = header,
            Width = width,
            ReadOnly = readOnly,
            SortMode = DataGridViewColumnSortMode.NotSortable
        };
        if (format is not null)
            column.DefaultCellStyle.Format = format;
        if (format is "N1" or "N2" or "C2")
            column.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;
        grid.Columns.Add(column);
    }

    private static void AddComboColumn(DataGridView grid, string name, string header, string[] values, int width)
    {
        grid.Columns.Add(new DataGridViewComboBoxColumn
        {
            Name = name,
            HeaderText = header,
            Width = width,
            DataSource = values,
            FlatStyle = FlatStyle.Flat,
            SortMode = DataGridViewColumnSortMode.NotSortable
        });
    }

    private void SetProject(ProjectDocument project)
    {
        ProjectFactory.EnsureDefaults(project);
        _project = project;
        _nameInput.Text = project.Name;
        _clientInput.Text = project.Client;
        _proposalInput.Text = project.ProposalCode;
        PopulateRequirementsGrid();
        PopulateItemsGrid();
        PopulateSettingsGrids();
        PopulateGlobalSettings();
        _scheduleStartPicker.Value = project.ScheduleStartDate.Date;
        _scheduleHoursPerDayInput.Value = project.Settings.WorkHoursPerDay;
        PopulateProposalDetails();
        PopulateLifecycleControls();
        RefreshOverviewLifecycleBar();
        RefreshFitGapPreview();
        PopulateRequirementActivitiesGrid();
        RefreshSummary();
        RefreshPortfolioList();
        RunNaturalQuery();
        Text = string.IsNullOrWhiteSpace(project.Name)
            ? "Dynamics FitGap Studio"
            : $"Dynamics FitGap Studio | {project.Name}";
        SetStatus(_currentFilePath is null ? "Projeto novo e vazio; salve em um arquivo local." : "Projeto aberto.");
    }

    private void PopulateRequirementsGrid()
    {
        _requirementsGrid.Rows.Clear();
        foreach (var requirement in _project.Requirements)
            _requirementsGrid.Rows.Add(requirement.Code, requirement.Name);
    }

    private void PopulateItemsGrid()
    {
        _itemsGrid.Rows.Clear();
        foreach (var item in _project.Items)
        {
            _itemsGrid.Rows.Add(
                item.RequirementCode,
                item.Description,
                item.PlatformOrFeature,
                item.Category,
                item.Complexity,
                0m,
                0m,
                0m,
                item.MeasuredOptimisticHours.HasValue ? item.MeasuredOptimisticHours.Value : DBNull.Value,
                item.MeasuredPessimisticHours.HasValue ? item.MeasuredPessimisticHours.Value : DBNull.Value);
        }
        RefreshItemEstimates();
    }

    private void PopulateSettingsGrids()
    {
        _activityParametersGrid.Rows.Clear();
        foreach (var activity in _project.Settings.Activities)
            _activityParametersGrid.Rows.Add(
                activity.Name,
                activity.Coefficient == 0 ? DBNull.Value : activity.Coefficient * 100,
                activity.HourlyRate);

        _professionalProfilesGrid.Rows.Clear();
        foreach (var profile in _project.Settings.ProfessionalProfiles)
            _professionalProfilesGrid.Rows.Add(profile.Name, profile.HourlyRate, profile.ParallelCapacity);

        _taxesGrid.Rows.Clear();
        foreach (var tax in _project.Settings.Taxes)
            _taxesGrid.Rows.Add(tax.Name, tax.Percent * 100);

        _complexityRatesGrid.Rows.Clear();
        foreach (var rate in _project.Settings.ComplexityRates)
            _complexityRatesGrid.Rows.Add(rate.Category, rate.Complexity, rate.OptimisticHours, rate.PessimisticHours);

        _holidaysGrid.Rows.Clear();
        foreach (var holiday in _project.Settings.Holidays.OrderBy(x => x.Date))
            _holidaysGrid.Rows.Add(holiday.Date.ToString("dd/MM/yyyy", PtBr), holiday.Name);
    }

    private void PopulateGlobalSettings()
    {
        _marginInput.Text = (_project.Settings.MarginPercent * 100).ToString("N2", PtBr);
        _taxInput.Text = (_project.Settings.Taxes.Sum(x => x.Percent) * 100).ToString("N2", PtBr);
        _additionalInput.Text = (_project.Settings.AdditionalChargePercent * 100).ToString("N2", PtBr);
        _safetyInput.Text = (_project.Settings.SafetyCoefficient * 100).ToString("N2", PtBr);
    }

    private void PopulateProposalDetails()
    {
        _updatingProposalEditor = true;
        try
        {
            foreach (var editor in _proposalEditors)
            {
                editor.UseDefault.Checked = ProposalTemplates.UsesDefault(
                    _project.ProposalDetails, editor.FieldName);
                editor.Input.Text = editor.UseDefault.Checked
                    ? ProposalTemplates.DefaultValue(_project, editor.FieldName)
                    : ProposalTemplates.CustomValue(_project.ProposalDetails, editor.FieldName);
                editor.Input.ReadOnly = editor.UseDefault.Checked;
            }
        }
        finally
        {
            _updatingProposalEditor = false;
        }
    }

    private void ProposalDefaultChanged(ProposalVariableEditor editor)
    {
        if (_updatingProposalEditor)
            return;

        ProposalTemplates.SetUseDefault(
            _project.ProposalDetails, editor.FieldName, editor.UseDefault.Checked);
        _updatingProposalEditor = true;
        try
        {
            editor.Input.ReadOnly = editor.UseDefault.Checked;
            editor.Input.Text = editor.UseDefault.Checked
                ? ProposalTemplates.DefaultValue(_project, editor.FieldName)
                : ProposalTemplates.CustomValue(_project.ProposalDetails, editor.FieldName);
        }
        finally
        {
            _updatingProposalEditor = false;
        }
    }

    private void RefreshDefaultProposalEditors()
    {
        if (_proposalEditors.Count == 0)
            return;

        _updatingProposalEditor = true;
        try
        {
            foreach (var editor in _proposalEditors.Where(x => x.UseDefault.Checked))
                editor.Input.Text = ProposalTemplates.DefaultValue(_project, editor.FieldName);
        }
        finally
        {
            _updatingProposalEditor = false;
        }
    }

    private void PopulateRequirementActivitiesGrid()
    {
        _updatingRequirementActivitiesGrid = true;
        try
        {
            _requirementActivitiesGrid.Rows.Clear();
            foreach (var activity in _project.Settings.Activities)
            {
                ((DataGridViewComboBoxColumn)_requirementActivitiesGrid.Columns[ProfileColumnName(activity.Name)]!)
                    .DataSource = _project.Settings.ProfessionalProfiles.Select(x => x.Name).ToArray();
            }

            ScenarioResult? average = null;
            try
            {
                average = Estimator.Calculate(_project, EstimateScenario.Average);
            }
            catch (InvalidOperationException ex)
            {
                SetStatus(ex.Message);
            }

            foreach (var requirement in _project.Requirements)
            {
                var cells = new object[2 + _project.Settings.Activities.Count * 2];
                cells[0] = requirement.Code;
                cells[1] = requirement.Name;
                for (var index = 0; index < _project.Settings.Activities.Count; index++)
                {
                    var activity = _project.Settings.Activities[index];
                    var assignment = _project.ActivityAssignments.First(x =>
                        x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase) &&
                        x.ActivityName.Equals(activity.Name, StringComparison.OrdinalIgnoreCase));
                    var key = $"{requirement.Code}\0{activity.Name}";
                    object hours = average is not null &&
                                   average.RequirementActivityHours.TryGetValue(key, out var value)
                        ? value
                        : DBNull.Value;
                    cells[2 + index * 2] = assignment.ProfessionalProfile;
                    cells[3 + index * 2] = assignment.HoursOverride.HasValue
                        ? assignment.HoursOverride.Value
                        : hours;
                }
                var rowIndex = _requirementActivitiesGrid.Rows.Add(cells);
                for (var index = 0; index < _project.Settings.Activities.Count; index++)
                {
                    var assignment = _project.ActivityAssignments.First(x =>
                        x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase) &&
                        x.ActivityName.Equals(_project.Settings.Activities[index].Name, StringComparison.OrdinalIgnoreCase));
                    _requirementActivitiesGrid.Rows[rowIndex].Cells[3 + index * 2].Tag =
                        assignment.HoursOverride.HasValue;
                }
            }
        }
        finally
        {
            _updatingRequirementActivitiesGrid = false;
        }
    }

    private void NewProject()
    {
        _currentFilePath = null;
        SetProject(ProjectFactory.CreateNew());
        SetStatus("Novo projeto. Preencha os requisitos e salve em um arquivo local.");
    }

    private void OpenProject()
    {
        using var dialog = new OpenFileDialog
        {
            Title = "Abrir estimativa",
            Filter = "Projeto de estimativa (*.json)|*.json",
            CheckFileExists = true
        };
        if (dialog.ShowDialog(this) != DialogResult.OK)
            return;

        try
        {
            var json = File.ReadAllText(dialog.FileName);
            var project = JsonSerializer.Deserialize<ProjectDocument>(json, JsonOptions)
                ?? throw new JsonException("O arquivo não contém um projeto válido.");
            ProjectFactory.EnsureDefaults(project);
            Estimator.ValidateProject(project);
            _currentFilePath = dialog.FileName;
            SetProject(project);
        }
        catch (JsonException ex)
        {
            MessageBox.Show(this, $"Não foi possível ler o arquivo de projeto.\n\n{ex.Message}",
                "Arquivo inválido", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (IOException ex)
        {
            MessageBox.Show(this, $"Não foi possível acessar o arquivo.\n\n{ex.Message}",
                "Erro ao abrir", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (UnauthorizedAccessException ex)
        {
            MessageBox.Show(this, $"Sem permissão para abrir o arquivo.\n\n{ex.Message}",
                "Acesso negado", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (InvalidOperationException ex)
        {
            MessageBox.Show(this, $"O projeto contém parâmetros inválidos.\n\n{ex.Message}",
                "Projeto inválido", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private void SaveProject(bool saveAs)
    {
        _taxesGrid.EndEdit();
        _professionalProfilesGrid.EndEdit();
        _requirementActivitiesGrid.EndEdit();
        _holidaysGrid.EndEdit();
        if (!ReadGlobalSettings() || !ReadTaxes() || !ReadActivityParameters() ||
            !ReadProfessionalProfiles() || !ReadActivityAssignments() || !ReadComplexityRates() ||
            !ReadHolidays() || !ReadProposalDetails())
            return;

        try
        {
            Estimator.ValidateProject(_project);
        }
        catch (InvalidOperationException ex)
        {
            MessageBox.Show(this, ex.Message, "Verifique os dados", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        var path = _currentFilePath;
        if (saveAs || string.IsNullOrWhiteSpace(path))
        {
            using var dialog = new SaveFileDialog
            {
                Title = "Salvar estimativa",
                Filter = "Projeto de estimativa (*.json)|*.json",
                DefaultExt = "json",
                AddExtension = true,
                FileName = MakeSafeFileName(_project.Name) + ".json"
            };
            if (dialog.ShowDialog(this) != DialogResult.OK)
                return;
            path = dialog.FileName;
        }

        try
        {
            _project.UpdatedAtUtc = DateTime.UtcNow;
            var json = JsonSerializer.Serialize(_project, JsonOptions);
            File.WriteAllText(path!, json);
            _currentFilePath = path;
            RefreshPortfolioList();
            SetStatus($"Salvo em {path}");
        }
        catch (IOException ex)
        {
            MessageBox.Show(this, $"Não foi possível salvar o projeto.\n\n{ex.Message}",
                "Erro ao salvar", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (UnauthorizedAccessException ex)
        {
            MessageBox.Show(this, $"Sem permissão para salvar neste local.\n\n{ex.Message}",
                "Acesso negado", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private void ExportProposal(bool commercial)
    {
        _taxesGrid.EndEdit();
        _professionalProfilesGrid.EndEdit();
        _requirementActivitiesGrid.EndEdit();
        _holidaysGrid.EndEdit();
        if (!ReadGlobalSettings() || !ReadTaxes() || !ReadActivityParameters() ||
            !ReadProfessionalProfiles() || !ReadActivityAssignments() || !ReadComplexityRates() ||
            !ReadHolidays() || !ReadProposalDetails())
            return;

        try
        {
            Estimator.ValidateProject(_project);
        }
        catch (InvalidOperationException ex)
        {
            MessageBox.Show(this, ex.Message, "Verifique os dados", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        var title = commercial ? "Proposta comercial" : "Proposta técnica";
        var suffix = commercial ? "Comercial" : "Tecnica";
        using var dialog = new SaveFileDialog
        {
            Title = $"Exportar {title} em PDF",
            Filter = "Documento PDF (*.pdf)|*.pdf",
            DefaultExt = "pdf",
            AddExtension = true,
            FileName = $"{MakeSafeFileName(_project.ProposalCode)} - Proposta {suffix}.pdf"
        };
        if (dialog.ShowDialog(this) != DialogResult.OK)
            return;

        var sourceExtension = ".docx";
        var temporarySource = Path.Combine(
            Path.GetTempPath(), $"DynamicsFitGapStudio-{Guid.NewGuid():N}{sourceExtension}");
        try
        {
            if (commercial)
            {
                var document = CommercialProposalDocxExporter.CreateCommercialDocx(_project);
                File.WriteAllBytes(temporarySource, document);
            }
            else
            {
                var document = ProposalDocxExporter.CreateTechnicalDocx(_project);
                File.WriteAllBytes(temporarySource, document);
            }
            WordPdfExporter.ConvertToPdf(temporarySource, dialog.FileName);
            SetStatus($"{title} exportada em PDF.");
        }
        catch (IOException ex)
        {
            MessageBox.Show(this, $"Não foi possível exportar a proposta.\n\n{ex.Message}",
                "Erro ao exportar", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (UnauthorizedAccessException ex)
        {
            MessageBox.Show(this, $"Sem permissão para salvar a proposta neste local.\n\n{ex.Message}",
                "Acesso negado", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch (InvalidOperationException ex)
        {
            MessageBox.Show(this, ex.Message, "Erro ao exportar PDF", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally
        {
            File.Delete(temporarySource);
        }
    }

    private void AddRequirement()
    {
        var existing = _project.Requirements
            .Select(x => x.Code)
            .Select(code => int.TryParse(code.Replace("RQ-", "", StringComparison.OrdinalIgnoreCase), out var number) ? number : 0)
            .DefaultIfEmpty(0)
            .Max();
        var next = existing + 1;
        var code = $"RQ-{next:00}";
        _project.Requirements.Add(new Requirement { Code = code, Name = "Novo requisito" });
        ProjectFactory.EnsureActivityAssignments(_project, code);
        PopulateRequirementsGrid();
        PopulateRequirementActivitiesGrid();
        var rowIndex = _requirementsGrid.Rows.Count - 1;
        _requirementsGrid.CurrentCell = _requirementsGrid.Rows[rowIndex].Cells[0];
        _requirementsGrid.BeginEdit(true);
        RefreshSummary();
        SetStatus($"Requisito {code} adicionado.");
    }

    private void AddItem()
    {
        if (_project.Requirements.Count == 0)
        {
            MessageBox.Show(this, "Adicione um requisito antes de incluir itens Fit-Gap.",
                "Sem requisitos", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        var requirementCode = _project.Requirements[0].Code;
        if (_requirementsGrid.CurrentRow is not null &&
            _requirementsGrid.CurrentRow.Index >= 0 &&
            _requirementsGrid.CurrentRow.Index < _project.Requirements.Count)
            requirementCode = _project.Requirements[_requirementsGrid.CurrentRow.Index].Code;

        var selectedCategory = Convert.ToString(_batchCategoryCombo.SelectedItem) ?? WorkCategories.Development;
        var selectedComplexity = Convert.ToString(_batchComplexityCombo.SelectedItem) ?? "Média";
        if (!_project.Settings.ComplexityRates.Any(x =>
                x.Category.Equals(selectedCategory, StringComparison.OrdinalIgnoreCase) &&
                x.Complexity.Equals(selectedComplexity, StringComparison.OrdinalIgnoreCase)))
        {
            var fallbackForCategory = _project.Settings.ComplexityRates.FirstOrDefault(x =>
                x.Category.Equals(selectedCategory, StringComparison.OrdinalIgnoreCase));
            if (fallbackForCategory is not null)
            {
                selectedComplexity = fallbackForCategory.Complexity;
            }
            else
            {
                selectedCategory = WorkCategories.Development;
                selectedComplexity = "Média";
            }
        }

        var item = new FitGapItem
        {
            RequirementCode = requirementCode,
            Description = "Novo item Fit-Gap",
            Category = selectedCategory,
            Complexity = selectedComplexity
        };
        _project.Items.Add(item);
        PopulateItemsGrid();
        _itemsGrid.CurrentCell = _itemsGrid.Rows[^1].Cells[1];
        _itemsGrid.BeginEdit(true);
        RefreshSummary();
        SetStatus($"Item Fit-Gap adicionado ({selectedCategory} / {selectedComplexity}).");
    }

    private void DeleteSelected()
    {
        if (ReferenceEquals(_activeGrid, _itemsGrid) &&
            _itemsGrid.CurrentRow is not null && _itemsGrid.CurrentRow.Index >= 0 &&
            _itemsGrid.CurrentRow.Index < _project.Items.Count)
        {
            _project.Items.RemoveAt(_itemsGrid.CurrentRow.Index);
            PopulateItemsGrid();
            RefreshSummary();
            SetStatus("Item removido.");
            return;
        }

        if (!ReferenceEquals(_activeGrid, _requirementsGrid) ||
            _requirementsGrid.CurrentRow is null ||
            _requirementsGrid.CurrentRow.Index < 0 ||
            _requirementsGrid.CurrentRow.Index >= _project.Requirements.Count)
            return;

        var requirement = _project.Requirements[_requirementsGrid.CurrentRow.Index];
        var answer = MessageBox.Show(this,
            $"Excluir {requirement.Code} e todos os itens associados?",
            "Confirmar exclusão", MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
        if (answer != DialogResult.Yes)
            return;

        _project.Items.RemoveAll(x => x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase));
        _project.ActivityAssignments.RemoveAll(x =>
            x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase));
        _project.Requirements.RemoveAt(_requirementsGrid.CurrentRow.Index);
        PopulateRequirementsGrid();
        PopulateItemsGrid();
        PopulateRequirementActivitiesGrid();
        RefreshSummary();
        SetStatus($"{requirement.Code} e seus itens foram removidos.");
    }

    private void RequirementCellEnded(int rowIndex)
    {
        if (rowIndex < 0 || rowIndex >= _requirementsGrid.Rows.Count)
            return;

        var code = Convert.ToString(_requirementsGrid.Rows[rowIndex].Cells[0].Value)?.Trim() ?? "";
        var name = Convert.ToString(_requirementsGrid.Rows[rowIndex].Cells[1].Value)?.Trim() ?? "";
        if (_project.Requirements.Any(x => !ReferenceEquals(x, _project.Requirements[rowIndex]) &&
                x.Code.Equals(code, StringComparison.OrdinalIgnoreCase)))
        {
            MessageBox.Show(this, $"O código '{code}' já está em uso.", "Código duplicado",
                MessageBoxButtons.OK, MessageBoxIcon.Warning);
            PopulateRequirementsGrid();
            return;
        }

        var previousCode = _project.Requirements[rowIndex].Code;
        _project.Requirements[rowIndex].Code = code;
        _project.Requirements[rowIndex].Name = name;
        foreach (var item in _project.Items.Where(x => x.RequirementCode.Equals(previousCode, StringComparison.OrdinalIgnoreCase)))
            item.RequirementCode = code;
        foreach (var assignment in _project.ActivityAssignments.Where(x =>
                     x.RequirementCode.Equals(previousCode, StringComparison.OrdinalIgnoreCase)))
            assignment.RequirementCode = code;
        UpdateItemRequirementCodes();
        PopulateRequirementActivitiesGrid();
        RefreshSummary();
    }

    private void ItemCellEnded(int rowIndex)
    {
        if (rowIndex < 0 || rowIndex >= _itemsGrid.Rows.Count)
            return;

        try
        {
            var row = _itemsGrid.Rows[rowIndex];
            var optimistic = ParseOptionalDecimal(row.Cells[8].Value, "Medido otimista");
            var pessimistic = ParseOptionalDecimal(row.Cells[9].Value, "Medido pessimista");
            var item = _project.Items[rowIndex];
            item.RequirementCode = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
            item.Description = Convert.ToString(row.Cells[1].Value)?.Trim() ?? "";
            item.PlatformOrFeature = Convert.ToString(row.Cells[2].Value)?.Trim() ?? "";
            item.Category = Convert.ToString(row.Cells[3].Value)?.Trim() ?? "";
            item.Complexity = Convert.ToString(row.Cells[4].Value)?.Trim() ?? "";
            item.MeasuredOptimisticHours = optimistic;
            item.MeasuredPessimisticHours = pessimistic;
            UpdateItemRequirementCodes();
            RefreshItemEstimates();
            RefreshSummary();
            SetStatus("Estimativa recalculada.");
        }
        catch (FormatException ex)
        {
            MessageBox.Show(this, ex.Message, "Valor inválido", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        catch (InvalidOperationException ex)
        {
            MessageBox.Show(this, ex.Message, "Verifique os parâmetros", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private void UpdateItemRequirementCodes()
    {
        var validCodes = _project.Requirements.Select(x => x.Code).ToHashSet(StringComparer.OrdinalIgnoreCase);
        if (_project.Items.Any(x => !validCodes.Contains(x.RequirementCode)))
        {
            SetStatus("Há itens vinculados a um requisito inexistente; ajuste o código antes de salvar.");
        }
    }

    private void RefreshItemEstimates()
    {
        for (var i = 0; i < _project.Items.Count && i < _itemsGrid.Rows.Count; i++)
        {
            try
            {
                var item = _project.Items[i];
                _itemsGrid.Rows[i].Cells[5].Value = Estimator.GetItemHours(_project.Settings, item, EstimateScenario.Optimistic);
                _itemsGrid.Rows[i].Cells[6].Value = Estimator.GetItemHours(_project.Settings, item, EstimateScenario.Average);
                _itemsGrid.Rows[i].Cells[7].Value = Estimator.GetItemHours(_project.Settings, item, EstimateScenario.Pessimistic);
            }
            catch (InvalidOperationException)
            {
                _itemsGrid.Rows[i].Cells[5].Value = null;
                _itemsGrid.Rows[i].Cells[6].Value = null;
                _itemsGrid.Rows[i].Cells[7].Value = null;
            }
        }
    }

    private void RefreshSummary()
    {
        try
        {
            var optimistic = Estimator.Calculate(_project, EstimateScenario.Optimistic);
            var average = Estimator.Calculate(_project, EstimateScenario.Average);
            var pessimistic = Estimator.Calculate(_project, EstimateScenario.Pessimistic);
            var scenarios = new[] { optimistic, average, pessimistic };
            for (var i = 0; i < scenarios.Length; i++)
            {
                _scenarioHours[i].Text = $"{scenarios[i].RoundedTotalHours.ToString("N1", PtBr)} h";
                _scenarioPrices[i].Text = $"Preço estimado: {scenarios[i].EstimatedPrice.ToString("C2", PtBr)}";
            }

            PopulateSummaryActivities(scenarios);
            PopulateSummaryRequirements(average);
            RefreshRequirementActivityHours(average);
            RefreshSchedule();
            SetStatus($"Atualizado às {DateTime.Now.ToString("HH:mm", PtBr)}. Os totais exibidos são arredondados para 30 minutos.");
        }
        catch (InvalidOperationException ex)
        {
            foreach (var label in _scenarioHours)
                label.Text = "Revise os dados";
            foreach (var label in _scenarioPrices)
                label.Text = "Preço indisponível";
            _summaryActivitiesGrid.Rows.Clear();
            _summaryRequirementsGrid.Rows.Clear();
            RefreshSchedule();
            SetStatus(ex.Message);
        }
    }

    private void RefreshSchedule()
    {
        try
        {
            var schedule = ScheduleGenerator.Generate(_project);
            _ganttChart.SetSchedule(schedule);

            _scheduleSummaryLabel.Text = schedule.FinishAt is DateTime finish
                ? $"Início: {schedule.StartAt:dd/MM/yyyy HH:mm}  |  Conclusão prevista: {finish:dd/MM/yyyy HH:mm}  |  {schedule.ElapsedBusinessDays} dia(s) útil(eis)"
                : "Nenhuma atividade com horas previstas para agendar.";
        }
        catch (InvalidOperationException ex)
        {
            _ganttChart.SetSchedule(new ProjectSchedule());
            _scheduleSummaryLabel.Text = $"Cronograma indisponível: {ex.Message}";
        }
    }

    private void RefreshRequirementActivityHours(ScenarioResult estimate)
    {
        _updatingRequirementActivitiesGrid = true;
        try
        {
            foreach (DataGridViewRow row in _requirementActivitiesGrid.Rows)
            {
                var requirementCode = Convert.ToString(row.Cells[0].Value) ?? "";
                for (var index = 0; index < _project.Settings.Activities.Count; index++)
                {
                    var activityName = _project.Settings.Activities[index].Name;
                    var assignment = _project.ActivityAssignments.First(x =>
                        x.RequirementCode.Equals(requirementCode, StringComparison.OrdinalIgnoreCase) &&
                        x.ActivityName.Equals(activityName, StringComparison.OrdinalIgnoreCase));
                    var key = $"{requirementCode}\0{activityName}";
                    if (assignment.HoursOverride.HasValue)
                    {
                        row.Cells[3 + index * 2].Value = assignment.HoursOverride.Value;
                    }
                    else if (estimate.RequirementActivityHours.TryGetValue(key, out var hours))
                    {
                        row.Cells[3 + index * 2].Value = hours;
                    }
                    else
                    {
                        row.Cells[3 + index * 2].Value = DBNull.Value;
                    }
                    row.Cells[3 + index * 2].Tag = assignment.HoursOverride.HasValue;
                }
            }
        }
        finally
        {
            _updatingRequirementActivitiesGrid = false;
        }
    }

    private void PopulateSummaryActivities(IReadOnlyList<ScenarioResult> scenarios)
    {
        _summaryActivitiesGrid.Rows.Clear();
        foreach (var activity in _project.Settings.Activities)
        {
            var optimistic = scenarios[0].ActivityHours[activity.Name];
            var average = scenarios[1].ActivityHours[activity.Name];
            var pessimistic = scenarios[2].ActivityHours[activity.Name];
            var cost = scenarios[1].ActivityCosts[activity.Name];
            var effectiveRate = average == 0 ? activity.HourlyRate : cost / average;
            _summaryActivitiesGrid.Rows.Add(activity.Name, optimistic, average, pessimistic, effectiveRate, cost);
        }
        _summaryActivitiesGrid.Rows.Add(
            "Coeficiente de segurança",
            scenarios[0].SafetyHours,
            scenarios[1].SafetyHours,
            scenarios[2].SafetyHours,
            "—",
            scenarios[1].BaseCost * _project.Settings.SafetyCoefficient,
            DBNull.Value);
        _summaryActivitiesGrid.Rows.Add(
            "TOTAL FINAL (arredondado)",
            scenarios[0].RoundedTotalHours,
            scenarios[1].RoundedTotalHours,
            scenarios[2].RoundedTotalHours,
            "—",
            scenarios[1].BaseCost * (1 + _project.Settings.SafetyCoefficient) *
            (1 + _project.Settings.AdditionalChargePercent),
            scenarios[1].EstimatedPrice);
        _summaryActivitiesGrid.Rows[^1].DefaultCellStyle.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
    }

    private void PopulateSummaryRequirements(ScenarioResult averageScenario)
    {
        _summaryRequirementsGrid.Rows.Clear();
        var rows = new List<(string Code, string Name, decimal Opt, decimal Avg, decimal Pess)>();
        foreach (var requirement in _project.Requirements)
        {
            var items = _project.Items.Where(x =>
                x.RequirementCode.Equals(requirement.Code, StringComparison.OrdinalIgnoreCase)).ToList();
            var optimistic = items.Sum(x => Estimator.GetItemHours(_project.Settings, x, EstimateScenario.Optimistic));
            var average = items.Sum(x => Estimator.GetItemHours(_project.Settings, x, EstimateScenario.Average));
            var pessimistic = items.Sum(x => Estimator.GetItemHours(_project.Settings, x, EstimateScenario.Pessimistic));
            rows.Add((requirement.Code, requirement.Name, optimistic, average, pessimistic));
        }

        var totalDirectOpt = rows.Sum(x => x.Opt);
        var totalDirectAvg = rows.Sum(x => x.Avg);
        var totalDirectPess = rows.Sum(x => x.Pess);

        foreach (var row in rows)
        {
            var share = totalDirectAvg > 0m ? row.Avg / totalDirectAvg : 0m;
            var estimatedPrice = totalDirectAvg > 0m ? averageScenario.EstimatedPrice * share : 0m;
            var rowIdx = _summaryRequirementsGrid.Rows.Add(
                row.Code,
                row.Name,
                row.Opt,
                row.Avg,
                row.Pess,
                $"{(share * 100m).ToString("N1", PtBr)}%",
                estimatedPrice);
            _summaryRequirementsGrid.Rows[rowIdx].Cells[5].Tag = share;
        }

        if (rows.Count > 0)
        {
            var totalShare = totalDirectAvg > 0m ? 1m : 0m;
            var totalPrice = totalDirectAvg > 0m ? averageScenario.EstimatedPrice : 0m;
            var totalIdx = _summaryRequirementsGrid.Rows.Add(
                "—",
                "TOTAL DIRETO",
                totalDirectOpt,
                totalDirectAvg,
                totalDirectPess,
                $"{(totalShare * 100m).ToString("N1", PtBr)}%",
                totalPrice);
            _summaryRequirementsGrid.Rows[totalIdx].DefaultCellStyle.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
            _summaryRequirementsGrid.Rows[totalIdx].Cells[5].Tag = totalShare;
        }
    }

    private bool ReadGlobalSettings()
    {
        try
        {
            _project.Settings.MarginPercent = ParsePercent(_marginInput.Text, "Margem");
            _project.Settings.AdditionalChargePercent = ParsePercent(_additionalInput.Text, "Adicional");
            _project.Settings.SafetyCoefficient = ParsePercent(_safetyInput.Text, "Segurança");
            RefreshItemEstimates();
            RefreshSummary();
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private bool ReadTaxes()
    {
        try
        {
            var taxes = new List<TaxParameter>();
            foreach (DataGridViewRow row in _taxesGrid.Rows)
            {
                var name = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                if (name.Length == 0)
                    throw new FormatException("Informe o nome de cada imposto.");
                taxes.Add(new TaxParameter
                {
                    Name = name,
                    Percent = ParsePercent(Convert.ToString(row.Cells[1].Value) ?? "", $"Imposto {name}")
                });
            }

            var total = taxes.Sum(x => x.Percent);
            if (total >= 1)
                throw new FormatException("A soma dos impostos deve ser menor que 100%.");
            _project.Settings.Taxes = taxes;
            _project.Settings.TaxPercent = total;
            _taxInput.Text = (total * 100).ToString("N2", PtBr);
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private bool ReadProfessionalProfiles()
    {
        try
        {
            var profiles = new List<ProfessionalProfile>();
            foreach (DataGridViewRow row in _professionalProfilesGrid.Rows)
            {
                var name = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                if (name.Length == 0)
                    throw new FormatException("Informe o nome de cada perfil profissional.");
                profiles.Add(new ProfessionalProfile
                {
                    Name = name,
                    HourlyRate = ParseDecimal(Convert.ToString(row.Cells[1].Value) ?? "", $"Tarifa de {name}"),
                    ParallelCapacity = ParseParallelCapacity(row.Cells[2].Value, name)
                });
            }
            if (profiles.Count == 0)
                throw new FormatException("Configure pelo menos um perfil profissional.");
            if (profiles.Any(x => x.HourlyRate < 0 || x.ParallelCapacity < 1 || x.ParallelCapacity > 1000))
                throw new FormatException("Tarifas devem ser positivas ou iguais a zero e paralelos devem estar entre 1 e 1.000.");
            if (profiles.GroupBy(x => x.Name, StringComparer.OrdinalIgnoreCase).Any(x => x.Count() > 1))
                throw new FormatException("Os nomes dos perfis profissionais devem ser únicos.");

            for (var index = 0; index < profiles.Count && index < _project.Settings.ProfessionalProfiles.Count; index++)
            {
                var oldName = _project.Settings.ProfessionalProfiles[index].Name;
                var newName = profiles[index].Name;
                if (!oldName.Equals(newName, StringComparison.OrdinalIgnoreCase))
                    foreach (var assignment in _project.ActivityAssignments.Where(x =>
                                 string.Equals(x.ProfessionalProfile, oldName, StringComparison.OrdinalIgnoreCase)))
                        assignment.ProfessionalProfile = newName;
            }
            _project.Settings.ProfessionalProfiles = profiles;
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private bool ReadActivityAssignments()
    {
        try
        {
            foreach (DataGridViewRow row in _requirementActivitiesGrid.Rows)
            {
                var requirementCode = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                for (var index = 0; index < _project.Settings.Activities.Count; index++)
                {
                    var activityName = _project.Settings.Activities[index].Name;
                    var assignment = _project.ActivityAssignments.First(x =>
                        x.RequirementCode.Equals(requirementCode, StringComparison.OrdinalIgnoreCase) &&
                        x.ActivityName.Equals(activityName, StringComparison.OrdinalIgnoreCase));
                    assignment.ProfessionalProfile =
                        Convert.ToString(row.Cells[2 + index * 2].Value)?.Trim() ?? "";
                    var hoursCell = row.Cells[3 + index * 2];
                    assignment.HoursOverride = hoursCell.Tag is true
                        ? ParseOptionalDecimal(hoursCell.Value, "Horas")
                        : null;
                    if (assignment.HoursOverride < 0)
                        throw new FormatException("As horas não podem ser negativas.");
                }
            }
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private bool ReadProposalDetails()
    {
        var validityEditor = _proposalEditors.First(x => x.FieldName == "ValidityDays");
        if (!validityEditor.UseDefault.Checked &&
            (!int.TryParse(_validityDaysInput.Text, NumberStyles.Integer, PtBr, out var parsedDays) || parsedDays < 1))
        {
            SetStatus("A validade da proposta deve ser de pelo menos 1 dia.");
            return false;
        }

        foreach (var editor in _proposalEditors.Where(x => !x.UseDefault.Checked))
        {
            if (editor.FieldName == "ValidityDays")
            {
                if (!int.TryParse(editor.Input.Text, NumberStyles.Integer, PtBr, out var days) || days < 1)
                {
                    SetStatus("A validade da proposta deve ser de pelo menos 1 dia.");
                    return false;
                }
                _project.ProposalDetails.ValidityDays = days;
            }
            else
            {
                ProposalTemplates.SetCustomValue(
                    _project.ProposalDetails, editor.FieldName, editor.Input.Text.Trim());
            }
        }
        return true;
    }

    private void RequirementActivityCellEnded(int rowIndex, int columnIndex)
    {
        if (_updatingRequirementActivitiesGrid ||
            rowIndex < 0 || rowIndex >= _requirementActivitiesGrid.Rows.Count ||
            columnIndex < 2)
            return;

        try
        {
            var row = _requirementActivitiesGrid.Rows[rowIndex];
            var requirementCode = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
            var activityIndex = (columnIndex - 2) / 2;
            if (activityIndex >= _project.Settings.Activities.Count)
                return;
            var activityName = _project.Settings.Activities[activityIndex].Name;
            var assignment = _project.ActivityAssignments.First(x =>
                x.RequirementCode.Equals(requirementCode, StringComparison.OrdinalIgnoreCase) &&
                x.ActivityName.Equals(activityName, StringComparison.OrdinalIgnoreCase));
            var profileColumnIndex = 2 + activityIndex * 2;
            var hoursColumnIndex = profileColumnIndex + 1;
            assignment.ProfessionalProfile =
                Convert.ToString(row.Cells[profileColumnIndex].Value)?.Trim() ?? "";
            if ((columnIndex - 2) % 2 == 1)
            {
                var overrideHours = ParseOptionalDecimal(row.Cells[hoursColumnIndex].Value, "Horas");
                if (overrideHours < 0)
                    throw new FormatException("As horas não podem ser negativas.");
                assignment.HoursOverride = overrideHours;
                row.Cells[hoursColumnIndex].Tag = overrideHours.HasValue;
            }
            RefreshSummary();
            SetStatus($"Alocação atualizada: {requirementCode} / {activityName}.");
        }
        catch (FormatException ex)
        {
            MessageBox.Show(this, ex.Message, "Valor inválido", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    private void ProfessionalProfileCellEnded(int rowIndex)
    {
        if (!ReadProfessionalProfiles())
            return;
        PopulateRequirementActivitiesGrid();
        RefreshSummary();
    }

    private void TaxCellEnded()
    {
        if (!ReadTaxes())
            return;
        RefreshSummary();
    }

    private void AddProfessionalProfile()
    {
        var index = 1;
        var name = "Novo perfil";
        while (_project.Settings.ProfessionalProfiles.Any(x =>
                   x.Name.Equals(name, StringComparison.OrdinalIgnoreCase)))
            name = $"Novo perfil {++index}";
        _professionalProfilesGrid.Rows.Add(name, 0m, 1);
        if (ReadProfessionalProfiles())
        {
            PopulateRequirementActivitiesGrid();
            RefreshSummary();
        }
    }

    private void AddTax()
    {
        _taxesGrid.Rows.Add("Novo imposto", 0m);
        if (ReadTaxes())
            RefreshSummary();
    }

    private void DeleteTax()
    {
        if (_taxesGrid.CurrentRow is null || _taxesGrid.CurrentRow.Index < 0)
            return;
        _taxesGrid.Rows.RemoveAt(_taxesGrid.CurrentRow.Index);
        if (ReadTaxes())
            RefreshSummary();
    }

    private bool ReadActivityParameters()
    {
        try
        {
            var updated = new List<ActivityParameter>();
            foreach (DataGridViewRow row in _activityParametersGrid.Rows)
            {
                var name = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                if (name.Length == 0)
                    continue;
                updated.Add(new ActivityParameter
                {
                    Name = name,
                    Coefficient = ParseOptionalPercent(
                        Convert.ToString(row.Cells[1].Value) ?? "", $"Coeficiente de {name}"),
                    HourlyRate = ParseDecimal(Convert.ToString(row.Cells[2].Value) ?? "", $"Tarifa de {name}")
                });
            }
            if (updated.Count > 0)
                _project.Settings.Activities = updated;
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private bool ReadComplexityRates()
    {
        try
        {
            var updated = new List<ComplexityRate>();
            foreach (DataGridViewRow row in _complexityRatesGrid.Rows)
            {
                var category = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                var complexity = Convert.ToString(row.Cells[1].Value)?.Trim() ?? "";
                if (category.Length == 0 || complexity.Length == 0)
                    continue;
                updated.Add(new ComplexityRate
                {
                    Category = category,
                    Complexity = complexity,
                    OptimisticHours = ParseDecimal(Convert.ToString(row.Cells[2].Value) ?? "", "Horas otimistas"),
                    PessimisticHours = ParseDecimal(Convert.ToString(row.Cells[3].Value) ?? "", "Horas pessimistas")
                });
            }
            if (updated.Count > 0)
                _project.Settings.ComplexityRates = updated;
            RefreshItemEstimates();
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private void ActivityParameterCellEnded()
    {
        if (!ReadActivityParameters())
            return;
        RefreshSummary();
    }

    private void ComplexityRateCellEnded()
    {
        if (!ReadComplexityRates())
            return;
        RefreshFitGapPreview();
        RefreshSummary();
    }

    private void RefreshFitGapPreview()
    {
        if (_fitGapPreviewLabel.IsDisposed)
            return;
        var category = Convert.ToString(_batchCategoryCombo.SelectedItem) ?? WorkCategories.Development;
        var complexity = Convert.ToString(_batchComplexityCombo.SelectedItem) ?? "Média";
        var rate = _project.Settings.ComplexityRates.FirstOrDefault(x =>
            x.Category.Equals(category, StringComparison.OrdinalIgnoreCase) &&
            x.Complexity.Equals(complexity, StringComparison.OrdinalIgnoreCase));
        if (rate is not null)
        {
            var avg = (rate.OptimisticHours + rate.PessimisticHours) / 2m;
            _fitGapPreviewLabel.Text =
                $"Prévia: Otim. {rate.OptimisticHours.ToString("N1", PtBr)} h • Média {avg.ToString("N1", PtBr)} h • Pess. {rate.PessimisticHours.ToString("N1", PtBr)} h";
            _fitGapPreviewLabel.BackColor = SurfaceColor;
            _fitGapPreviewLabel.ForeColor = DeepPurpleColor;
        }
        else
        {
            _fitGapPreviewLabel.Text = "Prévia: combinação sem horas na tabela";
            _fitGapPreviewLabel.BackColor = Color.FromArgb(254, 242, 242);
            _fitGapPreviewLabel.ForeColor = Color.FromArgb(185, 28, 28);
        }
    }

    private void GenerateBatchItems()
    {
        if (_project.Requirements.Count == 0)
        {
            MessageBox.Show(this, "Adicione ao menos um requisito antes de gerar itens Fit-Gap em lote.",
                "Sem requisitos", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }

        var category = Convert.ToString(_batchCategoryCombo.SelectedItem) ?? WorkCategories.Development;
        var complexity = Convert.ToString(_batchComplexityCombo.SelectedItem) ?? "Média";
        var count = ProjectFactory.GenerateStandardItemsForRequirements(_project, category, complexity);
        PopulateItemsGrid();
        PopulateRequirementActivitiesGrid();
        RefreshSummary();
        SetStatus(count > 0
            ? $"{count} item(ns) Fit-Gap gerado(s) automaticamente ({category} / {complexity})."
            : "Todos os requisitos já possuem itens Fit-Gap cadastrados.");
    }

    private void AddHoliday()
    {
        var date = _project.ScheduleStartDate.Date;
        _holidaysGrid.Rows.Add(date.ToString("dd/MM/yyyy", PtBr), "Novo feriado");
        if (ReadHolidays())
            RefreshSchedule();
    }

    private void DeleteHoliday()
    {
        if (_holidaysGrid.CurrentRow is null || _holidaysGrid.CurrentRow.Index < 0)
            return;
        _holidaysGrid.Rows.RemoveAt(_holidaysGrid.CurrentRow.Index);
        if (ReadHolidays())
            RefreshSchedule();
    }

    private void LoadNationalHolidays()
    {
        if (!ReadHolidays())
            return;
        var year = _project.ScheduleStartDate.Year;
        var existingDates = _project.Settings.Holidays.Select(x => x.Date.Date).ToHashSet();
        var added = 0;
        foreach (var holiday in ProjectSettings.CreateNationalHolidays(year)
                     .Concat(ProjectSettings.CreateNationalHolidays(year + 1)))
        {
            if (existingDates.Add(holiday.Date.Date))
            {
                _project.Settings.Holidays.Add(holiday);
                added++;
            }
        }
        PopulateSettingsGrids();
        RefreshSchedule();
        SetStatus($"{added} feriado(s) nacional(is) carregado(s) para {year}/{year + 1}.");
    }

    private void HolidayCellEnded()
    {
        if (!ReadHolidays())
            return;
        RefreshSchedule();
    }

    private bool ReadHolidays()
    {
        try
        {
            var holidays = new List<HolidayItem>();
            var seen = new HashSet<DateTime>();
            foreach (DataGridViewRow row in _holidaysGrid.Rows)
            {
                var dateText = Convert.ToString(row.Cells[0].Value)?.Trim() ?? "";
                var name = Convert.ToString(row.Cells[1].Value)?.Trim() ?? "";
                if (dateText.Length == 0 && name.Length == 0)
                    continue;
                if (!DateTime.TryParseExact(dateText, ["dd/MM/yyyy", "d/M/yyyy", "yyyy-MM-dd"],
                        PtBr, DateTimeStyles.None, out var date))
                    throw new FormatException($"Feriado '{name}': informe a data no formato dd/MM/aaaa.");
                if (seen.Add(date.Date))
                {
                    holidays.Add(new HolidayItem
                    {
                        Date = date.Date,
                        Name = string.IsNullOrWhiteSpace(name) ? "Feriado" : name
                    });
                }
            }
            _project.Settings.Holidays = holidays.OrderBy(x => x.Date).ToList();
            return true;
        }
        catch (FormatException ex)
        {
            SetStatus(ex.Message);
            return false;
        }
    }

    private static decimal ParsePercent(string value, string fieldName)
    {
        var parsed = ParseDecimal(value, fieldName);
        if (parsed < 0)
            throw new FormatException($"{fieldName}: informe um percentual maior ou igual a zero.");
        return parsed / 100;
    }

    private static decimal ParseOptionalPercent(string value, string fieldName) =>
        string.IsNullOrWhiteSpace(value) ? 0 : ParsePercent(value, fieldName);

    private static decimal ParseDecimal(string value, string fieldName)
    {
        if (decimal.TryParse(value, NumberStyles.Number, PtBr, out var result) ||
            decimal.TryParse(value, NumberStyles.Number, CultureInfo.InvariantCulture, out result))
            return result;
        throw new FormatException($"{fieldName}: informe um número válido.");
    }

    private static decimal? ParseOptionalDecimal(object? value, string fieldName)
    {
        var text = Convert.ToString(value)?.Trim() ?? "";
        if (text.Length == 0)
            return null;
        return ParseDecimal(text, fieldName);
    }

    private static int ParseParallelCapacity(object? value, string profileName)
    {
        var text = Convert.ToString(value)?.Trim() ?? "";
        if (!int.TryParse(text, NumberStyles.Integer, PtBr, out var capacity))
            throw new FormatException($"Informe quantos profissionais do perfil '{profileName}' podem atuar em paralelo.");
        return capacity;
    }

    private static string MakeSafeFileName(string name)
    {
        var invalidChars = Path.GetInvalidFileNameChars();
        var safe = new string(name.Select(ch => invalidChars.Contains(ch) ? '-' : ch).ToArray()).Trim();
        return safe.Length == 0 ? "Estimativa" : safe;
    }

    private sealed record ProposalVariableEditor(string FieldName, TextBox Input, CheckBox UseDefault);

    private Control BuildPortfolioPage()
    {
        var group = CreateGroupBox("Carteira de Projetos e Orçamentos (duplo-clique ou clique em Abrir selecionado)");
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, BackColor = Color.White };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 32));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var bar = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        _portfolioSearchInput.Width = 225;
        _portfolioSearchInput.PlaceholderText = "Pesquisar proposta, nome, cliente ou SDM...";
        _portfolioSearchInput.Margin = new Padding(0, 5, 8, 0);
        _portfolioSearchInput.TextChanged += (_, _) => PopulatePortfolioGrid();
        bar.Controls.Add(_portfolioSearchInput);

        _portfolioStageFilter.DropDownStyle = ComboBoxStyle.DropDownList;
        _portfolioStageFilter.Width = 155;
        _portfolioStageFilter.Margin = new Padding(0, 5, 8, 0);
        _portfolioStageFilter.Items.Add("Todas as etapas");
        _portfolioStageFilter.Items.AddRange(LifecycleStages.All);
        _portfolioStageFilter.SelectedIndex = 0;
        _portfolioStageFilter.SelectedIndexChanged += (_, _) => PopulatePortfolioGrid();
        bar.Controls.Add(_portfolioStageFilter);

        bar.Controls.Add(CreateToolbarButton("Limpar filtros", (_, _) => ClearPortfolioFilters()));
        bar.Controls.Add(CreateActionButton("Abrir selecionado", (_, _) => OpenSelectedPortfolioRow()));
        bar.Controls.Add(CreateActionButton("Escolher pasta...", (_, _) => ChoosePortfolioFolder()));
        bar.Controls.Add(CreateActionButton("Atualizar lista", (_, _) => RefreshPortfolioList()));
        layout.Controls.Add(bar, 0, 0);

        _portfolioSummaryLabel.Dock = DockStyle.Fill;
        _portfolioSummaryLabel.BackColor = SurfaceColor;
        _portfolioSummaryLabel.ForeColor = DeepPurpleColor;
        _portfolioSummaryLabel.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
        _portfolioSummaryLabel.Padding = new Padding(10, 0, 10, 0);
        _portfolioSummaryLabel.Margin = new Padding(0, 2, 0, 6);
        _portfolioSummaryLabel.TextAlign = ContentAlignment.MiddleLeft;
        _portfolioSummaryLabel.Text = "Exibindo 0 de 0 orçamento(s)  •  Soma filtrada: 0,0 h  •  R$ 0,00";
        layout.Controls.Add(_portfolioSummaryLabel, 0, 1);

        ConfigureGrid(_portfolioGrid, readOnly: true);
        _portfolioGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        _portfolioGrid.MultiSelect = false;
        AddTextColumn(_portfolioGrid, "Proposta", "Proposta", 115, readOnly: true);
        AddTextColumn(_portfolioGrid, "Orcamento", "Projeto / Orçamento", 280, readOnly: true);
        AddTextColumn(_portfolioGrid, "Cliente", "Cliente", 120, readOnly: true);
        AddTextColumn(_portfolioGrid, "Etapa", "Etapa do Fluxo", 145, readOnly: true);
        AddTextColumn(_portfolioGrid, "SDM", "SDM", 140, readOnly: true);
        AddTextColumn(_portfolioGrid, "Destinatario", "Destinatário no Cliente", 170, readOnly: true);
        AddTextColumn(_portfolioGrid, "EnvioCliente", "Envio Cliente", 105, readOnly: true);
        AddTextColumn(_portfolioGrid, "Horas", "Média (h)", 95, readOnly: true, "N1");
        AddTextColumn(_portfolioGrid, "Valor", "Valor Estimado", 135, readOnly: true, "C2");
        _portfolioGrid.CellDoubleClick += (_, e) =>
        {
            if (e.RowIndex >= 0) OpenSelectedPortfolioRow();
        };
        layout.Controls.Add(_portfolioGrid, 0, 2);
        group.Controls.Add(layout);
        return group;
    }

    private void ClearPortfolioFilters()
    {
        _clearingPortfolioFilters = true;
        try
        {
            _portfolioSearchInput.Text = "";
            if (_portfolioStageFilter.Items.Count > 0)
                _portfolioStageFilter.SelectedIndex = 0;
        }
        finally
        {
            _clearingPortfolioFilters = false;
        }
        PopulatePortfolioGrid();
    }

    private void ChoosePortfolioFolder()
    {
        using var dlg = new FolderBrowserDialog { Description = "Selecione a pasta com os arquivos .json de orçamentos" };
        if (dlg.ShowDialog(this) != DialogResult.OK) return;
        _portfolioFolderPath = dlg.SelectedPath;
        RefreshPortfolioList();
    }

    private void RefreshPortfolioList()
    {
        _portfolioItems.Clear();
        var dirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrWhiteSpace(_portfolioFolderPath) && Directory.Exists(_portfolioFolderPath))
            dirs.Add(_portfolioFolderPath);
        if (!string.IsNullOrWhiteSpace(_currentFilePath))
        {
            var curDir = Path.GetDirectoryName(_currentFilePath);
            if (!string.IsNullOrWhiteSpace(curDir) && Directory.Exists(curDir))
                dirs.Add(curDir);
        }

        var probe = AppContext.BaseDirectory;
        for (var i = 0; i < 5 && !string.IsNullOrEmpty(probe); i++)
        {
            var exDir = Path.Combine(probe, "Exemplos");
            if (Directory.Exists(exDir)) dirs.Add(exDir);
            probe = Directory.GetParent(probe)?.FullName ?? "";
        }
        var cwdEx = Path.Combine(Environment.CurrentDirectory, "Exemplos");
        if (Directory.Exists(cwdEx)) dirs.Add(cwdEx);

        var activeFullPath = !string.IsNullOrWhiteSpace(_currentFilePath)
            ? Path.GetFullPath(_currentFilePath)
            : null;
        var activeIncluded = false;

        foreach (var dir in dirs)
        {
            foreach (var file in Directory.EnumerateFiles(dir, "*.json"))
            {
                try
                {
                    var isCurrentOpenFile = activeFullPath is not null &&
                        Path.GetFullPath(file).Equals(activeFullPath, StringComparison.OrdinalIgnoreCase);
                    ProjectDocument? doc;
                    if (isCurrentOpenFile)
                    {
                        doc = _project;
                        activeIncluded = true;
                    }
                    else
                    {
                        doc = JsonSerializer.Deserialize<ProjectDocument>(File.ReadAllText(file), JsonOptions);
                        if (doc is null) continue;
                        ProjectFactory.EnsureDefaults(doc);
                    }
                    var avg = Estimator.Calculate(doc, EstimateScenario.Average);
                    _portfolioItems.Add(new PortfolioSummaryItem(
                        file,
                        doc.ProposalCode,
                        doc.Name,
                        doc.Client,
                        doc.Lifecycle.Stage,
                        doc.Lifecycle.SdmName,
                        doc.Lifecycle.ClientRecipientName,
                        doc.Lifecycle.EstimationStartedAt,
                        doc.Lifecycle.SentToClientAt,
                        avg.RoundedTotalHours,
                        avg.EstimatedPrice));
                }
                catch { }
            }
        }

        if (!activeIncluded)
        {
            try
            {
                var avg = Estimator.Calculate(_project, EstimateScenario.Average);
                _portfolioItems.Insert(0, new PortfolioSummaryItem(
                    _currentFilePath ?? "",
                    _project.ProposalCode,
                    _project.Name,
                    _project.Client,
                    _project.Lifecycle.Stage,
                    _project.Lifecycle.SdmName,
                    _project.Lifecycle.ClientRecipientName,
                    _project.Lifecycle.EstimationStartedAt,
                    _project.Lifecycle.SentToClientAt,
                    avg.RoundedTotalHours,
                    avg.EstimatedPrice));
            }
            catch { }
        }

        PopulatePortfolioGrid();
        RefreshFunnelVisuals();
    }

    private bool IsActivePortfolioItem(PortfolioSummaryItem item)
    {
        if (!string.IsNullOrWhiteSpace(_currentFilePath))
        {
            return !string.IsNullOrWhiteSpace(item.FilePath) &&
                   Path.GetFullPath(item.FilePath).Equals(Path.GetFullPath(_currentFilePath), StringComparison.OrdinalIgnoreCase);
        }
        return string.IsNullOrWhiteSpace(item.FilePath);
    }

    private void SyncActiveProjectInPortfolio()
    {
        try
        {
            var avg = Estimator.Calculate(_project, EstimateScenario.Average);
            var idx = _portfolioItems.FindIndex(IsActivePortfolioItem);
            if (idx >= 0)
            {
                var existingPath = _portfolioItems[idx].FilePath;
                _portfolioItems[idx] = new PortfolioSummaryItem(
                    existingPath,
                    _project.ProposalCode,
                    _project.Name,
                    _project.Client,
                    _project.Lifecycle.Stage,
                    _project.Lifecycle.SdmName,
                    _project.Lifecycle.ClientRecipientName,
                    _project.Lifecycle.EstimationStartedAt,
                    _project.Lifecycle.SentToClientAt,
                    avg.RoundedTotalHours,
                    avg.EstimatedPrice);
            }
        }
        catch { }

        PopulatePortfolioGrid();
        RefreshFunnelVisuals();
    }

    private void PopulatePortfolioGrid()
    {
        if (_clearingPortfolioFilters || _portfolioGrid.Columns.Count == 0) return;
        _portfolioGrid.Rows.Clear();
        var q = _portfolioSearchInput.Text.Trim();
        var stageSel = _portfolioStageFilter.SelectedIndex > 0 ? Convert.ToString(_portfolioStageFilter.SelectedItem) ?? "" : "";
        var shownCount = 0;
        var filteredHours = 0m;
        var filteredValue = 0m;

        foreach (var item in _portfolioItems)
        {
            if (stageSel.Length > 0 && !item.Stage.Equals(stageSel, StringComparison.OrdinalIgnoreCase))
                continue;
            if (q.Length > 0)
            {
                var hay = $"{item.ProposalCode} {item.Name} {item.Client} {item.SdmName} {item.ClientRecipientName}";
                if (!hay.Contains(q, StringComparison.OrdinalIgnoreCase))
                    continue;
            }
            var isActive = IsActivePortfolioItem(item);
            var displayName = isActive ? $"★ {item.Name} (Ativo)" : item.Name;
            var rowIdx = _portfolioGrid.Rows.Add(
                string.IsNullOrWhiteSpace(item.ProposalCode) ? "—" : item.ProposalCode,
                displayName,
                string.IsNullOrWhiteSpace(item.Client) ? "—" : item.Client,
                item.Stage,
                string.IsNullOrWhiteSpace(item.SdmName) ? "—" : item.SdmName,
                string.IsNullOrWhiteSpace(item.ClientRecipientName) ? "Não informado" : item.ClientRecipientName,
                string.IsNullOrWhiteSpace(item.SentToClientAt) ? "—" : item.SentToClientAt,
                item.AverageHours,
                item.EstimatedPrice);
            var row = _portfolioGrid.Rows[rowIdx];
            row.Tag = item;
            if (isActive)
            {
                row.DefaultCellStyle.BackColor = Color.FromArgb(243, 235, 255);
                row.DefaultCellStyle.ForeColor = DeepPurpleColor;
                row.DefaultCellStyle.SelectionBackColor = Color.FromArgb(216, 196, 255);
                row.DefaultCellStyle.SelectionForeColor = DeepestPurpleColor;
                row.DefaultCellStyle.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
            }
            shownCount++;
            filteredHours += item.AverageHours;
            filteredValue += item.EstimatedPrice;
        }

        _portfolioSummaryLabel.Text =
            $"Exibindo {shownCount} de {_portfolioItems.Count} orçamento(s)  •  Soma filtrada: {filteredHours.ToString("N1", PtBr)} h  •  {filteredValue.ToString("C2", PtBr)}";
    }

    private void OpenSelectedPortfolioRow()
    {
        if (_portfolioGrid.CurrentRow?.Tag is not PortfolioSummaryItem item)
            return;
        if (string.IsNullOrWhiteSpace(item.FilePath))
        {
            if (_overviewPageControl is not null && _navigationButtons.Count > 1)
                ShowPage(_navigationButtons[1], _overviewPageControl);
            return;
        }
        try
        {
            var loaded = JsonSerializer.Deserialize<ProjectDocument>(File.ReadAllText(item.FilePath), JsonOptions);
            if (loaded is null) return;
            _currentFilePath = item.FilePath;
            SetProject(loaded);
            if (_overviewPageControl is not null && _navigationButtons.Count > 1)
                ShowPage(_navigationButtons[1], _overviewPageControl);
            SetStatus($"Orçamento '{loaded.Name}' carregado da lista.");
        }
        catch (Exception ex)
        {
            SetStatus($"Erro ao abrir orçamento: {ex.Message}");
        }
    }

    private Control BuildLifecyclePage()
    {
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = CanvasColor };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 255));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var topGroup = CreateGroupBox("Fluxo Comercial do Orçamento (Estimativa → SDM → Cliente → Go / No-Go)");
        var topInner = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Color.White };
        topInner.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        topInner.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var stageBtns = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        _lifecyclePageButtons.Clear();
        foreach (var st in LifecycleStages.All)
        {
            var captured = st;
            var btn = new Button
            {
                Text = $"Etapa: {st}",
                AutoSize = true,
                Height = 32,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI Semibold", 9F, FontStyle.Bold),
                Margin = new Padding(0, 0, 8, 0),
                Padding = new Padding(10, 0, 10, 0),
                Cursor = Cursors.Hand
            };
            btn.Click += (_, _) => TransitionLifecycleStage(captured);
            _lifecyclePageButtons[st] = btn;
            StyleLifecycleStageButton(btn, st, active: st == LifecycleStages.Estimating);
            stageBtns.Controls.Add(btn);
        }
        topInner.Controls.Add(stageBtns, 0, 0);

        var formGrid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 6, RowCount = 4, Padding = new Padding(4) };
        for (var c = 0; c < 3; c++)
        {
            formGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 155));
            formGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 33.33f));
        }
        for (var r = 0; r < 4; r++)
            formGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36));

        _lcStageCombo.DropDownStyle = ComboBoxStyle.DropDownList;
        _lcStageCombo.Items.AddRange(LifecycleStages.All);
        _lcStageCombo.Dock = DockStyle.Fill;
        _lcStageCombo.SelectedIndexChanged += (_, _) => ReadLifecycleFromControls();
        formGrid.Controls.Add(new Label { Text = "Etapa Atual", Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = MutedColor }, 0, 0);
        formGrid.Controls.Add(_lcStageCombo, 1, 0);

        AddLifecycleTextField(formGrid, "Início Estimativa", _lcEstStartInput, 2, 0);
        AddLifecycleTextField(formGrid, "SDM Responsável", _lcSdmNameInput, 4, 0);
        AddLifecycleTextField(formGrid, "Data Envio SDM", _lcSentSdmInput, 0, 1);
        AddLifecycleTextField(formGrid, "Quem recebe (Cliente)", _lcClientRecNameInput, 2, 1);
        AddLifecycleTextField(formGrid, "Cargo no Cliente", _lcClientRecRoleInput, 4, 1);
        AddLifecycleTextField(formGrid, "E-mail no Cliente", _lcClientRecEmailInput, 0, 2);
        AddLifecycleTextField(formGrid, "Data Envio Cliente", _lcSentClientInput, 2, 2);
        AddLifecycleTextField(formGrid, "Data Resposta Go/No-Go", _lcDecisionDateInput, 4, 2);
        AddLifecycleTextField(formGrid, "Observações / Motivo", _lcDecisionNotesInput, 0, 3, colSpan: 5);

        topInner.Controls.Add(formGrid, 0, 1);
        topGroup.Controls.Add(topInner);
        layout.Controls.Add(topGroup, 0, 0);

        var funnelGroup = CreateGroupBox("Dashboard em Funil — Acompanhamento da Carteira");
        var funnelLayout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Color.White };
        funnelLayout.RowStyles.Add(new RowStyle(SizeType.Absolute, 34));
        funnelLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        _funnelKpiLabel.Dock = DockStyle.Fill;
        _funnelKpiLabel.Font = new Font("Segoe UI Semibold", 9.5F, FontStyle.Bold);
        _funnelKpiLabel.ForeColor = DeepPurpleColor;
        _funnelKpiLabel.TextAlign = ContentAlignment.MiddleLeft;
        funnelLayout.Controls.Add(_funnelKpiLabel, 0, 0);

        _funnelBarsPanel.Dock = DockStyle.Fill;
        _funnelBarsPanel.BackColor = Color.White;
        _funnelBarsPanel.Paint += PaintFunnelBars;
        _funnelBarsPanel.Resize += (_, _) => _funnelBarsPanel.Invalidate();
        funnelLayout.Controls.Add(_funnelBarsPanel, 0, 1);
        funnelGroup.Controls.Add(funnelLayout);
        layout.Controls.Add(funnelGroup, 0, 1);
        return layout;
    }

    private void AddLifecycleTextField(TableLayoutPanel grid, string caption, TextBox input, int col, int row, int colSpan = 1)
    {
        grid.Controls.Add(new Label { Text = caption, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = MutedColor }, col, row);
        input.Dock = DockStyle.Fill;
        input.Margin = new Padding(3, 5, 10, 5);
        input.TextChanged += (_, _) => ReadLifecycleFromControls();
        grid.Controls.Add(input, col + 1, row);
        if (colSpan > 1) grid.SetColumnSpan(input, colSpan);
    }

    private void TransitionLifecycleStage(string nextStage)
    {
        LifecycleStages.Transition(_project.Lifecycle, nextStage);
        PopulateLifecycleControls();
        RefreshPortfolioList();
        RunNaturalQuery();
        SetStatus($"Etapa comercial alterada para '{nextStage}'.");
    }

    private static Color GetStageSemanticColor(string stage)
    {
        if (stage.Equals(LifecycleStages.SdmReview, StringComparison.OrdinalIgnoreCase))
            return AccentColor;
        if (stage.Equals(LifecycleStages.SentToClient, StringComparison.OrdinalIgnoreCase))
            return Color.FromArgb(2, 132, 199);
        if (stage.Equals(LifecycleStages.Go, StringComparison.OrdinalIgnoreCase))
            return Color.FromArgb(22, 163, 74);
        if (stage.Equals(LifecycleStages.NoGo, StringComparison.OrdinalIgnoreCase))
            return Color.FromArgb(220, 38, 38);
        return BrandColor;
    }

    private static void StyleLifecycleStageButton(Button button, string stage, bool active)
    {
        var activeColor = GetStageSemanticColor(stage);
        if (active)
        {
            button.BackColor = activeColor;
            button.ForeColor = Color.White;
            button.FlatAppearance.BorderSize = 1;
            button.FlatAppearance.BorderColor = activeColor;
            button.FlatAppearance.MouseOverBackColor = activeColor;
        }
        else
        {
            button.BackColor = SurfaceColor;
            button.ForeColor = stage.Equals(LifecycleStages.Go, StringComparison.OrdinalIgnoreCase)
                ? Color.FromArgb(21, 128, 61)
                : stage.Equals(LifecycleStages.NoGo, StringComparison.OrdinalIgnoreCase)
                    ? Color.FromArgb(185, 28, 28)
                    : BrandColor;
            button.FlatAppearance.BorderSize = 1;
            button.FlatAppearance.BorderColor = BorderColor;
            button.FlatAppearance.MouseOverBackColor = Color.FromArgb(232, 224, 248);
        }
    }

    private void RefreshOverviewLifecycleBar()
    {
        var lc = _project.Lifecycle;
        var currentStage = LifecycleStages.All.FirstOrDefault(
            s => s.Equals(lc.Stage, StringComparison.OrdinalIgnoreCase)) ?? LifecycleStages.Estimating;

        foreach (var (stage, btn) in _overviewLifecycleButtons)
            StyleLifecycleStageButton(btn, stage, active: stage.Equals(currentStage, StringComparison.OrdinalIgnoreCase));
        foreach (var (stage, btn) in _lifecyclePageButtons)
            StyleLifecycleStageButton(btn, stage, active: stage.Equals(currentStage, StringComparison.OrdinalIgnoreCase));

        if (!_toolbarStageBadgeButton.IsDisposed)
        {
            var badgeColor = GetStageSemanticColor(currentStage);
            _toolbarStageBadgeButton.Text = $"Fluxo: {currentStage}";
            _toolbarStageBadgeButton.BackColor = badgeColor;
            _toolbarStageBadgeButton.ForeColor = Color.White;
            _toolbarStageBadgeButton.FlatAppearance.MouseOverBackColor = badgeColor;
        }

        if (!_overviewLifecycleMetaLabel.IsDisposed)
        {
            var sdm = string.IsNullOrWhiteSpace(lc.SdmName) ? "A definir" : lc.SdmName.Trim();
            var clientRec = string.IsNullOrWhiteSpace(lc.ClientRecipientName)
                ? "A definir"
                : string.IsNullOrWhiteSpace(lc.ClientRecipientRole)
                    ? lc.ClientRecipientName.Trim()
                    : $"{lc.ClientRecipientName.Trim()} ({lc.ClientRecipientRole.Trim()})";
            var metaParts = new List<string>
            {
                $"SDM Responsável: {sdm}",
                $"Quem recebe no Cliente: {clientRec}"
            };
            if (!string.IsNullOrWhiteSpace(lc.SentToClientAt))
                metaParts.Add($"Enviada em: {lc.SentToClientAt.Trim()}");
            if (!string.IsNullOrWhiteSpace(lc.DecisionAt))
                metaParts.Add($"Decisão: {lc.DecisionAt.Trim()}");
            _overviewLifecycleMetaLabel.Text = string.Join("   •   ", metaParts);
        }
    }

    private void PopulateLifecycleControls()
    {
        _updatingLifecycleFields = true;
        try
        {
            var lc = _project.Lifecycle;
            _lcStageCombo.SelectedItem = LifecycleStages.All.FirstOrDefault(s => s.Equals(lc.Stage, StringComparison.OrdinalIgnoreCase)) ?? LifecycleStages.Estimating;
            _lcEstStartInput.Text = lc.EstimationStartedAt;
            _lcSdmNameInput.Text = lc.SdmName;
            _lcSentSdmInput.Text = lc.SentToSdmAt;
            _lcClientRecNameInput.Text = lc.ClientRecipientName;
            _lcClientRecRoleInput.Text = lc.ClientRecipientRole;
            _lcClientRecEmailInput.Text = lc.ClientRecipientEmail;
            _lcSentClientInput.Text = lc.SentToClientAt;
            _lcDecisionDateInput.Text = lc.DecisionAt;
            _lcDecisionNotesInput.Text = lc.DecisionNotes;
        }
        finally
        {
            _updatingLifecycleFields = false;
        }
        RefreshOverviewLifecycleBar();
    }

    private void ReadLifecycleFromControls()
    {
        if (_updatingLifecycleFields) return;
        var lc = _project.Lifecycle;
        lc.Stage = Convert.ToString(_lcStageCombo.SelectedItem) ?? LifecycleStages.Estimating;
        lc.EstimationStartedAt = _lcEstStartInput.Text.Trim();
        lc.SdmName = _lcSdmNameInput.Text.Trim();
        lc.SentToSdmAt = _lcSentSdmInput.Text.Trim();
        lc.ClientRecipientName = _lcClientRecNameInput.Text.Trim();
        lc.ClientRecipientRole = _lcClientRecRoleInput.Text.Trim();
        lc.ClientRecipientEmail = _lcClientRecEmailInput.Text.Trim();
        lc.SentToClientAt = _lcSentClientInput.Text.Trim();
        lc.DecisionAt = _lcDecisionDateInput.Text.Trim();
        lc.DecisionNotes = _lcDecisionNotesInput.Text.Trim();
        RefreshOverviewLifecycleBar();
        SyncActiveProjectInPortfolio();
    }

    private void RefreshFunnelVisuals()
    {
        var funnel = NaturalSearchEngine.ComputeFunnel(_portfolioItems);
        _funnelKpiLabel.Text =
            $"Carteira: {funnel.TotalCount} orç. ({funnel.TotalHours.ToString("N1", PtBr)} h • {funnel.TotalValue.ToString("C2", PtBr)})   |   " +
            $"Com Cliente: {funnel.WaitingClientCount} ({funnel.WaitingClientValue.ToString("C2", PtBr)})   |   " +
            $"GO: {funnel.GoCount} ({funnel.GoValue.ToString("C2", PtBr)})   |   Conversão GO: {funnel.ConversionRatePercent.ToString("N1", PtBr)}%";
        _funnelBarsPanel.Invalidate();
    }

    private void PaintFunnelBars(object? sender, PaintEventArgs e)
    {
        var g = e.Graphics;
        g.Clear(Color.White);
        var funnel = NaturalSearchEngine.ComputeFunnel(_portfolioItems);
        var maxCount = Math.Max(1, funnel.Stages.Max(s => s.Count));
        var y = 10;
        var labelW = 165;
        var rightW = 240;
        var barMaxW = Math.Max(80, _funnelBarsPanel.Width - labelW - rightW - 24);
        using var fontBold = new Font("Segoe UI Semibold", 9F, FontStyle.Bold);
        using var fontReg = new Font("Segoe UI", 9F);
        using var trackBrush = new SolidBrush(SurfaceColor);

        foreach (var st in funnel.Stages)
        {
            TextRenderer.DrawText(g, st.Stage, fontBold, new Rectangle(8, y + 3, labelW, 24), DeepPurpleColor, TextFormatFlags.Left);
            g.FillRectangle(trackBrush, labelW + 8, y + 2, barMaxW, 22);
            if (st.Count > 0)
            {
                var fillW = Math.Max(14, (int)Math.Round((double)st.Count / maxCount * barMaxW));
                var color = st.Stage == LifecycleStages.Go
                    ? Color.FromArgb(22, 163, 74)
                    : (st.Stage == LifecycleStages.NoGo ? Color.FromArgb(220, 38, 38) : BrandColor);
                using var fillBrush = new SolidBrush(color);
                g.FillRectangle(fillBrush, labelW + 8, y + 2, fillW, 22);
            }
            var summary = $"{st.Count} orç. • {st.Hours.ToString("N1", PtBr)} h • {st.Value.ToString("C2", PtBr)}";
            TextRenderer.DrawText(g, summary, fontReg, new Rectangle(labelW + barMaxW + 16, y + 3, rightW, 24), InkColor, TextFormatFlags.Right);
            y += 34;
        }
    }

    private Control BuildNaturalSearchPage()
    {
        var group = CreateGroupBox("Consulta Inteligente em Linguagem Natural (Português)");
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, BackColor = Color.White };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 52));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));

        var askBar = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1 };
        askBar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        askBar.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 120));
        _nlqInput.Dock = DockStyle.Fill;
        _nlqInput.PlaceholderText = "Pergunte sobre funil, propostas enviadas, quem recebeu no cliente, SDM, requisitos ou tabela oficial de custos...";
        _nlqInput.Text = "Qual o resumo geral do funil de orçamentos?";
        _nlqInput.KeyDown += (_, e) =>
        {
            if (e.KeyCode == Keys.Enter)
            {
                e.SuppressKeyPress = true;
                RunNaturalQuery();
            }
        };
        askBar.Controls.Add(_nlqInput, 0, 0);
        askBar.Controls.Add(CreateToolbarButton("Perguntar", (_, _) => RunNaturalQuery(), primary: true), 1, 0);
        layout.Controls.Add(askBar, 0, 0);

        var chips = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        (string Label, string Query)[] suggestions =
        [
            ("Resumo do funil", "Qual o resumo geral do funil de orçamentos?"),
            ("Enviados ao cliente", "Quais orçamentos foram enviados ao cliente?"),
            ("Destinatários & SDM", "Quem recebeu a proposta no cliente e qual o SDM?"),
            ("Custos ARC/AD/PM", "Quais são os custos oficiais dos perfis Arquiteto, AD e PM?"),
            ("Maior requisito", "Qual requisito tem maior esforço neste orçamento?")
        ];
        foreach (var (lbl, qText) in suggestions)
        {
            var capturedQ = qText;
            chips.Controls.Add(CreateActionButton(lbl, (_, _) =>
            {
                _nlqInput.Text = capturedQ;
                RunNaturalQuery();
            }));
        }
        layout.Controls.Add(chips, 0, 1);

        _nlqAnswerLabel.Dock = DockStyle.Fill;
        _nlqAnswerLabel.BackColor = SurfaceColor;
        _nlqAnswerLabel.ForeColor = DeepPurpleColor;
        _nlqAnswerLabel.Font = new Font("Segoe UI Semibold", 9.5F);
        _nlqAnswerLabel.Padding = new Padding(10, 6, 10, 6);
        _nlqAnswerLabel.TextAlign = ContentAlignment.MiddleLeft;
        layout.Controls.Add(_nlqAnswerLabel, 0, 2);

        ConfigureGrid(_nlqResultsGrid, readOnly: true);
        _nlqResultsGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
        layout.Controls.Add(_nlqResultsGrid, 0, 3);
        group.Controls.Add(layout);
        return group;
    }

    private void RunNaturalQuery()
    {
        if (_nlqAnswerLabel.IsDisposed) return;
        var q = string.IsNullOrWhiteSpace(_nlqInput.Text) ? "Qual o resumo geral do funil de orçamentos?" : _nlqInput.Text.Trim();
        var ans = NaturalSearchEngine.Answer(q, _portfolioItems, _project);
        _nlqAnswerLabel.Text = ans.AnswerText;
        _nlqResultsGrid.Columns.Clear();
        _nlqResultsGrid.Rows.Clear();
        foreach (var hdr in ans.Headers)
            AddTextColumn(_nlqResultsGrid, hdr, hdr, 160, readOnly: true);
        foreach (var row in ans.Rows)
            _nlqResultsGrid.Rows.Add(row.Cast<object>().ToArray());
    }

    private void SetStatus(string message) => _statusLabel.Text = message;
}
