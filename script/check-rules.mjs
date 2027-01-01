/**
 * Confere firestore.rules no emulador: só a conta dona lê e grava o histórico.
 * Rode com `npm run test:rules` (precisa de Java 25, exigência do firebase-tools).
 */
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-car-history/databases/(default)/documents';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo';

async function signUp(plate) {
  const res = await fetch(AUTH, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `${plate}@placa.example.com`, password: 'senha-de-teste', returnSecureToken: true }),
  });
  const json = await res.json();
  if (!json.idToken) throw new Error(`O emulador recusou a conta: ${JSON.stringify(json)}`);
  return { id: json.localId, token: json.idToken };
}

async function call(path, token, method = 'GET', fields) {
  const res = await fetch(`${DOCS}/${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: fields && JSON.stringify({ fields }),
  });
  return res.status;
}

const text = (v) => ({ stringValue: v });
const none = { nullValue: null };
const list = { arrayValue: {} };
const vehicle = (plate) => ({ plate: text(plate), km: none, kmDate: none });
const record = (patch = {}) => ({
  kind: text('manutencao'),
  title: text('Troca de óleo'),
  date: text('2026-02-10'),
  km: { integerValue: '48200' },
  amount: { integerValue: '34500' },
  dueKm: none,
  dueDate: none,
  dueDone: { booleanValue: false },
  items: list,
  extras: list,
  files: list,
  source: text('manual'),
  ...patch,
});

const mine = await signUp('abc1c34');
const other = await signUp('xyz9z99');
const base = `vehicles/${mine.id}`;

const cases = [
  ['a dona cria o veículo', 200, [base, mine.token, 'PATCH', vehicle('ABC1C34')]],
  ['a dona cria um registro', 200, [`${base}/records/r1`, mine.token, 'PATCH', record()]],
  ['a dona lê o veículo', 200, [base, mine.token]],
  ['a dona lista os registros', 200, [`${base}/records`, mine.token]],
  ['placa diferente da conta é recusada', 403, [base, mine.token, 'PATCH', vehicle('XYZ9Z99')]],
  ['tipo de registro desconhecido é recusado', 403, [`${base}/records/r2`, mine.token, 'PATCH', record({ kind: text('x') })]],
  ['valor com centavos quebrados é recusado', 403, [`${base}/records/r2`, mine.token, 'PATCH', record({ amount: { doubleValue: 1.5 } })]],
  ['arquivo de outro formato é recusado', 403, [`${base}/files/f1`, mine.token, 'PATCH', { mimeType: text('text/html'), size: { integerValue: '1' }, chunks: { integerValue: '1' } }]],
  ['ninguém lista os veículos', 403, ['vehicles', mine.token]],
  ...[
    ['outra conta', other.token],
    ['quem não entrou', undefined],
  ].flatMap(([who, token]) => [
    [`${who} não lê o veículo`, 403, [base, token]],
    [`${who} não lista os registros`, 403, [`${base}/records`, token]],
    [`${who} não lê um registro`, 403, [`${base}/records/r1`, token]],
    [`${who} não lista os arquivos`, 403, [`${base}/files`, token]],
    [`${who} não lê pedaço de arquivo`, 403, [`${base}/files/f1/chunks/000`, token]],
    [`${who} não grava`, 403, [`${base}/records/r1`, token, 'PATCH', record()]],
    [`${who} não apaga`, 403, [`${base}/records/r1`, token, 'DELETE']],
  ]),
];

let failed = 0;
for (const [name, expected, args] of cases) {
  const status = await call(...args);
  const ok = status === expected;
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${name}${ok ? '' : ` (esperado ${expected}, veio ${status})`}`);
}
if (failed > 0) process.exit(1);
