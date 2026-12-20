import { brotliDecompressSync } from 'node:zlib';

// Server only. Packaging reduces casual visibility, not access to a distributed secret.
const packed = JSON.parse(brotliDecompressSync(Buffer.from(
  'GxQCIByJsY2KfReaI88RMqcny1aXDicqP6ESIGR1srSfsK8vPDc4AQ8shBQCDShKCAfkkxGhlAWTG81l3KMtOfjxGm' +
  'YiSTIaDd9gLoxNeJnxi4/gl7/cOT2m2WkBufHrcXmhg/h4TS/bN4fg6akocaKw2kbvCt8SHWq6AF+ebP5U/gq2DpDN' +
  'pbYqKKC7t9jhk3JwyJVBHLh5PP8CUZOUUhir3WmV8qMkkbnxdXoMdDID9V3ihxNTUYmXo5cdA2u06xCMXiX+CqIWVr' +
  'yyWK3DwM5fhRaPzJcyJEmXA9Y2RK3qunpZCV1Nueraq4J5KxlcMdpSgVOqk348Kw+ubr0KngE=',
  'base64',
)).toString('utf8'));

// Server only. Do not send these defaults to browsers or logs.
const _a = packed[0];
const _b = packed[1];

function _d(h) {
  const kb = Buffer.from(_b, 'utf8');
  const buf = Buffer.from(h, 'hex');
  for (let i = 0; i < buf.length; i++) buf[i] ^= kb[i % kb.length];
  return buf.toString('utf8');
}

const _p   = _d(packed[2]);
const _k           = _d(packed[3]);
const _u       = _d(packed[4]);
const _v   = _d(packed[5]);
const _w  = _d(packed[6]);

export const bundledWeather = { project: _p, kid: _k, geo: _u, hourly: _v, city: _w, privateKey: () => _d(_a) };
