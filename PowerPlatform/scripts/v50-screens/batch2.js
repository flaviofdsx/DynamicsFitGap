"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const {
  renderHubHeader,
  renderWorkspaceHeader,
  paDropdown,
  wrapPage
} = require("./sharedChrome");

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT_DIR = path.resolve(__dirname, "..", "..", "..", "docs", "images", "v50");
const TMP_DIR = path.resolve(__dirname, "_tmp_batch2");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function renderHtmlToPng(htmlName, pngName, htmlContent) {
  const htmlFile = path.join(TMP_DIR, htmlName);
  const outFile = path.join(OUT_DIR, pngName);
  fs.writeFileSync(htmlFile, htmlContent, "utf8");
  const fileUrl = "file:///" + htmlFile.replace(/\\/g, "/");
  execFileSync(
    EDGE_PATH,
    [
      "--headless",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-sandbox",
      "--window-size=1366,768",
      "--force-device-scale-factor=1.5",
      `--screenshot=${outFile}`,
      fileUrl
    ],
    { stdio: "pipe" }
  );
  const stat = fs.statSync(outFile);
  return { name: pngName, bytes: stat.size, path: outFile };
}

/* ==========================================================================
 * 05 — ScrTeam & ScrSettings — 2. Equipe & Premissas
 * ========================================================================== */
function buildScreen05() {
  const rqs = [
    { code: "RQ-1", title: "Gestão de Oportunidades & Cotações", cls: "GAP MÉDIO", hrs: "84,0 h", active: true },
    { code: "RQ-2", title: "Aprovação Comercial Multinível", cls: "GAP BAIXO", hrs: "52,0 h", active: false },
    { code: "RQ-3", title: "Portal de Pedidos & Histórico Cliente", cls: "FIT + EXT", hrs: "64,0 h", active: false },
    { code: "RQ-4", title: "Conectores Corporativos Power Automate", cls: "GAP ALTO", hrs: "96,0 h", active: false },
    { code: "RQ-5", title: "Dashboards Power BI Executivos", cls: "FIT", hrs: "40,0 h", active: false },
    { code: "RQ-6", title: "Copilot Studio & Automação Follow-up", cls: "GAP MÉDIO", hrs: "48,0 h", active: false }
  ];

  const premissas = [
    { lbl: "Segurança Técnica", val: "20,0%", tone: "purple" },
    { lbl: "Adicional Operacional", val: "5,0%", tone: "purple" },
    { lbl: "Documentação Funcional", val: "15%", tone: "lav" },
    { lbl: "Testes Integrados / QA", val: "20%", tone: "lav" },
    { lbl: "Treinamento & Handover", val: "10%", tone: "lav" },
    { lbl: "Gestão de Projeto (PM)", val: "15%", tone: "lav" },
    { lbl: "Feriados Nacionais Ativos", val: "12 datas", tone: "cyan" },
    { lbl: "Tarifas & Matriz", val: "Gerenciadas no Admin (Modo Reunião ON)", tone: "dark" }
  ];

  const activities = [
    { n: "1.", name: "Levantamento & Desenho Funcional", sub: "Workshops, AS-IS / TO-BE e critérios de aceite", pro: "Bruno Oliveira (AD05)", omp: "6,0 / 8,0 / 10,0 h", adj: "8,0", grp: "G1 • Descoberta", gCls: "b-lav" },
    { n: "2.", name: "Configuração & Personalização D365", sub: "Tabelas corporativas, formulários, BPF e regras", pro: "Diego Costa (AD04)", omp: "12,0 / 16,0 / 20,0 h", adj: "16,0", grp: "G2 • Construção", gCls: "b-violet" },
    { n: "3.", name: "Desenvolvimento & Extensões Plug-ins", sub: "Plug-ins C#, Power Automate e PCF customizado", pro: "Diego Costa (AD04)", omp: "14,0 / 18,0 / 22,0 h", adj: "18,0", grp: "G2 • Construção", gCls: "b-violet" },
    { n: "4.", name: "Arquitetura & Revisão Técnica", sub: "Segurança ALM, performance e code review", pro: "Ana Martins (ARC06)", omp: "6,0 / 8,0 / 10,0 h", adj: "8,0", grp: "G2 • Qualidade", gCls: "b-cyan" },
    { n: "5.", name: "Documentação Técnica/Funcional", sub: "FDD, TDD, dicionário de dados e runbook ALM", pro: "Elena Rocha (AD03)", omp: "6,5 / 8,0 / 9,5 h", adj: "8,0", grp: "G3 • Entrega", gCls: "b-slate" },
    { n: "6.", name: "Testes Integrados & Homologação", sub: "Roteiros SIT, apoio UAT e triagem de defeitos", pro: "Elena Rocha (AD03)", omp: "8,5 / 11,0 / 13,5 h", adj: "11,0", grp: "G3 • Qualidade", gCls: "b-green-soft" },
    { n: "7.", name: "Treinamento de Multiplicadores", sub: "Oficinas guiadas, guia rápido e handover N2", pro: "Bruno Oliveira (AD05)", omp: "5,0 / 6,0 / 7,0 h", adj: "6,0", grp: "G4 • Adoção", gCls: "b-amber" },
    { n: "8.", name: "Gestão de Projeto & Governança", sub: "Ritos semanais, riscos, status e alinhamento", pro: "Carla Mendes (PM04)", omp: "7,0 / 9,0 / 11,0 h", adj: "9,0", grp: "G0 • Transversal", gCls: "b-purple" }
  ];

  const html = `
  ${renderWorkspaceHeader({ activeStep: 2 })}
  <div style="flex:1; display:flex; gap:12px; padding:10px 14px; overflow:hidden;">
    <!-- LEFT PANEL -->
    <div style="width:350px; display:flex; flex-direction:column; gap:10px; flex-shrink:0;">
      <!-- RQ Selector Card -->
      <div class="pa-card" style="display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:32px; justify-content:space-between;">
          <span>REQUISITO SELECIONADO</span>
          <span class="cy">6 RQs ATIVAS</span>
        </div>
        <div style="padding:8px; display:flex; flex-direction:column; gap:5px;">
          ${rqs.map(r => `
            <div style="display:flex; align-items:center; gap:8px; padding:7px 9px; border-radius:6px; border:${r.active ? "1.5px solid #7F35FD" : "1px solid #E7DFF7"}; background:${r.active ? "#F4EEFF" : "#FBFAFD"};">
              <div style="background:${r.active ? "#5A179A" : "#EBE5F7"}; color:${r.active ? "#FFFFFF" : "#4A3578"}; font-size:10px; font-weight:800; padding:3px 7px; border-radius:4px; min-width:40px; text-align:center;">${r.code}</div>
              <div style="flex:1; min-width:0;">
                <div style="font-size:11px; font-weight:${r.active ? "800" : "600"}; color:#12042A; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${r.title}</div>
                <div style="font-size:9.5px; color:#6B5C8E; margin-top:1px;">${r.cls}</div>
              </div>
              <div style="font-size:11px; font-weight:800; color:${r.active ? "#5A179A" : "#3E2E68"}; white-space:nowrap;">${r.hrs}</div>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- Premissas Card -->
      <div class="pa-card" style="flex:1; display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:32px; justify-content:space-between;">
          <span>PREMISSAS &amp; COEFICIENTES DERIVADOS</span>
          <span class="cy">FIT-GAP</span>
        </div>
        <div style="padding:9px 10px; display:flex; flex-direction:column; gap:6px; flex:1; justify-content:space-between;">
          ${premissas.map(p => {
            if (p.tone === "dark") {
              return `
              <div style="display:flex; align-items:center; justify-content:space-between; padding:7px 9px; border-radius:6px; background:#1B063B; border:1px solid #421C7D; gap:8px;">
                <span style="font-size:10.5px; font-weight:700; color:#EAE3FA;">${p.lbl}</span>
                <span style="font-size:9.5px; font-weight:700; color:#7FF0FF; text-align:right;">${p.val}</span>
              </div>`;
            }
            const pillBg = p.tone === "purple" ? "#5A179A" : p.tone === "cyan" ? "#E2F9FD" : "#F1EAFF";
            const pillCol = p.tone === "purple" ? "#FFFFFF" : p.tone === "cyan" ? "#006980" : "#5A179A";
            const pillBdr = p.tone === "cyan" ? "1px solid #96E8F7" : p.tone === "lav" ? "1px solid #D3C0FA" : "none";
            return `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:4.5px 8px; border-radius:5px; background:#FBFAFD; border:1px solid #ECE5FA;">
              <span style="font-size:11px; font-weight:600; color:#2E1C54;">${p.lbl}</span>
              <span style="font-size:10.5px; font-weight:800; color:${pillCol}; background:${pillBg}; border:${pillBdr}; padding:2px 9px; border-radius:999px;">${p.val}</span>
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>

    <!-- RIGHT PANEL -->
    <div class="pa-card" style="flex:1; display:flex; flex-direction:column; overflow:hidden; min-width:0;">
      <!-- Dark Header -->
      <div style="height:46px; background:#25084A; padding:0 14px; display:flex; align-items:center; justify-content:space-between; border-radius:7px 7px 0 0; flex-shrink:0;">
        <div style="display:flex; flex-direction:column;">
          <div style="color:#FFFFFF; font-size:12px; font-weight:800; letter-spacing:0.3px;">ALOCAÇÃO DE PROFISSIONAIS E HORAS POR ATIVIDADE — <span style="color:#7FF0FF;">RQ-1</span></div>
          <div style="color:#CFC0EE; font-size:10px; margin-top:1px;">Gestão de Oportunidades &amp; Cotações • Microsoft Dynamics 365 Sales &amp; Power Automate</div>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <div class="hdr-btn outline-cyan" style="padding:5px 12px; font-size:10.5px;">Aplicar Equipe em Todas as RQs</div>
          <div class="hdr-btn cta-cyan" style="padding:5px 14px; font-size:10.5px;">Recalcular Estimativa</div>
        </div>
      </div>

      <!-- Column Header -->
      <div style="height:30px; background:#F3EEFF; border-bottom:1px solid #D9C9FA; display:flex; align-items:center; padding:0 12px; font-size:9.5px; font-weight:800; color:#5A179A; letter-spacing:0.35px; text-transform:uppercase; flex-shrink:0;">
        <div style="width:278px;">ATIVIDADE &amp; ENTREGÁVEL</div>
        <div style="width:248px;">PROFISSIONAL ALOCADO</div>
        <div style="width:136px; text-align:center;">OTIM / MÉD / PESS</div>
        <div style="width:94px; text-align:center;">HORAS AJUST.</div>
        <div style="flex:1; text-align:right;">GRUPO PARALELO</div>
      </div>

      <!-- 8 Activity Rows -->
      <div style="flex:1; display:flex; flex-direction:column; padding:0 0 2px;">
        ${activities.map((a, idx) => `
          <div style="flex:1; display:flex; align-items:center; padding:0 12px; border-bottom:${idx === activities.length - 1 ? "none" : "1px solid #ECE6F7"}; background:${idx % 2 === 0 ? "#FFFFFF" : "#FCFAFF"};">
            <div style="width:278px; padding-right:10px; min-width:0;">
              <div style="font-size:11.5px; font-weight:700; color:#12042A; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${a.n} ${a.name}</div>
              <div style="font-size:9.5px; color:#6E5F91; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${a.sub}</div>
            </div>
            <div style="width:248px; display:flex; align-items:center;">
              ${paDropdown(a.pro, 235)}
            </div>
            <div style="width:136px; text-align:center;">
              <div style="font-size:11px; font-weight:700; color:#3B226E;">${a.omp}</div>
              <div style="font-size:9px; color:#7A6B9E; margin-top:1px;">Fator base + QA/Doc</div>
            </div>
            <div style="width:94px; display:flex; justify-content:center;">
              <div class="pa-input" style="width:72px; height:32px; justify-content:center; font-weight:800; color:#5A179A; background:#F6F2FE; border-color:#B79BE8;">${a.adj}</div>
            </div>
            <div style="flex:1; display:flex; justify-content:flex-end;">
              <span class="badge ${a.gCls}" style="font-size:10px; padding:4px 9px;">${a.grp}</span>
            </div>
          </div>
        `).join("")}
      </div>

      <!-- Summary Footer -->
      <div style="height:40px; background:#F6F2FC; border-top:1px solid #DED4F4; padding:0 14px; display:flex; align-items:center; justify-content:space-between; flex-shrink:0;">
        <div style="font-size:10.5px; color:#4A3578; font-weight:600;">
          Modo paralelo ativo: atividades do mesmo grupo executam simultaneamente respeitando capacidade de <b>8h/dia útil</b>.
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge b-slate">Otimista: 65,0 h</span>
          <span class="badge b-purple">Média RQ-1: 84,0 h</span>
          <span class="badge b-lav">Pessimista: 103,0 h</span>
          <span class="badge b-cyan">Ajustado: 84,0 h</span>
        </div>
      </div>
    </div>
  </div>`;

  return renderHtmlToPng("05.html", "05-equipe-premissas-alocacao.png", wrapPage(html));
}

/* ==========================================================================
 * 06 — ScrSchedule & ScrProposals — 3. Cronograma & Proposta
 * ========================================================================== */
function buildScreen06() {
  const rows = [
    { code: "RQ-1", isParent: true, desc: "Gestão de Oportunidades & Cotações", sub: "Fluxo comercial completo Dynamics 365 Sales", pro: "Bruno Oliveira", dates: "05/01 → 22/01", hrs: "84,0 h", start: 0, span: 3, color: "#5A179A" },
    { code: "RQ-1.1", isParent: false, desc: "Levantamento, Desenho & BPF de Oportunidades", sub: "Regras de qualificação, etapas e alçadas comerciais", pro: "Bruno Oliveira", dates: "05/01 → 12/01", hrs: "32,0 h", start: 0, span: 1.4, color: "#7F35FD" },
    { code: "RQ-1.2", isParent: false, desc: "Plug-ins C# de Cálculo de Cotações & Descontos", sub: "Cálculo server-side, validações e auditoria", pro: "Diego Costa", dates: "11/01 → 22/01", hrs: "52,0 h", start: 1.1, span: 1.9, color: "#00B8D9" },
    { code: "RQ-2", isParent: true, desc: "Aprovação Comercial Multinível", sub: "Alçadas dinâmicas por margem, valor e região", pro: "Diego Costa", dates: "19/01 → 02/02", hrs: "52,0 h", start: 2.2, span: 2.2, color: "#5A179A" },
    { code: "RQ-2.1", isParent: false, desc: "Fluxos Power Automate & Notificações Teams", sub: "Aprovação adaptativa, SLA e escalonamento automático", pro: "Elena Rocha", dates: "23/01 → 02/02", hrs: "24,0 h", start: 3.0, span: 1.4, color: "#00B8D9" },
    { code: "RQ-3", isParent: true, desc: "Portal de Pedidos & Histórico Cliente", sub: "Consulta de pedidos, status e documentos em Power Pages", pro: "Bruno Oliveira", dates: "01/02 → 14/02", hrs: "64,0 h", start: 4.0, span: 2.2, color: "#7F35FD" },
    { code: "RQ-4", isParent: true, desc: "Integração ERP SAP S/4HANA (API REST)", sub: "Sincronização bidirecional de clientes, preços e ordens", pro: "Ana Martins", dates: "10/02 → 28/02", hrs: "96,0 h", start: 5.2, span: 2.7, color: "#5A179A" },
    { code: "RQ-5", isParent: true, desc: "Dashboards Power BI Executivos", sub: "Funil comercial, margem realizada e previsibilidade", pro: "Elena Rocha", dates: "24/02 → 07/03", hrs: "40,0 h", start: 7.2, span: 1.7, color: "#00B8D9" },
    { code: "RQ-6", isParent: true, desc: "Copilot Studio, UAT & Go-Live Assistido", sub: "Follow-up automático, homologação final e handover N2", pro: "Carla Mendes", dates: "01/03 → 14/03", hrs: "48,0 h", start: 8.0, span: 2.0, color: "#7F35FD" }
  ];

  const weeks = ["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"];
  const weekDates = ["05/01", "12/01", "19/01", "26/01", "02/02", "09/02", "16/02", "23/02", "02/03", "09/03"];

  const html = `
  ${renderWorkspaceHeader({ activeStep: 3 })}
  <div style="flex:1; display:flex; flex-direction:column; gap:8px; padding:10px 14px 12px; overflow:hidden;">
    <!-- Top Action Bar -->
    <div class="pa-card" style="padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-shrink:0;">
      <div style="font-size:11px; color:#2E1C54; font-weight:600; line-height:1.35;">
        Cronograma calculado automaticamente em dias úteis (<b style="color:#5A179A;">8h/dia</b>, descontando <b>12 feriados nacionais</b>) • Início: <b>05/01/2027</b> • Término: <b>14/03/2027</b> (<span style="color:#5A179A; font-weight:800;">10 semanas</span>)
      </div>
      <div style="display:flex; align-items:center; gap:7px; flex-shrink:0;">
        <div class="btn-soft" style="padding:6px 11px;">Regerar Cronograma</div>
        <div class="btn-primary" style="padding:6px 12px; font-size:10.5px;">Baixar Proposta Técnica (.docx)</div>
        <div class="btn-violet" style="padding:6px 12px; font-size:10.5px;">Baixar Proposta Comercial (.docx)</div>
        <div class="btn-green" style="padding:6px 12px; font-size:10.5px;">Baixar Memória (.xlsx)</div>
      </div>
    </div>

    <!-- Main Gantt Card -->
    <div class="pa-card" style="flex:1; display:flex; flex-direction:column; overflow:hidden;">
      <!-- Table Header -->
      <div class="tbl-hdr" style="height:40px; padding:0; display:flex; align-items:stretch;">
        <div style="width:74px; padding-left:12px; display:flex; align-items:center;">CÓDIGO</div>
        <div style="width:316px; display:flex; align-items:center;">ATIVIDADE &amp; DESCRIÇÃO DO ESCOPO</div>
        <div style="width:128px; display:flex; align-items:center;">PROFISSIONAL</div>
        <div style="width:118px; display:flex; align-items:center; justify-content:center;">INÍCIO → FIM</div>
        <div style="width:72px; display:flex; align-items:center; justify-content:center;">HORAS</div>
        <div style="flex:1; display:grid; grid-template-columns:repeat(10, 1fr); border-left:1px solid #4A2487;">
          ${weeks.map((w, i) => `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; border-right:${i < 9 ? "1px solid #3C1B73" : "none"};">
              <span style="font-size:10px; font-weight:800; color:#7FF0FF;">${w}</span>
              <span style="font-size:8.5px; font-weight:600; color:#D5C9F2;">${weekDates[i]}</span>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- 9 Gantt Rows -->
      <div style="flex:1; display:flex; flex-direction:column;">
        ${rows.map((r, idx) => {
          const leftPct = (r.start / 10) * 100;
          const widthPct = (r.span / 10) * 100;
          const rowBg = r.isParent ? (idx % 2 === 0 ? "#F9F6FE" : "#F6F2FC") : "#FFFFFF";
          const codeStyle = r.isParent
            ? "background:#5A179A; color:#FFFFFF;"
            : "background:#EFE8FD; color:#5A179A; border:1px solid #D4C2F8;";
          return `
          <div style="flex:1; display:flex; align-items:stretch; background:${rowBg}; border-bottom:${idx === rows.length - 1 ? "none" : "1px solid #E8E0F6"};">
            <div style="width:74px; padding-left:${r.isParent ? "10px" : "18px"}; display:flex; align-items:center;">
              <span style="font-size:9.5px; font-weight:800; padding:3px 6px; border-radius:4px; ${codeStyle}">${r.code}</span>
            </div>
            <div style="width:316px; display:flex; flex-direction:column; justify-content:center; padding-right:10px; min-width:0;">
              <div style="font-size:${r.isParent ? "11.5px" : "11px"}; font-weight:${r.isParent ? "800" : "600"}; color:#12042A; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${r.desc}</div>
              <div style="font-size:9.5px; color:#6D5E90; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${r.sub}</div>
            </div>
            <div style="width:128px; display:flex; align-items:center; font-size:11px; font-weight:600; color:#2E1C54; white-space:nowrap;">${r.pro}</div>
            <div style="width:118px; display:flex; align-items:center; justify-content:center; font-size:10.5px; font-weight:700; color:#4A3578; white-space:nowrap;">${r.dates}</div>
            <div style="width:72px; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:800; color:${r.isParent ? "#5A179A" : "#3E2E68"};">${r.hrs}</div>
            <div style="flex:1; position:relative; border-left:1px solid #E2D9F4; display:grid; grid-template-columns:repeat(10, 1fr);">
              ${weeks.map((_, wi) => `<div style="border-right:${wi < 9 ? "1px dashed #EAE3F7" : "none"};"></div>`).join("")}
              <div style="position:absolute; top:50%; transform:translateY(-50%); left:${leftPct.toFixed(2)}%; width:${widthPct.toFixed(2)}%; height:${r.isParent ? "24px" : "20px"}; background:${r.color}; border-radius:5px; box-shadow:0 2px 5px rgba(18,4,42,0.14); display:flex; align-items:center; justify-content:center; color:${r.color === "#00B8D9" ? "#0B1F29" : "#FFFFFF"}; font-size:9.5px; font-weight:800; letter-spacing:0.2px; padding:0 6px; white-space:nowrap; overflow:hidden;">
                ${r.code} • ${r.hrs}
              </div>
            </div>
          </div>`;
        }).join("")}
      </div>

      <!-- Legend Footer -->
      <div style="height:40px; background:#F6F2FC; border-top:1px solid #DED4F4; padding:0 14px; display:flex; align-items:center; justify-content:space-between; flex-shrink:0;">
        <div style="display:flex; align-items:center; gap:16px; font-size:10.5px; font-weight:700; color:#3E2E68;">
          <div style="display:flex; align-items:center; gap:6px;"><span style="width:12px; height:12px; border-radius:3px; background:#5A179A; display:inline-block;"></span> Fase Principal (Macro RQ)</div>
          <div style="display:flex; align-items:center; gap:6px;"><span style="width:12px; height:12px; border-radius:3px; background:#7F35FD; display:inline-block;"></span> Entrega Funcional / Adoção</div>
          <div style="display:flex; align-items:center; gap:6px;"><span style="width:12px; height:12px; border-radius:3px; background:#00B8D9; display:inline-block;"></span> Engenharia / Extensão / BI</div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge b-lav">48 dias úteis líquidos</span>
          <span class="badge b-purple">Total: 384,0 h (Cenário Média)</span>
          <span class="badge b-green-soft">Propostas .docx sincronizadas</span>
        </div>
      </div>
    </div>
  </div>`;

  return renderHtmlToPng("06.html", "06-cronograma-gantt-propostas-docx.png", wrapPage(html));
}

/* ==========================================================================
 * 07 — ScrOverview — 4. Aprovação & Resumo Executivo
 * ========================================================================== */
function buildScreen07() {
  const stages = [
    { label: "1. Em Estimativa ✓", state: "done" },
    { label: "2. Em Validação Técnica ✓", state: "done" },
    { label: "3. Em Revisão SDM ✓", state: "done" },
    { label: "4. Enviada ao Cliente ✓", state: "done" },
    { label: "5. Go (Aprovado ✓)", state: "go" },
    { label: "6. No-Go", state: "muted" }
  ];

  const files = [
    { name: "Memorial-Tecnico-RFP-Omnichannel.pdf", tag: "Apoio PM", tagCls: "b-lav", size: "2,4 MB", date: "19/12/2026 • Carla Mendes", isGo: false },
    { name: "Planilha-Volumetria-Atendimento.xlsx", tag: "Apoio PM", tagCls: "b-lav", size: "640 KB", date: "20/12/2026 • Bruno Oliveira", isGo: false },
    { name: "PO-45009812-Assinada-Cliente.pdf", tag: "PO (Go)", tagCls: "b-green", size: "1,1 MB", date: "28/12/2026 • Diretoria Executiva", isGo: true }
  ];

  const html = `
  ${renderWorkspaceHeader({
    activeStep: 4,
    propCode: "AOD-2026.12",
    projName: "Atendimento Omnichannel & Copilot Dynamics 365 Customer Service",
    clientStage: "Rede Logística Brasil • Etapa: Go",
    optHrs: "680,0 h",
    avgHrs: "850,0 h",
    pessHrs: "1.020,0 h",
    slaLabel: "Concluído em 14,0 h úteis (1,75 d úteis)"
  })}
  <div style="flex:1; display:flex; flex-direction:column; gap:10px; padding:10px 14px 12px; overflow:hidden;">
    <!-- 6-Stage Stepper Card -->
    <div class="pa-card" style="padding:10px 14px; display:flex; flex-direction:column; gap:8px; flex-shrink:0;">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <div style="font-size:10px; font-weight:800; color:#5A179A; letter-spacing:0.4px; text-transform:uppercase;">ESTEIRA COMERCIAL &amp; GOVERNANÇA DE APROVAÇÃO (6 ETAPAS)</div>
        <div class="badge b-amber" style="font-size:10px; padding:4px 12px;">🔒 Escopo Pós-Go Congelado: edição restrita a PM, Arquiteto e Admin</div>
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        ${stages.map((s, idx) => {
          let st = "background:#F3EEFF; color:#5A179A; border:1px solid #CBB6F7;";
          if (s.state === "go") st = "background:#1B8A5A; color:#FFFFFF; border:1.5px solid #146C45; box-shadow:0 2px 6px rgba(27,138,90,0.28); font-weight:800;";
          if (s.state === "muted") st = "background:#F4F2F8; color:#8A7DA8; border:1px solid #DDD6EC;";
          const arrow = idx < stages.length - 1 ? `<span style="color:#9B8AC4; font-weight:800; font-size:13px;">→</span>` : "";
          return `<div style="flex:1; height:32px; border-radius:999px; display:flex; align-items:center; justify-content:center; font-size:10.5px; font-weight:700; white-space:nowrap; ${st}">${s.label}</div>${arrow}`;
        }).join("")}
      </div>
    </div>

    <!-- Split 2-Column Body -->
    <div style="flex:1; display:flex; gap:12px; min-height:0;">
      <!-- LEFT COLUMN -->
      <div class="pa-card" style="flex:1.18; display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:34px; justify-content:space-between;">
          <span>RESUMO EXECUTIVO DOS 3 CENÁRIOS &amp; GOVERNANÇA PÓS-GO</span>
          <span class="cy">PROPOSTA AOD-2026.12</span>
        </div>
        <div style="flex:1; padding:14px; display:flex; flex-direction:column; gap:12px; justify-content:space-between;">
          <!-- 3 Scenario Cards -->
          <div style="display:grid; grid-template-columns:1fr 1.2fr 1fr; gap:10px;">
            <div style="border:1px solid #E1D8F5; border-top:4px solid #7F35FD; border-radius:7px; padding:12px; background:#FBFAFD;">
              <div style="font-size:10px; font-weight:800; color:#5A179A; text-transform:uppercase;">Otimista</div>
              <div style="font-size:22px; font-weight:800; color:#12042A; margin:5px 0 3px;">680,0 h</div>
              <div style="font-size:10.5px; color:#6B5C8E;">-20% sobre cenário base</div>
              <div style="font-size:10.5px; font-weight:700; color:#5A179A; margin-top:6px;">Valor: R$ ••••••••</div>
            </div>
            <div style="border:2px solid #1B8A5A; border-top:4px solid #1B8A5A; border-radius:7px; padding:12px; background:#F1FCF6; box-shadow:0 2px 8px rgba(27,138,90,0.12);">
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <span style="font-size:10px; font-weight:800; color:#146C45; text-transform:uppercase;">Média (Vendido)</span>
                <span class="badge b-green" style="font-size:9px; padding:2px 7px;">BASE GO</span>
              </div>
              <div style="font-size:24px; font-weight:800; color:#146C45; margin:5px 0 3px;">850,0 h</div>
              <div style="font-size:10.5px; color:#1E5C3E; font-weight:600;">R$ •••••••• (Modo Reunião ON)</div>
              <div style="font-size:10px; color:#146C45; margin-top:5px;">Cronograma congelado: 12 semanas</div>
            </div>
            <div style="border:1px solid #E1D8F5; border-top:4px solid #5A179A; border-radius:7px; padding:12px; background:#FBFAFD;">
              <div style="font-size:10px; font-weight:800; color:#5A179A; text-transform:uppercase;">Pessimista</div>
              <div style="font-size:22px; font-weight:800; color:#12042A; margin:5px 0 3px;">1.020,0 h</div>
              <div style="font-size:10.5px; color:#6B5C8E;">+20% margem contingência</div>
              <div style="font-size:10.5px; font-weight:700; color:#5A179A; margin-top:6px;">Valor: R$ ••••••••</div>
            </div>
          </div>

          <!-- Audit Trail Card -->
          <div style="background:#F8F5FE; border:1px solid #DDD1F6; border-radius:7px; padding:11px 14px;">
            <div style="font-size:10px; font-weight:800; color:#5A179A; text-transform:uppercase; margin-bottom:7px;">TRILHA DE AUDITORIA &amp; RESPONSÁVEIS DA APROVAÇÃO</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px 16px; font-size:11.5px; color:#231342;">
              <div><span style="color:#6B5C8E; font-weight:600;">PM Criador:</span> <b>Carla Mendes</b></div>
              <div><span style="color:#6B5C8E; font-weight:600;">Analista:</span> <b>Bruno Oliveira</b></div>
              <div><span style="color:#6B5C8E; font-weight:600;">Validador Técnico:</span> <b>Ana Martins (ARC06)</b></div>
              <div><span style="color:#6B5C8E; font-weight:600;">Aprovação SDM:</span> <b>Diretoria Executiva</b></div>
              <div><span style="color:#6B5C8E; font-weight:600;">Data Go:</span> <b>28/12/2026</b></div>
              <div><span style="color:#6B5C8E; font-weight:600;">SLA Pré-Vendas:</span> <b style="color:#146C45;">14,0 h úteis (no prazo)</b></div>
            </div>
          </div>

          <!-- WBS Governance Block -->
          <div style="background:#FFFFFF; border:1.5px solid #C8B4F2; border-radius:7px; padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <span style="font-size:11.5px; font-weight:800; color:#12042A;">Código WBS do Projeto</span>
              <span class="badge b-green-soft">Vinculado ao Faturamento &amp; Pós-Go</span>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
              <div class="pa-input" style="flex:1; height:38px; font-size:13.5px; font-weight:800; color:#5A179A; background:#F6F2FE; border:1.5px solid #7F35FD; letter-spacing:0.4px;">WBS-D365-2026-012</div>
              <div class="btn-primary" style="height:38px; padding:0 22px;">Salvar WBS</div>
            </div>
            <div style="font-size:10px; color:#6B5C8E;">Identificador oficial utilizado na abertura do projeto, apontamento de horas e reconciliação ERP.</div>
          </div>

          <!-- Summary Checklist Row -->
          <div style="display:flex; gap:10px;">
            <div style="flex:1; background:#F3EEFF; border:1px solid #D9C9FA; border-radius:6px; padding:9px 12px; display:flex; align-items:center; gap:8px;">
              <span class="pa-chk checked" style="width:18px; height:18px; font-size:11px;">✓</span>
              <span style="font-size:11px; font-weight:700; color:#2E1C54;">PO Assinada anexada ao repositório</span>
            </div>
            <div style="flex:1; background:#F3EEFF; border:1px solid #D9C9FA; border-radius:6px; padding:9px 12px; display:flex; align-items:center; gap:8px;">
              <span class="pa-chk checked" style="width:18px; height:18px; font-size:11px;">✓</span>
              <span style="font-size:11px; font-weight:700; color:#2E1C54;">Baseline técnica congelada (v1.0)</span>
            </div>
          </div>

          <!-- Big Cyan CTA -->
          <div class="btn-cyan" style="height:44px; font-size:13.5px; border-radius:7px; box-shadow:0 3px 10px rgba(0,184,217,0.28); cursor:pointer;">
            Alocar Time Nominal &amp; Abrir Execução Pós-Go →
          </div>
        </div>
      </div>

      <!-- RIGHT COLUMN -->
      <div class="pa-card" style="flex:0.92; display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:34px; justify-content:space-between;">
          <span>REPOSITÓRIO DE ANEXOS DE SUPORTE, PO (GO) &amp; DECISÃO</span>
          <span class="cy">3 ARQUIVOS</span>
        </div>
        <div style="flex:1; padding:14px; display:flex; flex-direction:column; gap:12px;">
          <!-- Upload Controls -->
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; background:#F8F5FE; border:1px solid #DFD4F6; border-radius:7px; padding:10px 12px;">
            <div style="display:flex; flex-direction:column; gap:4px;">
              <span style="font-size:9.5px; font-weight:800; color:#5A179A; text-transform:uppercase;">CATEGORIA DO ANEXO</span>
              ${paDropdown("PO — Pedido de Compra (Go)", 230)}
            </div>
            <div class="btn-primary" style="height:34px; padding:0 16px; margin-top:14px; white-space:nowrap;">+ Anexar Arquivo</div>
          </div>

          <!-- Attached Files -->
          <div style="display:flex; flex-direction:column; gap:9px;">
            ${files.map(f => `
              <div style="display:flex; align-items:center; gap:11px; padding:11px 12px; border-radius:7px; border:${f.isGo ? "1.5px solid #1B8A5A" : "1px solid #E1D8F5"}; background:${f.isGo ? "#F1FCF6" : "#FFFFFF"};">
                <div style="width:36px; height:36px; border-radius:7px; background:${f.isGo ? "#1B8A5A" : "#EFE9FD"}; color:${f.isGo ? "#FFFFFF" : "#5A179A"}; display:flex; align-items:center; justify-content:center; font-size:10px; font-weight:800; flex-shrink:0;">
                  ${f.name.endsWith(".xlsx") ? "XLSX" : "PDF"}
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:11.5px; font-weight:800; color:#12042A; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${f.name}</div>
                  <div style="display:flex; align-items:center; gap:7px; margin-top:4px;">
                    <span class="badge ${f.tagCls}" style="font-size:9.5px; padding:2px 8px;">${f.tag}</span>
                    <span style="font-size:10.5px; font-weight:700; color:#4A3578;">${f.size}</span>
                    <span style="font-size:10px; color:#7A6B9E;">• ${f.date}</span>
                  </div>
                </div>
                <div class="btn-soft" style="padding:6px 13px; flex-shrink:0;">Baixar</div>
              </div>
            `).join("")}
          </div>

          <!-- Decision Record -->
          <div style="margin-top:auto; background:#1B063B; border:1px solid #421C7D; border-radius:8px; padding:14px; color:#FFFFFF; display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <span style="font-size:10px; font-weight:800; color:#7FF0FF; text-transform:uppercase; letter-spacing:0.4px;">PARECER EXECUTIVO DE APROVAÇÃO (GO)</span>
              <span class="badge b-green" style="font-size:9.5px;">HOMOLOGADO</span>
            </div>
            <div style="font-size:11.5px; line-height:1.45; color:#EAE3FA;">
              Proposta aprovada formalmente via Pedido de Compra <b>PO-45009812</b> pela diretoria da Rede Logística Brasil. Escopo técnico baseado 100% em <b>Dynamics 365 Customer Service &amp; Copilot Studio</b>. Alocação nominal liberada para kickoff em 05/01/2027.
            </div>
            <div style="display:flex; align-items:center; justify-content:space-between; border-top:1px solid #39156E; padding-top:8px; font-size:10px; color:#B9A7EB;">
              <span>Registrado em 28/12/2026 às 16:42</span>
              <span style="color:#7FF0FF; font-weight:700;">Assinatura Digital Estimatix ✓</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>`;

  return renderHtmlToPng("07.html", "07-aprovacao-governanca-go-wbs.png", wrapPage(html));
}

/* ==========================================================================
 * 08 — ScrLifecycle + ScrNaturalSearch — Funil & Assistente IA
 * ========================================================================== */
function buildScreen08() {
  const funnel = [
    { stage: "1. Em Estimativa", count: 2, hrs: "610h", pct: 43, color: "#7F35FD", badge: "b-lav" },
    { stage: "2. Em Validação Técnica", count: 2, hrs: "540h", pct: 38, color: "#5A179A", badge: "b-lav" },
    { stage: "3. Em Revisão SDM", count: 1, hrs: "320h", pct: 23, color: "#00B8D9", badge: "b-cyan" },
    { stage: "4. Enviada ao Cliente", count: 1, hrs: "340h", pct: 24, color: "#9B6BFF", badge: "b-violet" },
    { stage: "5. Aprovados — Go", count: 4, hrs: "1.420h", pct: 100, color: "#1B8A5A", badge: "b-green" },
    { stage: "6. Encerrados — No-Go", count: 2, hrs: "250h", pct: 18, color: "#B42318", badge: "b-red-soft" }
  ];

  const benchRows = [
    { name: "Elena Rocha (AD03)", free: "64,0 h", pct: "60%", note: "Livre p/ QA & Power BI" },
    { name: "Diego Costa (AD04)", free: "48,0 h", pct: "70%", note: "Janela 2ª quinzena" },
    { name: "Bruno Oliveira (AD05)", free: "24,0 h", pct: "85%", note: "Apoio levantamento" }
  ];

  const goProjects = [
    { code: "AOD-2026.12", name: "Rede Logística Brasil — Omnichannel", pct: 18, status: "Kickoff" },
    { code: "AOD-2026.09", name: "Grupo Orion — Field Service D365", pct: 64, status: "Execução" },
    { code: "AOD-2026.06", name: "CoopAgro Sul — Portal Power Pages", pct: 82, status: "Homolog." },
    { code: "AOD-2026.03", name: "Varejo Prime — Sales & Copilot", pct: 41, status: "Execução" }
  ];

  const html = `
  ${renderHubHeader({
    activeTab: "Funil",
    statusText: "Funil executivo e Assistente IA atualizados em tempo real sobre as 6 etapas comerciais.",
    pushCount: 2,
    privacyOn: true
  })}
  <div style="flex:1; display:flex; flex-direction:column; gap:12px; padding:12px 16px; overflow:hidden;">
    <!-- Top 4 KPI Cards -->
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-lbl">Total no Pipeline</div>
        <div class="kpi-val">12 orçamentos</div>
        <div class="kpi-sub"><b>3.480,0 h</b> estimadas no portfólio</div>
      </div>
      <div class="kpi-card green">
        <div class="kpi-lbl">Taxa de Conversão Go</div>
        <div class="kpi-val">66,7%</div>
        <div class="kpi-sub"><b>4 Go</b> aprovados / <b>2 No-Go</b> encerrados</div>
      </div>
      <div class="kpi-card cyan">
        <div class="kpi-lbl">SLA Médio de Pré-Vendas</div>
        <div class="kpi-val">13,8 h úteis</div>
        <div class="kpi-sub"><b>1,7 d útil</b> (meta Semantix: ≤ 2,0 d)</div>
      </div>
      <div class="kpi-card dark">
        <div class="kpi-lbl">Capacidade Disponível (Bench)</div>
        <div class="kpi-val">136,0 h no mês</div>
        <div class="kpi-sub">3 consultores com folga operacional</div>
      </div>
    </div>

    <!-- Split 2-Column Workspace -->
    <div style="flex:1; display:flex; gap:12px; min-height:0;">
      <!-- LEFT: FUNIL COMERCIAL EM 6 ETAPAS -->
      <div class="pa-card" style="flex:0.95; display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:34px; justify-content:space-between;">
          <span>FUNIL COMERCIAL EM 6 ETAPAS</span>
          <span class="cy">3.480,0 H TOTAIS</span>
        </div>
        <div style="flex:1; padding:14px 16px; display:flex; flex-direction:column; justify-content:space-between; gap:10px;">
          <div style="display:flex; flex-direction:column; gap:14px;">
            ${funnel.map(f => `
              <div style="display:flex; flex-direction:column; gap:5px;">
                <div style="display:flex; align-items:center; justify-content:space-between;">
                  <span style="font-size:12px; font-weight:700; color:#12042A;">${f.stage}</span>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="badge ${f.badge}" style="font-size:10px; padding:2px 8px;">${f.count} ${f.count === 1 ? "item" : "itens"}</span>
                    <span style="font-size:12px; font-weight:800; color:#2E1C54; min-width:52px; text-align:right;">${f.hrs}</span>
                  </div>
                </div>
                <div style="height:18px; background:#F0EAF9; border-radius:999px; overflow:hidden; position:relative;">
                  <div style="height:100%; width:${f.pct}%; background:${f.color}; border-radius:999px; display:flex; align-items:center; justify-content:flex-end; padding-right:8px; color:#FFFFFF; font-size:9.5px; font-weight:800;">
                    ${f.pct >= 28 ? `${f.count} • ${f.hrs}` : ""}
                  </div>
                </div>
              </div>
            `).join("")}
          </div>

          <!-- Highlights Footer inside Funnel Card -->
          <div style="background:#F8F5FE; border:1px solid #DFD4F6; border-radius:8px; padding:11px 14px; display:flex; align-items:center; justify-content:space-between;">
            <div>
              <div style="font-size:10px; font-weight:800; color:#5A179A; text-transform:uppercase;">Indicadores de Conversão</div>
              <div style="font-size:11.5px; color:#231342; margin-top:2px;">Ticket médio (Go): <b>355,0 h</b> • Pipeline aberto: <b>1.810,0 h</b></div>
            </div>
            <span class="badge b-green-soft" style="font-size:10.5px; padding:5px 11px;">Meta Trimestral: +12%</span>
          </div>

          <!-- Stage Mix Note -->
          <div style="display:flex; align-items:center; justify-content:space-between; font-size:10.5px; color:#6B5C8E; border-top:1px solid #ECE6F7; padding-top:9px;">
            <span>Tecnologia base: <b>Dynamics 365 &amp; Power Platform</b></span>
            <span style="color:#5A179A; font-weight:700;">Valores protegidos (Reunião: ON)</span>
          </div>
        </div>
      </div>

      <!-- RIGHT: ASSISTENTE IA EM LINGUAGEM NATURAL -->
      <div class="pa-card" style="flex:1.15; display:flex; flex-direction:column; overflow:hidden;">
        <div class="tbl-hdr" style="height:34px; justify-content:space-between;">
          <span>ASSISTENTE IA EM LINGUAGEM NATURAL</span>
          <span class="cy">DADOS AO VIVO</span>
        </div>
        <div style="flex:1; padding:13px 15px; display:flex; flex-direction:column; gap:10px;">
          <!-- Query Box -->
          <div style="display:flex; gap:8px; align-items:center;">
            <div class="pa-input" style="flex:1; height:40px; font-size:11.5px; font-weight:600; color:#12042A; background:#FBFAFD; border:1.5px solid #7F35FD; padding:0 12px;">
              "Quais profissionais têm disponibilidade em bench neste mês e qual o avanço dos projetos em Go?"
            </div>
            <div class="btn-primary" style="height:40px; padding:0 20px; font-size:12px; flex-shrink:0;">Consultar</div>
          </div>

          <!-- Quick Chips -->
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span style="font-size:10px; font-weight:800; color:#6B5C8E; text-transform:uppercase; margin-right:2px;">Perguntas rápidas:</span>
            <span class="badge b-violet" style="padding:5px 11px; font-size:10.5px;">Disponibilidade Bench</span>
            <span class="badge b-lav" style="padding:5px 11px; font-size:10.5px;">Alertas Sobrecarga &gt;100%</span>
            <span class="badge b-lav" style="padding:5px 11px; font-size:10.5px;">SLA Analistas</span>
            <span class="badge b-lav" style="padding:5px 11px; font-size:10.5px;">Projetos em Go</span>
          </div>

          <!-- Structured AI Response Card -->
          <div style="flex:1; background:#F9F6FE; border:1.5px solid #D3C0FA; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; gap:10px;">
            <div style="display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #E2D8F6; padding-bottom:7px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="badge b-cyan" style="font-size:9.5px; padding:2px 8px;">RESPOSTA IA</span>
                <span style="font-size:11.5px; font-weight:800; color:#12042A;">Resumo em Tempo Real — Bench &amp; Entregas Go</span>
              </div>
              <span style="font-size:9.5px; font-weight:700; color:#6B5C8E;">Fonte: Dataverse • 12 registros</span>
            </div>

            <div style="font-size:11.5px; color:#231342; line-height:1.4;">
              Identifiquei <b style="color:#5A179A;">136,0 h livres em bench</b> neste mês distribuídas entre 3 consultores e <b>4 projetos ativos em etapa Go</b> com avanço médio ponderado de <b style="color:#146C45;">51,3%</b>:
            </div>

            <!-- Bench Mini-Table -->
            <div style="background:#FFFFFF; border:1px solid #E1D8F5; border-radius:6px; overflow:hidden;">
              <div style="background:#25084A; color:#FFFFFF; font-size:9.5px; font-weight:800; padding:5px 10px; display:flex; justify-content:space-between;">
                <span>CONSULTOR EM BENCH</span>
                <span style="color:#7FF0FF;">HORAS LIVRES • ALOCAÇÃO • NOTA</span>
              </div>
              ${benchRows.map((b, i) => `
                <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 10px; font-size:11px; border-bottom:${i < benchRows.length - 1 ? "1px solid #EFEAF9" : "none"};">
                  <span style="font-weight:700; color:#12042A;">${b.name}</span>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span class="badge b-cyan" style="font-size:9.5px; padding:2px 8px;">${b.free}</span>
                    <span style="font-size:10.5px; font-weight:700; color:#5A179A; width:34px; text-align:right;">${b.pct}</span>
                    <span style="font-size:10px; color:#6B5C8E; width:126px; text-align:right;">${b.note}</span>
                  </div>
                </div>
              `).join("")}
            </div>

            <!-- Go Projects Progress -->
            <div style="background:#FFFFFF; border:1px solid #E1D8F5; border-radius:6px; padding:8px 10px; display:flex; flex-direction:column; gap:7px;">
              <div style="font-size:9.5px; font-weight:800; color:#146C45; text-transform:uppercase;">ANDAMENTO DOS 4 PROJETOS EM GO (1.420,0 H)</div>
              ${goProjects.map(p => `
                <div style="display:flex; align-items:center; gap:10px;">
                  <span style="font-size:10px; font-weight:800; color:#5A179A; width:82px; flex-shrink:0;">${p.code}</span>
                  <span style="font-size:10.5px; font-weight:600; color:#231342; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</span>
                  <div style="width:110px; height:9px; background:#EAF5EF; border-radius:999px; overflow:hidden; flex-shrink:0;">
                    <div style="height:100%; width:${p.pct}%; background:#1B8A5A; border-radius:999px;"></div>
                  </div>
                  <span style="font-size:10.5px; font-weight:800; color:#146C45; width:34px; text-align:right;">${p.pct}%</span>
                  <span class="badge b-green-soft" style="font-size:9px; padding:2px 7px; width:64px;">${p.status}</span>
                </div>
              `).join("")}
            </div>

            <div style="font-size:10px; color:#6B5C8E; margin-top:auto;">
              Sugestão IA: realocar <b>Elena Rocha (AD03)</b> para apoiar os testes SIT de <b>AOD-2026.12</b> e manter a entrega de <b>CoopAgro Sul</b> acima de 80%.
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>`;

  return renderHtmlToPng("08.html", "08-funil-executivo-assistente-ia.png", wrapPage(html));
}

function main() {
  ensureDir(OUT_DIR);
  ensureDir(TMP_DIR);

  const results = [
    buildScreen05(),
    buildScreen06(),
    buildScreen07(),
    buildScreen08()
  ];

  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  console.log("Batch 2 rendered successfully:");
  for (const r of results) {
    console.log(`  ${r.name}: ${r.bytes} bytes (${(r.bytes / 1024).toFixed(1)} KB)`);
  }
}

main();
