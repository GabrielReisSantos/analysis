export const rdap = {
  objectClassName: 'domain',
  ldhName: 'EXAMPLE.COM',
  events: [
    { eventAction: 'registration', eventDate: '2011-07-12T11:15:00Z' },
    { eventAction: 'expiration', eventDate: '2030-07-12T11:15:00+01:00' },
  ],
  status: ['active'],
  entities: [
    { roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'Training Registrar']]] },
  ],
  links: [{ href: 'https://unrelated.example.test/PRIVATE_LINK' }],
  remarks: [{ description: ['PRIVATE_CONTACT'] }],
}
export const certs = [
  {
    name_value: '*.example.com\nexample.com',
    entry_timestamp: '2019-01-01T10:00:00Z',
    not_before: '2018-12-01T00:00:00Z',
    not_after: '2020-12-01T00:00:00Z',
    issuer_name: 'Example Issuer',
  },
  {
    dns_names: ['store.example.com'],
    issuer: { name: 'Training CA' },
    observed_at: '2021-06-05T00:00:01Z',
    not_before: '2021-06-01T00:00:01Z',
  },
]
