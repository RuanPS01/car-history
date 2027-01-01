/**
 * Deixa o projeto do Firebase pronto para o app: banco, regras de acesso, app
 * web e login por senha. No fim entrega os valores VITE_FIREBASE_* da build.
 *
 * Roda na pipeline (.github/workflows/deploy.yml) com a secret
 * FIREBASE_SERVICE_ACCOUNT. Ver docs/02-tecnologias.md, 2.4.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLI = 'firebase-tools@16';

/** Respostas do login com uma conta que não existe, conforme o método esteja ligado ou não. */
const LOGIN_ON = ['INVALID_LOGIN_CREDENTIALS', 'EMAIL_NOT_FOUND', 'INVALID_PASSWORD'];
const LOGIN_OFF = ['PASSWORD_LOGIN_DISABLED', 'OPERATION_NOT_ALLOWED', 'CONFIGURATION_NOT_FOUND'];

class DeployError extends Error {}

function readAccount(secret) {
  let account;
  try {
    account = JSON.parse(secret);
  } catch {
    // Sem o erro original: ele cita um pedaço do texto, e aqui o texto é a chave.
    throw new DeployError(
      'A secret FIREBASE_SERVICE_ACCOUNT não é um JSON válido. Cole o arquivo inteiro, da primeira à última chave.',
    );
  }
  if (account?.type !== 'service_account' || !account.project_id || !account.private_key || !account.client_email) {
    throw new DeployError(
      'A secret FIREBASE_SERVICE_ACCOUNT não é a chave de uma conta de serviço. No Firebase: Configurações do projeto, Contas de serviço, Gerar nova chave privada.',
    );
  }
  return account;
}

function firebaseCli(projectId, keyFile) {
  const env = { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: keyFile };
  delete env.FIREBASE_SERVICE_ACCOUNT;
  const run = (args, stdout) =>
    spawnSync('npx', ['-y', CLI, ...args, '--project', projectId, '--non-interactive'], {
      env,
      encoding: 'utf8',
      stdio: ['ignore', stdout, 'inherit'],
    });

  return {
    deploy: (target) => run(['deploy', '--only', target], 'inherit').status === 0,
    query(...args) {
      const { status, stdout } = run([...args, '--json'], 'pipe');
      if (status === 0) return JSON.parse(stdout).result;
      throw new DeployError(`O Firebase recusou "${args.join(' ')}": ${stdout.trim()}`);
    },
  };
}

/** Pergunta ao próprio login, do jeito que o app faz. Não cria conta: o endereço não é uma placa. */
async function loginState(apiKey) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'conferencia@placa.example.com', password: 'conferencia' }),
  }).catch(() => null);
  const answer = (await res?.json().catch(() => null))?.error?.message ?? '';
  const is = (codes) => codes.some((code) => answer.startsWith(code));
  if (is(LOGIN_ON)) return 'on';
  return is(LOGIN_OFF) ? 'off' : 'unknown';
}

/** Ligar o login leva alguns segundos para valer. */
async function waitLogin(apiKey) {
  for (let attempt = 1; ; attempt++) {
    const state = await loginState(apiKey);
    if (state === 'on' || attempt === 6) return state;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

async function prepare(projectId, cli) {
  const consoleUrl = `https://console.firebase.google.com/project/${projectId}`;

  console.log('\nBanco e regras do Firestore');
  if (!cli.deploy('firestore')) {
    throw new DeployError(
      `As regras do Firestore não foram publicadas. Se o erro acima fala em permissão (403), dê à conta de serviço os papéis "Firebase Admin" e "Service Usage Admin" em https://console.cloud.google.com/iam-admin/iam?project=${projectId}`,
    );
  }

  console.log('\nApp web e login por senha');
  const webApps = () => cli.query('apps:list', 'WEB');
  let apps = webApps();
  if (apps.length === 0) {
    // Ligar o login também registra o primeiro app web do projeto.
    cli.deploy('auth');
    apps = webApps();
  }
  if (apps.length === 0) {
    throw new DeployError(`O projeto não tem app web. Registre um em ${consoleUrl}/settings/general e rode de novo.`);
  }
  // Qualquer app web do projeto serve: todos levam ao mesmo banco e ao mesmo login.
  const { sdkConfig } = cli.query('apps:sdkconfig', 'WEB', apps[0].appId);

  let login = await loginState(sdkConfig.apiKey);
  if (login !== 'on' && cli.deploy('auth')) login = await waitLogin(sdkConfig.apiKey);
  if (login === 'off') {
    throw new DeployError(
      `O login por senha está desligado, e sem ele ninguém abre o histórico. Ative "E-mail/senha" em ${consoleUrl}/authentication/providers e rode de novo.`,
    );
  }
  if (login === 'unknown') {
    console.log('::warning title=Login não conferido::O Firebase não disse se o login por senha está ligado. Teste criar um histórico no site.');
  }

  return {
    VITE_FIREBASE_API_KEY: sdkConfig.apiKey,
    VITE_FIREBASE_AUTH_DOMAIN: sdkConfig.authDomain ?? `${projectId}.firebaseapp.com`,
    VITE_FIREBASE_PROJECT_ID: projectId,
    VITE_FIREBASE_APP_ID: apps[0].appId,
  };
}

/** Na pipeline vira saída do passo; fora dela aparece na tela, pronto para o .env. */
function deliver(values) {
  const lines = Object.entries(values).map(([name, value]) => `${name}=${value}\n`).join('');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines);
  else console.log(`\n${lines}`);
}

const secret = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
if (!secret) {
  console.log('::warning title=Site em modo local::Falta a secret FIREBASE_SERVICE_ACCOUNT. Nada foi publicado no Firebase, e cada aparelho guarda só os próprios dados.');
  deliver({ mode: 'local' });
} else {
  const dir = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'firebase-'));
  try {
    const { project_id: projectId } = readAccount(secret);
    const keyFile = join(dir, 'conta.json');
    writeFileSync(keyFile, secret, { mode: 0o600 });
    deliver({ mode: 'cloud', ...(await prepare(projectId, firebaseCli(projectId, keyFile))) });
    console.log('\nFirebase pronto.');
  } catch (err) {
    if (!(err instanceof DeployError)) throw err;
    console.log(`::error title=Firebase::${err.message.replace(/\r?\n/g, ' ')}`);
    process.exitCode = 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
