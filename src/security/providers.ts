// Reviewed HTTPS entries from IANA's DNS RDAP bootstrap (2026-12-02).
// Never follow a service URL or referral supplied by remote JSON.
export const registries = new Map([
  ['com', { name: 'Verisign', base: 'https://rdap.verisign.com/com/v1/' }],
  ['net', { name: 'Verisign', base: 'https://rdap.verisign.com/net/v1/' }],
  ['org', { name: 'Public Interest Registry', base: 'https://rdap.publicinterestregistry.org/rdap/' }],
  ['nl', { name: 'SIDN', base: 'https://rdap.sidn.nl/' }],
  ['uk', { name: 'Nominet', base: 'https://rdap.nominet.uk/uk/' }],
  ['fr', { name: 'Afnic', base: 'https://rdap.nic.fr/' }],
])
export const ctOrigin = 'https://api.certspotter.com'
export const dnsOrigin = 'https://dns.google'
export const providerOrigins = [
  ...new Set([...Array.from(registries.values(), (r) => new URL(r.base).origin), ctOrigin, dnsOrigin]),
]
