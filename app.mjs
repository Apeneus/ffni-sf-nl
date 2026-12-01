import { ITEMS, RESPONSE_LABELS, SCALES } from './questionnaire-data.mjs';
import { scoreResponses, resultToCsv, assertQuestionnaireIntegrity } from './scoring.mjs';

assertQuestionnaireIntegrity();
const $ = id => document.getElementById(id);
const answers = Array(ITEMS.length).fill(null);
let page = 0;
let currentResult = null;
const number = value => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function showScreen(screen) {
  ['intro', 'questionnaire', 'results'].forEach(id => { $(id).hidden = id !== screen; });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function updateProgress() {
  const count = answers.filter(Number.isInteger).length;
  $('progress').value = count;
  $('progress').textContent = `${count} van ${ITEMS.length}`;
  $('progress').setAttribute('aria-valuetext', `${count} van ${ITEMS.length} beantwoord`);
}

function renderPage() {
  const item = ITEMS[page];
  $('step-label').textContent = `Vraag ${item.id} van ${ITEMS.length}`;
  $('previous').disabled = page === 0;
  $('next').textContent = page === ITEMS.length - 1 ? 'Bekijk mijn scores' : 'Volgende';
  $('back-to-results').hidden = currentResult === null;
  $('questions').innerHTML = `
    <fieldset class="question" id="question-${item.id}">
      <legend>${escape(item.text)}</legend>
      <div class="choices">${RESPONSE_LABELS.map((label, index) => {
        const value = index + 1;
        return `<label class="choice"><input type="radio" name="item-${item.id}" value="${value}" data-item="${item.id}" ${answers[item.id - 1] === value ? 'checked' : ''}><span class="choice-face">${escape(label)}</span></label>`;
      }).join('')}</div>
      <p class="item-error" id="item-error-${item.id}" role="alert" hidden>Kies een antwoord om verder te gaan.</p>
    </fieldset>`;
  updateProgress();
}

function openPage(nextPage) {
  page = nextPage;
  showScreen('questionnaire');
  renderPage();
  $('step-label').focus({ preventScroll: true });
}

$('start').addEventListener('click', () => openPage(0));
$('questions').addEventListener('change', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.matches('input[data-item]')) return;
  const id = Number(input.dataset.item);
  answers[id - 1] = Number(input.value);
  $(`question-${id}`).classList.remove('is-invalid');
  $(`question-${id}`).removeAttribute('aria-describedby');
  $(`item-error-${id}`).hidden = true;
  updateProgress();
});
$('previous').addEventListener('click', () => { if (page > 0) openPage(page - 1); });
$('response-form').addEventListener('submit', event => {
  event.preventDefault();
  const item = ITEMS[page];
  if (!Number.isInteger(answers[page])) {
    $(`question-${item.id}`).classList.add('is-invalid');
    $(`question-${item.id}`).setAttribute('aria-describedby', `item-error-${item.id}`);
    $(`item-error-${item.id}`).hidden = false;
    document.querySelector(`[name="item-${item.id}"]`).focus();
    return;
  }
  if (page < ITEMS.length - 1) { openPage(page + 1); return; }
  // This guard also catches missing responses if the page flow is changed later.
  const firstMissing = answers.findIndex(value => !Number.isInteger(value));
  if (firstMissing !== -1) { openPage(firstMissing); return; }
  openResults();
});

function openResults() {
  currentResult = scoreResponses(answers);
  renderResults(currentResult);
  showScreen('results');
  $('result-title').focus({ preventScroll: true });
}

function scoreNumbers(score) {
  return `<div class="score-numbers"><div class="score-value">${score.sum}<span> / ${score.max}</span></div><div class="score-range">Mogelijk bereik ${score.min}–${score.max}</div></div>`;
}
function renderResults(result) {
  const factors = [
    ['extraversie', 'Extraversie'],
    ['antagonisme', 'Antagonisme'],
    ['neuroticisme', 'Neuroticisme'],
  ];
  $('factor-scores').innerHTML = factors.map(([id, name]) => {
    const score = result.composites[id];
    return `<div class="factor-row"><div class="score-row-heading"><h3>${name}</h3>${scoreNumbers(score)}</div><div class="mean-display"><div class="mean-label"><span>Gemiddelde (1–5)</span><strong>${number(score.mean)}</strong></div><div class="score-track" aria-hidden="true"><span class="score-marker" style="--position:${(score.mean - 1) / 4 * 100}%"></span></div></div></div>`;
  }).join('');
  $('composite-scores').innerHTML = [
    ['grandioos', 'Grandioos narcisme'],
    ['kwetsbaar', 'Kwetsbaar narcisme'],
  ].map(([id, title]) => `<div class="composite-row"><h3>${title}</h3>${scoreNumbers(result.composites[id])}</div>`).join('');
  $('facet-scores').innerHTML = SCALES.map(scale => {
    const score = result.scales[scale.id];
    return `<tr><th scope="row">${escape(scale.name)}</th><td>${score.sum}</td><td>${number(score.mean)}</td></tr>`;
  }).join('');
  $('total-score').textContent = `Algemene score voor narcisme: ${result.total.sum}. Mogelijk bereik: 60–300. Gemiddelde per uitspraak: ${number(result.total.mean)}.`;
}

$('edit').addEventListener('click', () => openPage(0));
$('back-to-results').addEventListener('click', openResults);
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
  document.querySelectorAll('#results details').forEach(detail => { detail.open = false; });
  openPage(0);
});
renderPage();
