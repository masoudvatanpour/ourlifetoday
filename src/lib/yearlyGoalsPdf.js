import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const green = rgb(.08, .30, .23);
const ink = rgb(.09, .14, .13);
const muted = rgb(.32, .39, .36);
const rule = rgb(.86, .90, .88);
const white = rgb(1, 1, 1);
const lime = rgb(.84, .93, .61);

function wrap(text, measure, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (!word) continue;
    const next = line ? line + ' ' + word : word;
    if (measure(next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && measure(line + char) > width) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

// Keep text selectable when supported by the built-in font. For other
// scripts, let the browser shape the label using its local font fallback.
function label(text, font, size, width, color) {
  const value = text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  let context;
  try {
    font.encodeText(value);
  } catch {
    context = document.createElement('canvas').getContext('2d');
    context.font = 'bold ' + size + 'px sans-serif';
  }
  const measure = line => context ? context.measureText(line).width : font.widthOfTextAtSize(line, size);
  const lines = wrap(value, measure, width);
  const span = Math.max(...lines.map(measure), 1);
  const leading = size + 4;
  return {
    width: span,
    lastWidth: measure(lines.at(-1)),
    lastOffset: leading * (lines.length - 1),
    height: leading * lines.length,
    async draw(doc, page, x, top) {
      if (!context) {
        lines.forEach((line, i) => page.drawText(line, { font, size, color, x, y: top - size - i * leading }));
        return;
      }
      const canvas = context.canvas;
      canvas.width = Math.ceil((span + 4) * 3);
      canvas.height = (leading * lines.length + 4) * 3;
      context.scale(3, 3);
      context.font = 'bold ' + size + 'px sans-serif';
      context.textAlign = 'left';
      context.fillStyle = '#172420';
      lines.forEach((line, i) => context.fillText(line, 2, size + 2 + i * leading));
      const image = await doc.embedPng(canvas.toDataURL('image/png'));
      page.drawImage(image, { x: x - 2, y: top + 2 - canvas.height / 3, width: canvas.width / 3, height: canvas.height / 3 });
    },
  };
}

export async function scorecardPdf({ year, rows, score }) {
  const doc = await PDFDocument.create();
  doc.setTitle(year + ' Goals');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page, top;
  const text = (line, x, y, size, color, font = regular) =>
    page.drawText(line, { x, y, size, color, font });
  const right = (line, x, y, size, color, font = regular) =>
    text(line, x - font.widthOfTextAtSize(line, size), y, size, color, font);
  const box = (x, y, width, height, color) =>
    page.drawRectangle({ x, y, width, height, color });

  function startPage() {
    page = doc.addPage([612, 792]);
    box(36, 660, 540, 102, green);
    text('OUR LIFE TODAY', 56, 738, 10, lime, bold);
    text(year + ' Scorecard', 56, 705, 26, white, bold);
    text(score.met + ' of ' + score.total + (score.total === 1 ? ' goal met' : ' goals met'), 56, 681, 13, white);
    right(score.score + '%', 556, 705, 28, lime, bold);
    right('Average progress', 556, 681, 12, white);
    top = 648;
  }

  startPage();
  for (const [index, row] of rows.entries()) {
    const title = label(row.title, bold, 15, 394, ink);
    const area = label(row.area, bold, 10, 380, green);
    const inline = title.lastWidth + area.width + 26 <= 394;
    const height = 67 + title.lastOffset + (inline ? 0 : area.height + 9);
    if (top - height < 48) startPage();

    text(String(index + 1).padStart(2, '0'), 40, top - 30, 11, muted, bold);
    await title.draw(doc, page, 68, top - 15);
    const tagX = inline ? 68 + title.lastWidth + 12 : 68;
    const tagTop = inline ? top - 15 - title.lastOffset : top - title.height - 19;
    box(tagX, tagTop - area.height - 4, area.width + 14, area.height + 5, rgb(.89, .95, .92));
    await area.draw(doc, page, tagX + 7, tagTop - 2);
    right(row.percent + '%', 570, top - 30, 15, green, bold);

    top -= height;
    box(68, top + 18, 320, 6, rule);
    if (row.percent) box(68, top + 18, 320 * row.percent / 100, 6, green);
    right([row.count, row.status].filter(Boolean).join('  ·  '), 570, top + 17, 12, muted);
    box(36, top, 540, .7, rule);
  }
  const pages = doc.getPages();
  pages.forEach((current, index) => {
    page = current;
    text('Our Life Today', 36, 26, 10, muted);
    right((index + 1) + ' / ' + pages.length, 576, 26, 10, muted);
  });
  return doc.save();
}
