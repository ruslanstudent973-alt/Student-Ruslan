export interface UzDistrict {
  name: string;
  approxKmFromNavoiy: number;
}

export interface UzRegion {
  name: string;
  districts: UzDistrict[];
}

/**
 * Built-in Uzbekistan region -> district/city lookup with approximate road distances (km)
 * from Navoiy city central hub. Used as a reliable offline-first default when Google Cloud
 * Maps is unavailable; admins can still override the exact km per order when weighing cargo.
 */
export const UZBEKISTAN_REGIONS: UzRegion[] = [
  {
    name: "Navoiy viloyati",
    districts: [
      { name: "Navoiy shahri", approxKmFromNavoiy: 5 },
      { name: "Karmana tumani", approxKmFromNavoiy: 12 },
      { name: "Qiziltepa tumani", approxKmFromNavoiy: 42 },
      { name: "Navbahor tumani", approxKmFromNavoiy: 35 },
      { name: "Konimex tumani", approxKmFromNavoiy: 62 },
      { name: "Xatirchi tumani", approxKmFromNavoiy: 72 },
      { name: "Nurota tumani", approxKmFromNavoiy: 88 },
      { name: "Zarafshon shahri", approxKmFromNavoiy: 205 },
      { name: "G'ozg'on shahri", approxKmFromNavoiy: 112 },
      { name: "Uchquduq tumani", approxKmFromNavoiy: 295 },
      { name: "Tomdi tumani", approxKmFromNavoiy: 235 },
    ],
  },
  {
    name: "Buxoro viloyati",
    districts: [
      { name: "Buxoro shahri", approxKmFromNavoiy: 108 },
      { name: "Kogon shahri", approxKmFromNavoiy: 118 },
      { name: "G'ijduvon tumani", approxKmFromNavoiy: 52 },
      { name: "Vobkent tumani", approxKmFromNavoiy: 82 },
      { name: "Shofirkon tumani", approxKmFromNavoiy: 78 },
      { name: "Romitan tumani", approxKmFromNavoiy: 125 },
      { name: "Peshku tumani", approxKmFromNavoiy: 128 },
      { name: "Jondor tumani", approxKmFromNavoiy: 136 },
      { name: "Buxoro tumani", approxKmFromNavoiy: 112 },
      { name: "Kogon tumani", approxKmFromNavoiy: 120 },
      { name: "Qorako'l tumani", approxKmFromNavoiy: 165 },
      { name: "Olot tumani", approxKmFromNavoiy: 178 },
      { name: "Qorovulbozor tumani", approxKmFromNavoiy: 158 },
    ],
  },
  {
    name: "Samarqand viloyati",
    districts: [
      { name: "Samarqand shahri", approxKmFromNavoiy: 178 },
      { name: "Kattaqo'rg'on shahri", approxKmFromNavoiy: 96 },
      { name: "Paxtachi tumani", approxKmFromNavoiy: 56 },
      { name: "Narpay tumani", approxKmFromNavoiy: 74 },
      { name: "Kattaqo'rg'on tumani", approxKmFromNavoiy: 102 },
      { name: "Ishtixon tumani", approxKmFromNavoiy: 124 },
      { name: "Nurobod tumani", approxKmFromNavoiy: 148 },
      { name: "Qo'shrabot tumani", approxKmFromNavoiy: 132 },
      { name: "Payariq tumani", approxKmFromNavoiy: 166 },
      { name: "Oqdaryo tumani", approxKmFromNavoiy: 162 },
      { name: "Pastdarg'om tumani", approxKmFromNavoiy: 156 },
      { name: "Samarqand tumani", approxKmFromNavoiy: 184 },
      { name: "Toyloq tumani", approxKmFromNavoiy: 192 },
      { name: "Urgut tumani", approxKmFromNavoiy: 215 },
      { name: "Bulung'ur tumani", approxKmFromNavoiy: 210 },
      { name: "Jomboy tumani", approxKmFromNavoiy: 194 },
    ],
  },
  {
    name: "Toshkent shahri",
    districts: [
      { name: "Chilonzor tumani", approxKmFromNavoiy: 448 },
      { name: "Yunusobod tumani", approxKmFromNavoiy: 458 },
      { name: "Mirzo Ulug'bek tumani", approxKmFromNavoiy: 462 },
      { name: "Mirobod tumani", approxKmFromNavoiy: 454 },
      { name: "Yakkasaroy tumani", approxKmFromNavoiy: 452 },
      { name: "Shayxontohur tumani", approxKmFromNavoiy: 453 },
      { name: "Olmazor tumani", approxKmFromNavoiy: 456 },
      { name: "Uchtepa tumani", approxKmFromNavoiy: 446 },
      { name: "Sergeli tumani", approxKmFromNavoiy: 450 },
      { name: "Yangihayot tumani", approxKmFromNavoiy: 448 },
      { name: "Yashnobod tumani", approxKmFromNavoiy: 460 },
      { name: "Bektemir tumani", approxKmFromNavoiy: 464 },
    ],
  },
  {
    name: "Toshkent viloyati",
    districts: [
      { name: "Nurafshon shahri", approxKmFromNavoiy: 468 },
      { name: "Chirchiq shahri", approxKmFromNavoiy: 486 },
      { name: "Olmaliq shahri", approxKmFromNavoiy: 492 },
      { name: "Angren shahri", approxKmFromNavoiy: 545 },
      { name: "Bekobod shahri", approxKmFromNavoiy: 465 },
      { name: "Yangiyo'l shahri", approxKmFromNavoiy: 428 },
      { name: "Ohangaron shahri", approxKmFromNavoiy: 505 },
      { name: "Zangiota tumani", approxKmFromNavoiy: 440 },
      { name: "Toshkent tumani", approxKmFromNavoiy: 458 },
      { name: "Qibray tumani", approxKmFromNavoiy: 472 },
      { name: "Bo'stonliq tumani", approxKmFromNavoiy: 525 },
      { name: "Parkent tumani", approxKmFromNavoiy: 498 },
      { name: "Yuqori Chirchiq tumani", approxKmFromNavoiy: 482 },
      { name: "O'rta Chirchiq tumani", approxKmFromNavoiy: 466 },
      { name: "Quyi Chirchiq tumani", approxKmFromNavoiy: 445 },
      { name: "Chinoz tumani", approxKmFromNavoiy: 405 },
      { name: "Oqqo'rg'on tumani", approxKmFromNavoiy: 446 },
      { name: "Bo'ka tumani", approxKmFromNavoiy: 455 },
      { name: "Piskent tumani", approxKmFromNavoiy: 478 },
      { name: "Bekobod tumani", approxKmFromNavoiy: 468 },
    ],
  },
  {
    name: "Qashqadaryo viloyati",
    districts: [
      { name: "Qarshi shahri", approxKmFromNavoiy: 198 },
      { name: "Shahrisabz shahri", approxKmFromNavoiy: 265 },
      { name: "Muborak tumani", approxKmFromNavoiy: 175 },
      { name: "Kasbi tumani", approxKmFromNavoiy: 208 },
      { name: "Koson tumani", approxKmFromNavoiy: 178 },
      { name: "Qarshi tumani", approxKmFromNavoiy: 202 },
      { name: "Chiroqchi tumani", approxKmFromNavoiy: 228 },
      { name: "Ko'kdala tumani", approxKmFromNavoiy: 214 },
      { name: "G'uzor tumani", approxKmFromNavoiy: 245 },
      { name: "Kitob tumani", approxKmFromNavoiy: 272 },
      { name: "Shahrisabz tumani", approxKmFromNavoiy: 268 },
      { name: "Yakkabog' tumani", approxKmFromNavoiy: 278 },
      { name: "Qamashi tumani", approxKmFromNavoiy: 256 },
      { name: "Nishon tumani", approxKmFromNavoiy: 226 },
      { name: "Mirishkor tumani", approxKmFromNavoiy: 235 },
      { name: "Dehqonobod tumani", approxKmFromNavoiy: 298 },
    ],
  },
  {
    name: "Surxondaryo viloyati",
    districts: [
      { name: "Termiz shahri", approxKmFromNavoiy: 432 },
      { name: "Denov tumani", approxKmFromNavoiy: 425 },
      { name: "Boysun tumani", approxKmFromNavoiy: 345 },
      { name: "Sherobod tumani", approxKmFromNavoiy: 382 },
      { name: "Jarqo'rg'on tumani", approxKmFromNavoiy: 418 },
      { name: "Qumqo'rg'on tumani", approxKmFromNavoiy: 405 },
      { name: "Angor tumani", approxKmFromNavoiy: 422 },
      { name: "Muzrabot tumani", approxKmFromNavoiy: 416 },
      { name: "Qiziriq tumani", approxKmFromNavoiy: 398 },
      { name: "Bandixon tumani", approxKmFromNavoiy: 388 },
      { name: "Oltinsoy tumani", approxKmFromNavoiy: 445 },
      { name: "Sho'rchi tumani", approxKmFromNavoiy: 435 },
      { name: "Sariosiyo tumani", approxKmFromNavoiy: 460 },
      { name: "Uzun tumani", approxKmFromNavoiy: 472 },
      { name: "Termiz tumani", approxKmFromNavoiy: 436 },
    ],
  },
  {
    name: "Jizzax viloyati",
    districts: [
      { name: "Jizzax shahri", approxKmFromNavoiy: 268 },
      { name: "G'allaorol tumani", approxKmFromNavoiy: 236 },
      { name: "Baxmal tumani", approxKmFromNavoiy: 256 },
      { name: "Forish tumani", approxKmFromNavoiy: 195 },
      { name: "Sharof Rashidov tumani", approxKmFromNavoiy: 272 },
      { name: "Paxtakor tumani", approxKmFromNavoiy: 288 },
      { name: "Do'stlik tumani", approxKmFromNavoiy: 304 },
      { name: "Mirzacho'l tumani", approxKmFromNavoiy: 318 },
      { name: "Arnasoy tumani", approxKmFromNavoiy: 298 },
      { name: "Zafarobod tumani", approxKmFromNavoiy: 282 },
      { name: "Zarbdor tumani", approxKmFromNavoiy: 296 },
      { name: "Zomin tumani", approxKmFromNavoiy: 318 },
      { name: "Yangiobod tumani", approxKmFromNavoiy: 328 },
    ],
  },
  {
    name: "Sirdaryo viloyati",
    districts: [
      { name: "Guliston shahri", approxKmFromNavoiy: 342 },
      { name: "Yangiyer shahri", approxKmFromNavoiy: 332 },
      { name: "Shirin shahri", approxKmFromNavoiy: 348 },
      { name: "Sirdaryo tumani", approxKmFromNavoiy: 378 },
      { name: "Mirzaobod tumani", approxKmFromNavoiy: 338 },
      { name: "Xovos tumani", approxKmFromNavoiy: 328 },
      { name: "Sardoba tumani", approxKmFromNavoiy: 325 },
      { name: "Oqoltin tumani", approxKmFromNavoiy: 332 },
      { name: "Boyovut tumani", approxKmFromNavoiy: 356 },
      { name: "Sayxunobod tumani", approxKmFromNavoiy: 368 },
      { name: "Guliston tumani", approxKmFromNavoiy: 348 },
    ],
  },
  {
    name: "Farg'ona viloyati",
    districts: [
      { name: "Farg'ona shahri", approxKmFromNavoiy: 745 },
      { name: "Qo'qon shahri", approxKmFromNavoiy: 662 },
      { name: "Marg'ilon shahri", approxKmFromNavoiy: 738 },
      { name: "Quvasoy shahri", approxKmFromNavoiy: 762 },
      { name: "Rishton tumani", approxKmFromNavoiy: 702 },
      { name: "Oltiariq tumani", approxKmFromNavoiy: 718 },
      { name: "Bag'dod tumani", approxKmFromNavoiy: 688 },
      { name: "Buvayda tumani", approxKmFromNavoiy: 678 },
      { name: "Dang'ara tumani", approxKmFromNavoiy: 658 },
      { name: "Furqat tumani", approxKmFromNavoiy: 668 },
      { name: "Uchko'prik tumani", approxKmFromNavoiy: 675 },
      { name: "O'zbekiston tumani", approxKmFromNavoiy: 670 },
      { name: "Beshariq tumani", approxKmFromNavoiy: 632 },
      { name: "Yozyovon tumani", approxKmFromNavoiy: 722 },
      { name: "Toshloq tumani", approxKmFromNavoiy: 742 },
      { name: "Quva tumani", approxKmFromNavoiy: 768 },
      { name: "Qo'shtepa tumani", approxKmFromNavoiy: 735 },
      { name: "Farg'ona tumani", approxKmFromNavoiy: 752 },
      { name: "So'x tumani", approxKmFromNavoiy: 758 },
    ],
  },
  {
    name: "Andijon viloyati",
    districts: [
      { name: "Andijon shahri", approxKmFromNavoiy: 792 },
      { name: "Xonobod shahri", approxKmFromNavoiy: 848 },
      { name: "Asaka tumani", approxKmFromNavoiy: 778 },
      { name: "Shahrixon tumani", approxKmFromNavoiy: 768 },
      { name: "Bo'ston tumani", approxKmFromNavoiy: 745 },
      { name: "Ulug'nor tumani", approxKmFromNavoiy: 738 },
      { name: "Baliqchi tumani", approxKmFromNavoiy: 748 },
      { name: "Oltinko'l tumani", approxKmFromNavoiy: 780 },
      { name: "Andijon tumani", approxKmFromNavoiy: 796 },
      { name: "Marhamat tumani", approxKmFromNavoiy: 798 },
      { name: "Buloqboshi tumani", approxKmFromNavoiy: 808 },
      { name: "Xo'jaobod tumani", approxKmFromNavoiy: 814 },
      { name: "Jalaquduq tumani", approxKmFromNavoiy: 822 },
      { name: "Qo'rg'ontepa tumani", approxKmFromNavoiy: 834 },
      { name: "Paxtaobod tumani", approxKmFromNavoiy: 816 },
      { name: "Izboskan tumani", approxKmFromNavoiy: 802 },
    ],
  },
  {
    name: "Namangan viloyati",
    districts: [
      { name: "Namangan shahri", approxKmFromNavoiy: 722 },
      { name: "Pop tumani", approxKmFromNavoiy: 632 },
      { name: "Chust tumani", approxKmFromNavoiy: 668 },
      { name: "Kosonsoy tumani", approxKmFromNavoiy: 716 },
      { name: "To'raqo'rg'on tumani", approxKmFromNavoiy: 706 },
      { name: "Mingbuloq tumani", approxKmFromNavoiy: 688 },
      { name: "Uychi tumani", approxKmFromNavoiy: 734 },
      { name: "Chortoq tumani", approxKmFromNavoiy: 742 },
      { name: "Yangiqo'rg'on tumani", approxKmFromNavoiy: 746 },
      { name: "Norin tumani", approxKmFromNavoiy: 748 },
      { name: "Uchqo'rg'on tumani", approxKmFromNavoiy: 760 },
      { name: "Namangan tumani", approxKmFromNavoiy: 728 },
    ],
  },
  {
    name: "Xorazm viloyati",
    districts: [
      { name: "Urganch shahri", approxKmFromNavoiy: 538 },
      { name: "Xiva shahri", approxKmFromNavoiy: 568 },
      { name: "Hazorasp tumani", approxKmFromNavoiy: 472 },
      { name: "Tuproqqal'a tumani", approxKmFromNavoiy: 455 },
      { name: "Bog'ot tumani", approxKmFromNavoiy: 512 },
      { name: "Xonqa tumani", approxKmFromNavoiy: 525 },
      { name: "Yangiariq tumani", approxKmFromNavoiy: 548 },
      { name: "Yangibozor tumani", approxKmFromNavoiy: 552 },
      { name: "Qo'shko'pir tumani", approxKmFromNavoiy: 562 },
      { name: "Shovot tumani", approxKmFromNavoiy: 576 },
      { name: "Gurlan tumani", approxKmFromNavoiy: 586 },
      { name: "Urganch tumani", approxKmFromNavoiy: 544 },
      { name: "Xiva tumani", approxKmFromNavoiy: 572 },
    ],
  },
  {
    name: "Qoraqalpog'iston Respublikasi",
    districts: [
      { name: "Nukus shahri", approxKmFromNavoiy: 678 },
      { name: "To'rtko'l tumani", approxKmFromNavoiy: 515 },
      { name: "Ellikqal'a tumani", approxKmFromNavoiy: 542 },
      { name: "Beruniy tumani", approxKmFromNavoiy: 552 },
      { name: "Amudaryo tumani", approxKmFromNavoiy: 598 },
      { name: "Xo'jayli tumani", approxKmFromNavoiy: 696 },
      { name: "Nukus tumani", approxKmFromNavoiy: 688 },
      { name: "Taxiatosh tumani", approxKmFromNavoiy: 692 },
      { name: "Kegeyli tumani", approxKmFromNavoiy: 726 },
      { name: "Chimboy tumani", approxKmFromNavoiy: 742 },
      { name: "Qorao'zak tumani", approxKmFromNavoiy: 752 },
      { name: "Taxtako'pir tumani", approxKmFromNavoiy: 792 },
      { name: "Shumanay tumani", approxKmFromNavoiy: 728 },
      { name: "Qanliko'l tumani", approxKmFromNavoiy: 744 },
      { name: "Qo'ng'irot tumani", approxKmFromNavoiy: 795 },
      { name: "Mo'ynoq tumani", approxKmFromNavoiy: 882 },
      { name: "Bo'zatov tumani", approxKmFromNavoiy: 758 },
    ],
  },
];

export function getDistrictsForRegion(regionName: string): UzDistrict[] {
  const clean = regionName.trim().toLowerCase();
  const found = UZBEKISTAN_REGIONS.find((r) => r.name.toLowerCase() === clean);
  return found ? found.districts : [];
}

export function lookupApproxDistanceKm(regionName?: string, districtName?: string): number {
  if (!regionName) return 0;
  const districts = getDistrictsForRegion(regionName);
  if (districts.length === 0) return 0;
  if (districtName) {
    const cleanDist = districtName.trim().toLowerCase();
    const exact = districts.find((d) => d.name.toLowerCase() === cleanDist);
    if (exact) return exact.approxKmFromNavoiy;
  }
  return districts[0].approxKmFromNavoiy;
}
