// داده‌های نجومی بازی شکارچی کانون بارش‌ها
// مختصات ستارگان: راست‌آسمانی (ساعت) و میل (درجه)

export const OBSERVER_LAT = 35.7; // عرض جغرافیایی رصدگر (تهران)

export const CONSTELLATIONS = {
  Per: {
    fa: 'برساووش', en: 'Perseus',
    pts: {
      Mirfak: [3.405, 49.86], Algol: [3.136, 40.96], zPer: [3.902, 31.88], ePer: [3.964, 40.01],
      gPer: [3.079, 53.51], dPer: [3.715, 47.79], rPer: [3.086, 38.84], kPer: [3.158, 44.86]
    },
    lines: [['Mirfak', 'Algol'], ['Mirfak', 'gPer'], ['Mirfak', 'dPer'], ['Mirfak', 'ePer'], ['Algol', 'rPer'], ['ePer', 'zPer'], ['dPer', 'ePer']]
  },
  Gem: {
    fa: 'دوپیکر', en: 'Gemini',
    pts: {
      Castor: [7.577, 31.89], Pollux: [7.755, 28.03], Alhena: [6.629, 16.40], mGem: [6.383, 22.51],
      eGem: [6.732, 25.13], tGem: [7.185, 30.25], thGem: [6.879, 33.96], Wasat: [7.335, 21.98], xGem: [6.755, 12.90]
    },
    lines: [['Castor', 'Pollux'], ['Castor', 'tGem'], ['Pollux', 'Wasat'], ['tGem', 'thGem'], ['Wasat', 'Alhena'], ['Wasat', 'mGem'], ['mGem', 'eGem'], ['Alhena', 'xGem'], ['eGem', 'Alhena']]
  },
  Leo: {
    fa: 'شیر', en: 'Leo',
    pts: {
      Regulus: [10.139, 11.97], Denebola: [11.818, 14.57], Algieba: [10.333, 19.84], Zosma: [11.235, 20.52],
      thLeo: [11.237, 15.43], eLeo: [9.764, 23.77], mLeo: [9.879, 26.01], hLeo: [10.123, 16.76],
      rLeo: [10.335, 9.31], oLeo: [9.685, 9.89]
    },
    lines: [['Regulus', 'hLeo'], ['hLeo', 'Algieba'], ['Algieba', 'Zosma'], ['Zosma', 'Denebola'], ['Regulus', 'thLeo'], ['thLeo', 'Denebola'], ['Algieba', 'mLeo'], ['mLeo', 'eLeo'], ['Regulus', 'rLeo'], ['rLeo', 'oLeo'], ['hLeo', 'Regulus']]
  },
  Ori: {
    fa: 'شکارچی', en: 'Orion',
    pts: {
      Betelgeuse: [5.919, 7.41], Rigel: [5.242, -8.20], Bellatrix: [5.418, 6.35], Mintaka: [5.533, -0.30],
      Alnilam: [5.604, -1.20], Alnitak: [5.679, -1.94], Saiph: [5.796, -9.67], Meissa: [5.586, 9.93], iOri: [5.590, -5.91]
    },
    lines: [['Betelgeuse', 'Bellatrix'], ['Betelgeuse', 'Meissa'], ['Meissa', 'Bellatrix'], ['Bellatrix', 'Mintaka'], ['Betelgeuse', 'Alnitak'], ['Mintaka', 'Alnilam'], ['Alnilam', 'Alnitak'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel'], ['Saiph', 'Rigel'], ['Rigel', 'iOri']]
  },
  Lyr: {
    fa: 'شلیاق', en: 'Lyra',
    pts: {
      Vega: [18.615, 38.78], Sheliak: [18.834, 33.36], Sulafat: [18.982, 32.69],
      dLyr: [18.908, 36.90], zLyr: [18.746, 37.60], eLyr: [18.736, 39.61]
    },
    lines: [['Vega', 'zLyr'], ['zLyr', 'Sheliak'], ['Sheliak', 'Sulafat'], ['Sulafat', 'dLyr'], ['dLyr', 'zLyr'], ['Vega', 'eLyr']]
  },
  Aqr: {
    fa: 'دلو', en: 'Aquarius',
    pts: {
      Sadalmelik: [22.096, -0.32], Sadalsuud: [21.526, -5.57], Skat: [22.711, -15.82],
      lAqr: [22.508, -7.58], t2Aqr: [22.468, -13.87], eAqr: [20.795, -9.50],
      zAqr: [22.480, -0.02], gAqr: [22.361, -1.39], hAqr: [22.590, -0.12]
    },
    lines: [['Sadalmelik', 'zAqr'], ['zAqr', 'hAqr'], ['hAqr', 'gAqr'], ['gAqr', 'Sadalmelik'], ['Sadalmelik', 'Sadalsuud'], ['Sadalsuud', 'eAqr'], ['Sadalsuud', 'lAqr'], ['lAqr', 'Skat'], ['lAqr', 't2Aqr'], ['t2Aqr', 'Skat'], ['gAqr', 'lAqr']]
  },
  UMa: {
    fa: 'دب اکبر', en: 'Ursa Major',
    pts: {
      Dubhe: [11.062, 61.75], Merak: [11.031, 56.38], Phecda: [11.897, 53.69], Megrez: [12.257, 57.03],
      Alioth: [12.900, 55.96], Mizar: [13.399, 54.93], Alkaid: [13.792, 49.31]
    },
    lines: [['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'], ['Alioth', 'Mizar'], ['Mizar', 'Alkaid']]
  },
  UMi: {
    fa: 'دب اصغر', en: 'Ursa Minor',
    pts: {
      Polaris: [2.530, 89.26], Yildun: [17.537, 86.59], eUMi: [16.766, 82.04], zUMi: [15.734, 77.79],
      Kochab: [14.845, 74.16], Pherkad: [15.345, 71.83], hUMi: [16.292, 75.75]
    },
    lines: [['Polaris', 'Yildun'], ['Yildun', 'eUMi'], ['eUMi', 'zUMi'], ['zUMi', 'Kochab'], ['Kochab', 'Pherkad'], ['Pherkad', 'hUMi'], ['hUMi', 'zUMi']]
  },
  Boo: {
    fa: 'گاوران', en: 'Boötes',
    pts: {
      Arcturus: [14.261, 19.18], Nekkar: [15.032, 40.39], Seginus: [14.535, 38.31], Izar: [14.750, 27.07],
      dBoo: [15.258, 33.31], rBoo: [14.531, 30.37], hBoo: [13.911, 18.40]
    },
    lines: [['Arcturus', 'Izar'], ['Izar', 'dBoo'], ['dBoo', 'Nekkar'], ['Nekkar', 'Seginus'], ['Seginus', 'rBoo'], ['rBoo', 'Arcturus'], ['Arcturus', 'hBoo']]
  },
  Peg: {
    fa: 'اسب بالدار', en: 'Pegasus',
    pts: {
      Markab: [23.079, 15.21], Scheat: [23.063, 28.08], Algenib: [0.220, 15.18], Alpheratz: [0.140, 29.09],
      Enif: [21.736, 9.88], Homam: [22.691, 10.83], thPeg: [22.170, 6.20]
    },
    lines: [['Markab', 'Scheat'], ['Markab', 'Algenib'], ['Algenib', 'Alpheratz'], ['Alpheratz', 'Scheat'], ['Markab', 'Homam'], ['Homam', 'Enif'], ['Enif', 'thPeg'], ['thPeg', 'Homam']]
  },
  Aur: {
    fa: 'ارابه‌ران', en: 'Auriga',
    pts: {
      Capella: [5.278, 45.99], Menkalinan: [5.992, 44.95], Mahasim: [5.995, 37.21],
      iAur: [4.950, 33.17], eAur: [5.033, 43.82], hAur: [5.108, 41.23]
    },
    lines: [['Capella', 'Menkalinan'], ['Menkalinan', 'Mahasim'], ['Mahasim', 'iAur'], ['iAur', 'Capella'], ['Capella', 'hAur'], ['hAur', 'eAur'], ['eAur', 'Menkalinan']]
  },
  Dra: {
    fa: 'اژدها', en: 'Draco',
    pts: {
      Eltanin: [17.943, 51.49], Rastaban: [17.507, 52.30], xDra: [17.892, 56.87], hDra: [16.400, 61.51],
      zDra: [17.146, 65.71], iDra: [15.415, 58.97], Thuban: [14.073, 64.38], dDra: [19.209, 67.66], eDra: [19.809, 70.27]
    },
    lines: [['Eltanin', 'Rastaban'], ['Rastaban', 'xDra'], ['xDra', 'hDra'], ['hDra', 'zDra'], ['zDra', 'Thuban'], ['Thuban', 'iDra'], ['iDra', 'dDra'], ['dDra', 'eDra'], ['Eltanin', 'iDra']]
  },
  Cyg: {
    fa: 'قو', en: 'Cygnus',
    pts: {
      Deneb: [20.690, 45.28], Sadr: [20.370, 40.26], Albireo: [19.512, 27.96],
      dCyg: [19.750, 45.13], eCyg: [20.770, 33.97], zCyg: [21.215, 30.23]
    },
    lines: [['Deneb', 'Sadr'], ['Sadr', 'Albireo'], ['Deneb', 'dCyg'], ['Sadr', 'eCyg'], ['Sadr', 'zCyg'], ['dCyg', 'Sadr']]
  }
};

export const SHOWERS = [
  { id: 'per', fa: 'برساووشی', en: 'Perseids', const: 'Per', ra: 3.13, dec: 58.0, info: 'اوج حدود ۱۲ تا ۱۳ اوت؛ کانون در صورت فلکی برساووش، از دنباله‌دار سوئیفت-تاتل.' },
  { id: 'gem', fa: 'جوزایی', en: 'Geminids', const: 'Gem', ra: 7.47, dec: 32.3, info: 'اوج حدود ۱۳ تا ۱۴ دسامبر؛ کانون در دوپیکر، از سیارک فایتون.' },
  { id: 'leo', fa: 'اسدی', en: 'Leonids', const: 'Leo', ra: 10.30, dec: 21.6, info: 'اوج حدود ۱۷ تا ۱۸ نوامبر؛ کانون در شیر، از دنباله‌دار تمپل-تاتل.' },
  { id: 'ori', fa: 'جباری', en: 'Orionids', const: 'Ori', ra: 6.35, dec: 15.5, info: 'اوج حدود ۲۱ تا ۲۲ اکتبر؛ کانون در شکارچی، از دنباله‌دار هالی.' },
  { id: 'qua', fa: 'ربعی', en: 'Quadrantids', const: 'Boo', ra: 15.20, dec: 48.5, info: 'اوج حدود ۳ تا ۴ ژانویه؛ کانون نزدیک گاوران، از صورت فلکی قدیمی ربع.' },
  { id: 'lyr', fa: 'شلیاقی', en: 'Lyrids', const: 'Lyr', ra: 18.20, dec: 34.0, info: 'اوج حدود ۲۲ تا ۲۳ آوریل؛ کانون در شلیاق، از دنباله‌دار تاچر.' },
  { id: 'eta', fa: 'اتا دلوی', en: 'Eta Aquariids', const: 'Aqr', ra: 22.50, dec: -1.0, info: 'اوج حدود ۵ تا ۶ مه؛ کانون در دلو، از دنباله‌دار هالی.' },
  { id: 'urs', fa: 'دب اصغری', en: 'Ursids', const: 'UMi', ra: 14.30, dec: 75.5, info: 'اوج حدود ۲۱ تا ۲۲ دسامبر؛ کانون در دب اصغر، از دنباله‌دار تاتل.' },
  { id: 'dra', fa: 'تنینی', en: 'Draconids', const: 'Dra', ra: 17.50, dec: 54.0, info: 'اوج حدود ۸ تا ۹ اکتبر؛ کانون در اژدها، از دنباله‌دار جیاکوبینی-زینر.' },
  { id: 'aur', fa: 'ارابه‌رانی', en: 'Aurigids', const: 'Aur', ra: 6.05, dec: 39.0, info: 'اوج حدود ۱ سپتامبر؛ کانون در ارابه‌ران.' },
  { id: 'peg', fa: 'اسب بالدار', en: 'Pegasids', const: 'Peg', ra: 23.10, dec: 15.0, info: 'بارشی ضعیف با کانون نزدیک اسب بالدار.' },
  { id: 'cyg', fa: 'دجاجه‌ای', en: 'Cygnids', const: 'Cyg', ra: 20.60, dec: 42.0, info: 'بارشی ضعیف با کانون نزدیک قو.' }
];

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    name: 'آسان',
    desc: '۶ صورت فلکی، نام‌ها نمایش داده می‌شوند',
    count: 6,
    showNames: true,
    targets: ['per', 'gem', 'leo', 'ori', 'lyr', 'eta']
  },
  medium: {
    id: 'medium',
    name: 'متوسط',
    desc: '۹ صورت فلکی، دقت بیشتر لازم است',
    count: 9,
    showNames: true,
    targets: ['per', 'gem', 'leo', 'ori', 'qua', 'lyr', 'eta', 'urs', 'dra']
  },
  hard: {
    id: 'hard',
    name: 'سخت',
    desc: '۱۲ صورت فلکی، نام‌ها مخفی و فقط شکل ستاره‌ها',
    count: 12,
    showNames: false,
    targets: SHOWERS.map(s => s.id)
  }
};

export const DIRS = [
  { min: 337.5, max: 22.5, name: 'شمال' },
  { min: 22.5, max: 67.5, name: 'شمال‌شرق' },
  { min: 67.5, max: 112.5, name: 'شرق' },
  { min: 112.5, max: 157.5, name: 'جنوب‌شرق' },
  { min: 157.5, max: 202.5, name: 'جنوب' },
  { min: 202.5, max: 247.5, name: 'جنوب‌غرب' },
  { min: 247.5, max: 292.5, name: 'غرب' },
  { min: 292.5, max: 337.5, name: 'شمال‌غرب' }
];

export function directionName(az) {
  const a = ((az % 360) + 360) % 360;
  for (const d of DIRS) {
    if (d.min > d.max) {
      if (a >= d.min || a <= d.max) return d.name;
    } else if (a >= d.min && a <= d.max) return d.name;
  }
  return 'شمال';
}
