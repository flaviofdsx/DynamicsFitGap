"use strict";

/**
 * Shared Pixel-Authentic Power Apps Canvas Native Chrome (1366 x 768)
 * Matches live Semantix | Estimatix (atos_fitgapnativo_b8f42) runtime 1:1.
 */

const DIAMOND_SVG = `<svg width="32" height="32" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
  <polygon points="10,5 26,5 33,14 18,32 3,14" stroke="#7FF0FF" stroke-width="2.1" fill="rgba(127,53,253,0.18)" stroke-linejoin="round"/>
  <line x1="3" y1="14" x2="33" y2="14" stroke="#7FF0FF" stroke-width="1.6"/>
  <polyline points="10,5 13,14 18,32 23,14 26,5" stroke="#7FF0FF" stroke-width="1.5" fill="none" stroke-linejoin="round"/>
  <polyline points="13,14 18,5 23,14" stroke="#B794FF" stroke-width="1.4" fill="none" stroke-linejoin="round"/>
</svg>`;

const PA_CHEVRON_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3.5 5.75L8 10.25L12.5 5.75" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const SHARED_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; -webkit-font-smoothing: antialiased; }
  html, body { width: 1366px; height: 768px; overflow: hidden; background: #FBFAFD; color: #12042A; font-size: 12px; }
  .screen { width: 1366px; height: 768px; position: relative; display: flex; flex-direction: column; background: #FBFAFD; overflow: hidden; }

  /* 2-Band Hub Header (1366 x 86) - exact match to ScrPortfolio / ScrAdminUsers */
  .hub-hdr-top { height: 46px; background: #12042A; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
  .brand-box { display: flex; align-items: center; gap: 10px; min-width: 222px; }
  .brand-title { color: #FFFFFF; font-size: 14px; font-weight: 700; line-height: 1.15; letter-spacing: 0.1px; }
  .brand-sub { color: #7FF0FF; font-size: 8.5px; font-weight: 700; letter-spacing: 0.45px; text-transform: uppercase; margin-top: 2px; }
  .hub-nav-pill { display: flex; align-items: center; gap: 4px; background: #1C083D; border: 1px solid #3F1E78; border-radius: 7px; padding: 3px 5px; }
  .hub-tab { padding: 5px 15px; border-radius: 5px; color: #EAE3FA; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
  .hub-tab.active { background: #7F35FD; color: #FFFFFF; font-weight: 700; box-shadow: 0 1px 4px rgba(127,53,253,0.45); }
  .user-zone { display: flex; align-items: center; gap: 12px; }
  .user-badge { color: #7FF0FF; font-size: 11px; font-weight: 700; white-space: nowrap; }
  .btn-sair { background: #1E0738; border: 1px solid #9D2B5B; color: #F5B8D0; font-size: 11px; font-weight: 700; padding: 5px 15px; border-radius: 6px; }

  .hub-hdr-sub { height: 40px; background: #1C073E; border-top: 1px solid #2D115E; border-bottom: 2px solid #5A179A; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; }
  .status-txt { color: #E5DDF7; font-size: 11.5px; font-weight: 500; }
  .sub-actions { display: flex; align-items: center; gap: 8px; }
  .hdr-btn { background: #12042A; border: 1px solid #41207A; color: #FFFFFF; font-size: 11px; font-weight: 700; padding: 6px 15px; border-radius: 6px; white-space: nowrap; }
  .hdr-btn.outline-cyan { border: 1.5px solid #7FF0FF; color: #FFFFFF; }
  .hdr-btn.active-cyan { background: #7FF0FF; border-color: #7FF0FF; color: #12042A; }
  .hdr-btn.cta-cyan { background: #7FF0FF; border: 1px solid #7FF0FF; color: #12042A; font-weight: 800; padding: 6px 18px; }

  /* 3-Band Workspace Header (1366 x 108) - exact match to ScrFitGap / ScrTeam / ScrSchedule / ScrOverview */
  .ws-hdr-b1 { height: 40px; background: #12042A; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; }
  .ws-back { background: #25084A; border: 1px solid #5A179A; color: #7FF0FF; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 5px; margin-right: 8px; }
  .scen-group { display: flex; align-items: center; gap: 8px; }
  .scen-pill { background: #1D083F; border: 1px solid #43217A; border-radius: 5px; padding: 3px 12px; color: #DFD5F7; font-size: 10.5px; font-weight: 600; }
  .scen-pill.active { background: #2A0C5A; border: 1.5px solid #7FF0FF; color: #FFFFFF; font-weight: 700; }
  .scen-pill span.cy { color: #7FF0FF; }

  .ws-hdr-b2 { height: 36px; background: #25084A; border-top: 1px solid #39156E; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; }
  .proj-title-row { display: flex; align-items: center; gap: 10px; max-width: 830px; overflow: hidden; }
  .prop-badge { background: #5A179A; border: 1px solid #9B6BFF; color: #FFFFFF; font-size: 10.5px; font-weight: 800; padding: 3px 9px; border-radius: 4px; white-space: nowrap; }
  .proj-full-name { color: #FFFFFF; font-size: 13.5px; font-weight: 700; white-space: nowrap; }
  .proj-meta-tag { color: #7FF0FF; font-size: 11px; font-weight: 600; white-space: nowrap; }

  .ws-hdr-b3 { height: 32px; background: #FFFFFF; border-bottom: 1px solid #DED4F4; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; }
  .ws-steps { display: flex; align-items: center; gap: 6px; }
  .ws-step { padding: 4px 13px; border-radius: 5px; font-size: 11px; font-weight: 600; color: #4A3578; background: #F5F1FC; }
  .ws-step.active { background: #5A179A; color: #FFFFFF; font-weight: 700; }
  .ws-sla-clock { font-size: 11px; font-weight: 700; color: #5A179A; background: #F3EEFF; border: 1px solid #D9C9FA; padding: 3px 10px; border-radius: 4px; }

  /* Native Power Apps Controls */
  .pa-input { height: 34px; background: #FBFAFD; border: 1px solid #C6B6EE; border-radius: 5px; padding: 0 11px; display: flex; align-items: center; color: #12042A; font-size: 12px; font-weight: 500; }
  .pa-input.muted { color: #7A6B9E; }
  .pa-dd { height: 34px; background: #FBFAFD; border: 1px solid #C6B6EE; border-radius: 5px; display: inline-flex; align-items: stretch; overflow: hidden; }
  .pa-dd-val { flex: 1; padding: 0 10px; display: flex; align-items: center; color: #12042A; font-size: 11.5px; font-weight: 500; white-space: nowrap; }
  .pa-dd-chev { width: 32px; background: #28579E; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .pa-chk { width: 20px; height: 20px; background: #F6F3FC; border: 1.5px solid #B7A5E2; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .pa-chk.checked { background: #5A179A; border-color: #5A179A; color: #FFF; font-size: 12px; font-weight: 800; }

  .pa-card { background: #FFFFFF; border: 1px solid #E1D8F5; border-radius: 8px; box-shadow: 0 1px 3px rgba(18,4,42,0.04); }
  .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .kpi-card { background: #FFFFFF; border: 1px solid #E1D8F5; border-left: 4px solid #7F35FD; border-radius: 7px; padding: 10px 14px; }
  .kpi-card.cyan { border-left-color: #00B8D9; }
  .kpi-card.green { border-left-color: #1B8A5A; }
  .kpi-card.dark { background: #1B063B; border-color: #421C7D; border-left-color: #7FF0FF; color: #FFFFFF; }
  .kpi-lbl { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; color: #5A179A; }
  .kpi-card.cyan .kpi-lbl { color: #007A99; }
  .kpi-card.green .kpi-lbl { color: #16794D; }
  .kpi-card.dark .kpi-lbl { color: #7FF0FF; }
  .kpi-val { font-size: 20px; font-weight: 800; color: #12042A; margin: 3px 0 2px; }
  .kpi-card.green .kpi-val { color: #16794D; }
  .kpi-card.dark .kpi-val { color: #7FF0FF; }
  .kpi-sub { font-size: 10.5px; color: #6B5C8E; }
  .kpi-card.dark .kpi-sub { color: #D4C8F0; }

  .tbl-hdr { background: #25084A; color: #FFFFFF; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.35px; display: flex; align-items: center; padding: 0 12px; height: 34px; border-radius: 6px 6px 0 0; }
  .tbl-hdr .cy { color: #7FF0FF; }
  .badge { display: inline-flex; align-items: center; justify-content: center; padding: 3px 10px; border-radius: 999px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
  .b-purple { background: #5A179A; color: #FFFFFF; }
  .b-violet { background: #7F35FD; color: #FFFFFF; }
  .b-lav { background: #F1EAFF; color: #5A179A; border: 1px solid #D3C0FA; }
  .b-cyan { background: #7FF0FF; color: #12042A; }
  .b-green { background: #1B8A5A; color: #FFFFFF; }
  .b-green-soft { background: #E3F7EE; color: #146C45; border: 1px solid #A8E4C7; }
  .b-amber { background: #FFF4DE; color: #9A5B00; border: 1px solid #F7D288; }
  .b-red { background: #B42318; color: #FFFFFF; }
  .b-red-soft { background: #FEECEB; color: #A61B1B; border: 1px solid #F8B4B0; }
  .b-slate { background: #EBE7F5; color: #3E2E68; }

  .btn-primary { background: #5A179A; color: #FFFFFF; font-weight: 700; font-size: 11.5px; padding: 7px 16px; border-radius: 6px; border: none; display: inline-flex; align-items: center; justify-content: center; }
  .btn-violet { background: #7F35FD; color: #FFFFFF; font-weight: 700; font-size: 11.5px; padding: 7px 16px; border-radius: 6px; border: none; display: inline-flex; align-items: center; justify-content: center; }
  .btn-cyan { background: #7FF0FF; color: #12042A; font-weight: 800; font-size: 11.5px; padding: 7px 16px; border-radius: 6px; border: none; display: inline-flex; align-items: center; justify-content: center; }
  .btn-soft { background: #F4EFFF; color: #5A179A; border: 1px solid #CDB8F8; font-weight: 700; font-size: 11px; padding: 6px 13px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; }
  .btn-green { background: #1B8A5A; color: #FFFFFF; font-weight: 700; font-size: 11.5px; padding: 7px 16px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; }

  .pa-scrollbar { width: 13px; background: #F2F0F7; border-left: 1px solid #E3DCF2; display: flex; flex-direction: column; justify-content: space-between; align-items: center; padding: 3px 0; color: #8A7DA8; font-size: 8px; flex-shrink: 0; }
  .pa-scroll-thumb { width: 7px; height: 84px; background: #C4BADB; border-radius: 4px; margin-top: 12px; margin-bottom: auto; }
`;

function renderHubHeader({ activeTab = "Orçamentos", userLabel = "Ana Martins • ADMIN + ARQUITETO", statusText = "Dados atualizados com sucesso (12 orçamentos ativos).", pushCount = 2, privacyOn = true }) {
  const tabs = ["Orçamentos", "Funil", "Assistente IA", "Capacity & KPIs", "Execução Pós-Go", "Admin"];
  return `
  <div class="hub-hdr-top">
    <div class="brand-box">
      ${DIAMOND_SVG}
      <div>
        <div class="brand-title">Semantix | Estimatix</div>
        <div class="brand-sub">DYNAMICS 365 &amp; POWER PLATFORM</div>
      </div>
    </div>
    <div class="hub-nav-pill">
      ${tabs.map(t => `<div class="hub-tab ${t === activeTab ? "active" : ""}">${t}</div>`).join("")}
    </div>
    <div class="user-zone">
      <div class="user-badge">${userLabel}</div>
      <div class="btn-sair">Sair</div>
    </div>
  </div>
  <div class="hub-hdr-sub">
    <div class="status-txt">${statusText}</div>
    <div class="sub-actions">
      <div class="hdr-btn ${pushCount > 0 ? "outline-cyan" : ""}">Push (${pushCount})</div>
      <div class="hdr-btn ${privacyOn ? "active-cyan" : ""}">${privacyOn ? "Reunião: ON" : "Modo Reunião"}</div>
      <div class="hdr-btn">Atualizar</div>
      <div class="hdr-btn cta-cyan">+ Novo Orçamento</div>
    </div>
  </div>`;
}

function renderWorkspaceHeader({
  activeStep = 1,
  propCode = "AOD-2026.18",
  projName = "Portal Comercial & Automação de Cotações Omnichannel",
  clientStage = "Montadora Nacional S.A. • Em Estimativa",
  optHrs = "312,0 h",
  avgHrs = "384,0 h",
  pessHrs = "456,0 h",
  slaLabel = "Aberto: 14,5 h úteis (1,8 d úteis • 8h/dia)",
  userLabel = "Ana Martins • ADMIN + ARQUITETO",
  pushCount = 2
}) {
  const steps = [
    { n: 1, label: "1. Escopo & Fit-Gap" },
    { n: 2, label: "2. Equipe & Premissas" },
    { n: 3, label: "3. Cronograma & Proposta" },
    { n: 4, label: "4. Aprovação & Resumo Executivo" }
  ];
  return `
  <div class="ws-hdr-b1">
    <div style="display:flex;align-items:center;gap:8px;">
      <div class="ws-back">← Orçamentos</div>
      ${DIAMOND_SVG}
      <div>
        <div class="brand-title" style="font-size:13px;">Semantix | Estimatix</div>
        <div class="brand-sub">DYNAMICS 365 &amp; POWER PLATFORM</div>
      </div>
    </div>
    <div class="scen-group">
      <div class="scen-pill">OTIMISTA • <b>${optHrs}</b></div>
      <div class="scen-pill active">MÉDIA • <span class="cy">${avgHrs}</span> • <span style="font-size:9.5px;color:#B9A7EB;">R$ ••••••</span></div>
      <div class="scen-pill">PESSIMISTA • <b>${pessHrs}</b></div>
    </div>
    <div class="user-zone">
      <div class="user-badge">${userLabel}</div>
      <div class="btn-sair">Sair</div>
    </div>
  </div>
  <div class="ws-hdr-b2">
    <div class="proj-title-row">
      <div class="prop-badge">${propCode}</div>
      <div class="proj-full-name">${projName}</div>
      <div class="proj-meta-tag">${clientStage}</div>
    </div>
    <div class="sub-actions">
      <div class="hdr-btn" style="padding:4px 11px;">Push (${pushCount})</div>
      <div class="hdr-btn active-cyan" style="padding:4px 11px;">Reunião: ON</div>
      <div class="hdr-btn outline-cyan" style="padding:4px 11px;">Exportar Word</div>
      <div class="hdr-btn cta-cyan" style="padding:4px 14px;">Salvar</div>
    </div>
  </div>
  <div class="ws-hdr-b3">
    <div class="ws-steps">
      ${steps.map(s => `<div class="ws-step ${s.n === activeStep ? "active" : ""}">${s.label}</div>`).join(`<span style="color:#9B8AC4;font-weight:700;">›</span>`)}
    </div>
    <div class="ws-sla-clock">${slaLabel}</div>
  </div>`;
}

function paDropdown(valueText, widthPx = 220) {
  return `<div class="pa-dd" style="width:${widthPx}px;"><div class="pa-dd-val">${valueText}</div><div class="pa-dd-chev">${PA_CHEVRON_SVG}</div></div>`;
}

function wrapPage(innerHtml) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><style>${SHARED_CSS}</style></head><body><div class="screen">${innerHtml}</div></body></html>`;
}

module.exports = {
  DIAMOND_SVG,
  PA_CHEVRON_SVG,
  SHARED_CSS,
  renderHubHeader,
  renderWorkspaceHeader,
  paDropdown,
  wrapPage
};
