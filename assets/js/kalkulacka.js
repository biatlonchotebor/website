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
  const tenths = Math.round((racer - winner) * 10);
  const minutes = Math.floor(tenths / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1).replace('.', ',');
  return `Ztráta: ${minutes} min ${seconds} s (${decimal.format((racer / winner - 1) * 100)} %)`;
}

function initializeCalculator(root) {
  const form = root.querySelector('form');
  const winnerInput = form.elements.winner;
  const racerInput = form.elements.racer;
  const coefficientInput = form.elements.coefficient;
  const result = root.querySelector('#points-result');
  const loss = root.querySelector('#points-loss');
  const error = root.querySelector('#points-error');
  const maximum = root.querySelector('#points-maximum');
  const help = root.querySelector('#points-coefficient-help');

  function update() {
    const vk = Number(coefficientInput.value);
    const winner = parseTime(winnerInput.value);
    const racer = parseTime(racerInput.value);
    maximum.textContent = Math.round(vk * 100);
    help.textContent = coefficients.get(vk);

    result.textContent = '—';
    loss.textContent = '';
    error.textContent = '';
    winnerInput.removeAttribute('aria-invalid');
    racerInput.removeAttribute('aria-invalid');

    if (!winnerInput.value.trim() || !racerInput.value.trim()) return;
    if (!Number.isFinite(winner) || winner <= 0) {
      winnerInput.setAttribute('aria-invalid', 'true');
      error.textContent = 'Zadejte platný, kladný čas vítěze.';
      return;
    }
    if (!Number.isFinite(racer)) {
      racerInput.setAttribute('aria-invalid', 'true');
      error.textContent = 'Zadejte platný čas závodníka.';
      return;
    }
    if (racer < winner) {
      racerInput.setAttribute('aria-invalid', 'true');
      error.textContent = 'Čas závodníka nesmí být kratší než čas vítěze.';
      return;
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
