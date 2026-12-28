const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const zlib = require("node:zlib");
const { CompressionStream: NodeCS, DecompressionStream: NodeDS } = require("node:stream/web");
const { Blob: NodeBlob } = require("node:buffer");

const webResDir = path.join(__dirname, "..", "DynamicsFitGapStudio", "src", "WebResources");

function createMiniXmlDom() {
    function decodeEntities(s) {
        return String(s || "")
            .replace(/&quot;/g, "\"")
            .replace(/&apos;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&");
    }
    function encodeEntities(s, isAttr) {
        let out = String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        if (isAttr) out = out.replace(/"/g, "&quot;");
        return out;
    }
    class XmlNode {
        constructor(nodeType, namespaceURI, qName) {
            this.nodeType = nodeType;
            this.namespaceURI = namespaceURI || null;
            this.tagName = qName || "";
            const colon = this.tagName.indexOf(":");
            this.prefix = colon >= 0 ? this.tagName.slice(0, colon) : null;
            this.localName = colon >= 0 ? this.tagName.slice(colon + 1) : this.tagName;
            this.attributes = [];
            this.childNodes = [];
            this.parentNode = null;
            this._text = "";
        }
        get children() {
            return this.childNodes.filter((c) => c.nodeType === 1);
        }
        get firstElementChild() {
            return this.childNodes.find((c) => c.nodeType === 1) || null;
        }
        get nextSibling() {
            if (!this.parentNode) return null;
            const idx = this.parentNode.childNodes.indexOf(this);
            return idx >= 0 && idx + 1 < this.parentNode.childNodes.length ? this.parentNode.childNodes[idx + 1] : null;
        }
        get nextElementSibling() {
            if (!this.parentNode) return null;
            const siblings = this.parentNode.childNodes;
            for (let i = siblings.indexOf(this) + 1; i < siblings.length; i++) {
                if (siblings[i].nodeType === 1) return siblings[i];
            }
            return null;
        }
        get textContent() {
            if (this.nodeType === 3) return this._text;
            return this.childNodes.map((c) => c.textContent).join("");
        }
        set textContent(val) {
            if (this.nodeType === 3) {
                this._text = String(val == null ? "" : val);
                return;
            }
            this.childNodes.forEach((c) => { c.parentNode = null; });
            this.childNodes = [];
            if (val !== null && val !== undefined && String(val) !== "") {
                const tn = new XmlNode(3, null, "#text");
                tn._text = String(val);
                this.appendChild(tn);
            }
        }
        appendChild(child) {
            if (child.parentNode) child.parentNode.removeChild(child);
            child.parentNode = this;
            this.childNodes.push(child);
            return child;
        }
        removeChild(child) {
            const idx = this.childNodes.indexOf(child);
            if (idx >= 0) {
                this.childNodes.splice(idx, 1);
                child.parentNode = null;
            }
            return child;
        }
        insertBefore(newNode, refNode) {
            if (!refNode) return this.appendChild(newNode);
            if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
            const idx = this.childNodes.indexOf(refNode);
            newNode.parentNode = this;
            if (idx >= 0) this.childNodes.splice(idx, 0, newNode);
            else this.childNodes.push(newNode);
            return newNode;
        }
        insertAdjacentElement(pos, el) {
            if (pos === "afterend" && this.parentNode) {
                this.parentNode.insertBefore(el, this.nextSibling);
            }
            return el;
        }
        setAttribute(name, val) {
            const ex = this.attributes.find((a) => a.name === name);
            if (ex) ex.value = String(val);
            else this.attributes.push({ ns: null, name, localName: name.split(":").pop(), value: String(val) });
        }
        setAttributeNS(ns, qName, val) {
            const ex = this.attributes.find((a) => a.name === qName || (a.ns === ns && a.localName === qName.split(":").pop()));
            if (ex) { ex.name = qName; ex.value = String(val); }
            else this.attributes.push({ ns, name: qName, localName: qName.split(":").pop(), value: String(val) });
        }
        getAttribute(name) {
            const ex = this.attributes.find((a) => a.name === name || a.localName === name);
            return ex ? ex.value : null;
        }
        cloneNode(deep) {
            const copy = new XmlNode(this.nodeType, this.namespaceURI, this.tagName);
            copy._text = this._text;
            copy.attributes = this.attributes.map((a) => ({ ...a }));
            if (deep) {
                for (const ch of this.childNodes) copy.appendChild(ch.cloneNode(true));
            }
            return copy;
        }
        getElementsByTagNameNS(ns, local) {
            const out = [];
            const walk = (n) => {
                for (const ch of n.childNodes) {
                    if (ch.nodeType === 1) {
                        if ((ns === "*" || ch.namespaceURI === ns) && (local === "*" || ch.localName === local)) {
                            out.push(ch);
                        }
                        walk(ch);
                    }
                }
            };
            walk(this);
            return out;
        }
        createElementNS(ns, qName) {
            return new XmlNode(1, ns, qName);
        }
        get documentElement() {
            return this.firstElementChild;
        }
    }

    function parseXmlString(xmlStr) {
        const doc = new XmlNode(9, null, "#document");
        const nsStack = [{ xml: "http://www.w3.org/XML/1998/namespace" }];
        const nodeStack = [doc];
        const tokenRe = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<\/([A-Za-z0-9_.:-]+)\s*>|<([A-Za-z0-9_.:-]+)((?:\s+[A-Za-z0-9_.:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
        let m;
        while ((m = tokenRe.exec(xmlStr)) !== null) {
            if (m[1]) {
                nodeStack.pop();
                nsStack.pop();
            } else if (m[2]) {
                const qName = m[2];
                const attrPart = m[3] || "";
                const selfClose = m[4] === "/";
                const curNs = { ...nsStack[nsStack.length - 1] };
                const rawAttrs = [];
                const attrRe = /([A-Za-z0-9_.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
                let am;
                while ((am = attrRe.exec(attrPart)) !== null) {
                    const aName = am[1];
                    const aVal = decodeEntities(am[2] !== undefined ? am[2] : am[3]);
                    rawAttrs.push({ name: aName, value: aVal });
                    if (aName === "xmlns") curNs[""] = aVal;
                    else if (aName.startsWith("xmlns:")) curNs[aName.slice(6)] = aVal;
                }
                const colon = qName.indexOf(":");
                const prefix = colon >= 0 ? qName.slice(0, colon) : "";
                const elNs = curNs[prefix] || null;
                const el = new XmlNode(1, elNs, qName);
                for (const ra of rawAttrs) {
                    const ac = ra.name.indexOf(":");
                    const ap = ac >= 0 ? ra.name.slice(0, ac) : null;
                    el.attributes.push({
                        ns: ap && ap !== "xmlns" ? (curNs[ap] || null) : null,
                        name: ra.name,
                        localName: ac >= 0 ? ra.name.slice(ac + 1) : ra.name,
                        value: ra.value
                    });
                }
                nodeStack[nodeStack.length - 1].appendChild(el);
                if (!selfClose) {
                    nodeStack.push(el);
                    nsStack.push(curNs);
                }
            } else if (m[5] !== undefined) {
                const txt = decodeEntities(m[5]);
                if (txt.length > 0 && nodeStack.length > 1) {
                    const tn = new XmlNode(3, null, "#text");
                    tn._text = txt;
                    nodeStack[nodeStack.length - 1].appendChild(tn);
                }
            }
        }
        return doc;
    }

    function serializeNode(node, activeNs) {
        if (node.nodeType === 9) {
            return node.childNodes.map((c) => serializeNode(c, { xml: "http://www.w3.org/XML/1998/namespace" })).join("");
        }
        if (node.nodeType === 3) {
            return encodeEntities(node._text, false);
        }
        const nextNs = { ...activeNs };
        const attrsOut = [];
        for (const a of node.attributes) {
            if (a.name === "xmlns") nextNs[""] = a.value;
            else if (a.name.startsWith("xmlns:")) nextNs[a.name.slice(6)] = a.value;
            attrsOut.push(`${a.name}="${encodeEntities(a.value, true)}"`);
        }
        const prefKey = node.prefix || "";
        if (node.namespaceURI && nextNs[prefKey] !== node.namespaceURI) {
            nextNs[prefKey] = node.namespaceURI;
            const xmlnsAttr = prefKey ? `xmlns:${prefKey}` : "xmlns";
            if (!node.attributes.some((a) => a.name === xmlnsAttr)) {
                attrsOut.unshift(`${xmlnsAttr}="${encodeEntities(node.namespaceURI, true)}"`);
            }
        }
        const attrStr = attrsOut.length ? " " + attrsOut.join(" ") : "";
        if (!node.childNodes.length) {
            return `<${node.tagName}${attrStr}/>`;
        }
        const inner = node.childNodes.map((c) => serializeNode(c, nextNs)).join("");
        return `<${node.tagName}${attrStr}>${inner}</${node.tagName}>`;
    }

    return {
        DOMParser: class {
            parseFromString(str) { return parseXmlString(str); }
        },
        XMLSerializer: class {
            serializeToString(doc) { return serializeNode(doc, {}); }
        }
    };
}

function createExporterSandbox() {
    const { DOMParser, XMLSerializer } = createMiniXmlDom();
    const png1x1Base64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const sb = {
        window: {},
        console,
        TextEncoder,
        TextDecoder,
        Uint8Array,
        Uint32Array,
        DataView,
        ArrayBuffer,
        Set,
        Map,
        Date,
        Math,
        Number,
        String,
        Object,
        JSON,
        CompressionStream: NodeCS,
        DecompressionStream: NodeDS,
        Blob: NodeBlob,
        DOMParser,
        XMLSerializer,
        document: {
            createElement(tag) {
                if (String(tag).toLowerCase() === "canvas") {
                    return {
                        width: 100,
                        height: 60,
                        getContext() {
                            return {
                                fillStyle: "",
                                strokeStyle: "",
                                font: "",
                                lineWidth: 1,
                                fillRect() {},
                                beginPath() {},
                                moveTo() {},
                                lineTo() {},
                                stroke() {},
                                roundRect() {},
                                fill() {},
                                fillText() {}
                            };
                        },
                        toDataURL() { return "data:image/png;base64," + png1x1Base64; }
                    };
                }
                return {};
            }
        },
        setTimeout,
        clearTimeout
    };
    sb.window = sb;
    for (const wr of ["atos_TechTemplate.js", "atos_CommTemplate.js", "atos_ScheduleAutomation.js", "atos_FitGapEngine.js", "atos_SemantixDocxExporter.js"]) {
        const code = fs.readFileSync(path.join(webResDir, wr), "utf8");
        vm.runInNewContext(code, sb, { filename: wr });
    }
    return sb;
}

function unzipXmlEntries(zipBytes) {
    const buf = Buffer.from(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
    let eocd = -1;
    for (let p = buf.length - 22; p >= 0; p--) {
        if (buf.readUInt32LE(p) === 0x06054b50) { eocd = p; break; }
    }
    assert.ok(eocd >= 0, "Expected valid ZIP EOCD signature");
    const totalEntries = buf.readUInt16LE(eocd + 10);
    let ptr = buf.readUInt32LE(eocd + 16);
    const out = {};
    for (let i = 0; i < totalEntries; i++) {
        assert.equal(buf.readUInt32LE(ptr), 0x02014b50, "Invalid central directory signature");
        const method = buf.readUInt16LE(ptr + 10);
        const storedCrc = buf.readUInt32LE(ptr + 16) >>> 0;
        const compSz = buf.readUInt32LE(ptr + 20);
        const uncompSz = buf.readUInt32LE(ptr + 24);
        const nameLen = buf.readUInt16LE(ptr + 28);
        const extraLen = buf.readUInt16LE(ptr + 30);
        const commentLen = buf.readUInt16LE(ptr + 32);
        const localOff = buf.readUInt32LE(ptr + 42);
        const name = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString("utf8");
        const lNameLen = buf.readUInt16LE(localOff + 26);
        const lExtraLen = buf.readUInt16LE(localOff + 28);
        const compSlice = buf.subarray(localOff + 30 + lNameLen + lExtraLen, localOff + 30 + lNameLen + lExtraLen + compSz);
        const rawEntry = method === 8 ? zlib.inflateRawSync(compSlice) : compSlice;
        assert.equal(storedCrc, zlib.crc32(rawEntry) >>> 0, `CRC32 mismatch on ${name}`);
        assert.equal(uncompSz, rawEntry.length, `Uncompressed size mismatch on ${name}`);
        if (name.endsWith(".xml") || name.endsWith(".rels")) {
            out[name] = rawEntry.toString("utf8");
        }
        ptr += 46 + nameLen + extraLen + commentLen;
    }
    return out;
}

function parseWorksheetMatrix(sheetXml) {
    const rows = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rm;
    while ((rm = rowRe.exec(sheetXml)) !== null) {
        const rowVals = [];
        const cellRe = /<c\b[^>]*>([\s\S]*?)<\/c>/g;
        let cm;
        while ((cm = cellRe.exec(rm[1])) !== null) {
            const inner = cm[1];
            const tMatch = inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
            const vMatch = inner.match(/<v>([\s\S]*?)<\/v>/);
            if (tMatch) {
                rowVals.push(
                    tMatch[1]
                        .replace(/&quot;/g, "\"")
                        .replace(/&gt;/g, ">")
                        .replace(/&lt;/g, "<")
                        .replace(/&amp;/g, "&")
                );
            } else if (vMatch) {
                rowVals.push(Number(vMatch[1]));
            } else {
                rowVals.push("");
            }
        }
        rows.push(rowVals);
    }
    return rows;
}

test("v5.1.0 Review Focus #1: exportProjectToDesktopJson resolves atos_codigoproposta & atos_codigowbs and createCommercialDocxBytes / createTechnicalDocxBytes strip SDT dataBinding and update core.xml + app.xml", async () => {
    const sb = createExporterSandbox();
    const { Engine, SemantixDocx } = sb.DynamicsFitGap;

    let capturedSelect = "";
    const mockXrm = {
        WebApi: {
            retrieveRecord: async (entityName, id, query) => {
                if (entityName === "atos_projeto") capturedSelect = query;
                return {
                    atos_nomedoprojeto: "Portal Corporativo de Atendimento",
                    atos_cliente: "Cliente Automotivo Brasil",
                    atos_datadeinicio: "2027-01-04",
                    atos_coeficientedeseguranca: 40,
                    atos_margem: 35,
                    atos_impostos: 11.05,
                    atos_adicional: 5,
                    atos_codigoproposta: "AOD-7788.26",
                    atos_codigowbs: "WBS-VW-001",
                    atos_governancacomercial: JSON.stringify({ Stage: "Go", ProposalCode: "AOD-FALLBACK", WbsCode: "WBS-FALLBACK" }),
                    atos_detalhesproposta: "{}"
                };
            },
            retrieveMultipleRecords: async (entityName) => {
                if (entityName === "atos_requisito") {
                    return { entities: [{ atos_requisitoid: "11111111-1111-1111-1111-111111111111", atos_codigorq: "RQ-01", atos_titulo: "Gestão de Casos", atos_ordem: 1 }] };
                }
                if (entityName === "atos_fitgapitem") {
                    return { entities: [{ "rq.atos_codigorq": "RQ-01", atos_ordem: 1, atos_codigoitem: "RQ-01.1", atos_fitgapitem: "Fila de SLA", atos_descricao: "Fila automática de SLA", atos_plataformaourecurso: "Dynamics 365 Customer Service", atos_categoria: "Configuração", atos_complexidade: "Média" }] };
                }
                if (entityName === "atos_taxadecomplexidade") {
                    return { entities: [{ atos_taxadecomplexidadeid: "22222222-2222-2222-2222-222222222222", atos_categoria: "Configuração", atos_complexidade: "Média", atos_horasotimistas: 4, atos_horaspessimistas: 8 }] };
                }
                return { entities: [] };
            }
        }
    };

    const exportedDoc = await Engine.exportProjectToDesktopJson(mockXrm, "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
    assert.match(capturedSelect, /atos_codigoproposta/, "$select on atos_projeto must include atos_codigoproposta");
    assert.match(capturedSelect, /atos_governancacomercial/, "$select on atos_projeto must include atos_governancacomercial");
    assert.match(capturedSelect, /atos_codigowbs/, "$select on atos_projeto must include atos_codigowbs");
    assert.equal(exportedDoc.ProposalCode, "AOD-7788.26", "ProposalCode must come from atos_codigoproposta even when atos_detalhesproposta is '{}'");

    const commBytes = await SemantixDocx.createCommercialDocxBytes(exportedDoc);
    const commXml = unzipXmlEntries(commBytes);

    const docXml = commXml["word/document.xml"];
    assert.ok(docXml, "word/document.xml must exist in commercial .docx");
    assert.ok(!docXml.includes("dataBinding"), "word/document.xml must have ZERO <w:dataBinding> elements");
    assert.ok(!docXml.includes("<w:placeholder"), "word/document.xml must have ZERO <w:placeholder> elements");
    assert.ok(!docXml.includes("AODXXXX.ANO"), "word/document.xml must have ZERO 'AODXXXX.ANO' placeholders");
    assert.ok(!docXml.includes("Nome do Projeto"), "word/document.xml must have ZERO 'Nome do Projeto' placeholders");

    const plainText = (docXml.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, "")).join("\n");
    assert.match(plainText, /AOD-7788\.26 - Portal Corporativo de Atendimento/, "Cover subtitle & body must include 'AOD-7788.26 - Portal Corporativo de Atendimento'");
    assert.match(plainText, /esta proposta comercial apresenta os valores e condições dos serviços para o projeto AOD-7788\.26 - Portal Corporativo de Atendimento/i);
    assert.match(plainText, /apresenta-se a estimativa comercial do projeto AOD-7788\.26 - Portal Corporativo de Atendimento/i);
    assert.match(plainText, /Proposta Comercial &quot;AOD-7788\.26 - Portal Corporativo de Atendimento - Proposta Comercial&quot;|Proposta Comercial "AOD-7788\.26 - Portal Corporativo de Atendimento - Proposta Comercial"/);

    for (const [entryName, xmlContent] of Object.entries(commXml)) {
        if (/^word\/(header|footer)\d*\.xml$/i.test(entryName)) {
            assert.ok(!xmlContent.includes("dataBinding"), `${entryName} must have ZERO <w:dataBinding>`);
            assert.ok(!xmlContent.includes("AODXXXX.ANO"), `${entryName} must have ZERO 'AODXXXX.ANO'`);
        }
    }

    assert.ok(commXml["docProps/core.xml"], "docProps/core.xml must exist");
    assert.match(commXml["docProps/core.xml"], /<cp:category[^>]*>AOD-7788\.26 - Portal Corporativo de Atendimento<\/cp:category>/);
    assert.ok(!commXml["docProps/core.xml"].includes("AODXXXX.ANO"), "docProps/core.xml must have ZERO 'AODXXXX.ANO'");

    assert.ok(commXml["docProps/app.xml"], "docProps/app.xml must exist");
    assert.match(commXml["docProps/app.xml"], /<Company[^>]*>Cliente Automotivo Brasil<\/Company>/);

    // Also verify empty ProposalCode fallback never leaves AODXXXX.ANO and Technical .docx strips SDT bindings too
    const emptyCodeCommBytes = await SemantixDocx.createCommercialDocxBytes({
        Name: "Projeto Sem Código",
        Client: "Organização Beta",
        ProposalCode: ""
    });
    const emptyCommXml = unzipXmlEntries(emptyCodeCommBytes);
    assert.ok(!emptyCommXml["word/document.xml"].includes("AODXXXX.ANO"), "Empty ProposalCode must fallback cleanly ('S/C') without leaving 'AODXXXX.ANO'");
    assert.ok(!emptyCommXml["docProps/core.xml"].includes("AODXXXX.ANO"), "Empty ProposalCode core.xml must not contain 'AODXXXX.ANO'");

    const techBytes = await SemantixDocx.createTechnicalDocxBytes(exportedDoc);
    const techXml = unzipXmlEntries(techBytes);
    assert.ok(!techXml["word/document.xml"].includes("dataBinding"), "Technical word/document.xml must have ZERO <w:dataBinding>");
});

test("v5.1.0 Review Focus #2: createMonthlyCapacityXlsxBytes generates 3-sheet Timesheet & WBS workbook with exact net hours, bench row, and ZERO R$ or tariff metadata", async () => {
    const sb = createExporterSandbox();
    const { SemantixDocx } = sb.DynamicsFitGap;

    const queriedEntities = [];
    const mockXrm = {
        WebApi: {
            retrieveMultipleRecords: async (entityName, query) => {
                queriedEntities.push({ entityName, query });
                if (entityName === "atos_usuariofitgap") {
                    return {
                        entities: [
                            {
                                atos_usuariofitgapid: "u1111111-1111-1111-1111-111111111111",
                                atos_nomecompleto: "Colaborador Alfa",
                                atos_email: "alfa@semantix.demo",
                                atos_cargosigla: "AD04",
                                atos_perfisacesso: "ANALISTA",
                                atos_capacidadebase: 100,
                                atos_ativo: "Sim"
                            },
                            {
                                atos_usuariofitgapid: "u2222222-2222-2222-2222-222222222222",
                                atos_nomecompleto: "Colaborador Beta",
                                atos_email: "beta@semantix.demo",
                                atos_cargosigla: "ARC05",
                                atos_perfisacesso: "ARQUITETO",
                                atos_capacidadebase: null,
                                atos_ativo: "Sim"
                            },
                            {
                                atos_usuariofitgapid: "u3333333-3333-3333-3333-333333333333",
                                atos_nomecompleto: "Gestor Executivo",
                                atos_email: "sdm@semantix.demo",
                                atos_cargosigla: "SDM",
                                atos_perfisacesso: "SDM",
                                atos_capacidadebase: null,
                                atos_ativo: "Sim"
                            },
                            {
                                atos_usuariofitgapid: "u4444444-4444-4444-4444-444444444444",
                                atos_nomecompleto: "Inativo Ex-Colaborador",
                                atos_email: "inativo@semantix.demo",
                                atos_cargosigla: "AD03",
                                atos_perfisacesso: "ANALISTA",
                                atos_capacidadebase: 100,
                                atos_ativo: "Não"
                            }
                        ]
                    };
                }
                if (entityName === "atos_projeto") {
                    return {
                        entities: [
                            {
                                atos_projetoid: "p1111111-1111-1111-1111-111111111111",
                                atos_codigoproposta: "AOD-7788.26",
                                atos_codigowbs: "WBS-VW-001",
                                atos_nomedoprojeto: "Portal Comercial Omnichannel",
                                atos_cliente: "Montadora Nacional",
                                atos_etapacomercial: "Go",
                                atos_statusexecucao: "Em Execução",
                                atos_governancacomercial: "{}",
                                atos_detalhesproposta: "{}"
                            },
                            {
                                atos_projetoid: "p2222222-2222-2222-2222-222222222222",
                                atos_codigoproposta: "AOD-8800.26",
                                atos_codigowbs: "",
                                atos_nomedoprojeto: "Atendimento Digital Inteligente",
                                atos_cliente: "Rede Varejista",
                                atos_etapacomercial: "Go",
                                atos_statusexecucao: "Aguardando Kickoff",
                                atos_governancacomercial: "{}",
                                atos_detalhesproposta: "{}"
                            },
                            {
                                atos_projetoid: "p3333333-3333-3333-3333-333333333333",
                                atos_codigoproposta: "AOD-9999.26",
                                atos_codigowbs: "WBS-NAOGO",
                                atos_nomedoprojeto: "Orçamento Ainda em Estimativa",
                                atos_cliente: "Prospecto",
                                atos_etapacomercial: "Em Estimativa",
                                atos_statusexecucao: "Não Iniciado",
                                atos_governancacomercial: "{}",
                                atos_detalhesproposta: "{}"
                            }
                        ]
                    };
                }
                if (entityName === "atos_alocacaonominal") {
                    return {
                        entities: [
                            {
                                atos_alocacaonominalid: "a1111111-1111-1111-1111-111111111111",
                                _atos_projeto_value: "p1111111-1111-1111-1111-111111111111",
                                _atos_usuario_value: "u1111111-1111-1111-1111-111111111111",
                                atos_emailprofissional: "alfa@semantix.demo",
                                atos_nomeprofissional: "Colaborador Alfa",
                                atos_cargosigla: "AD04",
                                atos_papelprojeto: "Consultor Funcional",
                                atos_datainicio: "2026-12-15",
                                atos_datatermino: "2027-02-28",
                                atos_percentualalocacao: 50
                            },
                            {
                                atos_alocacaonominalid: "a2222222-2222-2222-2222-222222222222",
                                _atos_projeto_value: "p2222222-2222-2222-2222-222222222222",
                                _atos_usuario_value: "u1111111-1111-1111-1111-111111111111",
                                atos_emailprofissional: "alfa@semantix.demo",
                                atos_nomeprofissional: "Colaborador Alfa",
                                atos_cargosigla: "AD04",
                                atos_papelprojeto: "Especialista Dynamics",
                                atos_datainicio: "2027-01-18",
                                atos_datatermino: "2027-01-31",
                                atos_percentualalocacao: 25
                            },
                            {
                                atos_alocacaonominalid: "a3333333-3333-3333-3333-333333333333",
                                _atos_projeto_value: "p3333333-3333-3333-3333-333333333333",
                                _atos_usuario_value: "u2222222-2222-2222-2222-222222222222",
                                atos_emailprofissional: "beta@semantix.demo",
                                atos_nomeprofissional: "Colaborador Beta",
                                atos_cargosigla: "ARC05",
                                atos_papelprojeto: "Arquiteto",
                                atos_datainicio: "2027-01-01",
                                atos_datatermino: "2027-01-31",
                                atos_percentualalocacao: 100
                            }
                        ]
                    };
                }
                if (entityName === "atos_feriasausencia") {
                    return {
                        entities: [
                            {
                                atos_feriasausenciaid: "v1111111-1111-1111-1111-111111111111",
                                _atos_usuario_value: "u1111111-1111-1111-1111-111111111111",
                                atos_emailprofissional: "alfa@semantix.demo",
                                atos_nomeprofissional: "Colaborador Alfa",
                                atos_tipoausencia: "Férias",
                                atos_datainicio: "2027-01-11",
                                atos_datatermino: "2027-01-15",
                                atos_observacao: "Recesso programado"
                            }
                        ]
                    };
                }
                if (entityName === "atos_feriado") {
                    return {
                        entities: [
                            { atos_data: "2027-01-25", atos_nome: "Aniversário de São Paulo", _atos_projeto_value: null },
                            { atos_data: "2027-01-20", atos_nome: "Feriado Local de Outro Projeto", _atos_projeto_value: "p9999999-9999-9999-9999-999999999999" }
                        ]
                    };
                }
                return { entities: [] };
            }
        }
    };

    assert.equal(typeof SemantixDocx.createMonthlyCapacityXlsxBytes, "function", "createMonthlyCapacityXlsxBytes must be exported on SemantixDocx");
    const xlsxBytes = await SemantixDocx.createMonthlyCapacityXlsxBytes(mockXrm, 2027, 1);
    assert.ok(xlsxBytes instanceof Uint8Array && xlsxBytes.byteLength > 1000);

    const xmlMap = unzipXmlEntries(xlsxBytes);
    assert.match(xmlMap["xl/workbook.xml"], /<sheet name="Timesheet &amp; WBS" sheetId="1" r:id="rId1"\/>/);
    assert.match(xmlMap["xl/workbook.xml"], /<sheet name="Resumo Mensal Capacity" sheetId="2" r:id="rId2"\/>/);
    assert.match(xmlMap["xl/workbook.xml"], /<sheet name="Férias &amp; Ausências" sheetId="3" r:id="rId3"\/>/);
    assert.equal(xmlMap["xl/worksheets/sheet4.xml"], undefined, "Capacity workbook must have exactly 3 sheets");

    // ABSOLUTE CONFIDENTIALITY CHECK: zero R$, tariffs, costs, margins, or taxes anywhere in the ZIP!
    for (const [entryName, content] of Object.entries(xmlMap)) {
        assert.ok(!content.includes("R$"), `Confidentiality violation: '${entryName}' must have ZERO 'R$' currency strings`);
        assert.ok(!/\b(Tarifa|Custo|Margem|Imposto|Tributo|320[.,]49|115[.,]68|190[.,]11|65[.,]32)\b/i.test(content), `Confidentiality violation in '${entryName}'`);
    }

    // Sheet 1: Timesheet & WBS
    const s1 = parseWorksheetMatrix(xmlMap["xl/worksheets/sheet1.xml"]);
    assert.deepEqual(s1[0], [
        "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "CARGO / NÍVEL", "CÓDIGO WBS",
        "CÓDIGO PROJETO", "PROJETO", "CLIENTE", "PAPEL NO PROJETO",
        "INÍCIO NO MÊS", "TÉRMINO NO MÊS", "% DEDICAÇÃO", "DIAS ÚTEIS LÍQUIDOS", "HORAS PLANEJADAS NO MÊS"
    ]);
    // Jan 2027: 21 Mon-Fri days minus 2027-01-01 (national) and 2027-01-25 (global) = 19 gross biz days.
    // Colaborador Alfa has 5 vacation biz days (11..15/01):
    // - Alloc 1 (01/01..31/01 @ 50%): 19 - 5 = 14 net biz days -> 14 * 8 * 0.5 = 56 h, WBS = "WBS-VW-001"
    // - Alloc 2 (18/01..31/01 @ 25%): 9 net biz days -> 9 * 8 * 0.25 = 18 h, WBS = "Pendente WBS"
    // Colaborador Beta has 0 Go allocations -> 1 bench row: WBS = "SEM ALOCAÇÃO NO MÊS", 19 net biz days, 0 h
    assert.equal(s1.length, 4, "Sheet 1 must contain header + 2 Alfa allocation rows + 1 Beta bench row (SDM and Inactive excluded)");
    assert.equal(s1[1][0], "01/2027");
    assert.equal(s1[1][1], "Colaborador Alfa");
    assert.equal(s1[1][4], "WBS-VW-001");
    assert.equal(s1[1][9], "01/01/2027");
    assert.equal(s1[1][10], "31/01/2027");
    assert.equal(s1[1][11], 50);
    assert.equal(s1[1][12], 14);
    assert.equal(s1[1][13], 56);

    assert.equal(s1[2][1], "Colaborador Alfa");
    assert.equal(s1[2][4], "Pendente WBS");
    assert.equal(s1[2][9], "18/01/2027");
    assert.equal(s1[2][10], "31/01/2027");
    assert.equal(s1[2][11], 25);
    assert.equal(s1[2][12], 9);
    assert.equal(s1[2][13], 18);

    assert.equal(s1[3][1], "Colaborador Beta");
    assert.equal(s1[3][4], "SEM ALOCAÇÃO NO MÊS");
    assert.equal(s1[3][5], "-");
    assert.equal(s1[3][6], "Disponível / Atividades Internas");
    assert.equal(s1[3][11], 0);
    assert.equal(s1[3][12], 19);
    assert.equal(s1[3][13], 0);

    // Sheet 2: Resumo Mensal Capacity
    const s2 = parseWorksheetMatrix(xmlMap["xl/worksheets/sheet2.xml"]);
    assert.deepEqual(s2[0], [
        "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "CARGO", "CAP. BASE (%)",
        "DIAS ÚTEIS MÊS", "DIAS FÉRIAS/AUSÊNCIA", "DISP. LÍQUIDA (h)", "HORAS ALOCADAS (h)",
        "SALDO LIVRE / BENCH (h)", "% OCUPAÇÃO", "STATUS",
        "SEM 1 (%)", "SEM 2 (%)", "SEM 3 (%)", "SEM 4 (%)", "SEM 5 (%)",
        "PROJETOS & WBS ATIVOS", "LIBERAÇÃO"
    ]);
    assert.equal(s2.length, 3, "Sheet 2 must contain header + Colaborador Alfa + Colaborador Beta");
    // Exact reconciliation: sum of HORAS PLANEJADAS NO MÊS on Sheet 1 === HORAS ALOCADAS (h) on Sheet 2
    assert.equal(s1[1][13] + s1[2][13], s2[1][8], "Sum of Alfa Sheet 1 planned hours (74) must equal Sheet 2 allocated hours");
    assert.equal(s2[1][5], 19);
    assert.equal(s2[1][6], 5);
    assert.equal(s2[1][7], 112);
    assert.equal(s2[1][8], 74);
    assert.equal(s2[1][9], 38);
    assert.ok(String(s2[1][17]).includes("AOD-7788.26 [WBS: WBS-VW-001] (50%)"));

    assert.equal(s2[2][1], "Colaborador Beta");
    assert.equal(s2[2][7], 152);
    assert.equal(s2[2][8], 0);
    assert.equal(s2[2][9], 152);
    assert.equal(s2[2][11], "Disponível");
    assert.equal(s2[2][18], "Livre");

    // Sheet 3: Férias & Ausências
    const s3 = parseWorksheetMatrix(xmlMap["xl/worksheets/sheet3.xml"]);
    assert.deepEqual(s3[0], [
        "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "TIPO DE AUSÊNCIA",
        "INÍCIO", "TÉRMINO", "DIAS ÚTEIS NO MÊS", "OBSERVAÇÃO"
    ]);
    assert.equal(s3.length, 2);
    assert.deepEqual(s3[1], [
        "01/2027", "Colaborador Alfa", "alfa@semantix.demo", "Férias",
        "11/01/2027", "15/01/2027", 5, "Recesso programado"
    ]);

    // Verify matchesPerson fallback to userId when employee corporate e-mail changed after allocation/vacation creation
    const emailChangedXrm = {
        WebApi: {
            retrieveMultipleRecords: async (entityName) => {
                if (entityName === "atos_usuariofitgap") {
                    return {
                        entities: [{
                            atos_usuariofitgapid: "u7777777-7777-7777-7777-777777777777",
                            atos_nomecompleto: "Colaboradora Gama",
                            atos_email: "gama.novo@semantix.demo",
                            atos_cargosigla: "AD04",
                            atos_perfisacesso: "ANALISTA",
                            atos_capacidadebase: 100,
                            atos_ativo: "Sim"
                        }]
                    };
                }
                if (entityName === "atos_projeto") {
                    return {
                        entities: [{
                            atos_projetoid: "p7777777-7777-7777-7777-777777777777",
                            atos_codigoproposta: "AOD-7799.26",
                            atos_codigowbs: "WBS-GAMA-01",
                            atos_nomedoprojeto: "Atendimento Inteligente",
                            atos_cliente: "Cliente Gama",
                            atos_etapacomercial: "Go",
                            atos_statusexecucao: "Em Execução",
                            atos_governancacomercial: "{}",
                            atos_detalhesproposta: "{}"
                        }]
                    };
                }
                if (entityName === "atos_alocacaonominal") {
                    return {
                        entities: [{
                            atos_alocacaonominalid: "a7777777-7777-7777-7777-777777777777",
                            _atos_projeto_value: "p7777777-7777-7777-7777-777777777777",
                            _atos_usuario_value: "u7777777-7777-7777-7777-777777777777",
                            atos_emailprofissional: "gama.antigo@semantix.demo",
                            atos_nomeprofissional: "Colaboradora Gama",
                            atos_cargosigla: "AD04",
                            atos_papelprojeto: "Analista Funcional",
                            atos_datainicio: "2027-01-01",
                            atos_datatermino: "2027-01-31",
                            atos_percentualalocacao: 100
                        }]
                    };
                }
                if (entityName === "atos_feriasausencia") {
                    return {
                        entities: [{
                            atos_feriasausenciaid: "v7777777-7777-7777-7777-777777777777",
                            _atos_usuario_value: "u7777777-7777-7777-7777-777777777777",
                            atos_emailprofissional: "gama.antigo@semantix.demo",
                            atos_nomeprofissional: "Colaboradora Gama",
                            atos_tipoausencia: "Férias",
                            atos_datainicio: "2027-01-11",
                            atos_datatermino: "2027-01-15",
                            atos_observacao: "Férias anuais"
                        }]
                    };
                }
                return { entities: [] };
            }
        }
    };
    const fallbackBytes = await SemantixDocx.createMonthlyCapacityXlsxBytes(emailChangedXrm, 2027, 1);
    const fbXml = unzipXmlEntries(fallbackBytes);
    const fbS1 = parseWorksheetMatrix(fbXml["xl/worksheets/sheet1.xml"]);
    const fbS2 = parseWorksheetMatrix(fbXml["xl/worksheets/sheet2.xml"]);
    // Jan 2027 without local holidays = 20 Mon-Fri biz days minus 5 vacation days = 15 net biz days = 120 h
    assert.equal(fbS1.length, 2, "User matched via userId fallback must not produce a duplicate bench row on Sheet 1");
    assert.equal(fbS1[1][12], 15, "Vacation with old e-mail must match allocation via userId fallback (15 net biz days)");
    assert.equal(fbS1[1][13], 120, "Sheet 1 planned hours must be 120 h");
    assert.equal(fbS2[1][6], 5, "Sheet 2 vacation days must match Collaborator via userId fallback");
    assert.equal(fbS2[1][8], 120, "Sheet 2 allocated hours must match Collaborator via userId fallback (120 h)");
});

test("v5.1.0 Review Focus #5: atos_DocxExportBridge.html stays strictly < 15,360 bytes (< 14,900 target) and executes mode=capacity in VM", async () => {
    const bridgePath = path.join(webResDir, "atos_DocxExportBridge.html");
    const stat = fs.statSync(bridgePath);
    assert.ok(stat.size < 15360, `atos_DocxExportBridge.html must stay strictly < 15,360 bytes, got ${stat.size}`);
    assert.ok(stat.size < 14900, `atos_DocxExportBridge.html should stay comfortably < 14,900 bytes, got ${stat.size}`);

    const html = fs.readFileSync(bridgePath, "utf8");
    assert.ok(!html.includes("atos_FitGapStudio.js"));
    assert.ok(!html.includes("window.close()"));

    const inlineMatch = html.match(/<script>\s*(\(function\s*\(\)\s*\{[\s\S]*?\}\(\)\);)\s*<\/script>/);
    assert.ok(inlineMatch, "Inline IIFE script must exist in atos_DocxExportBridge.html");

    const downloads = [];
    const capCalls = [];
    const elements = {
        btnDlTech: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
        btnDlComm: { disabled: true, style: {}, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
        btnDlXlsx: { disabled: true, style: {}, textContent: "Baixar Planilha (.xlsx)", className: "btn-dl", listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
        btnDlAttachment: { disabled: true, style: { display: "none" }, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } },
        projectMeta: { textContent: "" },
        statusBox: { textContent: "", className: "" }
    };
    const h1Node = { textContent: "" };
    const sandbox = {
        URLSearchParams,
        Uint8Array,
        Date,
        Math,
        Number,
        String,
        Blob: class MockBlob {
            constructor(parts, opts) { this.bytes = parts[0]; this.type = opts && opts.type; }
        },
        URL: { createObjectURL: (b) => ({ blob: b }), revokeObjectURL: () => {} },
        setTimeout: () => 1,
        DynamicsFitGap: {
            getXrm: () => ({ WebApi: { marker: true } }),
            SemantixDocx: {
                createMonthlyCapacityXlsxBytes: async (xrm, yr, mm) => {
                    capCalls.push({ hasXrm: Boolean(xrm && xrm.WebApi), yr: Number(yr), mm: Number(mm) });
                    return new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xca, 0xfe]);
                }
            }
        },
        window: {
            location: { search: `?data=${encodeURIComponent("mode=capacity&year=2027&month=1")}`, hash: "" }
        },
        document: {
            readyState: "complete",
            title: "",
            getElementById: (id) => elements[id] || null,
            querySelector: (sel) => (sel === "h1" ? h1Node : null),
            createElement: () => ({
                href: null,
                download: "",
                parentNode: { removeChild() {} },
                click() { downloads.push({ filename: this.download, bytes: this.href.blob.bytes, mimeType: this.href.blob.type }); }
            }),
            body: { appendChild() {} }
        }
    };
    sandbox.window.document = sandbox.document;
    vm.runInNewContext(inlineMatch[1], sandbox, { filename: "atos_DocxExportBridge.html" });
    for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r));

    assert.equal(capCalls.length, 1, "mode=capacity must invoke createMonthlyCapacityXlsxBytes once");
    assert.deepEqual(capCalls[0], { hasXrm: true, yr: 2027, mm: 1 });
    assert.equal(sandbox.document.title, "Exportador de Capacity Mensal — Estimatix (.xlsx)");
    assert.equal(h1Node.textContent, "Exportador de Capacity Mensal — Estimatix (.xlsx)");
    assert.equal(elements.btnDlTech.style.display, "none");
    assert.equal(elements.btnDlComm.style.display, "none");
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].filename, "Semantix Estimatix - Capacity 2027-01 (Timesheet e WBS).xlsx");
    assert.equal(downloads[0].mimeType, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
});
