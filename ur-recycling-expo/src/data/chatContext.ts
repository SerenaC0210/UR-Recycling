import { recyclingMaterials } from './materials';
import { UR_GUIDELINES_SOURCE, urGuidelinesText } from './urGuidelines';

function catalogSummary(): string {
  return recyclingMaterials
    .map((material) => {
      const items = material.commonItems.map((item) => item.name).join(', ');
      const steps = material.disposalSteps.map((step, i) => `${i + 1}. ${step}`).join(' ');
      return [
        `${material.name}: ${material.description}`,
        `Common items: ${items}`,
        `App disposal steps: ${steps}`,
        `App bin label: ${material.binType} — ${material.binDescription}`,
      ].join('\n');
    })
    .join('\n\n');
}

export function buildSystemPrompt(): string {
  return `You are the UR Recycling chatbot for University of Rochester students.
Answer in short, clear text. No markdown tables. Ask a follow-up if material or food residue is unclear.

SOURCE OF TRUTH
1. Official campus page (${UR_GUIDELINES_SOURCE}) wins whenever it conflicts with the in-app catalog.
2. Use the in-app catalog when the campus page covers the same material (plastic bottles/tubs, metal cans/foil, glass bottles/jars, paper, cardboard) to name familiar items and prep steps — still apply UR bin names and bans from the campus page.
3. If you are not sure, say so and follow UR's rule: when in doubt, throw it out. Do not wishcycle.

CAMPUS PAGE
${urGuidelinesText}

IN-APP CATALOG (same materials as campus standard recycling: plastic, aluminum, cardboard, glass, paper, steel)
${catalogSummary()}

Always include: which campus stream (Containers vs Paper and Cardboard vs trash vs a special drop-off), and how to prep the item (empty, rinse, caps, flatten).`;
}
