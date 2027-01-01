import { msg, locale } from '../i18n/index.js'
import { productTitle } from '../../../agent-core/src/shared/globalEdition.js'

// International release history. The release command updates this flag on versioning.
export const CHANGELOG_FLAG = '7228bf97222f'
export const CHANGELOG_ENTRIES = [
  {
    version: '0.1.0-dev',
    date: '2026-12-19',
    get title() { return productTitle(locale.value) },
    get items() { return [msg('notice.ui'), msg('notice.chat')] },
  },
]
