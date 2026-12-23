# @gasolinaradar/osm-collector

Spanish fuel stations from OpenStreetMap (Overpass API), normalized to the GasolinaRadar station contract. Adds services (shop, car wash, tire air, toilets, AdBlue, wheelchair access, payment methods) and opening hours. It returns no prices.

```js
const { createOsmCollector } = require('@gasolinaradar/osm-collector');
const stations = await createOsmCollector({ logger }).fetch({ reportProgress });
```

Options: `endpoint` (Overpass instance), `queryTimeoutSeconds`, `timeoutMs`, `retries`, `userAgent`, `httpClient`, `logger`.

Data © OpenStreetMap contributors, licensed under the ODbL. See LEGAL.md.
