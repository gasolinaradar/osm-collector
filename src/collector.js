const { fetchStations } = require('./fetch');

function createOsmCollector(options = {}) {
  return {
    name: 'osm',
    country: 'ES',
    async fetch(context = {}) {
      const reportProgress =
        typeof context?.reportProgress === 'function' ? context.reportProgress : () => {};
      return fetchStations(options, { reportProgress });
    },
  };
}

module.exports = { createOsmCollector };
