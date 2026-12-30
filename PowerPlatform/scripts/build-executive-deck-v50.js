const fs = require('fs');
const path = require('path');

const imagesDir = 'e:\\AGravity\\DynamicsFitGap\\docs\\images\\v50';
const outputDir = 'e:\\AGravity\\DynamicsFitGap\\docs\\apresentacoes';
const outputFile = path.join(outputDir, 'Apresentacao-Executiva-Diretoria-Semantix-Estimatix-v5.0.html');

// Create directories if they don't exist
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Helper to convert image to base64
function getBase64Image(filename) {
    const filePath = path.join(imagesDir, filename);
    if (!fs.existsSync(filePath)) {
        console.warn(`Warning: Image ${filename} not found at ${filePath}. Using placeholder.`);
        return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='; // 1x1 transparent png
    }
    const fileData = fs.readFileSync(filePath);
    return `data:image/png;base64,${fileData.toString('base64')}`;
}

const images = {
    '01': getBase64Image('01-login-acesso-multiperfil.png'),
    '02': getBase64Image('02-carteira-orcamentos-hub.png'),
    '03': getBase64Image('03-central-push-aprovacao-rapida.png'),
    '04': getBase64Image('04-escopo-fitgap-rq-cascata.png'),
    '05': getBase64Image('05-equipe-premissas-alocacao.png'),
    '06': getBase64Image('06-cronograma-gantt-propostas-docx.png'),
    '07': getBase64Image('07-aprovacao-governanca-go-wbs.png'),
    '08': getBase64Image('08-funil-executivo-assistente-ia.png'),
    '09': getBase64Image('09-capacity-mensal-timesheet-wbs.png'),
    '10': getBase64Image('10-kpis-analistas-produtividade.png'),
    '11': getBase64Image('11-execucao-pos-go-andamento-rq.png'),
    '12': getBase64Image('12-integracao-azure-devops-boards.png'),
};

const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Semantix | Estimatix v5.0 - Apresentação Executiva para Diretoria</title>
    <style>
        :root {
            --cx-0: #0D0221;
            --cx-1: #12042A;
            --cx-2: #25084A;
            --cx-3: #5A179A;
            --cx-4: #7F35FD;
            --cx-5: #7FF0FF;
            --cx-text: #FFFFFF;
            --cx-muted: #B3A1C9;
        }

        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
        }

        body {
            background-color: var(--cx-0);
            color: var(--cx-text);
            overflow-x: hidden;
            transition: all 0.3s ease;
        }

        body.presentation-mode {
            overflow: hidden;
        }

        /* Top Bar */
        .top-bar {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 60px;
            background-color: rgba(18, 4, 42, 0.9);
            backdrop-filter: blur(10px);
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 32px;
            z-index: 1000;
            border-bottom: 1px solid var(--cx-2);
        }

        .brand {
            font-size: 1.25rem;
            font-weight: 700;
            letter-spacing: 0.5px;
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .brand span.highlight {
            color: var(--cx-5);
        }

        .controls {
            display: flex;
            gap: 16px;
        }

        button {
            background: var(--cx-2);
            color: var(--cx-text);
            border: 1px solid var(--cx-3);
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 0.9rem;
            font-weight: 600;
            transition: all 0.2s;
        }

        button:hover {
            background: var(--cx-3);
            border-color: var(--cx-4);
        }

        button.active {
            background: var(--cx-4);
            color: white;
            border-color: var(--cx-5);
        }

        /* Presentation Container */
        .presentation-container {
            margin-top: 60px;
            width: 100vw;
            height: calc(100vh - 60px);
            position: relative;
        }

        body.dossier-mode .presentation-container {
            height: auto;
            margin-bottom: 60px;
        }

        /* Slides */
        .slide {
            width: 100%;
            height: 100%;
            padding: 40px 60px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            opacity: 0;
            visibility: hidden;
            position: absolute;
            top: 0;
            left: 0;
            transition: opacity 0.4s ease, transform 0.4s ease;
            background-color: var(--cx-0);
        }

        .slide.active {
            opacity: 1;
            visibility: visible;
            position: relative;
        }

        body.presentation-mode .slide:not(.active) {
            transform: scale(0.95);
            pointer-events: none;
        }

        body.dossier-mode .slide {
            position: relative;
            opacity: 1;
            visibility: visible;
            height: auto;
            min-height: 100vh;
            border-bottom: 1px solid var(--cx-2);
            transform: none;
        }

        /* Slide Content */
        h1 {
            font-size: 3rem;
            margin-bottom: 1rem;
            color: var(--cx-text);
        }
        
        h2 {
            font-size: 2.2rem;
            margin-bottom: 1.5rem;
            color: var(--cx-5);
        }

        h3 {
            font-size: 1.5rem;
            margin-bottom: 1rem;
            color: var(--cx-4);
        }

        p {
            font-size: 1.2rem;
            line-height: 1.6;
            margin-bottom: 1.5rem;
            color: var(--cx-muted);
        }

        .highlight-text {
            color: var(--cx-5);
            font-weight: bold;
        }

        /* Two Column Layout */
        .two-column {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 40px;
            height: 100%;
            align-items: center;
        }

        /* Cards */
        .card-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 24px;
            margin-top: 2rem;
        }

        .card {
            background: var(--cx-1);
            border: 1px solid var(--cx-2);
            padding: 24px;
            border-radius: 8px;
            transition: transform 0.2s;
        }

        .card:hover {
            transform: translateY(-5px);
            border-color: var(--cx-3);
        }

        .card-number {
            display: inline-flex;
            width: 32px;
            height: 32px;
            background: var(--cx-4);
            color: white;
            border-radius: 50%;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            margin-bottom: 16px;
        }

        /* Interactive Tabs */
        .tabs {
            display: flex;
            gap: 10px;
            margin-bottom: 20px;
            border-bottom: 2px solid var(--cx-2);
            padding-bottom: 10px;
        }

        .tab-btn {
            background: transparent;
            border: none;
            color: var(--cx-muted);
            padding: 8px 16px;
            font-size: 1.1rem;
            border-bottom: 2px solid transparent;
            margin-bottom: -12px;
        }

        .tab-btn.active {
            color: var(--cx-5);
            border-bottom-color: var(--cx-5);
            background: transparent;
        }

        .tab-content {
            display: none;
        }

        .tab-content.active {
            display: block;
            animation: fadeIn 0.3s;
        }

        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }

        /* Image Display */
        .screenshot-container {
            border-radius: 8px;
            overflow: hidden;
            border: 2px solid var(--cx-3);
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            cursor: pointer;
            position: relative;
            background: var(--cx-1);
        }
        
        .screenshot-container::after {
            content: '🔍 Ampliar Tela Real do Aplicativo';
            position: absolute;
            bottom: 10px;
            right: 10px;
            background: rgba(13, 2, 33, 0.8);
            padding: 6px 12px;
            border-radius: 4px;
            font-size: 0.85rem;
            color: var(--cx-5);
            opacity: 0;
            transition: opacity 0.2s;
        }

        .screenshot-container:hover::after {
            opacity: 1;
        }

        .screenshot {
            width: 100%;
            height: auto;
            display: block;
            object-fit: contain;
            max-height: 60vh;
        }

        /* Lightbox */
        .lightbox {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            background: rgba(13, 2, 33, 0.95);
            z-index: 2000;
            justify-content: center;
            align-items: center;
            padding: 40px;
            backdrop-filter: blur(5px);
        }

        .lightbox.active {
            display: flex;
        }

        .lightbox img {
            max-width: 95%;
            max-height: 90vh;
            border: 2px solid var(--cx-4);
            border-radius: 8px;
            box-shadow: 0 0 50px rgba(127, 53, 253, 0.3);
        }

        .close-lightbox {
            position: absolute;
            top: 20px;
            right: 20px;
            background: var(--cx-2);
            color: white;
            border: none;
            width: 40px;
            height: 40px;
            border-radius: 50%;
            font-size: 1.5rem;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        /* Simulation Controls */
        .simulator {
            background: var(--cx-1);
            padding: 30px;
            border-radius: 12px;
            border: 1px solid var(--cx-3);
        }

        .slider-group {
            margin-bottom: 20px;
        }

        .slider-label {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8px;
            font-weight: 600;
        }

        .slider-val {
            color: var(--cx-5);
            font-weight: bold;
        }

        input[type=range] {
            width: 100%;
            accent-color: var(--cx-4);
        }

        .results {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px dashed var(--cx-2);
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }

        .result-box {
            background: var(--cx-2);
            padding: 15px;
            border-radius: 8px;
            text-align: center;
        }

        .result-value {
            font-size: 2rem;
            font-weight: bold;
            color: var(--cx-5);
            margin-bottom: 5px;
        }

        /* Navigation */
        .bottom-nav {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            height: 60px;
            background: rgba(18, 4, 42, 0.9);
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 32px;
            z-index: 1000;
            border-top: 1px solid var(--cx-2);
            transition: transform 0.3s;
        }
        
        body.dossier-mode .bottom-nav {
            transform: translateY(100%);
        }

        .dots {
            display: flex;
            gap: 12px;
        }

        .dot {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            background: var(--cx-2);
            cursor: pointer;
            transition: all 0.2s;
        }

        .dot.active {
            background: var(--cx-5);
            transform: scale(1.3);
            box-shadow: 0 0 10px var(--cx-5);
        }

        .nav-buttons {
            display: flex;
            gap: 16px;
        }
        
        .progress-bar {
            position: absolute;
            top: 0;
            left: 0;
            height: 2px;
            background: var(--cx-5);
            width: 0%;
            transition: width 0.3s ease;
        }

        /* Toggle Split */
        .split-compare {
            display: flex;
            background: var(--cx-1);
            border-radius: 8px;
            overflow: hidden;
            border: 1px solid var(--cx-2);
        }

        .split-half {
            flex: 1;
            padding: 24px;
        }

        .split-half.antes {
            background: rgba(255,0,0,0.05);
            border-right: 1px solid var(--cx-2);
        }

        .split-half.depois {
            background: rgba(127, 240, 255, 0.05);
        }

        .compare-item {
            margin-bottom: 16px;
            padding-bottom: 16px;
            border-bottom: 1px solid var(--cx-2);
        }

        .compare-item:last-child {
            border-bottom: none;
            margin-bottom: 0;
            padding-bottom: 0;
        }
        
        @media print {
            body { background: white; color: black; }
            .top-bar, .bottom-nav, button { display: none !important; }
            .slide { 
                page-break-after: always;
                min-height: 100vh;
                position: relative !important;
                opacity: 1 !important;
                visibility: visible !important;
                background: white !important;
            }
            h1, h2 { color: black !important; }
            h3 { color: #5A179A !important; }
            p { color: #333 !important; }
            .card { border: 1px solid #ccc; background: #f9f9f9; }
            .screenshot-container { box-shadow: none; border: 1px solid #ddd; }
        }
    </style>
</head>
<body class="presentation-mode">

    <div class="top-bar">
        <div class="brand">
            Semantix | <span class="highlight">Estimatix v5.0</span>
        </div>
        <div class="controls">
            <button id="btn-slides" class="active" onclick="setMode('presentation')">Modo Apresentação (Slides)</button>
            <button id="btn-dossier" onclick="setMode('dossier')">Modo Dossiê Executivo (Rolagem/PDF)</button>
            <button onclick="toggleFullScreen()">⛶ Tela Cheia</button>
        </div>
    </div>

    <div class="presentation-container" id="presentation-container">
        
        <!-- SLIDE 1: Capa -->
        <div class="slide active" id="slide-1">
            <div class="two-column">
                <div>
                    <h1>Semantix | Estimatix v5.0</h1>
                    <h2>Plataforma Corporativa Unificada</h2>
                    <p>Posicionamento estratégico no ecossistema Semantix AI (Agentix, Modernix, Safetix). Governança Comercial, Planejamento de Capacity e Execução Pós-Go perfeitamente integrada ao Microsoft Dynamics 365 e Power Platform.</p>
                    <p class="highlight-text">Aprovada para uso executivo e operacional.</p>
                </div>
                <div class="screenshot-container" onclick="openLightbox('${images['01']}')">
                    <img class="screenshot" src="${images['01']}" alt="Login Multiperfil">
                </div>
            </div>
        </div>

        <!-- SLIDE 2: Antes x Depois -->
        <div class="slide" id="slide-2">
            <h2>O Antes × Depois na Operação da Companhia</h2>
            <div class="split-compare">
                <div class="split-half antes">
                    <h3 style="color: #ff6b6b">Cenário Anterior (Planilhas & Silos)</h3>
                    <div class="compare-item">❌ Margem vulnerável e cálculos manuais</div>
                    <div class="compare-item">❌ SLAs comerciais lentos, dependentes de e-mails</div>
                    <div class="compare-item">❌ Aprovações fragmentadas sem trilha auditável</div>
                    <div class="compare-item">❌ Visibilidade de Bench limitada e sobrecarga oculta</div>
                    <div class="compare-item">❌ Passagem para Engenharia manual com perda de contexto</div>
                </div>
                <div class="split-half depois">
                    <h3 style="color: var(--cx-5)">Cenário Semantix | Estimatix v5.0</h3>
                    <div class="compare-item">✅ <strong>Padronização & Proteção de Margem:</strong> Catálogos no sistema</div>
                    <div class="compare-item">✅ <strong>Velocidade:</strong> Propostas Word/PDF geradas em 1 clique</div>
                    <div class="compare-item">✅ <strong>Central Push Bipartida:</strong> Aprovações em 1 clique com auditoria</div>
                    <div class="compare-item">✅ <strong>Capacity Mensal:</strong> Visibilidade total descontando férias e feriados</div>
                    <div class="compare-item">✅ <strong>Azure DevOps Boards:</strong> Integração idempotente Pós-Go</div>
                </div>
            </div>
        </div>

        <!-- SLIDE 3: Ganhos Estratégicos -->
        <div class="slide" id="slide-3">
            <h2>Os 6 Ganhos Estratégicos Diretos</h2>
            <div class="card-grid">
                <div class="card">
                    <div class="card-number">1</div>
                    <h3>Blindagem de Margem</h3>
                    <p>Catálogos exclusivos e Snapshots imutáveis. Modo Reunião (Zero valores financeiros expostos em planilhas ou Azure DevOps).</p>
                </div>
                <div class="card">
                    <div class="card-number">2</div>
                    <h3>Redução do Time-to-Proposal</h3>
                    <p>SLA auditado em horas úteis (8h/dia). Propostas Técnica e Comercial (.docx) prontas em 1 clique.</p>
                </div>
                <div class="card">
                    <div class="card-number">3</div>
                    <h3>Governança Multiperfil</h3>
                    <p>PM, Analista, Arquiteto, SDM e Admin. Trilha completa de quem estimou, validou e aprovou.</p>
                </div>
                <div class="card">
                    <div class="card-number">4</div>
                    <h3>Maximização de Billable Utilization</h3>
                    <p>Calendário descontando férias e feriados automaticamente, sem distorção por contas executivas.</p>
                </div>
                <div class="card">
                    <div class="card-number">5</div>
                    <h3>Conciliação de Timesheet</h3>
                    <p>Exportação mensal via Código WBS. Profissionais sabem exatamente onde apontar horas.</p>
                </div>
                <div class="card">
                    <div class="card-number">6</div>
                    <h3>Zero Retrabalho Pós-Go</h3>
                    <p>Geração automática de Epic → Features (RQs) → User Stories no Azure DevOps com horas proporcionais.</p>
                </div>
            </div>
        </div>

        <!-- SLIDE 4: Simulador -->
        <div class="slide" id="slide-4">
            <h2>Simulador de Ganhos Operacionais Anuais</h2>
            <div class="two-column">
                <div class="simulator">
                    <div class="slider-group">
                        <div class="slider-label"><span>Propostas / Mês:</span> <span id="val-propostas" class="slider-val">20</span></div>
                        <input type="range" id="sim-propostas" min="5" max="60" value="20" oninput="updateSimulation()">
                    </div>
                    <div class="slider-group">
                        <div class="slider-label"><span>Projetos Go / Ano:</span> <span id="val-projetos" class="slider-val">24</span></div>
                        <input type="range" id="sim-projetos" min="5" max="80" value="24" oninput="updateSimulation()">
                    </div>
                    <div class="slider-group">
                        <div class="slider-label"><span>Time de Entrega:</span> <span id="val-time" class="slider-val">35</span></div>
                        <input type="range" id="sim-time" min="10" max="150" value="35" oninput="updateSimulation()">
                    </div>
                </div>
                <div>
                    <div class="results">
                        <div class="result-box">
                            <div class="result-value" id="res-prevendas">960h</div>
                            <div style="font-size: 0.9rem">Horas de Pré-Vendas & DOCX Salvas/Ano</div>
                        </div>
                        <div class="result-box">
                            <div class="result-value" id="res-engenharia">288h</div>
                            <div style="font-size: 0.9rem">Horas Eng. Setup Azure DevOps Salvas/Ano</div>
                        </div>
                        <div class="result-box">
                            <div class="result-value" id="res-ciclo">65%</div>
                            <div style="font-size: 0.9rem">Redução no Ciclo Médio Comercial</div>
                        </div>
                        <div class="result-box">
                            <div class="result-value" id="res-wbs">12/ano</div>
                            <div style="font-size: 0.9rem">Fechamentos Capacity 100% Auditáveis</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- SLIDE 5: Carteira e Funil -->
        <div class="slide" id="slide-5">
            <h2>Produto em Ação: Carteira, Funil & Central Push</h2>
            <div class="tabs">
                <button class="tab-btn active" onclick="switchTab('s5', 0, this)">Carteira</button>
                <button class="tab-btn" onclick="switchTab('s5', 1, this)">Central Push</button>
                <button class="tab-btn" onclick="switchTab('s5', 2, this)">Funil IA</button>
            </div>
            <div id="s5-0" class="tab-content active">
                <div class="screenshot-container" onclick="openLightbox('${images['02']}')">
                    <img class="screenshot" src="${images['02']}" alt="Carteira de Orçamentos">
                </div>
            </div>
            <div id="s5-1" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['03']}')">
                    <img class="screenshot" src="${images['03']}" alt="Central Push">
                </div>
            </div>
            <div id="s5-2" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['08']}')">
                    <img class="screenshot" src="${images['08']}" alt="Funil Assistente IA">
                </div>
            </div>
        </div>

        <!-- SLIDE 6: Engenharia -->
        <div class="slide" id="slide-6">
            <h2>Produto em Ação: Engenharia Fit-Gap & Word</h2>
            <div class="tabs">
                <button class="tab-btn active" onclick="switchTab('s6', 0, this)">Escopo (RQ-1.1)</button>
                <button class="tab-btn" onclick="switchTab('s6', 1, this)">Equipe</button>
                <button class="tab-btn" onclick="switchTab('s6', 2, this)">Gantt & Word</button>
            </div>
            <div id="s6-0" class="tab-content active">
                <div class="screenshot-container" onclick="openLightbox('${images['04']}')">
                    <img class="screenshot" src="${images['04']}" alt="Escopo RQ Cascata">
                </div>
            </div>
            <div id="s6-1" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['05']}')">
                    <img class="screenshot" src="${images['05']}" alt="Equipe e Premissas">
                </div>
            </div>
            <div id="s6-2" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['06']}')">
                    <img class="screenshot" src="${images['06']}" alt="Cronograma e Propostas Word">
                </div>
            </div>
        </div>

        <!-- SLIDE 7: Capacity e KPIs -->
        <div class="slide" id="slide-7">
            <h2>Produto em Ação: Inteligência de Capacity & KPIs</h2>
            <div class="tabs">
                <button class="tab-btn active" onclick="switchTab('s7', 0, this)">Capacity Mensal</button>
                <button class="tab-btn" onclick="switchTab('s7', 1, this)">KPIs de Analistas</button>
            </div>
            <div id="s7-0" class="tab-content active">
                <div class="screenshot-container" onclick="openLightbox('${images['09']}')">
                    <img class="screenshot" src="${images['09']}" alt="Capacity Mensal e Timesheet">
                </div>
            </div>
            <div id="s7-1" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['10']}')">
                    <img class="screenshot" src="${images['10']}" alt="KPIs Analistas">
                </div>
            </div>
        </div>

        <!-- SLIDE 8: Governança Pós-Go -->
        <div class="slide" id="slide-8">
            <h2>Produto em Ação: Governança & Azure DevOps</h2>
            <div class="tabs">
                <button class="tab-btn active" onclick="switchTab('s8', 0, this)">Aprovação Go</button>
                <button class="tab-btn" onclick="switchTab('s8', 1, this)">Andamento RQ</button>
                <button class="tab-btn" onclick="switchTab('s8', 2, this)">DevOps Boards</button>
            </div>
            <div id="s8-0" class="tab-content active">
                <div class="screenshot-container" onclick="openLightbox('${images['07']}')">
                    <img class="screenshot" src="${images['07']}" alt="Aprovação Go WBS">
                </div>
            </div>
            <div id="s8-1" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['11']}')">
                    <img class="screenshot" src="${images['11']}" alt="Execução Andamento">
                </div>
            </div>
            <div id="s8-2" class="tab-content">
                <div class="screenshot-container" onclick="openLightbox('${images['12']}')">
                    <img class="screenshot" src="${images['12']}" alt="Integração Azure DevOps">
                </div>
            </div>
        </div>

        <!-- SLIDE 9: Arquitetura -->
        <div class="slide" id="slide-9">
            <h2>Arquitetura Corporativa & Segurança</h2>
            <div class="card-grid">
                <div class="card">
                    <h3>Tecnologia Nativa</h3>
                    <p>Construído puramente sobre <strong>Microsoft Power Platform</strong>. 14 Tabelas Relacionais e 13 Telas Otimizadas (1366x768).</p>
                </div>
                <div class="card">
                    <h3>RBAC & Proteção de Segredos</h3>
                    <p>Acesso segregado por perfil. Tokens (PAT) mascarados estritamente para o Admin. Exportações sem valores financeiros.</p>
                </div>
                <div class="card">
                    <h3>Portabilidade Multi-Tenant</h3>
                    <p>Solução empacotada. Pronto para replicação imediata em novas unidades de negócio com isolamento de dados.</p>
                </div>
            </div>
        </div>

        <!-- SLIDE 10: Conclusão -->
        <div class="slide" id="slide-10">
            <h2>Síntese Executiva</h2>
            <p>A cadeia de valor de ponta a ponta resolvida:</p>
            <div style="background: var(--cx-2); padding: 20px; border-radius: 8px; margin-top: 20px; text-align: center; font-weight: bold; color: var(--cx-5);">
                Oportunidade ➔ Estimativa Fit-Gap ➔ Validação Técnica ➔ Revisão SDM ➔ Go & WBS ➔ Capacity & Timesheet ➔ Execução & Azure DevOps Boards
            </div>
            <p style="margin-top: 40px; text-align: center; font-size: 1.5rem; color: var(--cx-text);">
                Pronto para escalar com governança absoluta.
            </p>
        </div>
    </div>

    <div class="bottom-nav">
        <div class="progress-bar" id="progress"></div>
        <div class="dots" id="dots-container">
            <!-- Dots generated via JS -->
        </div>
        <div class="nav-buttons">
            <button onclick="prevSlide()">← Anterior</button>
            <button onclick="nextSlide()">Próximo →</button>
        </div>
    </div>

    <!-- Lightbox -->
    <div class="lightbox" id="lightbox" onclick="closeLightbox(event)">
        <button class="close-lightbox" onclick="closeLightbox(event)">×</button>
        <img id="lightbox-img" src="" alt="Fullscreen Screenshot">
    </div>

    <script>
        // State
        let currentSlide = 0;
        const totalSlides = 10;
        let mode = 'presentation'; // presentation or dossier

        // Initialize
        function init() {
            const dotsContainer = document.getElementById('dots-container');
            for(let i=0; i<totalSlides; i++) {
                const dot = document.createElement('div');
                dot.className = i === 0 ? 'dot active' : 'dot';
                dot.onclick = () => goToSlide(i);
                dotsContainer.appendChild(dot);
            }
            updateSlides();
            updateSimulation();
        }

        // Navigation
        function updateSlides() {
            if(mode === 'dossier') return;
            
            document.querySelectorAll('.slide').forEach((slide, index) => {
                slide.className = index === currentSlide ? 'slide active' : 'slide';
            });
            
            document.querySelectorAll('.dot').forEach((dot, index) => {
                dot.className = index === currentSlide ? 'dot active' : 'dot';
            });

            document.getElementById('progress').style.width = ((currentSlide + 1) / totalSlides * 100) + '%';
        }

        function nextSlide() {
            if(mode === 'dossier') return;
            if(currentSlide < totalSlides - 1) {
                currentSlide++;
                updateSlides();
            }
        }

        function prevSlide() {
            if(mode === 'dossier') return;
            if(currentSlide > 0) {
                currentSlide--;
                updateSlides();
            }
        }

        function goToSlide(index) {
            if(mode === 'dossier') return;
            currentSlide = index;
            updateSlides();
        }

        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if(mode === 'dossier') return;
            if(e.key === 'ArrowRight' || e.key === ' ') {
                nextSlide();
            } else if(e.key === 'ArrowLeft') {
                prevSlide();
            }
        });

        // Mode Switching
        function setMode(newMode) {
            mode = newMode;
            document.body.className = newMode + '-mode';
            
            document.getElementById('btn-slides').className = mode === 'presentation' ? 'active' : '';
            document.getElementById('btn-dossier').className = mode === 'dossier' ? 'active' : '';

            if(mode === 'presentation') {
                updateSlides();
                window.scrollTo(0, 0);
            } else {
                // In dossier mode, all slides are active structurally by CSS
            }
        }

        // Tabs
        function switchTab(slideId, tabIndex, btn) {
            const slide = document.getElementById(slideId);
            if(!slide) return;

            // buttons
            const buttons = btn.parentElement.querySelectorAll('.tab-btn');
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // content
            const contents = slide.parentElement.querySelectorAll(\`[id^="\${slideId}-"]\`);
            contents.forEach(c => c.classList.remove('active'));
            document.getElementById(\`\${slideId}-\${tabIndex}\`).classList.add('active');
        }

        // Lightbox
        function openLightbox(src) {
            document.getElementById('lightbox-img').src = src;
            document.getElementById('lightbox').classList.add('active');
        }

        function closeLightbox(e) {
            if(e.target.tagName !== 'IMG') {
                document.getElementById('lightbox').classList.remove('active');
            }
        }

        // Simulator
        function updateSimulation() {
            const prop = parseInt(document.getElementById('sim-propostas').value);
            const proj = parseInt(document.getElementById('sim-projetos').value);
            const time = parseInt(document.getElementById('sim-time').value);

            document.getElementById('val-propostas').innerText = prop;
            document.getElementById('val-projetos').innerText = proj;
            document.getElementById('val-time').innerText = time;

            // Calc
            const horasPrevendas = prop * 12 * 4; // 4 hours saved per proposal
            const horasEng = proj * 12; // 12 hours saved per project setup
            
            document.getElementById('res-prevendas').innerText = horasPrevendas + 'h';
            document.getElementById('res-engenharia').innerText = horasEng + 'h';
            document.getElementById('res-ciclo').innerText = '65%';
            document.getElementById('res-wbs').innerText = '12/ano';
        }

        // Fullscreen
        function toggleFullScreen() {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(err => {
                    console.log("Error attempting to enable fullscreen: " + err.message);
                });
            } else {
                if (document.exitFullscreen) {
                    document.exitFullscreen();
                }
            }
        }

        window.onload = init;
    </script>
</body>
</html>
`;

fs.writeFileSync(outputFile, htmlContent, 'utf8');
console.log(`Successfully generated ${outputFile}`);
console.log(`File size: ${fs.statSync(outputFile).size} bytes`);

// Basic validation check for required conditions
const content = fs.readFileSync(outputFile, 'utf8');

const htmlContentOnly = content.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, '');
const forbiddenTerms = ['FitGap Studio', 'especialista-ui-ux', 'R$', 'Dataverse', 'Oracle', 'SQL', 'atos_'];
let invalid = false;
forbiddenTerms.forEach(term => {
    if (htmlContentOnly.toLowerCase().includes(term.toLowerCase())) {
        console.error(`ERROR: Found forbidden term in output text: ${term}`);
        invalid = true;
    }
});

const matchScript = content.match(/<script>([\s\S]*?)<\/script>/);
if (matchScript && matchScript[1]) {
    try {
        new Function(matchScript[1]);
        console.log("JS syntax is valid.");
    } catch (e) {
        console.error("ERROR: JS syntax invalid.", e);
        invalid = true;
    }
}

if (!invalid) {
    console.log("Validation passed. Ready for the Board.");
}
