const axios = require('axios');
const { normalizeElements } = require('./normalize');
const { retry } = require('./retry');

const DEFAULT_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const DEFAULT_TIMEOUT_MS = 330000;
const DEFAULT_QUERY_TIMEOUT_S = 300;
const DEFAULT_RETRIES = 2;
const DEFAULT_USER_AGENT = 'GasolinaRadar-collector (+https://github.com/gasolinaradar/osm-collector)';

function resolveLogger(option) {
  return option && typeof option.info === 'function' ? option : console;
}

function resolveHttpClient(option) {
  return option && typeof option.post === 'function' ? option : axios;
}

function resolvePositiveInt(option, fallback) {
  const parsed = Number.parseInt(typeof option === 'function' ? option() : option, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function buildQuery(queryTimeoutSeconds) {
  return [
    `[out:json][timeout:${queryTimeoutSeconds}];`,
    'area["ISO3166-1"="ES"][admin_level=2]->.spain;',
    'nwr["amenity"="fuel"](area.spain);',
    'out center tags;',
  ].join('\n');
}

function isRetryable(error) {
  const status = error?.response?.status;
  return !(status >= 400 && status < 500 && status !== 429);
}

async function fetchStations(options = {}, { reportProgress = () => {} } = {}) {
  const logger = resolveLogger(options.logger);
  const httpClient = resolveHttpClient(options.httpClient);
  const endpoint = typeof options.endpoint === 'string' && options.endpoint ? options.endpoint : DEFAULT_ENDPOINT;
  const queryTimeoutSeconds = resolvePositiveInt(options.queryTimeoutSeconds, DEFAULT_QUERY_TIMEOUT_S);
  const timeout = resolvePositiveInt(options.timeoutMs, DEFAULT_TIMEOUT_MS);
  const retries = resolvePositiveInt(options.retries, DEFAULT_RETRIES);
  const userAgent = typeof options.userAgent === 'string' && options.userAgent ? options.userAgent : DEFAULT_USER_AGENT;

  reportProgress(5, { stage: 'querying_overpass' });

  const response = await retry(
    () =>
      httpClient.post(endpoint, new URLSearchParams({ data: buildQuery(queryTimeoutSeconds) }).toString(), {
        timeout,
        headers: { 'User-Agent': userAgent, 'Content-Type': 'application/x-www-form-urlencoded' },
        responseType: 'json',
      }),
    { retries, logger, shouldRetry: isRetryable },
  );

  reportProgress(70, { stage: 'normalizing' });

  const elements = response?.data?.elements;
  if (!Array.isArray(elements)) {
    throw new Error('OSM collector received an unexpected Overpass response');
  }

  const stations = normalizeElements(elements);
  if (stations.length === 0) {
    throw new Error('OSM collector found no stations');
  }

  logger.info('Fetched OSM stations', { elementCount: elements.length, stationCount: stations.length });
  reportProgress(100, { stage: 'completed', stationCount: stations.length });
  return stations;
}

module.exports = { fetchStations, buildQuery, DEFAULT_ENDPOINT };
