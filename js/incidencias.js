const ELECTION_START = 8 * 60;
let incidentsByDate = {};

function normalizeElectionHours(value) {
  return /^[1-5]$/.test(String(value ?? '')) ? Number(value) : 0;
}

function normalizeIncidents(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  const result = {};
  for (const [iso, incident] of Object.entries(source)) {
    const hours = normalizeElectionHours(incident?.hours);
    if (incident?.type === 'elecciones' && hours && isValidHolidayIso(iso)) {
      result[iso] = {type: 'elecciones', hours};
    }
  }
  return result;
}

function getElectionMinutes(day) {
  if (day.tipo !== 'habil' || !day.date) return 0;
  return (incidentsByDate[toLocalIsoDate(day.date)]?.hours ?? 0) * 60;
}

function getElectionLabel(minutes) {
  return `Elecciones · 08:00–${minsToTime(ELECTION_START + minutes)}`;
}

function getWorkMinutesOutsideElection(start, end, electionMinutes) {
  const overlap = Math.max(0, Math.min(end, ELECTION_START + electionMinutes) - Math.max(start, ELECTION_START));
  return Math.max(0, end - start) - overlap;
}

/** Calcula el tiempo trabajado por tramo sin contar dos veces las pausas que coinciden con Elecciones. */
function getElectionWork(day, cfg, electionMinutes) {
  const entry = Math.max(timeToMins(day.entrada), cfg.hourIn);
  const exit = timeToMins(day.salida);
  const lunchStart = timeToMins(day.comidaIni);
  const lunchEnd = timeToMins(day.comidaFin);
  const hasLunch = lunchStart !== null && lunchEnd !== null;
  const morningEnd = hasLunch ? Math.min(exit, lunchStart) : exit;
  const breakfastStart = timeToMins(day.desayunoIni);
  const breakfastEnd = timeToMins(day.desayunoFin);
  const breakfast = breakfastStart !== null && breakfastEnd !== null
    ? getWorkMinutesOutsideElection(Math.max(entry, breakfastStart + cfg.desayunoTime), Math.min(morningEnd, breakfastEnd), electionMinutes)
    : 0;
  const morning = getWorkMinutesOutsideElection(entry, morningEnd, electionMinutes) - breakfast;
  const afternoon = hasLunch
    ? getWorkMinutesOutsideElection(Math.max(entry, lunchEnd, lunchStart + cfg.horaLunch), exit, electionMinutes)
    : 0;
  return {morning, afternoon};
}

/** Busca la primera salida que cumple el objetivo reducido, teniendo en cuenta las pausas registradas. */
function getElectionFridayExit(day, cfg, minutesNeeded, electionMinutes) {
  let first = Math.max(cfg.horaMinsalida, cfg.hourIn, timeToMins(day.entrada), timeToMins(day.desayunoFin), timeToMins(day.comidaFin));
  let last = 24 * 60 - 1;
  if (first > last) return null;
  while (first < last) {
    const mid = Math.floor((first + last) / 2);
    const {morning, afternoon} = getElectionWork({...day, salida: minsToTime(mid)}, cfg, electionMinutes);
    if (morning + afternoon >= minutesNeeded) last = mid;
    else first = mid + 1;
  }
  const {morning, afternoon} = getElectionWork({...day, salida: minsToTime(first)}, cfg, electionMinutes);
  return morning + afternoon >= minutesNeeded ? first : null;
}

function toggleIncidentFields(type) {
  const fields = document.querySelector('#incident-fields');
  fields.hidden = fields.disabled = type !== 'elecciones';
  if (fields.hidden) document.querySelector('#incident-date').readOnly = false;
}

function renderIncidents() {
  const list = document.querySelector('#incident-list');
  if (!list) return;
  list.innerHTML = Object.entries(incidentsByDate).sort(([a], [b]) => a.localeCompare(b)).map(([iso, {hours}]) => {
    const date = iso.split('-').reverse().join('/');
    return `<li class="incident-item">
      <span>${date}<br>${getElectionLabel(hours * 60)}</span>
      <div class="incident-actions">
        <button type="button" class="btn btn-secondary" onclick="editIncident('${iso}')" aria-label="Editar incidencia del ${date}">Editar</button>
        <button type="button" class="btn btn-secondary" onclick="removeIncident('${iso}')" aria-label="Eliminar incidencia del ${date}">Eliminar</button>
      </div>
    </li>`;
  }).join('');
}

function editIncident(iso) {
  document.querySelector('#incident-type').value = 'elecciones';
  toggleIncidentFields('elecciones');
  const date = document.querySelector('#incident-date');
  date.value = iso;
  date.readOnly = true;
  const hours = document.querySelector('#incident-hours');
  hours.value = String(incidentsByDate[iso].hours);
  hours.focus();
}

function saveIncident(event) {
  event.preventDefault();
  const type = document.querySelector('#incident-type').value;
  const iso = document.querySelector('#incident-date').value;
  const hours = normalizeElectionHours(document.querySelector('#incident-hours').valueAsNumber);
  if (type !== 'elecciones' || !isValidHolidayIso(iso) || !hours) return;

  incidentsByDate[iso] = {type, hours};
  event.currentTarget.reset();
  toggleIncidentFields('');
  document.querySelector('#incident-type').focus();
  updateIncidents('Incidencia guardada.');
}

function removeIncident(iso) {
  delete incidentsByDate[iso];
  const type = document.querySelector('#incident-type');
  const date = document.querySelector('#incident-date');
  if (date.readOnly && date.value === iso) {
    type.form.reset();
    toggleIncidentFields('');
  }
  type.focus();
  updateIncidents('Incidencia eliminada.');
}

function updateIncidents(message) {
  renderIncidents();
  recalcAll();
  saveConfig();
  document.querySelector('#incident-feedback').textContent = message;
}
