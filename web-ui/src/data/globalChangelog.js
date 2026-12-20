import { msg } from '../i18n/index.js'

// International release history. The release command updates this flag on versioning.
export const CHANGELOG_FLAG = ''
export const CHANGELOG_ENTRIES = [
  {
    version: '0.1.0-dev',
    date: '2026-12-19',
    title: 'Linshe Global',
    get items() { return [msg('notice.ui'), msg('notice.chat')] },
  },
]
