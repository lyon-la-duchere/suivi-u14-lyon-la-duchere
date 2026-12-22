// Fabrication d'un fichier Excel (.xlsx) sans bibliothèque externe : une feuille par tableau.
// Utilisé par la « Sauvegarde complète » (secure-app.js) et vérifié par tests/calculs.html.
(function () {
  const encoder = new TextEncoder();

  // CRC-32 (exigé par le format ZIP sur lequel repose .xlsx).
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let index = 0; index < bytes.length; index += 1) crc = CRC_TABLE[(crc ^ bytes[index]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // Archive ZIP « stockée » (sans compression) : simple et lisible par Excel, LibreOffice et Google Sheets.
  function zip(files) {
    const chunks = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    for (const file of files) {
      const name = encoder.encode(file.name);
      const data = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true);
      local.setUint16(10, dosTime, true);
      local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      local.setUint16(28, 0, true);
      chunks.push(new Uint8Array(local.buffer), name, data);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0x0800, true);
      entry.setUint16(10, 0, true);
      entry.setUint16(12, dosTime, true);
      entry.setUint16(14, dosDate, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, data.length, true);
      entry.setUint32(24, data.length, true);
      entry.setUint16(28, name.length, true);
      entry.setUint32(42, offset, true);
      central.push(new Uint8Array(entry.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const centralSize = central.reduce((sum, part) => sum + part.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
    const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let position = 0;
    parts.forEach((part) => { output.set(part, position); position += part.length; });
    return output;
  }

  const xml = (value) => String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const column = (index) => {
    let name = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  };
  const sheetName = (name, used) => {
    let base = String(name || 'Feuille').replace(/[[\]:*?/\\]/g, ' ').slice(0, 31).trim() || 'Feuille';
    let candidate = base;
    for (let n = 2; used.has(candidate.toLowerCase()); n += 1) candidate = `${base.slice(0, 28)} ${n}`;
    used.add(candidate.toLowerCase());
    return candidate;
  };
  // Valeur de cellule : nombres en nombres, objets en texte JSON, le reste en texte.
  function cell(value, ref, header) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"${header ? ' s="1"' : ''}><v>${value}</v></c>`;
    if (typeof value === 'boolean') return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return `<c r="${ref}" t="inlineStr"${header ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(text.slice(0, 32000))}</t></is></c>`;
  }
  function sheetXml(headers, rows) {
    const lines = [headers, ...rows].map((values, rowIndex) => `<row r="${rowIndex + 1}">${values.map((value, columnIndex) => cell(value, `${column(columnIndex)}${rowIndex + 1}`, rowIndex === 0)).join('')}</row>`);
    const widths = headers.map((header, index) => {
      const longest = Math.max(String(header).length, ...rows.slice(0, 200).map((row) => String(row[index] ?? '').length));
      return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(60, Math.max(10, longest + 2))}" customWidth="1"/>`;
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths ? `<cols>${widths}</cols>` : ''}<sheetData>${lines.join('')}</sheetData></worksheet>`;
  }

  // sheets : [{ name, headers: [...], rows: [[...], ...] }] → contenu binaire .xlsx (Uint8Array).
  function buildXlsx(sheets) {
    const used = new Set();
    const named = sheets.map((sheet) => ({ ...sheet, name: sheetName(sheet.name, used) }));
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${named.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${named.map((sheet, index) => `<sheet name="${xml(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${named.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('')}<Relationship Id="rId${named.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>' },
      ...named.map((sheet, index) => ({ name: `xl/worksheets/sheet${index + 1}.xml`, data: sheetXml(sheet.headers, sheet.rows) })),
    ];
    return zip(files);
  }

  // Tableau d'objets → feuille (colonnes = clés, dans l'ordre d'apparition).
  function sheetFromObjects(name, objects, preferred = []) {
    const keys = [...new Set([...preferred, ...objects.flatMap((object) => Object.keys(object || {}))])];
    return { name, headers: keys, rows: objects.map((object) => keys.map((key) => object?.[key])) };
  }

  // ——— Lecture d'un fichier Excel (.xlsx) : première feuille → lignes de cellules ———
  // Le ZIP est lu par son répertoire central ; les fichiers compressés sont décompressés par le navigateur.
  async function unzipEntry(bytes, wanted) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let k = bytes.length - 22; k >= Math.max(0, bytes.length - 65557); k -= 1) {
      if (view.getUint32(k, true) === 0x06054b50) { end = k; break; }
    }
    if (end < 0) throw new Error('zip');
    const count = view.getUint16(end + 10, true);
    let offset = view.getUint32(end + 16, true);
    const decoder = new TextDecoder();
    for (let n = 0; n < count; n += 1) {
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('zip');
      const method = view.getUint16(offset + 10, true);
      const size = view.getUint32(offset + 20, true);
      const nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const local = view.getUint32(offset + 42, true);
      const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
      offset += 46 + nameLength + extraLength + commentLength;
      if (name !== wanted) continue;
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return decoder.decode(data);
      if (method !== 8) throw new Error('zip');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).text();
    }
    return null;
  }
  const xmlText = (node) => (node ? node.textContent : '');
  const columnIndex = (ref) => {
    const letters = /^[A-Z]+/.exec(ref || '')?.[0] || 'A';
    return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  };
  async function readXlsx(buffer) {
    const bytes = new Uint8Array(buffer);
    const parser = new DOMParser();
    const parse = (text) => parser.parseFromString(text, 'application/xml');
    const sharedXml = await unzipEntry(bytes, 'xl/sharedStrings.xml');
    const shared = sharedXml ? [...parse(sharedXml).getElementsByTagName('si')].map((item) => [...item.getElementsByTagName('t')].map(xmlText).join('')) : [];
    // Première feuille du classeur (ordre du classeur, pas forcément sheet1.xml).
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const workbookXml = await unzipEntry(bytes, 'xl/workbook.xml');
    const relsXml = await unzipEntry(bytes, 'xl/_rels/workbook.xml.rels');
    if (workbookXml && relsXml) {
      const first = parse(workbookXml).getElementsByTagName('sheet')[0];
      const relId = first?.getAttribute('r:id') || first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const rel = [...parse(relsXml).getElementsByTagName('Relationship')].find((item) => item.getAttribute('Id') === relId);
      if (rel) {
        const target = rel.getAttribute('Target');
        sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
      }
    }
    const sheetXml = await unzipEntry(bytes, sheetPath);
    if (!sheetXml) throw new Error('sheet');
    return [...parse(sheetXml).getElementsByTagName('row')].map((row) => {
      const cells = [];
      [...row.getElementsByTagName('c')].forEach((cell) => {
        const type = cell.getAttribute('t');
        const raw = xmlText(cell.getElementsByTagName('v')[0]);
        let value;
        if (type === 's') value = shared[Number(raw)] ?? '';
        else if (type === 'inlineStr') value = [...cell.getElementsByTagName('t')].map(xmlText).join('');
        else if (type === 'str' || type === 'e') value = raw;
        else if (type === 'b') value = raw === '1' ? 1 : 0;
        else value = raw === '' ? null : Number(raw);
        cells[columnIndex(cell.getAttribute('r'))] = value;
      });
      return Array.from(cells, (value) => (value === undefined ? null : value));
    });
  }

  window.SuiviExcel = { zip, xml, buildXlsx, sheetFromObjects, crc32, column, readXlsx };
})();
