export type PartCategory = 'part' | 'labour'

export interface CatalogPart {
  id: string
  name: string
  defaultPrice: number
  category: PartCategory
  detail: string
  aliases: string[]
  commonStockOrder?: boolean
}

export interface MatchedCatalogPart {
  part: CatalogPart
  matchedAlias: string
  price: number
  hasExplicitPrice: boolean
  index: number
  stockOut?: boolean
}

export interface LiveStockPartEntry {
  id: string
  name: string
  price: number
  inStock: boolean
  aliases?: string[]
  isCustom?: boolean
}

export interface DetectedVehicle {
  model: string
  color: 'orange' | 'blue' | 'green'
}

export const PARTS_CATALOG: CatalogPart[] = [
  {
    id: 'engine-oil',
    name: 'Engine Oil',
    defaultPrice: 450,
    category: 'part',
    detail: '1 L · 10W-30 / 20W-50',
    aliases: [
      'engine oil',
      'ingine oil',
      'enjin oil',
      'oil marchali',
      'ayil marchali',
      'oil veyyi',
      'ayil veyyi',
      'oil change',
      'engine tel',
      'ingine tel',
      '20w50',
      '20w-50',
      '10w30',
      '10w-30',
      '10w40',
      '10w-40',
      'mobil',
      'ayil',
      'oile',
      'oyil',
      'oil',
      'tel',
      'ఆయిల్',
      'इंजन ऑयल',
      'ऑयल',
    ],
  },
  {
    id: 'front-brake-pad',
    name: 'Front Brake Pad',
    defaultPrice: 320,
    category: 'part',
    detail: 'Disc pad · 1 set',
    aliases: [
      'front brake pad',
      'front brack pad',
      'front disc pad',
      'samne ka brake',
      'brake pad veyyi',
      'brake marchali',
      'brake pad',
      'brack pad',
      'brayk pad',
      'front brake',
      'front brack',
      'disc pad',
      'brack',
      'brayk',
      'బ్రేక్ ప్యాడ్',
      'బ్రేక్',
      'ब्रेक पैड',
    ],
  },
  {
    id: 'rear-brake-shoe',
    name: 'Rear Brake Shoe',
    defaultPrice: 280,
    category: 'part',
    detail: 'Drum shoe · 1 set',
    aliases: [
      'rear brake shoe',
      'rear brack shoe',
      'venaka brake shoe',
      'brake shoe veyyi',
      'piche ka brake',
      'venaka brake',
      'brake lining',
      'brake shoe',
      'brack shoe',
      'break shoe',
      'break shu',
      'brake shu',
      'rear brake',
      'back brake',
      'వెనక బ్రేక్',
    ],
  },
  {
    id: 'clutch-plate-kit',
    name: 'Clutch Plate Kit',
    defaultPrice: 850,
    category: 'part',
    detail: 'OEM friction kit · 1 set',
    aliases: [
      'clutch plate kit',
      'cluch plate kit',
      'clutch plate marchu',
      'clutch plate marchali',
      'clutch jal gaya',
      'cluch jal gaya',
      'clutch plate',
      'cluch plate',
      'kalach plate',
      'klach plate',
      'clutch kit',
      'cluch kit',
      'clutch set',
      'cluch',
      'kalach',
      'klach',
      'క్లచ్ ప్లేట్',
      'క్లచ్',
      'क्लच प्लेट',
    ],
    commonStockOrder: true,
  },
  {
    id: 'clutch-cable',
    name: 'Clutch Cable',
    defaultPrice: 180,
    category: 'part',
    detail: 'Inner + outer wire · 1 pc',
    aliases: [
      'clutch cable',
      'kalach wire',
      'klach cable',
      'clutch wire',
      'clutch taar',
    ],
  },
  {
    id: 'accelerator-cable',
    name: 'Accelerator Cable',
    defaultPrice: 160,
    category: 'part',
    detail: 'Throttle wire · 1 pc',
    aliases: [
      'accelerator cable',
      'accelerator wire',
      'throttle cable',
      'exilator wire',
      'race cable',
      'race wire',
    ],
  },
  {
    id: 'spark-plug',
    name: 'Spark Plug',
    defaultPrice: 150,
    category: 'part',
    detail: 'NGK / Bosch · 1 pc',
    aliases: [
      'spark plug',
      'sprak plug',
      'spak plug',
      'ispack plug',
      'ngk plug',
      'sprak',
      'plug',
      'స్పార్క్ ప్లగ్',
      'स्पार्क प्लग',
    ],
  },
  {
    id: 'air-filter',
    name: 'Air Filter',
    defaultPrice: 220,
    category: 'part',
    detail: 'Paper / foam element · 1 pc',
    aliases: [
      'air filter',
      'air filtar',
      'hawa filter',
      'hawa filtar',
      'air element',
      'filtar',
      'filter',
      'फिल्टर',
    ],
  },
  {
    id: 'chain-sprocket-kit',
    name: 'Chain Sprocket Kit',
    defaultPrice: 1150,
    category: 'part',
    detail: 'Chain + front & rear sprocket',
    aliases: [
      'chain sprocket kit',
      'chane sprocket kit',
      'chain sprocket',
      'chane sprocket',
      'chain pocket',
      'garari set',
      'chain set',
      'chane set',
      'chain kit',
      'chane kit',
      'sprocket',
      'చైన్ కిట్',
      'चेन',
    ],
    commonStockOrder: true,
  },
  {
    id: 'chain-lube-adjust',
    name: 'Chain Lubrication & Adjustment',
    defaultPrice: 100,
    category: 'labour',
    detail: 'Clean, slack adjust & spray',
    aliases: [
      'chain lubrication',
      'chain adjustment',
      'chain cleaning',
      'chain setting',
      'chain slack',
      'chain tight',
      'chain spray',
      'chain lube',
      'chane',
      'చైన్',
    ],
  },
  {
    id: 'general-service-labour',
    name: 'General Service Labour',
    defaultPrice: 350,
    category: 'labour',
    detail: 'Inspection, tune-up & wash',
    aliases: [
      'general service labour',
      'general service',
      'service charge',
      'mechanic charge',
      'full service',
      'servicing',
      'majdoori',
      'service',
      'labour',
      'labor',
      'leber',
      'laver',
      'lebar',
      'pani',
      'లేబర్',
      'పని',
      'लेबर',
      'मजदूरी',
    ],
  },
  {
    id: 'battery-12v',
    name: '12V Battery (4Ah/5Ah)',
    defaultPrice: 1350,
    category: 'part',
    detail: 'MF sealed battery · warranty',
    aliases: ['cell battery', 'battery', 'battry', 'betri', 'amaron', 'exide', 'బ్యాటరీ', 'बैटरी'],
    commonStockOrder: true,
  },
  {
    id: 'headlight-bulb',
    name: 'Headlight Bulb',
    defaultPrice: 240,
    category: 'part',
    detail: 'HS1 / LED · 12V 35/35W',
    aliases: [
      'headlight bulb',
      'aage ka bulb',
      'light bulb',
      'head lamp',
      'headlight',
      'led bulb',
      'bulb',
      'बल्ब',
    ],
  },
  {
    id: 'side-indicator',
    name: 'Side Indicator Assembly',
    defaultPrice: 190,
    category: 'part',
    detail: 'Amber lens + bulb · 1 pc',
    aliases: [
      'side indicator',
      'side indikater',
      'signal light',
      'turn light',
      'side light',
      'indigator',
      'indikater',
      'indiketor',
      'indicator',
      'blinker',
    ],
  },
  {
    id: 'electric-horn',
    name: 'Electric Horn (12V)',
    defaultPrice: 260,
    category: 'part',
    detail: 'Single / dual tone · 1 pc',
    aliases: ['electric horn', 'peepni', 'haran', 'horn', 'हॉर्न'],
  },
  {
    id: 'carburetor-cleaning',
    name: 'Carburetor Cleaning & Tuning',
    defaultPrice: 250,
    category: 'labour',
    detail: 'Jet wash & air-fuel set',
    aliases: [
      'carburetor cleaning',
      'karburetor cleaning',
      'carburetor',
      'carborator',
      'karburetor',
      'karburator',
      'jet cleaning',
      'carb clean',
    ],
  },
  {
    id: 'puncture-repair',
    name: 'Puncture Repair',
    defaultPrice: 120,
    category: 'labour',
    detail: 'Mushroom plug / tube patch',
    aliases: [
      'tyre puncture',
      'panchar lagana',
      'puncture',
      'pankchar',
      'panchar',
      'puncher',
      'flat tyre',
      'పంక్చర్',
      'पंचर',
    ],
  },
  {
    id: 'engine-coolant',
    name: 'Engine Coolant (1L)',
    defaultPrice: 280,
    category: 'part',
    detail: 'Pre-mix radiator coolant',
    aliases: [
      'radiator coolant',
      'coolant topup',
      'green water',
      'coolant',
      'kulant',
    ],
  },
  {
    id: 'fork-oil-seal',
    name: 'Front Fork Oil Seal Kit',
    defaultPrice: 420,
    category: 'part',
    detail: 'Pair of seals + fork oil',
    aliases: [
      'fork oil seal',
      'front shocker',
      'shocker seal',
      'leakage seal',
      'fork seal',
      'fork oil',
    ],
    commonStockOrder: true,
  },
  {
    id: 'steering-cone-set',
    name: 'Steering Cone Set',
    defaultPrice: 480,
    category: 'part',
    detail: 'Handle race & ball bearing',
    aliases: [
      'steering bearing',
      'handle bearing',
      'handle tight',
      'ball racer',
      'cone set',
      'conset',
    ],
    commonStockOrder: true,
  },
  {
    id: 'kick-spring',
    name: 'Kick Starter Spring',
    defaultPrice: 210,
    category: 'part',
    detail: 'Return spring · 1 pc',
    aliases: ['kick starter spring', 'kick return spring', 'kick ratchet', 'kick spring', 'kick jam'],
  },
  {
    id: 'speedometer-cable',
    name: 'Speedometer Cable',
    defaultPrice: 170,
    category: 'part',
    detail: 'Inner + sleeve · 1 pc',
    aliases: [
      'speedometer cable',
      'speedo wire',
      'meter cable',
      'meter wire',
      'kanta wire',
    ],
  },
  {
    id: 'engine-tuning',
    name: 'Engine Tuning & Tappet Setting',
    defaultPrice: 250,
    category: 'labour',
    detail: 'Valve clearance & idle tune',
    aliases: [
      'mileage setting',
      'tappet setting',
      'engine tuning',
      'rpm tuning',
      'tapit',
      'tuning',
    ],
  },
  {
    id: 'oil-filter',
    name: 'Oil Filter',
    defaultPrice: 110,
    category: 'part',
    detail: 'OEM paper filter · 1 pc',
    aliases: ['oil filter', 'ayil filter', 'oil jali', 'strainer'],
  },
  {
    id: 'rear-tyre-tube',
    name: 'Rear Tyre Tube',
    defaultPrice: 380,
    category: 'part',
    detail: 'Heavy duty butyl tube',
    aliases: [
      'rear tire tube',
      'rear tyre tube',
      'back tube',
      'tyre tube',
      'tire tube',
      'tyube',
      'tube',
    ],
    commonStockOrder: true,
  },
  {
    id: 'mirror-set',
    name: 'Side Mirror Set',
    defaultPrice: 320,
    category: 'part',
    detail: 'LH + RH rear view pair',
    aliases: [
      'looking glass',
      'left side mirror',
      'right side mirror',
      'side mirror',
      'mirror set',
      'sheesha',
      'mirror',
      'aina',
      'मिरर',
      'आईना',
      'शीशा',
    ],
  },
  {
    id: 'handle-grip-set',
    name: 'Handle Grip Set',
    defaultPrice: 140,
    category: 'part',
    detail: 'LH + RH rubber grip pair',
    aliases: ['handle grip set', 'handle grip', 'rubber grip', 'grip set', 'grip', 'हैंडल ग्रिप', 'ग्रिप'],
  },
  {
    id: 'side-stand-welding',
    name: 'Side Stand / Welding',
    defaultPrice: 150,
    category: 'labour',
    detail: 'Stand repair & gas/arc welding',
    aliases: ['side stand welding', 'stand welding', 'side stand', 'welding', 'center stand', 'साइड स्टैंड', 'वेल्डिंग'],
  },
  {
    id: 'choke-cable',
    name: 'Choke Cable',
    defaultPrice: 140,
    category: 'part',
    detail: 'Cold-start lever cable',
    aliases: ['choke cable', 'choke wire', 'chok cable', 'chok wire'],
  },
  {
    id: 'brake-fluid',
    name: 'DOT 4 Brake Fluid',
    defaultPrice: 130,
    category: 'part',
    detail: '250 ml hydraulic fluid',
    aliases: ['brake fluid', 'brake oil', 'disc oil', 'dot 4', 'dot4'],
  },
  {
    id: 'gasket-kit',
    name: 'Half Engine Gasket Kit',
    defaultPrice: 340,
    category: 'part',
    detail: 'Head + cylinder packing set',
    aliases: [
      'cylinder gasket',
      'engine packing',
      'head gasket',
      'packing kit',
      'gasket kit',
      'gasket',
    ],
    commonStockOrder: true,
  },
  {
    id: 'starter-relay',
    name: 'Starter Relay / Solenoid',
    defaultPrice: 290,
    category: 'part',
    detail: '12V self-start relay',
    aliases: [
      'starter switch',
      'starter relay',
      'self switch',
      'self relay',
      'relay',
    ],
  },
  {
    id: 'auto-drive-belt',
    name: 'Auto-Rickshaw / CVT Drive Belt',
    defaultPrice: 560,
    category: 'part',
    detail: 'Reinforced V-belt · 1 pc',
    aliases: [
      'auto-rickshaw belt',
      'rickshaw belt',
      'scooter belt',
      'drive belt',
      'auto belt',
      'v-belt',
      'v belt',
      'belt',
    ],
    commonStockOrder: true,
  },
  {
    id: 'clutch-roller-set',
    name: 'CVT Clutch Shoe & Roller Set',
    defaultPrice: 640,
    category: 'part',
    detail: 'Scooter variator rollers',
    aliases: [
      'variator roller',
      'pulley roller',
      'clutch shoe',
      'roller set',
      'cvt roller',
    ],
    commonStockOrder: true,
  },
  {
    id: 'rear-shock-absorber',
    name: 'Rear Shock Absorber Pair',
    defaultPrice: 1450,
    category: 'part',
    detail: 'Hydraulic suspension pair',
    aliases: ['shock absorber', 'rear shocker', 'suspension', 'shokar', 'shocker', 'damper'],
    commonStockOrder: true,
  },
  {
    id: 'gear-shifter-check',
    name: 'Gear Lever & Clutch Linkage',
    defaultPrice: 180,
    category: 'labour',
    detail: 'Gear lever adjust & linkage tune',
    aliases: ['gear lever', 'gear pedal', 'gear tight', 'gear loose', 'geyar', 'giyar'],
  },
  {
    id: 'wheel-bearing-set',
    name: 'Wheel Bearing Set',
    defaultPrice: 310,
    category: 'part',
    detail: '6202/6301 sealed pair',
    aliases: ['chakka bearing', 'wheel bearing', 'hub bearing', '6202 bearing', 'bearing'],
  },
  {
    id: 'wiring-fuse-check',
    name: 'Electrical Wiring & Fuse Check',
    defaultPrice: 180,
    category: 'labour',
    detail: 'Charging & short-circuit check',
    aliases: [
      'battery charging check',
      'short circuit',
      'current check',
      'wiring check',
      'wiring',
      'fuse',
    ],
  },
  {
    id: 'mobile-holder',
    name: 'Mobile Holder',
    defaultPrice: 350,
    category: 'part',
    detail: 'Handlebar mobile mount',
    aliases: ['mobile holder', 'phone holder', 'phone stand', 'mobile stand', 'mobile mount'],
  },
  {
    id: 'seat-cover',
    name: 'Seat Cover',
    defaultPrice: 250,
    category: 'part',
    detail: 'Waterproof seat cover & fitment',
    aliases: ['seat cover stitching', 'seat stitching', 'seat cover'],
  },
  {
    id: 'leg-guard',
    name: 'Leg Guard / Crash Guard',
    defaultPrice: 650,
    category: 'part',
    detail: 'Steel crash guard · 1 set',
    aliases: ['crash guard', 'leg guard', 'safety guard', 'engine guard', 'bumper'],
    commonStockOrder: true,
  },
  {
    id: 'water-wash-polish',
    name: 'Water Wash & Polish',
    defaultPrice: 150,
    category: 'labour',
    detail: 'Foam wash, chain dry & polish',
    aliases: ['water wash', 'bike wash', 'foam wash', 'washing', 'polish'],
  },
  {
    id: 'alloy-rim',
    name: 'Alloy Rim',
    defaultPrice: 1200,
    category: 'part',
    detail: 'Front / rear alloy wheel rim',
    aliases: ['alloy rim', 'alloy wheel', 'alloy room', 'wheel rim', 'eloy rim'],
  },
]

const VEHICLE_PATTERNS: Array<{
  model: string
  color: 'orange' | 'blue' | 'green'
  aliases: string[]
}> = [
  { model: 'Bajaj Pulsar 220F', color: 'orange', aliases: ['pulsar 220', 'pulsar 220f', '220f'] },
  { model: 'Bajaj Pulsar NS200', color: 'orange', aliases: ['pulsar ns200', 'ns200', 'ns 200'] },
  { model: 'Bajaj Pulsar 150', color: 'orange', aliases: ['pulsar 150', 'pulsar', 'pulser', 'palsar', 'पल्सर', 'పల్సర్'] },
  { model: 'Honda Activa 6G', color: 'blue', aliases: ['activa 6g', 'activa 5g', 'activa 125', 'activa', 'aktiva', 'एक्टिवा', 'యాక్టివా'] },
  { model: 'TVS Apache RTR 160', color: 'green', aliases: ['apache rtr 160', 'apache 160', 'apache 200', 'apache', 'rtr 160', 'apachi', 'अपाचे'] },
  { model: 'Hero Splendor Plus', color: 'orange', aliases: ['splendor plus', 'splendor', 'splender', 'isplendor', 'स्प्लेंडर', 'స్ప్లెండర్'] },
  { model: 'TVS Jupiter', color: 'blue', aliases: ['tvs jupiter', 'jupiter', 'जुपिटर'] },
  { model: 'Suzuki Access 125', color: 'blue', aliases: ['access 125', 'access', 'axess', 'एक्सेस'] },
  { model: 'Honda Shine', color: 'green', aliases: ['cb shine', 'honda shine', 'shine', 'sp 125', 'sp125', 'शाइन'] },
  { model: 'Royal Enfield Classic 350', color: 'orange', aliases: ['classic 350', 'royal enfield', 'bullet 350', 'bullet', 'enfield', 'बुलेट'] },
  { model: 'Bajaj Auto Rickshaw RE', color: 'green', aliases: ['auto rickshaw', 'autorickshaw', 'bajaj re', 'ape auto', 'auto', 'rickshaw'] },
  { model: 'Hero HF Deluxe', color: 'orange', aliases: ['hf deluxe', 'deluxe', 'passion pro', 'passion'] },
  { model: 'Yamaha FZ-S', color: 'blue', aliases: ['yamaha fz', 'fz-s', 'fzs', 'r15'] },
  { model: 'TVS XL100 Heavy Duty', color: 'green', aliases: ['tvs xl', 'xl 100', 'xl100', 'moped'] },
]

const HINGLISH_HUNDREDS: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  panch: 5,
  paanch: 5,
  che: 6,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
}

const HINGLISH_TENS: Record<string, number> = {
  das: 10,
  bees: 20,
  tees: 30,
  chalis: 40,
  chaalis: 40,
  pachaas: 50,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
}

const TELUGU_UNITS: Record<string, number> = {
  okati: 1,
  rendu: 2,
  moodu: 3,
  nalugu: 4,
  naalugu: 4,
  aidu: 5,
  aru: 6,
  aaru: 6,
  edu: 7,
  eedu: 7,
  enimidi: 8,
  tommidi: 9,
  padi: 10,
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function normalizeAsrTypos(text: string): string {
  let out = text
  // Map contextual Indian-English ASR mishearings for "labour" ONLY when paired with price/update cues
  // (and never when preceded by fluid words like "oil level" / "coolant level" / "fuel level").
  if (
    /\b(?:karo|kardo|kar do|change|fix|update|cheyyi|nahi|nai|nahin|rupees|rupaye|rs\.?|₹|\d+)\b/i.test(
      out,
    )
  ) {
    out = out.replace(
      /\b(?:(oil|coolant|fuel|petrol|brake|battery|water)\s+)?(level|leval|neighbor|neighbour|leber|laver|lebar)\b/gi,
      (full, fluidPrefix: string | undefined) => (fluidPrefix ? full : 'labour'),
    )
  }
  return out
}

export function normalizeHinglishNumbers(text: string): string {
  let normalized = normalizeAsrTypos(text).toLowerCase()
  // Compound Hindi/Hinglish hundreds + tens
  normalized = normalized.replace(
    /\b(ek|do|teen|char|chaar|panch|paanch|che|chhe|saat|aath|nau)\s+sau\s+(das|bees|tees|chalis|chaalis|pachaas|pachas|saath|sattar|assi|nabbe)\b/g,
    (_, h: string, t: string) => String((HINGLISH_HUNDREDS[h] ?? 0) * 100 + (HINGLISH_TENS[t] ?? 0)),
  )
  normalized = normalized.replace(
    /\b(ek|do|teen|char|chaar|panch|paanch|che|chhe|saat|aath|nau)\s+sau\b/g,
    (_, h: string) => String((HINGLISH_HUNDREDS[h] ?? 1) * 100),
  )
  // Compound Telugu hundreds (e.g. "rendu vandalu" -> 200, "aidu vanda" -> 500) & thousands
  normalized = normalized.replace(
    /\b(okati|rendu|moodu|nalugu|naalugu|aidu|aru|aaru|edu|eedu|enimidi|tommidi)\s+(?:vandalu|vandha|vanda)\b/g,
    (_, u: string) => String((TELUGU_UNITS[u] ?? 1) * 100),
  )
  normalized = normalized.replace(
    /\b(?:oka|okati)\s+(?:veyyi|veyi|velu)\b/g,
    '1000',
  )
  normalized = normalized.replace(
    /\b(rendu|moodu|nalugu|naalugu|aidu|aru|aaru|edu|eedu|enimidi|tommidi)\s+velu\b/g,
    (_, u: string) => String((TELUGU_UNITS[u] ?? 1) * 1000),
  )
  normalized = normalized.replace(/\b(?:oka\s+)?(?:veyyi|veyi)(?=\s*(?:rupayalu|rupees|rupaye|rs\.?|₹)\b)/g, '1000')
  normalized = normalized.replace(/\boka\s+(?:veyyi|veyi)\b/g, '1000')
  normalized = normalized.replace(/\b(?:vandalu|vandha|vanda)\b/g, '100')
  normalized = normalized.replace(/\b(?:ek\s+)?hazaar\b/g, '1000')
  normalized = normalized.replace(/\bsau\b/g, '100')
  normalized = normalized.replace(
    /\b(das|bees|tees|chalis|chaalis|pachaas|pachas|saath|sattar|assi|nabbe)\b/g,
    (_, t: string) => String(HINGLISH_TENS[t] ?? 0),
  )
  normalized = normalized.replace(
    /\b(okati|rendu|moodu|nalugu|naalugu|aidu|aru|aaru|edu|eedu|enimidi|tommidi|padi)\b/g,
    (_, u: string) => String(TELUGU_UNITS[u] ?? 0),
  )
  return normalized
}

export function maskNonPriceTokens(text: string): string {
  let masked = normalizeHinglishNumbers(text)
  // Mask full Indian registration plates including spaced 4-digit endings (e.g. TS09 9988, TS 09 44 21, AP 28 AB 7712)
  masked = masked.replace(
    /\b[a-z]{2}\s*[-]?\s*\d{1,2}\s*(?:[a-z]{1,3}\s*)?(?:\d{4}|\d{2}\s+\d{2})\b/gi,
    (m) => ' '.repeat(m.length),
  )
  // Mask vehicle model + 4-digit plate pairs (e.g. "Activa 3344", "Pulsar 8877")
  masked = masked.replace(
    /\b(?:pulsar|pulser|palsar|activa|aktiva|apache|apachi|splendor|splender|jupiter|access|shine|bullet|classic|deluxe|auto|fz|xl)\s+\d{4}\b/gi,
    (m) => ' '.repeat(m.length),
  )
  // Mask clock times & hour durations (e.g. "5 baje", "5:30 pm", "2 ghante", "6 gante")
  masked = masked.replace(
    /\b\d{1,2}(?::\d{2})?\s*(?:am|pm|baje|gante|ghante|hours?|hrs?|o'clock)\b/gi,
    (m) => ' '.repeat(m.length),
  )
  // Mask oil viscosity & electrical specs so 10w30 / 20w50 / 12v never parse as prices
  masked = masked.replace(/\b(?:10w-?30|10w-?40|20w-?50|15w-?40|12v|35w|4ah|5ah|xl100|rtr\s*160|rtr\s*200)\b/gi, (m) => ' '.repeat(m.length))
  // Mask bike model numbers so Pulsar 150 / Activa 6G / Classic 350 never parse as prices
  masked = masked.replace(
    /\b(?:pulsar|pulser|palsar|apache|apachi|rtr|classic|bullet|access|shine|sp|fz|jupiter|duke)\s*(?:125|150|160|180|200|220f?|350|100)\b/gi,
    (m) => ' '.repeat(m.length),
  )
  // Mask standalone 4-digit plate numbers unless preceded/followed by explicit currency or labour cues
  masked = masked.replace(
    /(?<![₹]\s*)(?<!\b(?:rs|inr|labour|labor|service|price|rate|charge|bill|total)\s*)\b\d{4}\b(?!\s*(?:₹|rs\.?|rupees?|rupaye|rupayalu|\/-)\b)/gi,
    (m) => ' '.repeat(m.length),
  )
  return masked
}

export function extractSpokenPrice(snippet: string): number | null {
  const cleaned = maskNonPriceTokens(snippet)
  const match = cleaned.match(/(?:₹|rs\.?|inr)?\s*(\d{2,4})\s*(?:₹|rs\.?|rupaye|rupees|\/-)?\b/i)
  if (!match) return null
  const value = Number.parseInt(match[1], 10)
  if (!Number.isFinite(value) || value < 10 || value > 25000) return null
  return value
}

export function detectVehicleModel(text: string): DetectedVehicle | null {
  const lower = text.toLowerCase()
  const sorted = VEHICLE_PATTERNS.flatMap((entry) =>
    entry.aliases.map((alias) => ({ entry, alias })),
  ).sort((a, b) => b.alias.length - a.alias.length)

  for (const { entry, alias } of sorted) {
    if (/[^\x00-\x7F]/.test(alias)) {
      if (lower.includes(alias.toLowerCase())) {
        return { model: entry.model, color: entry.color }
      }
      continue
    }
    const regex = new RegExp(`\\b${escapeRegex(alias)}\\b`, 'i')
    if (regex.test(lower)) {
      return { model: entry.model, color: entry.color }
    }
  }
  return null
}

const FUZZY_STOP_WORDS = new Set([
  'pulsar', 'pulser', 'activa', 'apache', 'splendor', 'jupiter', 'bullet', 'classic', 'access', 'deluxe', 'shine',
  'badla', 'badlo', 'badal', 'badalna', 'lagao', 'daalo', 'pettu', 'petteseyi', 'veseyi', 'marchu', 'marchali', 'marcheyi',
  'cheyyi', 'kholo', 'batao', 'dikhao', 'choodu', 'chudu', 'chupinchu', 'history', 'memory', 'record', 'khata',
  'customer', 'number', 'phone', 'mobile', 'whatsapp', 'approve', 'approved', 'confirm', 'payment', 'settled',
  'cleared', 'received', 'rupees', 'rupaye', 'rupayalu', 'dabbulu', 'paisalu', 'hazaar', 'vandalu', 'pichli', 'pichla',
  'previous', 'khatam', 'kharab', 'kharaab', 'broken', 'damaged', 'taka', 'lava', 'podu', 'maathu', 'kavali',
  'poyindi', 'chahiye', 'needed', 'replace', 'change', 'install', 'include', 'mechanic', 'workshop', 'admin',
  'nikal', 'galti', 'karwana', 'padega', 'maadu', 'haaku', 'badlisu', 'torisu', 'kotru', 'aythu', 'hesaru',
  'sanje', 'rakho', 'bhejo', 'ghante', 'shaam', 'subah', 'evening', 'morning', 'ready', 'deadline', 'duddu',
  'coffee', 'paani', 'khana', 'lekar', 'leke', 'aaja', 'bhai', 'hello', 'weight', 'close', 'raha', 'usko',
  'theek', 'shuru', 'hisab', 'kitna', 'total', 'wapas', 'summary', 'scanner', 'agla', 'pehle', 'chahiye',
])

function normalizePhonetic(word: string): string {
  return word
    .toLowerCase()
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/([a-z])\1+/g, '$1')
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (Math.abs(m - n) > 2) return 99
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let d = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, dp[i - 2][j - 2] + 1)
      }
      dp[i][j] = d
    }
  }
  return dp[m][n]
}

function extractClausePrice(
  maskedForPrice: string,
  start: number,
  end: number,
  defaultPrice: number,
): { price: number; hasExplicitPrice: boolean } {
  const afterSlice = maskedForPrice.slice(end, Math.min(maskedForPrice.length, end + 40)).split(/[,.;]/)[0]
  const beforeSlice = maskedForPrice.slice(Math.max(0, start - 18), start).split(/[,.;]/).pop() ?? ''

  const afterPriceMatch = afterSlice.match(
    /^\s*(?:(?:jal|toot|tut|kat|ghis)\s+gaya|karwana\s+(?:hai|padega|chahiye)|badalna\s+(?:hai|padega)|(?:kharab|khatam|kharaab|damage|damaged|broken|worn|loose|badal(?:na|do)?|badlisu|haaku|haku|maadu|madu|taka|lava|podu|maathu|lagao|laga(?:\s+do)?|daal(?:o|\s+do)?|pettu|petteseyi|veseyi|veyyi|marcheyi|marchali|kavali|poyindi|chahiye|replace|change|needed|new)\s*(?:hai|ho\s+gaya)?|ka|ke|ki|for|at|rs\.?|₹|charge|is|:|=)?\s*(?:₹|rs\.?)?\s*(\d{2,4})\b(?:\s*(?:ka|rs\.?|rupaye|rupees|\/-))?/i,
  )
  const beforePriceMatch = beforeSlice.match(/(?:₹|rs\.?)?\s*(\d{2,4})\s*(?:ka|ke|ki|wala|wali)?\s*$/i)

  const rawPriceStr = afterPriceMatch?.[1] ?? beforePriceMatch?.[1]
  const parsedPrice = rawPriceStr ? Number.parseInt(rawPriceStr, 10) : NaN
  const hasExplicitPrice = Number.isFinite(parsedPrice) && parsedPrice >= 10 && parsedPrice <= 25000
  return {
    price: hasExplicitPrice ? parsedPrice : defaultPrice,
    hasExplicitPrice,
  }
}

export function findCatalogParts(
  text: string,
  liveStock?: LiveStockPartEntry[],
): MatchedCatalogPart[] {
  const normalized = normalizeHinglishNumbers(text)
  const maskedForPrice = maskNonPriceTokens(text)

  const liveById = new Map<string, LiveStockPartEntry>()
  const knownIds = new Set(PARTS_CATALOG.map((p) => p.id))
  const effectiveCatalog: Array<{ part: CatalogPart; stockOut: boolean; isCustom: boolean }> = []

  if (liveStock && liveStock.length > 0) {
    for (const entry of liveStock) {
      liveById.set(entry.id, entry)
    }
  }

  for (const basePart of PARTS_CATALOG) {
    const liveMatch =
      liveById.get(basePart.id) ??
      liveStock?.find(
        (s) => s.name.trim().toLowerCase() === basePart.name.trim().toLowerCase(),
      )
    if (liveMatch) {
      const mergedAliases = Array.from(
        new Set([
          liveMatch.name.trim().toLowerCase(),
          ...(liveMatch.aliases ?? []).map((a) => a.trim().toLowerCase()).filter(Boolean),
          ...basePart.aliases,
        ]),
      )
      effectiveCatalog.push({
        part: {
          ...basePart,
          name: liveMatch.name.trim() || basePart.name,
          defaultPrice: liveMatch.price > 0 ? liveMatch.price : basePart.defaultPrice,
          aliases: mergedAliases,
        },
        stockOut: !liveMatch.inStock,
        isCustom: false,
      })
    } else {
      effectiveCatalog.push({ part: basePart, stockOut: false, isCustom: false })
    }
  }

  // Append custom user-added stock parts (highest priority match)
  if (liveStock && liveStock.length > 0) {
    for (const custom of liveStock) {
      if (knownIds.has(custom.id)) continue
      const alreadyMatched = effectiveCatalog.some(
        (c) => c.part.name.toLowerCase() === custom.name.trim().toLowerCase(),
      )
      if (alreadyMatched || !custom.name.trim()) continue
      const customAliases = Array.from(
        new Set([
          custom.name.trim().toLowerCase(),
          ...(custom.aliases ?? []).map((a) => a.trim().toLowerCase()).filter(Boolean),
        ]),
      )
      effectiveCatalog.push({
        part: {
          id: custom.id,
          name: custom.name.trim(),
          defaultPrice: custom.price > 0 ? custom.price : 150,
          category: 'part',
          detail: 'Shop stock item · 1 pc',
          aliases: customAliases,
          commonStockOrder: !custom.inStock,
        },
        stockOut: !custom.inStock,
        isCustom: true,
      })
    }
  }

  const candidates = effectiveCatalog
    .flatMap(({ part, stockOut, isCustom }) =>
      part.aliases.map((alias) => ({ part, alias: alias.toLowerCase(), stockOut, isCustom })),
    )
    .sort((a, b) => Number(b.isCustom) - Number(a.isCustom) || b.alias.length - a.alias.length)

  const consumed = new Array<boolean>(normalized.length).fill(false)
  const matchedPartIds = new Set<string>()
  const matches: MatchedCatalogPart[] = []

  // Pass 1: exact boundary / Telugu script matching
  for (const { part, alias, stockOut } of candidates) {
    if (matchedPartIds.has(part.id)) continue
    const hasNonAscii = /[^\x00-\x7F]/.test(alias)
    const regex = hasNonAscii
      ? new RegExp(`(?:^|[\\s,.;:!?()'"-])${escapeRegex(alias)}(?=$|[\\s,.;:!?()'"-])`, 'ig')
      : new RegExp(`\\b${escapeRegex(alias)}\\b`, 'ig')
    let hit: RegExpExecArray | null
    while ((hit = regex.exec(normalized)) !== null) {
      const leadingBoundary = hasNonAscii && hit[0].length > alias.length ? hit[0].indexOf(alias) : 0
      const start = hit.index + Math.max(0, leadingBoundary)
      const end = start + alias.length
      let overlaps = false
      for (let i = start; i < end; i++) {
        if (consumed[i]) {
          overlaps = true
          break
        }
      }
      if (overlaps) continue

      for (let i = start; i < end; i++) consumed[i] = true
      matchedPartIds.add(part.id)

      const { price, hasExplicitPrice } = extractClausePrice(
        maskedForPrice,
        start,
        end,
        part.defaultPrice,
      )
      matches.push({
        part,
        matchedAlias: hit[0],
        price,
        hasExplicitPrice,
        index: start,
        stockOut,
      })
      break
    }
  }

  // Pass 2: lightweight phonetic + Damerau-Levenshtein fallback on unconsumed >= 5-char tokens
  const fuzzyAliases = candidates.filter(
    (c) => !/[^\x00-\x7F]/.test(c.alias) && !c.alias.includes(' ') && c.alias.length >= 5,
  )
  const wordRegex = /\b[a-z]{5,18}\b/g
  let wordHit: RegExpExecArray | null
  while ((wordHit = wordRegex.exec(normalized)) !== null) {
    const token = wordHit[0]
    if (token.length < 5 || FUZZY_STOP_WORDS.has(token)) continue
    const start = wordHit.index
    const end = start + token.length
    let overlaps = false
    for (let i = start; i < end; i++) {
      if (consumed[i]) {
        overlaps = true
        break
      }
    }
    if (overlaps) continue

    const phonToken = normalizePhonetic(token)
    let best: { part: CatalogPart; alias: string; stockOut: boolean; dist: number } | null = null
    for (const cand of fuzzyAliases) {
      if (matchedPartIds.has(cand.part.id)) continue
      const maxDist = cand.alias.length >= 7 ? 2 : 1
      const rawDist = damerauLevenshtein(token, cand.alias)
      const phonDist = damerauLevenshtein(phonToken, normalizePhonetic(cand.alias))
      const dist = Math.min(rawDist, phonDist)
      if (dist <= maxDist && (!best || dist < best.dist)) {
        best = { ...cand, dist }
      }
    }

    if (best) {
      for (let i = start; i < end; i++) consumed[i] = true
      matchedPartIds.add(best.part.id)
      const { price, hasExplicitPrice } = extractClausePrice(
        maskedForPrice,
        start,
        end,
        best.part.defaultPrice,
      )
      matches.push({
        part: best.part,
        matchedAlias: token,
        price,
        hasExplicitPrice,
        index: start,
        stockOut: best.stockOut,
      })
    }
  }

  // Pass 2b: multi-word fuzzy fallback for custom stock items (allows minor Chrome ASR spelling drift)
  const wordSpans: Array<{ word: string; start: number; end: number }> = []
  const spanRegex = /\b[a-z0-9]{2,18}\b/g
  let spanHit: RegExpExecArray | null
  while ((spanHit = spanRegex.exec(normalized)) !== null) {
    wordSpans.push({
      word: spanHit[0],
      start: spanHit.index,
      end: spanHit.index + spanHit[0].length,
    })
  }
  for (const cand of candidates) {
    if (!cand.isCustom || matchedPartIds.has(cand.part.id)) continue
    const aliasTokens = cand.alias.split(/\s+/).filter((t) => t.length >= 2)
    if (aliasTokens.length < 2 || wordSpans.length < aliasTokens.length) continue
    for (let w = 0; w <= wordSpans.length - aliasTokens.length; w++) {
      let overlaps = false
      let allMatch = true
      for (let k = 0; k < aliasTokens.length; k++) {
        const ws = wordSpans[w + k]
        for (let i = ws.start; i < ws.end; i++) {
          if (consumed[i]) {
            overlaps = true
            break
          }
        }
        if (overlaps) {
          allMatch = false
          break
        }
        const aTok = aliasTokens[k]
        const wTok = ws.word
        const maxD = aTok.length >= 5 ? 1 : aTok.length >= 3 ? 1 : 0
        const rawD = damerauLevenshtein(wTok, aTok)
        const phonD = damerauLevenshtein(normalizePhonetic(wTok), normalizePhonetic(aTok))
        if (Math.min(rawD, phonD) > maxD) {
          allMatch = false
          break
        }
      }
      if (allMatch) {
        const start = wordSpans[w].start
        const end = wordSpans[w + aliasTokens.length - 1].end
        for (let i = start; i < end; i++) consumed[i] = true
        matchedPartIds.add(cand.part.id)
        const { price, hasExplicitPrice } = extractClausePrice(
          maskedForPrice,
          start,
          end,
          cand.part.defaultPrice,
        )
        matches.push({
          part: cand.part,
          matchedAlias: normalized.slice(start, end),
          price,
          hasExplicitPrice,
          index: start,
          stockOut: cand.stockOut,
        })
        break
      }
    }
  }

  return matches.sort((a, b) => a.index - b.index)
}
