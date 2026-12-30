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
const TMP_DIR = path.resolve(__dirname, ".tmp-batch1");

const ICON_TRASH = (color = "#C42B1C") =>
  `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2.5 4.25H13.5M6 4.25V2.75C6 2.34 6.34 2 6.75 2H9.25C9.66 2 10 2.34 10 2.75V4.25M12.25 4.25L11.65 13C11.6 13.56 11.13 14 10.57 14H5.43C4.87 14 4.4 13.56 4.35 13L3.75 4.25M6.5 7V11M9.5 7V11" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_EDIT = (color = "#5A179A") =>
  `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11.35 2.15a1.5 1.5 0 0 1 2.12 2.12L5.3 12.44l-3.05.81.81-3.05 8.29-8.05Z" stroke="${color}" stroke-width="1.4" stroke-linejoin="round"/><path d="M9.9 3.6l2.5 2.5" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/></svg>`;

const ICON_SEARCH = (color = "#7A6B9E") =>
  `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="7.2" cy="7.2" r="4.8" stroke="${color}" stroke-width="1.6"/><path d="M10.8 10.8L14 14" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/></svg>`;

const ICON_BELL = (color = "#7FF0FF") =>
  `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 2.5a5 5 0 0 0-5 5v3.2L3.5 13.5v1h13v-1L15 10.7V7.5a5 5 0 0 0-5-5Z" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.2 14.5a1.8 1.8 0 0 0 3.6 0" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/></svg>`;

const ICON_SHIELD = (color = "#5A179A") =>
  `<svg width="15" height="15" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 1.8L15 4.2v4.6c0 3.6-2.6 6.2-6 7.4-3.4-1.2-6-3.8-6-7.4V4.2L9 1.8Z" stroke="${color}" stroke-width="1.5" fill="rgba(127,53,253,0.12)" stroke-linejoin="round"/><path d="M6.4 9.1l1.7 1.7 3.5-3.6" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_LOCK = (color = "#7A6B9E") =>
  `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="${color}" stroke-width="1.4"/><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/></svg>`;

const ICON_MAIL = (color = "#7A6B9E") =>
  `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="${color}" stroke-width="1.4"/><path d="M2.5 4.5L8 8.7l5.5-4.2" stroke="${color}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_REFRESH = (color = "#FFFFFF") =>
  `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13.2 8A5.2 5.2 0 1 1 11.7 4.3M13.2 2.5v2.6h-2.6" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_CLOCK = (color = "#5A179A") =>
  `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="6" stroke="${color}" stroke-width="1.5"/><path d="M8 4.8V8l2.2 1.5" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---------------------------------------------------------------------------
// 1. ScrLogin — 01-login-acesso-multiperfil.png
// ---------------------------------------------------------------------------
function buildLoginHtml() {
  const users = [
    { name: "Ana Martins", email: "ana.martins@semantix.ai", code: "ARC06", role: "ADMIN + ARQUITETO", initials: "AM", roleBg: "#7F35FD", roleFg: "#FFFFFF", selected: true },
    { name: "Carla Mendes", email: "carla.mendes@semantix.ai", code: "PM04", role: "PM", initials: "CM", roleBg: "#2E1563", roleFg: "#7FF0FF", selected: false },
    { name: "Bruno Oliveira", email: "bruno.oliveira@semantix.ai", code: "AD05", role: "ESPECIALISTA", initials: "BO", roleBg: "#2E1563", roleFg: "#C7AEFF", selected: false },
    { name: "Diego Costa", email: "diego.costa@semantix.ai", code: "AD04", role: "ANALISTA", initials: "DC", roleBg: "#2E1563", roleFg: "#A3E8FF", selected: false },
    { name: "Diretoria Executiva", email: "sdm.corporativo@semantix.ai", code: "SDM", role: "SDM", initials: "DE", roleBg: "#164B4A", roleFg: "#7FF0D4", selected: false }
  ];

  const userCards = users.map(u => `
    <div style="display:flex;align-items:center;justify-content:space-between;background:${u.selected ? "#2D0E61" : "#180536"};border:${u.selected ? "1.5px solid #7FF0FF" : "1px solid #3C1E70"};border-radius:8px;padding:11px 14px;gap:12px;">
      <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
        <div style="width:40px;height:40px;border-radius:50%;background:${u.selected ? "linear-gradient(135deg,#7F35FD,#00B8D9)" : "#2D125E"};border:1px solid ${u.selected ? "#7FF0FF" : "#51308A"};display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:13px;font-weight:800;flex-shrink:0;">${u.initials}</div>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:nowrap;">
            <span style="color:#FFFFFF;font-size:13.5px;font-weight:700;white-space:nowrap;">${u.name}</span>
            <span style="background:#3A1973;border:1px solid #6334B5;color:#DFD1FF;font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;white-space:nowrap;">${u.code}</span>
            <span style="background:${u.roleBg};color:${u.roleFg};font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:999px;letter-spacing:0.3px;white-space:nowrap;">${u.role}</span>
          </div>
          <div style="color:#C2B3E6;font-size:11.5px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${u.email}</div>
        </div>
      </div>
      <div style="background:${u.selected ? "#7FF0FF" : "#7F35FD"};color:${u.selected ? "#12042A" : "#FFFFFF"};font-size:11.5px;font-weight:700;padding:8px 16px;border-radius:6px;white-space:nowrap;flex-shrink:0;box-shadow:0 1px 4px rgba(0,0,0,0.28);">${u.selected ? "Selecionado" : "Selecionar"}</div>
    </div>
  `).join("");

  return wrapPage(`
  <div style="width:1366px;height:768px;background:radial-gradient(circle at 18% 20%, #260957 0%, #12042A 54%, #0B021B 100%);display:flex;flex-direction:column;justify-content:center;align-items:center;padding:28px 34px;position:relative;">
    <!-- Subtle decorative grid dots top-right -->
    <div style="position:absolute;top:22px;right:34px;display:flex;align-items:center;gap:10px;color:#A593CF;font-size:11px;font-weight:600;">
      <span style="display:inline-flex;align-items:center;gap:6px;background:#1D073F;border:1px solid #3C1C70;border-radius:999px;padding:4px 12px;color:#7FF0FF;font-size:10.5px;font-weight:700;">
        <span style="width:7px;height:7px;border-radius:50%;background:#35D07F;display:inline-block;"></span>
        Ambiente Conectado • Produção
      </span>
      <span style="background:#1D073F;border:1px solid #3C1C70;border-radius:999px;padding:4px 12px;color:#DFD4F8;font-size:10.5px;">Estimatix v5.0 • Multiperfil RBAC</span>
    </div>

    <div style="display:flex;align-items:stretch;justify-content:center;gap:26px;width:100%;max-width:1298px;height:668px;margin-top:16px;">
      <!-- LEFT CARD: Directory & Quick Profile Selector -->
      <div style="width:652px;background:#210746;border:1px solid #4A2484;border-radius:10px;padding:22px;display:flex;flex-direction:column;box-shadow:0 14px 36px rgba(0,0,0,0.45);">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
          <div style="width:46px;height:46px;border-radius:10px;background:#14042E;border:1px solid #4F298E;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            ${DIAMOND_SVG.replace('width="32" height="32"', 'width="30" height="30"')}
          </div>
          <div>
            <div style="color:#FFFFFF;font-size:19px;font-weight:800;letter-spacing:0.2px;">Semantix | Estimatix</div>
            <div style="color:#7FF0FF;font-size:11.5px;font-weight:600;line-height:1.3;margin-top:2px;">Governança de Estimativas, Validação Técnica, Capacity e Execução Pós-Go em Dynamics 365 &amp; Power Platform</div>
          </div>
        </div>

        <div style="height:1px;background:#3A1B6E;margin:12px 0;"></div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div style="color:#E7DDFC;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">Diretório Corporativo — Acesso Rápido (5 usuários ativos)</div>
          <div style="color:#7FF0FF;font-size:10.5px;font-weight:700;">Selecione para preencher</div>
        </div>

        <!-- Search Input -->
        <div style="height:38px;background:#12042A;border:1px solid #4A2484;border-radius:6px;display:flex;align-items:center;gap:9px;padding:0 12px;margin-bottom:12px;">
          ${ICON_SEARCH("#7FF0FF")}
          <span style="color:#9683C4;font-size:12px;">Buscar usuário por nome, e-mail ou perfil...</span>
        </div>

        <!-- Scrollable 5 User Cards + Power Apps Scrollbar -->
        <div style="display:flex;flex:1;min-height:0;border:1px solid #381A69;border-radius:8px;overflow:hidden;background:#150430;">
          <div style="flex:1;display:flex;flex-direction:column;gap:9px;padding:11px;justify-content:space-between;">
            ${userCards}
          </div>
          <div class="pa-scrollbar" style="background:#1B073B;border-left:1px solid #381A69;color:#9B86CA;">
            <span>▲</span>
            <div class="pa-scroll-thumb" style="background:#5A31A3;height:140px;margin-top:8px;"></div>
            <span>▼</span>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:11px;color:#B8A6E0;font-size:10.5px;">
          <span>Exibindo 5 de 5 colaboradores homologados no Estimatix</span>
          <span style="color:#7FF0FF;font-weight:600;">Ambiente: Semantix AI • Dynamics 365</span>
        </div>
      </div>

      <!-- RIGHT CARD: Individual Login Form -->
      <div style="flex:1;border-radius:10px;overflow:hidden;border:1px solid #4A2484;display:flex;flex-direction:column;background:#FFFFFF;box-shadow:0 14px 36px rgba(0,0,0,0.45);">
        <!-- Top Dark Header -->
        <div style="background:#2B0A59;padding:24px 28px;border-bottom:2px solid #7F35FD;">
          <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(127,240,255,0.12);border:1px solid rgba(127,240,255,0.35);border-radius:999px;padding:3px 11px;color:#7FF0FF;font-size:10px;font-weight:800;letter-spacing:0.45px;text-transform:uppercase;margin-bottom:9px;">Autenticação Segura RBAC</div>
          <div style="color:#FFFFFF;font-size:21px;font-weight:800;letter-spacing:0.1px;">Acesso Individual ao Estimatix</div>
          <div style="color:#7FF0FF;font-size:12px;font-weight:500;margin-top:5px;">Entre com suas credenciais corporativas para acessar carteiras, alçadas e notificações Push da sua função.</div>
        </div>

        <!-- White Form Body -->
        <div style="flex:1;padding:26px 28px 22px;display:flex;flex-direction:column;justify-content:space-between;">
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div>
              <div style="color:#25084A;font-size:11.5px;font-weight:800;margin-bottom:6px;">E-mail Corporativo</div>
              <div style="height:42px;background:#FBFAFD;border:1.5px solid #9B7CE3;border-radius:6px;display:flex;align-items:center;gap:10px;padding:0 13px;box-shadow:0 0 0 3px rgba(127,53,253,0.08);">
                ${ICON_MAIL("#5A179A")}
                <span style="color:#12042A;font-size:13px;font-weight:600;">ana.martins@semantix.ai</span>
                <span style="margin-left:auto;background:#E3F7EE;color:#146C45;border:1px solid #A8E4C7;font-size:9.5px;font-weight:800;padding:2px 8px;border-radius:999px;">ARC06 • Válido</span>
              </div>
            </div>

            <div>
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                <span style="color:#25084A;font-size:11.5px;font-weight:800;">Senha de Acesso</span>
                <span style="color:#7F35FD;font-size:11px;font-weight:600;">Política corporativa ativa</span>
              </div>
              <div style="height:42px;background:#FBFAFD;border:1px solid #C6B6EE;border-radius:6px;display:flex;align-items:center;gap:10px;padding:0 13px;">
                ${ICON_LOCK("#5A179A")}
                <span style="color:#12042A;font-size:16px;letter-spacing:3px;font-weight:700;margin-top:2px;">••••••••••••</span>
                <span style="margin-left:auto;color:#7A6B9E;font-size:11px;font-weight:600;">Mostrar</span>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;margin-top:-2px;">
              <div style="display:flex;align-items:center;gap:8px;color:#3E2E68;font-size:11.5px;font-weight:600;">
                <div class="pa-chk checked">✓</div>
                <span>Manter sessão ativa neste dispositivo</span>
              </div>
              <span style="color:#5A179A;font-size:11px;font-weight:700;">Esqueci minha senha</span>
            </div>

            <!-- Primary CTA -->
            <div style="height:46px;background:#5A179A;border-radius:7px;display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:14px;font-weight:800;letter-spacing:0.2px;box-shadow:0 4px 12px rgba(90,23,154,0.32);margin-top:2px;">
              Entrar no Estimatix
            </div>

            <!-- Secondary Buttons -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div style="height:36px;background:#F4EFFF;border:1px solid #CDB8F8;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#5A179A;font-size:11.5px;font-weight:700;">
                Alterar Minha Senha
              </div>
              <div style="height:36px;background:#F4EFFF;border:1px solid #CDB8F8;border-radius:6px;display:flex;align-items:center;justify-content:center;gap:6px;color:#5A179A;font-size:11.5px;font-weight:700;">
                ${ICON_REFRESH("#5A179A")}
                <span>Sincronizar Usuários</span>
              </div>
            </div>
          </div>

          <!-- Lavender Governance Info Box -->
          <div style="background:#F3EEFF;border:1px solid #D3C0FA;border-left:4px solid #7F35FD;border-radius:8px;padding:14px 16px;">
            <div style="display:flex;align-items:center;gap:7px;color:#3D1273;font-size:11.5px;font-weight:800;margin-bottom:7px;">
              ${ICON_SHIELD("#5A179A")}
              <span>Governança Multiperfil &amp; Inicialização Automática</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;color:#3B2766;font-size:11px;line-height:1.42;">
              <div><b style="color:#5A179A;">• Perfis RBAC cumulativos:</b> um mesmo usuário pode combinar papéis (ex.: <b>ADMIN + ARQUITETO</b>), liberando visão executiva, validação técnica e gestão de cadastros conforme alçada.</div>
              <div><b style="color:#5A179A;">• Notificações Push acionáveis no login:</b> decisões pendentes de aprovação ou devolução aparecem imediatamente na Central Bipartida ao entrar no sistema.</div>
              <div><b style="color:#5A179A;">• Inicialização multi-tenant automática:</b> parâmetros comerciais, feriados, tarifas e catálogos Dynamics 365 &amp; Power Platform são carregados de forma isolada por organização.</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div style="position:absolute;bottom:10px;left:0;right:0;text-align:center;color:#7F6BAA;font-size:10.5px;">
      Semantix AI © 2026 • Plataforma de Estimativas Fit-Gap &amp; Governança Comercial • Tecnologia padrão: Microsoft Dynamics 365 &amp; Power Platform
    </div>
  </div>`);
}

// ---------------------------------------------------------------------------
// 2. ScrPortfolio — 02-carteira-orcamentos-hub.png
// ---------------------------------------------------------------------------
function buildPortfolioInner() {
  const rows = [
    {
      code: "AOD-2026.18",
      name: "Portal Comercial & Automação de Cotações Omnichannel",
      analyst: "Analista: Diego Costa (AD04) • PM: Carla Mendes",
      client: "Montadora Nacional S.A.",
      stage: "Em Estimativa",
      stageClass: "b-lav",
      sla: "No Prazo (11,5h / 1,4d)",
      slaClass: "b-green-soft",
      sdm: "Ricardo Alves",
      hrs: "384,0 h"
    },
    {
      code: "AOD-2026.16",
      name: "Automação Comercial & Cotação Dynamics 365 Sales",
      analyst: "Analista: Diego Costa (AD04) • PM: Carla Mendes",
      client: "Banco Mercantil Sul",
      stage: "Em Validação Técnica",
      stageClass: "b-cyan",
      sla: "No Prazo (14,5h / 1,8d)",
      slaClass: "b-green-soft",
      sdm: "Diretoria SDM",
      hrs: "384,0 h"
    },
    {
      code: "AOD-2026.15",
      name: "Expansão Field Service & Roteirização de Equipes",
      analyst: "Analista: Bruno Oliveira (AD05) • PM: Carla Mendes",
      client: "Energia & Redes Brasil",
      stage: "Em Revisão SDM",
      stageClass: "b-purple",
      sla: "SLA Atenção (22,0h / 2,8d)",
      slaClass: "b-amber",
      sdm: "Diretoria SDM",
      hrs: "468,0 h"
    },
    {
      code: "AOD-2026.14",
      name: "Central de Relacionamento & Governança Customer Service",
      analyst: "Analista: Ana Martins (ARC06) • PM: Juliana Rocha",
      client: "Varejo Horizonte S.A.",
      stage: "Enviada ao Cliente",
      stageClass: "b-violet",
      sla: "Aguard. Cliente",
      slaClass: "b-slate",
      sdm: "Ricardo Alves",
      hrs: "288,0 h"
    },
    {
      code: "AOD-2026.12",
      name: "Atendimento Omnichannel Customer Service & Copilot",
      analyst: "Analista: Bruno Oliveira (AD05) • PM: Carla Mendes",
      client: "Hospital Vida Plena",
      stage: "Go",
      stageClass: "b-green",
      sla: "Concluído • WBS-D365-012",
      slaClass: "b-green-soft",
      sdm: "Diretoria SDM",
      hrs: "512,0 h"
    },
    {
      code: "AOD-2026.09",
      name: "Migração Legado CRM & Portal Power Pages B2B",
      analyst: "Analista: Diego Costa (AD04) • PM: Juliana Rocha",
      client: "Indústria Alfa S.A.",
      stage: "No-Go",
      stageClass: "b-red-soft",
      sla: "Encerrado",
      slaClass: "b-slate",
      sdm: "Ricardo Alves",
      hrs: "240,0 h"
    }
  ];

  const rowHtml = rows.map((r, i) => `
    <div style="display:flex;align-items:center;padding:0 12px;height:68px;background:${i % 2 === 0 ? "#FFFFFF" : "#FAF8FE"};border-bottom:1px solid #EAE2FA;font-size:11.5px;">
      <div style="width:112px;flex-shrink:0;">
        <span style="display:inline-block;background:#F1EAFF;border:1px solid #D3C0FA;color:#4B1582;font-size:10.5px;font-weight:800;padding:4px 8px;border-radius:5px;white-space:nowrap;">${r.code}</span>
      </div>
      <div style="flex:1;min-width:0;padding-right:12px;">
        <div style="color:#12042A;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.name}</div>
        <div style="color:#6A5B8D;font-size:10.5px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.analyst}</div>
      </div>
      <div style="width:162px;flex-shrink:0;color:#2D1B54;font-weight:600;padding-right:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.client}</div>
      <div style="width:148px;flex-shrink:0;">
        <span class="badge ${r.stageClass}">${r.stage}</span>
      </div>
      <div style="width:166px;flex-shrink:0;">
        <span class="badge ${r.slaClass}" style="font-size:10px;">${r.sla}</span>
      </div>
      <div style="width:110px;flex-shrink:0;color:#3E2E68;font-weight:600;white-space:nowrap;">${r.sdm}</div>
      <div style="width:86px;flex-shrink:0;text-align:right;color:#5A179A;font-weight:800;padding-right:12px;white-space:nowrap;">${r.hrs}</div>
      <div style="width:98px;flex-shrink:0;text-align:right;color:#6E5C96;font-weight:700;padding-right:12px;white-space:nowrap;letter-spacing:0.4px;">R$ ••••••</div>
      <div style="width:152px;flex-shrink:0;display:flex;align-items:center;justify-content:flex-end;gap:6px;">
        <div class="btn-primary" style="padding:5px 12px;font-size:11px;border-radius:5px;">Abrir</div>
        <div class="btn-soft" style="padding:5px 10px;font-size:10.5px;border-radius:5px;">Duplicar</div>
        <div style="width:28px;height:28px;border:1px solid #F3B9B4;background:#FFF7F6;border-radius:5px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${ICON_TRASH("#C42B1C")}</div>
      </div>
    </div>
  `).join("");

  return `
    ${renderHubHeader({
      activeTab: "Orçamentos",
      statusText: "Carteira carregada com sucesso (12 orçamentos • 3.480,0 h estimadas).",
      pushCount: 2,
      privacyOn: true
    })}
    <div style="flex:1;padding:12px 16px;display:flex;flex-direction:column;gap:10px;overflow:hidden;">
      <!-- 4 KPI Cards -->
      <div class="kpi-row">
        <div class="kpi-card">
          <div class="kpi-lbl">Total em Carteira</div>
          <div class="kpi-val">12 orçamentos</div>
          <div class="kpi-sub">3.480,0 h • Alertas SLA: <b style="color:#B45309;">1</b></div>
        </div>
        <div class="kpi-card cyan">
          <div class="kpi-lbl">Em Negociação no Cliente</div>
          <div class="kpi-val">3 propostas</div>
          <div class="kpi-sub">1.140,0 h em aprovação</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-lbl">Aprovados (Go)</div>
          <div class="kpi-val">4 projetos</div>
          <div class="kpi-sub">1.420,0 h em execução</div>
        </div>
        <div class="kpi-card dark">
          <div class="kpi-lbl">Investimento Estimado</div>
          <div class="kpi-val" style="letter-spacing:1.2px;">R$ ••••••••</div>
          <div class="kpi-sub">Modo Reunião ativo • Confidencialidade comercial</div>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="pa-card" style="padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:9px;">
          <div class="pa-input muted" style="width:360px;gap:8px;">
            ${ICON_SEARCH("#7A6B9E")}
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Buscar por código, projeto, cliente, SDM ou analista...</span>
          </div>
          ${paDropdown("Todas as etapas (6)", 200)}
          <div style="height:34px;background:#FFF4DE;border:1px solid #F2BE5C;color:#8F4F00;font-size:11px;font-weight:800;padding:0 13px;border-radius:6px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;">
            ${ICON_CLOCK("#8F4F00")}
            <span>Alertas SLA (1)</span>
          </div>
          <div class="btn-soft" style="height:34px;padding:0 13px;white-space:nowrap;">Comparar A/B</div>
          <div class="btn-soft" style="height:34px;padding:0 13px;background:#FFFFFF;white-space:nowrap;">Limpar Filtros</div>
        </div>
        <div style="font-size:11px;font-weight:700;color:#4B2A85;white-space:nowrap;">
          Exibindo <b>6 de 12</b> • <span style="color:#007A99;">Modo Reunião ON</span>
        </div>
      </div>

      <!-- Portfolio Table -->
      <div class="pa-card" style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
        <div class="tbl-hdr" style="padding:0 25px 0 12px;">
          <div style="width:112px;flex-shrink:0;">CÓDIGO</div>
          <div style="flex:1;min-width:0;">NOME DO ORÇAMENTO &amp; ANALISTA</div>
          <div style="width:162px;flex-shrink:0;">CLIENTE</div>
          <div style="width:148px;flex-shrink:0;">ETAPA</div>
          <div style="width:166px;flex-shrink:0;">SLA ÚTIL (8H/DIA)</div>
          <div style="width:110px;flex-shrink:0;">SDM</div>
          <div style="width:86px;flex-shrink:0;text-align:right;padding-right:12px;">HORAS MÉD.</div>
          <div style="width:98px;flex-shrink:0;text-align:right;padding-right:12px;">INVESTIMENTO</div>
          <div style="width:152px;flex-shrink:0;text-align:right;">AÇÕES</div>
        </div>
        <div style="flex:1;display:flex;overflow:hidden;">
          <div style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
            ${rowHtml}
          </div>
          <div class="pa-scrollbar">
            <span>▲</span>
            <div class="pa-scroll-thumb" style="height:170px;"></div>
            <span>▼</span>
          </div>
        </div>
        <!-- Table Footer -->
        <div style="height:34px;background:#F7F4FD;border-top:1px solid #E1D8F5;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:10.5px;color:#524178;">
          <span><b>Política SLA útil:</b> 8h/dia útil (exclui sábados, domingos e feriados cadastrados) • Atualizado em 29/12/2026 às 19:45</span>
          <span style="font-weight:700;color:#5A179A;">Página 1 de 2 • Mostrar 6 por tela</span>
        </div>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// 3. Central Push Bipartida Overlay — 03-central-push-aprovacao-rapida.png
// ---------------------------------------------------------------------------
function buildPushModalHtml() {
  return wrapPage(`
    <div style="position:relative;width:1366px;height:768px;overflow:hidden;">
      <!-- Dimmed Background Portfolio -->
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;filter:blur(1.2px) brightness(0.82);pointer-events:none;">
        ${buildPortfolioInner()}
      </div>
      <!-- Backdrop -->
      <div style="position:absolute;inset:0;background:rgba(12,3,28,0.58);display:flex;align-items:center;justify-content:center;">
        <!-- Centered Modal (1180 x 600) -->
        <div style="width:1180px;height:600px;background:#FFFFFF;border-radius:10px;border:1px solid #5B319F;box-shadow:0 24px 60px rgba(0,0,0,0.55);overflow:hidden;display:flex;flex-direction:column;">
          <!-- Modal Header -->
          <div style="height:56px;background:#1B063B;border-bottom:2px solid #7F35FD;padding:0 20px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:11px;">
              <div style="width:34px;height:34px;border-radius:8px;background:#2F0E63;border:1px solid #6C3DC4;display:flex;align-items:center;justify-content:center;">
                ${ICON_BELL("#7FF0FF")}
              </div>
              <div>
                <div style="color:#FFFFFF;font-size:15px;font-weight:800;">Central de Notificações Push — Decisões da Sua Alçada &amp; Avisos (3)</div>
                <div style="color:#7FF0FF;font-size:10.5px;font-weight:600;">Ana Martins (ARC06 • ADMIN + ARQUITETO) • Recibos individuais auditáveis no Dataverse</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div style="background:#2A0C5A;border:1px solid #5D33A8;color:#E9E0FC;font-size:11px;font-weight:700;padding:6px 13px;border-radius:6px;">Limpar Informativos</div>
              <div style="background:#2A0C5A;border:1px solid #7FF0FF;color:#7FF0FF;font-size:11px;font-weight:700;padding:6px 13px;border-radius:6px;display:inline-flex;align-items:center;gap:6px;">${ICON_REFRESH("#7FF0FF")}<span>Atualizar</span></div>
              <div style="background:#7F35FD;color:#FFFFFF;font-size:11px;font-weight:800;padding:6px 16px;border-radius:6px;">Fechar</div>
            </div>
          </div>

          <!-- Two Side-by-Side Columns -->
          <div style="flex:1;padding:16px;background:#F6F3FC;display:flex;gap:16px;overflow:hidden;">
            <!-- LEFT COLUMN: Actionable Decisions -->
            <div style="flex:1.12;display:flex;flex-direction:column;gap:10px;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;background:#25084A;color:#FFFFFF;padding:8px 13px;border-radius:7px;">
                <span style="font-size:10.5px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">DECISÕES PENDENTES — APROVAÇÃO OU DEVOLUÇÃO EM 1 CLIQUE</span>
                <span class="badge b-cyan" style="font-size:9.5px;padding:2px 8px;">2 pendentes</span>
              </div>

              <!-- Decision Card 1 -->
              <div style="background:#FFFFFF;border:1px solid #D9C9FA;border-left:5px solid #7F35FD;border-radius:8px;padding:14px 16px;box-shadow:0 2px 6px rgba(18,4,42,0.05);display:flex;flex-direction:column;gap:9px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="badge b-cyan" style="font-size:10px;font-weight:800;">DECISÃO • Em Validação Técnica</span>
                  <span style="color:#6A5B8D;font-size:10.5px;font-weight:600;">Enviado hoje, 14:20 • Há 2h úteis</span>
                </div>
                <div>
                  <div style="color:#12042A;font-size:13.5px;font-weight:800;">AOD-2026.16 — Automação Comercial &amp; Cotação Dynamics 365 Sales</div>
                  <div style="color:#4E3A7A;font-size:11px;font-weight:600;margin-top:2px;">Cliente: Banco Mercantil Sul • Aguardando parecer de arquitetura técnica</div>
                </div>
                <div style="background:#F7F4FD;border:1px solid #E5DCFA;border-radius:6px;padding:8px 11px;display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;font-size:10.5px;color:#35225E;">
                  <div><b>PM Criador:</b> Carla Mendes</div>
                  <div><b>Analista:</b> Diego Costa (AD04)</div>
                  <div><b>SLA:</b> <span style="color:#146C45;font-weight:700;">14,5h úteis (1,8d)</span></div>
                  <div><b>Escopo:</b> 6 RQs • 24 itens</div>
                  <div style="grid-column:1 / -1;"><b>Esforço (O / M / P):</b> <span style="color:#5A179A;font-weight:800;">312h / 384h / 456h</span></div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
                  <div class="btn-soft" style="padding:7px 12px;font-size:10.5px;white-space:nowrap;">Abrir Orçamento</div>
                  <div class="btn-green" style="padding:7px 14px;font-size:10.5px;flex:1;white-space:nowrap;">✓ Aprovar Validação Técnica</div>
                  <div style="background:#B42318;color:#FFFFFF;font-weight:700;font-size:10.5px;padding:7px 13px;border-radius:6px;white-space:nowrap;">✕ Devolver p/ Estimativa</div>
                </div>
              </div>

              <!-- Decision Card 2 -->
              <div style="background:#FFFFFF;border:1px solid #D9C9FA;border-left:5px solid #D97706;border-radius:8px;padding:14px 16px;box-shadow:0 2px 6px rgba(18,4,42,0.05);display:flex;flex-direction:column;gap:9px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="badge b-purple" style="font-size:10px;font-weight:800;">DECISÃO • Em Revisão SDM</span>
                  <span style="color:#B45309;font-size:10.5px;font-weight:800;">SLA Atenção • 22,0h úteis</span>
                </div>
                <div>
                  <div style="color:#12042A;font-size:13.5px;font-weight:800;">AOD-2026.15 — Expansão Field Service &amp; Roteirização de Equipes</div>
                  <div style="color:#4E3A7A;font-size:11px;font-weight:600;margin-top:2px;">Cliente: Energia &amp; Redes Brasil • Validação comercial e margem final</div>
                </div>
                <div style="background:#FFFBF2;border:1px solid #F7DFAC;border-radius:6px;padding:8px 11px;display:grid;grid-template-columns:1fr 1fr;gap:5px 12px;font-size:10.5px;color:#3E2A14;">
                  <div><b>PM Criador:</b> Carla Mendes</div>
                  <div><b>Analista:</b> Bruno Oliveira (AD05)</div>
                  <div><b>SLA:</b> <span style="color:#9A5B00;font-weight:800;">22,0h úteis (2,8d)</span></div>
                  <div><b>Escopo:</b> 7 RQs • 29 itens</div>
                  <div style="grid-column:1 / -1;"><b>Esforço (O / M / P):</b> <span style="color:#5A179A;font-weight:800;">390h / 468h / 546h</span> • Invest.: <b>R$ ••••••</b></div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
                  <div class="btn-soft" style="padding:7px 12px;font-size:10.5px;white-space:nowrap;">Abrir Orçamento</div>
                  <div class="btn-green" style="padding:7px 14px;font-size:10.5px;flex:1;white-space:nowrap;">✓ Aprovar Revisão SDM</div>
                  <div style="background:#B42318;color:#FFFFFF;font-weight:700;font-size:10.5px;padding:7px 13px;border-radius:6px;white-space:nowrap;">✕ Devolver p/ Validação</div>
                </div>
              </div>
            </div>

            <!-- RIGHT COLUMN: Informative Notices -->
            <div style="flex:0.88;display:flex;flex-direction:column;gap:10px;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;background:#104E6B;color:#FFFFFF;padding:8px 13px;border-radius:7px;">
                <span style="font-size:10.5px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;">AVISOS INFORMATIVOS — RECIBO INDIVIDUAL POR USUÁRIO</span>
                <span class="badge" style="background:#7FF0FF;color:#12042A;font-size:9.5px;padding:2px 8px;">2 não lidos</span>
              </div>

              <!-- Info Card 1 -->
              <div style="background:#FFFFFF;border:1px solid #C8E6F2;border-left:5px solid #1B8A5A;border-radius:8px;padding:15px 16px;box-shadow:0 2px 6px rgba(18,4,42,0.05);display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="badge b-green" style="font-size:10px;">INFORMATIVO • Go Confirmado</span>
                  <span style="color:#6A5B8D;font-size:10.5px;font-weight:600;">Ontem, 17:42</span>
                </div>
                <div style="color:#12042A;font-size:13px;font-weight:800;line-height:1.35;">
                  AOD-2026.12 — Atendimento Omnichannel Customer Service
                </div>
                <div style="color:#3E2E68;font-size:11.5px;line-height:1.45;">
                  PO anexada e projeto liberado para <b>Execução Pós-Go</b>. WBS vinculada: <b style="color:#16794D;">WBS-D365-012</b> (512,0 h contratadas em Dynamics 365 Customer Service &amp; Copilot).
                </div>
                <div style="display:flex;align-items:center;gap:8px;padding-top:4px;border-top:1px solid #EDF2F7;">
                  <div class="btn-soft" style="padding:7px 13px;font-size:10.5px;">Abrir Orçamento</div>
                  <div style="background:#0284C7;color:#FFFFFF;font-weight:700;font-size:10.5px;padding:7px 14px;border-radius:6px;margin-left:auto;">✓ Marcar como lida</div>
                </div>
              </div>

              <!-- Info Card 2 -->
              <div style="background:#FFFFFF;border:1px solid #C8E6F2;border-left:5px solid #00B8D9;border-radius:8px;padding:15px 16px;box-shadow:0 2px 6px rgba(18,4,42,0.05);display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="badge" style="background:#E0F7FC;color:#006C8A;border:1px solid #9CE3F2;font-size:10px;">INFORMATIVO • Novo Orçamento Atribuído</span>
                  <span style="color:#6A5B8D;font-size:10.5px;font-weight:600;">Hoje, 09:15</span>
                </div>
                <div style="color:#12042A;font-size:13px;font-weight:800;line-height:1.35;">
                  AOD-2026.18 — Portal Comercial &amp; Automação de Cotações Omnichannel
                </div>
                <div style="color:#3E2E68;font-size:11.5px;line-height:1.45;">
                  Você foi incluída como <b>Arquiteta Revisora</b> por Carla Mendes (PM04). Prazo estimado de SLA útil para conclusão da estimativa: <b>24h úteis</b>.
                </div>
                <div style="display:flex;align-items:center;gap:8px;padding-top:4px;border-top:1px solid #EDF2F7;">
                  <div class="btn-soft" style="padding:7px 13px;font-size:10.5px;">Abrir Orçamento</div>
                  <div style="background:#0284C7;color:#FFFFFF;font-weight:700;font-size:10.5px;padding:7px 14px;border-radius:6px;margin-left:auto;">✓ Marcar como lida</div>
                </div>
              </div>

              <!-- Compact Audit Note -->
              <div style="background:#EDE8FA;border:1px dashed #B9A1F0;border-radius:7px;padding:10px 13px;font-size:10.5px;color:#432874;line-height:1.4;">
                <b>Auditoria Dataverse:</b> cada confirmação de leitura grava um recibo individual (<code style="font-size:10px;background:#FFFFFF;padding:1px 4px;border-radius:3px;">atos_push_lida_por</code>) sem ocultar avisos para os demais participantes do orçamento.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `);
}

// ---------------------------------------------------------------------------
// 4. ScrFitGap — 04-escopo-fitgap-rq-cascata.png
// ---------------------------------------------------------------------------
function buildFitGapHtml() {
  const rqs = [
    { code: "RQ-1", title: "Gestão de Oportunidades & Cotações", count: "5 it.", hrs: "84,0h", active: true },
    { code: "RQ-2", title: "Catálogo de Produtos & Lista de Preços", count: "4 it.", hrs: "68,0h", active: false },
    { code: "RQ-3", title: "Fluxos de Alçada Power Automate", count: "4 it.", hrs: "56,0h", active: false },
    { code: "RQ-4", title: "Painéis Comerciais Power BI", count: "4 it.", hrs: "72,0h", active: false },
    { code: "RQ-5", title: "Integração Corporativa Power Platform", count: "4 it.", hrs: "64,0h", active: false },
    { code: "RQ-6", title: "Portal do Parceiro Power Pages", count: "3 it.", hrs: "40,0h", active: false }
  ];

  const rqHtml = rqs.map(r => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 11px;border-radius:7px;background:${r.active ? "#F1EAFF" : "#FFFFFF"};border:${r.active ? "1.5px solid #7F35FD" : "1px solid #E4DCF5"};box-shadow:${r.active ? "0 2px 6px rgba(127,53,253,0.12)" : "none"};">
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:7px;">
          <span style="background:${r.active ? "#5A179A" : "#EBE3FA"};color:${r.active ? "#FFFFFF" : "#4A1880"};font-size:10px;font-weight:800;padding:2px 7px;border-radius:4px;white-space:nowrap;">${r.code}</span>
          <span style="color:#12042A;font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.title}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:5px;font-size:10.5px;color:#5D4A85;font-weight:600;">
          <span>${r.count}</span>
          <span style="color:#BBA9E2;">•</span>
          <span style="color:${r.active ? "#5A179A" : "#3E2E68"};font-weight:800;">${r.hrs}</span>
          ${r.active ? `<span style="margin-left:auto;background:#7FF0FF;color:#12042A;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;">Ativo</span>` : ""}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
        <div style="width:24px;height:24px;border:1px solid #CDBAF5;background:#FAF8FE;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#5A179A;font-size:11px;font-weight:800;">↑</div>
        <div style="width:24px;height:24px;border:1px solid #CDBAF5;background:#FAF8FE;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#5A179A;font-size:11px;font-weight:800;">↓</div>
        <div style="width:24px;height:24px;border:1px solid #F3B9B4;background:#FFF7F6;border-radius:4px;display:flex;align-items:center;justify-content:center;">${ICON_TRASH("#C42B1C")}</div>
      </div>
    </div>
  `).join("");

  const items = [
    {
      code: "RQ-1.1",
      module: "Dynamics 365 Sales",
      cat: "Desenvolvimento • Complexa",
      title: "Motor de precificação dinâmica e descontos escalonados",
      desc: "Regra server-side via plug-in C# server-side para cálculo de margens, alçadas regionais e impostos em tempo real durante a cotação.",
      omp: "16,0 / 20,0 / 24,0 h",
      checked: true
    },
    {
      code: "RQ-1.2",
      module: "Microsoft Dataverse",
      cat: "Personalização • Média",
      title: "Modelo relacional de oportunidades multi-filial e histórico",
      desc: "Entidades customizadas, chaves alternativas, colunas calculadas e auditoria nativa de revisões comerciais com rastreabilidade completa.",
      omp: "12,0 / 16,0 / 20,0 h",
      checked: false
    },
    {
      code: "RQ-1.3",
      module: "Power Automate",
      cat: "Fluxo de trabalho • Média",
      title: "Aprovação multinível de propostas fora da alçada padrão",
      desc: "Orquestração assíncrona com SLA útil, escalonamento automático para Gerente Comercial/SDM e notificação acionável no Teams e e-mail.",
      omp: "10,0 / 14,0 / 18,0 h",
      checked: false
    },
    {
      code: "RQ-1.4",
      module: "Power Apps",
      cat: "Configuração • Simples",
      title: "Visão guiada de qualificação comercial e checklist de proposta",
      desc: "Business Process Flow e formulário Model-Driven com validações condicionais por segmento, origem do lead e probabilidade de fechamento.",
      omp: "6,0 / 8,0 / 10,0 h",
      checked: false
    },
    {
      code: "RQ-2.1",
      module: "Power BI",
      cat: "Desenvolvimento • Complexa",
      title: "Dashboard executivo de conversão, funil e margem de cotações",
      desc: "Painel embebido no Dynamics 365 Sales com indicadores de win-rate, ciclo médio de aprovação e rentabilidade por unidade de negócio.",
      omp: "16,0 / 20,0 / 24,0 h",
      checked: false
    }
  ];

  const itemsHtml = items.map((it, idx) => `
    <div style="display:flex;align-items:center;gap:11px;padding:11px 14px;background:${it.checked ? "#F5EFFF" : idx % 2 === 0 ? "#FFFFFF" : "#FAF8FE"};border-bottom:1px solid #E7DDF9;min-height:92px;">
      <div class="pa-chk ${it.checked ? "checked" : ""}">${it.checked ? "✓" : ""}</div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:nowrap;">
          <span class="badge b-purple" style="border-radius:5px;font-size:10.5px;padding:3px 9px;font-weight:800;">${it.code}</span>
          <span class="badge b-lav" style="font-size:10px;padding:2px 9px;">${it.module}</span>
          <span class="badge b-cyan" style="font-size:10px;padding:2px 9px;">${it.cat}</span>
        </div>
        <div style="color:#12042A;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</div>
        <div style="color:#5B4A80;font-size:11px;line-height:1.35;white-space:normal;">${it.desc}</div>
      </div>
      <div style="width:162px;flex-shrink:0;text-align:right;padding-right:6px;">
        <div style="color:#5A179A;font-size:12.5px;font-weight:800;white-space:nowrap;">${it.omp}</div>
        <div style="color:#7A6B9E;font-size:9.5px;font-weight:600;margin-top:2px;">Otim. / Méd. / Pess.</div>
      </div>
      <div style="width:128px;flex-shrink:0;display:flex;align-items:center;justify-content:flex-end;gap:5px;">
        <div style="width:26px;height:26px;border:1px solid #CDBAF5;background:#FFFFFF;border-radius:5px;display:flex;align-items:center;justify-content:center;color:#5A179A;font-size:11px;font-weight:800;">↑</div>
        <div style="width:26px;height:26px;border:1px solid #CDBAF5;background:#FFFFFF;border-radius:5px;display:flex;align-items:center;justify-content:center;color:#5A179A;font-size:11px;font-weight:800;">↓</div>
        <div style="width:26px;height:26px;border:1px solid #CDBAF5;background:#F4EFFF;border-radius:5px;display:flex;align-items:center;justify-content:center;">${ICON_EDIT("#5A179A")}</div>
        <div style="width:26px;height:26px;border:1px solid #F3B9B4;background:#FFF7F6;border-radius:5px;display:flex;align-items:center;justify-content:center;">${ICON_TRASH("#C42B1C")}</div>
      </div>
    </div>
  `).join("");

  return wrapPage(`
    ${renderWorkspaceHeader({ activeStep: 1 })}
    <div style="height:640px;flex:1;padding:10px 14px;display:flex;gap:12px;overflow:hidden;">
      <!-- LEFT: Requisitos (6) -->
      <div class="pa-card" style="width:390px;flex-shrink:0;display:flex;flex-direction:column;overflow:hidden;">
        <div style="height:40px;background:#1B063B;padding:0 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <span style="color:#FFFFFF;font-size:11.5px;font-weight:800;letter-spacing:0.4px;">REQUISITOS (6)</span>
          <span class="badge b-cyan" style="font-size:10px;padding:2px 9px;">Todos (24)</span>
        </div>

        <!-- New RQ Bar -->
        <div style="padding:9px 10px;background:#F4EFFF;border-bottom:1px solid #DED2FA;display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <div style="height:32px;background:#25084A;color:#7FF0FF;font-size:10.5px;font-weight:800;padding:0 9px;border-radius:5px;display:flex;align-items:center;flex-shrink:0;">RQ-7</div>
          <div class="pa-input muted" style="height:32px;flex:1;background:#FFFFFF;font-size:11.5px;">Novo requisito...</div>
          <div class="btn-primary" style="height:32px;padding:0 12px;font-size:11px;white-space:nowrap;">+ Criar</div>
        </div>

        <!-- RQ List -->
        <div style="flex:1;display:flex;overflow:hidden;">
          <div style="flex:1;padding:9px 10px;display:flex;flex-direction:column;gap:8px;overflow:hidden;background:#FAF8FE;">
            ${rqHtml}
          </div>
          <div class="pa-scrollbar">
            <span>▲</span>
            <div class="pa-scroll-thumb" style="height:220px;"></div>
            <span>▼</span>
          </div>
        </div>

        <div style="height:34px;background:#F4EFFF;border-top:1px solid #DED2FA;padding:0 12px;display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#4B2A85;font-weight:700;flex-shrink:0;">
          <span>Reordenação em cascata automática</span>
          <span style="color:#5A179A;">6 RQs • 384,0 h méd.</span>
        </div>
      </div>

      <!-- RIGHT: Itens Fit-Gap (24) -->
      <div class="pa-card" style="flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;">
        <!-- Dark Header -->
        <div style="height:40px;background:#1B063B;padding:0 14px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="display:flex;align-items:center;gap:7px;color:#E7DDFC;font-size:10.5px;font-weight:700;">
              <div class="pa-chk" style="width:16px;height:16px;background:#2C0E5E;border-color:#7FF0FF;"></div>
              <span>Selecionar Visíveis</span>
            </div>
            <span style="color:#5D3D94;">|</span>
            <span style="color:#FFFFFF;font-size:11px;font-weight:800;letter-spacing:0.35px;">ITENS FIT-GAP — HIERARQUIA AUTOMÁTICA <span style="color:#7FF0FF;">RQ-X.Y</span></span>
          </div>
          <div style="display:flex;align-items:center;gap:18px;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:0.35px;">
            <span style="width:155px;text-align:right;">HORAS O / M / P</span>
            <span style="width:128px;text-align:right;">AÇÕES</span>
          </div>
        </div>

        <!-- Filter Row -->
        <div style="padding:9px 12px;background:#F7F4FD;border-bottom:1px solid #E1D8F5;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;">
            <div class="pa-input muted" style="height:32px;flex:1;max-width:235px;background:#FFFFFF;gap:7px;font-size:11.5px;">
              ${ICON_SEARCH("#7A6B9E")}
              <span>Buscar...</span>
            </div>
            ${paDropdown("Todas as categorias", 185).replace("height: 34px", "height:32px")}
            ${paDropdown("Todas as complexidades", 185).replace("height: 34px", "height:32px")}
            <div class="btn-soft" style="height:32px;padding:0 12px;background:#FFFFFF;font-size:11px;white-space:nowrap;">Limpar</div>
          </div>
          <div class="btn-primary" style="height:32px;padding:0 14px;font-size:11px;white-space:nowrap;">+ Novo Item</div>
        </div>

        <!-- 5 Detailed Items + Scrollbar -->
        <div style="flex:1;display:flex;overflow:hidden;">
          <div style="flex:1;display:flex;flex-direction:column;overflow:hidden;">
            ${itemsHtml}
          </div>
          <div class="pa-scrollbar">
            <span>▲</span>
            <div class="pa-scroll-thumb" style="height:145px;"></div>
            <span>▼</span>
          </div>
        </div>

        <!-- Summary Footer -->
        <div style="height:36px;background:#25084A;padding:0 14px;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#E7DDFC;flex-shrink:0;">
          <span>Exibindo <b>5 de 24</b> itens (filtro rápido RQ-1 ativo + próximo RQ-2.1) • 1 selecionado</span>
          <span style="color:#7FF0FF;font-weight:800;">Tecnologia oficial: Microsoft Dynamics 365 &amp; Power Platform</span>
        </div>
      </div>
    </div>
  `);
}

function renderScreen(fileName, html) {
  const htmlPath = path.join(TMP_DIR, `${fileName}.html`);
  const pngPath = path.join(OUT_DIR, fileName);
  fs.writeFileSync(htmlPath, html, "utf8");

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
  return { fileName, pngPath, sizeBytes: stat.size };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const jobs = [
    ["01-login-acesso-multiperfil.png", buildLoginHtml()],
    ["02-carteira-orcamentos-hub.png", wrapPage(buildPortfolioInner())],
    ["03-central-push-aprovacao-rapida.png", buildPushModalHtml()],
    ["04-escopo-fitgap-rq-cascata.png", buildFitGapHtml()]
  ];

  const results = [];
  for (const [name, html] of jobs) {
    results.push(renderScreen(name, html));
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  for (const r of results) {
    console.log(`${r.fileName} -> ${r.sizeBytes} bytes (${(r.sizeBytes / 1024).toFixed(1)} KB)`);
  }
}

main();
