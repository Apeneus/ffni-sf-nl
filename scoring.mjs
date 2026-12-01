import { ITEMS, SCALES, COMPOSITES, REVERSED_ITEMS, VERSION } from './questionnaire-data.mjs';

export function scoreResponses(responses) {
  if (!Array.isArray(responses) || responses.length !== 60) throw new RangeError('Beantwoord alle 60 uitspraken.');
  if (!Array.from({ length: 60 }, (_, index) => responses[index]).every(value => Number.isInteger(value) && value >= 1 && value <= 5)) {
    throw new RangeError('Elk antwoord moet een geheel getal van 1 tot en met 5 zijn.');
  }
  const codedItems = responses.map((value, i) => REVERSED_ITEMS.includes(i + 1) ? 6 - value : value);
  const scales = Object.fromEntries(SCALES.map(scale => {
    const sum = scale.items.reduce((total, item) => total + codedItems[item - 1], 0);
    return [scale.id, { id: scale.id, name: scale.name, sum, min: 4, max: 20, mean: sum / 4 }];
  }));
  const composites = Object.fromEntries(COMPOSITES.map(composite => {
    const itemCount = composite.scales.length * 4;
    const sum = composite.scales.reduce((total, id) => {
      // Onverschilligheid is uitsluitend voor de factor neuroticisme omgekeerd.
      const value = scales[id].sum;
      return total + (composite.reverseScale === id ? 24 - value : value);
    }, 0);
    return [composite.id, { id: composite.id, name: composite.name, sum, min: itemCount, max: itemCount * 5, mean: sum / itemCount }];
  }));
  const total = codedItems.reduce((sum, value) => sum + value, 0);
  return { version: VERSION, rawItems: [...responses], codedItems, scales, composites, total: { sum: total, min: 60, max: 300, mean: total / 60 } };
}

const csvCell = value => `"${String(value).replaceAll('"', '""')}"`;
export function resultToCsv(result, date = new Date()) {
  const columns = [['versie', result.version], ['datum', date.toISOString()]];
  result.rawItems.forEach((value, i) => columns.push([`item_${String(i + 1).padStart(2, '0')}_antwoord`, value]));
  result.codedItems.forEach((value, i) => columns.push([`item_${String(i + 1).padStart(2, '0')}_gecodeerd`, value]));
  SCALES.forEach(scale => columns.push([`schaal_${scale.id}`, result.scales[scale.id].sum]));
  COMPOSITES.forEach(composite => columns.push([`somscore_${composite.id}`, result.composites[composite.id].sum]));
  columns.push(['algemeen_narcisme', result.total.sum]);
  return '\uFEFF' + columns.map(([key]) => csvCell(key)).join(';') + '\r\n' + columns.map(([, value]) => csvCell(value)).join(';') + '\r\n';
}

export function assertQuestionnaireIntegrity() {
  if (ITEMS.length !== 60 || ITEMS.some((item, index) => item.id !== index + 1 || !item.text)) throw new Error('Ongeldige itemgegevens.');
  const all = SCALES.flatMap(scale => scale.items).sort((a, b) => a - b);
  if (SCALES.length !== 15 || all.length !== 60 || all.some((item, i) => item !== i + 1)) throw new Error('Elke uitspraak moet bij precies één schaal horen.');
  if (SCALES.some(scale => scale.items.length !== 4)) throw new Error('Elke schaal moet vier items hebben.');
  const ids = new Set(SCALES.map(scale => scale.id));
  if (COMPOSITES.some(c => c.scales.some(id => !ids.has(id)))) throw new Error('Onbekende schaal in somscore.');
  return true;
}
