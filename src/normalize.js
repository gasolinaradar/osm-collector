const SERVICE_RULES = [
  { tag: 'shop', values: null, service: 'shop' },
  { tag: 'car_wash', values: ['yes'], service: 'car_wash' },
  { tag: 'amenity:car_wash', values: ['yes'], service: 'car_wash' },
  { tag: 'compressed_air', values: ['yes'], service: 'tire_air' },
  { tag: 'toilets', values: ['yes'], service: 'toilets' },
  { tag: 'self_service', values: ['yes'], service: 'self_service' },
  { tag: 'atm', values: ['yes'], service: 'atm' },
  { tag: 'vacuum_cleaner', values: ['yes'], service: 'vacuum_cleaner' },
  { tag: 'fuel:adblue', values: ['yes'], service: 'adblue' },
  { tag: 'fuel:lpg', values: ['yes'], service: 'lpg' },
  { tag: 'fuel:cng', values: ['yes'], service: 'cng' },
  { tag: 'fuel:lng', values: ['yes'], service: 'lng' },
  { tag: 'fuel:hydrogen', values: ['yes'], service: 'hydrogen' },
  { tag: 'wheelchair', values: ['yes', 'designated', 'limited'], service: 'wheelchair_accessible' },
  { tag: 'opening_hours', values: ['24/7'], service: 'open_24h' },
];

const PAYMENT_PREFIX = 'payment:';
const IGNORED_PAYMENT_KEYS = new Set(['payment:cards']);
const BRAND_SERVICE_TAGS = [
  ['restaurant', 'restaurant'],
  ['cafe', 'cafe'],
];

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function slug(value) {
  return text(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function resolveCoordinates(element) {
  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lon, lat] : null;
}

function normalizeServices(tags) {
  const services = [];

  for (const rule of SERVICE_RULES) {
    const value = text(tags[rule.tag]).toLowerCase();
    if (!value) continue;
    if (rule.values === null ? value !== 'no' : rule.values.includes(value)) {
      services.push(rule.service);
    }
  }

  for (const [tag, service] of BRAND_SERVICE_TAGS) {
    if (text(tags[tag]).toLowerCase() === 'yes') services.push(service);
  }

  for (const [key, value] of Object.entries(tags)) {
    if (!key.startsWith(PAYMENT_PREFIX) || IGNORED_PAYMENT_KEYS.has(key)) continue;
    if (text(value).toLowerCase() !== 'yes') continue;
    const method = slug(key.slice(PAYMENT_PREFIX.length));
    if (method) services.push(`payment_${method}`);
  }

  const unique = [...new Set(services)];
  return unique.length > 0 ? unique : undefined;
}

function buildAddress(tags) {
  const street = text(tags['addr:street']);
  const number = text(tags['addr:housenumber']);
  if (street) return number ? `${street}, ${number}` : street;
  return text(tags['addr:full']);
}

function normalizeStation(element) {
  const tags = element?.tags ?? {};
  const coordinates = resolveCoordinates(element);
  if (!coordinates || !element.type || element.id === undefined) return null;

  const brand = text(tags.brand);
  const operator = text(tags.operator);
  const name = text(tags.name) || brand || operator;

  return {
    source: 'osm',
    country: 'ES',
    sourceStationId: `${element.type}/${element.id}`,
    name,
    brand: brand || undefined,
    operator: operator ? { name: operator } : undefined,
    address: buildAddress(tags),
    municipality: text(tags['addr:city']),
    province: text(tags['addr:province']) || text(tags['addr:state']),
    postalCode: text(tags['addr:postcode']) || undefined,
    schedule: text(tags.opening_hours) || undefined,
    phone: text(tags.phone) || text(tags['contact:phone']) || undefined,
    website: text(tags.website) || text(tags['contact:website']) || undefined,
    services: normalizeServices(tags),
    location: { type: 'Point', coordinates },
    lastUpdated: new Date(),
  };
}

function normalizeElements(elements) {
  const stations = [];
  for (const element of Array.isArray(elements) ? elements : []) {
    const station = normalizeStation(element);
    if (station) stations.push(station);
  }
  return stations;
}

module.exports = { normalizeStation, normalizeElements, normalizeServices };
