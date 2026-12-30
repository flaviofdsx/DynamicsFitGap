"use strict";

/**
 * Constantes oficiais Semantix AI & Microsoft Dynamics 365 / Power Platform
 * para o gerador modular do Canvas App 100% Nativo (atos_fitgapnativo_b8f42).
 */

const SCREEN_DEFINITIONS = [
    {
        index: 0,
        name: "ScrLogin",
        prefix: "s09",
        kind: "auth",
        title: "Acesso Individual",
        tabLabel: "Acesso Individual",
        shortTitle: "Acesso Individual",
        subtitle: "Autenticação individual, seleção rápida e governança multiperfil em Dynamics 365 & Power Platform",
        identityGuid: "1f52c39d-86e8-47cd-a4bf-189355d6a72c"
    },
    {
        index: 1,
        name: "ScrPortfolio",
        prefix: "s00",
        kind: "hub",
        hubKey: "portfolio",
        title: "Meus Orçamentos",
        tabLabel: "Meus Orçamentos",
        shortTitle: "Meus Orçamentos",
        subtitle: "Carteira executiva de orçamentos em Dynamics 365 & Power Platform",
        identityGuid: "e6c93a04-9d5f-4e34-9b27-8f0a6c4d1e93"
    },
    {
        index: 2,
        name: "ScrOverview",
        prefix: "s01",
        kind: "workspace",
        title: "Aprovação & Resumo Executivo",
        tabLabel: "Aprovação & Resumo Executivo",
        shortTitle: "4. Aprovação & Resumo Executivo",
        subtitle: "Cenários Otimista, Média e Pessimista, governança comercial e decisão Go/No-Go",
        identityGuid: "f7da4b15-0e60-4f45-ac38-901b7d5e2fa4"
    },
    {
        index: 3,
        name: "ScrFitGap",
        prefix: "s02",
        kind: "workspace",
        title: "Escopo & Fit-Gap",
        tabLabel: "Escopo & Fit-Gap",
        shortTitle: "1. Escopo & Fit-Gap",
        subtitle: "Mapeamento mestre-detalhe de Requisitos (RQs) e Itens Fit-Gap em Dynamics 365 & Power Platform",
        identityGuid: "a8eb5c26-1f71-4056-bd49-a12c8e6f30b5"
    },
    {
        index: 4,
        name: "ScrTeam",
        prefix: "s03",
        kind: "workspace",
        title: "Equipe & Premissas",
        tabLabel: "Equipe & Premissas",
        shortTitle: "2. Equipe & Premissas",
        subtitle: "Alocação de perfis profissionais ARC/AD/PM e horas ajustadas por requisito",
        identityGuid: "b9fc6d37-2082-4167-8e5a-b23d9f7041c6"
    },
    {
        index: 5,
        name: "ScrSettings",
        prefix: "s04",
        kind: "workspace",
        title: "Premissas & Catálogos",
        tabLabel: "Premissas & Catálogos",
        shortTitle: "2. Equipe & Premissas",
        subtitle: "Premissas financeiras, atividades derivadas, perfis ARC/AD/PM, matriz de complexidade e feriados",
        identityGuid: "ca0d7e48-3193-4278-9f6b-c34e008152d7"
    },
    {
        index: 6,
        name: "ScrProposals",
        prefix: "s05",
        kind: "workspace",
        title: "Textos da Proposta",
        tabLabel: "Textos da Proposta",
        shortTitle: "3. Cronograma & Proposta",
        subtitle: "Seções executivas da proposta comercial e técnica com exportação Word (.docx)",
        identityGuid: "db1e8f59-42a4-4389-a07c-d45f119263e8"
    },
    {
        index: 7,
        name: "ScrSchedule",
        prefix: "s06",
        kind: "workspace",
        title: "Cronograma Gantt",
        tabLabel: "Cronograma Gantt",
        shortTitle: "3. Cronograma & Proposta",
        subtitle: "Cronograma executivo e gráfico de Gantt por requisito e perfil profissional",
        identityGuid: "ec2f906a-53b5-449a-b18d-e56022a374f9"
    },
    {
        index: 8,
        name: "ScrLifecycle",
        prefix: "s07",
        kind: "hub",
        hubKey: "funnel",
        title: "Funil Executivo",
        tabLabel: "Funil Executivo",
        shortTitle: "Funil Executivo",
        subtitle: "Visão consolidada de conversão comercial, pipeline SDM/Cliente e propostas por etapa",
        identityGuid: "fd30a17b-64c6-45ab-829e-f67133b4850a"
    },
    {
        index: 9,
        name: "ScrNaturalSearch",
        prefix: "s08",
        kind: "hub",
        hubKey: "search",
        title: "Assistente IA / Busca",
        tabLabel: "Assistente IA / Busca",
        shortTitle: "Assistente IA / Busca",
        subtitle: "Consultas em linguagem natural sobre a carteira, destinatários, custos ARC/AD/PM e requisitos",
        identityGuid: "0e41b28c-75d7-46bc-93af-078244c5961b"
    },
    {
        index: 10,
        name: "ScrAdminUsers",
        prefix: "s10",
        kind: "hub",
        hubKey: "admin",
        title: "Administração & Parâmetros",
        tabLabel: "Administração & Parâmetros",
        shortTitle: "Administração & Parâmetros",
        subtitle: "Gestão de usuários multiperfil, parâmetros portáveis de ambiente e auditoria push",
        identityGuid: "2063d4ae-97f9-48de-b5c0-29a466e7b83d"
    },
    {
        index: 11,
        name: "ScrCapacityKpis",
        prefix: "s11",
        kind: "hub",
        hubKey: "capacity",
        title: "Capacity & KPIs",
        tabLabel: "Capacity & KPIs",
        shortTitle: "Capacity & KPIs",
        subtitle: "Calendário mensal de capacity do time, alocação nominal, férias e KPIs de analistas em Dynamics 365 & Power Platform",
        identityGuid: "3174e5bf-a80a-49ef-c6d1-3ab577f8494e"
    },
    {
        index: 12,
        name: "ScrDeliveryExec",
        prefix: "s12",
        kind: "hub",
        hubKey: "delivery",
        title: "Execução Pós-Go",
        tabLabel: "Execução Pós-Go",
        shortTitle: "Execução Pós-Go",
        subtitle: "Governança executiva pós-Go por requisito, time nominal alocado, riscos, decisões e plano de ação",
        identityGuid: "4285f6c0-b91b-4af0-d7e2-4bc688095a5f"
    }
];

const OFFICIAL_PROFILES = [
    { order: 1, code: "AD02", name: "Junior AD02", rate: 44.15 },
    { order: 2, code: "AD03", name: "Pleno AD03", rate: 65.32 },
    { order: 3, code: "AD04", name: "Senior AD04", rate: 115.68 },
    { order: 4, code: "AD05", name: "Especialista AD05", rate: 190.11 },
    { order: 5, code: "ARC05", name: "Arquiteto ARC05", rate: 175.57 },
    { order: 6, code: "ARC06", name: "Arquiteto ARC06", rate: 320.49 },
    { order: 7, code: "PM04", name: "Gerente de Projetos Senior PM04", rate: 127.79 },
    { order: 8, code: "PM05", name: "Gerente de Projetos Especialista PM05", rate: 190.11 },
    { order: 9, code: "PM06", name: "Gerente de Projetos Padrao PM06", rate: 271.08 }
];

// Exatamente as 11 opções oficiais de tecnologia Dynamics 365 & Power Platform
const PLATFORMS = [
    "Dynamics 365 Sales",
    "Dynamics 365 Customer Service",
    "Dynamics 365 Customer Insights / Marketing",
    "Dynamics 365 Field Service",
    "Power Apps (Model-Driven)",
    "Power Apps (Canvas)",
    "Power Automate",
    "Microsoft Dataverse",
    "Power Pages",
    "Power BI",
    "Copilot Studio"
];

const CATEGORIES = [
    "Recursos padrão",
    "Configuração",
    "Fluxo de trabalho",
    "Personalização",
    "Desenvolvimento",
    "Instalação / Manutenção",
    "Relatório"
];

const LIFECYCLE_STAGES = [
    "Em Estimativa",
    "Em Validação Técnica",
    "Em Revisão SDM",
    "Enviada ao Cliente",
    "Go",
    "No-Go"
];

const STAGE_FILTERS = [
    "Todas as etapas",
    ...LIFECYCLE_STAGES
];

const ACCESS_ROLES = [
    { Code: "ADMIN", Label: "Administrador" },
    { Code: "PM", Label: "Project Manager" },
    { Code: "ANALISTA", Label: "Analista de Estimativa" },
    { Code: "ARQUITETO", Label: "Validador Técnico (ARC/AD05)" },
    { Code: "SDM", Label: "Service Delivery Manager" }
];

const NATIONAL_HOLIDAYS_SEED = [
    { DateIso: "2026-01-01", Name: "Confraternização Universal" },
    { DateIso: "2026-04-21", Name: "Tiradentes" },
    { DateIso: "2026-05-01", Name: "Dia do Trabalho" },
    { DateIso: "2026-09-07", Name: "Independência do Brasil" },
    { DateIso: "2026-10-12", Name: "Nossa Senhora Aparecida" },
    { DateIso: "2026-11-02", Name: "Finados" },
    { DateIso: "2026-11-15", Name: "Proclamação da República" },
    { DateIso: "2026-11-20", Name: "Dia da Consciência Negra" },
    { DateIso: "2026-12-25", Name: "Natal" },
    { DateIso: "2027-01-01", Name: "Confraternização Universal" },
    { DateIso: "2027-04-21", Name: "Tiradentes" },
    { DateIso: "2027-05-01", Name: "Dia do Trabalho" },
    { DateIso: "2027-09-07", Name: "Independência do Brasil" },
    { DateIso: "2027-10-12", Name: "Nossa Senhora Aparecida" },
    { DateIso: "2027-11-02", Name: "Finados" },
    { DateIso: "2027-11-15", Name: "Proclamação da República" },
    { DateIso: "2027-11-20", Name: "Dia da Consciência Negra" },
    { DateIso: "2027-12-25", Name: "Natal" }
];

const DEFAULT_ACTIVITIES = [
    { order: 1, name: "Análise", coeff: 0.35, defaultRate: 115.68, defaultProfile: "Senior AD04", kind: "DERIVED" },
    { order: 2, name: "Funcional", coeff: 0.00, defaultRate: 115.68, defaultProfile: "Senior AD04", kind: "FUNC" },
    { order: 3, name: "Arquitetura", coeff: 0.20, defaultRate: 320.49, defaultProfile: "Arquiteto ARC06", kind: "DERIVED" },
    { order: 4, name: "Desenvolvimento", coeff: 0.00, defaultRate: 65.32, defaultProfile: "Pleno AD03", kind: "DEV" },
    { order: 5, name: "Testes", coeff: 0.20, defaultRate: 65.32, defaultProfile: "Pleno AD03", kind: "DERIVED" },
    { order: 6, name: "Homologação", coeff: 0.30, defaultRate: 115.68, defaultProfile: "Senior AD04", kind: "DERIVED" },
    { order: 7, name: "Documentação", coeff: 0.20, defaultRate: 65.32, defaultProfile: "Pleno AD03", kind: "DERIVED" },
    { order: 8, name: "Gerenciamento do projeto", coeff: 0.20, defaultRate: 127.79, defaultProfile: "Gerente de Projetos Senior PM04", kind: "DERIVED" },
    { order: 9, name: "Instalação", coeff: 0.00, defaultRate: 65.32, defaultProfile: "Pleno AD03", kind: "INST" }
];

const DEFAULT_COMPLEXITY_RATES = [
    { category: "Recursos padrão", complexity: "Simples", opt: 1, pess: 2 },
    { category: "Recursos padrão", complexity: "Média", opt: 3, pess: 6 },
    { category: "Recursos padrão", complexity: "Complexa", opt: 8, pess: 12 },
    { category: "Configuração", complexity: "Muito Simples", opt: 1, pess: 2 },
    { category: "Configuração", complexity: "Simples", opt: 2, pess: 4 },
    { category: "Configuração", complexity: "Média", opt: 4, pess: 8 },
    { category: "Configuração", complexity: "Complexa", opt: 8, pess: 12 },
    { category: "Configuração", complexity: "Muito Complexa", opt: 16, pess: 24 },
    { category: "Fluxo de trabalho", complexity: "Muito Simples", opt: 1, pess: 2 },
    { category: "Fluxo de trabalho", complexity: "Simples", opt: 2, pess: 4 },
    { category: "Fluxo de trabalho", complexity: "Média", opt: 4, pess: 8 },
    { category: "Fluxo de trabalho", complexity: "Complexa", opt: 8, pess: 12 },
    { category: "Fluxo de trabalho", complexity: "Muito Complexa", opt: 16, pess: 24 },
    { category: "Personalização", complexity: "Muito Simples", opt: 1, pess: 2 },
    { category: "Personalização", complexity: "Simples", opt: 4, pess: 8 },
    { category: "Personalização", complexity: "Média", opt: 8, pess: 12 },
    { category: "Personalização", complexity: "Complexa", opt: 16, pess: 24 },
    { category: "Personalização", complexity: "Muito Complexa", opt: 24, pess: 36 },
    { category: "Desenvolvimento", complexity: "Muito Simples", opt: 2, pess: 4 },
    { category: "Desenvolvimento", complexity: "Simples", opt: 4, pess: 8 },
    { category: "Desenvolvimento", complexity: "Média Baixa", opt: 6, pess: 12 },
    { category: "Desenvolvimento", complexity: "Média", opt: 8, pess: 16 },
    { category: "Desenvolvimento", complexity: "Complexa", opt: 16, pess: 24 },
    { category: "Desenvolvimento", complexity: "Muito Complexa", opt: 24, pess: 40 },
    { category: "Desenvolvimento", complexity: "Extremamente Complexa", opt: 40, pess: 80 },
    { category: "Instalação / Manutenção", complexity: "Simples", opt: 4, pess: 8 },
    { category: "Instalação / Manutenção", complexity: "Média", opt: 8, pess: 16 },
    { category: "Instalação / Manutenção", complexity: "Complexa", opt: 16, pess: 32 },
    { category: "Relatório", complexity: "Simples", opt: 4, pess: 8 },
    { category: "Relatório", complexity: "Média", opt: 8, pess: 16 },
    { category: "Relatório", complexity: "Complexa", opt: 16, pess: 24 },
    { category: "Relatório", complexity: "Muito Complexa", opt: 24, pess: 40 },
    { category: "Relatório", complexity: "Extremamente Complexa", opt: 40, pess: 80 }
];

const ACCELERATOR_TEMPLATES = [
    {
        packId: "ALM_SEC",
        packTitle: "Setup de Ambientes, Segurança & ALM",
        packSummary: "Provisionamento DEV/QA/PROD, papéis de acesso, unidades de negócio e esteira de publicação.",
        reqTitle: "Setup de Ambientes, Segurança Corporativa e Governança ALM",
        items: [
            { title: "Provisionamento e parametrização dos ambientes de desenvolvimento, homologação e produção", platform: "Power Apps (Model-Driven)", category: "Instalação / Manutenção", complexity: "Média" },
            { title: "Configuração de unidades de negócio, equipes e direitos de acesso por perfil funcional", platform: "Power Apps (Model-Driven)", category: "Configuração", complexity: "Complexa" },
            { title: "Automação de variáveis de ambiente, conexões e pacotes de implantação entre ambientes", platform: "Power Automate", category: "Fluxo de trabalho", complexity: "Média" }
        ]
    },
    {
        packId: "SALES_CORE",
        packTitle: "Gestão Comercial & Funil Dynamics 365 Sales",
        packSummary: "Leads, oportunidades, cotações, alçadas de desconto e régua comercial automatizada.",
        reqTitle: "Gestão do Ciclo Comercial, Oportunidades e Alçadas de Cotação",
        items: [
            { title: "Modelagem do processo guiado (BPF) de qualificação de clientes potenciais e oportunidades", platform: "Dynamics 365 Sales", category: "Personalização", complexity: "Média" },
            { title: "Fluxo automatizado de aprovação multinível de descontos e condições especiais em cotações", platform: "Power Automate", category: "Fluxo de trabalho", complexity: "Complexa" },
            { title: "Validação síncrona de regras comerciais, documentos fiscais e completude cadastral", platform: "Dynamics 365 Sales", category: "Desenvolvimento", complexity: "Complexa" }
        ]
    },
    {
        packId: "CS_COPILOT",
        packTitle: "Atendimento Omnichannel, SLA & Copilot",
        packSummary: "Filas de atendimento, controle de SLA de ocorrências, base de conhecimento e assistente IA.",
        reqTitle: "Central de Atendimento, Controle de SLA e Assistente Copilot",
        items: [
            { title: "Roteamento de filas, calendários de atendimento e gatilhos de SLA de primeira resposta e solução", platform: "Dynamics 365 Customer Service", category: "Configuração", complexity: "Complexa" },
            { title: "Formulário unificado do agente com linha do tempo consolidada e artigos de conhecimento", platform: "Dynamics 365 Customer Service", category: "Personalização", complexity: "Média" },
            { title: "Tópicos conversacionais de triagem automática e consulta de protocolo com IA generativa", platform: "Copilot Studio", category: "Configuração", complexity: "Complexa" }
        ]
    },
    {
        packId: "PORTAL_PAGES",
        packTitle: "Portal Externo & Autoatendimento Power Pages",
        packSummary: "Autenticação externa, abertura/consulta de solicitações e upload seguro de anexos.",
        reqTitle: "Portal Web de Autoatendimento para Clientes e Parceiros",
        items: [
            { title: "Configuração de autenticação externa, perfis web e permissões de tabela por organização cliente", platform: "Power Pages", category: "Configuração", complexity: "Complexa" },
            { title: "Formulários multipassos e listas filtradas para abertura e acompanhamento de solicitações", platform: "Power Pages", category: "Personalização", complexity: "Complexa" },
            { title: "Notificações transacionais automáticas por e-mail a cada mudança de status do atendimento", platform: "Power Automate", category: "Fluxo de trabalho", complexity: "Simples" }
        ]
    },
    {
        packId: "BI_EXEC",
        packTitle: "Painel Executivo & Analytics Power BI",
        packSummary: "Indicadores executivos embarcados, metas, conversão e visão consolidada por diretoria.",
        reqTitle: "Painéis Analíticos Executivos e Monitoramento de KPIs",
        items: [
            { title: "Painel executivo de performance, conversão, volume e cumprimento de metas com filtros dinâmicos", platform: "Power BI", category: "Relatório", complexity: "Complexa" },
            { title: "Incorporação contextual dos indicadores diretamente nos formulários e painéis operacionais", platform: "Power Apps (Model-Driven)", category: "Configuração", complexity: "Simples" }
        ]
    }
];

const SEMANTIX_LOGO_SVG =
    "<svg width='100' height='94' viewBox='0 0 100 94' fill='none' xmlns='http://www.w3.org/2000/svg'>" +
    "<polygon points='22,8 78,8 96,34 50,90 4,34' stroke='#7FF0FF' stroke-width='5' fill='none'/>" +
    "<line x1='22' y1='8' x2='36' y2='34' stroke='#ffffff' stroke-width='3.5'/>" +
    "<line x1='78' y1='8' x2='64' y2='34' stroke='#ffffff' stroke-width='3.5'/>" +
    "<line x1='4' y1='34' x2='96' y2='34' stroke='#7FF0FF' stroke-width='3.5'/>" +
    "<line x1='36' y1='34' x2='50' y2='90' stroke='#ffffff' stroke-width='3.5'/>" +
    "<line x1='64' y1='34' x2='50' y2='90' stroke='#ffffff' stroke-width='3.5'/>" +
    "<line x1='50' y1='8' x2='36' y2='34' stroke='#7FF0FF' stroke-width='3'/>" +
    "<line x1='50' y1='8' x2='64' y2='34' stroke='#7FF0FF' stroke-width='3'/>" +
    "</svg>";

const SEMANTIX_LOADING_ORBIT_SVG =
    "<svg width='72' height='72' viewBox='0 0 72 72' fill='none' xmlns='http://www.w3.org/2000/svg'>" +
    "<circle cx='36' cy='36' r='31' stroke='#5A179A' stroke-opacity='0.45' stroke-width='2.5'/>" +
    "<g><circle cx='36' cy='36' r='31' stroke='#7FF0FF' stroke-width='3' stroke-linecap='round' stroke-dasharray='48 148'/>" +
    "<animateTransform attributeName='transform' type='rotate' from='0 36 36' to='360 36 36' dur='1.3s' repeatCount='indefinite'/></g>" +
    "<g><circle cx='36' cy='36' r='23' stroke='#7F35FD' stroke-width='2.5' stroke-linecap='round' stroke-dasharray='32 112'/>" +
    "<animateTransform attributeName='transform' type='rotate' from='360 36 36' to='0 36 36' dur='2.1s' repeatCount='indefinite'/></g>" +
    "<g><polygon points='25,22 47,22 54,32 36,52 18,32' stroke='#7FF0FF' stroke-width='2.2' fill='#7F35FD' fill-opacity='0.28'/>" +
    "<line x1='18' y1='32' x2='54' y2='32' stroke='#7FF0FF' stroke-width='1.5'/>" +
    "<line x1='25' y1='22' x2='31' y2='32' stroke='#FFFFFF' stroke-opacity='0.8' stroke-width='1.2'/>" +
    "<line x1='47' y1='22' x2='41' y2='32' stroke='#FFFFFF' stroke-opacity='0.8' stroke-width='1.2'/>" +
    "<animate attributeName='opacity' values='0.65;1;0.65' dur='1.4s' repeatCount='indefinite'/></g>" +
    "</svg>";

const SEMANTIX_SUCCESS_CHECK_SVG =
    "<svg width='72' height='72' viewBox='0 0 72 72' fill='none' xmlns='http://www.w3.org/2000/svg'>" +
    "<circle cx='36' cy='36' r='29' fill='#34D399' fill-opacity='0.18' stroke='#34D399' stroke-width='3'/>" +
    "<circle cx='36' cy='36' r='23' stroke='#7FF0FF' stroke-opacity='0.45' stroke-width='1.5'/>" +
    "<path d='M22 37 L32 47 L51 26' stroke='#7FF0FF' stroke-width='4.5' stroke-linecap='round' stroke-linejoin='round'>" +
    "<animate attributeName='opacity' values='0.5;1' dur='0.25s' fill='freeze'/></path>" +
    "</svg>";

const SEMANTIX_SHIMMER_BAR_SVG =
    "<svg width='320' height='6' viewBox='0 0 320 6' fill='none' xmlns='http://www.w3.org/2000/svg'>" +
    "<defs><linearGradient id='sg' x1='0' y1='0' x2='1' y2='0'>" +
    "<stop offset='0%' stop-color='#7F35FD' stop-opacity='0'/>" +
    "<stop offset='50%' stop-color='#7FF0FF' stop-opacity='1'/>" +
    "<stop offset='100%' stop-color='#7F35FD' stop-opacity='0'/>" +
    "</linearGradient></defs>" +
    "<rect x='0' y='0' width='320' height='6' rx='3' fill='#12042A'/>" +
    "<rect x='-140' y='0' width='140' height='6' rx='3' fill='url(#sg)'>" +
    "<animate attributeName='x' from='-140' to='320' dur='1.2s' repeatCount='indefinite'/></rect>" +
    "</svg>";

const DOCX_EXPORT_BRIDGE_URL = "https://labce.crm2.dynamics.com/WebResources/atos_DocxExportBridge.html";
const ADO_SYNC_BRIDGE_URL = "https://labce.crm2.dynamics.com/WebResources/atos_AzureDevOpsBridge.html";
const STUDIO_DOCX_EXPORT_URL = DOCX_EXPORT_BRIDGE_URL;
const BLANK_GUID_FX = 'If(false, GUID("00000000-0000-0000-0000-000000000000"), Blank())';
const BLANK_NUMBER_FX = "If(false, 0, Blank())";
const BLANK_DATE_FX = "If(false, Today(), Blank())";

function fxAdoBridgeUrlExpr() {
    return `If(!IsBlank(Trim(varParamEnvBaseUrl)), Substitute(If(EndsWith(Trim(varParamEnvBaseUrl), "/"), Left(Trim(varParamEnvBaseUrl), Len(Trim(varParamEnvBaseUrl)) - 1), Trim(varParamEnvBaseUrl)), " ", "") & "/WebResources/atos_AzureDevOpsBridge.html", "${ADO_SYNC_BRIDGE_URL}")`;
}

function fxBridgeUrlExpr() {
    return `If(!IsBlank(Trim(varParamEnvBaseUrl)), Substitute(If(EndsWith(Trim(varParamEnvBaseUrl), "/"), Left(Trim(varParamEnvBaseUrl), Len(Trim(varParamEnvBaseUrl)) - 1), Trim(varParamEnvBaseUrl)), " ", "") & "/WebResources/atos_DocxExportBridge.html", "${DOCX_EXPORT_BRIDGE_URL}")`;
}

function fxCanEditActiveProjectExpr() {
    return `If(Coalesce(varStage, "Em Estimativa") = "No-Go", Coalesce(varAuthIsAdmin, false), Coalesce(varStage, "Em Estimativa") = "Go", (Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false)), (Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsArchitect, false) || Coalesce(varAuthIsSdm, false) || (Coalesce(varAuthIsAnalyst, true) && Coalesce(varStage, "Em Estimativa") = "Em Estimativa")))`;
}

function fxCanEditPostGoExpr() {
    return `(Coalesce(varAuthIsAdmin, false) || Coalesce(varAuthIsPm, false) || Coalesce(varAuthIsStrictArchitect, false))`;
}

/**
 * Formata uma propriedade Power Fx em YAML (.fx.yaml v0.30).
 * Sempre que a fórmula tiver múltiplas linhas ou contiver '#', emite bloco escalar '|-'
 * para evitar que o parser YAML trate '#' como comentário.
 */
function yamlProp(propName, formulaWithoutEquals, indentSpaces) {
    const pad = " ".repeat(indentSpaces);
    const bodyPad = " ".repeat(indentSpaces + 4);
    const clean = String(formulaWithoutEquals).trim();
    if (clean.includes("\n") || clean.includes("#")) {
        const lines = clean.split(/\r?\n/);
        const formatted = lines.map((ln, idx) => (idx === 0 ? `${bodyPad}=${ln}` : `${bodyPad}${ln}`)).join("\n");
        return `${pad}${propName}: |-\n${formatted}`;
    }
    return `${pad}${propName}: =${clean}`;
}

function indentLines(text, spaces) {
    const pad = " ".repeat(spaces);
    return String(text)
        .split(/\r?\n/)
        .map((line) => (line.trim().length > 0 ? pad + line : ""))
        .join("\n");
}

module.exports = {
    SCREEN_DEFINITIONS,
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
    SEMANTIX_LOGO_SVG,
    SEMANTIX_LOADING_ORBIT_SVG,
    SEMANTIX_SUCCESS_CHECK_SVG,
    SEMANTIX_SHIMMER_BAR_SVG,
    DOCX_EXPORT_BRIDGE_URL,
    ADO_SYNC_BRIDGE_URL,
    STUDIO_DOCX_EXPORT_URL,
    BLANK_GUID_FX,
    BLANK_NUMBER_FX,
    BLANK_DATE_FX,
    fxBridgeUrlExpr,
    fxAdoBridgeUrlExpr,
    fxCanEditActiveProjectExpr,
    fxCanEditPostGoExpr,
    yamlProp,
    indentLines
};
