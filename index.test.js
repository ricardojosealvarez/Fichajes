const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(new URL('./index.html', `file://${__filename}`), 'utf8');
const serviceWorker = fs.readFileSync(new URL('./sw.js', `file://${__filename}`), 'utf8');
const incidentScript = fs.readFileSync(new URL('./js/incidencias.js', `file://${__filename}`), 'utf8');
const embeddedManual = fs.readFileSync(new URL('./MANUAL_USUARIO.html', `file://${__filename}`), 'utf8');

const extractFunction = name => {
  const functionStart = html.indexOf(`function ${name}(`);
  assert.notEqual(functionStart, -1, `No se encontró la función ${name}`);
  const start = html.slice(Math.max(0, functionStart - 6), functionStart) === 'async '
    ? functionStart - 6
    : functionStart;

  const bodyStart = html.indexOf('{', start);
  let depth = 0;
  for (let i = bodyStart; i < html.length; i++) {
    if (html[i] === '{') depth++;
    if (html[i] === '}') depth--;
    if (depth === 0) return html.slice(start, i + 1);
  }

  throw new Error(`No se pudo extraer la función ${name}`);
};

const extractConstArray = name => {
  const start = html.indexOf(`const ${name} = [`);
  assert.notEqual(start, -1, `No se encontró la constante ${name}`);
  const end = html.indexOf('];', start);
  assert.notEqual(end, -1, `No se pudo extraer la constante ${name}`);
  return html.slice(start, end + 2);
};

const createHolidayContext = (overrides = {}) => {
  const context = vm.createContext({
    Date,
    holidayCalendars: {},
    ...overrides
  });
  vm.runInContext(extractConstArray('ANDALUSIAN_FIXED_HOLIDAY_RULES'), context);
  vm.runInContext(extractConstArray('HOLIDAY_TIME_FIELDS'), context);
  [
    'getEasterSunday',
    'addCalendarDays',
    'moveSundayHolidayToMonday',
    'toLocalIsoDate',
    'isValidHolidayIso',
    'normalizeHolidayList',
    'normalizeHolidayCalendars',
    'getAutomaticAndalusianHolidays',
    'getDefaultHolidaysForYear',
    'getConfiguredHolidaysForYear',
    'setHolidayCalendarOverride',
    'holidayDayHasRecordedData',
    'holidayDayHasGeneratedDefaults',
    'isLegacyAutomaticHolidayNote',
    'applyAutomaticHolidaysToExistingMonths'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  return context;
};

const createContext = overrides => {
  const context = vm.createContext({
    Math,
    Date
  });
  vm.runInContext(incidentScript, context);
  [
    'timeToMins',
    'minsToTime',
    'toLocalIsoDate',
    'calcSuma',
    'calcFridaySalida'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  Object.assign(context, overrides);
  vm.runInContext(extractFunction('calculateBolsaDay'), context);
  return context;
};

const createTeleworkContext = (overrides = {}) => {
  const inputs = {};
  const storage = new Map();
  const context = vm.createContext({
    Date,
    Math,
    months: [],
    currentMonthIdx: 0,
    teleworkConfigYear: null,
    teleworkAllocations: {},
    teleworkPercentByYear: {},
    workdayConfigYear: null,
    workdayConfigs: {},
    workdayBaseline: null,
    holidayCalendars: {},
    syncQueue: [],
    lastSuccessfulSync: null,
    activeSyncOperations: 0,
    syncErrorMessage: '',
    configSaveRequested: false,
    configRevision: 0,
    configSavePromise: null,
    currentUser: null,
    isOnline: true,
    STORAGE_KEY: 'test-cache',
    console: {log: () => {}, warn: () => {}, error: () => {}},
    localStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: key => storage.get(key) ?? null
    },
    document: {
      getElementById: id => inputs[id] ?? null,
      querySelector: selector => inputs[selector.slice(1)] ?? null
    },
    getConfig: () => ({hourIn: 420, desayunoTime: 15, horaLunch: 60, horaMinsalida: 825}),
    normalizeHolidayCalendars: value => value,
    renderHolidaySummary: () => {},
    recalcAll: () => {},
    updateSyncIndicator: () => {},
    _showConfigToast: () => {},
    ...overrides
  });
  vm.runInContext(incidentScript, context);
  ['cfg-tele-year', 'cfg-tele-percent', 'cfg-tele-effective-1', 'cfg-tele-effective-2', 'cfg-tele-effective-3', 'cfg-tele-effective-4', 'cfg-tele-t1', 'cfg-tele-t2', 'cfg-tele-t3', 'cfg-tele-t4'].forEach(id => {
    inputs[id] = {value: '', style: {}};
  });
  vm.runInContext(extractConstArray('WORKDAY_FIELDS'), context);
  [
    'getDefaultWorkdayConfig', 'normalizeWorkdayValue', 'normalizeWorkdayConfig',
    'normalizeWorkdayConfigs', 'getWorkdayConfig', 'renderWorkdayConfig',
    'changeWorkdayYear', 'updateWorkdayConfig', 'parseTimeInput', 'parseJIDate'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  vm.runInContext(html.match(/^const _SEQ_FIELDS = .*;$/m)[0], context);
  [
    'timeToMins', 'minsToTime', 'toLocalIsoDate', 'isValidHolidayIso', 'validateDaySequence', 'calcSuma', 'calcTeleTardeConsumed', 'isCompleteTeleworkPunch',
    'parseTeleworkDuration', 'normalizeTeleworkAllocations', 'normalizeTeleworkPercentages', 'getTeleworkPercent', 'getTeleworkDayDeductions', 'getEffectiveTeleworkAllocation', 'updateTeleworkEffectiveLabels', 'updateTeleworkPercent', 'readTeleworkAllocations',
    'renderTeleworkConfig', 'changeTeleworkYear', 'updateTeleworkAllocation',
    'validateTeleworkTime', 'getTeleBolsaForQuarter', 'getQuarterForMonth',
    'getTeleDayConsumed', 'getTeleConsumedByQuarter', 'computeTeleBolsa',
    'computeTeleBolsaPerDay', 'getDashboardDayTeleMinutes', 'getTeleConsumedUntil',
    'updateTeleWarningBanner', 'readConfigFromDOM', 'applyConfigToDOM',
    'serializeMonthsForStorage', 'reviveMonthsFromStorage', 'saveStateLocal',
    'loadStateLocal', 'createStateSnapshot', 'restoreStateSnapshot',
    'queueSyncChange', 'removeSyncChange', 'beginSyncOperation', 'finishSyncOperation',
    'performSaveConfig', 'saveConfig', 'loadDataFromSupabase'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  return {context, inputs, storage};
};

const createTeleDay = (year, month, fields = {}) => ({
  date: new Date(year, month, 4), tipo: 'habil',
  entrada: '08:00', salida: '15:00',
  desayunoIni: '', desayunoFin: '', comidaIni: '', comidaFin: '',
  teleDia: true, teleTarde: false, notas: '',
  ...fields
});

const createWorkdayContext = (overrides = {}) => {
  const fixture = createTeleworkContext(overrides);
  const {context, inputs} = fixture;
  for (const field of vm.runInContext('WORKDAY_FIELDS', context)) {
    inputs[field.id] = {value: field.value, style: {}, title: ''};
  }
  inputs['cfg-workday-year'] = {value: '', style: {}};
  inputs['cfg-bolsa-inicio'] = {value: '00:00', style: {}};
  [
    'isVerano', 'getHoraDay', 'getConfig', 'getBolsaCap', 'isJIStartDay',
    'isFirstDayAfterJI', 'applyBolsaBoundaryForDate', 'calcFridaySalida',
    'calculateBolsaDay', 'computeBolsaUpTo', 'getCfgSalMin', 'toLocalIsoDate',
    'getTodayPanelMetrics'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  return fixture;
};

test('Elecciones descuenta de T4 solo el trabajo fuera del tramo configurado', () => {
  const day = createTeleDay(2026, 10, {date: new Date(2026, 10, 30), salida: '16:00'});
  const followingDay = createTeleDay(2026, 11, {date: new Date(2026, 11, 1)});
  const {context} = createWorkdayContext({months: [
    {year: 2026, month: 10, days: [day]},
    {year: 2026, month: 11, days: [followingDay]}
  ]});
  context.applyConfigToDOM({telet4: '20:00', incidencias: {'2026-11-30': {type: 'elecciones', hours: 5}}});
  const cfg = context.getConfig(day.date);
  const result = context.calculateBolsaDay(day, 0, cfg);
  assert.equal(result.suma, 180);
  assert.equal(result.expected, 163);
  assert.equal(result.diario, 17);
  assert.equal(context.getTeleDayConsumed(day, cfg), 180);
  assert.equal(context.computeTeleBolsaPerDay()[0].bolsa, 17 * 60);
  assert.equal(context.computeTeleBolsa(1).bolsa, 17 * 60);
  assert.equal(context.computeBolsaUpTo(1), 17);
  assert.equal(context.getTeleConsumedUntil({year: 2026, month: 10}, day.date), 180);
  assert.equal(context.getTeleDayConsumed(followingDay, cfg), 420);
  assert.equal(context.getTeleDayConsumed({...day, salida: '12:00'}, cfg), 0);
  assert.equal(context.getTeleDayConsumed({...day, salida: ''}, cfg), 0);
  assert.equal(context.getTeleDayConsumed({...day, tipo: 'festivo'}, cfg), 0);
});

test('Elecciones evita solapar pausas y se aplica igual con TARDE o sin teletrabajo', () => {
  const day = createTeleDay(2026, 10, {
    date: new Date(2026, 10, 30), entrada: '07:30', salida: '16:00',
    desayunoIni: '08:30', desayunoFin: '09:00', comidaIni: '11:45', comidaFin: '12:30',
    teleDia: false, teleTarde: true
  });
  const {context} = createWorkdayContext();
  context.applyConfigToDOM({incidencias: {'2026-11-30': {type: 'elecciones', hours: 5}}});
  const cfg = context.getConfig(day.date);
  assert.equal(context.calcSuma(day, cfg), 210);
  assert.equal(context.calcSuma({...day, teleTarde: false}, cfg), 210);
  assert.equal(context.getTeleDayConsumed(day, cfg), 180);
  assert.equal(context.getTeleDayConsumed({...day, teleTarde: false}, cfg), 0);
  assert.equal(context.getTeleDayConsumed({...day, comidaIni: '', comidaFin: ''}, cfg), 0);
});

test('Elecciones ajusta la recomendación del viernes y conserva la salida sin fichar', () => {
  const day = createTeleDay(2026, 10, {date: new Date(2026, 10, 27), salida: ''});
  const {context} = createWorkdayContext();
  context.applyConfigToDOM({incidencias: {'2026-11-27': {type: 'elecciones', hours: 5}}});
  const cfg = context.getConfig(day.date);
  const result = context.calculateBolsaDay(day, 60, cfg);
  assert.equal(result.salida, '14:43');
  assert.equal(result.abs, 0);
  assert.equal(result.salidaAuto, true);
  assert.equal(context.getTeleDayConsumed(day, cfg), 0);
  assert.equal(day.salida, '');
});

test('conserva incidencias válidas en caché y en la configuración sincronizada', async () => {
  let payload;
  const {context, storage} = createTeleworkContext({
    currentUser: {id: 'demo'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://test.example', SUPABASE_ANON_KEY: 'test-key',
    fetch: async (_url, options) => {
      payload = JSON.parse(options.body);
      return {ok: true};
    }
  });
  const valid = {'2026-11-30': {type: 'elecciones', hours: 5}};
  context.applyConfigToDOM({incidencias: {
    ...valid,
    '2026-11-31': {type: 'elecciones', hours: 5},
    '2026-12-01': {type: 'elecciones', hours: 6},
    '2026-12-02': {type: 'elecciones', hours: 1.5},
    '2026-12-03': {type: 'festivo', hours: 1}
  }});
  assert.equal(await context.saveConfig(), true);
  assert.deepEqual(payload.incidencias, valid);
  assert.deepEqual(JSON.parse(storage.get('test-cache')).config.incidencias, valid);
  context.applyConfigToDOM({});
  assert.equal(context.loadStateLocal(), true);
  assert.equal(context.getElectionMinutes({tipo: 'habil', date: new Date(2026, 10, 30)}), 300);
  const snapshot = context.createStateSnapshot();
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot.config.incidencias)), valid);
  context.applyConfigToDOM({});
  assert.equal(await context.saveConfig(), true);
  assert.deepEqual(payload.incidencias, {});
});

test('una carga remota iniciada antes de guardar no sobrescribe la incidencia', async () => {
  let returnRemoteConfig;
  const remoteConfig = new Promise(resolve => { returnRemoteConfig = resolve; });
  const {context} = createTeleworkContext({
    currentUser: {id: 'demo'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://test.example', SUPABASE_ANON_KEY: 'test-key',
    fetch: async (url, options) => {
      if (options.method === 'POST') return {ok: true};
      return {ok: true, json: () => url.includes('/config?') ? remoteConfig : []};
    }
  });
  const loading = context.loadDataFromSupabase();
  context.applyConfigToDOM({incidencias: {'2026-11-30': {type: 'elecciones', hours: 5}}});
  assert.equal(await context.saveConfig(), true);
  returnRemoteConfig([{incidencias: {}}]);
  assert.equal(await loading, true);
  assert.equal(context.getElectionMinutes({tipo: 'habil', date: new Date(2026, 10, 30)}), 300);
});

test('conserva la jornada anterior y aísla los cambios de minutaje de 2027', () => {
  const {context, inputs} = createWorkdayContext({months: [{year: 2026, month: 11, days: []}]});
  context.applyConfigToDOM({horaDayInv: '07:43', horaDayVer: '07:00', hourIn: '07:00'});
  assert.equal(inputs['cfg-workday-year'].value, '2026');
  context.renderWorkdayConfig(2027);
  inputs['cfg-hora-day-inv'].value = '7:30';
  assert.equal(context.updateWorkdayConfig(inputs['cfg-hora-day-inv'], 'horaDayInv'), true);
  assert.equal(inputs['cfg-hora-day-inv'].value, '07:30');
  assert.equal(context.getHoraDay(new Date(2026, 11, 31)), 463);
  assert.equal(context.getHoraDay(new Date(2027, 0, 4)), 450);
  assert.equal(context.getHoraDay(new Date(2025, 0, 4)), 463);
  assert.equal(context.getHoraDay(new Date(2028, 0, 4)), 463);
  assert.equal(context.readConfigFromDOM().horaDayInv, '07:43');
});

test('configura años sin meses y rechaza años, horas y fechas inválidos', () => {
  const {context, inputs} = createWorkdayContext();
  context.applyConfigToDOM({});
  inputs['cfg-workday-year'].value = '2027';
  context.changeWorkdayYear(inputs['cfg-workday-year']);
  inputs['cfg-hora-day-ver'].value = '06:45';
  assert.equal(context.updateWorkdayConfig(inputs['cfg-hora-day-ver'], 'horaDayVer'), true);
  const before = JSON.stringify(context.workdayConfigs);
  for (const [id, key, value] of [
    ['cfg-hora-day-ver', 'horaDayVer', '24:00'],
    ['cfg-hora-day-ver', 'horaDayVer', '07:99'],
    ['cfg-hora-day-ver', 'horaDayVer', ''],
    ['cfg-ji-inicio', 'jiInicio', '31/02'],
    ['cfg-ji-inicio', 'jiInicio', '29/02'],
    ['cfg-ji-inicio', 'jiInicio', '01/13'],
    ['cfg-ji-inicio', 'jiInicio', '16/09']
  ]) {
    inputs[id].value = value;
    assert.equal(context.updateWorkdayConfig(inputs[id], key), false);
    assert.equal(JSON.stringify(context.workdayConfigs), before);
  }
  for (const year of ['2019', '2100', '2027.5', '']) {
    inputs['cfg-workday-year'].value = year;
    context.changeWorkdayYear(inputs['cfg-workday-year']);
    assert.equal(inputs['cfg-workday-year'].value, '2027');
  }
  context.renderWorkdayConfig(2026);
  assert.equal(inputs['cfg-hora-day-ver'].value, '07:00');
});

test('usa las fechas de intensiva y las reglas horarias del año del fichaje', () => {
  const {context} = createWorkdayContext({months: [{year: 2026, month: 0, days: []}]});
  context.applyConfigToDOM({workdayByYear: {2027: {
    jiInicio: '01/06', jiFin: '31/08', horaDayVer: '06:30',
    hourIn: '08:00', desayuno: '00:10', comida: '00:30', salMin: '14:00'
  }}});
  assert.equal(context.isVerano(new Date(2026, 5, 8)), false);
  assert.equal(context.isVerano(new Date(2027, 5, 8)), true);
  assert.equal(context.getHoraDay(new Date(2027, 5, 8)), 390);
  context.renderWorkdayConfig(2027);
  assert.equal(context.getConfig(new Date(2026, 0, 5)).hourIn, 420);
  assert.equal(context.getCfgSalMin(new Date(2026, 0, 5)), '13:45');
  const cfg2027 = context.getConfig(new Date(2027, 0, 4));
  assert.equal(cfg2027.hourIn, 480);
  assert.equal(cfg2027.desayunoTime, 10);
  assert.equal(cfg2027.horaLunch, 30);
  assert.equal(cfg2027.horaMinsalida, 840);
  assert.equal(context.applyBolsaBoundaryForDate(new Date(2027, 5, 1), 180), 0);
  assert.equal(context.applyBolsaBoundaryForDate(new Date(2027, 8, 1), 180), 120);
  assert.equal(context.applyBolsaBoundaryForDate(new Date(2026, 5, 1), 180), 180);
});

test('arrastra la bolsa positiva y negativa a enero usando la jornada de cada año', () => {
  const december = createTeleDay(2026, 11, {date: new Date(2026, 11, 31), entrada: '07:00', salida: '16:43'});
  const january = createTeleDay(2027, 0, {date: new Date(2027, 0, 4)});
  const {context, inputs} = createWorkdayContext({months: [
    {year: 2026, month: 11, days: [december]}, {year: 2027, month: 0, days: [january]}
  ]});
  context.applyConfigToDOM({bolsaInicio: '05:00', workdayByYear: {2027: {horaDayInv: '07:30'}}});
  assert.equal(context.computeBolsaUpTo(1), 420);
  assert.equal(context.computeBolsaUpTo(2), 390);
  assert.equal(context.applyBolsaBoundaryForDate(new Date(2027, 0, 1), 420), 420);
  assert.equal(context.applyBolsaBoundaryForDate(new Date(2027, 0, 1), -43), -43);
  inputs['cfg-bolsa-inicio'].value = '00:00';
  december.entrada = '08:00';
  december.salida = '15:00';
  assert.equal(context.computeBolsaUpTo(1), -43);
  assert.equal(context.computeBolsaUpTo(2), -73);
});

test('la salida de los viernes y el panel Hoy usan su año aunque el panel configure otro', () => {
  const friday = createTeleDay(2027, 0, {date: new Date(2027, 0, 8), salida: ''});
  const {context} = createWorkdayContext({months: [{year: 2027, month: 0, days: [friday]}]});
  context.applyConfigToDOM({workdayByYear: {2027: {horaDayInv: '07:30'}}});
  context.renderWorkdayConfig(2026);
  const result = context.calculateBolsaDay(friday, 0, context.getConfig(friday.date));
  assert.equal(result.salidaRecomendada, '15:30');
  const today = context.getTodayPanelMetrics({day: friday, monthIdx: 0, iso: '2027-01-08'});
  assert.equal(today.exit, '15:30');
  assert.equal(today.difference, 0);
});

test('el consumo de teletrabajo respeta las reglas de jornada de cada año', () => {
  const {context} = createWorkdayContext({months: [
    {year: 2026, month: 0, days: [createTeleDay(2026, 0, {entrada: '07:00'})]},
    {year: 2027, month: 0, days: [createTeleDay(2027, 0, {entrada: '07:00'})]}
  ]});
  context.applyConfigToDOM({workdayByYear: {2027: {hourIn: '08:00'}}});
  context.renderWorkdayConfig(2027);
  assert.equal(context.getTeleConsumedByQuarter(2026)[0], 480);
  assert.equal(context.getTeleConsumedByQuarter(2027)[0], 420);
  context.renderWorkdayConfig(2026);
  assert.equal(context.getTeleConsumedUntil(context.months[1], new Date(2027, 0, 31)), 420);
});

test('Estadísticas usa la bolsa efectiva y el consumo hasta hoy del mismo trimestre en todos los periodos', () => {
  class AuditDate extends Date {
    constructor(...args) { super(...(args.length ? args : [2026, 11, 10])); }
  }
  const day = (year, month, date, fields = {}) => createTeleDay(year, month, {
    date: new AuditDate(year, month, date), ...fields
  });
  const {context} = createWorkdayContext({
    Date: AuditDate, currentMonthIdx: 1, months: [
      {year: 2026, month: 8, days: [day(2026, 8, 30)]},
      {year: 2026, month: 9, days: [day(2026, 9, 29)]},
      {year: 2026, month: 10, days: [
        day(2026, 10, 2, {tipo: 'vacaciones'}), day(2026, 10, 3)
      ]},
      {year: 2026, month: 11, days: [
        day(2026, 11, 10, {teleDia: false, teleTarde: true, comidaIni: '14:00', comidaFin: '15:00', salida: '17:00'}),
        day(2026, 11, 14, {tipo: 'propios'}), day(2026, 11, 15)
      ]},
      {year: 2027, month: 0, days: [day(2027, 0, 4)]}
    ],
    DAY_TYPES: [{key: 'habil'}, {key: 'vacaciones'}, {key: 'propios'}],
    getDashboardBucketLabel: () => 'Grupo', getDashboardPeriodLabel: () => 'Periodo'
  });
  ['getDashboardMonthIndexes', 'buildDashboardData'].forEach(name => vm.runInContext(extractFunction(name), context));
  context.applyConfigToDOM({teleworkByYear: {2026: {t4: '23:00'}}, teleworkPercentByYear: {2026: 50}});

  for (const period of ['month', 'quarter', 'year']) {
    context.dashboardPeriod = period;
    const result = context.buildDashboardData();
    assert.equal(result.teleQuarter, 4, period);
    assert.equal(context.minsToTime(result.teleQuarterConsumed), '16:00', period);
    assert.equal(context.minsToTime(result.teleRemaining), '-00:44', period);
  }
});

test('el trimestre que cruza de año calcula los objetivos con cada configuración anual', () => {
  class AuditDate extends Date {
    constructor(...args) { super(...(args.length ? args : [2028, 0, 1])); }
  }
  const {context} = createWorkdayContext({Date: AuditDate, months: [
    {year: 2026, month: 11, days: [createTeleDay(2026, 11, {date: new AuditDate(2026, 11, 31)})]},
    {year: 2027, month: 0, days: [createTeleDay(2027, 0, {date: new AuditDate(2027, 0, 4)})]}
  ], dashboardPeriod: 'quarter', currentMonthIdx: 1, DAY_TYPES: [{key: 'habil'}],
  getDashboardPeriodLabel: () => 'Diciembre 2026 - Enero 2027', getWeekNum: () => 1,
  MONTH_NAMES: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']});
  ['getDashboardMonthIndexes', 'getDashboardBucketLabel', 'buildDashboardData'].forEach(name => vm.runInContext(extractFunction(name), context));
  context.applyConfigToDOM({workdayByYear: {2027: {horaDayInv: '07:30', hourIn: '09:00'}}});
  const result = context.buildDashboardData();
  assert.equal(result.expected, 463 + 450);
  assert.equal(result.worked, 420 + 360);
  assert.equal(result.completedDays, 2);
  assert.equal(result.buckets[0].expected, 463);
  assert.equal(result.buckets[1].expected, 450);
});

test('guarda y recupera la jornada anual en caché y backups sin perder fichajes', () => {
  let exported;
  const {context, storage} = createWorkdayContext({months: [
    {year: 2026, month: 0, days: [createTeleDay(2026, 0, {notas: 'Conservar texto original'})]}
  ], downloadBlob: data => { exported = data; }, confirm: () => true,
  applyAutomaticHolidaysToExistingMonths: () => [], saveState: () => {},
  renderTabs: () => {}, renderTable: () => {}, renderStats: () => {}, setImportFeedback: () => {}});
  context.applyConfigToDOM({horaDayInv: '07:43', bolsaInicio: '03:00', workdayByYear: {2027: {horaDayInv: '07:30'}}});
  context.saveStateLocal();
  assert.equal(JSON.parse(storage.get('test-cache')).config.workdayByYear[2027].horaDayInv, '07:30');
  context.workdayConfigs = {};
  assert.equal(context.loadStateLocal(), true);
  assert.equal(context.getWorkdayConfig(2027).horaDayInv, '07:30');
  ['exportJSON', 'importJSON'].forEach(name => vm.runInContext(extractFunction(name), context));
  context.exportJSON();
  context.workdayConfigs = {};
  context.importJSON(exported);
  assert.equal(context.getWorkdayConfig(2026).horaDayInv, '07:43');
  assert.equal(context.getWorkdayConfig(2027).horaDayInv, '07:30');
  assert.equal(context.months[0].days[0].notas, 'Conservar texto original');
  const legacy = JSON.parse(exported);
  delete legacy.config.workdayByYear;
  context.importJSON(JSON.stringify(legacy));
  assert.equal(context.getWorkdayConfig(2027).horaDayInv, '07:43');
});

test('sincroniza la jornada anual manteniendo los campos de configuración anteriores', async () => {
  let payload;
  const {context} = createWorkdayContext({currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    fetch: async (_url, options) => { payload = JSON.parse(options.body); return {ok: true}; }
  });
  context.applyConfigToDOM({horaDayInv: '07:43', workdayByYear: {2027: {horaDayInv: '07:30'}}});
  context.renderWorkdayConfig(2027);
  assert.equal(await context.saveConfig(), true);
  assert.equal(payload.horadayinv, '07:43');
  assert.equal(payload.jornada_anual[2026].horaDayInv, '07:43');
  assert.equal(payload.jornada_anual[2027].horaDayInv, '07:30');
});

test('conserva la jornada anual y la cola local cuando falta la columna remota', async () => {
  const {context, storage} = createWorkdayContext({currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    fetch: async () => ({ok: false, status: 400, text: async () => 'Missing column jornada_anual'})
  });
  context.applyConfigToDOM({workdayByYear: {2027: {horaDayInv: '07:30'}}});
  assert.equal(await context.saveConfig(), false);
  assert.equal(JSON.parse(storage.get('test-cache')).config.workdayByYear[2027].horaDayInv, '07:30');
  assert.deepEqual(Array.from(context.syncQueue), ['config']);
  assert.match(context.syncErrorMessage, /Falta activar la jornada anual/);
});

test('recupera de Supabase las jornadas anuales y admite configuraciones remotas antiguas', async () => {
  let config = {horadayinv: '07:43', jornada_anual: {2027: {horaDayInv: '07:30'}}};
  const {context, inputs} = createWorkdayContext({currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    fetch: async url => ({ok: true, status: 200, json: async () => {
      if (url.includes('/months?')) return [{id: 'month-test', year: 2027, month: 1}];
      if (url.includes('/days?')) return [];
      return [config];
    }})
  });
  assert.equal(await context.loadDataFromSupabase(), true);
  assert.equal(inputs['cfg-workday-year'].value, '2027');
  assert.equal(inputs['cfg-hora-day-inv'].value, '07:30');
  config = {horadayinv: '07:43'};
  assert.equal(await context.loadDataFromSupabase(), true);
  assert.equal(context.getWorkdayConfig(2026).horaDayInv, '07:43');
  assert.equal(context.getWorkdayConfig(2027).horaDayInv, '07:43');
});

test('conserva las bolsas antiguas en 2026 incluso al abrir meses de 2027', () => {
  const {context, inputs} = createTeleworkContext({months: [{year: 2027, month: 0, days: []}]});
  context.applyConfigToDOM({teleT1: '120:00', teleT2: '90:30', teleT3: '00:00', teleT4: '80:00'});
  assert.equal(context.getTeleBolsaForQuarter(2026, 0), 120 * 60);
  assert.equal(context.getTeleBolsaForQuarter(2026, 5), 90 * 60 + 30);
  assert.equal(context.getTeleBolsaForQuarter(2027, 0), 0);
  assert.equal(inputs['cfg-tele-year'].value, '2027');
  assert.equal(inputs['cfg-tele-t1'].value, '00:00');

  const remote = context.readTeleworkAllocations({telet1: '120:00', telet4: '80:00'});
  assert.equal(remote[2026].t1, '120:00');
  assert.equal(remote[2026].t4, '80:00');
  assert.equal(remote[2027], undefined);
});

test('respeta las bolsas anuales y un cero explícito frente a valores antiguos', () => {
  const {context} = createTeleworkContext();
  const annual = context.readTeleworkAllocations({
    teleT1: '120:00',
    teleworkByYear: {
      2026: {t1: '00:00'}, 2027: {t1: '90:00', t2: '100:00', t3: '80:00', t4: '110:30'}
    }
  });
  context.teleworkAllocations = annual;
  assert.equal(context.getTeleBolsaForQuarter(2026, 0), 0);
  [90 * 60, 100 * 60, 80 * 60, 110 * 60 + 30].forEach((minutes, q) => {
    assert.equal(context.getTeleBolsaForQuarter(2027, q * 3 + 2), minutes);
  });
  assert.equal(context.getTeleBolsaForQuarter(2028, 0), 0);
  const malformed = context.normalizeTeleworkAllocations('null');
  assert.equal(Object.keys(malformed).length, 0);
});

test('descuenta el porcentaje anual de vacaciones, asuntos propios y navidad por trimestre', () => {
  const day = (year, month, tipo) => createTeleDay(year, month, {tipo, teleDia: false});
  const {context} = createTeleworkContext({
    months: [{year: 2027, month: 11, days: [day(2027, 11, 'vacaciones'), day(2027, 11, 'propios'), day(2027, 11, 'navidad')]}],
    teleworkAllocations: {2027: {t4: '40:00'}},
    teleworkPercentByYear: {2027: 80}
  });
  context.getHoraDay = () => 463;
  context.teleworkConfigYear = 2027;
  assert.equal(context.getTeleworkDayDeductions(2027)[3], 3 * 370);
  assert.equal(context.getEffectiveTeleworkAllocation(2027, 3), 2400 - 1110);
});

test('el descuento usa la jornada de cada fecha y redondea medio minuto hacia arriba', () => {
  const day = (month, date, tipo) => createTeleDay(2026, month, {date: new Date(2026, month, date), tipo});
  const {context} = createWorkdayContext({months: [
    {year: 2026, month: 5, days: [
      day(5, 11, 'propios'), day(5, 12, 'vacaciones'), day(5, 15, 'navidad'),
      day(5, 16, 'festivo'), day(5, 17, 'puente')
    ]},
    {year: 2026, month: 6, days: [day(6, 1, 'vacaciones')]}
  ]});
  context.applyConfigToDOM({
    workdayByYear: {2026: {horaDayInv: '00:50', horaDayVer: '06:30', jiInicio: '12/06', jiFin: '15/06'}}
  });

  for (const [percent, secondQuarter, thirdQuarter] of [[0, 0, 0], [29, 241, 15], [100, 830, 50]]) {
    context.teleworkPercentByYear[2026] = percent;
    assert.deepEqual(Array.from(context.getTeleworkDayDeductions(2026)), [0, secondQuarter, thirdQuarter, 0]);
  }
});

test('el panel de teletrabajo actualiza el saldo aplicable al cambiar el porcentaje o la jornada', () => {
  const {context, inputs} = createWorkdayContext({
    currentAppView: 'records', renderPendingPunches: () => {}, renderTable: () => {}, renderStats: () => {},
    months: [{year: 2026, month: 11, days: [createTeleDay(2026, 11, {tipo: 'propios'})]}]
  });
  ['recalcAll', 'renderActiveView'].forEach(name => vm.runInContext(extractFunction(name), context));
  context.applyConfigToDOM({teleworkByYear: {2026: {t4: '20:00'}}});

  const percent = inputs['cfg-tele-percent'];
  percent.value = '50';
  assert.equal(context.updateTeleworkPercent(percent), true);
  assert.equal(inputs['cfg-tele-effective-4'].textContent, 'Aplicable: 16:08 · descuento 03:52');

  const winterHours = inputs['cfg-hora-day-inv'];
  winterHours.value = '08:00';
  assert.equal(context.updateWorkdayConfig(winterHours, 'horaDayInv'), true);
  assert.equal(inputs['cfg-tele-effective-4'].textContent, 'Aplicable: 16:00 · descuento 04:00');
});

test('el teletrabajo completo y de tarde solo consumen minutos válidos de la jornada', () => {
  const {context} = createTeleworkContext();
  const cfg = context.getConfig();
  const lunch = {comidaIni: '14:00', comidaFin: '14:30'};
  const afternoon = {...lunch, teleDia: false, teleTarde: true, salida: '18:00'};
  const cases = [
    ['día completo sin pausas', {}, 420],
    ['datos históricos con segundos y pausas', {
      ...lunch, entrada: '08:00:00', salida: '18:00:00',
      desayunoIni: '09:00:00', desayunoFin: '09:25:00'
    }, 530],
    ['tope de once horas', {entrada: '07:00', salida: '22:00'}, 660],
    ['pausa de comida más corta que el mínimo', afternoon, 180],
    ['pausa de comida más larga que el mínimo', {...afternoon, comidaFin: '15:30'}, 150],
    ['tarde sin pausa registrada', {...afternoon, comidaIni: '', comidaFin: ''}, 0],
    ['salida antes de cumplirse la pausa mínima', {...afternoon, salida: '14:55'}, 0],
    ['tarde limitada por el total computado', {
      ...afternoon, entrada: '07:00', comidaIni: '07:10', comidaFin: '08:00', salida: '23:00'
    }, 660, {...cfg, horaLunch: 0}],
    ['tarde limitada por la hora mínima de entrada', afternoon, 90, {...cfg, hourIn: 990, horaMinsalida: 1140}],
    ['marcas antiguas duplicadas', {...lunch, teleDia: true, teleTarde: true, salida: '18:00'}, 540],
    ['sin marca de teletrabajo', {teleDia: false}, 0],
    ['festivo con marca antigua', {tipo: 'festivo'}, 0],
    ['sin entrada', {entrada: ''}, 0],
    ['viernes sin salida confirmada', {date: new Date(2026, 11, 18), salida: ''}, 0],
    ['descanso a medias', {desayunoIni: '09:00'}, 0],
    ['comida a medias', {comidaFin: '14:30'}, 0],
    ['hora inválida', {entrada: '08:60'}, 0],
    ['hora malformada', {salida: '17:00x'}, 0],
    ['tipo de hora inválido', {salida: 1700}, 0],
    ['pausas solapadas', {...afternoon, desayunoIni: '13:40', desayunoFin: '14:10'}, 0],
    ['salida anterior a la entrada', {entrada: '16:00'}, 0],
    ['jornada con suma negativa', {}, 0, {...cfg, hourIn: 960}]
  ];

  for (const [label, fields, expected, config = cfg] of cases) {
    assert.equal(context.getTeleDayConsumed(createTeleDay(2026, 11, fields), config), expected, label);
  }
});

test('los asuntos propios de diciembre no devuelven horas a la bolsa de teletrabajo', () => {
  const day = (date, fields) => createTeleDay(2026, 11, {date: new Date(2026, 11, date), ...fields});
  const afternoon = {salida: '17:00', comidaIni: '15:00', comidaFin: '15:30'};
  const days = [
    day(11, {salida: '13:45'}),
    day(14, {tipo: 'propios', entrada: '', salida: '', teleDia: false}),
    day(15, afternoon),
    day(16, {...afternoon, teleDia: false, teleTarde: true}),
    day(17, {tipo: 'propios', entrada: '', salida: '', teleDia: false}),
    day(18, {salida: '14:00'}),
    day(21, {tipo: 'propios', entrada: '', salida: '', teleDia: false})
  ];
  const {context} = createTeleworkContext({
    months: [{year: 2026, month: 11, days}],
    teleworkAllocations: {2026: {t4: '33:54'}},
    teleworkPercentByYear: {2026: 80},
    getHoraDay: () => 7 * 60 + 43
  });

  const balances = Array.from(context.computeTeleBolsaPerDay(), ({bolsa}) => context.minsToTime(bolsa));
  assert.deepEqual(balances, ['09:39', '09:39', '01:39', '00:39', '00:39', '-05:21', '-05:21']);
});

test('el editor solo aplica la marca de teletrabajo al guardar el fichaje', async () => {
  const day = createTeleDay(2026, 11, {
    teleDia: false, comidaIni: '14:00', comidaFin: '15:00', salida: '17:00'
  });
  const savedModes = [];
  const {context, inputs} = createTeleworkContext({
    months: [{id: 'december', year: 2026, month: 11, days: [day]}],
    _deIdx: null, dayEditTeleMode: null,
    renderTable: () => {}, renderStats: () => {}, _showConfigToast: () => {},
    saveDay: async (_monthId, _dayIndex, savedDay) => {
      savedModes.push([savedDay.teleDia, savedDay.teleTarde]);
      return true;
    }
  });
  for (const key of [
    'day-edit-subtitle', 'day-edit-date-row', 'day-edit-modal', 'de-tele-dia', 'de-tele-tarde',
    'de-entrada', 'de-salida', 'de-desayunoIni', 'de-desayunoFin', 'de-comidaIni', 'de-comidaFin', 'de-notas'
  ]) {
    inputs[key] = {value: '', style: {}, classList: {add: () => {}, remove: () => {}, toggle: () => {}}};
  }
  [
    'renderDayEditTeleButtons', '_dePopulateFields', 'openDayEdit', 'deToggleTele', 'saveDayEdit', 'closeModal'
  ].forEach(name => vm.runInContext(extractFunction(name), context));

  context.openDayEdit(0);
  context.deToggleTele('dia');
  assert.equal(inputs['de-tele-tarde'].disabled, true);
  context.closeModal('day-edit-modal');
  assert.equal(context.getTeleDayConsumed(day, context.getConfig()), 0);
  assert.deepEqual(savedModes, []);

  context.openDayEdit(0);
  assert.equal(inputs['de-tele-tarde'].disabled, false);
  context.deToggleTele('tarde');
  context.saveDayEdit();
  await Promise.resolve();
  assert.deepEqual(savedModes, [[false, true]]);
  assert.equal(context.getTeleDayConsumed(day, context.getConfig()), 120);
});

test('el CSV mantiene el trimestre de los fichajes y no convierte una salida prevista en real', () => {
  let csv;
  const {context} = createWorkdayContext({
    months: [{year: 2026, month: 9, days: [
      createTeleDay(2026, 9, {date: new Date(2026, 9, 1)}),
      createTeleDay(2026, 9, {date: new Date(2026, 9, 2), salida: ''})
    ]}],
    DAY_NAMES: [], MONTH_NAMES: [], applyConfiguredHolidays: month => month,
    saveState: () => {}, renderTabs: () => {}, renderTable: () => {}, renderStats: () => {}, setImportFeedback: () => {},
    downloadBlob: text => { csv = text; }
  });
  [
    'exportCSV', 'importCSV', 'parseCSVLine', 'getCsvPunchDate', 'addCalendarDays', 'createMonthData',
    'getWorkdays', 'getPrevMonthEndABS'
  ].forEach(name => vm.runInContext(extractFunction(name), context));
  context.exportCSV();
  const rows = csv.trim().split('\n').map(context.parseCSVLine);
  assert.equal(rows[1][1], '2026-10-01');
  assert.equal(rows[2][1], '2026-10-02');
  assert.equal(rows[2][9], '');
  assert.notEqual(rows[2][10], '');

  const oldCsv = csv.replace('"2026-10-01"', '"2026-09-30"').replace('"2026-10-02"', '"2026-10-01"');
  for (const exported of [csv, oldCsv]) {
    context.months = [];
    context.importCSV(exported);
    const [october] = context.months;
    assert.equal(october.month, 9);
    assert.equal(october.days[0].teleDia, true);
    assert.equal(october.days[1].teleDia, true);
    assert.equal(october.days[1].salida, '');
    assert.deepEqual({...context.getTeleConsumedByQuarter(2026)}, {0: 0, 1: 0, 2: 0, 3: 420});
  }
});

test('configura años sin meses y cambia de año sin alterar otras bolsas', () => {
  const {context, inputs} = createTeleworkContext({
    months: [{year: 2026, month: 11, days: []}],
    teleworkAllocations: {2026: {t1: '70:00', t4: '80:00'}}
  });
  context.renderTeleworkConfig();
  assert.equal(inputs['cfg-tele-year'].value, '2026');
  inputs['cfg-tele-year'].value = '2027';
  context.changeTeleworkYear(inputs['cfg-tele-year']);
  inputs['cfg-tele-t1'].value = '120:00';
  context.validateTeleworkTime(inputs['cfg-tele-t1'], 1);
  assert.equal(context.teleworkAllocations[2027].t1, '120:00');
  assert.equal(context.teleworkAllocations[2026].t1, '70:00');
  context.renderTeleworkConfig();
  assert.equal(inputs['cfg-tele-year'].value, '2026');
  assert.equal(inputs['cfg-tele-t4'].value, '80:00');
  context.months.push({year: 2027, month: 0, days: []});
  context.currentMonthIdx = 1;
  context.renderTeleworkConfig();
  assert.equal(inputs['cfg-tele-year'].value, '2027');
  assert.equal(inputs['cfg-tele-t1'].value, '120:00');
});

test('al añadir meses sugiere enero del año siguiente y usa el año actual sin meses', () => {
  const inputs = {
    'add-month-modal': {classList: {add: () => {}}},
    'new-year': {value: ''}, 'new-month': {value: ''}
  };
  const context = vm.createContext({
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [2028, 2, 1])); }
    },
    months: [{year: 2026, month: 11}],
    document: {getElementById: id => inputs[id]}
  });
  vm.runInContext(extractFunction('showAddMonthModal'), context);
  context.showAddMonthModal();
  assert.equal(inputs['new-year'].value, 2027);
  assert.equal(inputs['new-month'].value, 0);
  context.months = [];
  context.showAddMonthModal();
  assert.equal(inputs['new-year'].value, 2028);
  assert.equal(inputs['new-month'].value, 2);
});

test('admite duraciones trimestrales superiores a 23 horas y rechaza valores inválidos', () => {
  const {context, inputs} = createTeleworkContext({teleworkConfigYear: 2027});
  assert.equal(context.parseTeleworkDuration('120:30'), '120:30');
  assert.equal(context.parseTeleworkDuration('800'), '08:00');
  assert.equal(context.parseTeleworkDuration('99999:59'), '99999:59');
  ['-01:00', '120:60', '12:00:00', 'abc', '100000:00'].forEach(value => {
    inputs['cfg-tele-t1'].value = value;
    context.validateTeleworkTime(inputs['cfg-tele-t1'], 1);
    assert.equal(context.teleworkAllocations[2027], undefined);
    assert.equal(context.syncQueue.length, 0);
  });
  context.renderTeleworkConfig(2027);
  inputs['cfg-tele-year'].value = '2027.5';
  context.changeTeleworkYear(inputs['cfg-tele-year']);
  assert.equal(inputs['cfg-tele-year'].value, '2027');
});

test('separa el consumo diario, las tardes y los trimestres al cambiar de año', () => {
  const {context} = createTeleworkContext({
    months: [
      {year: 2026, month: 0, days: [createTeleDay(2026, 0)]},
      {year: 2026, month: 11, days: [createTeleDay(2026, 11)]},
      {year: 2027, month: 0, days: [
        createTeleDay(2027, 0),
        createTeleDay(2027, 0, {teleDia: false, teleTarde: true, comidaIni: '14:00', comidaFin: '14:30', salida: '17:00'}),
        createTeleDay(2027, 0, {tipo: 'vacaciones'}),
        createTeleDay(2027, 0, {salida: ''})
      ]},
      {year: 2027, month: 1, days: [createTeleDay(2027, 1)]},
      {year: 2027, month: 3, days: [createTeleDay(2027, 3)]}
    ],
    teleworkAllocations: {2026: {t1: '08:00', t4: '08:00'}, 2027: {t1: '20:00', t2: '10:00'}},
    getHoraDay: () => 0
  });
  context.currentMonthIdx = 2;
  assert.equal(context.computeTeleBolsa(2).bolsa, 20 * 60);
  assert.deepEqual(Array.from(context.computeTeleBolsaPerDay(), day => day.bolsa), [780, 660, 660, 660]);
  context.currentMonthIdx = 3;
  assert.equal(context.computeTeleBolsa(3).bolsa, 11 * 60);
  assert.equal(context.computeTeleBolsaPerDay()[0].bolsa, 4 * 60);
  context.currentMonthIdx = 4;
  assert.equal(context.computeTeleBolsaPerDay()[0].bolsa, 3 * 60);
  context.currentMonthIdx = 0;
  assert.equal(context.computeTeleBolsaPerDay()[0].bolsa, 60);
});

test('los avisos identifican el año y no arrastran excesos de años anteriores', () => {
  const {context, inputs} = createTeleworkContext({
    months: [
      {year: 2026, month: 0, days: [createTeleDay(2026, 0)]},
      {year: 2027, month: 0, days: [createTeleDay(2027, 0)]},
      {year: 2027, month: 1, days: []}
    ],
    teleworkConfigYear: 2026,
    teleworkAllocations: {2026: {t1: '05:00'}, 2027: {t1: '08:00'}}
  });
  const classes = new Set();
  inputs['tele-warning-banner'] = {
    innerHTML: '', textContent: '',
    classList: {add: name => classes.add(name), remove: name => classes.delete(name)}
  };
  context.updateTeleWarningBanner();
  assert.match(inputs['tele-warning-banner'].innerHTML, /2026 · T1.*02:00/);
  context.teleworkConfigYear = 2027;
  context.updateTeleWarningBanner();
  assert.equal(classes.has('show'), false);
  assert.equal(context.computeTeleBolsa(2).warnings.length, 0);
  context.teleworkAllocations[2027].t1 = '05:00';
  const warning = context.computeTeleBolsa(2).warnings[0];
  assert.equal(warning.year, 2027);
  assert.equal(warning.quarter, 1);
  assert.equal(warning.deficit, 120);
});

test('el dashboard cuenta solo el trimestre y año seleccionados', () => {
  const {context} = createTeleworkContext({months: [
    {year: 2026, month: 0, days: [createTeleDay(2026, 0)]},
    {year: 2027, month: 0, days: [createTeleDay(2027, 0)]},
    {year: 2027, month: 1, days: [createTeleDay(2027, 1)]},
    {year: 2027, month: 3, days: [createTeleDay(2027, 3)]}
  ]});
  assert.equal(context.getTeleConsumedUntil(context.months[2], new Date(2027, 1, 1)), 420);
  assert.equal(context.getTeleConsumedUntil(context.months[2], new Date(2027, 2, 31)), 840);
});

test('la caché local y los snapshots conservan todos los años y los fichajes', () => {
  const {context, storage} = createTeleworkContext({
    months: [{id: 'month-test', year: 2027, month: 0, days: [createTeleDay(2027, 0, {notas: 'Conservar literalmente'})]}],
    holidayCalendars: {2027: [{iso: '2027-01-01', nota: 'Año Nuevo'}]},
    teleworkAllocations: {2026: {t1: '80:00'}, 2027: {t1: '120:00', t4: '90:30'}}
  });
  context.renderTeleworkConfig(2027);
  context.saveStateLocal();
  const saved = JSON.parse(storage.get('test-cache'));
  assert.equal(saved.config.teleT1, '80:00');
  assert.equal(saved.config.teleworkByYear[2027].t1, '120:00');
  context.teleworkAllocations = {};
  context.months = [];
  assert.equal(context.loadStateLocal(), true);
  assert.equal(context.teleworkAllocations[2026].t1, '80:00');
  assert.equal(context.teleworkAllocations[2027].t4, '90:30');
  assert.equal(context.months[0].days[0].notas, 'Conservar literalmente');
  assert.equal(context.months[0].days[0].date.getFullYear(), 2027);
  assert.equal(context.holidayCalendars[2027][0].nota, 'Año Nuevo');
  const snapshot = context.createStateSnapshot();
  context.teleworkAllocations[2027].t1 = '00:00';
  context.restoreStateSnapshot(snapshot);
  assert.equal(context.teleworkAllocations[2027].t1, '120:00');
});

test('exporta e importa JSON anual y sigue admitiendo backups anteriores', () => {
  let exported;
  const {context} = createTeleworkContext({
    months: [{year: 2027, month: 0, days: [createTeleDay(2027, 0)]}],
    teleworkAllocations: {2026: {t1: '80:00'}, 2027: {t1: '120:00'}},
    downloadBlob: data => { exported = data; },
    confirm: () => true,
    applyAutomaticHolidaysToExistingMonths: () => [],
    saveState: () => {}, renderTabs: () => {}, renderTable: () => {}, renderStats: () => {},
    setImportFeedback: () => {}
  });
  ['exportJSON', 'importJSON'].forEach(name => vm.runInContext(extractFunction(name), context));
  context.exportJSON();
  context.teleworkAllocations = {};
  context.importJSON(exported);
  assert.equal(context.teleworkAllocations[2027].t1, '120:00');
  assert.equal(context.teleworkAllocations[2026].t1, '80:00');
  const legacy = JSON.parse(exported);
  delete legacy.config.teleworkByYear;
  context.importJSON(JSON.stringify(legacy));
  assert.equal(context.teleworkAllocations[2026].t1, '80:00');
  assert.equal(context.getTeleBolsaForQuarter(2027, 0), 0);
});

test('sincroniza todos los años y conserva los campos anteriores para 2026', async () => {
  let payload;
  const {context} = createTeleworkContext({
    currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    teleworkAllocations: {2026: {t1: '80:00'}, 2027: {t1: '120:00'}},
    fetch: async (_url, options) => {
      payload = JSON.parse(options.body);
      return {ok: true};
    }
  });
  context.renderTeleworkConfig(2027);
  assert.equal(await context.saveConfig(), true);
  assert.equal(payload.telet1, '80:00');
  assert.equal(payload.teletrabajo_anual[2027].t1, '120:00');
  assert.equal(context.syncQueue.length, 0);
});

test('mantiene las bolsas anuales guardadas localmente si falta la columna remota', async () => {
  const {context, storage} = createTeleworkContext({
    currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    teleworkAllocations: {2026: {t1: '80:00'}, 2027: {t1: '120:00'}},
    fetch: async () => ({ok: false, status: 400, text: async () => 'Missing column teletrabajo_anual'})
  });
  assert.equal(await context.saveConfig(), false);
  assert.deepEqual(Array.from(context.syncQueue), ['config']);
  const saved = JSON.parse(storage.get('test-cache'));
  assert.equal(saved.config.teleworkByYear[2027].t1, '120:00');
  assert.match(context.syncErrorMessage, /Falta activar las bolsas anuales/);
});

test('recupera las bolsas anuales de Supabase y migra configuraciones remotas antiguas', async () => {
  let remoteConfig = {telet1: '80:00', festivos: {}, teletrabajo_anual: {2027: {t1: '120:00'}}};
  const {context, inputs} = createTeleworkContext({
    currentUser: {id: 'user-test'}, currentSession: {access_token: 'test-token'},
    SUPABASE_URL: 'https://example.invalid', SUPABASE_ANON_KEY: 'test-key',
    fetch: async url => ({ok: true, status: 200, json: async () => {
      if (url.includes('/months?')) return [{id: 'month-test', year: 2027, month: 1}];
      if (url.includes('/days?')) return [];
      return [remoteConfig];
    }})
  });
  assert.equal(await context.loadDataFromSupabase(), true);
  assert.equal(context.teleworkAllocations[2026].t1, '80:00');
  assert.equal(inputs['cfg-tele-t1'].value, '120:00');
  assert.equal(inputs['cfg-tele-year'].value, '2027');
  remoteConfig = {telet1: '70:00', festivos: {}};
  assert.equal(await context.loadDataFromSupabase(), true);
  assert.equal(context.teleworkAllocations[2026].t1, '70:00');
  assert.equal(context.getTeleBolsaForQuarter(2027, 0), 0);
});

test('la salida automática del viernes actualiza el saldo propagado', () => {
  const context = createContext({
    applyBolsaBoundaryForDate: (_date, abs) => abs,
    getHoraDay: () => 7 * 60,
    getBolsaCap: () => 5 * 60
  });
  const day = {
    date: new Date(2026, 0, 9),
    tipo: 'habil',
    entrada: '08:00',
    salida: ''
  };

  const result = context.calculateBolsaDay(day, 60, {
    hourIn: 7 * 60,
    desayunoTime: 15,
    horaLunch: 60,
    horaMinsalida: 13 * 60 + 45
  });

  assert.equal(result.salida, '14:00');
  assert.equal(result.salidaAuto, true);
  assert.equal(result.suma, 6 * 60);
  assert.equal(result.diario, -60);
  assert.equal(result.abs, 0);
});

test('el viernes recomienda la salida usando la bolsa aunque ya tenga salida programada', () => {
  const context = createContext({
    applyBolsaBoundaryForDate: (_date, abs) => abs,
    getHoraDay: () => 7 * 60,
    getBolsaCap: () => 5 * 60
  });
  const day = {
    date: new Date(2026, 7, 28),
    tipo: 'habil',
    entrada: '08:00',
    salida: '15:00'
  };

  const result = context.calculateBolsaDay(day, 2 * 60, {
    hourIn: 7 * 60,
    desayunoTime: 15,
    horaLunch: 60,
    horaMinsalida: 13 * 60 + 45
  });

  assert.equal(result.salida, '15:00');
  assert.equal(result.salidaRecomendada, '13:45');
  assert.equal(result.salidaAuto, false);
  assert.equal(result.diario, 0);
  assert.equal(result.abs, 2 * 60);
});

test('el viernes sin bolsa positiva mantiene la salida normal aunque tenga otra programada', () => {
  const context = createContext({
    applyBolsaBoundaryForDate: (_date, abs) => abs,
    getHoraDay: () => 7 * 60,
    getBolsaCap: () => 5 * 60
  });
  const day = {
    date: new Date(2026, 7, 28),
    tipo: 'habil',
    entrada: '08:00',
    salida: '14:30'
  };

  const result = context.calculateBolsaDay(day, -30, {
    hourIn: 7 * 60,
    desayunoTime: 15,
    horaLunch: 60,
    horaMinsalida: 13 * 60 + 45
  });

  assert.equal(result.salida, '14:30');
  assert.equal(result.salidaRecomendada, '15:00');
  assert.equal(result.salidaAuto, false);
  assert.equal(result.diario, -30);
  assert.equal(result.abs, -60);
});

test('el viernes aplica el tope al saldo después de calcular la jornada', () => {
  const context = createContext({
    applyBolsaBoundaryForDate: (_date, abs) => abs,
    calcFridaySalida: () => null,
    getHoraDay: () => 7 * 60,
    minsToTime: () => '',
    calcSuma: () => 9 * 60,
    getBolsaCap: () => 2 * 60
  });
  const day = {
    date: new Date(2026, 6, 3),
    tipo: 'habil',
    entrada: '08:00',
    salida: '17:00'
  };

  const result = context.calculateBolsaDay(day, 90, {});

  assert.equal(result.diario, 2 * 60);
  assert.equal(result.abs, 2 * 60);
});

test('los días no hábiles conservan el límite aplicado en la frontera', () => {
  const context = createContext({
    applyBolsaBoundaryForDate: () => 2 * 60,
    calcFridaySalida: () => null,
    getHoraDay: () => 7 * 60,
    minsToTime: () => '',
    calcSuma: () => {
      throw new Error('No debe calcular una jornada no hábil');
    },
    getBolsaCap: () => 5 * 60
  });
  const day = {
    date: new Date(2026, 8, 16),
    tipo: 'festivo',
    entrada: '',
    salida: ''
  };

  const result = context.calculateBolsaDay(day, 4 * 60, {});

  assert.equal(result.abs, 2 * 60);
  assert.equal(result.suma, null);
});

test('restaura la caché local cuando Supabase no devuelve meses', () => {
  const context = vm.createContext({});
  vm.runInContext(extractFunction('hasMonthData'), context);
  vm.runInContext(extractFunction('shouldRestoreLocalSnapshot'), context);

  const localSnapshot = { months: [{ year: 2026, month: 6, days: [] }] };

  assert.equal(context.shouldRestoreLocalSnapshot(true, [], localSnapshot), true);
  assert.equal(context.shouldRestoreLocalSnapshot(false, [], localSnapshot), false);
  assert.equal(context.shouldRestoreLocalSnapshot(true, [{ id: 'remote-month' }], localSnapshot), false);
  assert.equal(context.shouldRestoreLocalSnapshot(true, [], { months: [] }), false);
});

test('el dashboard selecciona el mes, trimestre móvil y año activos', () => {
  const context = vm.createContext({});
  vm.runInContext(extractFunction('getDashboardMonthIndexes'), context);
  const sourceMonths = [
    { year: 2025, month: 11 },
    { year: 2026, month: 0 },
    { year: 2026, month: 1 },
    { year: 2026, month: 2 },
    { year: 2026, month: 3 },
    { year: 2026, month: 6 }
  ];

  assert.deepEqual(
    Array.from(context.getDashboardMonthIndexes(sourceMonths, 2, 'month')),
    [2]
  );
  assert.deepEqual(
    Array.from(context.getDashboardMonthIndexes(sourceMonths, 2, 'quarter')),
    [0, 1, 2]
  );
  assert.deepEqual(
    Array.from(context.getDashboardMonthIndexes(sourceMonths, 2, 'year')),
    [1, 2, 3, 4, 5]
  );
  assert.deepEqual(
    Array.from(context.getDashboardMonthIndexes(sourceMonths, 99, 'year')),
    []
  );
});

test('el dashboard calcula cobertura y diferencia hasta hoy', () => {
  const days = [
    { date: new Date(2020, 0, 2), tipo: 'habil', entrada: '08:00', suma: 480 },
    { date: new Date(2020, 0, 3), tipo: 'habil', entrada: '', suma: null },
    { date: new Date(2020, 0, 6), tipo: 'vacaciones', entrada: '', suma: null }
  ];
  const context = vm.createContext({
    months: [{ year: 2020, month: 0, days }],
    currentMonthIdx: 0,
    dashboardPeriod: 'month',
    DAY_TYPES: [
      { key: 'habil' },
      { key: 'vacaciones' }
    ],
    getDashboardMonthIndexes: () => [0],
    getConfig: () => ({}),
    computeBolsaUpTo: () => 0,
    calculateBolsaDay: (day, abs) => ({
      abs: day.suma === null ? abs : abs + day.suma - 480,
      expected: day.tipo === 'habil' ? 480 : 0,
      suma: day.suma,
      salida: '16:00'
    }),
    timeToMins: value => value === '08:00' ? 480 : 960,
    getDashboardDayTeleMinutes: () => 0,
    getDashboardBucketLabel: () => 'Sem 1',
    getDashboardPeriodLabel: () => 'Enero 2020',
    getTeleConsumedUntil: () => 0,
    getEffectiveTeleworkAllocation: (year, quarter) => {
      assert.equal(year, 2020);
      assert.equal(quarter, 0);
      return 0;
    },
    getQuarterForMonth: () => 0
  });
  vm.runInContext(extractFunction('buildDashboardData'), context);

  const result = context.buildDashboardData();

  assert.equal(result.worked, 480);
  assert.equal(result.expected, 960);
  assert.equal(result.difference, -480);
  assert.equal(result.completedDays, 1);
  assert.equal(result.pendingDays, 1);
  assert.equal(result.typeCounts.vacaciones, 1);
});

test('detecta fichajes pasados incompletos y omite futuros o no hábiles', () => {
  const context = vm.createContext({
    validateDaySequence: day => day.invalid ? [{ field: 'salida' }] : []
  });
  vm.runInContext(extractFunction('getPendingPunches'), context);
  const sourceMonths = [{
    year: 2026,
    month: 6,
    days: [
      { date: new Date(2026, 6, 27), tipo: 'habil', entrada: '', salida: '' },
      { date: new Date(2026, 6, 28), tipo: 'habil', entrada: '08:00', salida: '' },
      { date: new Date(2026, 6, 29), tipo: 'habil', entrada: '08:00', salida: '15:00', invalid: true },
      { date: new Date(2026, 6, 30), tipo: 'habil', entrada: '', salida: '' },
      { date: new Date(2026, 6, 30), tipo: 'habil', entrada: '08:00', salida: '' },
      { date: new Date(2026, 6, 31), tipo: 'habil', entrada: '', salida: '' },
      { date: new Date(2026, 6, 28), tipo: 'vacaciones', entrada: '', salida: '' }
    ]
  }];

  const result = context.getPendingPunches(sourceMonths, new Date(2026, 6, 30, 12));

  assert.deepEqual(
    Array.from(result, item => item.reason),
    ['Falta la salida', 'Horario incoherente', 'Falta la salida', 'Sin entrada ni salida']
  );
});

test('el panel Hoy localiza el día real y representa sus estados', () => {
  const context = vm.createContext({
    DAY_TYPES: [
      {key: 'habil', label: 'Hábil'},
      {key: 'festivo', label: 'Festivo'}
    ],
    validateDaySequence: day => day.invalid ? [{field: 'salida'}] : []
  });
  vm.runInContext(extractFunction('toLocalIsoDate'), context);
  vm.runInContext(extractFunction('getTodayPanelData'), context);

  const today = {
    date: new Date(2026, 6, 30),
    tipo: 'habil',
    entrada: '',
    salida: ''
  };
  const sourceMonths = [
    {
      year: 2026,
      month: 0,
      days: [{date: new Date(2026, 0, 30), tipo: 'habil', entrada: '08:00', salida: '15:00'}]
    },
    {year: 2026, month: 6, days: [today]}
  ];
  const now = new Date(2026, 6, 30, 12);

  let result = context.getTodayPanelData(sourceMonths, now);
  assert.equal(result.monthIdx, 1);
  assert.equal(result.dayIdx, 0);
  assert.equal(result.state, 'not-started');

  today.entrada = '08:00';
  result = context.getTodayPanelData(sourceMonths, now);
  assert.equal(result.state, 'in-progress');

  today.salida = '15:00';
  result = context.getTodayPanelData(sourceMonths, now);
  assert.equal(result.state, 'complete');

  today.invalid = true;
  result = context.getTodayPanelData(sourceMonths, now);
  assert.equal(result.state, 'invalid');

  today.invalid = false;
  today.tipo = 'festivo';
  today.notas = 'Festivo autonómico';
  result = context.getTodayPanelData(sourceMonths, now);
  assert.equal(result.state, 'non-working');
  assert.equal(result.typeLabel, 'Festivo');

  assert.equal(
    context.getTodayPanelData([], new Date(2026, 7, 1, 12)).state,
    'weekend'
  );
  assert.equal(
    context.getTodayPanelData([], new Date(2026, 7, 3, 12)).state,
    'missing'
  );
});

test('el panel Hoy calcula el saldo hasta la fila actual', () => {
  const days = [
    {date: new Date(2026, 6, 30), entrada: '08:05', salida: '', delta: -10},
    {date: new Date(2026, 6, 29), entrada: '08:00', salida: '15:00', delta: 20},
    {date: new Date(2026, 6, 31), entrada: '08:00', salida: '15:00', delta: 999}
  ];
  const calls = [];
  const context = vm.createContext({
    months: [{days}],
    getConfig: () => ({horaDay: 420}),
    computeBolsaUpTo: () => 30,
    calculateBolsaDay: (day, abs) => {
      calls.push(day);
      return {
        abs: abs + day.delta,
        salida: day.salida || '14:55',
        salidaAuto: !day.salida,
        suma: 410,
        diario: -10
      };
    }
  });
  vm.runInContext(extractFunction('toLocalIsoDate'), context);
  vm.runInContext(extractFunction('getTodayPanelMetrics'), context);

  const result = context.getTodayPanelMetrics({
    monthIdx: 0,
    dayIdx: 0,
    iso: '2026-07-30',
    day: {...days[0], tipo: 'habil'}
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].date.getDate(), 29);
  assert.equal(calls[1].date.getDate(), 30);
  assert.equal(result.entry, '08:05');
  assert.equal(result.exit, '14:55');
  assert.equal(result.exitPredicted, true);
  assert.equal(result.total, 410);
  assert.equal(result.difference, -10);
  assert.equal(result.balance, 40);
});

test('Editar hoy abre el mes y la fila correctos', () => {
  const calls = [];
  const context = vm.createContext({
    currentMonthIdx: 0,
    months: [
      {year: 2026, month: 5, days: []},
      {
        year: 2026,
        month: 6,
        days: [
          {date: new Date(2026, 6, 30), tipo: 'habil', entrada: '', salida: ''},
          {date: new Date(2026, 6, 29), tipo: 'habil', entrada: '', salida: ''}
        ]
      }
    ],
    DAY_TYPES: [{key: 'habil', label: 'Hábil'}],
    validateDaySequence: () => [],
    renderTabs: () => calls.push('tabs'),
    switchAppView: view => {
      calls.push(`view:${view}`);
      context.months[1].days.sort((a, b) => a.date - b.date);
    },
    setMobileSidebarOpen: open => calls.push(`sidebar:${open}`),
    openDayEdit: dayIdx => calls.push(`edit:${dayIdx}`)
  });
  vm.runInContext(extractFunction('toLocalIsoDate'), context);
  vm.runInContext(extractFunction('getTodayPanelData'), context);
  vm.runInContext(extractFunction('openTodayPunch'), context);

  context.openTodayPunch(new Date(2026, 6, 30, 12));

  assert.equal(context.currentMonthIdx, 1);
  assert.deepEqual(calls, ['tabs', 'view:records', 'sidebar:false', 'edit:1']);
});

test('el panel Hoy programa su actualización al siguiente día', () => {
  const calls = [];
  const context = vm.createContext({
    todayPanelRefreshTimer: 7,
    window: {
      clearTimeout: timer => calls.push(`clear:${timer}`),
      setTimeout: (_callback, delay) => {
        calls.push(`delay:${delay}`);
        return 8;
      }
    }
  });
  vm.runInContext(extractFunction('scheduleTodayPanelRefresh'), context);

  context.scheduleTodayPanelRefresh(new Date(2026, 6, 30, 23, 59, 0));

  assert.deepEqual(calls, ['clear:7', 'delay:60100']);
  assert.equal(context.todayPanelRefreshTimer, 8);
});

test('ordena las notas por fecha y versión descendentes', () => {
  const context = vm.createContext({});
  vm.runInContext(extractFunction('compareVersionsDescending'), context);
  vm.runInContext(extractFunction('getSortedReleaseNotes'), context);

  const sorted = context.getSortedReleaseNotes([
    {version: '2.9.0', date: '2026-07-30'},
    {version: '2.11.0', date: '2026-07-30'},
    {version: '3.0.0', date: '2026-06-01'},
    {version: '2.10.0', date: '2026-07-30'}
  ]);

  assert.deepEqual(
    Array.from(sorted, release => release.version),
    ['2.11.0', '2.10.0', '2.9.0', '3.0.0']
  );
});

test('renderiza las notas de versión sin interpretar HTML', () => {
  const context = vm.createContext({});
  [
    'escapeHtmlAttribute',
    'compareVersionsDescending',
    'getSortedReleaseNotes',
    'formatReleaseDate',
    'renderReleaseNotesMarkup'
  ].forEach(name => vm.runInContext(extractFunction(name), context));

  const markup = context.renderReleaseNotesMarkup([{
    version: '2.14.0<script>',
    date: '2026-07-30',
    title: '<img src=x onerror=alert(1)>',
    changes: ['Mejora <b>importante</b>']
  }]);

  assert.doesNotMatch(markup, /<script>|<img|<b>/);
  assert.match(markup, /2\.14\.0&lt;script&gt;/);
  assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(markup, /Mejora &lt;b&gt;importante&lt;\/b&gt;/);
  assert.match(markup, /datetime="2026-07-30"/);
  assert.equal((markup.match(/class="release-note latest"/g) || []).length, 1);
  assert.match(context.renderReleaseNotesMarkup([]), /No hay notas de versión disponibles/);
});

test('abre y cierra las notas restaurando el foco', () => {
  const values = new Set();
  const calls = [];
  const documentMock = {
    activeElement: null,
    querySelector: selector => elements[selector] || null
  };
  const trigger = {
    focus: () => {
      calls.push('trigger-focus');
      documentMock.activeElement = trigger;
    }
  };
  const closeButton = {
    focus: () => {
      calls.push('close-focus');
      documentMock.activeElement = closeButton;
    }
  };
  const list = {
    innerHTML: '',
    focus: () => {
      calls.push('list-focus');
      documentMock.activeElement = list;
    }
  };
  const modal = {
    classList: {
      add: value => values.add(value),
      remove: value => values.delete(value),
      contains: value => values.has(value)
    },
    contains: element => element === list || element === closeButton,
    querySelectorAll: () => [list, closeButton]
  };
  const elements = {
    '#release-notes-modal': modal,
    '#release-notes-list': list,
    '#release-notes-close': closeButton,
    '#release-notes-trigger': trigger
  };
  documentMock.activeElement = trigger;
  const context = vm.createContext({
    document: documentMock,
    releaseNotesReturnFocus: null,
    setMobileSidebarOpen: open => calls.push(`sidebar:${open}`)
  });
  vm.runInContext(extractConstArray('RELEASE_NOTES'), context);
  [
    'escapeHtmlAttribute',
    'compareVersionsDescending',
    'getSortedReleaseNotes',
    'formatReleaseDate',
    'renderReleaseNotesMarkup',
    'openReleaseNotesModal',
    'closeReleaseNotesModal',
    'handleReleaseNotesBackdrop',
    'handleReleaseNotesKeydown'
  ].forEach(name => vm.runInContext(extractFunction(name), context));

  context.openReleaseNotesModal();
  assert.equal(values.has('show'), true);
  assert.match(list.innerHTML, /v2\.14\.0/);
  assert.deepEqual(calls, ['sidebar:false', 'list-focus']);

  let prevented = 0;
  documentMock.activeElement = closeButton;
  context.handleReleaseNotesKeydown({
    key: 'Tab',
    shiftKey: false,
    preventDefault: () => { prevented++; }
  });
  assert.equal(documentMock.activeElement, list);

  context.handleReleaseNotesKeydown({
    key: 'Tab',
    shiftKey: true,
    preventDefault: () => { prevented++; }
  });
  assert.equal(documentMock.activeElement, closeButton);

  documentMock.activeElement = trigger;
  context.handleReleaseNotesKeydown({
    key: 'Tab',
    shiftKey: false,
    preventDefault: () => { prevented++; }
  });
  assert.equal(documentMock.activeElement, list);

  context.handleReleaseNotesKeydown({
    key: 'Escape',
    shiftKey: false,
    preventDefault: () => { prevented++; }
  });
  assert.equal(values.has('show'), false);
  assert.equal(documentMock.activeElement, trigger);
  assert.equal(prevented, 4);

  context.openReleaseNotesModal();
  context.handleReleaseNotesBackdrop({target: {}, currentTarget: modal});
  assert.equal(values.has('show'), true);
  context.handleReleaseNotesBackdrop({target: modal, currentTarget: modal});
  assert.equal(values.has('show'), false);
});

test('mantiene coherentes la versión visible, las notas y la caché', () => {
  const context = vm.createContext({});
  vm.runInContext(extractConstArray('RELEASE_NOTES'), context);
  vm.runInContext(extractFunction('compareVersionsDescending'), context);
  vm.runInContext(extractFunction('getSortedReleaseNotes'), context);
  const releaseNotes = vm.runInContext('RELEASE_NOTES', context);
  const sortedNotes = context.getSortedReleaseNotes(releaseNotes);

  const currentVersion = releaseNotes[0].version;
  assert.equal(releaseNotes.at(-1).version, '2.3.17');
  assert.deepEqual(
    Array.from(releaseNotes, release => release.version),
    Array.from(sortedNotes, release => release.version)
  );
  assert.equal(new Set(Array.from(releaseNotes, release => release.version)).size, releaseNotes.length);
  assert.ok(releaseNotes.every(release =>
    /^\d+\.\d+\.\d+$/.test(release.version)
    && /^\d{4}-\d{2}-\d{2}$/.test(release.date)
    && !Number.isNaN(Date.parse(`${release.date}T00:00:00Z`))
    && typeof release.title === 'string'
    && release.title.length > 0
    && Array.isArray(release.changes)
    && release.changes.length > 0
  ));
  assert.equal(html.match(/id="app-version">v([^<]+)</)?.[1], currentVersion);
  assert.match(html, /const APP_VERSION = RELEASE_NOTES\[0\]\.version;/);
  assert.match(html, /const swVersion = APP_VERSION;/);
  assert.equal(serviceWorker.match(/const APP_VERSION = '([^']+)';/)?.[1], currentVersion);
});

test('actualiza desde Supabase al volver sin operaciones locales pendientes', () => {
  const context = vm.createContext({});
  vm.runInContext(extractFunction('shouldRefreshRemoteData'), context);

  const ready = {
    visibilityState: 'visible',
    hasUser: true,
    online: true,
    activeOperations: 0,
    pendingDaySaves: false,
    configSaving: false,
    modalOpen: false
  };

  assert.equal(context.shouldRefreshRemoteData(ready), true);
  assert.equal(context.shouldRefreshRemoteData({ ...ready, pendingDaySaves: true }), false);
  assert.equal(context.shouldRefreshRemoteData({ ...ready, activeOperations: 1 }), false);
  assert.equal(context.shouldRefreshRemoteData({ ...ready, modalOpen: true }), false);
  assert.equal(context.shouldRefreshRemoteData({ ...ready, visibilityState: 'hidden' }), false);
});

test('el service worker no cachea peticiones remotas', () => {
  assert.match(
    serviceWorker,
    /request\.method !== 'GET' \|\| url\.origin !== self\.location\.origin/
  );
});

test('reserva espacio para la bolsa de teletrabajo sin invadir el tipo', () => {
  assert.match(html, /\.tele-cell\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow:\s*hidden;/);
  assert.match(html, /\.tele-bolsa\s*\{[\s\S]*?flex:\s*0 0 52px;/);
  assert.match(
    html,
    /@media \(min-width: 1101px\) and \(max-width: 1650px\)[\s\S]*?th:nth-child\(12\)\s*\{\s*width:\s*184px;/
  );
  assert.match(html, /th:nth-child\(14\)\s*\{\s*width:\s*112px;/);
  assert.match(html, /th:nth-child\(15\)\s*\{\s*width:\s*48px;/);
});

test('expone el modal de versiones con estructura accesible', () => {
  assert.match(html, /id="release-notes-trigger"[\s\S]*?aria-haspopup="dialog"[\s\S]*?aria-controls="release-notes-modal"/);
  assert.match(html, /id="release-notes-modal"/);
  assert.match(html, /role="dialog"\s+aria-modal="true"\s+aria-labelledby="release-notes-modal-title"/);
  assert.match(html, /id="release-notes-modal-title">Cambios y mejoras</);
  assert.match(html, /id="release-notes-list"[^>]+tabindex="0"[^>]+aria-label="Historial de versiones"/);
  assert.match(html, /id="release-notes-close"[^>]+onclick="closeReleaseNotesModal\(\)"/);
  assert.match(html, /document\.addEventListener\('keydown', handleReleaseNotesKeydown\)/);
  assert.match(html, /#release-notes-modal \.modal[\s\S]*?max-height:/);
});

test('integra el manual accesible y su descarga DOCX', () => {
  assert.match(html, /id="manual-trigger"[\s\S]*?aria-haspopup="dialog"[\s\S]*?aria-controls="manual-modal"/);
  assert.match(html, /id="manual-modal"[\s\S]*?role="dialog"\s+aria-modal="true"\s+aria-labelledby="manual-modal-title"/);
  assert.match(html, /id="manual-frame"[\s\S]*?src="MANUAL_USUARIO\.html"/);
  assert.match(html, /href="Manual_de_usuario_Fichajes\.docx"[\s\S]*?download/);
  assert.match(html, /id="manual-close"[^>]+onclick="closeManualModal\(\)"/);
  assert.match(html, /document\.addEventListener\('keydown', handleManualKeydown\)/);
  assert.match(embeddedManual, /Manual de usuario de Fichajes/);
  assert.match(embeddedManual, /Versión de la aplicación: 2\.21\.0/);
  assert.match(embeddedManual, /Dashboard de estadísticas/);
  assert.match(serviceWorker, /'\.\/MANUAL_USUARIO\.html'/);
  assert.match(serviceWorker, /'\.\/Manual_de_usuario_Fichajes\.docx'/);
});

test('abre y cierra el manual restaurando el foco', () => {
  const values = new Set();
  const calls = [];
  const trigger = {focus: () => calls.push('trigger-focus')};
  const closeButton = {focus: () => calls.push('close-focus')};
  const modal = {
    classList: {
      add: value => values.add(value),
      remove: value => values.delete(value)
    }
  };
  const elements = {
    '#manual-modal': modal,
    '#manual-trigger': trigger,
    '#manual-close': closeButton
  };
  const context = vm.createContext({
    document: {
      activeElement: trigger,
      querySelector: selector => elements[selector] || null
    },
    manualReturnFocus: null,
    setMobileSidebarOpen: open => calls.push(`sidebar:${open}`)
  });
  ['openManualModal', 'closeManualModal', 'handleManualBackdrop']
    .forEach(name => vm.runInContext(extractFunction(name), context));

  context.openManualModal();
  assert.equal(values.has('show'), true);
  assert.deepEqual(calls, ['sidebar:false', 'close-focus']);

  context.handleManualBackdrop({target: {}, currentTarget: modal});
  assert.equal(values.has('show'), true);
  context.handleManualBackdrop({target: modal, currentTarget: modal});
  assert.equal(values.has('show'), false);
  assert.equal(calls.at(-1), 'trigger-focus');
});

test('prioriza los estados de sincronización activos y recuperables', () => {
  const context = vm.createContext({
    isOnline: true,
    activeSyncOperations: 0,
    syncErrorMessage: '',
    syncQueue: []
  });
  vm.runInContext(extractFunction('getSyncStatus'), context);

  assert.equal(context.getSyncStatus(), 'synced');
  context.syncQueue = ['config'];
  assert.equal(context.getSyncStatus(), 'pending');
  context.syncErrorMessage = 'fallo';
  assert.equal(context.getSyncStatus(), 'error');
  context.activeSyncOperations = 1;
  assert.equal(context.getSyncStatus(), 'syncing');
  context.isOnline = false;
  assert.equal(context.getSyncStatus(), 'offline');
});

test('la vista móvil expone tarjetas etiquetadas y acceso al panel', () => {
  assert.match(html, /class="attendance-table"/);
  assert.match(html, /id="today-panel"/);
  assert.match(html, /aria-label="Panel rápido de hoy"/);
  assert.match(html, /class="today-panel-metrics"/);
  assert.match(html, /onclick="openTodayPunch\(\)"/);
  assert.match(html, /@media \(max-width: 520px\)[\s\S]*?\.today-panel-metrics/);
  assert.match(html, /document\.addEventListener\('visibilitychange'/);
  assert.match(html, /data-label="Entrada"/);
  assert.match(html, /data-label="Salida"/);
  assert.match(html, /id="mobile-panel-btn"/);
  assert.match(html, /class="mobile-sidebar-close"/);
  assert.match(html, /id="sidebar-backdrop"/);
});

test('el contenedor principal se adapta dinámicamente al viewport', () => {
  assert.match(html, /height:\s*100dvh/);
  assert.match(html, /\.main\s*\{[\s\S]*?flex:\s*1 1 auto;[\s\S]*?min-height:\s*0;/);
  assert.match(html, /\.content\s*\{[\s\S]*?min-width:\s*0;[\s\S]*?overflow:\s*auto;/);
  assert.match(html, /width:\s*clamp\(220px,\s*18vw,\s*320px\)/);
  assert.match(html, /grid-template-columns:\s*repeat\(auto-fit,/);
  assert.match(html, /@media \(max-width:\s*1100px\)/);
  assert.match(html, /#month-actions\s*\{[\s\S]*?flex:\s*1 1 0;[\s\S]*?overflow:\s*hidden;/);
  assert.match(html, /\.tabs\s*\{[\s\S]*?overflow-x:\s*auto;/);
});

test('la navegación mensual limita el contenido y actualiza sus controles', () => {
  const tabs = {
    scrollWidth: 1200,
    clientWidth: 600,
    scrollLeft: 0,
    querySelector: () => null
  };
  const previous = { style: {}, disabled: false };
  const next = { style: {}, disabled: false };
  const context = vm.createContext({
    compactMonthTabs: {matches: false},
    document: {
      querySelector: selector => ({
        '#tabs': tabs,
        '#tabs-prev': previous,
        '#tabs-next': next
      })[selector]
    }
  });
  vm.runInContext(extractFunction('syncTabsViewport'), context);

  context.syncTabsViewport();
  assert.equal(previous.style.display, 'flex');
  assert.equal(next.style.display, 'flex');
  assert.equal(previous.disabled, true);
  assert.equal(next.disabled, false);

  tabs.scrollLeft = 600;
  context.syncTabsViewport();
  assert.equal(previous.disabled, false);
  assert.equal(next.disabled, true);

  tabs.scrollWidth = 600;
  context.syncTabsViewport();
  assert.equal(previous.style.display, 'none');
  assert.equal(next.style.display, 'none');
});

test('el selector compacto mantiene juntos los meses vecinos y navega con ambas flechas', () => {
  const tabs = {scrollWidth: 180, clientWidth: 180};
  const previous = {style: {}};
  const next = {style: {}};
  const context = vm.createContext({
    compactMonthTabs: {matches: true},
    months: Array.from({length: 6}, (_, month) => ({month, year: 2026})),
    currentMonthIdx: 3,
    document: {
      querySelector: selector => ({
        '#tabs': tabs,
        '#tabs-prev': previous,
        '#tabs-next': next
      })[selector]
    },
    requestAnimationFrame: callback => callback(),
    renderHolidaySummary: () => {},
    renderWorkdayConfig: () => {},
    renderTeleworkConfig: () => {},
    updateTeleWarningBanner: () => {},
    renderActiveView: () => {}
  });
  vm.runInContext(extractConstArray('MONTH_NAMES'), context);
  ['renderTabs', 'syncTabsViewport', 'tabsScroll', 'switchMonth'].forEach(name =>
    vm.runInContext(extractFunction(name), context)
  );
  const nearbyMonths = () => Array.from(
    tabs.innerHTML.matchAll(/class="tab(?: active)? tab-nearby" onclick="switchMonth\((\d+)\)"/g),
    match => Number(match[1])
  );

  context.renderTabs();
  assert.deepEqual(nearbyMonths(), [2, 3, 4]);
  assert.equal(previous.style.display, 'flex');
  assert.equal(next.style.display, 'flex');

  context.tabsScroll(1);
  assert.equal(context.currentMonthIdx, 4);
  assert.deepEqual(nearbyMonths(), [3, 4, 5]);
  context.tabsScroll(1);
  context.tabsScroll(1);
  assert.equal(context.currentMonthIdx, 5);
  assert.deepEqual(nearbyMonths(), [3, 4, 5]);
  assert.equal(next.disabled, true);

  context.tabsScroll(-1);
  assert.equal(context.currentMonthIdx, 4);
  assert.equal(next.disabled, false);
  context.switchMonth(0);
  context.tabsScroll(-1);
  assert.equal(context.currentMonthIdx, 0);
  assert.deepEqual(nearbyMonths(), [0, 1, 2]);
  assert.equal(previous.disabled, true);

  context.months = context.months.slice(0, 1);
  context.renderTabs();
  assert.deepEqual(nearbyMonths(), [0]);
  assert.equal(next.disabled, true);
});

test('centra con precisión la pestaña del mes activo', () => {
  const activeTab = {
    getBoundingClientRect: () => ({left: 710, width: 60})
  };
  const tabs = {
    scrollWidth: 1200,
    clientWidth: 600,
    scrollLeft: 100,
    style: {scrollBehavior: ''},
    querySelector: () => activeTab,
    getBoundingClientRect: () => ({left: 110})
  };
  const context = vm.createContext({Math});
  vm.runInContext(extractFunction('centerActiveMonthTab'), context);

  context.centerActiveMonthTab(tabs);

  assert.equal(tabs.scrollLeft, 430);
  assert.equal(tabs.style.scrollBehavior, '');
});

test('muestra los meses en formato compacto manteniendo su etiqueta completa', () => {
  assert.match(html, /const compactLabel = `\$\{MONTH_NAMES\[month\.month\]\.slice\(0, 3\)\} \$\{String\(month\.year\)\.slice\(-2\)\}`/);
  assert.match(html, /aria-label="\$\{fullLabel\}" title="\$\{fullLabel\}"/);
  assert.match(html, /\.tab\s*\{[^}]*min-width:\s*58px;[^}]*font-size:\s*11px;/);
});

test('genera los calendarios oficiales de Andalucía de 2026 y 2027', () => {
  const context = createHolidayContext();
  const expected = {
    2026: [
      '2026-01-01',
      '2026-01-06',
      '2026-02-28',
      '2026-04-02',
      '2026-04-03',
      '2026-05-01',
      '2026-08-15',
      '2026-10-12',
      '2026-11-02',
      '2026-12-07',
      '2026-12-08',
      '2026-12-25'
    ],
    2027: [
      '2027-01-01',
      '2027-01-06',
      '2027-03-01',
      '2027-03-25',
      '2027-03-26',
      '2027-05-01',
      '2027-08-16',
      '2027-10-12',
      '2027-11-01',
      '2027-12-06',
      '2027-12-08',
      '2027-12-25'
    ]
  };

  for (const [year, dates] of Object.entries(expected)) {
    const holidays = context.getAutomaticAndalusianHolidays(Number(year));
    assert.deepEqual(Array.from(holidays, holiday => holiday.iso), dates);
    assert.equal(holidays.length, 12);
    assert.equal(holidays.every(holiday => holiday.managed === true), true);
  }
});

test('calcula la Semana Santa y traslada solo los festivos en domingo', () => {
  const context = createHolidayContext();

  assert.equal(context.toLocalIsoDate(context.getEasterSunday(2026)), '2026-04-05');
  assert.equal(context.toLocalIsoDate(context.getEasterSunday(2027)), '2027-03-28');

  const dates2027 = Array.from(
    context.getAutomaticAndalusianHolidays(2027),
    holiday => holiday.iso
  );
  assert.equal(dates2027.includes('2027-02-28'), false);
  assert.equal(dates2027.includes('2027-03-01'), true);
  assert.equal(dates2027.includes('2027-08-15'), false);
  assert.equal(dates2027.includes('2027-08-16'), true);
  assert.equal(dates2027.includes('2027-05-01'), true);
  assert.equal(dates2027.includes('2027-12-25'), true);
  assert.deepEqual(Array.from(context.getAutomaticAndalusianHolidays(2019)), []);
});

test('normaliza festivos y mantiene personalizaciones aisladas por año', () => {
  const context = createHolidayContext();

  const normalized = context.normalizeHolidayCalendars({
    2026: [
      {iso: '2026-02-30', nota: 'Inválido'},
      {iso: '2026-05-01', nota: 'Trabajo'},
      {iso: '2026-05-01', nota: 'Fiesta del Trabajo'}
    ]
  });
  assert.equal(normalized['2026'].length, 1);
  assert.equal(normalized['2026'][0].nota, 'Fiesta del Trabajo');
  assert.equal(context.getConfiguredHolidaysForYear(2026).length, 12);
  assert.equal(context.getConfiguredHolidaysForYear(2026)[0].managed, true);

  context.holidayCalendars = {'2026': []};
  assert.equal(context.getConfiguredHolidaysForYear(2026).length, 0);
  assert.equal(context.getConfiguredHolidaysForYear(2027).length, 12);

  const defaults = context.getDefaultHolidaysForYear(2026);
  context.setHolidayCalendarOverride(2026, defaults);
  assert.equal(
    Object.prototype.hasOwnProperty.call(context.holidayCalendars, '2026'),
    false
  );
});

test('actualiza meses existentes sin borrar fichajes ni notas del usuario', () => {
  const context = createHolidayContext();
  const transferredHoliday = {
    date: new Date(2027, 2, 1),
    tipo: 'habil',
    entrada: '08:00',
    desayunoIni: '09:00',
    desayunoFin: '09:15',
    comidaIni: '',
    comidaFin: '',
    salida: '15:00',
    teleDia: false,
    teleTarde: false,
    notas: ''
  };
  const protectedFichaje = {
    date: new Date(2027, 2, 25),
    tipo: 'habil',
    entrada: '08:01',
    desayunoIni: '09:00',
    desayunoFin: '09:15',
    comidaIni: '',
    comidaFin: '',
    salida: '15:00',
    teleDia: false,
    teleTarde: false,
    notas: ''
  };
  const protectedNote = {
    date: new Date(2027, 2, 26),
    tipo: 'habil',
    entrada: '',
    desayunoIni: '',
    desayunoFin: '',
    comidaIni: '',
    comidaFin: '',
    salida: '',
    teleDia: false,
    teleTarde: false,
    notas: 'Trabajo autorizado'
  };
  const pastDefaultFichaje = {
    date: new Date(2026, 4, 1),
    tipo: 'habil',
    entrada: '08:00',
    desayunoIni: '09:00',
    desayunoFin: '09:15',
    comidaIni: '',
    comidaFin: '',
    salida: '15:00',
    teleDia: false,
    teleTarde: false,
    notas: ''
  };
  const legacyHoliday = {
    date: new Date(2026, 11, 7),
    tipo: 'festivo',
    entrada: '',
    salida: '',
    teleDia: false,
    notas: 'Lunes siguiente al Día de la Constitución'
  };
  const sourceMonths = [
    {
      id: 'march-2027',
      year: 2027,
      month: 2,
      days: [transferredHoliday, protectedFichaje, protectedNote]
    },
    {id: 'may-2026', year: 2026, month: 4, days: [pastDefaultFichaje]},
    {id: 'december-2026', year: 2026, month: 11, days: [legacyHoliday]}
  ];

  const changed = context.applyAutomaticHolidaysToExistingMonths(
    sourceMonths,
    new Date(2026, 6, 30)
  );
  assert.equal(changed.length, 2);
  assert.equal(transferredHoliday.tipo, 'festivo');
  assert.equal(transferredHoliday.notas, 'Día de Andalucía');
  assert.equal(transferredHoliday.entrada, '08:00');
  assert.equal(transferredHoliday.salida, '15:00');
  assert.equal(protectedFichaje.tipo, 'habil');
  assert.equal(protectedFichaje.entrada, '08:01');
  assert.equal(protectedFichaje.salida, '15:00');
  assert.equal(protectedNote.tipo, 'habil');
  assert.equal(protectedNote.notas, 'Trabajo autorizado');
  assert.equal(pastDefaultFichaje.tipo, 'habil');
  assert.equal(legacyHoliday.notas, 'Día de la Constitución Española');
  assert.equal(
    context.isLegacyAutomaticHolidayNote(
      '2026-11-02',
      'Día siguiente a Todos los Santos'
    ),
    true
  );
  assert.equal(
    context.isLegacyAutomaticHolidayNote('2026-12-08', 'Inmaculada Concepción'),
    true
  );

  context.holidayCalendars = {'2027': []};
  const customizedDay = {
    date: new Date(2027, 7, 16),
    tipo: 'habil',
    notas: ''
  };
  assert.equal(
    context.applyAutomaticHolidaysToExistingMonths([
      {id: 'august-2027', year: 2027, month: 7, days: [customizedDay]}
    ]).length,
    0
  );
  assert.equal(customizedDay.tipo, 'habil');
});

test('aplica y elimina festivos configurados sin alterar festivos manuales', () => {
  const context = vm.createContext({
    HOLIDAY_TIME_FIELDS: [
      'entrada',
      'desayunoIni',
      'desayunoFin',
      'comidaIni',
      'comidaFin',
      'salida'
    ]
  });
  vm.runInContext(extractFunction('holidayDayHasRecordedData'), context);
  [
    'toLocalIsoDate',
    'isValidHolidayIso',
    'normalizeHolidayList',
    'findHolidayDayRefs',
    'markDayAsConfiguredHoliday',
    'restoreConfiguredHolidayAsWorkday',
    'reconcileHolidayCalendar'
  ].forEach(name => vm.runInContext(extractFunction(name), context));

  const day = {
    date: new Date(2026, 4, 4),
    tipo: 'habil',
    entrada: '08:00',
    desayunoIni: '09:00',
    desayunoFin: '09:15',
    comidaIni: '',
    comidaFin: '',
    salida: '15:00',
    teleDia: true,
    teleTarde: false,
    notas: ''
  };
  const sourceMonths = [{year: 2026, month: 4, days: [day]}];
  const holiday = [{iso: '2026-05-04', nota: 'Festivo local', managed: true}];

  assert.equal(context.reconcileHolidayCalendar(sourceMonths, 2026, [], holiday).length, 1);
  assert.equal(day.tipo, 'festivo');
  assert.equal(day.entrada, '');
  assert.equal(day.salida, '');
  assert.equal(day.teleDia, false);
  assert.equal(day.notas, 'Festivo local');

  assert.equal(context.reconcileHolidayCalendar(sourceMonths, 2026, holiday, []).length, 1);
  assert.equal(day.tipo, 'habil');
  assert.equal(day.notas, '');

  day.tipo = 'festivo';
  day.notas = 'Festivo manual';
  assert.equal(context.reconcileHolidayCalendar(sourceMonths, 2026, holiday, []).length, 0);
  assert.equal(day.tipo, 'festivo');
  assert.equal(day.notas, 'Festivo manual');

  day.notas = 'Festivo local';
  const unmanagedHoliday = [{iso: '2026-05-04', nota: 'Festivo local', managed: false}];
  assert.equal(context.reconcileHolidayCalendar(sourceMonths, 2026, unmanagedHoliday, []).length, 0);
  assert.equal(day.tipo, 'festivo');
  assert.equal(day.notas, 'Festivo local');

  const legacyHoliday = [{iso: '2026-05-04', nota: 'Festivo local'}];
  assert.equal(context.reconcileHolidayCalendar(sourceMonths, 2026, legacyHoliday, []).length, 0);
  assert.equal(day.tipo, 'festivo');
});

test('avisa antes de sobrescribir horas, notas o teletrabajo al añadir un festivo', () => {
  const day = {
    date: new Date(2026, 4, 4),
    tipo: 'habil',
    entrada: '',
    desayunoIni: '',
    desayunoFin: '',
    comidaIni: '',
    comidaFin: '',
    salida: '',
    teleDia: false,
    teleTarde: false,
    notas: 'Cita'
  };
  const context = vm.createContext({
    HOLIDAY_TIME_FIELDS: [
      'entrada',
      'desayunoIni',
      'desayunoFin',
      'comidaIni',
      'comidaFin',
      'salida'
    ]
  });
  vm.runInContext(extractFunction('holidayDayHasRecordedData'), context);
  [
    'toLocalIsoDate',
    'isValidHolidayIso',
    'normalizeHolidayList',
    'findHolidayDayRefs',
    'holidayChangesClearRecordedTimes'
  ].forEach(name => vm.runInContext(extractFunction(name), context));

  const sourceMonths = [{year: 2026, month: 4, days: [day]}];
  const next = [{iso: '2026-05-04', nota: 'Festivo local'}];
  assert.equal(context.holidayChangesClearRecordedTimes(sourceMonths, 2026, [], next), true);

  day.notas = '';
  day.teleTarde = true;
  assert.equal(context.holidayChangesClearRecordedTimes(sourceMonths, 2026, [], next), true);

  day.teleTarde = false;
  assert.equal(context.holidayChangesClearRecordedTimes(sourceMonths, 2026, [], next), false);
});

test('encola el calendario y sus días antes de guardar la caché local', async () => {
  const calls = [];
  const day = {date: new Date(2026, 4, 4), tipo: 'habil'};
  const context = vm.createContext({
    months: [{id: 'month-1', year: 2026, month: 4, days: [day]}],
    currentUser: {id: 'user-1'},
    holidaySaveInProgress: false,
    getConfiguredHolidaysForYear: () => [],
    normalizeHolidayList: holidays => holidays,
    holidayChangesClearRecordedTimes: () => false,
    reconcileHolidayCalendar: sourceMonths => [{
      monthData: sourceMonths[0],
      day: sourceMonths[0].days[0],
      dayIdx: 0
    }],
    setHolidayCalendarOverride: () => calls.push('calendar'),
    queueSyncChange: key => calls.push(`queue:${key}`),
    ensureDayId: target => {
      target.id = 'day-1';
      return target.id;
    },
    getDaySyncKey: () => 'day:month-1:day-1',
    saveStateLocal: () => calls.push('local'),
    renderHolidaySummary: () => {},
    renderHolidayManager: () => {},
    renderActiveView: () => {},
    setHolidayManagerBusy: () => {},
    setHolidayFeedback: message => calls.push(`feedback:${message}`),
    saveConfig: async () => {
      calls.push('save-config');
      return false;
    },
    saveDay: async () => {
      calls.push('save-day');
      return true;
    },
    confirm: () => true
  });
  vm.runInContext(extractFunction('persistHolidayCalendar'), context);

  assert.equal(await context.persistHolidayCalendar(2026, [], 'Guardado.'), true);
  assert.deepEqual(
    calls.slice(0, 4),
    ['calendar', 'queue:config', 'queue:day:month-1:day-1', 'local']
  );
  assert.equal(calls.includes('save-day'), false);
  assert.equal(calls.at(-1), 'feedback:Guardado localmente. Sincronización pendiente.');
});

test('detiene la sincronización de días si falla primero el calendario', async () => {
  const calls = [];
  const context = vm.createContext({
    isOnline: true,
    currentUser: {id: 'user-1'},
    activeSyncOperations: 0,
    syncErrorMessage: '',
    syncQueue: ['day:month-1:day-1', 'config'],
    updateSyncIndicator: () => {},
    queueSyncChange: () => {},
    saveConfig: async () => {
      calls.push('config');
      return false;
    },
    beginSyncOperation: () => {},
    finishSyncOperation: () => {},
    syncAllMonthsToSupabase: async () => true,
    saveNewMonthToSupabase: async () => true,
    saveDay: async () => {
      calls.push('day');
      return true;
    },
    saveStateLocal: () => {},
    months: [{
      id: 'month-1',
      days: [{id: 'day-1'}]
    }],
    removeSyncChange: () => {}
  });
  vm.runInContext(extractFunction('retrySync'), context);

  assert.equal(await context.retrySync(), false);
  assert.deepEqual(calls, ['config']);
});

test('serializa guardados de configuración y termina con el estado más reciente', async () => {
  let active = 0;
  let maxActive = 0;
  let releaseFirst;
  let saves = 0;
  const firstSave = new Promise(resolve => { releaseFirst = resolve; });
  const context = vm.createContext({
    configSaveRequested: false,
    configRevision: 0,
    configSavePromise: null,
    queueSyncChange: () => {},
    saveStateLocal: () => {},
    performSaveConfig: async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      saves++;
      if (saves === 1) await firstSave;
      active--;
      return true;
    }
  });
  vm.runInContext(extractFunction('saveConfig'), context);

  const first = context.saveConfig();
  const second = context.saveConfig();
  assert.equal(saves, 1);
  releaseFirst();
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(saves, 2);
  assert.equal(maxActive, 1);
});

test('serializa guardados del mismo día y conserva la versión más reciente', async () => {
  let active = 0;
  let maxActive = 0;
  let releaseFirst;
  const savedTypes = [];
  const firstSave = new Promise(resolve => { releaseFirst = resolve; });
  const day = {id: 'day-1', tipo: 'habil'};
  const context = vm.createContext({
    daySaveStates: new Map(),
    ensureDayId: target => target.id,
    getDaySyncKey: () => 'day:month-1:day-1',
    queueSyncChange: () => {},
    saveStateLocal: () => {},
    updateSyncIndicator: () => {},
    performSaveDay: async (_monthId, _dayIdx, target) => {
      active++;
      maxActive = Math.max(maxActive, active);
      savedTypes.push(target.tipo);
      if (savedTypes.length === 1) await firstSave;
      active--;
      return true;
    }
  });
  vm.runInContext(extractFunction('saveDay'), context);

  const first = context.saveDay('month-1', 0, day);
  day.tipo = 'festivo';
  const second = context.saveDay('month-1', 0, day);
  releaseFirst();

  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.deepEqual(savedTypes, ['habil', 'festivo']);
  assert.equal(maxActive, 1);
});

test('expone la gestión accesible de festivos y la incluye en configuración', () => {
  assert.match(html, /id="holiday-summary"/);
  assert.match(html, /id="holidays-modal"/);
  assert.match(html, /id="holiday-year"/);
  assert.match(html, /id="holiday-date"/);
  assert.match(html, /id="holiday-name"/);
  assert.match(html, /id="holiday-list"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /role="dialog"\s+aria-modal="true"\s+aria-labelledby="holidays-modal-title"/);
  assert.match(html, /id="holiday-year"[^>]+data-manual-save="true"/);
  assert.match(html, /id="holiday-date"[^>]+data-manual-save="true"/);
  assert.match(html, /id="holiday-name"[^>]+data-manual-save="true"/);
  assert.match(html, /\.config-input:not\(\[data-manual-save\]\)/);
  assert.match(html, /festivos:\s+normalizeHolidayCalendars\(holidayCalendars\)/);
});

test('abre y cierra el panel lateral móvil de forma accesible', () => {
  const createClassList = () => {
    const values = new Set();
    return {
      contains: value => values.has(value),
      toggle: (value, force) => {
        if (force) values.add(value);
        else values.delete(value);
      }
    };
  };
  const sidebar = { classList: createClassList() };
  const backdrop = { classList: createClassList() };
  const button = {
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
  };
  const body = { classList: createClassList() };
  const context = vm.createContext({
    document: {
      body,
      getElementById: id => ({
        sidebar,
        'sidebar-backdrop': backdrop,
        'mobile-panel-btn': button
      })[id]
    }
  });
  vm.runInContext(extractFunction('setMobileSidebarOpen'), context);

  context.setMobileSidebarOpen(true);
  assert.equal(sidebar.classList.contains('mobile-open'), true);
  assert.equal(backdrop.classList.contains('show'), true);
  assert.equal(body.classList.contains('mobile-sidebar-open'), true);
  assert.equal(button.attributes['aria-expanded'], 'true');

  context.setMobileSidebarOpen(false);
  assert.equal(sidebar.classList.contains('mobile-open'), false);
  assert.equal(button.attributes['aria-expanded'], 'false');
});
