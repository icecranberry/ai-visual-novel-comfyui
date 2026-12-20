import { brotliDecompressSync } from 'node:zlib';

// Server only. Packaging reduces casual visibility, not access to a distributed secret.
const packed = JSON.parse(brotliDecompressSync(Buffer.from(
  'G94BAJwHdiyMvDJ3aMSrrS8nW5S6IcEGm7b4qhfKF0tXiLjB8WZvu474ANgDDjLooiMMbkM9LoUQ2u/z/4YGbkZshV' +
  'pLq+GU+NOM4+3JH5zwcfDDisnj5tWKhRyS0Xy9uUkwf/y8hM/H3CAyrtM/Tg5Usah8Pv6u+Q4J5YddZwBwOywnSOfx' +
  '8WRQcXx9uQixo+SFKm0XguKaDvrcnn5sc/+paFZaqYsF5pFsTtjOL9PbzYOZy88bGliY+QxPFmJAUgnJl42MO5DoOO' +
  '5iMH4DH1Zut2eSYGX1MrHjjcznMkEaT12H2xvFYIhDXPH1GQE=',
  'base64',
)).toString('utf8'));

// Server only. Keep the upstream provider adapter isolated from UI and translation resources.
const _k = packed[0];
const _eU = packed[1];
const _eM = packed[2];
const _rU = packed[3];
const _rM = packed[4];
const _aK = packed[5];
const _sP = packed[6];
const _f0 = packed[7];
const _f1 = packed[8];
const _f2 = packed[9];
const _f3 = packed[10];
const _f4 = packed[11];
const _f5 = packed[12];
const _f6 = packed[13];
const _f7 = packed[14];

function _d(h) {
  const kb = Buffer.from(_k, 'utf8');
  const buf = Buffer.from(h, 'hex');
  for (let i = 0; i < buf.length; i++) buf[i] ^= kb[i % kb.length];
  return buf.toString('utf8');
}

export function bundledProvider(kind) {
  const F = [_f0, _f1, _f2, _f3, _f4, _f5, _f6, _f7].map(_d);
  return {
    [F[0]]: true,
    [F[1]]: _d(_sP),
    [F[2]]: _d(kind === 'embedding' ? _eU : _rU),
    [F[3]]: _d(kind === 'embedding' ? _eM : _rM),
    [F[4]]: _d(_aK),
    [F[5]]: {},
    [F[6]]: 8000,
    [F[7]]: 7,
  };
}
