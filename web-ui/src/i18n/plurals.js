// Counts in the UI are integers. The order of the message alternatives follows
// these CLDR categories, including the Russian 11–14 exception.
function forLocale(locale, categories) {
  const rules = new Intl.PluralRules(locale)
  return (count, length, defaultRule) => {
    if (length !== categories.length) return defaultRule(count, length)
    const index = categories.indexOf(rules.select(count))
    return index < 0 ? length - 1 : index
  }
}

export const pluralRules = {
  ru: forLocale('ru', ['one', 'few', 'many']),
  fr: forLocale('fr', ['one', 'other']),
}
