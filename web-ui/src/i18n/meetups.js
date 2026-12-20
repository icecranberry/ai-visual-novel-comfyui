import { computed } from 'vue'
import { locale, msg } from './index.js'

// The server supplies calendar dates and clock times in the town's local time.
// Use UTC on both sides of formatting to avoid shifting a slot to a different day.
const date = computed(() => new Intl.DateTimeFormat(locale.value, { timeZone: 'UTC', month: 'short', day: 'numeric' }))
const time = computed(() => new Intl.DateTimeFormat(locale.value, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }))
const relative = computed(() => new Intl.RelativeTimeFormat(locale.value, { numeric: 'auto' }))

export function meetupTime(clock) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return clock ?? ''
  return time.value.format(new Date('2000-01-01T' + clock + ':00Z'))
}

export function meetupWhen(card, today) {
  const day = new Date(card.date + 'T00:00:00Z')
  const label = card.date === today ? relative.value.format(0, 'day')
    : Number.isFinite(day.getTime()) ? date.value.format(day) : card.date
  return label + ' · ' + meetupTime(card.start) + '–' + meetupTime(card.end)
}

export function meetupError(error) {
  if (error.code === 'MEETUP_CHANGED') return msg('meetup.changed')
  if (error.code === 'MEETUP_SLOT_CONFLICT' && error.alternativeStart) {
    return msg('meetup.conflict', '', {time: meetupTime(error.alternativeStart)})
  }
  if (error.code === 'MEETUP_SLOT_INVALID') return msg('meetup.invalid')
  return msg('meetup.failure')
}
