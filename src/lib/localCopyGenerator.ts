/**
 * Zero-AI Uzbek E-Commerce Copy Template Generator (0 AI tokens)
 * Produces natural, structured Uzbek product names, 3-4 sentence descriptions,
 * categories, and search tags using category + optional keyword.
 */

export interface LocalCopyInput {
  category?: string;
  keyword?: string;
  sizes?: string[];
}

export interface LocalCopyOutput {
  name: string;
  description: string;
  category: string;
  tags: string[];
}

interface CategoryTemplate {
  canonical: string;
  defaultNoun: string;
  materialPhrase: string;
  stylePhrase: string;
  seasonPhrase: string;
  extraTags: string[];
}

const CATEGORY_TEMPLATES: Record<string, CategoryTemplate> = {
  kiyim: {
    canonical: "Kiyim",
    defaultNoun: "zamonaviy ustki kiyim",
    materialPhrase:
      "Yumshoq, nafas oluvchi va uzoq muddat shaklini yo'qotmaydigan sifatli matodan tikilgan.",
    stylePhrase:
      "Kundalik kiyish, ish va shahar sayrlari uchun birdek mos tushadigan zamonaviy bichimga ega.",
    seasonPhrase:
      "Mavsumiy ob-havoga qulay moslashib, kun davomida yengillik va ozoda ko'rinish beradi.",
    extraTags: ["kiyim", "moda", "kundalik", "sifatli", "yangi kolleksiya"],
  },
  "oyoq kiyim": {
    canonical: "Oyoq kiyim",
    defaultNoun: "qulay krossovka",
    materialPhrase:
      "Yengil amortizatsiyali taglik va chidamli ustki material oyoqqa maksimal qulaylik ta'minlaydi.",
    stylePhrase:
      "Sport, piyoda yurish hamda kundalik ko'cha uslubi bilan mukammal uyg'unlashadi.",
    seasonPhrase:
      "Bahor, yoz va kuz mavsumlarida uzoq masofalarga yurishda oyoqni charchatmaydi.",
    extraTags: ["oyoq kiyim", "krossovka", "qulay", "sport", "kundalik"],
  },
  sumka: {
    canonical: "Sumka",
    defaultNoun: "ixcham zamonaviy sumka",
    materialPhrase:
      "Mustahkam choklar, sifatli furnitura va chidamli tashqi qoplama bilan ishlangan.",
    stylePhrase:
      "Kundalik zarur buyumlarni tartibli joylashtirish uchun keng va qulay bo'linmalarga ega.",
    seasonPhrase:
      "Har qanday mavsum va kiyim uslubiga nafis qo'shimcha bo'lib xizmat qiladi.",
    extraTags: ["sumka", "aksessuar", "zamonaviy", "ixcham", "kundalik"],
  },
  elektronika: {
    canonical: "Elektronika",
    defaultNoun: "zamonaviy aqlli gadjet",
    materialPhrase:
      "Sifatli korpus, barqaror ishlash va energiya tejamkor texnologiyalar asosida tayyorlangan.",
    stylePhrase:
      "Minimalistik va ixcham dizayni tufayli uyda, ofisda hamda safarda foydalanish juda qulay.",
    seasonPhrase:
      "Kundalik vazifalarni tezlashtirish va qulaylik yaratish uchun ishonchli tanlov hisoblanadi.",
    extraTags: ["elektronika", "gadjet", "texnika", "sifatli", "zamonaviy"],
  },
  aksessuar: {
    canonical: "Aksessuar",
    defaultNoun: "uslubiy aksessuar",
    materialPhrase:
      "Mayda detallarigacha puxta ishlangan va uzoq vaqt o'z jilosini saqlab qoladigan materialdan tayyorlangan.",
    stylePhrase:
      "Kundalik hamda bayramona obrazingizni to'ldirib, o'ziga xos ko'rinish baxsh etadi.",
    seasonPhrase:
      "Barcha fasllar uchun mos va sovg'a sifatida ham juda ma'qul tanlov.",
    extraTags: ["aksessuar", "sovga", "uslub", "zamonaviy"],
  },
  "uy-ro'zg'or": {
    canonical: "Uy-ro'zg'or",
    defaultNoun: "foydali uy buyumi",
    materialPhrase:
      "Ekologik xavfsiz, mustahkam va parvarish qilish oson bo'lgan zamonaviy materialdan ishlab chiqarilgan.",
    stylePhrase:
      "Uy ichki makoniga tartib, chiroy va amaliy qulaylik olib kiradi.",
    seasonPhrase:
      "Har kungi ro'zg'or yumushlarini yengillashtirish va uzoq muddat xizmat qilish uchun mo'ljallangan.",
    extraTags: ["uy", "rozgor", "qulay", "sifatli", "amaliy"],
  },
  boshqa: {
    canonical: "Boshqa",
    defaultNoun: "zamonaviy sifatli mahsulot",
    materialPhrase:
      "Yuqori sifatli material va zamonaviy texnologiya asosida puxta ishlab chiqarilgan.",
    stylePhrase:
      "Chiroyli ko'rinishi va qulay tuzilishi bilan kundalik foydalanishda o'zini to'liq oqlaydi.",
    seasonPhrase:
      "O'zingiz uchun ham, yaqinlaringizga sovg'a sifatida ham ajoyib tanlov bo'ladi.",
    extraTags: ["yangi", "sifatli", "zamonaviy", "xitoy tovar"],
  },
};

function inferCategoryFromKeyword(keyword: string, explicitCategory?: string): CategoryTemplate {
  const explicit = (explicitCategory || "").trim().toLowerCase();
  if (explicit) {
    if (explicit.includes("oyoq") || explicit.includes("poyabzal") || explicit.includes("kross")) {
      return CATEGORY_TEMPLATES["oyoq kiyim"];
    }
    if (explicit.includes("kiyim") || explicit.includes("libos")) {
      return CATEGORY_TEMPLATES.kiyim;
    }
    if (explicit.includes("sumka") || explicit.includes("ryukzak")) {
      return CATEGORY_TEMPLATES.sumka;
    }
    if (explicit.includes("elektron") || explicit.includes("gadjet") || explicit.includes("texnika")) {
      return CATEGORY_TEMPLATES.elektronika;
    }
    if (explicit.includes("aksessuar") || explicit.includes("soat") || explicit.includes("taqinchoq")) {
      return CATEGORY_TEMPLATES.aksessuar;
    }
    if (explicit.includes("uy") || explicit.includes("oshxona")) {
      return CATEGORY_TEMPLATES["uy-ro'zg'or"];
    }
  }

  const kw = keyword.toLowerCase();
  if (/krossovka|tufli|etik|poyabzal|tapochka|shippak|botinka|keda/.test(kw)) {
    return CATEGORY_TEMPLATES["oyoq kiyim"];
  }
  if (/kurtka|ko'ylak|koylak|futbolka|shim|jinsi|sviter|xudi|hoodie|palto|kostyum|jaket|kardigan/.test(kw)) {
    return CATEGORY_TEMPLATES.kiyim;
  }
  if (/sumka|ryukzak|hamyon|klatch|chemodan/.test(kw)) {
    return CATEGORY_TEMPLATES.sumka;
  }
  if (/naushnik|quloqchin|smart|soat|powerbank|zaryad|kolonka|telefon|kabel|kamera|lamp/.test(kw)) {
    return CATEGORY_TEMPLATES.elektronika;
  }
  if (/ko'zoynak|kozoynak|kamar|sharf|kepka|shapka|uzuk|bilaguzuk/.test(kw)) {
    return CATEGORY_TEMPLATES.aksessuar;
  }
  if (/termos|idish|organayzer|choynak|yostiq|gilam|oshxona/.test(kw)) {
    return CATEGORY_TEMPLATES["uy-ro'zg'or"];
  }

  return CATEGORY_TEMPLATES.boshqa;
}

function capitalizeFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function generateLocalProductCopy(input: LocalCopyInput): LocalCopyOutput {
  const cleanKeyword = (input.keyword || "").trim();
  const template = inferCategoryFromKeyword(cleanKeyword, input.category);

  let name = cleanKeyword
    ? `Zamonaviy ${cleanKeyword}`
    : capitalizeFirst(template.defaultNoun);
  name = name.split(/\s+/).slice(0, 7).join(" ");

  const sizesText =
    Array.isArray(input.sizes) &&
    input.sizes.length > 0 &&
    !(input.sizes.length === 1 && input.sizes[0] === "Standard")
      ? ` Mavjud o'lchamlar: ${input.sizes.slice(0, 6).join(", ")}.`
      : "";

  const leadSentence =
    "Ushbu mahsulot nafis dizayni va zamonaviy ko'rinishi bilan ajralib turadi.";

  const description = [
    leadSentence,
    template.materialPhrase,
    template.stylePhrase,
    `${template.seasonPhrase}${sizesText}`,
  ].join(" ");

  const keywordTokens = cleanKeyword
    .toLowerCase()
    .split(/[\s,.-]+/)
    .filter((w) => w.length >= 3);

  const tags = Array.from(
    new Set([...keywordTokens, ...template.extraTags])
  ).slice(0, 10);

  return {
    name,
    description,
    category: (input.category || "").trim() || template.canonical,
    tags,
  };
}
