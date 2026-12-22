// Export de la fiche de séance en PDF et en Excel, à la présentation de la fiche du club. Chargé à la demande.
// Fiche reçue : { title, head: [[libellé, cellule] × 6], gear: [[libellé, cellule, icône jpeg]], logo, blocks: [...] }
// Cellule de texte : { text, runs: [[longueur, { b, i, u, s, c }]], bold } ; la mise en forme est la même dans les deux formats.
(function () {
  const widths = (text) => text.trim().split(/\s+/).map(Number);
  // Largeurs des polices standard Helvetica (codes 32 à 126) : le PDF ne dépend pas des polices du téléphone.
  const REGULAR = widths('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584');
  const BOLD = widths('278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584');
  const EXTRA = { '’': 222, '‘': 222, '“': 333, '”': 333, '–': 556, '—': 1000, '•': 350, '…': 1000, '×': 584, '°': 400, 'œ': 944, 'Œ': 1000, 'æ': 889, 'Æ': 1000, '«': 556, '»': 556, '±': 584, '½': 834, '¼': 834, '¾': 834, '€': 556, '²': 333, '³': 333, '·': 278, ' ': 278, '÷': 584 };
  const HIGH = { '€': 128, '…': 133, 'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, 'œ': 156 };
  const SWAP = { '→': '->', '←': '<-', '↔': '<->', '≥': '>=', '≤': '<=', '≈': '~', '−': '-', '′': "'", '″': '"', '‑': '-', '\u202f': ' ', '\u2009': ' ', '\t': '  ', '✓': 'v' };
  // Caractères absents des polices PDF standard : remplacés par un équivalent, sinon retirés.
  const known = (char) => (char >= ' ' && char <= '~') || HIGH[char] || (char >= '\u00a0' && char <= '\u00ff');
  const charWidth = (char, bold) => {
    const table = bold ? BOLD : REGULAR;
    if (EXTRA[char]) return EXTRA[char];
    const base = char.normalize('NFD')[0].charCodeAt(0);
    return table[base - 32] || 556;
  };
  const textWidth = (text, size, bold) => [...text].reduce((sum, char) => sum + charWidth(char, bold), 0) * size / 1000;

  // Découpe une cellule en morceaux [texte, style], prête à être mesurée.
  function pieces(cell) {
    const out = [];
    let at = 0;
    const push = (text, style) => { if (text) out.push([text, { ...style, b: style.b === undefined ? !!cell.bold : !!style.b }]); };
    (cell.runs || []).forEach(([length, style]) => { push(cell.text.slice(at, at + length), style || {}); at += length; });
    push(cell.text.slice(at), {});
    return out;
  }
  // Mise en lignes : [[{ text, style, size, width }], …] pour une largeur donnée.
  function layout(cell, width, base) {
    const lines = [[]];
    let used = 0;
    const add = (text, style, size) => {
      const wide = textWidth(text, size, style.b);
      const last = lines.at(-1).at(-1);
      if (last && last.style === style) { last.text += text; last.width += wide; } else lines.at(-1).push({ text, style, size, width: wide });
      used += wide;
    };
    pieces(cell).forEach(([raw, style]) => {
      const size = base * ((style.s || 13) / 13);
      const text = [...raw].map((char) => (char === '\n' || known(char) ? char : SWAP[char] ?? (known(char.normalize('NFD')[0]) ? char.normalize('NFD')[0] : ''))).join('');
      text.split(/(\n| +)/).forEach((token) => {
        if (!token) return;
        if (token === '\n') { lines.push([]); lines.at(-2).size = size; used = 0; return; }
        const wide = textWidth(token, size, style.b);
        if (used + wide > width && used > 0) { lines.push([]); used = 0; if (/^ +$/.test(token)) return; }
        if (wide <= width) { add(token, style, size); return; }
        [...token].forEach((char) => { if (used + textWidth(char, size, style.b) > width && used > 0) { lines.push([]); used = 0; } add(char, style, size); });
      });
    });
    return lines.map((line) => { const size = Math.max(...line.map((part) => part.size), line.length ? 0 : line.size || base); return { parts: line, size, height: size * 1.25, width: line.reduce((sum, part) => sum + part.width, 0) }; });
  }
  const heightOf = (lines) => lines.reduce((sum, line) => sum + line.height, 0);

  // ——— PDF ———
  const bytesOf = (data) => { const text = atob(data.split(',')[1]); return Uint8Array.from(text, (char) => char.charCodeAt(0)); };
  function pdfFile(pages, images, title, size = [595, 842]) {
    const encoder = new TextEncoder();
    const objects = [];
    const add = (head, stream) => { objects.push([head, stream]); return objects.length; };
    const catalog = add('');
    const tree = add('');
    const fonts = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique'].map((name) => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
    const pictures = images.map((image) => add(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>`, image.bytes));
    const kids = pages.map((content) => {
      const bytes = encoder.encode(content);
      const stream = add(`<< /Length ${bytes.length} >>`, bytes);
      return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${size.join(' ')}] /Contents ${stream} 0 R /Resources << /Font << ${fonts.map((id, index) => `/F${index} ${id} 0 R`).join(' ')} >> /XObject << ${pictures.map((id, index) => `/I${index} ${id} 0 R`).join(' ')} >> >> >>`);
    });
    objects[catalog - 1][0] = `<< /Type /Catalog /Pages ${tree} 0 R /Lang (fr-FR) >>`;
    objects[tree - 1][0] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] >>`;
    const info = add(`<< /Title <FEFF${[...title].map((char) => char.charCodeAt(0).toString(16).padStart(4, '0')).join('')}> /Producer (Suivi U14) >>`);
    const chunks = [];
    let length = 0;
    const write = (data) => { const bytes = typeof data === 'string' ? encoder.encode(data) : data; chunks.push(bytes); length += bytes.length; };
    write('%PDF-1.4\n');
    const offsets = objects.map(([head, stream], index) => {
      const at = length;
      write(`${index + 1} 0 obj\n${head}\n`);
      if (stream) { write('stream\n'); write(stream); write('\nendstream\n'); }
      write('endobj\n');
      return at;
    });
    const start = length;
    write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${start}\n%%EOF`);
    const out = new Uint8Array(length);
    let at = 0;
    chunks.forEach((chunk) => { out.set(chunk, at); at += chunk.length; });
    return out;
  }

  // Une image seule sur une page A4 couchée.
  function imagePdf(image, title) {
    const scale = Math.min(842 / image.width, 595 / image.height);
    const [w, h] = [image.width * scale, image.height * scale].map((value) => Math.round(value * 100) / 100);
    return pdfFile([`q ${w} 0 0 ${h} ${((842 - w) / 2).toFixed(2)} ${((595 - h) / 2).toFixed(2)} cm /I0 Do Q`], [{ ...image, bytes: bytesOf(image.data) }], title, [842, 595]);
  }

  function buildPdf(fiche) {
    const pages = [];
    const images = [];
    const n = (value) => String(Math.round(value * 100) / 100);
    const rgb = (color) => [1, 3, 5].map((at) => n(parseInt(color.slice(at, at + 2), 16) / 255)).join(' ');
    const M = 20;
    const FULL = 595 - 2 * M;
    const BOTTOM = 842 - M;
    let y = M;
    const out = (code) => { pages[pages.length - 1] += `${code}\n`; };
    const newPage = () => { pages.push('0.4 w\n'); y = M; };
    const box = (x, top, w, h, fill) => out(`${fill ? `${rgb(fill)} rg ` : ''}0.35 G ${n(x)} ${n(842 - top - h)} ${n(w)} ${n(h)} re ${fill ? 'B' : 'S'}`);
    const encode = (text) => [...text].map((char) => { const code = HIGH[char] || char.charCodeAt(0); return code > 126 || char === '(' || char === ')' || char === '\\' ? `\\${code.toString(8).padStart(3, '0')}` : char; }).join('');
    const lineAt = (line, x, top) => {
      line.parts.forEach((part) => {
        const color = part.style.c || '#1d2c26';
        const base = 842 - top - line.size;
        out(`BT /F${(part.style.b ? 1 : 0) + (part.style.i ? 2 : 0)} ${n(part.size)} Tf ${rgb(color)} rg ${n(x)} ${n(base)} Td (${encode(part.text)}) Tj ET`);
        if (part.style.u) out(`${rgb(color)} RG ${n(part.size / 16)} w ${n(x)} ${n(base - part.size * 0.12)} m ${n(x + part.width)} ${n(base - part.size * 0.12)} l S 0.4 w`);
        x += part.width;
      });
    };
    // Texte centré dans une case : réduit s'il ne tient pas.
    function centered(cell, x, top, w, h, base) {
      let size = base;
      let lines = layout(cell, w - 4, size);
      while (heightOf(lines) > h - 1 && size > 3.5) { size *= 0.92; lines = layout(cell, w - 4, size); }
      let at = top + (h - heightOf(lines)) / 2;
      lines.forEach((line) => { lineAt(line, x + Math.max(2, (w - line.width) / 2), at); at += line.height; });
    }
    const heading = (text, x, top, w, h, size = 7) => { box(x, top, w, h, '#f2f2f2'); centered({ text, runs: [[text.length, { b: 1, i: 1 }]] }, x, top, w, h, size); };
    function picture(image, x, top, w, h) {
      if (!image) return;
      let index = images.indexOf(image);
      if (index < 0) { image.bytes = bytesOf(image.data); index = images.push(image) - 1; }
      const scale = Math.min(w / image.width, h / image.height);
      const [iw, ih] = [image.width * scale, image.height * scale];
      out(`q ${n(iw)} 0 0 ${n(ih)} ${n(x + (w - iw) / 2)} ${n(842 - top - (h + ih) / 2)} cm /I${index} Do Q`);
    }
    newPage();
    // En-tête : logo, puis trois lignes de deux cases.
    const [LOGO, ROW] = [52, 20];
    box(M, y, LOGO, ROW * 3);
    picture(fiche.logo, M + 3, y + 3, LOGO - 6, ROW * 3 - 6);
    const rest = FULL - LOGO;
    [0, 1, 2].forEach((row) => [0, 1].forEach((side) => {
      const [label, cell] = fiche.head[row * 2 + side];
      const x = M + LOGO + (side ? rest * 0.4 : 0);
      const width = rest * (side ? 0.6 : 0.4);
      const name = side ? 82 : 72;
      heading(label, x, y + row * ROW, name, ROW, 7.5);
      box(x + name, y + row * ROW, width - name, ROW);
      centered({ ...cell, bold: true }, x + name, y + row * ROW, width - name, ROW, 8.5);
    }));
    y += ROW * 3 + 6;
    const step = FULL / fiche.gear.length;
    fiche.gear.forEach(([label, cell, image], index) => {
      const x = M + index * step;
      box(x, y, step, 36);
      picture(image, x + 3, y + 2, step - 6, 13);
      centered({ text: label }, x, y + 15, step, 10, 6);
      if (cell) centered(cell, x, y + 25, step, 11, 7.5);
    });
    y += 42;

    const [ORG, HEAD, PAD] = [13, 12, 3];
    const COLS = [(FULL - ORG) * 0.29, (FULL - ORG) * 0.29, (FULL - ORG) * 0.42];
    const PAGE = BOTTOM - M;
    const MIN = 150;
    fiche.blocks.forEach((block) => {
      let base = 7.6;
      let columns;
      let height;
      const measure = () => {
        columns = [block.left, block.right].map((areas, index) => areas.map((area) => {
          const lines = area.cells.flatMap((cell) => (cell.text ? layout(cell, COLS[index] - 2 * PAD, base) : []));
          return { ...area, lines, height: Math.max(base * 1.25, heightOf(lines)) + 2 * PAD + HEAD };
        }));
        height = Math.max(MIN, ...columns.map((areas) => areas.reduce((sum, area) => sum + area.height, 0)));
      };
      measure();
      while (height > PAGE && base > 3) { base *= 0.94; measure(); }
      if (y + height > BOTTOM + 0.5) newPage();
      box(M, y, ORG, height, '#d8d8d8');
      const side = block.linked ? 'ENCHAÎNER' : 'ORGANISATION';
      out(`0.11 0.17 0.15 rg BT /F1 7 Tf 0 1 -1 0 ${n(M + ORG / 2 + 2.5)} ${n(842 - y - height / 2 - textWidth(side, 7, true) / 2)} Tm (${encode(side)}) Tj ET`);
      columns.forEach((areas, index) => {
        const x = M + ORG + (index ? COLS[0] : 0);
        const spare = height - areas.reduce((sum, area) => sum + area.height, 0);
        let top = y;
        areas.forEach((area) => {
          const h = area.height + (area.grow ? spare : 0);
          heading(area.label, x, top, COLS[index], HEAD);
          box(x, top + HEAD, COLS[index], h - HEAD);
          let at = top + HEAD + PAD;
          area.lines.forEach((line) => { lineAt(line, x + PAD, at); at += line.height; });
          top += h;
        });
      });
      const x = M + ORG + COLS[0] + COLS[1];
      const shares = [0.25, 0.2, 0.31, 0.24];
      let left = x;
      block.smalls.forEach(([label, cell], index) => {
        const w = COLS[2] * shares[index];
        heading(label, left, y, w, HEAD, 6.5);
        box(left, y + HEAD, w, 17);
        centered(cell, left, y + HEAD, w, 17, 7.5);
        left += w;
      });
      box(x, y + HEAD + 17, COLS[2], height - HEAD - 17, '#c4d79b');
      picture(block.image, x + 3, y + HEAD + 20, COLS[2] - 6, height - HEAD - 23);
      y += height + 3;
      // Compléments : dose, groupes, relevé des tests.
      block.extras.forEach((extra) => {
        const rows = extra.rows || [[extra.text]];
        const wide = FULL / rows[0].length;
        rows.forEach((row, index) => {
          const cells = row.map((text) => layout({ text, bold: extra.rows && !index }, wide - 6, 7.4));
          const h = Math.max(...cells.map(heightOf)) + (extra.rows ? 5 : 1);
          if (y + h > BOTTOM) newPage();
          cells.forEach((lines, column) => {
            if (extra.rows) box(M + column * wide, y, wide, h, index ? undefined : '#f2f2f2');
            let at = y + (extra.rows ? 2 : 0);
            lines.forEach((line) => { lineAt(line, M + column * wide + 3, at); at += line.height; });
          });
          y += h;
        });
        y += 3;
      });
      y += 4;
    });
    return pdfFile(pages, images, fiche.title);
  }

  // ——— Excel ———
  // Même grille que la fiche vierge du club : colonnes A à BA, blocs de 17 lignes.
  function buildExcel(fiche) {
    const { zip, xml, column } = window.SuiviExcel;
    const clean = (text) => xml(String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''));
    const fonts = ['<font><sz val="12"/><name val="Calibri"/><family val="2"/></font>'];
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>', `<border>${['left', 'right', 'top', 'bottom'].map((side) => `<${side} style="thin"><color rgb="FF595959"/></${side}>`).join('')}<diagonal/></border>`];
    const styles = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    const index = (list, value) => { const at = list.indexOf(value); return at >= 0 ? at : list.push(value) - 1; };
    const fontXml = (style, base) => `${style.b ? '<b/>' : ''}${style.i ? '<i/>' : ''}${style.u ? '<u/>' : ''}<sz val="${Math.round(base * ((style.s || 13) / 13) * 2) / 2}"/><color rgb="FF${(style.c || '#000000').slice(1).toUpperCase()}"/>`;
    const styleOf = ({ font = {}, size = 12, fill = '', border = true, h = 'center', v = 'center', turn = 0 }) => {
      const f = index(fonts, `<font>${fontXml(font, size)}<name val="Calibri"/><family val="2"/></font>`);
      const g = fill ? index(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
      return index(styles, `<xf numFmtId="0" fontId="${f}" fillId="${g}" borderId="${border ? 1 : 0}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${h}" vertical="${v}" wrapText="1"${turn ? ` textRotation="${turn}"` : ''}/></xf>`);
    };
    const rows = new Map();
    const heights = new Map();
    const merges = [];
    const anchors = [];
    const media = [];
    const col = (name) => [...name].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0);
    const put = (from, top, to, bottom, content, style) => {
      const [c1, c2] = [typeof from === 'number' ? from : col(from), typeof to === 'number' ? to : col(to)];
      const id = styleOf(style);
      for (let r = top; r <= bottom; r += 1) {
        if (!rows.has(r)) rows.set(r, new Map());
        for (let c = c1; c <= c2; c += 1) rows.get(r).set(c, { id, content: r === top && c === c1 ? content : '' });
      }
      if (c1 !== c2 || top !== bottom) merges.push(`${column(c1 - 1)}${top}:${column(c2 - 1)}${bottom}`);
    };
    const plain = (text) => (text === '' || text == null ? '' : /^\d{1,6}$/.test(text) ? `<v>${Number(text)}</v>` : `<is><t xml:space="preserve">${clean(text)}</t></is>`);
    const rich = (cells, base) => {
      const filled = cells.filter((cell) => cell.text);
      if (!filled.length) return '';
      if (filled.length === 1 && !filled[0].bold && !(filled[0].runs || []).length) return plain(filled[0].text);
      return `<is>${filled.flatMap((cell, at) => pieces(at < filled.length - 1 ? { ...cell, text: `${cell.text}\n` } : cell)).map(([text, style]) => `<r><rPr>${fontXml(style, base)}<rFont val="Calibri"/><family val="2"/></rPr><t xml:space="preserve">${clean(text)}</t></r>`).join('')}</is>`;
    };
    // Une petite case a un seul style : le nombre reste un nombre dans Excel.
    const small = (cell, extra = {}) => { const style = (cell.runs || [])[0]?.[1] || {}; return [plain(cell.text), { font: { ...style, b: style.b === undefined ? !!cell.bold : !!style.b }, ...extra }]; };
    const PX = (c) => (c === 1 ? 38 : 24);
    const spanPt = (from, to) => { let sum = 0; for (let c = col(from); c <= col(to); c += 1) sum += PX(c); return sum * 0.75; };
    const rowPx = (r) => ((heights.get(r) || 15) * 4) / 3;
    const place = (image, from, top, to, bottom) => {
      if (!image) return;
      let width = 0;
      for (let c = col(from); c <= col(to); c += 1) width += PX(c);
      let height = 0;
      for (let r = top; r <= bottom; r += 1) height += rowPx(r);
      const scale = Math.min((width - 6) / image.width, (height - 6) / image.height);
      const [w, h] = [image.width * scale, image.height * scale];
      let [dx, dy, c, r] = [(width - w) / 2, (height - h) / 2, col(from), top];
      while (dx >= PX(c)) { dx -= PX(c); c += 1; }
      while (dy >= rowPx(r)) { dy -= rowPx(r); r += 1; }
      let at = media.indexOf(image);
      if (at < 0) at = media.push(image) - 1;
      const emu = (value) => Math.round(value * 9525);
      anchors.push(`<xdr:oneCellAnchor><xdr:from><xdr:col>${c - 1}</xdr:col><xdr:colOff>${emu(dx)}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${emu(dy)}</xdr:rowOff></xdr:from><xdr:ext cx="${emu(w)}" cy="${emu(h)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${anchors.length + 2}" name="Image ${anchors.length + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${at + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
    };
    const title = (extra = {}) => ({ font: { b: 1, i: 1 }, fill: 'F2F2F2', ...extra });

    [[1, 23.25], [2, 23.25], [3, 23.25], [4, 9], [5, 27], [6, 14.25], [7, 21]].forEach(([r, h]) => heights.set(r, h));
    put('A', 1, 'E', 3, '', {});
    place(fiche.logo, 'A', 1, 'E', 3);
    [0, 1, 2].forEach((row) => {
      const [left, right] = [fiche.head[row * 2], fiche.head[row * 2 + 1]];
      put('F', row + 1, 'J', row + 1, plain(left[0].toUpperCase()), title({ size: 10 }));
      put('K', row + 1, 'P', row + 1, ...small({ ...left[1], bold: true }, { size: 12 }));
      put('Q', row + 1, 'X', row + 1, plain(right[0].toUpperCase()), title({ size: 11 }));
      put('Y', row + 1, 'BA', row + 1, rich([{ ...right[1], bold: true }], 12), { font: { b: 1 } });
    });
    [['A', 'E'], ['F', 'H'], ['I', 'J'], ['K', 'O'], ['P', 'T'], ['U', 'Y'], ['Z', 'AD'], ['AE', 'AI'], ['AJ', 'AO'], ['AP', 'AS'], ['AT', 'AW'], ['AX', 'BA']].forEach(([from, to], at) => {
      const [label, cell, image] = fiche.gear[at];
      put(from, 5, to, 5, '', {});
      place(image, from, 5, to, 5);
      put(from, 6, to, 6, plain(label), { size: 9 });
      put(from, 7, to, 7, ...small(cell || { text: '' }, { size: 11 }));
    });

    let r = 9;
    heights.set(8, 9);
    const breaks = [];
    const SCALE = 64;
    const CAPACITY = 812 / (SCALE / 100);
    const sum = (from, to) => { let total = 0; for (let at = from; at <= to; at += 1) total += heights.get(at) || 15; return total; };
    let pageStart = 1;
    const breakBefore = (row, end) => { if (row > pageStart && sum(pageStart, end) > CAPACITY) { breaks.push(row - 1); pageStart = row; } };
    const AREAS = [[[1, 3], [5, 7], [9, 16]], [[1, 7], [9, 12], [14, 16]]];
    fiche.blocks.forEach((block) => {
      const first = r;
      for (let at = 0; at < 17; at += 1) heights.set(r + at, 15);
      // Lignes agrandies si le texte d'une case est long, pour qu'il soit lisible en entier.
      [block.left, block.right].forEach((areas, side) => areas.forEach((area, at) => {
        const [from, to] = AREAS[side][at];
        const lines = area.cells.flatMap((cell) => (cell.text ? layout(cell, spanPt('B', 'P') - 10, 12) : []));
        const missing = heightOf(lines) * 1.04 + 4 - sum(r + from, r + to);
        if (missing > 0) for (let row = r + from; row <= r + to; row += 1) heights.set(row, Math.min(400, Math.ceil((heights.get(row) + missing / (to - from + 1)) * 4) / 4));
      }));
      breakBefore(first, r + 16);
      put('A', r, 'A', r + 16, plain(block.linked ? 'ENCHAÎNER' : 'ORGANISATION'), { font: { b: 1 }, fill: 'D8D8D8', turn: 90 });
      [['B', 'P', block.left], ['Q', 'AE', block.right]].forEach(([from, to, areas], side) => areas.forEach((area, at) => {
        const [top, bottom] = AREAS[side][at];
        put(from, r + top - 1, to, r + top - 1, plain(area.label.toUpperCase()), title({ size: 11 }));
        put(from, r + top, to, r + bottom, rich(area.cells, 12), { h: 'left', v: 'top' });
      }));
      [['AF', 'AK'], ['AL', 'AQ'], ['AR', 'AV'], ['AW', 'BA']].forEach(([from, to], at) => {
        put(from, r, to, r, plain(block.smalls[at][0].toUpperCase()), title({ size: 11 }));
        put(from, r + 1, to, r + 1, ...small(block.smalls[at][1], { size: block.smalls[at][1].text.length > 14 ? 8 : 11 }));
      });
      put('AF', r + 2, 'BA', r + 16, '', { fill: 'C4D79B' });
      place(block.image, 'AF', r + 2, 'BA', r + 16);
      r += 17;
      block.extras.forEach((extra) => (extra.rows || [[extra.text]]).forEach((row, at) => {
        const share = 53 / row.length;
        heights.set(r, Math.max(16, ...row.map((text) => heightOf(layout({ text }, (766 * share) / 53 - 8, 11)) + 3)));
        breakBefore(r, r);
        row.forEach((text, cell) => put(Math.round(cell * share) + 1, r, Math.round((cell + 1) * share), r, plain(text), { size: 11, border: !!extra.rows, h: 'left', font: { b: extra.rows && !at ? 1 : 0 }, fill: extra.rows && !at ? 'F2F2F2' : '' }));
        r += 1;
      }));
      heights.set(r, 9);
      r += 1;
    });

    const cellXml = (c, row, { id, content }) => `<c r="${column(c - 1)}${row}" s="${id}"${content.startsWith('<is>') ? ' t="inlineStr"' : ''}>${content}</c>`;
    const allRows = [...new Set([...rows.keys(), ...heights.keys()])].sort((a, b) => a - b);
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="4.7265625" customWidth="1"/><col min="2" max="53" width="2.7265625" customWidth="1"/></cols><sheetData>${allRows.map((row) => `<row r="${row}" ht="${heights.get(row) || 15}" customHeight="1">${[...(rows.get(row) || [])].sort((a, b) => a[0] - b[0]).map(([c, cell]) => cellXml(c, row, cell)).join('')}</row>`).join('')}</sheetData><mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0" right="0" top="0.2" bottom="0.2" header="0" footer="0"/><pageSetup paperSize="9" scale="${SCALE}" orientation="portrait"/>${breaks.length ? `<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map((row) => `<brk id="${row}" max="16383" man="1"/>`).join('')}</rowBreaks>` : ''}${anchors.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const TYPE = 'application/vnd.openxmlformats-officedocument.';
    const list = (tag, items) => `<${tag} count="${items.length}">${items.join('')}</${tag}>`;
    return zip([
      { name: '[Content_Types].xml', data: `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}spreadsheetml.worksheet+xml"/>${anchors.length ? `<Override PartName="/xl/drawings/drawing1.xml" ContentType="${TYPE}drawing+xml"/>` : ''}</Types>` },
      { name: '_rels/.rels', data: `${head}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `${head}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Fiche séance" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'Fiche séance'!$A$1:$BA$${r - 1}</definedName></definedNames></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `${head}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: `${head}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${list('fonts', fonts)}${list('fills', fills)}${list('borders', borders)}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${list('cellXfs', styles)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
      { name: 'xl/worksheets/sheet1.xml', data: sheet },
      ...(anchors.length ? [
        { name: 'xl/worksheets/_rels/sheet1.xml.rels', data: `${head}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing1.xml"/></Relationships>` },
        { name: 'xl/drawings/drawing1.xml', data: `${head}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${anchors.join('')}</xdr:wsDr>` },
        { name: 'xl/drawings/_rels/drawing1.xml.rels', data: `${head}<Relationships xmlns="${PKG}">${media.map((_, at) => `<Relationship Id="rId${at + 1}" Type="${REL}/image" Target="../media/image${at + 1}.jpg"/>`).join('')}</Relationships>` },
        ...media.map((image, at) => ({ name: `xl/media/image${at + 1}.jpg`, data: bytesOf(image.data) })),
      ] : []),
    ]);
  }

  window.SuiviFiche = { buildPdf, imagePdf, buildExcel, layout, pieces };
})();
