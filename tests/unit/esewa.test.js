const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const esewa = require('../../utils/esewa');

const SECRET = 'unit-test-secret';
const hmac = (message, secret = SECRET) => crypto.createHmac('sha256', secret).update(message).digest('base64');

describe('esewa.sign', () => {
  it('signs "name=value" pairs joined by commas, in the order given', () => {
    const fields = { total_amount: '100', transaction_uuid: 'abc-1', product_code: 'EPAYTEST' };
    const names = 'total_amount,transaction_uuid,product_code';
    assert.equal(esewa.sign(fields, names, SECRET), hmac('total_amount=100,transaction_uuid=abc-1,product_code=EPAYTEST'));
  });
  it('depends on field order', () => {
    const fields = { a: '1', b: '2' };
    assert.notEqual(esewa.sign(fields, 'a,b', SECRET), esewa.sign(fields, 'b,a', SECRET));
  });
  it('depends on the secret and on each value', () => {
    const f = { a: '1' };
    assert.notEqual(esewa.sign(f, 'a', 'one'), esewa.sign(f, 'a', 'two'));
    assert.notEqual(esewa.sign({ a: '1' }, 'a', SECRET), esewa.sign({ a: '2' }, 'a', SECRET));
  });
  it('is deterministic and base64 encoded (44 chars for SHA-256)', () => {
    const s = esewa.sign({ a: '1' }, 'a', SECRET);
    assert.equal(s, esewa.sign({ a: '1' }, 'a', SECRET));
    assert.match(s, /^[A-Za-z0-9+/]{43}=$/);
  });
});

describe('esewa.verify', () => {
  const names = 'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names';
  const payload = () => {
    const d = { transaction_code: '000ABC', status: 'COMPLETE', total_amount: '1500.0', transaction_uuid: 'uuid-1', product_code: 'EPAYTEST', signed_field_names: names };
    d.signature = esewa.sign(d, names, SECRET);
    return d;
  };

  it('accepts an untouched callback payload', () => {
    assert.equal(esewa.verify(payload(), SECRET), true);
  });
  it('rejects a tampered amount, status, transaction id or product code', () => {
    for (const [k, v] of [['total_amount', '1.0'], ['status', 'PENDING'], ['transaction_uuid', 'uuid-2'], ['product_code', 'OTHER']]) {
      const d = payload();
      d[k] = v;
      assert.equal(esewa.verify(d, SECRET), false, `tampered ${k}`);
    }
  });
  it('rejects a payload signed with a different secret', () => {
    assert.equal(esewa.verify(payload(), 'another-secret'), false);
  });
  it('rejects missing signature or missing signed_field_names', () => {
    const noSig = payload();
    delete noSig.signature;
    assert.equal(esewa.verify(noSig, SECRET), false);
    const noNames = payload();
    delete noNames.signed_field_names;
    assert.equal(esewa.verify(noNames, SECRET), false);
    assert.equal(esewa.verify(null, SECRET), false);
    assert.equal(esewa.verify({}, SECRET), false);
  });
  it('rejects a signature of the wrong length without throwing', () => {
    const d = payload();
    d.signature = 'AAAA';
    assert.equal(esewa.verify(d, SECRET), false);
  });
  it('does not let an attacker shrink signed_field_names to skip fields they changed', () => {
    const d = payload();
    d.total_amount = '1.0';
    d.signed_field_names = 'transaction_uuid'; // now only uuid is covered, but the signature was for the full list
    assert.equal(esewa.verify(d, SECRET), false);
  });
});

describe('esewa.safeEqual', () => {
  it('compares strings in constant time and handles different lengths', () => {
    assert.equal(esewa.safeEqual('abc', 'abc'), true);
    assert.equal(esewa.safeEqual('abc', 'abd'), false);
    assert.equal(esewa.safeEqual('abc', 'abcd'), false);
  });
});
