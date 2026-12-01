import { ITEMS, RESPONSE_LABELS, SCALES } from './questionnaire-data.mjs';
import { scoreResponses, resultToCsv, assertQuestionnaireIntegrity } from './scoring.mjs';

assertQuestionnaireIntegrity();
const $ = id => document.getElementById(id);
const PAGE_SIZE = 5;
const answers = Array(60).fill(null);
let page = 0;
let currentResult = null;
const number = value => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function showScreen(screen) {
  ['intro', 'questionnaire', 'results'].forEach(id => { $(id).hidden = id !== screen; });
  $('about').open = false;
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateProgress() {
  const count = answers.filter(Number.isInteger).length;
  const start = page * PAGE_SIZE;
  const pageCount = answers.slice(start, start + PAGE_SIZE).filter(Number.isInteger).length;
  $('progress').value = count;
  $('progress').textContent = `${count} van 60`;
  $('progress-label').textContent = `${count} van 60 beantwoord`;
  $('page-status').textContent = `Stap ${page + 1} van 12 · ${pageCount} van 5 beantwoord`;
}

function renderPage() {
  const start = page * PAGE_SIZE;
  $('step-label').textContent = `Uitspraken ${start + 1} tot en met ${start + PAGE_SIZE}`;
  $('form-error').hidden = true;
  $('previous').disabled = page === 0;
  $('next').textContent = page === 11 ? 'Bekijk mijn scores' : 'Volgende uitspraken';
  $('questions').innerHTML = ITEMS.slice(start, start + PAGE_SIZE).map(item => `
    <fieldset class="question" id="question-${item.id}">
      <legend><span class="question-number" aria-hidden="true">${item.id}.</span><span><span class="sr-only">Uitspraak ${item.id}. </span>${escape(item.text)}</span></legend>
      <div class="choices">${RESPONSE_LABELS.map((label, index) => {
        const value = index + 1;
        return `<label class="choice"><input type="radio" name="item-${item.id}" value="${value}" data-item="${item.id}" ${answers[item.id - 1] === value ? 'checked' : ''}><span class="choice-face"><span class="choice-value" aria-hidden="true">${value}</span><span>${escape(label)}</span></span></label>`;
      }).join('')}</div>
      <p class="item-error" id="item-error-${item.id}" hidden>Kies één antwoord voor deze uitspraak.</p>
    </fieldset>`).join('');
  updateProgress();
}

function openPage(nextPage) {
  page = nextPage;
  showScreen('questionnaire');
  renderPage();
  $('form-title').focus({ preventScroll: true });
}

$('start').addEventListener('click', () => openPage(page));
$('questions').addEventListener('change', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.matches('input[data-item]')) return;
  const id = Number(input.dataset.item);
  answers[id - 1] = Number(input.value);
  $(`question-${id}`).classList.remove('is-invalid');
  $(`question-${id}`).removeAttribute('aria-describedby');
  $(`item-error-${id}`).hidden = true;
  updateProgress();
  if (answers.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).every(Number.isInteger)) $('form-error').hidden = true;
});
$('previous').addEventListener('click', () => { if (page > 0) openPage(page - 1); });
$('response-form').addEventListener('submit', event => {
  event.preventDefault();
  const missing = ITEMS.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).filter(item => !Number.isInteger(answers[item.id - 1]));
  if (missing.length) {
    $('form-error').textContent = `Beantwoord ${missing.length === 1 ? 'de laatste uitspraak' : `de ${missing.length} openstaande uitspraken`} op deze pagina om verder te gaan.`;
    $('form-error').hidden = false;
    missing.forEach(item => {
      $(`question-${item.id}`).classList.add('is-invalid');
      $(`question-${item.id}`).setAttribute('aria-describedby', `item-error-${item.id}`);
      $(`item-error-${item.id}`).hidden = false;
    });
    document.querySelector(`[name="item-${missing[0].id}"]`).focus();
    return;
  }
  if (page < 11) { openPage(page + 1); return; }
  // This guard also catches missing responses if the page flow is changed later.
  const firstMissing = answers.findIndex(value => !Number.isInteger(value));
  if (firstMissing !== -1) { openPage(Math.floor(firstMissing / PAGE_SIZE)); return; }
  currentResult = scoreResponses(answers);
  renderResults(currentResult);
  showScreen('results');
  $('result-title').focus({ preventScroll: true });
});

function scoreNumbers(score) {
  return `<div class="score-numbers"><div class="score-value">${score.sum}<span> / ${score.max}</span></div><div class="score-range">Mogelijk bereik ${score.min}–${score.max}</div></div>`;
}
function renderResults(result) {
  const factors = [
    ['extraversie', 'Extraversie', 'Trekken rond erkenning, zichtbaarheid en invloed.'],
    ['antagonisme', 'Antagonisme', 'Trekken rond eigen aanspraken en de omgang met anderen.'],
    ['neuroticisme', 'Neuroticisme', 'Trekken rond schaamte en gevoeligheid voor het oordeel van anderen.'],
  ];
  $('factor-scores').innerHTML = factors.map(([id, name, description]) => {
    const score = result.composites[id];
    return `<div class="factor-row"><div><h3>${name}</h3><p class="factor-description">${description}</p></div><div class="mean-display"><div class="mean-label"><span>Gemiddelde per uitspraak</span><strong>${number(score.mean)}</strong></div><div class="score-track" aria-hidden="true"><span class="score-marker" style="--position:${(score.mean - 1) / 4 * 100}%"></span></div><div class="track-ticks" aria-hidden="true"><span>1</span><span>5</span></div></div>${scoreNumbers(score)}</div>`;
  }).join('');
  $('composite-scores').innerHTML = [
    ['grandioos', 'Grandioos narcisme', 'Som van elf schalen, waaronder autoriteit, exhibitionisme en onverschilligheid.'],
    ['kwetsbaar', 'Kwetsbaar narcisme', 'Som van wantrouwen, behoefte aan bewondering, reactieve woede en schaamte.'],
  ].map(([id, title, description]) => `<div class="composite-row"><div><h3>${title}</h3><p>${description}</p></div>${scoreNumbers(result.composites[id])}</div>`).join('');
  $('facet-scores').innerHTML = SCALES.map(scale => {
    const score = result.scales[scale.id];
    return `<tr><th scope="row">${escape(scale.name)}</th><td>${score.sum}</td><td>4–20</td><td>${number(score.mean)}</td></tr>`;
  }).join('');
  $('total-score').textContent = `Algemene score voor narcisme: ${result.total.sum}. Mogelijk bereik: 60–300. Gemiddelde per uitspraak: ${number(result.total.mean)}.`;
}

$('edit').addEventListener('click', () => openPage(0));
$('download').addEventListener('click', () => {
  if (!currentResult) return;
  const blob = new Blob([resultToCsv(currentResult)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `FFNI-SF-NL-scores-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('print').addEventListener('click', () => {
  const details = [...document.querySelectorAll('#results details')];
  const openBefore = details.map(detail => detail.open);
  details.forEach(detail => { detail.open = true; });
  const restore = () => details.forEach((detail, index) => { detail.open = openBefore[index]; });
  window.addEventListener('afterprint', restore, { once: true });
  window.print();
});
$('restart').addEventListener('click', () => $('reset-dialog').showModal());
$('cancel-reset').addEventListener('click', () => $('reset-dialog').close());
$('confirm-reset').addEventListener('click', () => {
  $('reset-dialog').close(); answers.fill(null); currentResult = null; page = 0;
  $('facet-details').open = false;
  showScreen('intro'); $('start').focus({ preventScroll: true });
});
document.querySelector('.quiet-link').addEventListener('click', () => { $('about').open = true; });
