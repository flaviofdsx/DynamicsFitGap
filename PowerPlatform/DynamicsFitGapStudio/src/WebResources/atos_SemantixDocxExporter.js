var DynamicsFitGap = window.DynamicsFitGap || {};
if (typeof window !== "undefined") {
    window.DynamicsFitGap = DynamicsFitGap;
}

DynamicsFitGap.SemantixDocx = (function () {
    "use strict";

    var W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    var R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    var WP_NS = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";
    var A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
    var PIC_NS = "http://schemas.openxmlformats.org/drawingml/2006/picture";
    var DC_NS = "http://purl.org/dc/elements/1.1/";
    var DCTERMS_NS = "http://purl.org/dc/terms/";
    var CP_NS = "http://schemas.openxmlformats.org/package/2006/metadata/core-properties";
    var EP_NS = "http://schemas.openxmlformats.org/officeDocument/2006/extended-properties";
    var XML_NS = "http://www.w3.org/XML/1998/namespace";

    var MONTHS_PT = [
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
    ];

    var crcTable = buildCrcTable();

    function buildCrcTable() {
        var table = new Uint32Array(256);
        for (var i = 0; i < 256; i++) {
            var c = i;
            for (var k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c >>> 0;
        }
        return table;
    }

    function toUint8Array(input) {
        if (input instanceof Uint8Array) return input;
        if (typeof input === "string") return new TextEncoder().encode(input);
        if (typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView(input)) {
            return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
        }
        if (typeof ArrayBuffer !== "undefined" && input instanceof ArrayBuffer) {
            return new Uint8Array(input);
        }
        return new Uint8Array(input || 0);
    }

    function crc32(rawInput) {
        var bytes = toUint8Array(rawInput);
        var crc = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i++) {
            crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function base64ToBytes(b64) {
        var clean = String(b64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
        var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var lookup = new Uint8Array(256);
        for (var i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
        var pad = clean.endsWith("==") ? 2 : (clean.endsWith("=") ? 1 : 0);
        var outLen = Math.floor((clean.length * 3) / 4) - pad;
        var out = new Uint8Array(outLen);
        var p = 0;
        for (var j = 0; j < clean.length; j += 4) {
            var e1 = lookup[clean.charCodeAt(j)];
            var e2 = lookup[clean.charCodeAt(j + 1)];
            var e3 = lookup[clean.charCodeAt(j + 2)];
            var e4 = lookup[clean.charCodeAt(j + 3)];
            var n = (e1 << 18) | (e2 << 12) | (e3 << 6) | e4;
            if (p < outLen) out[p++] = (n >> 16) & 255;
            if (p < outLen) out[p++] = (n >> 8) & 255;
            if (p < outLen) out[p++] = n & 255;
        }
        return out;
    }

    function bytesToBase64(bytes) {
        var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var out = "";
        for (var i = 0; i < bytes.length; i += 3) {
            var b0 = bytes[i];
            var has1 = (i + 1) < bytes.length;
            var has2 = (i + 2) < bytes.length;
            var b1 = has1 ? bytes[i + 1] : 0;
            var b2 = has2 ? bytes[i + 2] : 0;
            var trip = (b0 << 16) | (b1 << 8) | b2;
            out += chars[(trip >> 18) & 63];
            out += chars[(trip >> 12) & 63];
            out += has1 ? chars[(trip >> 6) & 63] : "=";
            out += has2 ? chars[trip & 63] : "=";
        }
        return out;
    }

    function readZipCentralDirectory(zipBytes) {
        var view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
        var eocdPos = -1;
        var minPos = Math.max(0, zipBytes.length - 65557);
        for (var pos = zipBytes.length - 22; pos >= minPos; pos--) {
            if (view.getUint32(pos, true) === 0x06054b50) {
                eocdPos = pos;
                break;
            }
        }
        if (eocdPos < 0) {
            throw new Error("Arquivo modelo .docx inválido (EOCD não encontrado).");
        }
        var totalEntries = view.getUint16(eocdPos + 10, true);
        var cdOffset = view.getUint32(eocdPos + 16, true);
        var decoder = new TextDecoder("utf-8");
        var entries = [];
        var ptr = cdOffset;

        for (var i = 0; i < totalEntries; i++) {
            if (view.getUint32(ptr, true) !== 0x02014b50) {
                throw new Error("Cabeçalho central ZIP inválido no modelo .docx.");
            }
            var method = view.getUint16(ptr + 10, true);
            var entryCrc = view.getUint32(ptr + 16, true);
            var compSize = view.getUint32(ptr + 20, true);
            var uncompSize = view.getUint32(ptr + 24, true);
            var nameLen = view.getUint16(ptr + 28, true);
            var extraLen = view.getUint16(ptr + 30, true);
            var commentLen = view.getUint16(ptr + 32, true);
            var localOffset = view.getUint32(ptr + 42, true);
            var nameBytes = zipBytes.subarray(ptr + 46, ptr + 46 + nameLen);
            var name = decoder.decode(nameBytes);

            var localNameLen = view.getUint16(localOffset + 26, true);
            var localExtraLen = view.getUint16(localOffset + 28, true);
            var dataStart = localOffset + 30 + localNameLen + localExtraLen;
            var compressedData = zipBytes.subarray(dataStart, dataStart + compSize);

            entries.push({
                name: name,
                method: method,
                crc: entryCrc,
                compSize: compSize,
                uncompSize: uncompSize,
                compressedData: compressedData
            });

            ptr += 46 + nameLen + extraLen + commentLen;
        }
        return entries;
    }

    async function inflateRawBytes(compressedBytes) {
        var inputBytes = toUint8Array(compressedBytes);
        var DS = (typeof DecompressionStream !== "undefined")
            ? DecompressionStream
            : (typeof window !== "undefined" && window.DecompressionStream ? window.DecompressionStream : null);
        if (!DS) {
            throw new Error("DecompressionStream indisponível neste navegador.");
        }
        var ds = new DS("deflate-raw");
        var writer = ds.writable.getWriter();
        writer.write(inputBytes);
        writer.close();
        var reader = ds.readable.getReader();
        var chunks = [];
        var total = 0;
        while (true) {
            var step = await reader.read();
            if (step.done) break;
            var chunk = toUint8Array(step.value);
            chunks.push(chunk);
            total += chunk.length;
        }
        var out = new Uint8Array(total);
        var offset = 0;
        for (var i = 0; i < chunks.length; i++) {
            out.set(chunks[i], offset);
            offset += chunks[i].length;
        }
        return out;
    }

    async function deflateRawBytes(rawInput) {
        var rawBytes = toUint8Array(rawInput);
        var CS = (typeof CompressionStream !== "undefined")
            ? CompressionStream
            : (typeof window !== "undefined" && window.CompressionStream ? window.CompressionStream : null);
        if (!CS) {
            return { method: 0, data: rawBytes };
        }
        var cs = new CS("deflate-raw");
        var writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        var reader = cs.readable.getReader();
        var chunks = [];
        var total = 0;
        while (true) {
            var step = await reader.read();
            if (step.done) break;
            var chunk = toUint8Array(step.value);
            chunks.push(chunk);
            total += chunk.length;
        }
        var out = new Uint8Array(total);
        var offset = 0;
        for (var i = 0; i < chunks.length; i++) {
            out.set(chunks[i], offset);
            offset += chunks[i].length;
        }
        return { method: 8, data: out };
    }

    async function readEntryText(entry) {
        var bytes = entry.method === 0
            ? entry.compressedData
            : await inflateRawBytes(entry.compressedData);
        return new TextDecoder("utf-8").decode(bytes);
    }

    function writeZipPackage(entries) {
        var encoder = new TextEncoder();
        var localParts = [];
        var cdParts = [];
        var offset = 0;

        for (var i = 0; i < entries.length; i++) {
            var e = entries[i];
            var nameBytes = encoder.encode(e.name);
            var localHeader = new Uint8Array(30 + nameBytes.length);
            var lv = new DataView(localHeader.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0, true);
            lv.setUint16(8, e.method, true);
            lv.setUint16(10, 0, true);
            lv.setUint16(12, 0x5995, true);
            lv.setUint32(14, e.crc >>> 0, true);
            lv.setUint32(18, e.compressedData.length, true);
            lv.setUint32(22, e.uncompSize, true);
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);
            localHeader.set(nameBytes, 30);

            var cdHeader = new Uint8Array(46 + nameBytes.length);
            var cv = new DataView(cdHeader.buffer);
            cv.setUint32(0, 0x02014b50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0, true);
            cv.setUint16(10, e.method, true);
            cv.setUint16(12, 0, true);
            cv.setUint16(14, 0x5995, true);
            cv.setUint32(16, e.crc >>> 0, true);
            cv.setUint32(20, e.compressedData.length, true);
            cv.setUint32(24, e.uncompSize, true);
            cv.setUint16(28, nameBytes.length, true);
            cv.setUint16(30, 0, true);
            cv.setUint16(32, 0, true);
            cv.setUint16(34, 0, true);
            cv.setUint16(36, 0, true);
            cv.setUint32(38, 0, true);
            cv.setUint32(42, offset, true);
            cdHeader.set(nameBytes, 46);

            localParts.push(localHeader, e.compressedData);
            cdParts.push(cdHeader);
            offset += localHeader.length + e.compressedData.length;
        }

        var cdSize = cdParts.reduce(function (s, p) { return s + p.length; }, 0);
        var eocd = new Uint8Array(22);
        var ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, cdSize, true);
        ev.setUint32(16, offset, true);

        var allParts = localParts.concat(cdParts, [eocd]);
        var totalLen = allParts.reduce(function (s, p) { return s + p.length; }, 0);
        var output = new Uint8Array(totalLen);
        var pos = 0;
        for (var j = 0; j < allParts.length; j++) {
            output.set(allParts[j], pos);
            pos += allParts[j].length;
        }
        return output;
    }

    async function makeZipEntryFromBytes(name, rawInput, compress) {
        var rawBytes = toUint8Array(rawInput);
        var entryCrc = crc32(rawBytes);
        if (compress) {
            var deflated = await deflateRawBytes(rawBytes);
            return {
                name: name,
                method: deflated.method,
                crc: entryCrc,
                compSize: deflated.data.byteLength,
                uncompSize: rawBytes.byteLength,
                compressedData: deflated.data
            };
        }
        return {
            name: name,
            method: 0,
            crc: entryCrc,
            compSize: rawBytes.byteLength,
            uncompSize: rawBytes.byteLength,
            compressedData: rawBytes
        };
    }

    function parseXml(xmlText) {
        var parser = new DOMParser();
        return parser.parseFromString(xmlText, "application/xml");
    }

    function serializeXml(xmlDoc) {
        var text = new XMLSerializer().serializeToString(xmlDoc);
        if (!text.startsWith("<?xml")) {
            text = "<?xml version=\"1.0\" encoding=\"utf-8\"?>" + text;
        }
        return new TextEncoder().encode(text);
    }

    function paragraphText(pEl) {
        var tNodes = pEl.getElementsByTagNameNS(W_NS, "t");
        var acc = "";
        for (var i = 0; i < tNodes.length; i++) {
            acc += tNodes[i].textContent || "";
        }
        return acc;
    }

    function directChildren(parent, localName) {
        var out = [];
        for (var c = parent.firstElementChild; c; c = c.nextElementSibling) {
            if (!localName || (c.namespaceURI === W_NS && c.localName === localName)) {
                out.push(c);
            }
        }
        return out;
    }

    function findParagraph(body, predicate, deep) {
        var list = deep
            ? Array.from(body.getElementsByTagNameNS(W_NS, "p"))
            : directChildren(body, "p");
        for (var i = 0; i < list.length; i++) {
            if (predicate(paragraphText(list[i]).trim(), list[i])) {
                return list[i];
            }
        }
        return null;
    }

    function nextTextParagraph(pEl) {
        for (var next = pEl.nextElementSibling; next; next = next.nextElementSibling) {
            if (next.namespaceURI === W_NS && next.localName === "p" && paragraphText(next).trim()) {
                return next;
            }
        }
        return null;
    }

    function setParagraphText(xmlDoc, pEl, value) {
        if (!pEl) return;
        var runs = pEl.getElementsByTagNameNS(W_NS, "r");
        var run = runs.length ? runs[0] : null;
        if (!run) {
            run = xmlDoc.createElementNS(W_NS, "w:r");
            pEl.appendChild(run);
        }
        Array.from(pEl.getElementsByTagNameNS(W_NS, "t")).forEach(function (n) {
            if (n.parentNode) n.parentNode.removeChild(n);
        });
        Array.from(pEl.getElementsByTagNameNS(W_NS, "br")).forEach(function (n) {
            if (n.parentNode) n.parentNode.removeChild(n);
        });

        var lines = String(value == null ? "" : value).replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
        for (var i = 0; i < lines.length; i++) {
            if (i > 0) {
                run.appendChild(xmlDoc.createElementNS(W_NS, "w:br"));
            }
            var t = xmlDoc.createElementNS(W_NS, "w:t");
            t.setAttributeNS(XML_NS, "xml:space", "preserve");
            t.textContent = lines[i];
            run.appendChild(t);
        }
    }

    function setRowCells(xmlDoc, trEl, values) {
        var cells = directChildren(trEl, "tc");
        for (var i = 0; i < cells.length && i < values.length; i++) {
            var ps = directChildren(cells[i], "p");
            if (ps.length) {
                setParagraphText(xmlDoc, ps[0], values[i]);
                for (var k = 1; k < ps.length; k++) {
                    cells[i].removeChild(ps[k]);
                }
            }
        }
    }

    function splitLines(text) {
        return String(text || "")
            .split(/\r\n|\n|\r/)
            .map(function (s) { return s.trim(); })
            .filter(function (s) { return s.length > 0; });
    }

    function replaceBulletList(xmlDoc, body, startHeading, endHeading, values) {
        var start = findParagraph(body, function (t) { return t.toLowerCase() === startHeading.toLowerCase(); }, false);
        var end = findParagraph(body, function (t) { return t.toLowerCase() === endHeading.toLowerCase(); }, false);
        if (!start || !end) return;

        var candidates = [];
        for (var cur = start.nextElementSibling; cur && cur !== end; cur = cur.nextElementSibling) {
            if (cur.namespaceURI === W_NS && cur.localName === "p" && paragraphText(cur).trim()) {
                candidates.push(cur);
            }
        }
        var template = candidates.length ? candidates[0].cloneNode(true) : null;
        candidates.forEach(function (c) { body.removeChild(c); });
        if (!template || !values.length) return;

        var anchor = start;
        values.forEach(function (val) {
            var p = template.cloneNode(true);
            setParagraphText(xmlDoc, p, "•" + val.replace(/^[•\-*]\s*/, ""));
            anchor.insertAdjacentElement("afterend", p);
            anchor = p;
        });
    }

    function formatHoursClock(hours) {
        var mins = Math.round(Number(hours || 0) * 60);
        var hh = Math.floor(mins / 60);
        var mm = Math.abs(mins % 60);
        return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
    }

    function formatHoursDecimal(hours) {
        return Number(hours || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " h";
    }

    function formatMoney(val) {
        return Number(val || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    function formatPercent(fraction) {
        return (Number(fraction || 0) * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
    }

    function formatLongDatePtBr(dateObj) {
        var d = dateObj instanceof Date ? dateObj : new Date();
        return d.getDate() + " de " + MONTHS_PT[d.getMonth()] + " de " + d.getFullYear();
    }

    function formatShortDatePtBr(val) {
        if (!val) return "a definir";
        var d = val instanceof Date ? val : new Date(val);
        if (Number.isNaN(d.getTime())) return String(val).substring(0, 10);
        return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
    }

    function resolveProposalField(doc, fieldName) {
        var engine = DynamicsFitGap.Engine;
        var d = doc.ProposalDetails || {};
        var useDefKey = "UseDefault" + fieldName;
        if (d[useDefKey] === false && d[fieldName] !== undefined && String(d[fieldName]).trim() !== "") {
            return String(d[fieldName]);
        }
        if (d[useDefKey] === undefined && d[fieldName] && String(d[fieldName]).trim() !== "") {
            return String(d[fieldName]);
        }
        return engine ? engine.defaultProposalText(doc, fieldName) : "";
    }

    function getOrderedRequirementItems(doc, req) {
        var rCode = String((req && req.Code) || "RQ-1");
        var rKey = rCode.toLowerCase();
        var rawItems = ((doc && doc.Items) || []).filter(function (it) {
            return String(it.RequirementCode || it.requirementCode || "").toLowerCase() === rKey;
        });
        return rawItems
            .map(function (it, idx) {
                var ord = Number(it.Order !== undefined ? it.Order : it.order);
                return {
                    item: it,
                    origIdx: idx,
                    sortOrd: (Number.isFinite(ord) && ord > 0) ? ord : 999999
                };
            })
            .sort(function (a, b) {
                return a.sortOrd !== b.sortOrd ? (a.sortOrd - b.sortOrd) : (a.origIdx - b.origIdx);
            })
            .map(function (entry, seqIdx) {
                var it = entry.item;
                var seqNum = seqIdx + 1;
                var rawItemCode = String(it.ItemCode || it.itemCode || "").trim();
                var prefix = rCode + ".";
                var hierCode = (rawItemCode && rawItemCode.toLowerCase().indexOf(prefix.toLowerCase()) === 0)
                    ? rawItemCode
                    : (prefix + String(seqNum));
                return Object.assign({}, it, {
                    Order: seqNum,
                    ItemCode: hierCode
                });
            });
    }

    function buildRequirementItemsSummary(reqItems, maxLen) {
        var limit = maxLen || 160;
        var parts = (reqItems || []).map(function (it) {
            var desc = String(it.Description || it.Topic || it.Name || "").trim();
            return desc ? (it.ItemCode + " " + desc) : it.ItemCode;
        }).filter(Boolean);
        var joined = parts.join("; ");
        if (joined.length > limit) {
            return joined.substring(0, limit - 1).trim() + "…";
        }
        return joined;
    }

    function buildFitGapRequirementTable(xmlDoc, req, items) {
        var tbl = xmlDoc.createElementNS(W_NS, "w:tbl");
        var tblPr = xmlDoc.createElementNS(W_NS, "w:tblPr");
        var tblW = xmlDoc.createElementNS(W_NS, "w:tblW");
        tblW.setAttributeNS(W_NS, "w:w", "5000");
        tblW.setAttributeNS(W_NS, "w:type", "pct");
        tblPr.appendChild(tblW);

        var borders = xmlDoc.createElementNS(W_NS, "w:tblBorders");
        [
            ["top", "single", "4", "D9D9D9"],
            ["bottom", "single", "6", "25084A"],
            ["insideH", "single", "4", "E5E7EB"],
            ["left", "none", null, null],
            ["right", "none", null, null],
            ["insideV", "none", null, null]
        ].forEach(function (b) {
            var el = xmlDoc.createElementNS(W_NS, "w:" + b[0]);
            el.setAttributeNS(W_NS, "w:val", b[1]);
            if (b[2]) el.setAttributeNS(W_NS, "w:sz", b[2]);
            if (b[3]) el.setAttributeNS(W_NS, "w:color", b[3]);
            borders.appendChild(el);
        });
        tblPr.appendChild(borders);
        tbl.appendChild(tblPr);

        function cell(text, widthPct, fillHex, bold, colorHex) {
            var tc = xmlDoc.createElementNS(W_NS, "w:tc");
            var tcPr = xmlDoc.createElementNS(W_NS, "w:tcPr");
            var tcW = xmlDoc.createElementNS(W_NS, "w:tcW");
            tcW.setAttributeNS(W_NS, "w:w", String(widthPct));
            tcW.setAttributeNS(W_NS, "w:type", "pct");
            tcPr.appendChild(tcW);

            var tcMar = xmlDoc.createElementNS(W_NS, "w:tcMar");
            [["top", "80"], ["bottom", "80"], ["left", "100"], ["right", "100"]].forEach(function (m) {
                var mEl = xmlDoc.createElementNS(W_NS, "w:" + m[0]);
                mEl.setAttributeNS(W_NS, "w:w", m[1]);
                mEl.setAttributeNS(W_NS, "w:type", "dxa");
                tcMar.appendChild(mEl);
            });
            tcPr.appendChild(tcMar);

            if (fillHex) {
                var shd = xmlDoc.createElementNS(W_NS, "w:shd");
                shd.setAttributeNS(W_NS, "w:val", "clear");
                shd.setAttributeNS(W_NS, "w:fill", fillHex);
                tcPr.appendChild(shd);
            }
            tc.appendChild(tcPr);

            var p = xmlDoc.createElementNS(W_NS, "w:p");
            var r = xmlDoc.createElementNS(W_NS, "w:r");
            var rPr = xmlDoc.createElementNS(W_NS, "w:rPr");
            var rFonts = xmlDoc.createElementNS(W_NS, "w:rFonts");
            rFonts.setAttributeNS(W_NS, "w:ascii", "Segoe UI");
            rFonts.setAttributeNS(W_NS, "w:hAnsi", "Segoe UI");
            rPr.appendChild(rFonts);
            var col = xmlDoc.createElementNS(W_NS, "w:color");
            col.setAttributeNS(W_NS, "w:val", colorHex);
            rPr.appendChild(col);
            var sz = xmlDoc.createElementNS(W_NS, "w:sz");
            sz.setAttributeNS(W_NS, "w:val", "17");
            rPr.appendChild(sz);
            if (bold) rPr.appendChild(xmlDoc.createElementNS(W_NS, "w:b"));
            r.appendChild(rPr);

            var lines = String(text || "").split(/\r\n|\n|\r/);
            lines.forEach(function (ln, idx) {
                if (idx > 0) r.appendChild(xmlDoc.createElementNS(W_NS, "w:br"));
                var t = xmlDoc.createElementNS(W_NS, "w:t");
                t.setAttributeNS(XML_NS, "xml:space", "preserve");
                t.textContent = ln;
                r.appendChild(t);
            });
            p.appendChild(r);
            tc.appendChild(p);
            return tc;
        }

        var hdr = xmlDoc.createElementNS(W_NS, "w:tr");
        hdr.appendChild(cell("SUB", 350, "1F4E79", true, "FFFFFF"));
        hdr.appendChild(cell(req.Code, 550, "1F4E79", true, "FFFFFF"));
        hdr.appendChild(cell("", 2900, "1F4E79", true, "FFFFFF"));
        hdr.appendChild(cell(req.Name, 1200, "1F4E79", true, "FFFFFF"));
        tbl.appendChild(hdr);

        items.forEach(function (it, idx) {
            var tr = xmlDoc.createElementNS(W_NS, "w:tr");
            var bg = idx % 2 === 1 ? "F2F2F2" : "FFFFFF";
            var feat = (it.PlatformOrFeature && it.PlatformOrFeature.trim()) ? it.PlatformOrFeature.trim() : it.Category;
            var itemCode = it.ItemCode || (req.Code + "." + String(idx + 1));
            tr.appendChild(cell(String(idx + 1), 350, bg, false, "16121F"));
            tr.appendChild(cell(itemCode, 550, bg, true, "16121F"));
            tr.appendChild(cell(it.Description || req.Name, 2900, bg, false, "16121F"));
            tr.appendChild(cell(feat, 1200, bg, false, "16121F"));
            tbl.appendChild(tr);
        });
        return tbl;
    }

    function createDrawingParagraph(xmlDoc, relId, pixelWidth, pixelHeight, docPrId, mediaName) {
        var drawId = String(docPrId || 901);
        var drawName = String(mediaName || "gantt_schedule.png");
        var maxWidthEmu = 5550000;
        var cx = Math.min(maxWidthEmu, Math.round(pixelWidth * 9525));
        var cy = Math.max(1, Math.round((cx * pixelHeight) / Math.max(1, pixelWidth)));

        var p = xmlDoc.createElementNS(W_NS, "w:p");
        var pPr = xmlDoc.createElementNS(W_NS, "w:pPr");
        var spacing = xmlDoc.createElementNS(W_NS, "w:spacing");
        spacing.setAttributeNS(W_NS, "w:before", "120");
        spacing.setAttributeNS(W_NS, "w:after", "160");
        pPr.appendChild(spacing);
        p.appendChild(pPr);

        var r = xmlDoc.createElementNS(W_NS, "w:r");
        var drawing = xmlDoc.createElementNS(W_NS, "w:drawing");
        var inline = xmlDoc.createElementNS(WP_NS, "wp:inline");
        inline.setAttribute("distT", "0");
        inline.setAttribute("distB", "0");
        inline.setAttribute("distL", "0");
        inline.setAttribute("distR", "0");

        var extent = xmlDoc.createElementNS(WP_NS, "wp:extent");
        extent.setAttribute("cx", String(cx));
        extent.setAttribute("cy", String(cy));
        inline.appendChild(extent);

        var docPr = xmlDoc.createElementNS(WP_NS, "wp:docPr");
        docPr.setAttribute("id", drawId);
        docPr.setAttribute("name", drawName);
        inline.appendChild(docPr);

        var cNv = xmlDoc.createElementNS(WP_NS, "wp:cNvGraphicFramePr");
        var locks = xmlDoc.createElementNS(A_NS, "a:graphicFrameLocks");
        locks.setAttribute("noChangeAspect", "1");
        cNv.appendChild(locks);
        inline.appendChild(cNv);

        var graphic = xmlDoc.createElementNS(A_NS, "a:graphic");
        var gData = xmlDoc.createElementNS(A_NS, "a:graphicData");
        gData.setAttribute("uri", "http://schemas.openxmlformats.org/drawingml/2006/picture");

        var pic = xmlDoc.createElementNS(PIC_NS, "pic:pic");
        var nvPicPr = xmlDoc.createElementNS(PIC_NS, "pic:nvPicPr");
        var cNvPr = xmlDoc.createElementNS(PIC_NS, "pic:cNvPr");
        cNvPr.setAttribute("id", drawId);
        cNvPr.setAttribute("name", drawName);
        nvPicPr.appendChild(cNvPr);
        nvPicPr.appendChild(xmlDoc.createElementNS(PIC_NS, "pic:cNvPicPr"));
        pic.appendChild(nvPicPr);

        var blipFill = xmlDoc.createElementNS(PIC_NS, "pic:blipFill");
        var blip = xmlDoc.createElementNS(A_NS, "a:blip");
        blip.setAttributeNS(R_NS, "r:embed", relId);
        blipFill.appendChild(blip);
        var stretch = xmlDoc.createElementNS(A_NS, "a:stretch");
        stretch.appendChild(xmlDoc.createElementNS(A_NS, "a:fillRect"));
        blipFill.appendChild(stretch);
        pic.appendChild(blipFill);

        var spPr = xmlDoc.createElementNS(PIC_NS, "pic:spPr");
        var xfrm = xmlDoc.createElementNS(A_NS, "a:xfrm");
        var off = xmlDoc.createElementNS(A_NS, "a:off");
        off.setAttribute("x", "0");
        off.setAttribute("y", "0");
        xfrm.appendChild(off);
        var ext = xmlDoc.createElementNS(A_NS, "a:ext");
        ext.setAttribute("cx", String(cx));
        ext.setAttribute("cy", String(cy));
        xfrm.appendChild(ext);
        spPr.appendChild(xfrm);
        var prstGeom = xmlDoc.createElementNS(A_NS, "a:prstGeom");
        prstGeom.setAttribute("prst", "rect");
        prstGeom.appendChild(xmlDoc.createElementNS(A_NS, "a:avLst"));
        spPr.appendChild(prstGeom);
        pic.appendChild(spPr);

        gData.appendChild(pic);
        graphic.appendChild(gData);
        inline.appendChild(graphic);
        drawing.appendChild(inline);
        r.appendChild(drawing);
        p.appendChild(r);
        return p;
    }

    function renderMacroSchedulePng(doc, scheduleItems) {
        if (typeof document === "undefined" || !document.createElement || !scheduleItems || !scheduleItems.length) {
            return null;
        }
        var minMs = Infinity;
        var maxMs = -Infinity;
        scheduleItems.forEach(function (it) {
            var s = new Date(it.startAt || it.startDate).getTime();
            var e = new Date(it.finishAt || it.endDate).getTime();
            if (Number.isFinite(s) && s < minMs) minMs = s;
            if (Number.isFinite(e) && e > maxMs) maxMs = e;
        });
        if (!Number.isFinite(minMs) || !Number.isFinite(maxMs)) return null;

        var weekMs = 7 * 86400000;
        var rawWeeks = Math.max(1, Math.ceil((maxMs - minMs) / weekMs));
        var totalWeeks = Math.max(12, Math.ceil(rawWeeks / 4) * 4);
        var totalMonths = Math.ceil(totalWeeks / 4);

        var rows = [];
        (doc.Requirements || []).forEach(function (req) {
            var reqActs = scheduleItems.filter(function (a) {
                var rCode = a.requirementCode || (a.task && a.task.requirementCode) || "";
                var aName = (a.activityName || (a.task && a.task.activityName) || "").toLowerCase();
                return rCode.toLowerCase() === req.Code.toLowerCase() && aName !== "homologação" && aName !== "homologacao";
            });
            if (!reqActs.length) {
                reqActs = scheduleItems.filter(function (a) {
                    var rCode = a.requirementCode || (a.task && a.task.requirementCode) || "";
                    return rCode.toLowerCase() === req.Code.toLowerCase();
                });
            }
            if (reqActs.length) {
                var rMin = Math.min.apply(null, reqActs.map(function (a) { return new Date(a.startAt || a.startDate).getTime(); }));
                var rMax = Math.max.apply(null, reqActs.map(function (a) { return new Date(a.finishAt || a.endDate).getTime(); }));
                var rawMacroLabel = req.Code + (req.Name ? " – " + req.Name : "");
                var macroLabel = rawMacroLabel.length > 38 ? (rawMacroLabel.substring(0, 37).trim() + "…") : rawMacroLabel;
                rows.push({
                    label: macroLabel,
                    startWeek: Math.max(1, Math.floor((rMin - minMs) / weekMs) + 1),
                    endWeek: Math.max(1, Math.ceil((rMax - minMs + 3600000) / weekMs)),
                    color: "#4B86CC"
                });
            }
        });

        var homActs = scheduleItems.filter(function (a) {
            var aName = (a.activityName || (a.task && a.task.activityName) || "").toLowerCase();
            return aName === "homologação" || aName === "homologacao";
        });
        if (homActs.length) {
            var hMin = Math.min.apply(null, homActs.map(function (a) { return new Date(a.startAt || a.startDate).getTime(); }));
            var hMax = Math.max.apply(null, homActs.map(function (a) { return new Date(a.finishAt || a.endDate).getTime(); }));
            rows.push({
                label: "Homologação",
                startWeek: Math.max(1, Math.floor((hMin - minMs) / weekMs) + 1),
                endWeek: Math.max(1, Math.ceil((hMax - minMs + 3600000) / weekMs)),
                color: "#8CC63F"
            });
        }

        if (!rows.length) return null;

        var leftW = 290;
        var pctW = 36;
        var weekW = Math.max(26, Math.min(38, Math.floor(660 / totalWeeks)));
        var headerH = 48;
        var rowH = 30;
        var width = leftW + pctW + totalWeeks * weekW + 4;
        var height = headerH + rows.length * rowH + 8;

        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "#BFBFBF";
        ctx.fillRect(0, 0, leftW + pctW, headerH);
        ctx.fillRect(leftW + pctW, 0, totalWeeks * weekW, 24);

        ctx.fillStyle = "#A5A5A5";
        ctx.fillRect(leftW, 24, pctW + totalWeeks * weekW, 24);

        ctx.fillStyle = "#111827";
        ctx.font = "bold 12px Segoe UI, Arial, sans-serif";
        ctx.fillText("REQUISITO", 12, 29);
        ctx.fillText("%", leftW + 11, 41);

        for (var m = 0; m < totalMonths; m++) {
            var mx = leftW + pctW + m * 4 * weekW;
            ctx.fillStyle = "#111827";
            ctx.font = "bold 12px Segoe UI, Arial, sans-serif";
            ctx.fillText("MÊS " + (m + 1), mx + 8, 17);
            ctx.strokeStyle = "#9CA3AF";
            ctx.beginPath();
            ctx.moveTo(mx, 0);
            ctx.lineTo(mx, height - 4);
            ctx.stroke();
        }

        for (var w = 1; w <= totalWeeks; w++) {
            var wx = leftW + pctW + (w - 1) * weekW;
            ctx.fillStyle = "#111827";
            ctx.font = "bold 11px Segoe UI, Arial, sans-serif";
            ctx.fillText(String(w), wx + Math.max(4, Math.floor(weekW / 2) - 5), 41);
            ctx.strokeStyle = "#E5E7EB";
            ctx.beginPath();
            ctx.moveTo(wx, headerH);
            ctx.lineTo(wx, height - 4);
            ctx.stroke();
        }

        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(leftW + pctW, headerH);
        ctx.lineTo(leftW + pctW, height - 4);
        ctx.stroke();

        rows.forEach(function (r, idx) {
            var ry = headerH + idx * rowH;
            ctx.fillStyle = "#111827";
            ctx.font = "bold 12px Segoe UI, Arial, sans-serif";
            ctx.fillText(r.label, 12, ry + 20);

            var bx = leftW + pctW + (r.startWeek - 1) * weekW + 1;
            var bw = Math.max(weekW - 2, (r.endWeek - r.startWeek + 1) * weekW - 2);
            ctx.fillStyle = r.color;
            ctx.fillRect(bx, ry + 3, bw, rowH - 6);
        });

        var dataUrl = canvas.toDataURL("image/png");
        var b64 = dataUrl.split(",")[1] || "";
        return {
            base64: b64,
            bytes: base64ToBytes(b64),
            width: width,
            height: height
        };
    }

    function renderDetailedGanttPng(doc, scheduleItems) {
        if (typeof document === "undefined" || !document.createElement || !scheduleItems || !scheduleItems.length) {
            return null;
        }
        var minMs = Math.min.apply(null, scheduleItems.map(function (i) { return new Date(i.startAt).getTime(); }));
        var maxMs = Math.max.apply(null, scheduleItems.map(function (i) { return new Date(i.finishAt).getTime(); }));
        if (!Number.isFinite(minMs) || !Number.isFinite(maxMs)) return null;

        var firstDate = new Date(minMs);
        firstDate.setHours(0, 0, 0, 0);
        var lastDate = new Date(maxMs);
        lastDate.setHours(0, 0, 0, 0);
        var dayCount = Math.max(1, Math.round((lastDate.getTime() - firstDate.getTime()) / 86400000) + 1);
        var dayWidth = dayCount > 60 ? Math.max(16, Math.floor(2280 / dayCount)) : 38;
        var labelWidth = 430;
        var headerHeight = 38;
        var rowHeight = 38;
        var width = labelWidth + dayCount * dayWidth + 2;
        var height = headerHeight + scheduleItems.length * rowHeight + 2;

        var canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        var ctx = canvas.getContext("2d");
        if (!ctx) return null;

        var barColors = ["#5A179A", "#7F35FD", "#6D24E0", "#3F1070", "#25084A", "#9860FD"];
        var holSet = {};
        ((doc && doc.Settings && doc.Settings.Holidays) || []).forEach(function (h) {
            holSet[String(h.Date || h.date || "").substring(0, 10)] = true;
        });

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "#F4F1FA";
        ctx.fillRect(0, 0, width, headerHeight);
        ctx.fillStyle = "#16121F";
        ctx.font = "bold 11.5px Segoe UI, Arial, sans-serif";
        ctx.fillText("Requisito / Atividade e Escopo", 10, 23);

        var labelStep = dayWidth < 26 ? Math.max(1, Math.ceil(28 / dayWidth)) : 1;
        for (var d = 0; d < dayCount; d++) {
            var cur = new Date(firstDate.getTime() + d * 86400000);
            var dx = labelWidth + d * dayWidth;
            var iso = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0");
            var isHol = Boolean(holSet[iso]);
            var isWknd = cur.getDay() === 0 || cur.getDay() === 6;
            if (isHol) {
                ctx.fillStyle = "#FEF3C7";
                ctx.fillRect(dx, headerHeight, dayWidth, scheduleItems.length * rowHeight);
            } else if (isWknd) {
                ctx.fillStyle = "#FBFAFD";
                ctx.fillRect(dx, headerHeight, dayWidth, scheduleItems.length * rowHeight);
            }
            if (d % labelStep === 0) {
                ctx.fillStyle = isHol ? "#B45309" : "#696274";
                ctx.font = "10.5px Segoe UI, Arial, sans-serif";
                var ddMm = String(cur.getDate()).padStart(2, "0") + "/" + String(cur.getMonth() + 1).padStart(2, "0");
                ctx.fillText(ddMm, dx + 4, 23);
            }
            ctx.strokeStyle = "#E6DFEF";
            ctx.beginPath();
            ctx.moveTo(dx, 0);
            ctx.lineTo(dx, height);
            ctx.stroke();
        }

        ctx.strokeStyle = "#E6DFEF";
        ctx.beginPath();
        ctx.moveTo(0, headerHeight);
        ctx.lineTo(width, headerHeight);
        ctx.stroke();

        var workHours = Number((doc && doc.Settings && doc.Settings.WorkHoursPerDay) || 8);
        scheduleItems.forEach(function (item, idx) {
            var ry = headerHeight + idx * rowHeight;
            var actSuffix = " (" + item.activityName + ")";
            var rawTitlePart = item.requirementTitle || item.activityName;
            var maxTitleLen = Math.max(14, 62 - (item.requirementCode.length + 3 + actSuffix.length));
            var titleShort = rawTitlePart.length > maxTitleLen ? (rawTitlePart.substring(0, maxTitleLen - 1).trim() + "…") : rawTitlePart;
            var line1 = item.requirementCode + " – " + titleShort + actSuffix;

            var profPart = "Perfil: " + item.profileName;
            var line2 = profPart;
            if (item.itemsSummary) {
                var maxSumLen = Math.max(16, 68 - (profPart.length + 3));
                var sumShort = item.itemsSummary.length > maxSumLen
                    ? (item.itemsSummary.substring(0, maxSumLen - 1).trim() + "…")
                    : item.itemsSummary;
                line2 = sumShort + " • " + profPart;
            }

            ctx.fillStyle = "#16121F";
            ctx.font = "bold 10.8px Segoe UI, Arial, sans-serif";
            ctx.fillText(line1, 8, ry + 15);

            ctx.fillStyle = "#5A179A";
            ctx.font = "9.8px Segoe UI, Arial, sans-serif";
            ctx.fillText(line2, 8, ry + 30);

            var sAt = new Date(item.startAt);
            var fAt = new Date(item.finishAt);
            var sDay = new Date(sAt.getFullYear(), sAt.getMonth(), sAt.getDate());
            var fDay = new Date(fAt.getFullYear(), fAt.getMonth(), fAt.getDate());
            var sFrac = Math.max(0, Math.min(1, ((sAt.getHours() + sAt.getMinutes() / 60) - 9) / workHours));
            var fFrac = Math.max(0, Math.min(1, ((fAt.getHours() + fAt.getMinutes() / 60) - 9) / workHours));
            var sOff = Math.round((sDay.getTime() - firstDate.getTime()) / 86400000) + sFrac;
            var fOff = Math.round((fDay.getTime() - firstDate.getTime()) / 86400000) + fFrac;

            var bx = labelWidth + sOff * dayWidth + 2;
            var bw = Math.max(6, (fOff - sOff) * dayWidth - 4);
            ctx.fillStyle = barColors[idx % barColors.length];
            ctx.beginPath();
            if (typeof ctx.roundRect === "function") {
                ctx.roundRect(bx, ry + 9, bw, rowHeight - 18, 4);
                ctx.fill();
            } else {
                ctx.fillRect(bx, ry + 9, bw, rowHeight - 18);
            }

            if (bw > 56) {
                ctx.fillStyle = "#FFFFFF";
                ctx.font = "10px Segoe UI, Arial, sans-serif";
                ctx.fillText(Number(item.hours || 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " h", bx + 5, ry + 23);
            }

            ctx.strokeStyle = "#E6DFEF";
            ctx.beginPath();
            ctx.moveTo(0, ry + rowHeight);
            ctx.lineTo(width, ry + rowHeight);
            ctx.stroke();
        });

        var ganttUrl = canvas.toDataURL("image/png");
        var ganttB64 = ganttUrl.split(",")[1] || "";
        return {
            base64: ganttB64,
            bytes: base64ToBytes(ganttB64),
            width: width,
            height: height
        };
    }

    function buildScheduleItemsForDoc(doc, scenarioResult) {
        if (!DynamicsFitGap.Schedule || !DynamicsFitGap.Schedule.calculateSchedule) {
            return [];
        }
        var startParts = String(doc.ScheduleStartDate || "").substring(0, 10).split("-");
        var startAt = startParts.length === 3
            ? new Date(Number(startParts[0]), Number(startParts[1]) - 1, Number(startParts[2]), 9, 0, 0, 0)
            : new Date();
        var workHrs = Number(doc.Settings.WorkHoursPerDay || 8);
        var profMap = {};
        doc.Settings.ProfessionalProfiles.forEach(function (p) { profMap[p.Name.toLowerCase()] = p; });
        var assignMap = {};
        doc.ActivityAssignments.forEach(function (a) { assignMap[a.RequirementCode.toLowerCase() + "\0" + a.ActivityName.toLowerCase()] = a; });

        var tasks = [];
        doc.Requirements.forEach(function (req, rIdx) {
            var reqOrderedItems = getOrderedRequirementItems(doc, req);
            var reqSummary = buildRequirementItemsSummary(reqOrderedItems, 160);
            doc.Settings.Activities.forEach(function (act, aIdx) {
                var hrs = scenarioResult.requirementActivityHours[req.Code + "\0" + act.Name] || 0;
                if (hrs <= 0) return;
                var asg = assignMap[req.Code.toLowerCase() + "\0" + act.Name.toLowerCase()];
                var profName = (asg && asg.ProfessionalProfile) || act.Name;
                var prof = profMap[profName.toLowerCase()];
                tasks.push({
                    estimateId: req.Code + "-" + act.Name,
                    requirementId: req.Code,
                    requirementCode: req.Code,
                    requirementTitle: req.Name || "",
                    itemsSummary: reqSummary,
                    requirementOrder: rIdx + 1,
                    activityName: act.Name,
                    activityType: act.Name,
                    activityOrder: aIdx + 1,
                    profileId: profName.toLowerCase(),
                    profileName: profName,
                    capacity: prof ? Math.max(1, prof.ParallelCapacity) : 1,
                    dailyHours: workHrs,
                    hours: hrs
                });
            });
        });

        var holidayDates = (doc.Settings.Holidays || []).map(function (h) { return String(h.Date || h.date).substring(0, 10); });
        return DynamicsFitGap.Schedule.calculateSchedule(startAt, tasks, holidayDates)
            .map(function (it) {
                return {
                    requirementCode: it.task.requirementCode,
                    requirementTitle: it.task.requirementTitle || "",
                    itemsSummary: it.task.itemsSummary || "",
                    requirementOrder: it.task.requirementOrder || 1,
                    activityOrder: it.task.activityOrder || 1,
                    activityName: it.task.activityName,
                    profileName: it.task.profileName,
                    hours: it.task.hours,
                    startAt: it.startAt,
                    finishAt: it.finishAt,
                    parallelGroup: it.parallelGroup
                };
            })
            .sort(function (a, b) {
                return a.requirementOrder !== b.requirementOrder
                    ? (a.requirementOrder - b.requirementOrder)
                    : (a.activityOrder - b.activityOrder);
            });
    }

    function enableFieldUpdates(xmlDoc) {
        var root = xmlDoc.documentElement;
        if (!root) return;
        Array.from(root.getElementsByTagNameNS(W_NS, "updateFields")).forEach(function (el) {
            if (el.parentNode) el.parentNode.removeChild(el);
        });
        var upd = xmlDoc.createElementNS(W_NS, "w:updateFields");
        upd.setAttributeNS(W_NS, "w:val", "true");
        var shapeDef = root.getElementsByTagNameNS(W_NS, "hdrShapeDefaults")[0];
        if (shapeDef) {
            root.insertBefore(upd, shapeDef);
        } else {
            root.appendChild(upd);
        }
    }

    function stripSdtDataBindings(xmlDoc) {
        if (!xmlDoc || !xmlDoc.documentElement) return xmlDoc;
        Array.from(xmlDoc.documentElement.getElementsByTagNameNS(W_NS, "sdtPr")).forEach(function (sdtPr) {
            ["dataBinding", "placeholder"].forEach(function (localTag) {
                Array.from(sdtPr.getElementsByTagNameNS(W_NS, localTag)).forEach(function (el) {
                    if (el.parentNode) el.parentNode.removeChild(el);
                });
            });
        });
        return xmlDoc;
    }

    function replaceDocxPlaceholders(xmlDoc, code, projectName, client) {
        if (!xmlDoc || !xmlDoc.documentElement) return xmlDoc;
        var codeLabel = code ? (code + " - " + projectName) : projectName;
        Array.from(xmlDoc.documentElement.getElementsByTagNameNS(W_NS, "p")).forEach(function (p) {
            var txt = paragraphText(p);
            if (!txt) return;
            var replaced = txt
                .split("AODXXXX.ANO \u2013 Nome do Projeto").join(codeLabel)
                .split("AODXXXX.ANO - Nome do Projeto").join(codeLabel)
                .split("AODXXXX.ANO- Nome do Projeto").join(codeLabel)
                .split("AODXXXX.ANO").join(code || "S/C")
                .split("Nome do Projeto").join(projectName)
                .split("Por SEMANTIXPela Semantix,").join("Por " + client + "     Pela Semantix,")
                .split("SEMANTIX").join(client);
            if (replaced !== txt) {
                setParagraphText(xmlDoc, p, replaced);
            }
        });
        return xmlDoc;
    }

    function updateAppXmlCompany(appXml, client) {
        if (!appXml || !appXml.documentElement) return appXml;
        var root = appXml.documentElement;
        var compEl = root.getElementsByTagNameNS(EP_NS, "Company")[0] ||
            root.getElementsByTagNameNS("*", "Company")[0];
        if (!compEl) {
            compEl = appXml.createElementNS(root.namespaceURI || EP_NS, "Company");
            root.appendChild(compEl);
        }
        compEl.textContent = client;
        return appXml;
    }

    function extractAssignedStrings(jsSource) {
        DynamicsFitGap.Templates = DynamicsFitGap.Templates || {};
        var re = /DynamicsFitGap\.Templates\.(logoWhiteBase64|technicalDocxBase64|commercialDocxBase64)\s*=\s*['"]([^'"]+)['"]/g;
        var m;
        var count = 0;
        while ((m = re.exec(jsSource)) !== null) {
            DynamicsFitGap.Templates[m[1]] = m[2];
            count++;
        }
        return count;
    }

    async function ensureTemplateLoaded(propName, webResourceName, fileNameLabel) {
        DynamicsFitGap.Templates = DynamicsFitGap.Templates || {};
        if (DynamicsFitGap.Templates[propName]) {
            return DynamicsFitGap.Templates[propName];
        }

        // Fallback 1: direct HTTP fetch across candidate WebResource paths
        if (typeof fetch === "function" && typeof window !== "undefined" && window.location) {
            var origin = window.location.origin || "";
            var candidates = [webResourceName];
            if (origin && origin !== "null" && origin.indexOf("http") === 0) {
                candidates.push(origin + "/WebResources/" + webResourceName);
            }
            for (var i = 0; i < candidates.length; i++) {
                try {
                    var resp = await fetch(candidates[i], { credentials: "same-origin", cache: "no-cache" });
                    if (resp && resp.ok) {
                        var txt = await resp.text();
                        extractAssignedStrings(txt);
                        if (DynamicsFitGap.Templates[propName]) {
                            return DynamicsFitGap.Templates[propName];
                        }
                    }
                } catch (_e) {}
            }
        }

        // Fallback 2: Dataverse OData webresourceset query (works in UCI, iframe, or standalone)
        try {
            var xrm = typeof DynamicsFitGap.getXrm === "function" ? DynamicsFitGap.getXrm() : null;
            if (xrm && xrm.WebApi && typeof xrm.WebApi.retrieveMultipleRecords === "function") {
                var res = await xrm.WebApi.retrieveMultipleRecords(
                    "webresource",
                    "?$select=content&$filter=name eq '" + webResourceName + "'&$top=1"
                );
                var rec = res && res.entities && res.entities[0];
                if (rec && rec.content) {
                    var rawBytes = base64ToBytes(rec.content);
                    var jsText = new TextDecoder("utf-8").decode(rawBytes);
                    extractAssignedStrings(jsText);
                    if (DynamicsFitGap.Templates[propName]) {
                        return DynamicsFitGap.Templates[propName];
                    }
                }
            }
        } catch (_e2) {}

        throw new Error("O modelo oficial " + fileNameLabel + " não está carregado nesta página.");
    }

    async function createTechnicalDocxBytes(rawDoc) {
        await ensureTemplateLoaded("technicalDocxBase64", "atos_TechTemplate.js", "TechnicalProposalTemplate.docx");
        var engine = DynamicsFitGap.Engine;
        var calc = engine.calculateProjectScenarios(rawDoc);
        var doc = calc.document;
        var avg = calc.average;
        var scheduleItems = buildScheduleItemsForDoc(doc, avg);
        var ganttPng = renderDetailedGanttPng(doc, scheduleItems);
        var macroPng = renderMacroSchedulePng(doc, scheduleItems);

        var templateZip = base64ToBytes(DynamicsFitGap.Templates.technicalDocxBase64);
        var entries = readZipCentralDirectory(templateZip);
        var docEntry = entries.find(function (e) { return e.name.toLowerCase() === "word/document.xml"; });
        var settingsEntry = entries.find(function (e) { return e.name.toLowerCase() === "word/settings.xml"; });
        var relsEntry = entries.find(function (e) { return e.name.toLowerCase() === "word/_rels/document.xml.rels"; });

        var xmlDoc = parseXml(await readEntryText(docEntry));
        var body = xmlDoc.getElementsByTagNameNS(W_NS, "body")[0];
        var code = (doc.ProposalCode || "").trim();
        var projName = (doc.Name || "Projeto").trim();
        var client = (doc.Client || "Cliente").trim() || "Cliente";

        var coverTitle = findParagraph(body, function (t) {
            return t.toLowerCase().indexOf("aodxxxx.ano") >= 0;
        }, true);
        setParagraphText(xmlDoc, coverTitle, [code, projName].filter(Boolean).join(" - ") || projName);

        var objHeading = findParagraph(body, function (t) { return t.toLowerCase() === "objetivo"; }, false);
        var objBody = objHeading ? nextTextParagraph(objHeading) : null;
        if (objBody) {
            setParagraphText(xmlDoc, objBody, resolveProposalField(doc, "Objective"));
        }

        var solHeading = findParagraph(body, function (t) { return t.toLowerCase() === "solução técnica"; }, false);
        if (solHeading && objBody) {
            var solBody = objBody.cloneNode(true);
            setParagraphText(xmlDoc, solBody, resolveProposalField(doc, "Scope"));
            solHeading.insertAdjacentElement("afterend", solBody);
        }

        var initialTables = directChildren(body, "tbl");
        var hoursTable = initialTables[0];

        var descHeading = findParagraph(body, function (t) { return t.toLowerCase().startsWith("descritivo técnico"); }, false);
        var hoursHeading = findParagraph(body, function (t) { return t.toLowerCase() === "distribuição de horas"; }, false);
        if (descHeading && hoursHeading) {
            var rqHeadingTemplate = findParagraph(body, function (t) { return t.toLowerCase().startsWith("rq-"); }, false) || nextTextParagraph(descHeading);
            var detailTemplate = rqHeadingTemplate ? nextTextParagraph(rqHeadingTemplate) : nextTextParagraph(descHeading);
            var headingClone = rqHeadingTemplate ? rqHeadingTemplate.cloneNode(true) : descHeading.cloneNode(true);
            var detailClone = detailTemplate ? detailTemplate.cloneNode(true) : headingClone.cloneNode(true);

            var toRemove = [];
            for (var cur = descHeading.nextElementSibling; cur && cur !== hoursHeading; cur = cur.nextElementSibling) {
                toRemove.push(cur);
            }
            toRemove.forEach(function (el) { body.removeChild(el); });

            var anchor = descHeading;
            doc.Requirements.forEach(function (req) {
                var h = headingClone.cloneNode(true);
                setParagraphText(xmlDoc, h, req.Code + " – " + req.Name);
                anchor.insertAdjacentElement("afterend", h);
                anchor = h;

                var reqItems = getOrderedRequirementItems(doc, req);
                var bullets = reqItems.map(function (it, bIdx) {
                    var desc = (it.Description || "").trim();
                    var iCode = it.ItemCode || (req.Code + "." + String(bIdx + 1));
                    return desc ? (iCode + " – " + desc) : "";
                }).filter(Boolean);
                if (!bullets.length) bullets.push(req.Name);

                bullets.forEach(function (bText) {
                    var dp = detailClone.cloneNode(true);
                    setParagraphText(xmlDoc, dp, "• " + bText);
                    anchor.insertAdjacentElement("afterend", dp);
                    anchor = dp;
                });

                if (reqItems.length) {
                    var fgTbl = buildFitGapRequirementTable(xmlDoc, req, reqItems);
                    anchor.insertAdjacentElement("afterend", fgTbl);
                    anchor = fgTbl;
                }
            });
        }

        if (hoursTable) {
            var hRows = directChildren(hoursTable, "tr");
            if (hRows.length >= 3) {
                var actRowTpl = hRows[1].cloneNode(true);
                var safetyRowTpl = hRows[hRows.length - 2].cloneNode(true);
                var totalRowTpl = hRows[hRows.length - 1].cloneNode(true);
                hRows.slice(1).forEach(function (r) { hoursTable.removeChild(r); });

                var asgLookup = {};
                doc.ActivityAssignments.forEach(function (a) {
                    asgLookup[a.RequirementCode.toLowerCase() + "\0" + a.ActivityName.toLowerCase()] = a;
                });

                doc.Requirements.forEach(function (req) {
                    var reqOrderedItems = getOrderedRequirementItems(doc, req);
                    var reqSummary = buildRequirementItemsSummary(reqOrderedItems, 120);
                    doc.Settings.Activities.forEach(function (act) {
                        var hrs = avg.requirementActivityHours[req.Code + "\0" + act.Name] || 0;
                        if (hrs <= 0) return;
                        var asg = asgLookup[req.Code.toLowerCase() + "\0" + act.Name.toLowerCase()];
                        var pName = (asg && asg.ProfessionalProfile) || "A definir";
                        var descLabel = req.Code + " – " + (req.Name ? req.Name + " • " : "") + act.Name + (reqSummary ? " (" + reqSummary + ")" : "");
                        var tr = actRowTpl.cloneNode(true);
                        setRowCells(xmlDoc, tr, [descLabel, formatHoursClock(hrs), pName, "São Paulo"]);
                        hoursTable.appendChild(tr);
                    });
                });

                var sRow = safetyRowTpl.cloneNode(true);
                setRowCells(xmlDoc, sRow, ["Coef. Segurança", formatHoursClock(avg.safetyHours), "Proporcional", ""]);
                hoursTable.appendChild(sRow);

                var tRow = totalRowTpl.cloneNode(true);
                setRowCells(xmlDoc, tRow, ["TOTAL", formatHoursClock(avg.roundedTotalHours), "—", "—"]);
                hoursTable.appendChild(tRow);
            }
        }

        replaceBulletList(xmlDoc, body, "Fora do Escopo", "Premissas e Considerações", splitLines(resolveProposalField(doc, "OutOfScope")));
        replaceBulletList(xmlDoc, body, "Premissas e Considerações", "Matriz de Responsabilidades", splitLines(resolveProposalField(doc, "Assumptions")));
        replaceBulletList(xmlDoc, body, "Responsabilidade do Cliente", "Responsabilidade Semantix", splitLines(resolveProposalField(doc, "Responsibilities")));
        replaceBulletList(xmlDoc, body, "Riscos", "Prazo de Validade da Proposta", splitLines(resolveProposalField(doc, "Risks")));

        var matrixTable = directChildren(body, "tbl").find(function (tbl) {
            var r0 = directChildren(tbl, "tr")[0];
            return r0 && paragraphText(r0).toLowerCase().indexOf("semantix") >= 0;
        });
        if (matrixTable) {
            var mCells = directChildren(directChildren(matrixTable, "tr")[0], "tc");
            if (mCells.length >= 3) {
                var pClient = directChildren(mCells[2], "p")[0];
                setParagraphText(xmlDoc, pClient, client);
            }
        }

        var clientRespHeading = findParagraph(body, function (t) { return t.toLowerCase() === "responsabilidade do cliente"; }, false);
        setParagraphText(xmlDoc, clientRespHeading, "Responsabilidade " + client);

        var macroPara = findParagraph(body, function (t) { return t.toLowerCase() === "cronograma macro"; }, false);
        var risksHeading = findParagraph(body, function (t) { return t.toLowerCase() === "riscos"; }, false);
        if (macroPara) {
            if (risksHeading) {
                var staleCursor = macroPara.nextSibling;
                while (staleCursor && staleCursor !== risksHeading) {
                    var nextSibling = staleCursor.nextSibling;
                    body.removeChild(staleCursor);
                    staleCursor = nextSibling;
                }
            }
            var macroTpl = macroPara.cloneNode(true);
            var delivLines = splitLines(resolveProposalField(doc, "Deliverables"));
            var delivAnchor = macroPara;
            if (delivLines.length) {
                setParagraphText(xmlDoc, macroPara, delivLines[0]);
                for (var di = 1; di < delivLines.length; di++) {
                    var dp2 = macroTpl.cloneNode(true);
                    setParagraphText(xmlDoc, dp2, delivLines[di]);
                    delivAnchor.insertAdjacentElement("afterend", dp2);
                    delivAnchor = dp2;
                }
            }
            var ganttHeading = macroTpl.cloneNode(true);
            setParagraphText(xmlDoc, ganttHeading, "Cronograma de Atividades (Gantt)");
            delivAnchor.insertAdjacentElement("afterend", ganttHeading);
            var schedAnchor = ganttHeading;

            if (ganttPng && ganttPng.bytes.length > 0) {
                var ganttDrawP = createDrawingParagraph(xmlDoc, "rIdGantt", ganttPng.width, ganttPng.height, 901, "gantt_schedule.png");
                schedAnchor.insertAdjacentElement("afterend", ganttDrawP);
                schedAnchor = ganttDrawP;
            }

            if (macroPng && macroPng.bytes.length > 0) {
                var schedHeading = macroTpl.cloneNode(true);
                setParagraphText(xmlDoc, schedHeading, "Cronograma Macro");
                schedAnchor.insertAdjacentElement("afterend", schedHeading);
                schedAnchor = schedHeading;

                var drawP = createDrawingParagraph(xmlDoc, "rIdMacro", macroPng.width, macroPng.height, 902, "macro_schedule.png");
                schedAnchor.insertAdjacentElement("afterend", drawP);
                schedAnchor = drawP;
            }
        }

        var validityDays = doc.ProposalDetails.UseDefaultValidityDays ? 30 : (doc.ProposalDetails.ValidityDays || 30);
        var valPara = findParagraph(body, function (t) { return t.toLowerCase().startsWith("a presente proposta é válida"); }, false);
        setParagraphText(xmlDoc, valPara, "A presente Proposta é válida por " + validityDays + " dias.");

        var datePara = findParagraph(body, function (t) { return t.toLowerCase().startsWith("são paulo,"); }, false);
        setParagraphText(xmlDoc, datePara, "São Paulo, " + formatLongDatePtBr(new Date()) + ".");

        var accPara = findParagraph(body, function (t) { return t.indexOf("Pela Semantix") >= 0; }, false);
        setParagraphText(xmlDoc, accPara, "Por " + client + "     Pela Semantix,");

        var effTechCode = code || "S/C";
        stripSdtDataBindings(xmlDoc);
        replaceDocxPlaceholders(xmlDoc, effTechCode, projName, client);

        var newDocEntry = await makeZipEntryFromBytes("word/document.xml", serializeXml(xmlDoc), true);
        var newSettingsEntry = null;
        if (settingsEntry) {
            var setXml = parseXml(await readEntryText(settingsEntry));
            enableFieldUpdates(setXml);
            newSettingsEntry = await makeZipEntryFromBytes("word/settings.xml", serializeXml(setXml), true);
        }
        var techCoreEntry = entries.find(function (e) { return e.name.toLowerCase() === "docprops/core.xml"; });
        var newTechCoreEntry = null;
        if (techCoreEntry) {
            var tCoreXml = parseXml(await readEntryText(techCoreEntry));
            var tCRoot = tCoreXml.documentElement;
            function setTechProp(ns, local, prefix, val) {
                var el = tCRoot.getElementsByTagNameNS(ns, local)[0];
                if (!el) {
                    el = tCoreXml.createElementNS(ns, prefix + ":" + local);
                    tCRoot.appendChild(el);
                }
                el.textContent = val;
            }
            setTechProp(DC_NS, "title", "dc", "Proposta Técnica - " + effTechCode + " - " + projName);
            setTechProp(DC_NS, "subject", "dc", "Proposta técnica para " + client);
            setTechProp(DC_NS, "creator", "dc", "Semantix");
            setTechProp(CP_NS, "category", "cp", effTechCode + " - " + projName);
            setTechProp(CP_NS, "lastModifiedBy", "cp", "Semantix");
            var tNowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
            setTechProp(DCTERMS_NS, "created", "dcterms", tNowIso);
            setTechProp(DCTERMS_NS, "modified", "dcterms", tNowIso);
            newTechCoreEntry = await makeZipEntryFromBytes("docProps/core.xml", serializeXml(tCoreXml), true);
        }
        var techAppEntry = entries.find(function (e) { return e.name.toLowerCase() === "docprops/app.xml"; });
        var newTechAppEntry = null;
        if (techAppEntry) {
            var tAppXml = updateAppXmlCompany(parseXml(await readEntryText(techAppEntry)), client);
            newTechAppEntry = await makeZipEntryFromBytes("docProps/app.xml", serializeXml(tAppXml), true);
        }
        var newRelsEntry = null;
        var hasGantt = Boolean(ganttPng && ganttPng.bytes.length > 0);
        var hasMacro = Boolean(macroPng && macroPng.bytes.length > 0);
        if (relsEntry && (hasGantt || hasMacro)) {
            var relsXml = parseXml(await readEntryText(relsEntry));
            var relsRoot = relsXml.documentElement;
            var pkgNs = relsRoot.namespaceURI;
            Array.from(relsRoot.children).forEach(function (ch) {
                var cid = (ch.getAttribute("Id") || "").toLowerCase();
                if (cid === "ridgantt" || cid === "ridmacro") {
                    relsRoot.removeChild(ch);
                }
            });
            if (hasGantt) {
                var relG = relsXml.createElementNS(pkgNs, "Relationship");
                relG.setAttribute("Id", "rIdGantt");
                relG.setAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image");
                relG.setAttribute("Target", "media/gantt_schedule.png");
                relsRoot.appendChild(relG);
            }
            if (hasMacro) {
                var relM = relsXml.createElementNS(pkgNs, "Relationship");
                relM.setAttribute("Id", "rIdMacro");
                relM.setAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image");
                relM.setAttribute("Target", "media/macro_schedule.png");
                relsRoot.appendChild(relM);
            }
            newRelsEntry = await makeZipEntryFromBytes("word/_rels/document.xml.rels", serializeXml(relsXml), true);
        }

        var outEntries = [];
        for (var idx = 0; idx < entries.length; idx++) {
            var existing = entries[idx];
            var lname = existing.name.toLowerCase();
            if (lname === "word/media/gantt_schedule.png" || lname === "word/media/macro_schedule.png") continue;
            if (lname === "word/document.xml") outEntries.push(newDocEntry);
            else if (lname === "word/settings.xml" && newSettingsEntry) outEntries.push(newSettingsEntry);
            else if (lname === "docprops/core.xml" && newTechCoreEntry) outEntries.push(newTechCoreEntry);
            else if (lname === "docprops/app.xml" && newTechAppEntry) outEntries.push(newTechAppEntry);
            else if (lname === "word/_rels/document.xml.rels" && newRelsEntry) outEntries.push(newRelsEntry);
            else if (/^word\/(header|footer)\d*\.xml$/i.test(existing.name)) {
                var hfXml = parseXml(await readEntryText(existing));
                stripSdtDataBindings(hfXml);
                replaceDocxPlaceholders(hfXml, effTechCode, projName, client);
                outEntries.push(await makeZipEntryFromBytes(existing.name, serializeXml(hfXml), true));
            }
            else outEntries.push(existing);
        }
        if (hasGantt) {
            outEntries.push(await makeZipEntryFromBytes("word/media/gantt_schedule.png", ganttPng.bytes, false));
        }
        if (hasMacro) {
            outEntries.push(await makeZipEntryFromBytes("word/media/macro_schedule.png", macroPng.bytes, false));
        }

        return writeZipPackage(outEntries);
    }

    async function createCommercialDocxBytes(rawDoc) {
        await ensureTemplateLoaded("commercialDocxBase64", "atos_CommTemplate.js", "CommercialProposalTemplate.docx");
        var engine = DynamicsFitGap.Engine;
        var calc = engine.calculateProjectScenarios(rawDoc);
        var doc = calc.document;
        var avg = calc.average;
        var scheduleItems = buildScheduleItemsForDoc(doc, avg);

        var templateZip = base64ToBytes(DynamicsFitGap.Templates.commercialDocxBase64);
        var entries = readZipCentralDirectory(templateZip);
        var docEntry = entries.find(function (e) { return e.name.toLowerCase() === "word/document.xml"; });
        var settingsEntry = entries.find(function (e) { return e.name.toLowerCase() === "word/settings.xml"; });
        var coreEntry = entries.find(function (e) { return e.name.toLowerCase() === "docprops/core.xml"; });
        var appEntry = entries.find(function (e) { return e.name.toLowerCase() === "docprops/app.xml"; });

        var xmlDoc = parseXml(await readEntryText(docEntry));
        var body = xmlDoc.getElementsByTagNameNS(W_NS, "body")[0];

        var code = (doc.ProposalCode || "").trim() || "S/C";
        var projectName = (doc.Name || "").trim() || "Projeto";
        var client = (doc.Client || "").trim() || "Cliente";
        var validity = doc.ProposalDetails.UseDefaultValidityDays ? 30 : (doc.ProposalDetails.ValidityDays || 30);

        var coverSubtitle = findParagraph(body, function (t) { return t.toLowerCase().startsWith("aodxxxx.ano"); }, true);
        setParagraphText(xmlDoc, coverSubtitle, code + " - " + projectName);

        var scopeP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("todas as atividades descritas"); }, true);
        setParagraphText(xmlDoc, scopeP,
            "Esta proposta comercial apresenta os valores e condições dos serviços para o projeto " + code + " - " + projectName +
            ", destinado a " + client + ". O escopo considerado é: " + resolveProposalField(doc, "Scope") +
            " O detalhamento funcional e técnico está descrito na proposta técnica correspondente.");

        var valP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("a presente proposta tem validade"); }, true);
        setParagraphText(xmlDoc, valP,
            "A presente proposta tem validade de " + validity + " dias a partir de sua emissão, podendo ser prorrogada mediante acordo por escrito entre as Partes.");

        var estText = findParagraph(body, function (t) { return t.toLowerCase().startsWith("abaixo, temos um resumo dos valores"); }, true);
        setParagraphText(xmlDoc, estText,
            "A seguir, apresenta-se a estimativa comercial do projeto " + code + " - " + projectName +
            ", calculada com base no esforço e nos parâmetros desta estimativa.");

        var safety = doc.Settings.SafetyCoefficient;
        var additional = doc.Settings.AdditionalChargePercent;
        var margin = doc.Settings.MarginPercent;
        var tax = doc.Settings.TaxPercent;
        var multBeforeTax = (1 + safety) * (1 + additional) * (1 + margin);
        var priceBeforeTax = avg.baseCost * multBeforeTax;
        var taxAmount = avg.estimatedPrice - priceBeforeTax;

        var priceP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("serviços profissionais (sem impostos"); }, true);
        setParagraphText(xmlDoc, priceP,
            "Serviços profissionais (sem impostos, com segurança, adicional e margem): " + formatMoney(priceBeforeTax));

        var factorsP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("composição financeira:"); }, true);
        setParagraphText(xmlDoc, factorsP,
            "Esforço estimado: " + formatHoursDecimal(avg.subtotalHours) + " | Coeficiente de segurança: " + formatPercent(safety) +
            " | Adicional: " + formatPercent(additional) + " | Margem: " + formatPercent(margin) +
            " | Tributos: " + formatPercent(tax) + " (" + formatMoney(taxAmount) + ")");

        var totalP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("total:"); }, true);
        setParagraphText(xmlDoc, totalP, "Total dos serviços com impostos: " + formatMoney(avg.estimatedPrice));

        var sustP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("sustentação de 12 meses"); }, true);
        if (sustP && sustP.parentNode) sustP.parentNode.removeChild(sustP);

        var compIntro = findParagraph(body, function (t) { return t.toLowerCase().startsWith("composição dos serviços por perfil"); }, true);
        setParagraphText(xmlDoc, compIntro, "A composição dos serviços por perfil profissional está detalhada a seguir:");

        var allTables = Array.from(body.getElementsByTagNameNS(W_NS, "tbl"));
        var profileTable = allTables[allTables.length - 1];
        if (profileTable) {
            var pRows = directChildren(profileTable, "tr");
            if (pRows.length >= 2) {
                var pRowTpl = pRows[1].cloneNode(true);
                setRowCells(xmlDoc, pRows[0], ["Perfil", "Horas", "Tarifa/h", "Custo base", "Subtotal", "Impostos", "Total"]);
                pRows.slice(1).forEach(function (r) { profileTable.removeChild(r); });

                var profRates = {};
                doc.Settings.ProfessionalProfiles.forEach(function (p) { profRates[p.Name.toLowerCase()] = p.HourlyRate; });
                var keys = Object.keys(avg.profileHours).filter(function (k) { return avg.profileHours[k] > 0; }).sort();

                if (!keys.length) {
                    var emptyRow = pRowTpl.cloneNode(true);
                    setRowCells(xmlDoc, emptyRow, ["Sem esforço", formatHoursDecimal(0), formatMoney(0), formatMoney(0), formatMoney(0), formatMoney(0), formatMoney(0)]);
                    profileTable.appendChild(emptyRow);
                } else {
                    keys.forEach(function (k) {
                        var hrs = avg.profileHours[k];
                        var bCost = avg.profileCosts[k] || 0;
                        var sub = bCost * multBeforeTax;
                        var tot = tax < 1 ? (sub / (1 - tax)) : 0;
                        var tAmt = tot - sub;
                        var rate = profRates[k.toLowerCase()] !== undefined ? profRates[k.toLowerCase()] : (hrs > 0 ? bCost / hrs : 0);
                        var row = pRowTpl.cloneNode(true);
                        setRowCells(xmlDoc, row, [k, formatHoursDecimal(hrs), formatMoney(rate), formatMoney(bCost), formatMoney(sub), formatMoney(tAmt), formatMoney(tot)]);
                        profileTable.appendChild(row);
                    });
                }
            }
        }

        var startStr = formatShortDatePtBr(doc.ScheduleStartDate);
        var finishStr = scheduleItems.length
            ? formatShortDatePtBr(new Date(Math.max.apply(null, scheduleItems.map(function (s) { return s.finishAt.getTime(); }))))
            : "a definir";
        var durP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("o prazo de duração do contrato"); }, true);
        setParagraphText(xmlDoc, durP,
            "O prazo de duração do contrato considera o cronograma apresentado na proposta técnica, com início previsto em " + startStr +
            " e conclusão prevista em " + finishStr + ". A Semantix se reserva ao direito de iniciar o projeto após 30 dias da aprovação desta proposta comercial para a alocação do time necessário para tal.");

        var billP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("o faturamento será realizado"); }, true);
        setParagraphText(xmlDoc, billP, resolveProposalField(doc, "BillingMilestones"));

        var payP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("os pagamentos deverão ser realizados"); }, true);
        setParagraphText(xmlDoc, payP, resolveProposalField(doc, "PaymentTerms"));

        var val2P = findParagraph(body, function (t) { return t.toLowerCase().startsWith("a presente proposta é válida conforme disposições"); }, true);
        setParagraphText(xmlDoc, val2P,
            "A presente Proposta é válida por " + validity + " dias, conforme as condições comerciais e técnicas nela apresentadas.");

        var accDateP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("são paulo,"); }, true);
        setParagraphText(xmlDoc, accDateP, "São Paulo, " + formatLongDatePtBr(new Date()) + ".");

        var contractP = findParagraph(body, function (t) { return t.toLowerCase().startsWith("o contrato será elaborado de acordo com a proposta técnica"); }, true);
        setParagraphText(xmlDoc, contractP,
            "O Contrato será elaborado de acordo com a Proposta Técnica \"" + code + " - " + projectName + " - Proposta Técnica\", " +
            "Proposta Comercial \"" + code + " - " + projectName + " - Proposta Comercial\" e os Termos e Condições Gerais de Contratação, " +
            "os quais integram a presente Carta de Aceite e foram apresentados à " + client + ".");

        stripSdtDataBindings(xmlDoc);
        replaceDocxPlaceholders(xmlDoc, code, projectName, client);

        var newDocEntry = await makeZipEntryFromBytes("word/document.xml", serializeXml(xmlDoc), true);
        var newSettingsEntry = null;
        if (settingsEntry) {
            var setXml = parseXml(await readEntryText(settingsEntry));
            enableFieldUpdates(setXml);
            newSettingsEntry = await makeZipEntryFromBytes("word/settings.xml", serializeXml(setXml), true);
        }
        var newCoreEntry = null;
        if (coreEntry) {
            var coreXml = parseXml(await readEntryText(coreEntry));
            var cRoot = coreXml.documentElement;
            function setProp(ns, local, prefix, val) {
                var el = cRoot.getElementsByTagNameNS(ns, local)[0];
                if (!el) {
                    el = coreXml.createElementNS(ns, prefix + ":" + local);
                    cRoot.appendChild(el);
                }
                el.textContent = val;
            }
            setProp(DC_NS, "title", "dc", "Proposta Comercial - " + code + " - " + projectName);
            setProp(DC_NS, "subject", "dc", "Proposta comercial para " + client);
            setProp(DC_NS, "creator", "dc", "Semantix");
            setProp(DC_NS, "description", "dc", "Estimativa comercial do projeto " + projectName + " para " + client + ".");
            setProp(CP_NS, "keywords", "cp", "Semantix, CRM Dynamics, estimativa comercial");
            setProp(CP_NS, "category", "cp", code + " - " + projectName);
            setProp(CP_NS, "lastModifiedBy", "cp", "Semantix");
            var nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
            setProp(DCTERMS_NS, "created", "dcterms", nowIso);
            setProp(DCTERMS_NS, "modified", "dcterms", nowIso);
            newCoreEntry = await makeZipEntryFromBytes("docProps/core.xml", serializeXml(coreXml), true);
        }
        var newAppEntry = null;
        if (appEntry) {
            var appXml = updateAppXmlCompany(parseXml(await readEntryText(appEntry)), client);
            newAppEntry = await makeZipEntryFromBytes("docProps/app.xml", serializeXml(appXml), true);
        }

        var outEntries = [];
        for (var cIdx = 0; cIdx < entries.length; cIdx++) {
            var existing = entries[cIdx];
            var lname = existing.name.toLowerCase();
            if (lname === "word/document.xml") outEntries.push(newDocEntry);
            else if (lname === "word/settings.xml" && newSettingsEntry) outEntries.push(newSettingsEntry);
            else if (lname === "docprops/core.xml" && newCoreEntry) outEntries.push(newCoreEntry);
            else if (lname === "docprops/app.xml" && newAppEntry) outEntries.push(newAppEntry);
            else if (/^word\/(header|footer)\d*\.xml$/i.test(existing.name)) {
                var cHfXml = parseXml(await readEntryText(existing));
                stripSdtDataBindings(cHfXml);
                replaceDocxPlaceholders(cHfXml, code, projectName, client);
                outEntries.push(await makeZipEntryFromBytes(existing.name, serializeXml(cHfXml), true));
            }
            else outEntries.push(existing);
        }

        return writeZipPackage(outEntries);
    }

    function escapeXmlAttrOrText(val) {
        return String(val === undefined || val === null ? "" : val)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function excelColName(colIdxZeroBased) {
        var n = colIdxZeroBased + 1;
        var s = "";
        while (n > 0) {
            var m = (n - 1) % 26;
            s = String.fromCharCode(65 + m) + s;
            n = Math.floor((n - 1) / 26);
        }
        return s;
    }

    function buildWorksheetXml(rows, colWidths) {
        var colsXml = "";
        if (colWidths && colWidths.length) {
            colsXml = "<cols>" + colWidths.map(function (w, i) {
                return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
            }).join("") + "</cols>";
        }
        var rowsXml = rows.map(function (row, rIdx) {
            var rNum = rIdx + 1;
            var styleDefault = rIdx === 0 ? 1 : 0;
            var cellsXml = row.map(function (cell, cIdx) {
                var ref = excelColName(cIdx) + rNum;
                var val = (cell && typeof cell === "object" && "v" in cell) ? cell.v : cell;
                var st = (cell && typeof cell === "object" && cell.s !== undefined) ? cell.s : styleDefault;
                if (typeof val === "number" && Number.isFinite(val)) {
                    return '<c r="' + ref + '" s="' + st + '"><v>' + val + '</v></c>';
                }
                return '<c r="' + ref + '" t="inlineStr" s="' + st + '"><is><t xml:space="preserve">' + escapeXmlAttrOrText(val) + '</t></is></c>';
            }).join("");
            return '<row r="' + rNum + '">' + cellsXml + "</row>";
        }).join("");

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            colsXml + "<sheetData>" + rowsXml + "</sheetData></worksheet>";
    }

    async function createEstimationXlsxBytes(rawDoc) {
        var doc = DynamicsFitGap.Engine.ensureProjectDefaults(rawDoc || {});
        var calc = DynamicsFitGap.Engine.calculateProjectScenarios(doc);
        var scheduleItems = buildScheduleItemsForDoc(doc, calc.average);
        var lc = doc.Lifecycle || {};

        var resumoRows = [
            ["CAMPO / ATIVIDADE", "DETALHE / OTIMISTA (h)", "MÉDIA (h)", "PESSIMISTA (h)", "TARIFA / H (R$)", "CUSTO MÉDIO (R$)", "INVESTIMENTO ESTIMADO (R$)"],
            ["Código da Proposta", doc.ProposalCode || "S/C", "", "", "", "", ""],
            ["Orçamento / Projeto", doc.Name || "Orçamento", "", "", "", "", ""],
            ["Cliente", doc.Client || "-", "", "", "", "", ""],
            ["Etapa Comercial", lc.Stage || "Em Estimativa", "SDM: " + (lc.SdmName || "-"), "Destinatário: " + (lc.ClientRecipientName || "-"), "", "", ""],
            ["", "", "", "", "", "", ""],
            [{ v: "ESFORÇO E CUSTO POR ATIVIDADE", s: 1 }, { v: "OTIMISTA (h)", s: 1 }, { v: "MÉDIA (h)", s: 1 }, { v: "PESSIMISTA (h)", s: 1 }, { v: "TARIFA/H", s: 1 }, { v: "CUSTO MÉDIO", s: 1 }, { v: "INVESTIMENTO", s: 1 }]
        ];

        var summaryActRows = (calc.summaryActivities || []).filter(function (sa) {
            return !sa.isTotal && String(sa.name || "").toLowerCase() !== "coeficiente de segurança";
        });
        summaryActRows.forEach(function (sa) {
            resumoRows.push([
                sa.name || "",
                { v: Number((sa.optimisticHours || 0).toFixed(2)), s: 2 },
                { v: Number((sa.averageHours || 0).toFixed(2)), s: 2 },
                { v: Number((sa.pessimisticHours || 0).toFixed(2)), s: 2 },
                { v: Number((sa.hourlyRate || 0).toFixed(2)), s: 3 },
                { v: Number((sa.averageCost || 0).toFixed(2)), s: 3 },
                ""
            ]);
        });
        resumoRows.push([
            { v: "Coeficiente de Segurança", s: 2 },
            { v: Number(((calc.optimistic && calc.optimistic.safetyHours) || 0).toFixed(2)), s: 2 },
            { v: Number(((calc.average && calc.average.safetyHours) || 0).toFixed(2)), s: 2 },
            { v: Number(((calc.pessimistic && calc.pessimistic.safetyHours) || 0).toFixed(2)), s: 2 },
            "",
            { v: Number((((calc.average && calc.average.adjustedCost) || 0) - ((calc.average && calc.average.baseCost) || 0)).toFixed(2)), s: 3 },
            ""
        ]);
        resumoRows.push([
            { v: "TOTAL FINAL ARREDONDADO (0,5h)", s: 1 },
            { v: Number(((calc.optimistic && calc.optimistic.roundedTotalHours) || 0).toFixed(2)), s: 2 },
            { v: Number(((calc.average && calc.average.roundedTotalHours) || 0).toFixed(2)), s: 2 },
            { v: Number(((calc.pessimistic && calc.pessimistic.roundedTotalHours) || 0).toFixed(2)), s: 2 },
            "",
            { v: Number(((calc.average && calc.average.adjustedCost) || 0).toFixed(2)), s: 3 },
            { v: Number(((calc.average && calc.average.estimatedPrice) || 0).toFixed(2)), s: 3 }
        ]);

        var reqSheetRows = [
            ["CÓDIGO RQ", "TÍTULO DO REQUISITO", "QTD ITENS", "OTIMISTA DIRETO (h)", "MÉDIA DIRETA (h)", "PESSIMISTA DIRETO (h)"]
        ];
        var rates = (doc.Settings && doc.Settings.ComplexityRates) || [];
        function computeDocItemHours(it) {
            var cat = String(it.Category || "Desenvolvimento").trim().toLowerCase();
            var comp = String(it.Complexity || "Média").trim().toLowerCase();
            var match = rates.find(function (r) {
                return String(r.Category || "").trim().toLowerCase() === cat &&
                    String(r.Complexity || "").trim().toLowerCase() === comp;
            }) || rates.find(function (r) {
                return String(r.Category || "").trim().toLowerCase() === cat;
            }) || { OptimisticHours: 0, PessimisticHours: 0 };
            var stdO = Number(match.OptimisticHours || 0);
            var stdP = Number(match.PessimisticHours || 0);
            var mOpt = it.MeasuredOptimisticHours !== undefined && it.MeasuredOptimisticHours !== null ? Number(it.MeasuredOptimisticHours) : 0;
            var mPess = it.MeasuredPessimisticHours !== undefined && it.MeasuredPessimisticHours !== null ? Number(it.MeasuredPessimisticHours) : 0;
            return {
                optimistic: mOpt > 0 ? (stdO + mOpt) / 2 : stdO,
                pessimistic: mPess > 0 ? (stdP + mPess) / 2 : stdP
            };
        }
        var items = doc.Items || [];
        (doc.Requirements || []).forEach(function (rq) {
            var code = rq.Code || "RQ-01";
            var rqItems = items.filter(function (it) { return (it.RequirementCode || "") === code; });
            var oSum = 0, pSum = 0;
            rqItems.forEach(function (it) {
                var hrs = computeDocItemHours(it);
                oSum += hrs.optimistic || 0;
                pSum += hrs.pessimistic || 0;
            });
            reqSheetRows.push([
                code,
                rq.Name || rq.Title || "",
                rqItems.length,
                { v: Number(oSum.toFixed(2)), s: 2 },
                { v: Number(((oSum + pSum) / 2).toFixed(2)), s: 2 },
                { v: Number(pSum.toFixed(2)), s: 2 }
            ]);
        });

        var fgSheetRows = [
            ["RQ / ITEM", "DESCRIÇÃO FUNCIONAL / TÉCNICA", "PLATAFORMA DYNAMICS 365 / POWER PLATFORM", "CATEGORIA", "COMPLEXIDADE", "OTIMISTA (h)", "MÉDIA (h)", "PESSIMISTA (h)"]
        ];
        var emittedItemSet = new Set();
        (doc.Requirements || []).forEach(function (rq) {
            var orderedRqItems = getOrderedRequirementItems(doc, rq);
            orderedRqItems.forEach(function (it, idx) {
                var origMatch = items.find(function (rawIt) {
                    return String(rawIt.RequirementCode || "").toLowerCase() === String(rq.Code || "").toLowerCase() &&
                        rawIt.Description === it.Description &&
                        !emittedItemSet.has(rawIt);
                });
                if (origMatch) emittedItemSet.add(origMatch);
                var hrs = computeDocItemHours(it);
                var oVal = hrs.optimistic || 0;
                var pVal = hrs.pessimistic || 0;
                fgSheetRows.push([
                    it.ItemCode || ((rq.Code || "RQ-1") + "." + String(idx + 1)),
                    it.Description || it.Topic || it.Name || "",
                    it.PlatformOrFeature || it.Platform || "Dynamics 365 & Power Platform",
                    it.Category || "Desenvolvimento",
                    it.Complexity || "Média",
                    { v: Number(oVal.toFixed(2)), s: 2 },
                    { v: Number(((oVal + pVal) / 2).toFixed(2)), s: 2 },
                    { v: Number(pVal.toFixed(2)), s: 2 }
                ]);
            });
        });
        items.forEach(function (it, idx) {
            if (emittedItemSet.has(it)) return;
            var hrs = computeDocItemHours(it);
            var oVal = hrs.optimistic || 0;
            var pVal = hrs.pessimistic || 0;
            fgSheetRows.push([
                it.ItemCode || ((it.RequirementCode || "RQ-1") + "." + String(idx + 1)),
                it.Description || it.Topic || it.Name || "",
                it.PlatformOrFeature || it.Platform || "Dynamics 365 & Power Platform",
                it.Category || "Desenvolvimento",
                it.Complexity || "Média",
                { v: Number(oVal.toFixed(2)), s: 2 },
                { v: Number(((oVal + pVal) / 2).toFixed(2)), s: 2 },
                { v: Number(pVal.toFixed(2)), s: 2 }
            ]);
        });

        var schedSheetRows = [
            ["RQ", "DESCRIÇÃO DO REQUISITO / ESCOPO", "ATIVIDADE", "PERFIL PROFISSIONAL", "ESFORÇO (h)", "INÍCIO PREVISTO", "TÉRMINO PREVISTO"]
        ];
        scheduleItems.forEach(function (si) {
            var reqScopeDesc = (si.requirementTitle || si.requirementCode || "") + (si.itemsSummary ? " — " + si.itemsSummary : "");
            schedSheetRows.push([
                si.requirementCode || "",
                reqScopeDesc,
                si.activityName || "",
                si.profileName || "",
                { v: Number((si.hours || 0).toFixed(2)), s: 2 },
                formatShortDatePtBr(si.startAt),
                formatShortDatePtBr(si.finishAt)
            ]);
        });

        var contentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '</Types>';

        var rootRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>';

        var workbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets>' +
            '<sheet name="Resumo" sheetId="1" r:id="rId1"/>' +
            '<sheet name="Requisitos" sheetId="2" r:id="rId2"/>' +
            '<sheet name="Fit-Gap" sheetId="3" r:id="rId3"/>' +
            '<sheet name="Cronograma" sheetId="4" r:id="rId4"/>' +
            '</sheets></workbook>';

        var wbRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
            '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>' +
            '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>' +
            '<Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
            '</Relationships>';

        var stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<numFmts count="2">' +
            '<numFmt numFmtId="164" formatCode="#,##0.0"/>' +
            '<numFmt numFmtId="165" formatCode="R$ #,##0.00"/>' +
            '</numFmts>' +
            '<fonts count="2">' +
            '<font><sz val="10"/><color rgb="FF16121F"/><name val="Segoe UI"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>' +
            '</fonts>' +
            '<fills count="3">' +
            '<fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF25084A"/></patternFill></fill>' +
            '</fills>' +
            '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            '<cellXfs count="4">' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
            '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
            '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
            '</cellXfs></styleSheet>';

        var xlsxEntries = [
            await makeZipEntryFromBytes("[Content_Types].xml", contentTypesXml, true),
            await makeZipEntryFromBytes("_rels/.rels", rootRelsXml, true),
            await makeZipEntryFromBytes("xl/workbook.xml", workbookXml, true),
            await makeZipEntryFromBytes("xl/_rels/workbook.xml.rels", wbRelsXml, true),
            await makeZipEntryFromBytes("xl/styles.xml", stylesXml, true),
            await makeZipEntryFromBytes("xl/worksheets/sheet1.xml", buildWorksheetXml(resumoRows, [34, 22, 18, 18, 18, 20, 24]), true),
            await makeZipEntryFromBytes("xl/worksheets/sheet2.xml", buildWorksheetXml(reqSheetRows, [14, 48, 14, 18, 18, 18]), true),
            await makeZipEntryFromBytes("xl/worksheets/sheet3.xml", buildWorksheetXml(fgSheetRows, [14, 58, 30, 22, 18, 14, 14, 14]), true),
            await makeZipEntryFromBytes("xl/worksheets/sheet4.xml", buildWorksheetXml(schedSheetRows, [12, 48, 26, 30, 14, 16, 16]), true)
        ];

        return writeZipPackage(xlsxEntries);
    }

    function parseIsoDateLocal(val) {
        if (!val) return null;
        if (val instanceof Date && !Number.isNaN(val.getTime())) {
            return new Date(val.getFullYear(), val.getMonth(), val.getDate());
        }
        var m = String(val).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) {
            return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        }
        var d = new Date(val);
        return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    function toIsoDateStr(d) {
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    function fmtIsoDatePtBr(isoStr) {
        var m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
        return m ? (m[3] + "/" + m[2] + "/" + m[1]) : String(isoStr || "");
    }

    function cleanGuidCap(val) {
        return val ? String(val).replace(/[{}]/g, "").trim().toLowerCase() : "";
    }

    function safeJsonObj(raw) {
        if (!raw || typeof raw !== "string") return {};
        try {
            var parsed = JSON.parse(raw);
            return (parsed && typeof parsed === "object") ? parsed : {};
        } catch (_e) {
            return {};
        }
    }

    async function createMonthlyCapacityXlsxBytes(xrm, year, month) {
        var now = new Date();
        var refYear = Number(year) || now.getFullYear();
        var refMonth = Math.min(12, Math.max(1, Number(month) || (now.getMonth() + 1)));
        var competencia = String(refMonth).padStart(2, "0") + "/" + String(refYear);

        var monthStart = new Date(refYear, refMonth - 1, 1);
        var monthEnd = new Date(refYear, refMonth, 0);
        var monthStartIso = toIsoDateStr(monthStart);
        var monthEndIso = toIsoDateStr(monthEnd);
        var daysInMonth = monthEnd.getDate();

        async function safeQuery(entityName, query) {
            if (!xrm || !xrm.WebApi || typeof xrm.WebApi.retrieveMultipleRecords !== "function") return [];
            try {
                var res = await xrm.WebApi.retrieveMultipleRecords(entityName, query);
                return (res && Array.isArray(res.entities)) ? res.entities : [];
            } catch (_e) {
                return [];
            }
        }

        var results = await Promise.all([
            safeQuery("atos_usuariofitgap", "?$select=atos_usuariofitgapid,atos_nomecompleto,atos_email,atos_cargosigla,atos_perfisacesso,atos_capacidadebase,atos_ativo&$filter=statecode eq 0"),
            safeQuery("atos_projeto", "?$select=atos_projetoid,atos_codigoproposta,atos_codigowbs,atos_nomedoprojeto,atos_cliente,atos_etapacomercial,atos_statusexecucao,atos_governancacomercial,atos_detalhesproposta&$filter=statecode eq 0"),
            safeQuery("atos_alocacaonominal", "?$select=atos_alocacaonominalid,_atos_projeto_value,_atos_usuario_value,atos_emailprofissional,atos_nomeprofissional,atos_cargosigla,atos_papelprojeto,atos_datainicio,atos_datatermino,atos_percentualalocacao&$filter=statecode eq 0"),
            safeQuery("atos_feriasausencia", "?$select=atos_feriasausenciaid,_atos_usuario_value,atos_emailprofissional,atos_nomeprofissional,atos_tipoausencia,atos_datainicio,atos_datatermino,atos_observacao&$filter=statecode eq 0"),
            safeQuery("atos_feriado", "?$select=atos_data,atos_nome,_atos_projeto_value&$filter=statecode eq 0")
        ]);

        var rawUsers = results[0];
        var rawProjects = results[1];
        var rawAllocs = results[2];
        var rawVacs = results[3];
        var rawHolidays = results[4];

        var holSet = {};
        ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].forEach(function (mmdd) {
            holSet[String(refYear) + "-" + mmdd] = true;
        });
        rawHolidays.forEach(function (h) {
            if (!h || h._atos_projeto_value) return;
            var d = parseIsoDateLocal(h.atos_data);
            if (d) holSet[toIsoDateStr(d)] = true;
        });

        var monthDays = [];
        for (var dNum = 1; dNum <= daysInMonth; dNum++) {
            var calDate = new Date(refYear, refMonth - 1, dNum);
            var iso = toIsoDateStr(calDate);
            var dow = calDate.getDay();
            var weekSlot = dNum <= 7 ? 1 : (dNum <= 14 ? 2 : (dNum <= 21 ? 3 : (dNum <= 28 ? 4 : 5)));
            monthDays.push({
                dayNum: dNum,
                iso: iso,
                weekSlot: weekSlot,
                isBiz: dow >= 1 && dow <= 5 && !holSet[iso]
            });
        }

        var usersById = {};
        var usersByEmail = {};
        var activeUsers = [];
        rawUsers.forEach(function (u) {
            if (!u) return;
            var uId = cleanGuidCap(u.atos_usuariofitgapid);
            var rawAtivo = (u.atos_ativo === null || u.atos_ativo === undefined || u.atos_ativo === "") ? "Sim" : String(u.atos_ativo).trim();
            if (u.atos_ativo === false || rawAtivo.toLowerCase() === "não" || rawAtivo.toLowerCase() === "nao") return;
            var tier = String(u.atos_cargosigla || "").trim().toUpperCase();
            var roles = String(u.atos_perfisacesso || "ANALISTA").trim().toUpperCase();
            var hasCap = u.atos_capacidadebase !== null && u.atos_capacidadebase !== undefined && String(u.atos_capacidadebase).trim() !== "";
            var baseCapPct = hasCap
                ? Number(u.atos_capacidadebase)
                : ((tier === "SDM" || roles === "SDM" || tier === "ADMIN" || roles === "ADMIN") ? 0 : 100);
            if (!Number.isFinite(baseCapPct)) baseCapPct = 0;
            var mapped = {
                userId: uId,
                userName: String(u.atos_nomecompleto || "").trim() || "Profissional",
                userEmail: String(u.atos_email || "").trim().toLowerCase(),
                tier: tier,
                roles: roles,
                baseCapPct: baseCapPct
            };
            if (uId) usersById[uId] = mapped;
            if (mapped.userEmail) usersByEmail[mapped.userEmail] = mapped;
            activeUsers.push(mapped);
        });

        var capUsers = activeUsers
            .filter(function (u) { return u.baseCapPct > 0; })
            .sort(function (a, b) { return a.userName.localeCompare(b.userName, "pt-BR", { sensitivity: "base" }); });

        var goProjectsById = {};
        rawProjects.forEach(function (p) {
            if (!p) return;
            var pId = cleanGuidCap(p.atos_projetoid);
            if (!pId) return;
            var gov = safeJsonObj(p.atos_governancacomercial);
            var cfg = safeJsonObj(p.atos_detalhesproposta);
            var etapa = String(p.atos_etapacomercial || gov.Stage || gov.stage || "").trim();
            var statusExec = String(p.atos_statusexecucao || "").trim();
            if (etapa !== "Go" && (!statusExec || statusExec === "Não Iniciado")) return;
            var propCode = String(p.atos_codigoproposta || gov.ProposalCode || cfg.ProposalCode || cfg.code || "").trim() || "S/C";
            var wbsCode = String(p.atos_codigowbs || gov.WbsCode || gov.wbsCode || cfg.WbsCode || cfg.wbsCode || "").trim();
            goProjectsById[pId] = {
                projectId: pId,
                proposalCode: propCode,
                wbsCode: wbsCode,
                projectName: String(p.atos_nomedoprojeto || "").trim() || "(Sem nome)",
                clientName: String(p.atos_cliente || "").trim() || "-"
            };
        });

        var activeAllocs = [];
        rawAllocs.forEach(function (al) {
            if (!al) return;
            var projId = cleanGuidCap(al._atos_projeto_value);
            var gp = goProjectsById[projId];
            if (!gp) return;
            var uId = cleanGuidCap(al._atos_usuario_value);
            var uMatch = (uId && usersById[uId]) || null;
            var email = String(al.atos_emailprofissional || (uMatch && uMatch.userEmail) || "").trim().toLowerCase();
            if (!uMatch && email && usersByEmail[email]) uMatch = usersByEmail[email];
            var name = String(al.atos_nomeprofissional || (uMatch && uMatch.userName) || "Profissional").trim();
            var cargo = String(al.atos_cargosigla || (uMatch && uMatch.tier) || "").trim().toUpperCase();
            var role = String(al.atos_papelprojeto || "").trim() || "-";
            var sDate = parseIsoDateLocal(al.atos_datainicio) || monthStart;
            var eRaw = parseIsoDateLocal(al.atos_datatermino) || sDate;
            var eDate = eRaw < sDate ? sDate : eRaw;
            var pctRaw = (al.atos_percentualalocacao !== null && al.atos_percentualalocacao !== undefined && String(al.atos_percentualalocacao).trim() !== "")
                ? Number(al.atos_percentualalocacao)
                : 100;
            activeAllocs.push({
                projectId: projId,
                projectCode: gp.proposalCode,
                wbsCode: gp.wbsCode,
                projectName: gp.projectName,
                clientName: gp.clientName,
                userId: uId || (uMatch ? uMatch.userId : ""),
                userEmail: email,
                userName: name,
                cargoSigla: cargo,
                roleInProject: role,
                startIso: toIsoDateStr(sDate),
                endIso: toIsoDateStr(eDate),
                allocPct: Number.isFinite(pctRaw) ? pctRaw : 100
            });
        });

        var vacations = [];
        rawVacs.forEach(function (vc) {
            if (!vc) return;
            var uId = cleanGuidCap(vc._atos_usuario_value);
            var uMatch = (uId && usersById[uId]) || null;
            var email = String(vc.atos_emailprofissional || (uMatch && uMatch.userEmail) || "").trim().toLowerCase();
            if (!uMatch && email && usersByEmail[email]) uMatch = usersByEmail[email];
            var name = String(vc.atos_nomeprofissional || (uMatch && uMatch.userName) || "Profissional").trim();
            var absType = String(vc.atos_tipoausencia || "").trim() || "Férias";
            var sDate = parseIsoDateLocal(vc.atos_datainicio) || monthStart;
            var eRaw = parseIsoDateLocal(vc.atos_datatermino) || sDate;
            var eDate = eRaw < sDate ? sDate : eRaw;
            vacations.push({
                userId: uId || (uMatch ? uMatch.userId : ""),
                userEmail: email,
                userName: name,
                absenceType: absType,
                startIso: toIsoDateStr(sDate),
                endIso: toIsoDateStr(eDate),
                notes: String(vc.atos_observacao || "").trim()
            });
        });

        function matchesPerson(rec, emailNorm, userId) {
            if (emailNorm && rec.userEmail) return rec.userEmail === emailNorm;
            if (userId && rec.userId) return rec.userId === userId;
            return false;
        }

        // Sheet 1: Timesheet & WBS
        var sheet1Header = [
            "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "CARGO / NÍVEL", "CÓDIGO WBS",
            "CÓDIGO PROJETO", "PROJETO", "CLIENTE", "PAPEL NO PROJETO",
            "INÍCIO NO MÊS", "TÉRMINO NO MÊS", "% DEDICAÇÃO", "DIAS ÚTEIS LÍQUIDOS", "HORAS PLANEJADAS NO MÊS"
        ];
        var sheet1Items = [];
        var overlappingAllocs = activeAllocs.filter(function (al) {
            return al.startIso <= monthEndIso && al.endIso >= monthStartIso;
        });

        overlappingAllocs.forEach(function (al) {
            var effStartIso = al.startIso > monthStartIso ? al.startIso : monthStartIso;
            var effEndIso = al.endIso < monthEndIso ? al.endIso : monthEndIso;
            var empVacs = vacations.filter(function (v) { return matchesPerson(v, al.userEmail, al.userId); });
            var netBizDays = 0;
            monthDays.forEach(function (md) {
                if (!md.isBiz || md.iso < effStartIso || md.iso > effEndIso) return;
                var hasVac = empVacs.some(function (v) { return md.iso >= v.startIso && md.iso <= v.endIso; });
                if (!hasVac) netBizDays++;
            });
            var plannedMonthHrs = Number((netBizDays * 8 * (al.allocPct / 100)).toFixed(1));
            sheet1Items.push({
                sortName: al.userName,
                sortStartIso: effStartIso,
                cells: [
                    competencia,
                    al.userName,
                    al.userEmail || "-",
                    al.cargoSigla || "-",
                    al.wbsCode || "Pendente WBS",
                    al.projectCode || "S/C",
                    al.projectName,
                    al.clientName || "-",
                    al.roleInProject || "-",
                    fmtIsoDatePtBr(effStartIso),
                    fmtIsoDatePtBr(effEndIso),
                    { v: Number(al.allocPct), s: 3 },
                    { v: netBizDays, s: 3 },
                    { v: plannedMonthHrs, s: 2 }
                ]
            });
        });

        // Sheet 2: Resumo Mensal Capacity (+ Bench rows on Sheet 1 for active professionals with 0 Go allocations in month)
        var sheet2Rows = [[
            "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "CARGO", "CAP. BASE (%)",
            "DIAS ÚTEIS MÊS", "DIAS FÉRIAS/AUSÊNCIA", "DISP. LÍQUIDA (h)", "HORAS ALOCADAS (h)",
            "SALDO LIVRE / BENCH (h)", "% OCUPAÇÃO", "STATUS",
            "SEM 1 (%)", "SEM 2 (%)", "SEM 3 (%)", "SEM 4 (%)", "SEM 5 (%)",
            "PROJETOS & WBS ATIVOS", "LIBERAÇÃO"
        ]];

        capUsers.forEach(function (u) {
            var uVacs = vacations.filter(function (v) { return matchesPerson(v, u.userEmail, u.userId); });
            var uAllocs = overlappingAllocs.filter(function (al) { return matchesPerson(al, u.userEmail, u.userId); });
            var baseFrac = u.baseCapPct / 100;

            var grossBizD = 0;
            var vacBizD = 0;
            var allocHrsSum = 0;
            var hasConflict = false;
            var wNet = [0, 0, 0, 0, 0, 0];
            var wAlloc = [0, 0, 0, 0, 0, 0];

            monthDays.forEach(function (md) {
                if (!md.isBiz) return;
                grossBizD++;
                var hasVac = uVacs.some(function (v) { return md.iso >= v.startIso && md.iso <= v.endIso; });
                if (hasVac) {
                    vacBizD++;
                    return;
                }
                var dayPctSum = uAllocs.reduce(function (acc, al) {
                    return (md.iso >= al.startIso && md.iso <= al.endIso) ? (acc + al.allocPct) : acc;
                }, 0);
                var netDayH = 8 * baseFrac;
                var allocDayH = 8 * (dayPctSum / 100);
                if (allocDayH > 8.01) hasConflict = true;
                allocHrsSum += allocDayH;
                wNet[md.weekSlot] += netDayH;
                wAlloc[md.weekSlot] += allocDayH;
            });

            var empNetBizDays = Math.max(0, grossBizD - vacBizD);
            var netAvailH = Number((empNetBizDays * 8 * baseFrac).toFixed(1));
            var allocHrsTot = Number(allocHrsSum.toFixed(1));
            var freeH = Number(Math.max(0, netAvailH - allocHrsTot).toFixed(1));
            var utilPct = netAvailH > 0 ? Math.round((allocHrsTot / netAvailH) * 100) : (allocHrsTot > 0 ? 999 : 0);
            var statusLbl = (utilPct > 100 || hasConflict)
                ? "Sobrecarga"
                : (utilPct >= 70 ? "Saudável" : (utilPct > 0 ? "Parcial" : "Disponível"));

            function weekPct(slot) {
                return wNet[slot] > 0 ? Math.round((wAlloc[slot] / wNet[slot]) * 100) : (wAlloc[slot] > 0 ? 999 : 0);
            }

            var projSummary = uAllocs.length
                ? uAllocs.map(function (al) {
                    return al.projectCode + (al.wbsCode ? " [WBS: " + al.wbsCode + "]" : "") + " (" + Math.round(al.allocPct) + "%)";
                }).join(", ")
                : "-";

            var releaseLbl = "Livre";
            if (uAllocs.length > 0) {
                var maxEndIso = uAllocs.reduce(function (mx, al) { return al.endIso > mx ? al.endIso : mx; }, uAllocs[0].endIso);
                releaseLbl = fmtIsoDatePtBr(maxEndIso);
            }

            if (uAllocs.length === 0) {
                sheet1Items.push({
                    sortName: u.userName,
                    sortStartIso: monthStartIso,
                    cells: [
                        competencia,
                        u.userName,
                        u.userEmail || "-",
                        u.tier || "-",
                        "SEM ALOCAÇÃO NO MÊS",
                        "-",
                        "Disponível / Atividades Internas",
                        "-",
                        "-",
                        fmtIsoDatePtBr(monthStartIso),
                        fmtIsoDatePtBr(monthEndIso),
                        { v: 0, s: 3 },
                        { v: empNetBizDays, s: 3 },
                        { v: 0, s: 2 }
                    ]
                });
            }

            sheet2Rows.push([
                competencia,
                u.userName,
                u.userEmail || "-",
                u.tier || "-",
                { v: u.baseCapPct, s: 3 },
                { v: grossBizD, s: 3 },
                { v: vacBizD, s: 3 },
                { v: netAvailH, s: 2 },
                { v: allocHrsTot, s: 2 },
                { v: freeH, s: 2 },
                { v: utilPct, s: 3 },
                statusLbl,
                { v: weekPct(1), s: 3 },
                { v: weekPct(2), s: 3 },
                { v: weekPct(3), s: 3 },
                { v: weekPct(4), s: 3 },
                { v: weekPct(5), s: 3 },
                projSummary,
                releaseLbl
            ]);
        });

        sheet1Items.sort(function (a, b) {
            var cmp = a.sortName.localeCompare(b.sortName, "pt-BR", { sensitivity: "base" });
            if (cmp !== 0) return cmp;
            return a.sortStartIso < b.sortStartIso ? -1 : (a.sortStartIso > b.sortStartIso ? 1 : 0);
        });
        var sheet1Rows = [sheet1Header].concat(sheet1Items.map(function (it) { return it.cells; }));

        // Sheet 3: Férias & Ausências
        var sheet3Header = [
            "COMPETÊNCIA", "PROFISSIONAL", "E-MAIL", "TIPO DE AUSÊNCIA",
            "INÍCIO", "TÉRMINO", "DIAS ÚTEIS NO MÊS", "OBSERVAÇÃO"
        ];
        var overlappingVacs = vacations
            .filter(function (v) { return v.startIso <= monthEndIso && v.endIso >= monthStartIso; })
            .sort(function (a, b) {
                var cmp = a.userName.localeCompare(b.userName, "pt-BR", { sensitivity: "base" });
                if (cmp !== 0) return cmp;
                return a.startIso < b.startIso ? -1 : (a.startIso > b.startIso ? 1 : 0);
            });

        var sheet3Rows = [sheet3Header];
        overlappingVacs.forEach(function (v) {
            var vacBizInMonth = 0;
            monthDays.forEach(function (md) {
                if (md.isBiz && md.iso >= v.startIso && md.iso <= v.endIso) vacBizInMonth++;
            });
            sheet3Rows.push([
                competencia,
                v.userName,
                v.userEmail || "-",
                v.absenceType,
                fmtIsoDatePtBr(v.startIso),
                fmtIsoDatePtBr(v.endIso),
                { v: vacBizInMonth, s: 3 },
                v.notes || "-"
            ]);
        });

        var capContentTypesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
            '</Types>';

        var capRootRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>';

        var capWorkbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets>' +
            '<sheet name="Timesheet &amp; WBS" sheetId="1" r:id="rId1"/>' +
            '<sheet name="Resumo Mensal Capacity" sheetId="2" r:id="rId2"/>' +
            '<sheet name="Férias &amp; Ausências" sheetId="3" r:id="rId3"/>' +
            '</sheets></workbook>';

        var capWbRelsXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
            '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>' +
            '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
            '</Relationships>';

        var capStylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<numFmts count="1">' +
            '<numFmt numFmtId="164" formatCode="#,##0.0"/>' +
            '</numFmts>' +
            '<fonts count="2">' +
            '<font><sz val="10"/><color rgb="FF16121F"/><name val="Segoe UI"/></font>' +
            '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Segoe UI"/></font>' +
            '</fonts>' +
            '<fills count="3">' +
            '<fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF25084A"/></patternFill></fill>' +
            '</fills>' +
            '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            '<cellXfs count="4">' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
            '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
            '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
            '</cellXfs></styleSheet>';

        var capEntries = [
            await makeZipEntryFromBytes("[Content_Types].xml", capContentTypesXml, true),
            await makeZipEntryFromBytes("_rels/.rels", capRootRelsXml, true),
            await makeZipEntryFromBytes("xl/workbook.xml", capWorkbookXml, true),
            await makeZipEntryFromBytes("xl/_rels/workbook.xml.rels", capWbRelsXml, true),
            await makeZipEntryFromBytes("xl/styles.xml", capStylesXml, true),
            await makeZipEntryFromBytes("xl/worksheets/sheet1.xml", buildWorksheetXml(sheet1Rows, [14, 28, 30, 14, 22, 18, 34, 24, 24, 15, 15, 14, 18, 24]), true),
            await makeZipEntryFromBytes("xl/worksheets/sheet2.xml", buildWorksheetXml(sheet2Rows, [14, 28, 30, 12, 14, 15, 20, 18, 18, 22, 14, 14, 12, 12, 12, 12, 12, 42, 14]), true),
            await makeZipEntryFromBytes("xl/worksheets/sheet3.xml", buildWorksheetXml(sheet3Rows, [14, 28, 30, 20, 15, 15, 18, 36]), true)
        ];

        return writeZipPackage(capEntries);
    }

    return {
        renderDetailedGanttPng: renderDetailedGanttPng,
        renderMacroSchedulePng: renderMacroSchedulePng,
        buildScheduleItemsForDoc: buildScheduleItemsForDoc,
        createTechnicalDocxBytes: createTechnicalDocxBytes,
        createCommercialDocxBytes: createCommercialDocxBytes,
        createEstimationXlsxBytes: createEstimationXlsxBytes,
        createMonthlyCapacityXlsxBytes: createMonthlyCapacityXlsxBytes,
        bytesToBase64: bytesToBase64
    };
}());
