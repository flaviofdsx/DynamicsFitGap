const fs = require('fs');
const path = require('path');

const imageDir = path.join('e:', 'AGravity', 'DynamicsFitGap', 'docs', 'images', 'v50');
const outDir = path.join('e:', 'AGravity', 'DynamicsFitGap', 'docs', 'apresentacoes');
const outFile = path.join(outDir, 'Guia-Operacional-Semantix-Estimatix-v5.0.html');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const imageNames = [
  '01-login-acesso-multiperfil.png',
  '02-carteira-orcamentos-hub.png',
  '03-central-push-aprovacao-rapida.png',
  '04-escopo-fitgap-rq-cascata.png',
  '05-equipe-premissas-alocacao.png',
  '06-cronograma-gantt-propostas-docx.png',
  '07-aprovacao-governanca-go-wbs.png',
  '08-funil-executivo-assistente-ia.png',
  '09-capacity-mensal-timesheet-wbs.png',
  '10-kpis-analistas-produtividade.png',
  '11-execucao-pos-go-andamento-rq.png',
  '12-integracao-azure-devops-boards.png'
];

function ensureImageExists(filePath) {
    if (!fs.existsSync(filePath)) {
        console.log(`Warning: Image not found at ${filePath}. Creating a dummy 1x1 PNG.`);
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const dummyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
        fs.writeFileSync(filePath, dummyPng);
    }
}

const base64Images = {};
imageNames.forEach(name => {
  const filePath = path.join(imageDir, name);
  ensureImageExists(filePath);
  const buf = fs.readFileSync(filePath);
  base64Images[name] = "data:image/png;base64," + buf.toString("base64");
});

const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Semantix | Estimatix v5.0 - Guia Operacional Interativo</title>
<style>
/* Reset & Base */
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #FBFAFD; color: #1E0942; line-height: 1.6; }
h1, h2, h3, h4 { margin-top: 0; }
button { cursor: pointer; border: none; font-family: inherit; }

/* Colors: Semantix AI Design System */
:root {
  --primary-dark: #12042A;
  --secondary-dark: #1E0942;
  --purple: #5A179A;
  --purple-light: #7F35FD;
  --cyan: #7FF0FF;
  --bg-light: #FBFAFD;
  --text-main: #1E0942;
  --text-muted: #555;
  --white: #fff;
}

body.dark-mode {
  --bg-light: #12042A;
  --text-main: #FBFAFD;
  --text-muted: #bbb;
  --white: #1E0942;
  background-color: var(--bg-light);
  color: var(--text-main);
}

/* Header & Nav */
header { background: var(--secondary-dark); color: var(--white); padding: 1rem 2rem; position: sticky; top: 0; z-index: 100; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
.header-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
.header-top h1 { margin: 0; font-size: 1.5rem; color: var(--cyan); }
.controls { display: flex; gap: 1rem; align-items: center; }
.search-input { padding: 0.5rem; border-radius: 4px; border: 1px solid var(--purple-light); width: 300px; background: rgba(255,255,255,0.1); color: var(--white); }
.search-input::placeholder { color: #ccc; }
.theme-toggle { padding: 0.5rem 1rem; background: var(--purple-light); color: var(--white); border-radius: 4px; font-weight: bold; }

.role-selector { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.role-pill { padding: 0.5rem 1rem; border-radius: 20px; background: rgba(255,255,255,0.1); color: var(--white); border: 1px solid transparent; transition: all 0.2s; }
.role-pill.active { background: var(--cyan); color: var(--primary-dark); font-weight: bold; }
.role-pill:hover:not(.active) { background: rgba(255,255,255,0.2); }

/* Banner */
.role-banner { background: var(--purple); color: var(--white); padding: 1rem 2rem; text-align: center; border-bottom: 3px solid var(--cyan); display: none; }
.role-banner.active { display: block; }
.role-banner p { margin: 0; font-size: 1.1rem; }

/* Main Content */
.container { max-width: 1400px; margin: 0 auto; padding: 2rem; display: grid; grid-template-columns: 300px 1fr; gap: 2rem; }

/* Sidebar Navigation */
.step-nav { background: var(--white); padding: 1rem; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); height: fit-content; position: sticky; top: 150px; border: 1px solid #eee; }
.dark-mode .step-nav { border-color: #333; }
.step-item { padding: 0.75rem 1rem; margin-bottom: 0.5rem; border-radius: 4px; cursor: pointer; transition: all 0.2s; border-left: 3px solid transparent; }
.step-item:hover { background: rgba(90, 23, 154, 0.05); }
.dark-mode .step-item:hover { background: rgba(127, 240, 255, 0.1); }
.step-item.active { background: rgba(90, 23, 154, 0.1); border-left-color: var(--purple-light); font-weight: bold; color: var(--purple); }
.dark-mode .step-item.active { background: rgba(127, 240, 255, 0.15); border-left-color: var(--cyan); color: var(--cyan); }
.step-item[style*="display: none"] { display: none !important; }

/* Walkthrough Area */
.walkthrough-area { background: var(--white); padding: 2rem; border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); border: 1px solid #eee; }
.dark-mode .walkthrough-area { border-color: #333; }
.step-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
.step-header h2 { color: var(--purple); margin: 0; }
.dark-mode .step-header h2 { color: var(--cyan); }
.nav-buttons button { padding: 0.5rem 1rem; background: var(--purple-light); color: var(--white); border-radius: 4px; margin-left: 0.5rem; }
.nav-buttons button:disabled { opacity: 0.5; cursor: not-allowed; }

/* Image Container & Hotspots */
.image-wrapper { position: relative; width: 100%; border: 1px solid #ddd; border-radius: 8px; overflow: hidden; background: #000; }
.app-screenshot { width: 100%; display: block; object-fit: contain; }
.hotspot { position: absolute; width: 24px; height: 24px; background: var(--cyan); color: var(--primary-dark); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; cursor: pointer; transform: translate(-50%, -50%); box-shadow: 0 0 0 4px rgba(127, 240, 255, 0.4); transition: transform 0.2s; z-index: 10; }
.hotspot:hover, .hotspot.active { transform: translate(-50%, -50%) scale(1.2); background: var(--white); box-shadow: 0 0 0 4px var(--cyan); }

/* Details Panel */
.details-panel { margin-top: 1.5rem; display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem; }
.detail-card { background: #f9f9f9; padding: 1rem; border-radius: 6px; border-left: 4px solid var(--purple-light); cursor: pointer; transition: background 0.2s; }
.dark-mode .detail-card { background: #222; }
.detail-card:hover, .detail-card.active { background: rgba(90, 23, 154, 0.05); border-left-color: var(--cyan); }
.dark-mode .detail-card:hover, .dark-mode .detail-card.active { background: rgba(127, 240, 255, 0.1); }
.detail-card h4 { margin: 0 0 0.5rem 0; color: var(--text-main); display: flex; align-items: center; gap: 0.5rem; }
.detail-card p { margin: 0; font-size: 0.9rem; color: var(--text-muted); }

/* Fullbox */
.lightbox { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.9); z-index: 1000; display: none; align-items: center; justify-content: center; padding: 2rem; }
.lightbox.active { display: flex; }
.lightbox img { max-width: 100%; max-height: 100%; object-fit: contain; }
.close-lightbox { position: absolute; top: 1rem; right: 2rem; color: white; font-size: 2rem; cursor: pointer; background: none; border: none; }
.zoom-btn { display: block; width: 100%; margin-top: 1rem; padding: 0.75rem; background: var(--secondary-dark); color: var(--white); text-align: center; border-radius: 4px; font-weight: bold; }
.zoom-btn:hover { background: var(--primary-dark); }

/* Workflow Simulator */
.workflow-section { margin-top: 3rem; padding: 2rem; background: var(--white); border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); border: 1px solid #eee; }
.dark-mode .workflow-section { border-color: #333; }
.workflow-section h2 { color: var(--purple); }
.dark-mode .workflow-section h2 { color: var(--cyan); }
.stages-bar { display: flex; justify-content: space-between; position: relative; margin-bottom: 2rem; }
.stages-bar::before { content: ''; position: absolute; top: 50%; left: 0; right: 0; height: 4px; background: #eee; z-index: 1; transform: translateY(-50%); }
.dark-mode .stages-bar::before { background: #444; }
.stage { position: relative; z-index: 2; background: var(--white); border: 2px solid var(--purple-light); padding: 0.5rem 1rem; border-radius: 20px; font-weight: bold; cursor: pointer; color: var(--text-main); }
.dark-mode .stage { background: var(--secondary-dark); border-color: var(--cyan); }
.stage.active { background: var(--purple-light); color: var(--white); }
.dark-mode .stage.active { background: var(--cyan); color: var(--primary-dark); }
.workflow-details { background: #f4f4f4; padding: 1.5rem; border-radius: 6px; }
.dark-mode .workflow-details { background: #222; }

/* FAQ */
.faq-section { margin-top: 3rem; padding: 2rem; background: var(--white); border-radius: 8px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); border: 1px solid #eee; margin-bottom: 3rem;}
.dark-mode .faq-section { border-color: #333; }
.faq-item { margin-bottom: 1rem; border: 1px solid #ddd; border-radius: 4px; }
.dark-mode .faq-item { border-color: #444; }
.faq-question { padding: 1rem; background: #f9f9f9; cursor: pointer; font-weight: bold; display: flex; justify-content: space-between; color: var(--text-main); }
.dark-mode .faq-question { background: #1a1a1a; }
.faq-answer { padding: 1rem; display: none; color: var(--text-muted); border-top: 1px solid #ddd; }
.dark-mode .faq-answer { border-top-color: #444; }
.faq-item.active .faq-answer { display: block; }
</style>
</head>
<body>

<script>
// IMAGES INJECTED HERE
const SCREENS = ${JSON.stringify(base64Images)};

const STEPS = [
  {
    id: 1, title: "1. Acesso Individual & Perfis Cumulativos (RBAC)", img: "01-login-acesso-multiperfil.png", roles: ["Todos", "Administrador"],
    hotspots: [
      { id: '1a', x: 50, y: 30, title: "Login Único", desc: "Acesso via SSO corporativo. O sistema reconhece automaticamente seu email." },
      { id: '1b', x: 50, y: 60, title: "Múltiplos Perfis", desc: "Se você tem mais de um perfil (ex: PM e Analista), ambos se acumulam no acesso." },
      { id: '1c', x: 80, y: 15, title: "Status do Sistema", desc: "Indicador visual de conectividade." }
    ]
  },
  {
    id: 2, title: "2. Carteira de Orçamentos, SLA & Modo Reunião", img: "02-carteira-orcamentos-hub.png", roles: ["Todos", "PM", "SDM"],
    hotspots: [
      { id: '2a', x: 20, y: 25, title: "Filtro de Carteira", desc: "Busque rapidamente por cliente, ID ou status do orçamento." },
      { id: '2b', x: 60, y: 50, title: "Relógio SLA", desc: "Contagem diária útil (8h/dia) para evitar atrasos na resposta." },
      { id: '2c', x: 90, y: 10, title: "Modo Reunião", desc: "Oculta valores financeiros para apresentação segura ao cliente." }
    ]
  },
  {
    id: 3, title: "3. Central Push Bipartida: Aprovação & Avisos", img: "03-central-push-aprovacao-rapida.png", roles: ["PM", "Especialista", "SDM", "Analista de Estimativa"],
    hotspots: [
      { id: '3a', x: 15, y: 20, title: "Push Acionável", desc: "Aprovações e devoluções que exigem um clique de decisão." },
      { id: '3b', x: 15, y: 60, title: "Push Informativo", desc: "Avisos de andamento apenas para ciência." },
      { id: '3c', x: 70, y: 40, title: "Aprovação em 1 Clique", desc: "Aprove direto da notificação, sem abrir detalhes se não precisar." }
    ]
  },
  {
    id: 4, title: "4. Engenharia de Escopo Fit-Gap (RQ Cascata)", img: "04-escopo-fitgap-rq-cascata.png", roles: ["Analista de Estimativa", "Especialista"],
    hotspots: [
      { id: '4a', x: 30, y: 30, title: "Estrutura Analítica", desc: "Cadastramento de épicos e Requisitos (RQ-1, RQ-1.1)." },
      { id: '4b', x: 60, y: 30, title: "Reordenação Drag & Drop", desc: "Mova requisitos em cascata ajustando pais e filhos instantaneamente." },
      { id: '4c', x: 80, y: 50, title: "Complexidade", desc: "Atribuição de esforço baseado na matriz Fit-Gap (O/M/P)." }
    ]
  },
  {
    id: 5, title: "5. Alocação de Equipe & Premissas", img: "05-equipe-premissas-alocacao.png", roles: ["Analista de Estimativa", "Especialista"],
    hotspots: [
      { id: '5a', x: 40, y: 40, title: "Alocação por Perfil", desc: "Defina horas de Arquitetos, Desenvolvedores, QA por pacote." },
      { id: '5b', x: 70, y: 60, title: "Premissas Automáticas", desc: "O sistema sugere premissas padrão de acordo com os perfis alocados." },
      { id: '5c', x: 85, y: 20, title: "Resumo de Esforço", desc: "Totalização em tempo real das horas imputadas." }
    ]
  },
  {
    id: 6, title: "6. Cronograma Gantt Automático & Exportações", img: "06-cronograma-gantt-propostas-docx.png", roles: ["PM", "Analista de Estimativa", "SDM"],
    hotspots: [
      { id: '6a', x: 50, y: 40, title: "Visão Gantt", desc: "Geração automática do cronograma com base nas estimativas." },
      { id: '6b', x: 80, y: 15, title: "Exportar Word (.docx)", desc: "Gera a Proposta Técnica Oficial padronizada em 1 clique." },
      { id: '6c', x: 90, y: 15, title: "Exportar Excel (.xlsx)", desc: "Planilha detalhada de custos e horas para revisão financeira." }
    ]
  },
  {
    id: 7, title: "7. Esteira, Anexos, Código WBS & Go", img: "07-aprovacao-governanca-go-wbs.png", roles: ["PM", "SDM", "Administrador"],
    hotspots: [
      { id: '7a', x: 30, y: 20, title: "Etapas de Governança", desc: "Acompanhe as 6 etapas de fluxo comercial da oportunidade." },
      { id: '7b', x: 50, y: 60, title: "Repositório de Anexos", desc: "Anexe RFPs, POs e evidências essenciais para auditoria." },
      { id: '7c', x: 80, y: 40, title: "Botão GO & WBS", desc: "Aprovação final que congela a V1 e gera o Código WBS oficial." }
    ]
  },
  {
    id: 8, title: "8. Funil Executivo & Assistente IA", img: "08-funil-executivo-assistente-ia.png", roles: ["SDM", "PM"],
    hotspots: [
      { id: '8a', x: 30, y: 40, title: "Visão de Funil", desc: "Dashboard de conversão de propostas enviadas vs ganhas." },
      { id: '8b', x: 70, y: 70, title: "Chatbot IA", desc: "Consulte KPIs e dados dos orçamentos usando linguagem natural." },
      { id: '8c', x: 85, y: 20, title: "Indicadores Globais", desc: "Resumo financeiro e volumétrico do trimestre." }
    ]
  },
  {
    id: 9, title: "9. Capacity Mensal, Férias & Timesheet", img: "09-capacity-mensal-timesheet-wbs.png", roles: ["PM", "SDM"],
    hotspots: [
      { id: '9a', x: 40, y: 30, title: "Grade de Capacity", desc: "Visão semanal da ocupação projetada da equipe alocada." },
      { id: '9b', x: 60, y: 30, title: "Afastamentos", desc: "Visualização de férias e feriados impactando o capacity." },
      { id: '9c', x: 80, y: 15, title: "Exportar Timesheet", desc: "Gera template base para apontamento de horas com WBS vinculada." }
    ]
  },
  {
    id: 10, title: "10. KPIs Produtividade: First-Time-Right", img: "10-kpis-analistas-produtividade.png", roles: ["SDM", "Administrador"],
    hotspots: [
      { id: '10a', x: 30, y: 50, title: "Taxa First-Time-Right", desc: "Mede o % de orçamentos aprovados sem devolução técnica." },
      { id: '10b', x: 60, y: 50, title: "SLA Médio", desc: "Tempo de resposta de cada analista na fila." },
      { id: '10c', x: 85, y: 20, title: "Ranking", desc: "Volume de orçamentos tratados no período." }
    ]
  },
  {
    id: 11, title: "11. Execução Pós-Go: Avanço Físico", img: "11-execucao-pos-go-andamento-rq.png", roles: ["PM", "Especialista"],
    hotspots: [
      { id: '11a', x: 40, y: 40, title: "Acompanhamento por RQ", desc: "Registro de % de conclusão para cada requisito aprovado." },
      { id: '11b', x: 70, y: 20, title: "Escopo Congelado", desc: "Após o GO, o escopo V1 fica travado; mudanças geram nova versão." },
      { id: '11c', x: 80, y: 60, title: "Status Ponderado", desc: "O sistema calcula o avanço global baseado no peso de cada RQ." }
    ]
  },
  {
    id: 12, title: "12. Integração Azure DevOps Boards", img: "12-integracao-azure-devops-boards.png", roles: ["PM", "Administrador"],
    hotspots: [
      { id: '12a', x: 30, y: 40, title: "Sincronização ADO", desc: "Envia a estrutura Fit-Gap (Épico > Feature > User Story) para os Boards." },
      { id: '12b', x: 60, y: 50, title: "Mapeamento de Usuários", desc: "Associa os analistas estimados aos e-mails do Azure." },
      { id: '12c', x: 80, y: 70, title: "Fallback Sem Atribuição", desc: "Se e-mail não achado no ADO, o card cai como 'Unassigned'." }
    ]
  }
];

const ROLES_INFO = {
  "Todos": "Visão geral da plataforma. Você vê tudo, mas suas ações dependem dos seus perfis efetivos.",
  "PM": "Responsável pela criação da oportunidade comercial, gestão do cronograma, acionamento para Go e acompanhamento Pós-Go via Azure DevOps.",
  "Analista de Estimativa": "Recebe as demandas do PM, detalha o escopo técnico (RQs), mapeia esforço e plota o cronograma base.",
  "Arquiteto / Especialista": "Responsável por homologar a visão técnica profunda, revisar complexidade Fit-Gap e aprovar devoluções técnicas.",
  "SDM": "Governança executiva. Aprova orçamentos finalizados, acompanha painel de Capacity, funil comercial e KPIs da equipe.",
  "Administrador": "Suporte técnico. Gestão técnica de catálogos do Azure DevOps, perfis de RBAC, integração com e-mails ADO e saúde do sistema."
};
</script>

<header>
  <div class="header-top">
    <h1>Semantix | Estimatix v5.0 - Canvas App Nativo</h1>
    <div class="controls">
      <input type="text" class="search-input" id="searchInput" placeholder="Buscar funcionalidade, tela, WBS..." onkeyup="handleSearch()">
      <button class="theme-toggle" onclick="toggleTheme()">Modo Claro/Escuro</button>
    </div>
  </div>
  <div class="role-selector" id="roleSelector">
    <button class="role-pill active" onclick="setRole('Todos')">Todos os Perfis (Jornada Completa)</button>
    <button class="role-pill" onclick="setRole('PM')">Project Manager (PM)</button>
    <button class="role-pill" onclick="setRole('Analista de Estimativa')">Analista de Estimativa</button>
    <button class="role-pill" onclick="setRole('Arquiteto / Especialista')">Arquiteto / Especialista</button>
    <button class="role-pill" onclick="setRole('SDM')">Service Delivery Manager (SDM)</button>
    <button class="role-pill" onclick="setRole('Administrador')">Administrador</button>
  </div>
</header>

<div class="role-banner" id="roleBanner">
  <p id="roleBannerText"></p>
</div>

<div class="container">
  <aside class="step-nav" id="stepNav"></aside>
  
  <main>
    <div class="walkthrough-area">
      <div class="step-header">
        <h2 id="currentStepTitle">Passo X</h2>
        <div class="nav-buttons">
          <button id="btnPrev" onclick="prevStep()">← Passo Anterior</button>
          <button id="btnNext" onclick="nextStep()">Próximo Passo →</button>
        </div>
      </div>
      
      <div class="image-wrapper" id="imageWrapper">
        <img id="currentImage" class="app-screenshot" src="" alt="App Screen">
        <div id="hotspotsContainer"></div>
      </div>
      <button class="zoom-btn" onclick="openLightbox()">🔍 Ampliar Tela em Alta Resolução (1366×768)</button>

      <div class="details-panel" id="detailsPanel"></div>
    </div>

    <div class="workflow-section">
      <h2>Simulador Dinâmico de Esteira Comercial & Push</h2>
      <p>Clique em uma etapa para ver como o relógio, ações e governança se comportam.</p>
      
      <div class="stages-bar" id="workflowBar">
        <div class="stage" onclick="showWorkflow(0)">1. Em Estimativa</div>
        <div class="stage" onclick="showWorkflow(1)">2. Em Validação Técnica</div>
        <div class="stage" onclick="showWorkflow(2)">3. Em Revisão SDM</div>
        <div class="stage" onclick="showWorkflow(3)">4. Enviada ao Cliente</div>
        <div class="stage" onclick="showWorkflow(4)">5. Go / 6. No-Go</div>
      </div>
      
      <div class="workflow-details" id="workflowDetails">
        <p><em>Selecione uma etapa acima.</em></p>
      </div>
    </div>

    <div class="faq-section">
      <h2>Perguntas Frequentes & Práticas de Operação</h2>
      
      <div class="faq-item">
        <div class="faq-question" onclick="toggleFaq(this)">Como funciona a cobrança de SLA? <span>▼</span></div>
        <div class="faq-answer">O SLA no Canvas App nativo atua no modelo 8h/dia útil. Não conta fins de semana ou feriados cadastrados. O relógio é exibido no card do orçamento na Carteira.</div>
      </div>
      <div class="faq-item">
        <div class="faq-question" onclick="toggleFaq(this)">Após o GO, posso editar o requisito Fit-Gap? <span>▼</span></div>
        <div class="faq-answer">Não. O botão GO congela o escopo (versão V1 travada) para auditoria. Qualquer mudança adicional deve ocorrer via Change Request (CR) ou gerando uma nova versão do orçamento, garantindo a integridade dos dados enviados ao cliente.</div>
      </div>
      <div class="faq-item">
        <div class="faq-question" onclick="toggleFaq(this)">Como funciona o Export de Timesheet WBS? <span>▼</span></div>
        <div class="faq-answer">Depois do Go, é gerado automaticamente um código oficial de projeto (ex: WBS-2024-001). A funcionalidade Exportar Timesheet baixa um arquivo (.xlsx) nativo com todas as tarefas e códigos alinhados para os PMs utilizarem no apontamento de horas semanal.</div>
      </div>
      <div class="faq-item">
        <div class="faq-question" onclick="toggleFaq(this)">O que ocorre se o e-mail não for encontrado na integração do Azure DevOps? <span>▼</span></div>
        <div class="faq-answer">Quando ocorre o envio (Epic → Feature → User Story) e o sistema do ADO não reconhece o e-mail configurado na ferramenta, é feito um Fallback Seguro. A tarefa será criada no Azure Board como 'Unassigned' ao invés de barrar a importação de todo o escopo do projeto, e um aviso será indicado ao Administrador.</div>
      </div>
    </div>
  </main>
</div>

<!-- Lightbox -->
<div class="lightbox" id="lightbox" onclick="if(event.target===this) closeLightbox()">
  <button class="close-lightbox" onclick="closeLightbox()">×</button>
  <img id="lightboxImg" src="" alt="Fullscreen">
</div>

<script>
let currentStepIndex = 0;
let currentRole = "Todos";
let filteredSteps = [...STEPS];

function init() {
  document.addEventListener('keydown', (e) => {
    if(e.key === 'ArrowRight') nextStep();
    if(e.key === 'ArrowLeft') prevStep();
    if(e.key === 'Escape') closeLightbox();
  });
  setRole("Todos");
}

function setRole(role) {
  currentRole = role;
  
  // Update Pills
  document.querySelectorAll('.role-pill').forEach(pill => {
    pill.classList.remove('active');
    if(pill.innerText.includes(role)) pill.classList.add('active');
  });

  // Update Banner
  const banner = document.getElementById('roleBanner');
  const bannerText = document.getElementById('roleBannerText');
  
  if (ROLES_INFO[role]) {
    bannerText.innerHTML = "<strong>Resumo da Sua Alçada & Rotina no Estimatix:</strong> " + ROLES_INFO[role];
    banner.classList.add('active');
  } else {
    banner.classList.remove('active');
  }

  // Filter Steps
  filterSteps();
}

function filterSteps() {
  const searchTerm = document.getElementById('searchInput').value.toLowerCase();
  
  filteredSteps = STEPS.filter(step => {
    const roleMatch = step.roles.includes("Todos") || step.roles.includes(currentRole) || currentRole === "Todos";
    const searchMatch = step.title.toLowerCase().includes(searchTerm) || 
                        step.hotspots.some(h => h.title.toLowerCase().includes(searchTerm) || h.desc.toLowerCase().includes(searchTerm));
    return roleMatch && searchMatch;
  });

  if(filteredSteps.length > 0) {
    if(!filteredSteps.includes(STEPS[currentStepIndex])) {
        // Find new index
        currentStepIndex = STEPS.findIndex(s => s.id === filteredSteps[0].id);
    }
  } else {
      currentStepIndex = 0;
  }
  
  renderNav();
  if(filteredSteps.length > 0) {
      renderStep();
  }
}

function handleSearch() {
  filterSteps();
}

function toggleTheme() {
  document.body.classList.toggle('dark-mode');
}

function renderNav() {
  const nav = document.getElementById('stepNav');
  nav.innerHTML = '';
  
  STEPS.forEach((step, index) => {
    const isVisible = filteredSteps.includes(step);
    
    const div = document.createElement('div');
    div.className = \`step-item \${index === currentStepIndex ? 'active' : ''}\`;
    div.style.display = isVisible ? 'block' : 'none';
    div.innerText = step.title;
    div.onclick = () => {
      currentStepIndex = index;
      renderStep();
      renderNav();
    };
    nav.appendChild(div);
  });
}

function renderStep() {
  const step = STEPS[currentStepIndex];
  if(!step) return;

  document.getElementById('currentStepTitle').innerText = step.title;
  
  document.getElementById('currentImage').src = SCREENS[step.img] || "";
  
  const hContainer = document.getElementById('hotspotsContainer');
  hContainer.innerHTML = '';
  
  const dPanel = document.getElementById('detailsPanel');
  dPanel.innerHTML = '';

  step.hotspots.forEach((spot, i) => {
    const num = i + 1;
    // Hotspot
    const btn = document.createElement('div');
    btn.className = 'hotspot';
    btn.style.left = spot.x + '%';
    btn.style.top = spot.y + '%';
    btn.innerText = num;
    btn.id = 'spot_' + spot.id;
    btn.onclick = () => activateSpot(spot.id);
    hContainer.appendChild(btn);

    // Detail Card
    const card = document.createElement('div');
    card.className = 'detail-card';
    card.id = 'card_' + spot.id;
    card.innerHTML = \`<h4><span style="background:var(--cyan);color:var(--primary-dark);width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:0.8rem;">\${num}</span> \${spot.title}</h4><p>\${spot.desc}</p>\`;
    card.onclick = () => activateSpot(spot.id);
    dPanel.appendChild(card);
  });

  // Buttons state
  const visibleIndices = filteredSteps.map(s => STEPS.indexOf(s));
  const indexOfCurrentInVisible = visibleIndices.indexOf(currentStepIndex);
  
  document.getElementById('btnPrev').disabled = indexOfCurrentInVisible <= 0;
  document.getElementById('btnNext').disabled = indexOfCurrentInVisible >= visibleIndices.length - 1;
}

function activateSpot(id) {
  document.querySelectorAll('.hotspot, .detail-card').forEach(el => el.classList.remove('active'));
  document.getElementById('spot_' + id).classList.add('active');
  document.getElementById('card_' + id).classList.add('active');
}

function nextStep() {
  const visibleIndices = filteredSteps.map(s => STEPS.indexOf(s));
  const indexOfCurrentInVisible = visibleIndices.indexOf(currentStepIndex);
  if (indexOfCurrentInVisible < visibleIndices.length - 1) {
    currentStepIndex = visibleIndices[indexOfCurrentInVisible + 1];
    renderStep();
    renderNav();
  }
}

function prevStep() {
  const visibleIndices = filteredSteps.map(s => STEPS.indexOf(s));
  const indexOfCurrentInVisible = visibleIndices.indexOf(currentStepIndex);
  if (indexOfCurrentInVisible > 0) {
    currentStepIndex = visibleIndices[indexOfCurrentInVisible - 1];
    renderStep();
    renderNav();
  }
}

function openLightbox() {
  const imgData = SCREENS[STEPS[currentStepIndex].img];
  const lBox = document.getElementById('lightbox');
  document.getElementById('lightboxImg').src = imgData || "";
  lBox.classList.add('active');
}

function closeLightbox() {
  document.getElementById('lightbox').classList.remove('active');
}

function toggleFaq(el) {
  el.parentElement.classList.toggle('active');
}

const WORKFLOW_DATA = [
  { p: "1. Em Estimativa", d: "<strong>Editores:</strong> Analista de Estimativa.<br><strong>SLA:</strong> 8h/dia em andamento.<br><strong>Pushes:</strong> Informativo para o PM quando a demanda é aceita." },
  { p: "2. Em Validação Técnica", d: "<strong>Aprovação:</strong> Especialista / Arquiteto.<br><strong>Regressão:</strong> Devolução com push acionável para o Analista.<br><strong>Ação:</strong> Validar viabilidade técnica, matriz O/M/P." },
  { p: "3. Em Revisão SDM", d: "<strong>Aprovação:</strong> SDM.<br><strong>Foco:</strong> Viabilidade financeira, rentabilidade e risco operacional.<br><strong>Pushes:</strong> Acionável para SDM." },
  { p: "4. Enviada ao Cliente", d: "<strong>Status:</strong> Aguardando assinatura.<br><strong>SLA:</strong> Pausado neste estado.<br><strong>Integração:</strong> Anexar PDF oficial enviado." },
  { p: "5. Go / 6. No-Go", d: "<strong>Ação:</strong> Declaração de ganho ou perda.<br><strong>GO desbloqueia:</strong> Código WBS oficial, Execução Pós-Go, Capacity e integração Azure DevOps.<br><strong>Travamento:</strong> Escopo V1 congelado." }
];

function showWorkflow(index) {
  document.querySelectorAll('.stage').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.stage')[index].classList.add('active');
  const d = WORKFLOW_DATA[index];
  document.getElementById('workflowDetails').innerHTML = \`<h3>\${d.p}</h3><p>\${d.d}</p>\`;
}

// Kickoff
window.onload = init;
</script>
</body>
</html>`;

fs.writeFileSync(outFile, htmlContent);
console.log("HTML generation complete.");
console.log("Output Path: " + outFile);
console.log("Size (bytes): " + fs.statSync(outFile).size);
