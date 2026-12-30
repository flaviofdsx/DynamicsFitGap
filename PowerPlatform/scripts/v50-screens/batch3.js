"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const {
  DIAMOND_SVG,
  renderHubHeader,
  renderWorkspaceHeader,
  paDropdown,
  wrapPage
} = require("./sharedChrome");

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT_DIR = path.resolve(__dirname, "..", "..", "..", "docs", "images", "v50");
const TMP_DIR = path.resolve(__dirname, "_tmp_batch3");

const EXTRA_CSS = `
  .subtab-bar { display: flex; align-items: center; justify-content: space-between; margin: 10px 16px 8px; gap: 10px; }
  .subtabs { display: flex; align-items: center; gap: 6px; background: #F1ECFA; border: 1px solid #DFD5F5; border-radius: 7px; padding: 3px; }
  .subtab { padding: 6px 14px; border-radius: 5px; font-size: 11.5px; font-weight: 600; color: #4A3578; white-space: nowrap; }
  .subtab.active { background: #5A179A; color: #FFFFFF; font-weight: 700; box-shadow: 0 1px 3px rgba(90,23,154,0.3); }
  .month-nav { display: inline-flex; align-items: center; gap: 8px; background: #FFFFFF; border: 1px solid #C6B6EE; border-radius: 6px; padding: 0 10px; height: 32px; font-weight: 700; color: #12042A; font-size: 11.5px; }
  .month-arrow { width: 20px; height: 20px; border-radius: 4px; background: #F3EEFF; color: #5A179A; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; }

  .avatar { width: 32px; height: 32px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #FFFFFF; flex-shrink: 0; }
  .av-purple { background: #5A179A; }
  .av-violet { background: #7F35FD; }
  .av-cyan { background: #007A99; }
  .av-green { background: #1B8A5A; }
  .av-slate { background: #4F456B; }
  .av-red { background: #B42318; }

  .wk-pill { display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 26px; border-radius: 5px; font-size: 10.5px; font-weight: 700; border: 1px solid transparent; }
  .wk-ok { background: #E3F7EE; color: #146C45; border-color: #A8E4C7; }
  .wk-low { background: #EAF5FF; color: #0E5A8A; border-color: #B4DCFA; }
  .wk-over { background: #FEECEB; color: #A61B1B; border-color: #F5B5B0; }
  .wk-vac { background: #D9FAFF; color: #005E75; border-color: #7FF0FF; font-weight: 800; }
  .wk-zero { background: #F1EEF7; color: #5F547B; border-color: #DCD4EE; }

  .prog-track { height: 7px; background: #EDE7FA; border-radius: 999px; overflow: hidden; }
  .prog-fill { height: 100%; border-radius: 999px; }

  .step-num-btn { width: 32px; height: 28px; border-radius: 5px; border: 1px solid #C6B6EE; background: #F5F1FC; color: #5A179A; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
  .step-pct-box { width: 52px; height: 28px; border-radius: 5px; border: 1.5px solid #7F35FD; background: #FFFFFF; color: #12042A; font-size: 11.5px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }

  .go-card { background: #FFFFFF; border: 1px solid #E2D9F5; border-radius: 7px; padding: 9px 11px; display: flex; flex-direction: column; gap: 5px; }
  .go-card.active { background: #F7F2FF; border: 1.5px solid #7F35FD; box-shadow: 0 2px 6px rgba(127,53,253,0.12); }

  .info-banner { background: #F3EEFF; border: 1px solid #D3C0FA; border-left: 4px solid #5A179A; border-radius: 7px; padding: 9px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 11px; color: #2D1859; }
`;

function injectExtraCss(html) {
  return html.replace("</style>", `${EXTRA_CSS}</style>`);
}

function renderCapacityRow({ initials, avClass, name, role, dispMain, dispSub, alloc, pctLabel, pctBadgeClass, weeks, projectsHtml, actionLabel = "Editar", highlightRow = false }) {
  return `
  <div style="display:flex;align-items:center;padding:0 12px;height:66px;border-bottom:1px solid #ECE5FA;background:${highlightRow ? "#FFF8F7" : "#FFFFFF"};font-size:11.5px;">
    <div style="width:205px;display:flex;align-items:center;gap:9px;padding-right:8px;">
      <div class="avatar ${avClass}">${initials}</div>
      <div style="min-width:0;">
        <div style="font-weight:700;color:#12042A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
        <div style="font-size:10px;color:#6A5B8D;font-weight:600;margin-top:1px;">${role}</div>
      </div>
    </div>
    <div style="width:98px;">
      <div style="font-weight:700;color:#12042A;">${dispMain}</div>
      ${dispSub ? `<div style="font-size:9.5px;color:#007A99;font-weight:700;margin-top:1px;">${dispSub}</div>` : `<div style="font-size:9.5px;color:#7E70A0;margin-top:1px;">20 dias úteis</div>`}
    </div>
    <div style="width:78px;font-weight:700;color:#2E1C5A;">${alloc}</div>
    <div style="width:72px;">
      <span class="badge ${pctBadgeClass}" style="min-width:52px;">${pctLabel}</span>
    </div>
    <div style="width:280px;display:flex;align-items:center;gap:6px;justify-content:center;">
      ${weeks.map(w => `<span class="wk-pill ${w.cls}">${w.txt}</span>`).join("")}
    </div>
    <div style="flex:1;padding:0 12px;font-size:10.5px;line-height:1.38;color:#301E5C;">
      ${projectsHtml}
    </div>
    <div style="width:82px;display:flex;justify-content:flex-end;">
      <div class="btn-soft" style="padding:5px 10px;font-size:10.5px;">${actionLabel}</div>
    </div>
  </div>`;
}

function buildScreen09() {
  const inner = `
  ${renderHubHeader({
    activeTab: "Capacity & KPIs",
    statusText: "Calendário mensal calculado descontando feriados e férias programadas • Planilha WBS pronta p/ Timesheet.",
    pushCount: 2,
    privacyOn: true
  })}
  <div class="subtab-bar">
    <div class="subtabs">
      <div class="subtab active">1. Calendário de Capacity (Time)</div>
      <div class="subtab">2. KPIs de Analistas (Orçamentos)</div>
      <div class="subtab">3. Férias &amp; Ausências</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;">
      <div class="month-nav">
        <span class="month-arrow">◀</span>
        <span style="min-width:104px;text-align:center;">Janeiro / 2027</span>
        <span class="month-arrow">▶</span>
      </div>
      <div class="btn-green" style="height:32px;padding:0 14px;font-size:11px;">Exportar Capacity (.xlsx)</div>
      <div class="btn-cyan" style="height:32px;padding:0 14px;font-size:11px;">+ Nova Alocação Nominal</div>
    </div>
  </div>

  <div class="kpi-row" style="margin:0 16px 10px;">
    <div class="kpi-card">
      <div class="kpi-lbl">Capacidade Líquida no Mês</div>
      <div class="kpi-val">640,0 h</div>
      <div class="kpi-sub">4 profissionais produtivos • descontando férias</div>
    </div>
    <div class="kpi-card cyan">
      <div class="kpi-lbl">Horas Alocadas (Projetos Go)</div>
      <div class="kpi-val" style="color:#007A99;">516,0 h</div>
      <div class="kpi-sub">Ocupação média: <b>80,6%</b> • 2 projetos ativos</div>
    </div>
    <div class="kpi-card green">
      <div class="kpi-lbl">Saldo Livre / Bench Disponível</div>
      <div class="kpi-val">144,0 h</div>
      <div class="kpi-sub">AD: 88h • ARC: 32h • PM: 24h (SDM Base 0%)</div>
    </div>
    <div class="kpi-card" style="border-left-color:#B42318;">
      <div class="kpi-lbl" style="color:#B42318;">Alertas de Sobrecarga (&gt;100%)</div>
      <div class="kpi-val" style="color:#B42318;">1 profissional</div>
      <div class="kpi-sub">Acima de 100% ou conflito de férias</div>
    </div>
  </div>

  <div class="pa-card" style="margin:0 16px 10px;flex:1;display:flex;flex-direction:column;overflow:hidden;">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#FBFAFD;border-bottom:1px solid #E5DDF5;">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:12px;font-weight:800;color:#12042A;">Grade Semanal de Alocação Nominal — Janeiro / 2027</span>
        <span class="badge b-lav">Feriado: 01/01 Confraternização Universal</span>
      </div>
      <div style="display:flex;align-items:center;gap:12px;font-size:10px;font-weight:700;color:#4E3B7A;">
        <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#E3F7EE;border:1px solid #A8E4C7;"></span>Ideal (70–100%)</span>
        <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#EAF5FF;border:1px solid #B4DCFA;"></span>Bench (&lt;70%)</span>
        <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#D9FAFF;border:1px solid #7FF0FF;"></span>Férias</span>
        <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:2px;background:#FEECEB;border:1px solid #F5B5B0;"></span>Sobrecarga (&gt;100%)</span>
      </div>
    </div>

    <div class="tbl-hdr" style="border-radius:0;">
      <div style="width:205px;">Profissional &amp; Cargo</div>
      <div style="width:98px;">Disp. Líq.</div>
      <div style="width:78px;">Alocado</div>
      <div style="width:72px;">% Ocup.</div>
      <div style="width:280px;display:flex;gap:6px;justify-content:center;text-align:center;">
        <span style="width:48px;">Sem 1</span>
        <span style="width:48px;">Sem 2</span>
        <span style="width:48px;">Sem 3</span>
        <span style="width:48px;">Sem 4</span>
        <span style="width:48px;">Sem 5</span>
      </div>
      <div style="flex:1;padding:0 12px;">Projetos em Go &amp; <span class="cy">Código WBS</span></div>
      <div style="width:82px;text-align:right;">Ação</div>
    </div>

    <div style="display:flex;flex:1;overflow:hidden;">
      <div style="flex:1;display:flex;flex-direction:column;">
        ${renderCapacityRow({
          initials: "AM",
          avClass: "av-purple",
          name: "Ana Martins",
          role: "ARC06 • Arquiteta D365",
          dispMain: "160h",
          dispSub: "Base 100%",
          alloc: "136h",
          pctLabel: "85%",
          pctBadgeClass: "b-green-soft",
          weeks: [
            { txt: "85%", cls: "wk-ok" },
            { txt: "85%", cls: "wk-ok" },
            { txt: "85%", cls: "wk-ok" },
            { txt: "85%", cls: "wk-ok" },
            { txt: "85%", cls: "wk-ok" }
          ],
          projectsHtml: `<b>AOD-2026.12</b> <span style="color:#5A179A;font-weight:700;">[WBS-D365-2026-012]</span> (50%)<br/><b>AOD-2026.10</b> <span style="color:#5A179A;font-weight:700;">[WBS-CRM-010]</span> (35%)`
        })}
        ${renderCapacityRow({
          initials: "BO",
          avClass: "av-red",
          name: "Bruno Oliveira",
          role: "AD05 • Consultor Sênior",
          dispMain: "120h",
          dispSub: "5d férias (Sem 3)",
          alloc: "136h",
          pctLabel: "113%",
          pctBadgeClass: "b-red",
          highlightRow: true,
          weeks: [
            { txt: "120%", cls: "wk-over" },
            { txt: "120%", cls: "wk-over" },
            { txt: "FÉR", cls: "wk-vac" },
            { txt: "110%", cls: "wk-over" },
            { txt: "110%", cls: "wk-over" }
          ],
          projectsHtml: `<b>AOD-2026.12</b> <span style="color:#5A179A;font-weight:700;">[WBS-D365-2026-012]</span> (100%)<br/><span style="color:#A61B1B;font-weight:700;">⚠ Rebalancear 16h p/ Diego Costa (AD04)</span>`,
          actionLabel: "Ajustar"
        })}
        ${renderCapacityRow({
          initials: "DC",
          avClass: "av-cyan",
          name: "Diego Costa",
          role: "AD04 • Analista Pleno",
          dispMain: "160h",
          dispSub: "Base 100%",
          alloc: "96h",
          pctLabel: "60%",
          pctBadgeClass: "b-lav",
          weeks: [
            { txt: "60%", cls: "wk-low" },
            { txt: "60%", cls: "wk-low" },
            { txt: "60%", cls: "wk-low" },
            { txt: "60%", cls: "wk-low" },
            { txt: "60%", cls: "wk-low" }
          ],
          projectsHtml: `<b>AOD-2026.12</b> <span style="color:#5A179A;font-weight:700;">[WBS-D365-2026-012]</span> (60%)<br/><span style="color:#0E5A8A;font-weight:700;">• Saldo Bench: 64h disponíveis</span>`
        })}
        ${renderCapacityRow({
          initials: "CM",
          avClass: "av-green",
          name: "Carla Mendes",
          role: "PM04 • Gerente de Projetos",
          dispMain: "160h",
          dispSub: "Base 100%",
          alloc: "120h",
          pctLabel: "75%",
          pctBadgeClass: "b-green-soft",
          weeks: [
            { txt: "75%", cls: "wk-ok" },
            { txt: "75%", cls: "wk-ok" },
            { txt: "75%", cls: "wk-ok" },
            { txt: "75%", cls: "wk-ok" },
            { txt: "75%", cls: "wk-ok" }
          ],
          projectsHtml: `<b>AOD-2026.12</b> <span style="color:#5A179A;font-weight:700;">[WBS-D365-2026-012]</span> (50%)<br/><b>AOD-2026.10</b> <span style="color:#5A179A;font-weight:700;">[WBS-CRM-010]</span> (25%)`
        })}
        ${renderCapacityRow({
          initials: "DE",
          avClass: "av-slate",
          name: "Diretoria Executiva",
          role: "SDM • Governança",
          dispMain: "0h",
          dispSub: "Base 0%",
          alloc: "Governança",
          pctLabel: "0%",
          pctBadgeClass: "b-slate",
          weeks: [
            { txt: "0%", cls: "wk-zero" },
            { txt: "0%", cls: "wk-zero" },
            { txt: "0%", cls: "wk-zero" },
            { txt: "0%", cls: "wk-zero" },
            { txt: "0%", cls: "wk-zero" }
          ],
          projectsHtml: `<span style="color:#5B4B80;font-weight:600;">Conta executiva (<b>CapacidadeBasePct = 0%</b> — não infla o saldo de Bench)</span>`,
          actionLabel: "Config."
        })}
        <div style="margin-top:auto;padding:9px 12px;background:#F7F4FC;border-top:1px solid #DFD5F5;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#3E2A6B;">
          <div><b>Resumo Consolidado (5 contas • 4 produtivas):</b>&nbsp; Disp. Líquida: <b>600h + 40h buffer</b>&nbsp;•&nbsp; Alocado nominal: <b>488h (projetos) + 28h apoio</b>&nbsp;•&nbsp; Férias descontadas: <b>40h (5 dias úteis)</b></div>
          <div style="color:#16794D;font-weight:700;">✓ Pronto p/ exportação Timesheet WBS (.xlsx)</div>
        </div>
      </div>
      <div class="pa-scrollbar"><span>▲</span><div class="pa-scroll-thumb"></div><span>▼</span></div>
    </div>
  </div>

  <div class="info-banner" style="margin:0 16px 12px;">
    <div><b>Exportação Capacity (.xlsx) — Layout Timesheet:</b> Colunas padronizadas com <code>Código WBS</code>, <code>ID Proposta AOD</code>, <code>Profissional</code>, <code>Faixa</code>, <code>Horas Líquidas</code>, <code>Férias/Feriados</code> e <code>Alocação Semanal (Sem 1–5)</code>. Valores financeiros (R$) permanecem ocultos no Modo Reunião.</div>
    <span class="badge b-cyan" style="padding:4px 10px;">Sem Dados Financeiros</span>
  </div>`;

  return injectExtraCss(wrapPage(inner));
}

function buildScreen10() {
  const rows = [
    {
      initials: "BO", avClass: "av-purple", name: "Bruno Oliveira", email: "bruno.oliveira@semantix.ai",
      band: "AD05", active: "2 ativos", delivered: "6", hours: "2.180,0 h",
      sla: "11,4 h úteis", slaSub: "1,4 d úteis", slaCls: "b-green-soft",
      reg: "91,7%", regCls: "b-green-soft",
      gonogo: "4 Go / 1 No-Go", conv: 80, convColor: "#1B8A5A"
    },
    {
      initials: "DC", avClass: "av-cyan", name: "Diego Costa", email: "diego.costa@semantix.ai",
      band: "AD04", active: "1 ativo", delivered: "5", hours: "1.460,0 h",
      sla: "14,2 h úteis", slaSub: "1,8 d úteis", slaCls: "b-green-soft",
      reg: "88,0%", regCls: "b-green-soft",
      gonogo: "3 Go / 1 No-Go", conv: 75, convColor: "#7F35FD"
    },
    {
      initials: "ER", avClass: "av-violet", name: "Elena Rocha", email: "elena.rocha@semantix.ai",
      band: "AD03", active: "1 ativo", delivered: "4", hours: "980,0 h",
      sla: "17,6 h úteis", slaSub: "2,2 d úteis", slaCls: "b-amber",
      reg: "85,0%", regCls: "b-lav",
      gonogo: "2 Go / 1 No-Go", conv: 67, convColor: "#007A99"
    },
    {
      initials: "AM", avClass: "av-green", name: "Ana Martins", email: "ana.martins@semantix.ai",
      band: "ARC06", active: "0 ativos", delivered: "3", hours: "1.220,0 h",
      sla: "12,0 h úteis", slaSub: "1,5 d úteis", slaCls: "b-green-soft",
      reg: "94,2%", regCls: "b-green-soft",
      gonogo: "3 Go / 0 No-Go", conv: 100, convColor: "#1B8A5A"
    }
  ];

  const inner = `
  ${renderHubHeader({
    activeTab: "Capacity & KPIs",
    statusText: "Indicadores de eficiência de pré-vendas calculados em horas comerciais úteis (8h/dia útil, seg–sex, sem feriados).",
    pushCount: 2,
    privacyOn: true
  })}
  <div class="subtab-bar">
    <div class="subtabs">
      <div class="subtab">1. Calendário de Capacity (Time)</div>
      <div class="subtab active">2. KPIs de Analistas (Orçamentos)</div>
      <div class="subtab">3. Férias &amp; Ausências</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;">
      ${paDropdown("Últimos 90 dias (Q4/2026)", 200)}
      ${paDropdown("Todas as Faixas (AD/ARC)", 190)}
      <div class="btn-green" style="height:34px;padding:0 14px;font-size:11px;">Exportar KPIs (.xlsx)</div>
    </div>
  </div>

  <div class="kpi-row" style="margin:0 16px 10px;">
    <div class="kpi-card">
      <div class="kpi-lbl">Em Estimativa Agora</div>
      <div class="kpi-val">4 orçamentos</div>
      <div class="kpi-sub">Distribuídos entre AD03, AD04 e AD05</div>
    </div>
    <div class="kpi-card cyan">
      <div class="kpi-lbl">Propostas Entregues</div>
      <div class="kpi-val" style="color:#007A99;">18 orçamentos</div>
      <div class="kpi-sub"><b>5.840,0 h</b> dimensionadas no período</div>
    </div>
    <div class="kpi-card green">
      <div class="kpi-lbl">Tempo Líquido Médio (SLA)</div>
      <div class="kpi-val">13,8 h úteis</div>
      <div class="kpi-sub">1,7 dias úteis (meta &le; 24h úteis)</div>
    </div>
    <div class="kpi-card dark">
      <div class="kpi-lbl">Qualidade Técnica (Sem Regressão)</div>
      <div class="kpi-val">88,9%</div>
      <div class="kpi-sub">Aprovados de primeira na Validação Técnica &amp; SDM</div>
    </div>
  </div>

  <div class="pa-card" style="margin:0 16px 10px;overflow:hidden;">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#FBFAFD;border-bottom:1px solid #E5DDF5;">
      <div style="font-size:12px;font-weight:800;color:#12042A;">Ranking &amp; Desempenho de Analistas de Pré-Vendas</div>
      <span class="badge b-lav">Calendário útil: Seg–Sex • 8h/dia • Feriados nacionais descontados</span>
    </div>
    <div class="tbl-hdr" style="border-radius:0;">
      <div style="width:235px;">Analista / Especialista</div>
      <div style="width:76px;text-align:center;">Faixa</div>
      <div style="width:94px;text-align:center;">Ativos Agora</div>
      <div style="width:82px;text-align:center;">Entregues</div>
      <div style="width:110px;text-align:right;padding-right:10px;">Horas Orçadas</div>
      <div style="width:162px;text-align:center;">SLA Médio Útil (8h/dia)</div>
      <div style="width:128px;text-align:center;">% Sem Regressão</div>
      <div style="width:130px;text-align:center;">Go / No-Go</div>
      <div style="flex:1;padding-left:10px;">Conversão</div>
    </div>
    ${rows.map(r => `
      <div style="display:flex;align-items:center;padding:0 12px;height:56px;border-bottom:1px solid #ECE5FA;font-size:11.5px;">
        <div style="width:235px;display:flex;align-items:center;gap:9px;">
          <div class="avatar ${r.avClass}">${r.initials}</div>
          <div>
            <div style="font-weight:700;color:#12042A;">${r.name}</div>
            <div style="font-size:10px;color:#6E5F91;">${r.email}</div>
          </div>
        </div>
        <div style="width:76px;text-align:center;"><span class="badge b-lav">${r.band}</span></div>
        <div style="width:94px;text-align:center;font-weight:700;color:#5A179A;">${r.active}</div>
        <div style="width:82px;text-align:center;font-weight:800;color:#12042A;">${r.delivered}</div>
        <div style="width:110px;text-align:right;padding-right:10px;font-weight:700;color:#2E1C5A;">${r.hours}</div>
        <div style="width:162px;display:flex;flex-direction:column;align-items:center;gap:2px;">
          <span class="badge ${r.slaCls}">${r.sla}</span>
          <span style="font-size:9.5px;color:#726494;font-weight:600;">${r.slaSub}</span>
        </div>
        <div style="width:128px;text-align:center;"><span class="badge ${r.regCls}" style="min-width:58px;">${r.reg}</span></div>
        <div style="width:130px;text-align:center;font-weight:700;color:#301E5C;">${r.gonogo}</div>
        <div style="flex:1;padding-left:10px;display:flex;align-items:center;gap:8px;">
          <div class="prog-track" style="flex:1;height:8px;">
            <div class="prog-fill" style="width:${r.conv}%;background:${r.convColor};"></div>
          </div>
          <span style="font-size:11px;font-weight:800;color:#12042A;min-width:36px;text-align:right;">${r.conv}%</span>
        </div>
      </div>`).join("")}
    <div style="display:flex;align-items:center;padding:0 12px;height:36px;background:#F7F4FC;font-size:11px;font-weight:800;color:#25084A;">
      <div style="width:235px;">TOTAL / MÉDIA PONDERADA</div>
      <div style="width:76px;text-align:center;">—</div>
      <div style="width:94px;text-align:center;color:#5A179A;">4 ativos</div>
      <div style="width:82px;text-align:center;">18</div>
      <div style="width:110px;text-align:right;padding-right:10px;">5.840,0 h</div>
      <div style="width:162px;text-align:center;color:#16794D;">13,8 h úteis</div>
      <div style="width:128px;text-align:center;color:#16794D;">88,9%</div>
      <div style="width:130px;text-align:center;">12 Go / 3 No-Go</div>
      <div style="flex:1;padding-left:10px;color:#16794D;">80,0% taxa global</div>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 16px 10px;">
    <div class="pa-card" style="padding:11px 14px;">
      <div style="font-size:11.5px;font-weight:800;color:#12042A;margin-bottom:8px;">Tempo Médio de Resposta (SLA) vs. Meta de 24h úteis</div>
      <div style="display:flex;flex-direction:column;gap:7px;font-size:11px;">
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:105px;font-weight:600;">Bruno (AD05)</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:47.5%;background:#1B8A5A;"></div></div><span style="width:52px;text-align:right;font-weight:700;">11,4 h</span></div>
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:105px;font-weight:600;">Ana (ARC06)</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:50%;background:#1B8A5A;"></div></div><span style="width:52px;text-align:right;font-weight:700;">12,0 h</span></div>
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:105px;font-weight:600;">Diego (AD04)</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:59%;background:#7F35FD;"></div></div><span style="width:52px;text-align:right;font-weight:700;">14,2 h</span></div>
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:105px;font-weight:600;">Elena (AD03)</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:73%;background:#D98200;"></div></div><span style="width:52px;text-align:right;font-weight:700;">17,6 h</span></div>
      </div>
    </div>
    <div class="pa-card" style="padding:11px 14px;">
      <div style="font-size:11.5px;font-weight:800;color:#12042A;margin-bottom:8px;">Taxa de Aprovação de Primeira (Sem Regressão Técnica/SDM)</div>
      <div style="display:flex;flex-direction:column;gap:7px;font-size:11px;">
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:140px;font-weight:600;">Aprovadas de 1ª</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:88.9%;background:#1B8A5A;"></div></div><span style="width:58px;text-align:right;font-weight:700;">16 (88,9%)</span></div>
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:140px;font-weight:600;">1 Ajuste Fit-Gap</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:11.1%;background:#D98200;"></div></div><span style="width:58px;text-align:right;font-weight:700;">2 (11,1%)</span></div>
        <div style="display:flex;align-items:center;gap:8px;"><span style="width:140px;font-weight:600;">Regressão Comercial</span><div class="prog-track" style="flex:1;height:10px;"><div class="prog-fill" style="width:0%;background:#B42318;"></div></div><span style="width:58px;text-align:right;font-weight:700;">0 (0,0%)</span></div>
        <div style="font-size:10px;color:#5D4C84;margin-top:2px;"><b>Meta executiva:</b> manter SLA &le; 24h úteis e regressão técnica &le; 15% por trimestre.</div>
      </div>
    </div>
  </div>

  <div class="info-banner" style="margin:0 16px 12px;">
    <div><b>Insight de Governança:</b> Todos os 4 especialistas estão <b>dentro do SLA de 24h úteis</b>. A equipe manteve <b>88,9% de aprovação de primeira</b> na Validação Técnica &amp; SDM, reduzindo retrabalho antes do envio da proposta Word ao cliente.</div>
    <span class="badge b-green-soft" style="padding:4px 10px;">Meta SLA Atendida</span>
  </div>`;

  return injectExtraCss(wrapPage(inner));
}

function renderLeftGoPanel(activeCode = "AOD-2026.12") {
  const projects = [
    {
      code: "AOD-2026.12", wbs: "WBS-D365-2026-012",
      name: "Atendimento Omnichannel & Copilot D365",
      client: "Varejo Sul S.A. • Em Desenvolvimento",
      farol: "Verde", farolCls: "b-green-soft", pct: 68.5, color: "#1B8A5A"
    },
    {
      code: "AOD-2026.10", wbs: "WBS-CRM-010",
      name: "CRM Comercial & Pipeline B2B",
      client: "Indústria Alpha • Em Homologação",
      farol: "Verde", farolCls: "b-green-soft", pct: 85.0, color: "#1B8A5A"
    },
    {
      code: "AOD-2026.07", wbs: "WBS-PWR-007",
      name: "Portal de Fornecedores Power Pages",
      client: "Grupo Horizonte • Em Desenvolvimento",
      farol: "Amarelo", farolCls: "b-amber", pct: 42.0, color: "#D98200"
    },
    {
      code: "AOD-2026.04", wbs: "WBS-BI-004",
      name: "Analytics & KPIs Executivos Fabric",
      client: "Fintech Prime • Concluído",
      farol: "Verde", farolCls: "b-green-soft", pct: 100.0, color: "#1B8A5A"
    }
  ];

  return `
  <div class="pa-card" style="width:340px;display:flex;flex-direction:column;overflow:hidden;flex-shrink:0;">
    <div style="background:#25084A;color:#FFFFFF;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;">
      <span style="font-size:12px;font-weight:800;">Projetos em Go (4)</span>
      <span class="badge b-cyan" style="padding:2px 8px;font-size:9.5px;">Pós-Go Ativo</span>
    </div>
    <div style="padding:9px 10px;border-bottom:1px solid #EAE2FA;display:flex;flex-direction:column;gap:7px;background:#FBFAFD;">
      <div class="pa-input muted" style="height:30px;font-size:11px;">Buscar por proposta, cliente ou WBS...</div>
      <div style="display:flex;align-items:center;gap:6px;">
        ${paDropdown("Todos os status", 180)}
        ${paDropdown("Todos os faróis", 132)}
      </div>
    </div>
    <div style="flex:1;padding:9px 10px;display:flex;flex-direction:column;gap:8px;overflow:hidden;background:#F7F4FC;">
      ${projects.map(p => `
        <div class="go-card ${p.code === activeCode ? "active" : ""}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:11px;font-weight:800;color:#5A179A;">${p.code}</span>
            <span class="badge ${p.farolCls}" style="padding:2px 8px;font-size:9.5px;">${p.farol}</span>
          </div>
          <div style="font-size:10px;font-weight:700;color:#007A99;">WBS: ${p.wbs}</div>
          <div style="font-size:11.5px;font-weight:700;color:#12042A;line-height:1.25;">${p.name}</div>
          <div style="font-size:10px;color:#6E5F91;">${p.client}</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
            <div class="prog-track" style="flex:1;height:6px;">
              <div class="prog-fill" style="width:${p.pct}%;background:${p.color};"></div>
            </div>
            <span style="font-size:10.5px;font-weight:800;color:#12042A;">${p.pct.toFixed(1).replace(".", ",")}%</span>
          </div>
        </div>`).join("")}
    </div>
    <div style="padding:8px 12px;background:#FFFFFF;border-top:1px solid #E5DDF5;font-size:10px;font-weight:700;color:#4E3B7A;display:flex;justify-content:space-between;">
      <span>3 Verde • 1 Amarelo • 0 Vermelho</span>
      <span style="color:#5A179A;">Sincronizado ✓</span>
    </div>
  </div>`;
}

function renderExecProjectHeader(activeSubtab = 1) {
  const tabs = [
    { n: 1, label: "1. Andamento por Requisito (RQ)" },
    { n: 2, label: "2. Time Nominal Alocado" },
    { n: 3, label: "3. Riscos, Decisões & Plano de Ação" },
    { n: 4, label: "4. Azure DevOps Board" }
  ];
  return `
  <div class="pa-card" style="padding:10px 14px;display:flex;flex-direction:column;gap:9px;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <span class="badge b-purple" style="border-radius:5px;padding:4px 9px;">AOD-2026.12</span>
        <span style="font-size:14px;font-weight:800;color:#12042A;white-space:nowrap;">Atendimento Omnichannel &amp; Copilot D365</span>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="badge b-green-soft" style="padding:4px 11px;font-size:11px;">68,5% concluído</span>
        <div class="btn-cyan" style="height:30px;padding:0 14px;font-size:11px;">Salvar Status</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:14px;padding-top:6px;border-top:1px solid #EFE9FA;font-size:11px;">
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-weight:700;color:#4E3B7A;">Status:</span>
        ${paDropdown("Em Desenvolvimento", 160)}
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-weight:700;color:#4E3B7A;">Farol:</span>
        ${paDropdown("Verde", 105)}
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex:1;">
        <span style="font-weight:700;color:#4E3B7A;">WBS:</span>
        <div class="pa-input" style="height:34px;flex:1;font-weight:700;color:#5A179A;background:#F7F2FF;">WBS-D365-2026-012</div>
      </div>
    </div>
  </div>
  <div class="subtabs" style="width:fit-content;">
    ${tabs.map(t => `<div class="subtab ${t.n === activeSubtab ? "active" : ""}" style="padding:6px 13px;font-size:11px;">${t.label}</div>`).join("")}
  </div>`;
}

function buildScreen11() {
  const rqs = [
    {
      code: "RQ-1", title: "Setup, Segurança & Modelo de Dados",
      hours: "160,0h vendidas", owner: "Ana Martins (ARC06)",
      status: "Concluído", pct: 100, color: "#1B8A5A"
    },
    {
      code: "RQ-2", title: "Fila Omnichannel & Roteamento SLA",
      hours: "280,0h vendidas", owner: "Bruno Oliveira (AD05)",
      status: "Em Homologação", pct: 75, color: "#007A99"
    },
    {
      code: "RQ-3", title: "Assistente Copilot p/ Agentes",
      hours: "240,0h vendidas", owner: "Diego Costa (AD04)",
      status: "Em Desenvolvimento", pct: 50, color: "#7F35FD"
    },
    {
      code: "RQ-4", title: "Painéis Executivos de Atendimento",
      hours: "170,0h vendidas", owner: "Elena Rocha (AD03)",
      status: "Em Desenvolvimento", pct: 55, color: "#5A179A"
    }
  ];

  const inner = `
  ${renderHubHeader({
    activeTab: "Execução Pós-Go",
    statusText: "Acompanhamento executivo pós-Go sincronizado • AOD-2026.12 (WBS-D365-2026-012 • 68,5% concluído).",
    pushCount: 2,
    privacyOn: true
  })}
  <div style="display:flex;gap:12px;padding:10px 16px 12px;flex:1;overflow:hidden;">
    ${renderLeftGoPanel("AOD-2026.12")}
    <div style="flex:1;display:flex;flex-direction:column;gap:10px;min-width:0;">
      ${renderExecProjectHeader(1)}

      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
        <div class="pa-card" style="padding:8px 12px;border-left:3.5px solid #5A179A;">
          <div style="font-size:9.5px;font-weight:800;color:#5A179A;text-transform:uppercase;">Horas Vendidas</div>
          <div style="font-size:17px;font-weight:800;color:#12042A;">850,0 h</div>
        </div>
        <div class="pa-card" style="padding:8px 12px;border-left:3.5px solid #1B8A5A;">
          <div style="font-size:9.5px;font-weight:800;color:#16794D;text-transform:uppercase;">Progresso Ponderado</div>
          <div style="font-size:17px;font-weight:800;color:#16794D;">68,5%</div>
        </div>
        <div class="pa-card" style="padding:8px 12px;border-left:3.5px solid #00B8D9;">
          <div style="font-size:9.5px;font-weight:800;color:#007A99;text-transform:uppercase;">Horas Equivalentes</div>
          <div style="font-size:17px;font-weight:800;color:#007A99;">582,3 h</div>
        </div>
        <div class="pa-card" style="padding:8px 12px;border-left:3.5px solid #7F35FD;">
          <div style="font-size:9.5px;font-weight:800;color:#5A179A;text-transform:uppercase;">RQs no Escopo</div>
          <div style="font-size:17px;font-weight:800;color:#12042A;">4 RQs (18 itens)</div>
        </div>
      </div>

      <div class="pa-card" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
        <div class="tbl-hdr">
          <div style="flex:1;">Requisito (RQ) &amp; Responsável</div>
          <div style="width:158px;">Status de Entrega</div>
          <div style="width:142px;text-align:center;">Ajuste Rápido (%)</div>
          <div style="width:162px;padding-left:10px;">Progresso Visual</div>
          <div style="width:82px;text-align:right;">Ação</div>
        </div>
        <div style="flex:1;display:flex;">
          <div style="flex:1;display:flex;flex-direction:column;">
            ${rqs.map(r => `
              <div style="display:flex;align-items:center;padding:0 12px;flex:1;border-bottom:1px solid #ECE5FA;">
                <div style="flex:1;padding-right:10px;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span class="badge b-lav" style="padding:2px 8px;font-size:10px;">${r.code}</span>
                    <span style="font-size:12px;font-weight:700;color:#12042A;">${r.title}</span>
                  </div>
                  <div style="font-size:10.5px;color:#6A5B8D;margin-top:3px;">
                    <b>${r.hours}</b> • Responsável: <b>${r.owner}</b>
                  </div>
                </div>
                <div style="width:158px;">
                  ${paDropdown(r.status, 148)}
                </div>
                <div style="width:142px;display:flex;align-items:center;justify-content:center;gap:5px;">
                  <span class="step-num-btn">-25</span>
                  <span class="step-pct-box">${r.pct}%</span>
                  <span class="step-num-btn">+25</span>
                </div>
                <div style="width:162px;padding-left:10px;display:flex;align-items:center;gap:8px;">
                  <div class="prog-track" style="flex:1;height:9px;">
                    <div class="prog-fill" style="width:${r.pct}%;background:${r.color};"></div>
                  </div>
                  <span style="font-size:11px;font-weight:800;color:#12042A;min-width:34px;text-align:right;">${r.pct}%</span>
                </div>
                <div style="width:82px;display:flex;justify-content:flex-end;">
                  <div class="btn-cyan" style="height:28px;padding:0 13px;font-size:10.5px;">Salvar</div>
                </div>
              </div>`).join("")}
            <div style="padding:8px 12px;background:#F7F4FC;display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:#463473;">
              <span><b>Cálculo automático:</b> O avanço global (<b>68,5%</b>) é ponderado pelas horas vendidas de cada RQ.</span>
              <span style="font-weight:700;color:#16794D;">✓ Atualizado em 29/12/2026 16:15</span>
            </div>
          </div>
          <div class="pa-scrollbar"><span>▲</span><div class="pa-scroll-thumb"></div><span>▼</span></div>
        </div>
      </div>
    </div>
  </div>`;

  return injectExtraCss(wrapPage(inner));
}

function buildScreen12() {
  const adoRows = [
    {
      rq: "RQ-1", title: "Setup, Segurança & Modelo de Dados",
      effort: "160,0 h", stories: "4 User Stories",
      owner: "ana.martins@semantix.ai", ok: true
    },
    {
      rq: "RQ-2", title: "Fila Omnichannel & Roteamento SLA",
      effort: "280,0 h", stories: "6 User Stories",
      owner: "bruno.oliveira@semantix.ai", ok: true
    },
    {
      rq: "RQ-3", title: "Assistente Copilot p/ Agentes",
      effort: "240,0 h", stories: "5 User Stories",
      owner: "diego.costa@semantix.ai", ok: true
    },
    {
      rq: "RQ-4", title: "Painéis Executivos de Atendimento",
      effort: "170,0 h", stories: "3 User Stories",
      owner: "Consultor Externo (Criado sem alocação — e-mail não cadastrado no ADO)", ok: false
    }
  ];

  const inner = `
  ${renderHubHeader({
    activeTab: "Execução Pós-Go",
    statusText: "Integração Azure DevOps Boards ativa • Hierarquia Epic → Feature (RQ) → User Story sincronizada sem dados financeiros.",
    pushCount: 2,
    privacyOn: true
  })}
  <div style="display:flex;gap:12px;padding:10px 16px 12px;flex:1;overflow:hidden;">
    ${renderLeftGoPanel("AOD-2026.12")}
    <div style="flex:1;display:flex;flex-direction:column;gap:10px;min-width:0;">
      ${renderExecProjectHeader(4)}

      <!-- Status & Direct Link Card -->
      <div style="background:#FBFAFD;border:1.5px solid #CDB8F8;border-radius:8px;padding:11px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="display:flex;align-items:center;gap:9px;">
            <span class="badge b-green-soft" style="padding:3px 10px;font-size:10.5px;">✓ Board Sincronizado</span>
            <span style="font-size:12px;font-weight:800;color:#12042A;">Epic #1042 • Sincronizado em 29/12/2026 16:20 • 4 Features (RQs) • 18 User Stories (Zero R$)</span>
          </div>
          <div style="font-size:10.5px;color:#5D4C84;">
            Organização: <b>dev.azure.com/semantix-d365</b> &nbsp;•&nbsp; Area Path: <b>D365-Omnichannel\\AOD-2026.12</b> &nbsp;•&nbsp; Hierarquia: <b>Epic → Feature → User Story</b>
          </div>
        </div>
        <div class="btn-cyan" style="height:34px;padding:0 15px;font-size:11px;white-space:nowrap;">Abrir Board no Azure DevOps ↗</div>
      </div>

      <!-- Destination & Provisioning Model Card -->
      <div class="pa-card" style="padding:11px 14px;display:flex;flex-direction:column;gap:9px;">
        <div style="display:flex;align-items:flex-end;gap:16px;">
          <div style="display:flex;flex-direction:column;gap:4px;">
            <label style="font-size:10px;font-weight:800;color:#4E3B7A;text-transform:uppercase;letter-spacing:0.3px;">Modo de Provisionamento</label>
            ${paDropdown("Projeto Existente (Criar Área & Board)", 290)}
            <span style="font-size:9.5px;color:#6E5F91;">Suporta também: <b>Criar Novo Projeto (Team Project)</b></span>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;flex:1;">
            <label style="font-size:10px;font-weight:800;color:#4E3B7A;text-transform:uppercase;letter-spacing:0.3px;">Projeto Alvo no Azure DevOps</label>
            <div class="pa-input" style="height:34px;font-weight:700;color:#12042A;">D365-Omnichannel</div>
            <span style="font-size:9.5px;color:#6E5F91;">Iterações semanais criadas automaticamente a partir do cronograma</span>
          </div>
        </div>
        <div style="background:#E8F8F0;border:1px solid #A8E4C7;border-radius:6px;padding:7px 11px;font-size:10.5px;color:#146C45;font-weight:600;">
          ✓ Pronto para sincronizar: <b>1 Epic ([AOD-2026.12 • WBS: WBS-D365-2026-012])</b> • <b>4 Feature(s) (RQs)</b> • <b>4 profissional(is) alocado(s)</b> (cards sem e-mail no ADO são criados sem alocação automaticamente).
        </div>
      </div>

      <!-- RQ & Allocation Preview Table -->
      <div class="pa-card" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
        <div class="tbl-hdr">
          <div style="width:270px;">RQ / Feature</div>
          <div style="width:155px;text-align:center;">Horas Vendidas (Effort)</div>
          <div style="width:140px;text-align:center;">Itens (User Stories)</div>
          <div style="flex:1;padding-left:10px;">Responsável Resolvido (<span class="cy">Assigned To</span>)</div>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;">
          ${adoRows.map(r => `
            <div style="display:flex;align-items:center;padding:0 12px;flex:1;border-bottom:1px solid #ECE5FA;font-size:11.5px;">
              <div style="width:270px;display:flex;align-items:center;gap:7px;padding-right:8px;">
                <span class="badge b-lav" style="padding:2px 7px;font-size:10px;">${r.rq}</span>
                <span style="font-weight:700;color:#12042A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.title}</span>
              </div>
              <div style="width:155px;text-align:center;font-weight:800;color:#5A179A;">${r.effort}</div>
              <div style="width:140px;text-align:center;"><span class="badge b-slate">${r.stories}</span></div>
              <div style="flex:1;padding-left:10px;display:flex;align-items:center;gap:7px;">
                ${r.ok
                  ? `<span style="width:9px;height:9px;border-radius:50%;background:#1B8A5A;flex-shrink:0;"></span><span style="font-weight:600;color:#1A4E36;">${r.owner}</span>`
                  : `<span class="badge b-amber" style="white-space:normal;line-height:1.25;padding:3px 9px;font-size:10px;">⚠ ${r.owner}</span>`
                }
              </div>
            </div>`).join("")}
          <div style="padding:8px 12px;background:#F7F4FC;display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:#463473;">
            <span><b>Total sincronizado:</b> 850,0 h (Effort) • 18 User Stories • 0 campos financeiros (R$) enviados ao Azure DevOps.</span>
            <span class="badge b-cyan" style="padding:2px 8px;font-size:9.5px;">Segurança Zero R$</span>
          </div>
        </div>
      </div>

      <!-- Bottom Bar -->
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:#F3EEFF;border:1px solid #D3C0FA;border-radius:7px;">
        <div style="font-size:10.5px;color:#3E2A6B;">
          Parametrizado via <b>Admin → Parâmetros &amp; Ambiente → 2. Azure DevOps Boards</b> (<span style="color:#5A179A;font-weight:700;">PAT mascarado</span>)
        </div>
        <div class="btn-primary" style="height:34px;padding:0 18px;font-size:11.5px;">Gerar / Sincronizar Board no Azure DevOps</div>
      </div>
    </div>
  </div>`;

  return injectExtraCss(wrapPage(inner));
}

function renderAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const jobs = [
    { file: "09-capacity-mensal-timesheet-wbs.png", html: buildScreen09() },
    { file: "10-kpis-analistas-produtividade.png", html: buildScreen10() },
    { file: "11-execucao-pos-go-andamento-rq.png", html: buildScreen11() },
    { file: "12-integracao-azure-devops-boards.png", html: buildScreen12() }
  ];

  const results = [];
  for (const job of jobs) {
    const htmlPath = path.join(TMP_DIR, job.file.replace(".png", ".html"));
    const pngPath = path.join(OUT_DIR, job.file);
    fs.writeFileSync(htmlPath, job.html, "utf8");

    execFileSync(
      EDGE_PATH,
      [
        "--headless",
        "--disable-gpu",
        "--hide-scrollbars",
        "--no-sandbox",
        "--window-size=1366,768",
        "--force-device-scale-factor=1.5",
        `--screenshot=${pngPath}`,
        `file:///${htmlPath.replace(/\\/g, "/")}`
      ],
      { stdio: "pipe" }
    );

    const stat = fs.statSync(pngPath);
    results.push({ file: job.file, path: pngPath, bytes: stat.size });
    console.log(`Rendered ${job.file}: ${stat.size} bytes`);
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  return results;
}

if (require.main === module) {
  renderAll();
}

module.exports = { renderAll };
