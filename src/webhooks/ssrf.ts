import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { BlockList, isIP } from 'node:net';

/**
 * Addresses a partner webhook may never reach: loopback, private networks, link-local (cloud metadata
 * 169.254.169.254), carrier NAT, multicast, reserved and documentation ranges, and their IPv6 forms.
 */
const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(net, prefix, 'ipv6');
}

/** True when the address is not a public unicast address. IPv4-mapped IPv6 is checked as IPv4. */
export function isBlockedAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, '').split('%')[0]!;
  const family = isIP(ip);
  if (family === 0) return true;
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (mapped) return isBlockedAddress(mapped[1]!);
    if (/^::ffff:/i.test(ip)) return true;
    return blocked.check(ip, 'ipv6');
  }
  return blocked.check(ip, 'ipv4');
}

export interface UrlPolicy {
  /** Development and tests only (refused by the configuration in production). */
  allowPrivate: boolean;
}

/** Validates a webhook URL when it is registered. DNS is checked again at every connection (see safeLookup). */
export function validateWebhookUrl(raw: string, policy: UrlPolicy): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('Webhook URL is not a valid URL');
  }
  if (u.protocol !== 'https:' && !(policy.allowPrivate && u.protocol === 'http:')) throw new Error('Webhook URL must use https');
  if (u.username || u.password) throw new Error('Webhook URL must not contain credentials');
  if (u.hash) throw new Error('Webhook URL must not contain a fragment');
  if (raw.length > 2048) throw new Error('Webhook URL is too long');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!policy.allowPrivate) {
    if (isIP(host) && isBlockedAddress(host)) throw new Error('Webhook URL points to a private or reserved address');
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
      throw new Error('Webhook URL points to a local host name');
    }
    if (!isIP(host) && !host.includes('.')) throw new Error('Webhook URL needs a public host name');
  }
  return u;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/**
 * DNS lookup used by the HTTP client at connect time: every resolved address must be public, so a name
 * that is re-pointed to an internal address after registration (DNS rebinding) is refused.
 */
export function safeLookup(policy: UrlPolicy) {
  return (hostname: string, options: { all?: boolean; family?: number } | number, callback: LookupCallback): void => {
    const opts = typeof options === 'number' ? { family: options } : options ?? {};
    dnsLookup(hostname, { all: true, family: opts.family ?? 0 }, (err, addresses) => {
      if (err) return callback(err, '');
      const list = addresses as LookupAddress[];
      if (!list.length) return callback(Object.assign(new Error('no address'), { code: 'ENOTFOUND' }), '');
      if (!policy.allowPrivate && list.some((a) => isBlockedAddress(a.address))) {
        return callback(Object.assign(new Error('blocked address'), { code: 'LIVEID_BLOCKED_ADDRESS' }), '');
      }
      if (opts.all) return callback(null, list);
      return callback(null, list[0]!.address, list[0]!.family);
    });
  };
}
