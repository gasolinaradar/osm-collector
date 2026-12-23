const { test } = require('node:test');
const assert = require('node:assert');
const { createOsmCollector, buildQuery } = require('../src');

const silentLogger = { info() {}, warn() {}, error() {} };

const elements = [
  {
    type: 'node',
    id: 101,
    lat: 40.4,
    lon: -3.7,
    tags: {
      amenity: 'fuel',
      brand: 'Carrefour',
      name: 'Carrefour Alcorcón',
      'addr:street': 'Calle Mayor',
      'addr:housenumber': '5',
      'addr:city': 'Alcorcón',
      'addr:postcode': '28922',
      opening_hours: '24/7',
      shop: 'convenience',
      car_wash: 'yes',
      compressed_air: 'yes',
      toilets: 'yes',
      wheelchair: 'yes',
      'fuel:adblue': 'yes',
      'payment:visa': 'yes',
      'payment:cash': 'yes',
      'payment:cards': 'yes',
      'payment:mastercard': 'no',
    },
  },
  {
    type: 'way',
    id: 202,
    center: { lat: 41.1, lon: 2.1 },
    tags: { amenity: 'fuel', operator: 'Estación Norte S.L.', shop: 'no' },
  },
  { type: 'node', id: 303, tags: { amenity: 'fuel' } },
];

test('normalizes fuel stations with services and schedule', async () => {
  const httpClient = { post: async () => ({ data: { elements } }) };
  const stations = await createOsmCollector({ httpClient, logger: silentLogger }).fetch();

  assert.equal(stations.length, 2);
  const [first, second] = stations;

  assert.equal(first.source, 'osm');
  assert.equal(first.country, 'ES');
  assert.equal(first.sourceStationId, 'node/101');
  assert.equal(first.name, 'Carrefour Alcorcón');
  assert.equal(first.address, 'Calle Mayor, 5');
  assert.equal(first.schedule, '24/7');
  assert.deepEqual(first.location.coordinates, [-3.7, 40.4]);
  assert.deepEqual(
    [...first.services].sort(),
    [
      'adblue',
      'car_wash',
      'open_24h',
      'payment_cash',
      'payment_visa',
      'shop',
      'tire_air',
      'toilets',
      'wheelchair_accessible',
    ].sort(),
  );

  assert.equal(second.sourceStationId, 'way/202');
  assert.equal(second.name, 'Estación Norte S.L.');
  assert.deepEqual(second.location.coordinates, [2.1, 41.1]);
  assert.equal(second.services, undefined);
});

test('rejects an unexpected Overpass response', async () => {
  const httpClient = { post: async () => ({ data: { remark: 'runtime error' } }) };
  await assert.rejects(createOsmCollector({ httpClient, logger: silentLogger, retries: 1 }).fetch());
});

test('query targets Spain fuel stations only', () => {
  const query = buildQuery(300);
  assert.match(query, /ISO3166-1"="ES"/);
  assert.match(query, /amenity"="fuel"/);
});

test('reports progress and exposes the collector contract', async () => {
  const progress = [];
  const httpClient = { post: async () => ({ data: { elements } }) };
  const collector = createOsmCollector({ httpClient, logger: silentLogger });
  assert.equal(collector.name, 'osm');
  assert.equal(collector.country, 'ES');
  await collector.fetch({ reportProgress: (percent) => progress.push(percent) });
  assert.equal(progress.at(-1), 100);
});
