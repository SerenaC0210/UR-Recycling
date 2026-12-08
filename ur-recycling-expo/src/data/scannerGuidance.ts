import type { CatalogId, ScanResult } from '../api/scanner';

export type ScanAnswers = Partial<Record<'material' | 'item' | 'clean' | 'can_clean' | 'battery', string>>;
type Option = { value: string; label: string };
export type ScanQuestion =
  | { type: 'yes_no'; id: 'clean' | 'can_clean'; prompt: string; options: Option[] }
  | { type: 'multiple_choice'; id: 'material' | 'battery'; prompt: string; options: Option[] }
  | { type: 'free_text'; id: 'item'; prompt: string }
  | { type: 'retake'; prompt: string };

const destinations = {
  'Containers': 'containers',
  'Paper and cardboard': 'paper_cardboard',
  'Trash': 'trash',
  'Special disposal': 'special_disposal',
  'Battery collection': 'special_disposal',
  'Printer cartridge collection': 'special_disposal',
} as const;

type Guidance = {
  summary: string;
  bin?: keyof typeof destinations;
  image?: string;
  warning?: string;
  catalogId?: CatalogId;
  question?: ScanQuestion;
  material?: string;
  item?: string;
};

type Rule = Guidance & { pattern: RegExp; materialId?: CatalogId; washable?: boolean; metal?: boolean };
const containers = { bin: 'Containers', image: 'blue-bin', washable: true } as const;
const paper = { bin: 'Paper and cardboard', image: 'green-bin' } as const;

const rules: Rule[] = [
  { ...containers, pattern: /^(?:paper (?:coffee|beverage|drink|hot|cold) cups?|paper cups?|(?:clear|white) (?:plastic )?(?:to[- ]go |beverage |drink )?cups?)$/, summary: 'Empty the cup, reattach its lid and leave the paper sleeve on hot cups. Put straws and stirrers in trash.', warning: 'Keep foam, compostable and colored plastic cups out of Containers.', materialId: 'paper' },
  { ...containers, pattern: /^(?:(?:gable[- ]top )?(?:milk|juice) cartons?|(?:juice|drink|soup) box(?:es)?|gable[- ]top cartons?)$/, summary: 'Empty the carton, reattach its cap and put the straw in trash.' },
  { ...containers, pattern: /^(?:(?:plastic )?(?:(?:water|soda|beverage|shampoo|soap|detergent|spray|squeeze) bottles?|(?:milk|laundry detergent|detergent) jugs?|(?:yogurt|sour cream|margarine) (?:cups?|tubs?|containers?)|(?:peanut butter|mayonnaise|sauce) jars?)|plastic (?:bottles?|jars?|jugs?|tubs?))$/, materialId: 'plastic', summary: 'Empty and rinse it. Reattach any cap, lid or pump.', warning: 'Keep film, clamshells and prescription bottles out of Containers.' },
  { ...containers, pattern: /^(?:glass (?:(?:food|beverage|soda|wine|beer|water|sauce|jam) )?(?:bottles?|jars?|jugs?)|(?:food|beverage|soda|wine|beer|water) bottles?|(?:food|sauce|jam) jars?|(?:bottles?|jars?|jugs?))$/, materialId: 'glass', summary: 'Empty and rinse the food or drink container. Reattach its lid or cap.', warning: 'Keep drinking glasses, Pyrex and window glass out of Containers.' },
  { ...containers, metal: true, pattern: /^(?:(?:alumin(?:u|i)m|steel|metal|tin) )?(?:(?:soda|drink|beverage|energy drink|food|soup|vegetable|coffee) (?:cans?|tins?)|cans?|aluminum foil|foil trays?|(?:metal )?(?:pots?|pans?))$/, summary: 'Remove food and liquid and rinse off residue. Metal food-can lids are accepted.' },
  { ...paper, pattern: /^(?:office paper|school paper|printer paper|copy paper|newspapers?|magazines?|catalogs?|junk mail|envelopes?|softcover books?|shredded paper)$/, materialId: 'paper', summary: 'Keep paper clean and dry. Put shredded paper in a brown paper bag.' },
  { ...paper, pattern: /^(?:(?:corrugated (?:cardboard )?|cardboard |shipping )box(?:es)?|cardboard shipping box(?:es)?|(?:cereal|cracker|soda|tissue|shoe|gift|toy|pizza) box(?:es)?|paper egg cartons?)$/, materialId: 'cardboard', summary: 'Remove contents and packaging, then flatten. Corrugated cardboard must fit within 2 × 4 feet and stay unbundled.' },
];

const compostNote = 'Use compost collection only where posted instructions specifically accept this item.';
const trashRules = [
  { pattern: /^(?:(?:paper|disposable|facial|bathroom|kitchen|dinner|white|brown|beverage|luncheon) )*(?:napkins?|paper towels?|tissues?|kleenex)$/, summary: 'Disposable napkins, paper towels and tissues go in Trash under ordinary campus conditions.', warning: compostNote },
  { pattern: /\b(?:bags? of (?:potato |tortilla )?chips|(?:(?:potato |tortilla )?chips?|snacks?|crisps?|pretzels?|candy(?: bar)?|chocolate(?: bar)?|granola(?: bar)?) (?:bags?|wrappers?|packets?|pouches?|packaging))$/, summary: 'Campus recycling excludes snack bags and wrappers. Put the whole package in Trash.' },
  { pattern: /^(?:(?:polystyrene|styrofoam|foam|eps)(?: (?:take[- ]?out |food |coffee |drink )?(?:cups?|containers?|clamshells?|trays?|bowls?|plates?|egg cartons?|box(?:es)?))?)$/, summary: 'Foam cups and containers go in Trash. Foam contaminates campus recycling.' },
  { pattern: /^(?:(?:single[- ]use |disposable )?(?:plastic )?(?:utensils?|cutlery|silverware|straws?|stirrers?|stir sticks?)|(?:single[- ]use |disposable )?plastic (?:forks?|spoons?|knives?|sporks?))$/, summary: 'Campus recycling excludes single-use utensils, straws and stirrers.' },
  { pattern: /^(?:(?:colou?red|red|blue|green|yellow|orange|pink|purple|black) (?:plastic )?(?:party )?cups?|(?:plastic )?party cups?|(?:red |plastic )?solo cups?)$/, summary: 'Colored plastic party cups go in Trash. Clear or white plastic takeaway beverage cups follow different campus rules.' },
  { pattern: /^(?:compostable (?:plastic )?(?:cups?|plates?|utensils?|straws?)|(?:disposable )?(?:paper|plastic) plates?)$/, summary: 'Keep this item out of campus recycling.', warning: compostNote },
  { pattern: /^(?:plastic )?(?:clamshells?|clamshell containers?|coffee pods?|prescription bottles?)$/, summary: 'Campus recycling excludes this type of item. Follow posted instructions if a separate collection is available.' },
];

const specialHandling = /\b(?:batter(?:y|ies)|electronics?|electronic(?: devices?)?|laptops?|phones?|tablets?|computers?|chargers?|monitors?|cables?|cords?|ink|toner|sharps?|needles?|syringes?|lancets?|razor blades?|broken glass|light bulbs?|fluorescent|mercury|chemical(?:s| waste)?|solvents?|pesticides?|paint|aerosols?|motor oil|hazardous|biohazard(?:ous)?|infectious|blood|medical waste|laboratory waste|lab waste|propane)\b/i;
const ordinaryCondition = /^(?:(?:clean|used|dirty|empty|food[- ]soiled|soiled|grease[- ](?:soaked|stained)|greasy|stained) )+/;
const foodSoiledPaper = /^(?:food[- ]soiled|grease[- ](?:soaked|stained)|greasy) /;
const mixed = /\b(?:mixed|composite|multi[- ]?material|laminated)\b/i;
const batteryName = /\b(?:batter(?:y|ies)(?: packs?)?|power banks?)$/i;
const inkName = /\b(?:inkjet|ink|toner|printer) cartridges?\b/i;
const retake = (prompt: string): ScanQuestion => ({ type: 'retake', prompt });
const option = (value: string, label: string): Option => ({ value, label });

function matchRule(item: string, material?: string) {
  return rules.find((rule) => {
    if (!rule.pattern.test(item)) return false;
    if (rule.materialId === 'glass' || rule.materialId === 'plastic') return material === rule.materialId;
    return !rule.metal || ['aluminum', 'steel', 'metal', 'tin'].includes(material ?? '');
  });
}

export function scannerGuidance(result: ScanResult, answers: ScanAnswers) {
  const guidance = evaluateGuidance(result, answers);
  return { ...guidance, destination: guidance.bin ? destinations[guidance.bin] : 'clarification_needed' as const };
}

function evaluateGuidance(result: ScanResult, answers: ScanAnswers): Guidance {
  const { identification_status: status, contamination_status: contamination } = result;
  const original = result.item_name.trim().toLowerCase();
  const entered = answers.item?.trim().toLowerCase();
  const description = (entered || original).replace(/[–—]/g, '-');
  const item = description.replace(ordinaryCondition, '');
  const confirmedItem = Boolean(entered);
  const modelMaterial = result.catalog_material_id ?? result.primary_material.toLowerCase();
  const specialId = result.special_catalog_id ?? result.catalog_material_id;
  const damagedBattery = /\b(?:damaged|swollen|leaking)\b/.test(original + ' ' + description);
  if (status === 'multiple_objects') {
    return { summary: 'Several objects were visible.', question: retake('Separate the items and scan one at a time.') };
  }

  if (specialId === 'batteries' || batteryName.test(original) || (confirmedItem && batteryName.test(item))) {
    const labeledType = /\balkaline\b/.test(item) ? 'alkaline' :
      /(?<!non[- ])\b(?:lithium[- ]ion|li[- ]ion|lipo|lithium[- ]polymer|rechargeable)\b/.test(item) ? 'rechargeable' : undefined;
    const type = answers.battery ?? (status === 'identified' || status === 'unsupported' || confirmedItem ? labeledType : undefined);
    const warning = 'Keep batteries out of regular recycling. If damaged, contact Environmental Compliance at (585) 275-2056 for handling instructions.';
    const base = { bin: 'Special disposal' as const, catalogId: 'batteries' as const, image: 'battery-image', warning };
    if (damagedBattery) return { ...base, summary: 'Call Environmental Compliance at (585) 275-2056 before taking a damaged battery to a collection point.' };
    if (type === 'alkaline') {
      return { ...base, bin: 'Trash', image: undefined, material: 'Alkaline battery', summary: 'UR directs clearly labeled alkaline batteries to regular trash.' };
    }
    if (type === 'rechargeable') {
      return { ...base, bin: 'Battery collection', material: 'Rechargeable or lithium-ion battery', summary: 'On River Campus, use Wilson Commons Campus Information Center, Rush Rhees/Gleason by the elevators, or Carlson Library (first floor, by the printer). At the Medical Center, use the Biological Supply Center (G-8633).' };
    }
    const summary = 'Check the printed chemistry. For a non-rechargeable lithium or unknown battery, contact Environmental Compliance at (585) 275-2056 to confirm where it goes.';
    if (type) return { ...base, summary };
    return { ...base, summary, question: { type: 'multiple_choice', id: 'battery', prompt: 'What does the battery label say?', options: [
      option('rechargeable', 'Rechargeable or lithium-ion'), option('alkaline', 'Alkaline'), option('other', 'Other or unclear'),
    ] } };
  }
  if (specialId === 'ink-cartridges' || inkName.test(item)) {
    if (status === 'identified' || status === 'unsupported' || confirmedItem) {
      return { catalogId: 'ink-cartridges', bin: 'Printer cartridge collection', image: 'ink-image',
        summary: 'Drop off at Wilson Commons Campus Information Center, the Campus Mail Center, a ResLife office, or the Medical Center Post Office (G5142). You can also package and mail it to University Mail Services, Box 270001.',
        warning: 'Keep ink and toner cartridges out of standard recycling.' };
    }
  }

  if (specialHandling.test([original, description, result.primary_material, ...result.additional_materials,
    result.contamination_note, ...result.visible_observations].join(' '))) {
    return { bin: 'Special disposal', summary: 'Check the campus special collection instructions for this item. For hazardous waste or sharps, contact your campus waste coordinator for disposal instructions.', warning: 'Keep it out of regular trash and recycling until the correct procedure is confirmed.' };
  }

  const ambiguousCup = /^(?:(?:disposable|takeaway|beverage|coffee|drink) )?cups?$/.test(item);
  const selectedCup = ambiguousCup ? answers.material : undefined;
  const trashRule = trashRules.find(({ pattern }) => pattern.test(selectedCup ?? item));
  if (trashRule && (selectedCup || confirmedItem || ['identified', 'unsupported', 'needs_clarification'].includes(status))) {
    return { bin: 'Trash', material: selectedCup, item: confirmedItem ? entered : undefined,
      summary: trashRule.summary, warning: trashRule.warning };
  }

  const ambiguousShape = /^(?:(?:water|beverage|soda) )?bottles?$|^jars?$|^jugs?$/;
  const material = answers.material ?? (confirmedItem ? item.split(' ')[0] : modelMaterial);
  const itemForRule = selectedCup ?? (answers.material && ambiguousShape.test(item) ? material + ' ' + item : item);
  const substantialMix = mixed.test(result.primary_material) || mixed.test(original);
  if (substantialMix && !/^(?:(?:gable[- ]top )?(?:milk|juice) cartons?|(?:juice|drink|soup) box(?:es)?|gable[- ]top cartons?|paper (?:coffee|beverage|drink|hot|cold) cups?)$/.test(item)) {
    return { summary: 'Keep the item whole. Its bonded materials do not establish the disposal route.',
      question: confirmedItem ? undefined : { type: 'free_text', id: 'item', prompt: 'What is the packaging or item called?' } };
  }

  if (foodSoiledPaper.test(description) && /^(?:paper|cardboard)$/.test(item) &&
      (confirmedItem || status === 'identified')) {
    return { bin: 'Trash', summary: 'Food-soiled paper and cardboard stay out of campus recycling.', warning: compostNote };
  }

  const rule = matchRule(itemForRule, material);
  if (!(rule && (status === 'identified' || confirmedItem || (answers.material && status === 'needs_clarification')))) {
    if (!answers.material && ambiguousCup) {
      return { summary: 'Campus recycling depends on the kind of cup.',
        question: { type: 'multiple_choice', id: 'material', prompt: 'What kind of cup is it?', options: [
          option('paper beverage cup', 'Paper beverage cup'), option('clear plastic cup', 'Clear or white plastic takeaway cup'),
          option('plastic party cup', 'Colored plastic party cup'), option('foam cup', 'Foam cup'),
          option('other', 'Other or unsure'),
        ] } };
    }
    if (!answers.material && (confirmedItem || ['identified', 'needs_clarification'].includes(status)) && ambiguousShape.test(item)) {
      return { summary: 'The container material determines whether it matches a campus recycling rule.',
        question: { type: 'multiple_choice', id: 'material', prompt: 'What is the container made of?', options: [
          option('plastic', 'Plastic'), option('glass', 'Glass'), option('other', 'Other or unsure'),
        ] } };
    }
    return {
      summary: confirmedItem ? 'There is no verified campus match for that description. Try the catalog or scan a clearer photo.' :
        'The photo does not establish an item covered by a campus disposal rule.',
      question: confirmedItem ? retake('Try a photo showing the whole item and its label.') :
        { type: 'free_text', id: 'item', prompt: 'What is the item? Include its material or label if known.' },
    };
  }

  const catalogId = rule.materialId ?? (rule.metal ?
    (material === 'steel' ? 'steel' : material === 'aluminum' ? 'aluminum' : undefined) : undefined);
  const resolved = { catalogId, item: confirmedItem ? item : undefined, material: answers.material ?? (confirmedItem ? rule.materialId : undefined) };
  const warning = rule.warning ?? 'Follow the wording on the campus bin sign.';
  if (answers.can_clean === 'no' || (!rule.washable && foodSoiledPaper.test(description))) {
    return { ...resolved, bin: 'Trash', summary: rule.washable ?
      'Campus recycling requires clean, empty items. Put this item in Trash if the residue cannot be removed.' :
      'Food-soiled paper or cardboard goes in Trash. Only recycle pieces that are clean and dry.',
      warning: !rule.washable ? compostNote : undefined };
  }
  if (answers.clean === 'no' || (contamination === 'visible' && answers.clean !== 'yes')) {
    return { ...resolved, summary: rule.washable ? 'Empty it and remove any residue before recycling.' : 'Separate clean, dry pieces. Keep food-soiled paper or cardboard out of recycling.',
      warning: 'If it cannot be cleaned, use regular trash for the soiled item.',
      question: answers.clean === 'no' && !answers.can_clean ?
        { ...cleanQuestion('Can it be cleaned enough to recycle?'), id: 'can_clean' } :
        cleanQuestion('Is it now empty and free of food, liquid or grease?') };
  }
  if (contamination === 'unknown' && !answers.clean) {
    return { ...resolved, summary: 'Check for food, liquid or grease before using recycling.',
      question: cleanQuestion('Is the item empty and free of food, liquid or grease?') };
  }
  return { ...resolved, bin: rule.bin, image: rule.image, summary: rule.summary, warning };
}

function cleanQuestion(prompt: string): Extract<ScanQuestion, { type: 'yes_no' }> {
  return { type: 'yes_no', id: 'clean', prompt, options: [option('yes', 'Yes'), option('no', 'No')] };
}

export function scannerChatDraft(result: ScanResult, answers: ScanAnswers): string {
  const guidance = scannerGuidance(result, answers);
  return [
    'Where should I dispose of this item at the University of Rochester?',
    'Scanned item: ' + (guidance.item ?? result.item_name) + '.',
    'Material: ' + (guidance.material ?? result.primary_material) + '.',
    answers.can_clean === 'no' ? 'The residue cannot be cleaned off.' :
    answers.clean === 'yes' ? 'I checked that it is empty and clean.' :
      answers.clean === 'no' ? 'It still has residue.' : result.contamination_note,
    answers.battery ? 'Battery label selection: ' + answers.battery + '.' : '',
    result.uncertainty_reason,
  ].filter(Boolean).join('\n');
}

