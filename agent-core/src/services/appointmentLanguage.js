// This is a permissive prefilter, never authorization to create an appointment.
// Accept code-switching even when UI and conversation languages differ.
const invitations = [
  /(?:一緒に|いっしょに|待ち合わせ|会おう|会いま(?:しょう|せんか)|会える|会わない|行こう|行きませんか|行かない|飲もう|食べに行|集合し)/u,
  /(?:같이|함께|만나(?:자|요|요\?|실|는|기|볼|도)|만날(?:까|래| 수)|보자|볼래|가자|마시자|먹자|약속하)/u,
  /\b(?:let['’]?s|shall we|can we (?:meet|go|have|grab)|want to (?:meet|go|grab)|meet (?:me|up|at|tomorrow)|are you free|see you (?:at|on|tomorrow|tonight|in))\b/iu,
  /\b(?:lass(?:t)? uns|treffen wir uns|wollen wir|sollen wir|wie wäre es|hast du (?:zeit|lust)|wir sehen uns|verabreden)\b/iu,
  /\b(?:on (?:se (?:voit|retrouve|rejoint)|prend|va|dîne|déjeune)|tu (?:veux|es libre)|ça te dit|rendez-vous|retrouvons-nous|allons-y)\b/iu,
  /(?:^|[^\p{L}])(?:давай(?:те)?|встретимся|увидимся|пойд[её]м|предлагаю встретиться|ты свобод(?:ен|на)|встретиться)(?!\p{L})/iu,
]
const clockOrDay = /(?:今日|明日|あした|今夜|今晩|週末|\d+時|내일|오늘|저녁|오후|주말|\d+시|\d{1,2}[:h]\d{2}|\b(?:tonight|tomorrow|today|weekend|after work|at \d+|in \d+ (?:hours?|minutes?)|heute|morgen|abends?|wochenende|um \d+|demain|ce soir|aujourd['’]hui|à \d+|dans \d+ (?:minutes?|heures?))\b|завтра|сегодня|вечером|через \d+|в \d+)/iu
const activity = /(?:会い|会え|会お|ご飯|コーヒー|食事|待ち合わせ|カフェ|커피|카페|식사|만나|외식|\b(?:coffee|lunch|date|dinner|drinks?|walk|meet|kaffee|essen|frühstück|treffen|spazieren|déjeuner|dîner|verre|retrouver|sortir)\b|café(?!\p{L})|кофе|встреч|ужин|пообедаем|погуляем)/iu

const normalize = text => String(text ?? '').normalize('NFKC').replace(/\s+/gu,' ').trim()

export function internationalAppointmentIntent(text) {
  const value = normalize(text)
  return invitations.some(pattern => pattern.test(value)) || (clockOrDay.test(value) && activity.test(value))
}

// A refusal invalidates the previous offer for this turn. A counterproposal can
// still invoke 'check', but a stale 'confirm' cannot book the rejected slot.
export function declinesAppointment(text) {
  const value = normalize(text)
  return /(?:不行|不去了|没空|算了|取消约定|改天吧|下次吧|不要约|别约|不方便|不同意|無理|やめよう|行けない|行けません|都合が悪|また今度|いいえ|취소|안 돼|안돼|못 가|못가|다음에|싫어|아니요|안 될)/u.test(value)
    || /(?:^|[^\p{L}])(?:no|nope|not (?:then|today|tomorrow|available|free)|can['’]?t|cannot|won['’]?t|don['’]?t|another time|nein|keine zeit|geht nicht|lieber nicht|kann (?:ich )?nicht|non|pas (?:possible|disponible|demain)|je ne peux pas|une autre fois|нет|не могу|не получится|не хочу|в другой раз)(?!\p{L})/iu.test(value)
}
