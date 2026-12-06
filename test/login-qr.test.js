import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loginQrMatrix} from '../src/login-qr.js';
test('QR version 5-L byte mode matches standard reference matrix',()=>{const rows=loginQrMatrix('https://t.me/NexoraTestBot?start=nxlogin_'+'A'.repeat(32));assert.equal(rows.length,37);assert.ok(rows.every(r=>/^[01]{37}$/.test(r)));assert.equal(createHash('sha256').update(rows.join('')).digest('hex'),'97871a33f934860864d4e7db6e243b4f64f4155e8e0a12393f25e5495d841efa');assert.throws(()=>loginQrMatrix('a'.repeat(107)));});
