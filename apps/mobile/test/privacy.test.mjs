import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { endSession } from '../src/lib/session.ts';

const disk = new Map();
const storage = {
  async getItem(key) { return disk.get(key) ?? null; },
  async setItem(key, value) { disk.set(key, value); },
  async multiRemove(keys) { keys.forEach(key => disk.delete(key)); },
};
mock.module('@react-native-async-storage/async-storage', { exports: { default: storage } });
const local = await import('../src/lib/storage.ts');

test('기기 저장을 끄면 기존 기록은 지워지고 새 기록은 메모리에만 유지된다', async () => {
  await local.saveLast({ name: 'test' });
  await local.saveMatchDraft({ relation: 'PARTNER' });
  await local.saveMatch({ id: 1 });
  assert.equal(disk.size, 3);
  await local.setRememberResults(false);
  await local.saveLast({ name: 'temporary' });
  await local.saveMatch({ id: 2 });
  assert.deepEqual([...disk.keys()], ['saju.remember']);
  assert.equal((await local.loadLast()).name, 'temporary');
  assert.equal((await local.loadMatch()).id, 2);
  const fresh = await import('../src/lib/storage.ts?reload');
  assert.equal(await fresh.loadLast(), null);
  await local.clearLast();
  assert.equal(await local.loadMatch(), null);
  await local.setRememberResults(true);
  assert.equal(await local.loadLast(), null);
});

test('기기 삭제 실패를 호출자에게 전달한다', async t => {
  t.mock.method(storage, 'multiRemove', async () => { throw new Error('disk'); });
  await assert.rejects(local.clearLast, /disk/);
});

test('로그아웃은 서버 204 응답만 성공으로 처리한다', async () => {
  await endSession('', async (url, init) => {
    assert.equal(url, '/v1/auth/logout');
    assert.equal(init.credentials, 'include');
    assert.equal(init.method, 'POST');
    return new Response(null, { status: 204 });
  });
  for (const status of [200, 401, 500]) {
    await assert.rejects(endSession('', async () => new Response(null, { status })));
  }
  await assert.rejects(endSession('', async () => { throw new Error('offline'); }), /offline/);
});

test('일기와 관심일은 사람별로 분리되고 기기 저장과 삭제 설정을 따른다', async () => {
  const a = { profile: { name: '가', gender: 'M', birthTime: null, regionCode: '11' }, reading: { converted: { solarDate: '1988-02-10' } } };
  const b = { ...a, profile: { ...a.profile, name: '나' } };
  const date = '2026-12-27';
  await local.clearLast();
  await Promise.all([local.updateDay(a, date, { favorite: true }), local.updateDay(a, date, { note: '기록 A' })]);
  await local.updateDay(b, date, { note: '기록 B' });
  assert.deepEqual((await local.loadJournal(a))[date], { favorite: true, note: '기록 A' });
  const fresh = await import('../src/lib/storage.ts?journal');
  assert.equal((await fresh.loadJournal(b))[date].note, '기록 B');
  await local.updateDay(a, date, { note: '' });
  assert.equal((await local.loadJournal(a))[date].favorite, true);
  await local.updateDay(a, date, { favorite: false });
  assert.deepEqual(await local.loadJournal(a), {});
  await local.setRememberResults(false);
  assert.deepEqual(await local.loadJournal(b), {});
  await local.updateDay(a, date, { note: '임시' });
  assert.equal((await local.loadJournal(a))[date].note, '임시');
  assert.deepEqual(await fresh.loadJournal(a), {});
  assert.ok(!disk.has('saju.journals.v1'));
  await local.clearLast();
  assert.deepEqual(await local.loadJournal(a), {});
  await local.setRememberResults(true);
});
