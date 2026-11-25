import { parseTrustProxy } from './trust-proxy';

describe('parseTrustProxy', () => {
  it.each([undefined, '', '  ', 'false', 'FALSE', '0'])(
    'trusts no proxy for %p',
    (value) => {
      expect(parseTrustProxy(value)).toBe(false);
    },
  );

  it('accepts a hop count', () => {
    expect(parseTrustProxy('2')).toBe(2);
  });

  it('accepts addresses, CIDR ranges and the Express presets', () => {
    expect(
      parseTrustProxy('10.0.0.5, 172.16.0.0/12,loopback, fd00::/8'),
    ).toEqual(['10.0.0.5', '172.16.0.0/12', 'loopback', 'fd00::/8']);
  });

  it.each([
    'true',
    'yes',
    '10.0.0.0/33',
    '10.0.0.1,',
    'proxy.internal',
    '::1/129',
  ])('rejects %p', (value) => {
    expect(() => parseTrustProxy(value)).toThrow('TRUST_PROXY');
  });
});
