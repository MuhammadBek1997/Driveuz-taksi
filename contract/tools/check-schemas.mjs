// Проверка JSON Schema (2020-12): компиляция всех $defs, валидация примеров WS-кадров
// (examples/ws, включая scenarios.json) и примеров сообщений внутри asyncapi.yaml (asyncapi validate их не проверяет),
// согласованность примеров заказа (callState/chatState ⇔ allowedActions, complain ⇔ окно жалобы), версий (спецификации + package.json/lock),
// state-machine.json и каталога кодов ошибок (ErrorCode + x-http-status) со всеми артефактами
// и с ../api-ws-contract-draft.md (если файл рядом).
// Запуск: node tools/check-schemas.mjs [путь к contract/]   (нужны пакеты ajv, ajv-formats, js-yaml)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(path.join(process.cwd(), 'noop.js'));
let Ajv2020, addFormats, yaml;
try {
  Ajv2020 = require('ajv/dist/2020').default;
  addFormats = require('ajv-formats').default;
  yaml = require('js-yaml');
} catch {
  console.error('Нужны пакеты ajv, ajv-formats и js-yaml (npm i -D ajv ajv-formats js-yaml) в текущем каталоге');
  process.exit(2);
}
const BASE = 'https://contract.zoomer.invalid/schemas/';
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);

const schemaDir = path.join(root, 'schemas');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []));
const files = walk(schemaDir).map((f) => path.relative(schemaDir, f).split(path.sep).join('/'));
for (const rel of files) {
  const s = JSON.parse(fs.readFileSync(path.join(schemaDir, rel), 'utf8'));
  if (s.$id) throw new Error(`${rel}: $id не используем (ссылки только относительные)`);
  ajv.addSchema(s, BASE + rel);
}
let failed = 0, compiled = 0;
for (const rel of files) {
  const s = JSON.parse(fs.readFileSync(path.join(schemaDir, rel), 'utf8'));
  for (const name of Object.keys(s.$defs || {})) {
    try { ajv.getSchema(`${BASE}${rel}#/$defs/${name}`) || (() => { throw new Error('not found'); })(); compiled++; }
    catch (e) { failed++; console.error(`FAIL compile ${rel}#/$defs/${name}: ${e.message}`); }
  }
}
console.log(`compiled ${compiled} definitions from ${files.length} files`);

const exDir = path.join(root, 'examples', 'ws');
for (const [side, def] of [['server', 'ServerMessage'], ['client', 'ClientMessage']]) {
  const dir = path.join(exDir, side);
  if (!fs.existsSync(dir)) continue;
  const validate = ajv.getSchema(`${BASE}ws/messages.json#/$defs/${def}`);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (validate(data)) console.log(`ok   examples/ws/${side}/${f}`);
    else { failed++; console.error(`FAIL examples/ws/${side}/${f}:`, JSON.stringify(validate.errors.slice(0, 5), null, 1)); }
  }
}
// негативные примеры: должны НЕ проходить
const negDir = path.join(exDir, 'invalid');
if (fs.existsSync(negDir)) {
  const vs = ajv.getSchema(`${BASE}ws/messages.json#/$defs/ServerMessage`);
  const vc = ajv.getSchema(`${BASE}ws/messages.json#/$defs/ClientMessage`);
  for (const f of fs.readdirSync(negDir).filter((x) => x.endsWith('.json')).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(negDir, f), 'utf8'));
    const v = f.startsWith('client-') ? vc : vs;
    if (v(data)) { failed++; console.error(`FAIL examples/ws/invalid/${f}: ожидалась ошибка валидации`); }
    else console.log(`ok   examples/ws/invalid/${f} (отклонён, как и ожидалось)`);
  }
}
// примеры сообщений в asyncapi.yaml
const asy = yaml.load(fs.readFileSync(path.join(root, 'asyncapi.yaml'), 'utf8'));
for (const [name, msg] of Object.entries(asy.components?.messages || {})) {
  const ref = msg.payload?.$ref;
  if (!ref || !ref.startsWith('./schemas/')) { failed++; console.error(`FAIL asyncapi message ${name}: payload должен ссылаться на ./schemas/...`); continue; }
  const v = ajv.getSchema(BASE + ref.slice('./schemas/'.length));
  if (!v) { failed++; console.error(`FAIL asyncapi message ${name}: не найдена схема ${ref}`); continue; }
  for (const e of msg.examples || []) {
    if (v(e.payload)) console.log(`ok   asyncapi.yaml#/components/messages/${name} example ${e.name}`);
    else { failed++; console.error(`FAIL asyncapi.yaml message ${name} example ${e.name}:`, JSON.stringify(v.errors.slice(0, 5), null, 1)); }
  }
}
// state-machine.json: статусы и действия должны быть из enums.json
const enums = JSON.parse(fs.readFileSync(path.join(schemaDir, 'enums.json'), 'utf8')).$defs;
const sm = JSON.parse(fs.readFileSync(path.join(root, 'state-machine.json'), 'utf8'));
const statuses = new Set(enums.OrderStatus.enum);
const execActions = new Set([...enums.ExecutorAction.enum, 'accept']);
const actors = new Set(enums.Actor.enum);
for (const [type, m] of Object.entries(sm.machines)) {
  if (!enums.OrderType.enum.includes(type)) { failed++; console.error(`FAIL state-machine: тип ${type} не в OrderType`); }
  for (const tr of m.transitions) {
    const bad = [tr.from !== null && !statuses.has(tr.from) && `from=${tr.from}`, !statuses.has(tr.to) && `to=${tr.to}`, !actors.has(tr.actor) && `actor=${tr.actor}`,
      tr.actor === 'executor' && !execActions.has(tr.action) && `action=${tr.action}`].filter(Boolean);
    if (bad.length) { failed++; console.error(`FAIL state-machine ${type}: ${JSON.stringify(tr)} → ${bad.join(', ')}`); }
  }
}
// с 0.4.2 (N-22): машины межгорода — статусы из своих enum, акторы из Actor, действия исполнителя из TripAction/BookingAction/ставок
const icMachines = { request: 'IntercityRequestStatus', bid: 'BidStatus', trip: 'TripStatus', booking: 'SeatBookingStatus' };
const icExecActions = { request: [], bid: ['create_bid', 'withdraw'], trip: enums.TripAction.enum, booking: enums.BookingAction.enum };
let icCount = 0;
for (const [name, enumName] of Object.entries(icMachines)) {
  const m = sm.intercity?.machines?.[name];
  if (!m) { failed++; console.error(`FAIL state-machine intercity: нет машины ${name}`); continue; }
  const st = new Set(enums[enumName].enum);
  for (const f of m.final || []) if (!st.has(f)) { failed++; console.error(`FAIL state-machine intercity.${name}: final ${f} не в ${enumName}`); }
  for (const tr of m.transitions) {
    icCount++;
    const bad = [!st.has(tr.from) && `from=${tr.from}`, !st.has(tr.to) && `to=${tr.to}`, !actors.has(tr.actor) && `actor=${tr.actor}`,
      tr.actor === 'executor' && !icExecActions[name].includes(tr.action) && `action=${tr.action}`,
      tr.actor === 'operator' && tr.phase !== '0.5' && 'operator без phase 0.5 (ops-эндпоинтов межгорода нет до 0.5)'].filter(Boolean);
    if (bad.length) { failed++; console.error(`FAIL state-machine intercity.${name}: ${JSON.stringify(tr)} → ${bad.join(', ')}`); }
  }
  for (const s of st) if (!m.transitions.some((t) => t.from === s || t.to === s)) { failed++; console.error(`FAIL state-machine intercity.${name}: статус ${s} не участвует ни в одном переходе`); }
}
console.log(`ok   state-machine.json#/intercity (${icCount} переходов, 4 машины)`);
// с 0.5.0-draft: машина удаления аккаунта (state-machine.json#/accountDeletion): статусы из DeletionStatus, у каждого статуса есть переход,
// блокеры → коды из каталога (409), приоритет кодов покрывает все коды блокеров
{
  const ad = sm.accountDeletion;
  if (!ad) { failed++; console.error('FAIL state-machine: нет accountDeletion'); }
  else {
    const dst = new Set(enums.DeletionStatus.enum);
    const same = ad.statuses.length === dst.size && ad.statuses.every((x) => dst.has(x));
    if (!same) { failed++; console.error('FAIL state-machine accountDeletion.statuses ≠ DeletionStatus'); }
    for (const f of ad.final || []) if (!dst.has(f)) { failed++; console.error(`FAIL accountDeletion.final ${f} не в DeletionStatus`); }
    for (const tr of ad.transitions) {
      const bad = [tr.from !== null && !dst.has(tr.from) && `from=${tr.from}`, !dst.has(tr.to) && `to=${tr.to}`, !['client', 'operator', 'system'].includes(tr.actor) && `actor=${tr.actor}`,
        tr.from !== null && (ad.final || []).includes(tr.from) && 'переход из финального статуса'].filter(Boolean);
      if (bad.length) { failed++; console.error(`FAIL state-machine accountDeletion: ${JSON.stringify(tr)} → ${bad.join(', ')}`); }
    }
    for (const s of dst) if (!ad.transitions.some((t) => t.from === s || t.to === s)) { failed++; console.error(`FAIL accountDeletion: статус ${s} не участвует ни в одном переходе`); }
    const kinds = new Set(enums.DeletionBlockerKind.enum);
    const map = ad.blockerErrorCodes || {};
    if (Object.keys(map).length !== kinds.size || ![...kinds].every((k) => map[k])) { failed++; console.error('FAIL accountDeletion.blockerErrorCodes не покрывает DeletionBlockerKind'); }
    const prio = new Set(ad.blockerPriority || []);
    for (const c of Object.values(map)) if (!prio.has(c) || JSON.parse(fs.readFileSync(path.join(schemaDir, 'common.json'), 'utf8')).$defs.ErrorCode['x-http-status'][c] !== 409) { failed++; console.error(`FAIL accountDeletion: ${c} не в blockerPriority или не 409`); }
    console.log(`ok   state-machine.json#/accountDeletion (${ad.transitions.length} переходов, ${kinds.size} видов блокеров)`);
  }
}
const allowed = new Set(enums.AllowedAction.enum);
for (const [role, byType] of Object.entries(sm.allowedActions || {})) {
  if (role === 'description' || role === 'notes') continue;
  for (const [type, byStatus] of Object.entries(byType)) for (const [st, acts] of Object.entries(byStatus)) {
    if (!statuses.has(st)) { failed++; console.error(`FAIL state-machine allowedActions ${role}.${type}: статус ${st}`); }
    for (const a of acts) if (!allowed.has(a)) { failed++; console.error(`FAIL state-machine allowedActions ${role}.${type}.${st}: ${a} не в AllowedAction`); }
  }
}
console.log(`ok   state-machine.json (${Object.values(sm.machines).reduce((a, m) => a + m.transitions.length, 0)} переходов, матрица allowedActions)`);

// сценарии WS: кадры send должны быть валидны по ClientEnvelope (форма), expect.frame — по ServerMessage,
// errorCode — из каталога, close — из WsCloseCode
const common = JSON.parse(fs.readFileSync(path.join(schemaDir, 'common.json'), 'utf8')).$defs;
const CODES = new Set(common.ErrorCode.enum);
const HTTP = common.ErrorCode['x-http-status'] || {};
const used = []; // [code, где]
const scenFile = path.join(exDir, 'scenarios.json');
if (fs.existsSync(scenFile)) {
  const vEnv = ajv.getSchema(`${BASE}ws/envelope.json#/$defs/ClientEnvelope`);
  const vS = ajv.getSchema(`${BASE}ws/messages.json#/$defs/ServerMessage`);
  const closes = new Set(enums.WsCloseCode.enum);
  const { scenarios } = JSON.parse(fs.readFileSync(scenFile, 'utf8'));
  for (const sc of scenarios) {
    let bad = 0;
    for (const st of sc.steps) {
      if (st.send && !vEnv({ ...st.send, v: typeof st.send.v === 'number' ? st.send.v : 1 })) { bad++; console.error(`FAIL scenarios ${sc.name}: send не похож на кадр`, JSON.stringify(vEnv.errors)); }
      const e = st.expect || {};
      if (e.frame && !vS(e.frame)) { bad++; console.error(`FAIL scenarios ${sc.name}: expect.frame невалиден`, JSON.stringify(vS.errors.slice(0, 3))); }
      if (e.errorCode) used.push([e.errorCode, `scenarios.json/${sc.name}`]);
      if (e.frame?.type === 'error' && e.errorCode && e.frame.payload.code !== e.errorCode) { bad++; console.error(`FAIL scenarios ${sc.name}: frame.code ≠ errorCode`); }
      if (e.close !== undefined && !closes.has(e.close)) { bad++; console.error(`FAIL scenarios ${sc.name}: код закрытия ${e.close} не в WsCloseCode`); }
    }
    failed += bad;
    if (!bad) console.log(`ok   examples/ws/scenarios.json ${sc.name}`);
  }
}

// каталог кодов ошибок
for (const c of CODES) if (!(c in HTTP)) { failed++; console.error(`FAIL ErrorCode ${c}: нет в x-http-status`); }
for (const c of Object.keys(HTTP)) if (!CODES.has(c)) { failed++; console.error(`FAIL x-http-status ${c}: нет в ErrorCode.enum`); }
const TOKEN = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g;
const NOT_CODES = new Set(['JWT_SECRET', 'UTF_8', 'OPERATOR_UNLOCK_LIMIT']); // UPPER_SNAKE в текстах, не являющиеся кодами ошибок (имена переменных окружения и т. п.)
const scanStrings = (node, where, out) => {
  if (typeof node === 'string') { for (const m of node.match(TOKEN) || []) if (!NOT_CODES.has(m)) out.push([m, where]); }
  else if (Array.isArray(node)) node.forEach((x) => scanStrings(x, where, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { if (TOKEN.test(k) && !NOT_CODES.has(k)) out.push([k, where]); TOKEN.lastIndex = 0; scanStrings(v, where, out); }
};
const oas = yaml.load(fs.readFileSync(path.join(root, 'openapi.yaml'), 'utf8'));
for (const [p, item] of Object.entries(oas.paths)) for (const [method, op] of Object.entries(item)) {
  if (!op || typeof op !== 'object' || !op.responses) continue;
  for (const [st, codes] of Object.entries(op['x-error-codes'] || {})) for (const c of codes) {
    used.push([c, `openapi ${method} ${p} x-error-codes`]);
    if (CODES.has(c) && String(HTTP[c]) !== String(st)) { failed++; console.error(`FAIL openapi ${method} ${p}: ${c} в ${st}, а x-http-status = ${HTTP[c]}`); }
  }
  for (const [st, r] of Object.entries(op.responses)) for (const [n, e] of Object.entries(r.content?.['application/json']?.examples || {})) {
    const c = e.value?.error?.code;
    if (c) { used.push([c, `openapi ${method} ${p} ${st} example ${n}`]); if (CODES.has(c) && String(HTTP[c]) !== String(st)) { failed++; console.error(`FAIL openapi ${method} ${p}: пример ${c} в ответе ${st}`); } }
  }
}
// x-unsupported-methods (с 0.3.2): методы, которых у пути нет, и ответ на них (код из каталога, статус = x-http-status, Allow = реальные методы)
const HTTP_METHODS = ['get', 'put', 'post', 'patch', 'delete', 'head', 'options', 'trace'];
for (const [p, item] of Object.entries(oas.paths)) {
  const um = item['x-unsupported-methods'];
  if (!um) continue;
  const real = HTTP_METHODS.filter((m) => item[m]).map((m) => m.toUpperCase());
  used.push([um.code, `openapi ${p} x-unsupported-methods`]);
  if (!CODES.has(um.code)) { failed++; console.error(`FAIL openapi ${p} x-unsupported-methods: ${um.code} нет в ErrorCode`); }
  else if (String(HTTP[um.code]) !== String(um.status)) { failed++; console.error(`FAIL openapi ${p} x-unsupported-methods: ${um.code} со статусом ${um.status}, а x-http-status = ${HTTP[um.code]}`); }
  for (const m of um.methods || []) if (real.includes(m)) { failed++; console.error(`FAIL openapi ${p} x-unsupported-methods: ${m} есть у пути`); }
  const allow = String(um.headers?.Allow || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (allow.join() !== real.join()) { failed++; console.error(`FAIL openapi ${p} x-unsupported-methods: Allow = ${allow.join(', ')}, а методы пути = ${real.join(', ')}`); }
  else console.log(`ok   ${p}: ${(um.methods || []).join('/')} → ${um.status} ${um.code}, Allow: ${allow.join(', ')}`);
}
scanStrings(oas, 'openapi.yaml (текст)', used);
scanStrings(asy, 'asyncapi.yaml', used);
for (const c of Object.keys(asy.channels?.realtime?.['x-ws-errors'] || {})) if (HTTP[c] !== null) { failed++; console.error(`FAIL x-ws-errors ${c}: ожидается x-http-status null (только WS)`); }
scanStrings(sm, 'state-machine.json', used);
for (const d of ['server', 'invalid']) {
  const dir = path.join(exDir, d);
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) scanStrings(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), `examples/ws/${d}/${f}`, used);
}
const md = path.join(root, '..', 'api-ws-contract-draft.md');
if (fs.existsSync(md)) {
  const text = fs.readFileSync(md, 'utf8');
  for (const m of text.matchAll(/`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)`/g)) if (!NOT_CODES.has(m[1])) used.push([m[1], 'api-ws-contract-draft.md']);
} else console.log('skip api-ws-contract-draft.md (нет рядом с contract/)');
// все $ref (openapi.yaml, asyncapi.yaml, schemas/**) должны разрешаться
const docCache = new Map();
const loadDoc = (abs) => { if (!docCache.has(abs)) docCache.set(abs, abs.endsWith('.json') ? JSON.parse(fs.readFileSync(abs, 'utf8')) : yaml.load(fs.readFileSync(abs, 'utf8'))); return docCache.get(abs); };
const pointer = (doc, ptr) => ptr.split('/').slice(1).map((x) => decodeURIComponent(x).replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => (o == null ? undefined : o[k]), doc);
let refs = 0;
const checkRefs = (node, abs) => {
  if (Array.isArray(node)) return node.forEach((x) => checkRefs(x, abs));
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    refs++;
    const [file, frag = ''] = node.$ref.split('#');
    const target = file ? path.resolve(path.dirname(abs), file) : abs;
    if (!fs.existsSync(target)) { failed++; console.error(`FAIL $ref ${node.$ref} в ${path.relative(root, abs)}: нет файла`); }
    else if (frag && pointer(loadDoc(target), frag) === undefined) { failed++; console.error(`FAIL $ref ${node.$ref} в ${path.relative(root, abs)}: нет определения`); }
  }
  for (const [k, v] of Object.entries(node)) if (k !== 'examples' && k !== 'example') checkRefs(v, abs);
};
for (const f of ['openapi.yaml', 'asyncapi.yaml', ...files.map((x) => 'schemas/' + x)]) checkRefs(loadDoc(path.join(root, f)), path.join(root, f));
console.log(`ok   $ref: ${refs} ссылок проверено`);
const versions = { openapi: oas.info.version, asyncapi: asy.info.version, stateMachine: sm.version };
const pkgFile = path.join(root, 'package.json'), lockFile = path.join(root, 'package-lock.json');
if (fs.existsSync(pkgFile)) versions.packageJson = JSON.parse(fs.readFileSync(pkgFile, 'utf8')).version;
if (fs.existsSync(lockFile)) { const l = JSON.parse(fs.readFileSync(lockFile, 'utf8')); versions.packageLock = l.version; versions.packageLockRoot = l.packages?.['']?.version; }
// заголовки README (# … vX.Y.Z) и markdown-контракта (# … (черновик vX.Y.Z)) — тоже часть единой версии
const readmeFile = path.join(root, 'README.md'), mdHeadFile = path.join(root, '..', 'api-ws-contract-draft.md');
const headVer = (f) => (fs.readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('# ')) || '').match(/v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)/)?.[1] ?? null;
if (fs.existsSync(readmeFile)) versions.readmeTitle = headVer(readmeFile);
if (fs.existsSync(mdHeadFile)) versions.markdownHeader = headVer(mdHeadFile);
if (new Set(Object.values(versions)).size !== 1) { failed++; console.error(`FAIL версии расходятся: ${JSON.stringify(versions)}`); } else console.log(`ok   версия контракта ${oas.info.version} (${Object.keys(versions).join(', ')})`);

// согласованность примеров заказа: call ∈ allowedActions ⇔ callState = available, send_message ⇔ chatState = available
// (для представлений client/executor); closed ⇒ дедлайн задан; not_yet ⇒ дедлайна нет;
// с 0.3.1: complaintDeadlineAt и myComplaint есть всегда, complain ∈ allowedActions ⇒ myComplaint = null, исполнитель назначен, не спор и есть в матрице
let orderEx = 0;
const smAllowed = sm.allowedActions || {};
const checkOrder = (o, where) => {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) return o.forEach((x, i) => checkOrder(x, `${where}[${i}]`));
  if (typeof o.view === 'string' && 'callState' in o && Array.isArray(o.allowedActions)) {
    orderEx++;
    const errs = [];
    if (o.view !== 'ops') {
      if (o.allowedActions.includes('call') !== (o.callState === 'available')) errs.push(`call ∈ allowedActions ≠ (callState=${o.callState})`);
      if (o.allowedActions.includes('send_message') !== (o.chatState === 'available')) errs.push(`send_message ∈ allowedActions ≠ (chatState=${o.chatState})`);
      // жалоба (с 0.3.1): complaintDeadlineAt и myComplaint всегда есть; complain ⇒ окно открыто и своей жалобы нет
      if (!('complaintDeadlineAt' in o) || !('myComplaint' in o)) errs.push('нет complaintDeadlineAt или myComplaint (обязательны в представлениях client/executor)');
      const complain = o.allowedActions.includes('complain');
      if (complain && o.myComplaint != null) errs.push('complain ∈ allowedActions, но myComplaint ≠ null');
      if (complain && ['scheduled', 'searching', 'expired', 'disputed'].includes(o.status)) errs.push(`complain ∈ allowedActions в статусе ${o.status}`);
      if (complain && o.callState === 'not_yet') errs.push('complain ∈ allowedActions до назначения исполнителя (callState=not_yet)');
      if (['scheduled', 'searching'].includes(o.status) && o.complaintDeadlineAt != null) errs.push(`complaintDeadlineAt задан в статусе ${o.status}`);
      const sm = smAllowed[o.view]?.[o.type]?.[o.status];
      if (complain && sm && !sm.includes('complain')) errs.push(`complain нет в матрице state-machine.json для ${o.view}.${o.type}.${o.status}`);
    }
    for (const [st, dl] of [['callState', 'callAvailableUntil'], ['chatState', 'chatClosesAt']]) {
      if (o[st] === 'closed' && o[dl] == null) errs.push(`${st}=closed, но ${dl}=null`);
      if (o[st] === 'not_yet' && o[dl] != null) errs.push(`${st}=not_yet, но ${dl} задан`);
    }
    if (errs.length) { failed++; console.error(`FAIL пример заказа ${where}: ${errs.join('; ')}`); }
  }
  for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') checkOrder(v, `${where}.${k}`);
};
checkOrder(oas.paths, 'openapi.yaml#/paths');
checkOrder(asy.components?.messages, 'asyncapi.yaml#/components/messages');
for (const d of ['server', 'client']) { const dir = path.join(exDir, d); if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) checkOrder(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), `examples/ws/${d}/${f}`); }
console.log(`ok   callState/chatState ⇔ allowedActions, complain ⇔ окно жалобы и myComplaint: ${orderEx} примеров заказа`);
const unknown = used.filter(([c]) => !CODES.has(c));
for (const [c, where] of unknown) { failed++; console.error(`FAIL код ${c} (${where}) отсутствует в ErrorCode`); }
const usedSet = new Set(used.map(([c]) => c));
const unused = [...CODES].filter((c) => !usedSet.has(c));
console.log(`ok   коды ошибок: ${CODES.size} в каталоге, ${usedSet.size} использованы${unused.length ? `; не встречаются нигде: ${unused.join(', ')}` : ''}`);
console.log(failed ? `FAILED: ${failed}` : 'all schema checks passed');
process.exit(failed ? 1 : 0);
