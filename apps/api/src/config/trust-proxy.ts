import { isIP } from 'net';

export type TrustProxySetting = false | number | string[];

const PROXY_ADDRESS_PRESETS = ['loopback', 'linklocal', 'uniquelocal'];

/**
 * Mirrors Express "trust proxy" except `true`, which would let any client choose its own address
 * through X-Forwarded-For and so escape the login limits.
 */
export function parseTrustProxy(value: unknown): TrustProxySetting {
  const setting = typeof value === 'string' ? value.trim() : '';
  if (setting === '' || setting.toLowerCase() === 'false') {
    return false;
  }
  if (/^\d+$/.test(setting)) {
    return Number(setting) || false;
  }

  const addresses = setting.split(',').map((address) => address.trim());
  const invalid = addresses.filter((address) => !isProxyAddress(address));
  if (invalid.length > 0) {
    throw new Error(
      `TRUST_PROXY must be false, a hop count or a comma-separated list of IP addresses, CIDR ranges or loopback/linklocal/uniquelocal (true is not accepted); invalid: ${invalid.join(', ') || setting}`,
    );
  }
  return addresses;
}

function isProxyAddress(address: string): boolean {
  if (PROXY_ADDRESS_PRESETS.includes(address)) {
    return true;
  }
  const [ip, prefixLength, ...rest] = address.split('/');
  const ipVersion = isIP(ip);
  if (ipVersion === 0 || rest.length > 0) {
    return false;
  }
  if (prefixLength === undefined) {
    return true;
  }
  const maxPrefixLength = ipVersion === 4 ? 32 : 128;
  return (
    /^\d{1,3}$/.test(prefixLength) && Number(prefixLength) <= maxPrefixLength
  );
}
