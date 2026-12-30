const coefficients = new Map([
  [1, 'Platí pro MČR a celostátní ČP, s výjimkami uvedenými v nápovědě níže.'],
  [0.95, 'Zvláštní režim při mezinárodní účasti dorostu M/W17–19.'],
  [0.91, 'Čtyři a více startujících, alespoň jeden s I. VT.'],
  [0.87, 'Čtyři a více startujících s nejvyšší II. VT, nebo dva až tři s I. VT.'],
  [0.83, 'Čtyři a více startujících s nejvyšší III. VT, nebo dva až tři s II. VT.'],
  [0.78, 'Čtyři a více startujících bez VT, nebo dva až tři s nejvyšší III. VT.'],
  [0.74, 'Dva až tři startující, všichni bez VT.'],
  [0.69, 'Jeden startující bez VT.'],
]);

export function parseTime(value) {
  const match = /^(?:(\d+):)?(\d+):(\d{2})(?:[,.](\d{1,3}))?$/.exec(value.trim());
  if (!match) return NaN;

  const [, hours, minutes, seconds, fraction] = match;
  const m = Number(minutes);
  const s = Number(seconds);
  if (s >= 60 || (hours !== undefined && m >= 60)) return NaN;

  const result = Number(hours ?? 0) * 3600 + m * 60 + s +
    Number(fraction ? '0.' + fraction : 0);
  return Number.isFinite(result) ? result : NaN;
}

export function parseLoss(value) {
  const normalized = value.trim().replace(/^\+\s*/, '');
  if (/^\d+(?:[,.]\d{1,3})?$/.test(normalized)) {
    const seconds = Number(normalized.replace(',', '.'));
    return Number.isFinite(seconds) ? seconds : NaN;
  }
  return parseTime(normalized);
}

export function formatTime(seconds) {
  // Use integer milliseconds so rounding cannot produce an invalid ":60".
  const ms = Math.round(seconds * 1000);
  const minutes = Math.floor(ms / 60000);
  const wholeSeconds = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const fraction = String(ms % 1000).padStart(3, '0').replace(/0+$/, '') || '0';
  return `${minutes}:${wholeSeconds},${fraction}`;
}

export function calculatePoints(winner, racer, vk = 1) {
  if (!Number.isFinite(winner) || winner <= 0 ||
      !Number.isFinite(racer) || racer < winner || !coefficients.has(vk)) {
    return NaN;
  }
  return (2 - racer / winner) * 100 * vk;
}

const decimal = new Intl.NumberFormat('cs-CZ', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatLoss(winner, racer) {
  return `Ztráta: ${formatTime(racer - winner)} (${decimal.format((racer / winner - 1) * 100)} %)`;
}

export function initializeCalculator(root) {
  const form = root.querySelector('form');
  const winnerInput = form.elements.winner;
  const racerInput = form.elements.racer;
  const gapInput = form.elements.gap;
  const coefficientInput = form.elements.coefficient;
  const result = root.querySelector('#points-result');
  const loss = root.querySelector('#points-loss');
  const error = root.querySelector('#points-error');
  const maximum = root.querySelector('#points-maximum');
  const help = root.querySelector('#points-coefficient-help');

  // The most recently edited athlete field stays authoritative, even when
  // the winner's time or the coefficient changes.
  let source = gapInput.value.trim() && !racerInput.value.trim() ? gapInput : racerInput;

  function update(event) {
    if (event?.target === racerInput || event?.target === gapInput) {
      source = event.target;
    }
    const derived = source === gapInput ? racerInput : gapInput;
    const vk = Number(coefficientInput.value);
    const winner = parseTime(winnerInput.value);
    maximum.textContent = Math.round(vk * 100);
    help.textContent = coefficients.get(vk);

    result.textContent = '—';
    loss.textContent = '';
    error.textContent = '';
    winnerInput.removeAttribute('aria-invalid');
    racerInput.removeAttribute('aria-invalid');
    gapInput.removeAttribute('aria-invalid');

    function invalidInput(input, message) {
      derived.value = '';
      if (input) input.setAttribute('aria-invalid', 'true');
      error.textContent = message;
    }

    if (!winnerInput.value.trim() || !source.value.trim()) {
      derived.value = '';
      return;
    }
    if (!Number.isFinite(winner) || winner <= 0) {
      invalidInput(winnerInput, 'Zadejte platný, kladný čas vítěze.');
      return;
    }

    let racer;
    if (source === gapInput) {
      const gap = parseLoss(gapInput.value);
      if (!Number.isFinite(gap) || gap < 0) {
        invalidInput(gapInput, 'Zadejte platnou nezápornou časovou ztrátu.');
        return;
      }
      racer = winner + gap;
      if (!Number.isFinite(racer)) {
        invalidInput(gapInput, 'Zadaná ztráta je příliš velká.');
        return;
      }
      racerInput.value = formatTime(racer);
    } else {
      racer = parseTime(racerInput.value);
      if (!Number.isFinite(racer)) {
        invalidInput(racerInput, 'Zadejte platný čas závodníka.');
        return;
      }
      if (racer < winner) {
        invalidInput(racerInput, 'Čas závodníka nesmí být kratší než čas vítěze.');
        return;
      }
      gapInput.value = '+' + formatTime(racer - winner);
    }

    const points = calculatePoints(winner, racer, vk);
    result.textContent = decimal.format(points);
    loss.textContent = formatLoss(winner, racer);
    if (points < 0) {
      error.textContent = 'Vzorec vychází záporně. Způsob vykázání takového výsledku ověřte v oficiální výsledkové listině.';
    }
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', event => {
    event.preventDefault();
    update();
  });
  update();
}

if (typeof document !== 'undefined') {
  const calculator = document.getElementById('biathlon-calculator');
  if (calculator) initializeCalculator(calculator);
}
