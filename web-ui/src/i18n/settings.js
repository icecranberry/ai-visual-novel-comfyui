import { uiText } from './display.js'

// A user can also name a profile “默认配置”. Only the original seed carries this flag.
export function profileLabel(profile) {
  if (profile?.defaultLabel && profile.name === '默认配置') return uiText('默认配置')
  return profile?.name
}

const seeds = [
  [2, '平面风', 'ultra-smooth textures, glossy highlights, flat,'],
  [6, '崩铁立绘风', 'Honkai: Star Rail, official art'],
  [7, '水彩风', 'A vibrant yet subtly muted watercolor-style illustration'],
]
export function artistLabel(favorite) {
  const seed = seeds.find(([order, label, prefix]) => favorite.sort_order === order
    && favorite.label === label && favorite.artist?.startsWith(prefix))
  return seed ? uiText(seed[1]) : favorite.label
}
