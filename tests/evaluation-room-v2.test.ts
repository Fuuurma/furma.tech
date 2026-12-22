import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && !/\.[a-zA-Z]+$/.test(specifier)) {
      return {
        url: new URL(`${specifier}.ts`, context.parentURL).href,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { encodeEvaluationRoom, decodeEvaluationRoom } =
  await import('../src/lib/evaluation-room.ts');

const BASE = {
  need: 'Compare two products',
  productIds: ['tic-tac-toe', 'bloxs'],
  renfe: { from: 'A', to: 'B', budgetMinutes: 10 },
  pond: { title: 'Print', day: 'tomorrow' },
  qart: { label: 'Label', version: 3 },
  gambitNote: 'Knight',
} as const;
const BLOXS = { piece: 'Menu', verdict: 'ready' } as const;
const TTT = { outcome: 'x-win', moveCount: 7 } as const;

function fragment(data: unknown) {
  return '#evaluation-room=' + Buffer.from(JSON.stringify(data)).toString('base64url');
}

test('v2 carries both verdicts through opening and copying the room', () => {
  for (const verdict of ['ready', 'gaps'] as const) {
    for (const outcome of ['x-win', 'o-win', 'draw'] as const) {
      const room = {
        ...BASE,
        bloxs: { ...BLOXS, verdict },
        ttt: { outcome, moveCount: outcome === 'draw' ? 100 : outcome === 'o-win' ? 8 : 7 },
      };
      const link = encodeEvaluationRoom(room);
      assert.ok(link);
      assert.deepEqual(JSON.parse(Buffer.from(link.split('=')[1], 'base64url').toString()), {
        version: 2,
        ...room,
      });
      const opened = decodeEvaluationRoom(link);
      assert.deepEqual(opened, room);
      assert.equal(encodeEvaluationRoom(opened), link);
    }
  }
});

test('v1 links and v2 links with either section omitted supply safe defaults', () => {
  const empty = {
    bloxs: { piece: '', verdict: 'gaps' },
    ttt: { outcome: null, moveCount: 0 },
  };
  const legacy = decodeEvaluationRoom(fragment({ version: 1, ...BASE }));
  assert.deepEqual(legacy, { ...BASE, ...empty });
  assert.equal(encodeEvaluationRoom(legacy), encodeEvaluationRoom(BASE));
  for (const sections of [{}, { bloxs: BLOXS }, { ttt: TTT }]) {
    const link = encodeEvaluationRoom({ ...BASE, ...sections });
    assert.ok(link);
    assert.deepEqual(decodeEvaluationRoom(link), { ...BASE, ...empty, ...sections });
    assert.deepEqual(decodeEvaluationRoom(fragment({ version: 2, ...BASE, ...sections })), {
      ...BASE, ...empty, ...sections,
    });
  }
});

test('piece text is cleaned and clipped by UTF-8 bytes before enforcing the link cap', () => {
  const piece = 'a\u0000\u0001' + '🙂'.repeat(60);
  const link = encodeEvaluationRoom({ ...BASE, bloxs: { ...BLOXS, piece } });
  assert.ok(link);
  assert.equal(decodeEvaluationRoom(link)?.bloxs.piece, 'a' + '🙂'.repeat(49));
  const filler = '"'.repeat(200);
  assert.equal(encodeEvaluationRoom({
    need: filler,
    productIds: ['tic-tac-toe', 'gambit-deck', 'pond', 'qart', 'bloxs', 'putarenfe'],
    renfe: { from: filler, to: filler, budgetMinutes: 60 },
    pond: { title: filler, day: 'tomorrow' },
    qart: { label: filler, version: 10 },
    gambitNote: filler,
    bloxs: { ...BLOXS, piece: filler },
    ttt: TTT,
  }), null);
});

test('invalid verdicts, malformed sections and invalid move counts fail in both directions', () => {
  for (const fields of [
    { bloxs: null },
    { bloxs: { piece: 'Menu' } },
    { bloxs: { ...BLOXS, piece: 1 } },
    { bloxs: { ...BLOXS, verdict: 'unknown' } },
    { bloxs: { ...BLOXS, extra: true } },
    { ttt: null },
    { ttt: { outcome: 'draw' } },
    { ttt: { ...TTT, outcome: 'win' } },
    { ttt: { ...TTT, outcome: null } },
    { ttt: { ...TTT, extra: true } },
    ...[-1, 0, 1.5, 101, '7', null].map(moveCount => ({ ttt: { ...TTT, moveCount } })),
  ]) {
    const room = { ...BASE, ...fields };
    assert.equal(encodeEvaluationRoom(room as never), null, JSON.stringify(fields));
    assert.equal(decodeEvaluationRoom(fragment({ version: 2, ...room })), null, JSON.stringify(fields));
  }
});

test('each version rejects unknown keys, invalid picks and noncanonical tokens', () => {
  for (const version of [1, 2]) {
    const room = { version, ...BASE };
    for (const fields of [
      { version: 3 }, { version: '2' }, { extra: true },
      { productIds: ['bloxs', 'bloxs'] }, { productIds: ['aitlas'] },
      { productIds: ['other'] },
    ]) {
      assert.equal(decodeEvaluationRoom(fragment({ ...room, ...fields })), null);
    }
    let link = fragment(room);
    if ((link.length - '#evaluation-room='.length) % 4 === 0) {
      link = fragment({ ...room, need: room.need + ' ' });
    }
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const alias = link.slice(0, -1) + alphabet[alphabet.indexOf(link.slice(-1)) + 1];
    assert.deepEqual(Buffer.from(alias.split('=')[1], 'base64url'),
      Buffer.from(link.split('=')[1], 'base64url'));
    assert.equal(decodeEvaluationRoom(alias), null);
  }
  for (const fields of [{ bloxs: BLOXS }, { ttt: TTT }]) {
    assert.equal(decodeEvaluationRoom(fragment({ version: 1, ...BASE, ...fields })), null);
  }
  for (const piece of ['bad\u0000', '🙂'.repeat(51), '\uD800']) {
    assert.equal(decodeEvaluationRoom(fragment({
      version: 2, ...BASE, bloxs: { ...BLOXS, piece },
    })), null);
  }
});
