export interface ProductTemplatePreset {
  id: string;
  label: string;
  category: string;
  sizes: string;
  tags: string[];
  isOriginal?: boolean;
  isCheapPrice?: boolean;
  defaultPrice?: string;
  custom?: boolean;
}

export interface LastProductDefaults {
  category: string;
  sizes: string;
  tags: string[];
  isOriginal: boolean;
  isCheapPrice: boolean;
}

export interface CsvParsedRow {
  id: string;
  rowNumber: number;
  name: string;
  price: string;
  oldPrice: string;
  vipPrice: string;
  category: string;
  sizes: string;
  tags: string;
  description: string;
  images: string;
  isOriginal: boolean;
  isCheapPrice: boolean;
  isVipOnly: boolean;
}

const LAST_DEFAULTS_KEY = 'yuyu_admin_last_product_defaults_v1';
const CUSTOM_TEMPLATES_KEY = 'yuyu_admin_custom_templates_v1';

export const QUICK_PRICE_PRESETS = [25, 45, 69, 99, 149, 199];

export const BUILT_IN_PRODUCT_TEMPLATES: ProductTemplatePreset[] = [
  {
    id: 'tpl-kiyim',
    label: 'Kiyim',
    category: 'Kiyim',
    sizes: 'S, M, L, XL, XXL',
    tags: ['kiyim', 'moda', 'yangi'],
  },
  {
    id: 'tpl-oyoq',
    label: 'Oyoq kiyim',
    category: 'Oyoq kiyim',
    sizes: '38, 39, 40, 41, 42, 43, 44',
    tags: ['oyoq-kiyim', 'krossovka'],
  },
  {
    id: 'tpl-ayol-oyoq',
    label: 'Ayollar poyabzali',
    category: 'Oyoq kiyim',
    sizes: '36, 37, 38, 39, 40, 41',
    tags: ['ayollar', 'oyoq-kiyim'],
  },
  {
    id: 'tpl-sumka',
    label: 'Sumka',
    category: 'Sumka',
    sizes: 'Standard',
    tags: ['sumka', 'aksessuar'],
  },
  {
    id: 'tpl-elektronika',
    label: 'Elektronika',
    category: 'Elektronika',
    sizes: 'Standard',
    tags: ['elektronika', 'gadjet'],
    isOriginal: true,
  },
  {
    id: 'tpl-uy',
    label: "Uy-ro'zg'or",
    category: "Uy-ro'zg'or",
    sizes: 'Standard',
    tags: ['uy', 'foydali'],
    isCheapPrice: true,
  },
];

export function readLastProductDefaults(): LastProductDefaults | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_DEFAULTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      category: typeof parsed.category === 'string' ? parsed.category : '',
      sizes: typeof parsed.sizes === 'string' ? parsed.sizes : 'S, M, L, XL',
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 20)
        : [],
      isOriginal: Boolean(parsed.isOriginal),
      isCheapPrice: Boolean(parsed.isCheapPrice),
    };
  } catch {
    return null;
  }
}

export function writeLastProductDefaults(defaults: LastProductDefaults): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_DEFAULTS_KEY, JSON.stringify(defaults));
  } catch {
    // Ignore storage quota errors
  }
}

export function readCustomProductTemplates(): ProductTemplatePreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item: any) =>
          item && typeof item.id === 'string' && typeof item.label === 'string'
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function writeCustomProductTemplates(templates: ProductTemplatePreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CUSTOM_TEMPLATES_KEY,
      JSON.stringify(templates.slice(0, 12))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isValidProductImageUrl(url: string): boolean {
  const val = url.trim();
  if (!val) return false;
  return (
    val.startsWith('https://') ||
    val.startsWith('http://') ||
    val.startsWith('/api/') ||
    val.startsWith('/images/')
  );
}

export function splitImageUrls(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[|\n,;]+/)
        .map((s) => s.trim())
        .filter((s) => isValidProductImageUrl(s))
    )
  ).slice(0, 30);
}

export function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/['"`]/g, '')
    .replace(/\s+/g, '_');
}

function toBoolFlag(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'ha' || v === 'yes' || v === '+';
}

export function parseProductsCsvText(rawText: string): {
  rows: CsvParsedRow[];
  warning?: string;
} {
  const cleanText = rawText.replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], warning: "CSV fayl bo'sh" };
  }

  const firstLine = lines[0];
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const headerCells = parseCsvLine(firstLine, delimiter).map(normalizeHeader);

  const findCol = (aliases: string[]): number => {
    for (const a of aliases) {
      const idx = headerCells.indexOf(a);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const colMap = {
    name: findCol(['name', 'nomi', 'title', 'mahsulot_nomi', 'mahsulot']),
    price: findCol(['price', 'narxi', 'narx', 'yuan', 'pinduoduoprice', 'pinduoduo_price']),
    oldPrice: findCol(['oldprice', 'old_price', 'eski_narx', 'eski_narxi']),
    vipPrice: findCol(['vipprice', 'vip_price', 'vip_narx', 'vip_narxi']),
    category: findCol(['category', 'kategoriya', 'tur']),
    sizes: findCol(['sizes', 'razmerlar', 'razmer', 'size']),
    tags: findCol(['tags', 'teglar', 'kalit_sozlar']),
    description: findCol(['description', 'tavsif', 'desc', 'izoh']),
    images: findCol(['images', 'rasm', 'rasmlar', 'image', 'image_url', 'rasm_url']),
    isOriginal: findCol(['isoriginal', 'is_original', 'original']),
    isCheapPrice: findCol(['ischeapprice', 'is_cheap_price', 'arzon', 'arzon_narx']),
    isVipOnly: findCol(['isviponly', 'is_vip_only', 'faqat_vip', 'vip_only']),
  };

  const hasRecognizedHeader = colMap.name !== -1 || colMap.price !== -1 || colMap.images !== -1;
  const dataLines = hasRecognizedHeader ? lines.slice(1) : lines;

  const rows: CsvParsedRow[] = dataLines.slice(0, 50).map((line, idx) => {
    const cells = parseCsvLine(line, delimiter);
    const get = (colIdx: number, fallbackIdx: number): string => {
      if (hasRecognizedHeader) {
        return colIdx >= 0 ? (cells[colIdx] || '').trim() : '';
      }
      return (cells[fallbackIdx] || '').trim();
    };

    return {
      id: `csv-row-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      rowNumber: hasRecognizedHeader ? idx + 2 : idx + 1,
      name: get(colMap.name, 0),
      price: get(colMap.price, 1).replace(/[^\d.]/g, ''),
      oldPrice: get(colMap.oldPrice, 2).replace(/[^\d.]/g, ''),
      vipPrice: get(colMap.vipPrice, -1).replace(/[^\d.]/g, ''),
      category: get(colMap.category, 3) || 'Boshqa',
      sizes: get(colMap.sizes, 4) || 'Standard',
      tags: get(colMap.tags, 5),
      description: get(colMap.description, 6),
      images: get(colMap.images, 7),
      isOriginal: toBoolFlag(hasRecognizedHeader ? get(colMap.isOriginal, -1) : ''),
      isCheapPrice: toBoolFlag(hasRecognizedHeader ? get(colMap.isCheapPrice, -1) : ''),
      isVipOnly: toBoolFlag(hasRecognizedHeader ? get(colMap.isVipOnly, -1) : ''),
    };
  });

  const warning =
    dataLines.length > 50
      ? "Bir martada faqat birinchi 50 ta qator yuklandi. Qolganlarini alohida faylda yuklang."
      : undefined;

  return { rows, warning };
}

export function validateCsvRow(row: CsvParsedRow): string[] {
  const issues: string[] = [];
  if (row.name.trim().length < 2) issues.push("Nomi qisqa");
  const num = Number(row.price);
  if (!row.price || !Number.isFinite(num) || num <= 0) issues.push("Narxi noto'g'ri");
  if (splitImageUrls(row.images).length === 0) issues.push("Rasm URL yo'q");
  return issues;
}

export function downloadSampleProductsCsv(): void {
  const headers = [
    'name',
    'price',
    'oldPrice',
    'category',
    'sizes',
    'tags',
    'description',
    'images',
    'isOriginal',
    'isCheapPrice',
  ];
  const sampleRows = [
    [
      'Erkaklar sport krossovkasi',
      '89',
      '120',
      'Oyoq kiyim',
      '39, 40, 41, 42, 43, 44',
      'krossovka, sport, yangi',
      'Yengil va qulay kundalik sport krossovkasi.',
      'https://example.com/shoe-1.jpg|https://example.com/shoe-2.jpg',
      'true',
      'false',
    ],
    [
      'Ayollar klassik sumkasi',
      '55',
      '79',
      'Sumka',
      'Standard',
      'sumka, ayollar, klassik',
      "Zamonaviy eko-charmdan tayyorlangan ixcham sumka.",
      'https://example.com/bag-1.jpg',
      'false',
      'true',
    ],
  ];

  const escapeCsvCell = (val: string) => {
    const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    if (/[",\n;]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
    return safe;
  };

  const csvBody = [
    headers.join(','),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'yuyu-mahsulot-namuna.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
