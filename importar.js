// Lectura de archivos en el propio celular: PDF (con clave), Excel/CSV y comprobantes de Yape (OCR).
// Nada sale del dispositivo: las librerías están en /lib y se cargan solo cuando se necesitan.
(function () {
  const loaded = {};
  const loadScript = (src) => loaded[src] || (loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('No se pudo cargar ' + src)); };
    document.head.appendChild(s);
  }));

  const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, set: 9, sep: 9, oct: 10, nov: 11, dic: 12 };
  const pad = (n) => String(n).padStart(2, '0');

  // "1,234.56" | "1.234,56" | "-45.90" | "45.90-" -> número
  function parseAmount(s) {
    if (s == null) return NaN;
    if (typeof s === 'number') return s;
    let t = String(s).replace(/S\/\.?|PEN|\s/gi, '');
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (t.endsWith('-')) { neg = true; t = t.slice(0, -1); }
    if (t.startsWith('-')) { neg = true; t = t.slice(1); }
    if (t.startsWith('+')) t = t.slice(1);
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t) || /^\d+,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
    const n = parseFloat(t);
    return isNaN(n) ? NaN : (neg ? -n : n);
  }

  // Fechas: 02/12/2026, 02-12-26, 02/12, 2026-12-02, 02DIC, 02 dic. 2026, números de Excel
  function parseDate(v, refYear, refMonth) {
    if (v == null || v === '') return '';
    if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
    if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    const s = String(v).trim().toLowerCase();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
    if (m) return withYear(+m[1], +m[2], m[3], refYear, refMonth);
    m = s.match(/^(\d{1,2})\s*[\/\-]?\s*([a-zñ]{3})[a-z.]*\s*[\/\-]?\s*(\d{2,4})?/);
    if (m && MESES[m[2]]) return withYear(+m[1], MESES[m[2]], m[3], refYear, refMonth);
    return '';
  }
  function withYear(d, mo, y, refYear, refMonth) {
    if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return '';
    let yy = y ? +y : 0;
    if (yy && yy < 100) yy += 2000;
    if (!yy) { yy = refYear; if (refMonth && mo > refMonth) yy -= 1; }
    return `${yy}-${pad(mo)}-${pad(d)}`;
  }

  // ---------- PDF ----------
  async function pdfLines(file, password) {
    await loadScript('lib/pdf.min.js');
    const pdfjs = window.pdfjsLib;
    pdfjs.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    const data = new Uint8Array(await file.arrayBuffer());
    let doc;
    try {
      doc = await pdfjs.getDocument({ data, password: password || undefined, isEvalSupported: false }).promise;
    } catch (e) {
      if (e && e.name === 'PasswordException') { const err = new Error(e.code === 2 ? 'clave-incorrecta' : 'necesita-clave'); err.password = true; throw err; }
      throw e;
    }
    const lines = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5];
        let r = rows.find((r) => Math.abs(r.y - y) < 3);
        if (!r) { r = { y, items: [] }; rows.push(r); }
        r.items.push({ x, w: it.width || 0, s: it.str.trim() });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) { r.items.sort((a, b) => a.x - b.x); lines.push({ page: p, items: r.items, text: r.items.map((i) => i.s).join(' ') }); }
    }
    return lines;
  }

  const AMT = /^-?\(?\d{1,3}(?:[,.]\d{3})*(?:[.,]\d{2})\)?-?$|^-?\d+[.,]\d{2}-?$/;
  const DATE_START = /^(\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{2,4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\s?[A-Za-z]{3}\.?(?:\s?\d{2,4})?)\b/;

  // Convierte líneas de texto del PDF en movimientos. Usa la posición de las columnas "cargo/abono" si existen.
  function parsePdfLines(lines, ref) {
    let colCargo = null, colAbono = null, colSaldo = null;
    for (const l of lines) {
      const t = l.text.toUpperCase();
      if (/(CARGO|DEBE|RETIRO|CONSUMO)/.test(t) && /(ABONO|HABER|DEPOSITO|PAGO)/.test(t)) {
        for (const it of l.items) {
          const u = it.s.toUpperCase(), cx = it.x + it.w / 2;
          if (/CARGO|DEBE|RETIRO|CONSUMO/.test(u) && colCargo == null) colCargo = cx;
          else if (/ABONO|HABER|DEPOSITO/.test(u) && colAbono == null) colAbono = cx;
          else if (/SALDO/.test(u) && colSaldo == null) colSaldo = cx;
        }
        if (colCargo != null && colAbono != null) break;
      }
    }
    const out = [];
    let last = null;
    for (const l of lines) {
      const first = l.items[0]?.s || '';
      const dm = l.text.match(DATE_START);
      const amts = l.items.filter((i) => AMT.test(i.s));
      if (dm && amts.length && dm.index === 0) {
        const date = parseDate(dm[1].replace(/\s/g, ''), ref.year, ref.month);
        if (!date) continue;
        let pick = amts.filter((a) => colSaldo == null || Math.abs(a.x + a.w / 2 - colSaldo) > 25);
        if (!pick.length) pick = amts;
        let amount = null, sign = 0;
        if (colCargo != null && colAbono != null) {
          const a = pick.reduce((best, c) => {
            const cx = c.x + c.w / 2, dc = Math.min(Math.abs(cx - colCargo), Math.abs(cx - colAbono));
            return !best || dc < best.d ? { c, d: dc, s: Math.abs(cx - colCargo) < Math.abs(cx - colAbono) ? -1 : 1 } : best;
          }, null);
          amount = Math.abs(parseAmount(a.c.s)); sign = a.s;
        } else {
          const a = pick.length > 1 && colSaldo == null ? pick[pick.length - 2] : pick[pick.length - 1];
          const v = parseAmount(a.s); amount = Math.abs(v); sign = v < 0 ? -1 : 0;
        }
        // descripción: lo que está entre las fechas y los montos
        const desc = l.items.filter((i) => !AMT.test(i.s) && !DATE_START.test(i.s) && !/^\d{1,2}[\/\-.]\d{1,2}/.test(i.s)).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim();
        if (!(amount > 0)) continue;
        last = { date, desc, amount, sign };
        out.push(last);
      } else if (last && !amts.length && !dm && l.text.length < 60 && first && !/SALDO|TOTAL|P[AÁ]GINA|FECHA/i.test(l.text)) {
        // línea de continuación de la descripción
        if (last.desc.length < 80) last.desc = (last.desc + ' ' + l.text).trim();
        last = null;
      }
    }
    return { rows: out, hasColumns: colCargo != null && colAbono != null };
  }

  // ---------- Excel / CSV ----------
  async function sheetRows(file) {
    await loadScript('lib/xlsx.full.min.js');
    const buf = await file.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: 'array', cellDates: true, raw: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const grid = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    let h = grid.findIndex((r) => r.some((c) => /fecha/i.test(String(c))));
    if (h < 0) h = 0;
    const headers = grid[h].map((c, i) => String(c || 'Columna ' + (i + 1)).trim());
    const body = grid.slice(h + 1).filter((r) => r.some((c) => String(c).trim() !== ''));
    const find = (re) => headers.findIndex((x) => re.test(x));
    const guess = {
      fecha: find(/fecha/i),
      desc: find(/descrip|concepto|detalle|glosa|movimiento|comercio|referencia/i),
      monto: find(/^monto|importe|^valor|monto total/i),
      cargo: find(/cargo|debe|retiro|d[eé]bito|egreso/i),
      abono: find(/abono|haber|dep[oó]sito|cr[eé]dito|ingreso/i)
    };
    return { headers, body, guess };
  }

  function mapSheet(body, map, ref) {
    const rows = [];
    for (const r of body) {
      const date = parseDate(r[map.fecha], ref.year, ref.month);
      if (!date) continue;
      let amount, sign = 0;
      if (map.cargo >= 0 || map.abono >= 0) {
        const c = map.cargo >= 0 ? parseAmount(r[map.cargo]) : NaN, a = map.abono >= 0 ? parseAmount(r[map.abono]) : NaN;
        if (Math.abs(c) > 0) { amount = Math.abs(c); sign = -1; } else if (Math.abs(a) > 0) { amount = Math.abs(a); sign = 1; } else continue;
      } else {
        const v = parseAmount(r[map.monto]);
        if (!(Math.abs(v) > 0)) continue;
        amount = Math.abs(v); sign = v < 0 ? -1 : 1;
      }
      rows.push({ date, desc: String(map.desc >= 0 ? r[map.desc] : '').replace(/\s+/g, ' ').trim(), amount, sign });
    }
    return rows;
  }

  // ---------- OCR comprobantes Yape ----------
  let ocrWorker = null;
  async function ocr(blob, onProgress) {
    await loadScript('lib/tesseract/tesseract.min.js');
    if (!ocrWorker) {
      ocrWorker = await window.Tesseract.createWorker('spa', 1, {
        workerPath: 'lib/tesseract/worker.min.js', corePath: 'lib/tesseract/', langPath: 'lib/tesseract/', gzip: true, workerBlobURL: false,
        logger: (m) => onProgress && m.status === 'recognizing text' && onProgress(m.progress)
      });
    }
    const { data } = await ocrWorker.recognize(blob);
    return data.text || '';
  }

  function parseYape(text, ref) {
    const t = text.replace(/\r/g, '');
    const low = t.toLowerCase();
    const r = { text: t };
    const am = t.match(/S\s*\/\s*\.?\s*([\d.,]+\d)/i);
    if (am) r.amount = Math.abs(parseAmount(am[1]));
    const dm = low.match(/(\d{1,2})\s*(?:de\s+)?(ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)[a-z]*\.?\s*(?:de\s+)?(\d{4})?/) || low.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (dm) r.date = MESES[dm[2]] ? withYear(+dm[1], MESES[dm[2]], dm[3], ref.year, ref.month) : withYear(+dm[1], +dm[2], dm[3], ref.year, ref.month);
    const hm = low.match(/(\d{1,2}):(\d{2})\s*([ap])\.?\s*m/);
    if (hm) r.time = hm[0];
    if (/te\s*yape|recibiste|te\s*envi[oó]|te\s*pag[oó]/.test(low)) r.type = 'in';
    else if (/yapeaste|enviaste|pagaste|transferiste/.test(low)) r.type = 'out';
    const op = low.match(/(?:n[°ºro.]*\s*de\s*)?operaci[oó]n[:\s#]*([0-9]{5,})/);
    if (op) r.op = op[1];
    // nombre: primera línea "solo letras" que no sea una palabra clave
    const skip = /yape|s\/|operaci|fecha|hora|destino|celular|mensaje|compartir|comprobante|datos|transacci|\d{3}/i;
    const name = t.split('\n').map((x) => x.trim()).find((x) => x.length >= 4 && x.length <= 40 && /^[A-Za-zÁÉÍÓÚÑáéíóúñ.' ]+$/.test(x) && !skip.test(x) && x.split(' ').length <= 5);
    if (name) r.name = name.replace(/\s+/g, ' ');
    const msg = t.match(/mensaje[:\s]*\n?\s*(.+)/i);
    if (msg && msg[1].trim().length < 60) r.msg = msg[1].trim();
    return r;
  }

  window.Importar = { pdfLines, parsePdfLines, sheetRows, mapSheet, ocr, parseYape, parseAmount, parseDate };
})();
