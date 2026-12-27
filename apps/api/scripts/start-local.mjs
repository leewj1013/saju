import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const root = 'apps/mobile/dist-stage7';
const url = 'http://localhost:3200';
const script = readFileSync(root + '/index.html', 'utf8').match(/src="(\/_expo\/[^"]+\.js)"/)?.[1];
if (!script) throw new Error('웹 빌드를 확인하세요.');

async function ready() {
  const get = path => fetch(url + path, { signal: AbortSignal.timeout(1500), redirect: 'error' });
  let health;
  try {
    health = await get('/health');
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false;
    throw error;
  }
  if (!health.ok || !(await health.json()).ok || !(await (await get('/')).text()).includes(script)) {
    throw new Error('3200번 포트에서 다른 서버 또는 이전 버전이 실행 중입니다.');
  }
  const bundle = await get(script);
  if (!bundle.ok || !bundle.headers.get('content-type')?.includes('javascript')) {
    throw new Error('웹 앱 파일을 불러오지 못했습니다.');
  }
  await bundle.arrayBuffer();
  return true;
}

let server;
try {
  if (!(await ready())) {
    server = spawn(process.execPath, [
      '--env-file-if-exists=apps/api/.env', '--env-file=apps/api/beta-local.env', 'apps/api/src/server.ts',
    ], {
      stdio: 'inherit',
      env: { ...process.env, WEB_ROOT: root, PORT: '3200', PUBLIC_URL: url },
    });
    for (let i = 0; i < 60; i++) {
      await delay(250);
      if (server.exitCode !== null) throw new Error('서버 시작 실패');
      if (await ready()) break;
      if (i === 59) throw new Error('서버 시작 시간 초과');
    }
  }
  console.log('SaJu OK', url, script);
  if (process.argv[2] === '--check') {
    server?.kill();
  } else {
    if (server) console.log('이 창을 닫거나 Ctrl+C를 누르면 서버가 종료됩니다.');
    spawn('cmd.exe', ['/d', '/c', 'start', '', url], { windowsHide: true });
  }
} catch (error) {
  server?.kill();
  throw error;
}
