// Only used if the model cannot finish its reply after the appointment tool.
// These are new chat messages, so save them in the conversation language once.
const responses = {
  en: {
    available: 'I’m free on {time}. Does that work for you?',
    conflict: 'I already have plans then.', past_time: 'That time has passed.',
    alternative: 'How about {time} instead?', other: 'Can we pick another time?',
    tentative: 'My schedule isn’t final yet. Shall we pencil in {time}?',
    tentative_saved: 'Let’s keep {time} tentative until I know my schedule.',
    confirmed: 'It’s a date. See you on {time}!',
    no_offer: 'Could we check the date and time again?',
    fallback: 'I still need to check my schedule before I can say yes.',
  },
  ja: {
    available: '{time}なら空いてるよ。どうかな？',
    conflict: 'その時間はもう予定があるんだ。', past_time: 'その時間はもう過ぎちゃったね。',
    alternative: '{time}ならどう？', other: '別の時間にしようか？',
    tentative: 'その日の予定はまだ決まってないけど、{time}で仮に押さえておく？',
    tentative_saved: '予定が決まるまで、{time}で仮に押さえておくね。',
    confirmed: 'じゃあ、{time}に会おうね！', no_offer: 'もう一度、日にちと時間を確認してもいい？',
    fallback: 'まだ予定を確認しないといけないから、ちょっと待ってね。',
  },
  ko: {
    available: '{time}에 시간 돼. 너도 괜찮아?',
    conflict: '그 시간에는 이미 일정이 있어.', past_time: '그 시간은 이미 지났네.',
    alternative: '대신 {time}은 어때?', other: '다른 시간으로 잡을까?',
    tentative: '그날 일정이 아직 안 정해졌어. 일단 {time}으로 잡아 둘까?',
    tentative_saved: '일정이 정해질 때까지 일단 {time}으로 잡아 둘게.',
    confirmed: '약속했어. {time}에 봐!', no_offer: '날짜랑 시간을 다시 한번 확인해 볼까?',
    fallback: '아직 일정을 확인해야 해서 조금만 기다려 줘.',
  },
  de: {
    available: 'Ich habe am {time} Zeit. Passt dir das?',
    conflict: 'Da habe ich schon etwas vor.', past_time: 'Der Zeitpunkt ist schon vorbei.',
    alternative: 'Wie wäre es stattdessen am {time}?', other: 'Suchen wir einen anderen Termin?',
    tentative: 'Mein Plan steht noch nicht fest. Sollen wir uns den Termin am {time} vormerken?',
    tentative_saved: 'Ich merke mir den Termin am {time} vor, bis mein Plan feststeht.',
    confirmed: 'Abgemacht! Wir sehen uns am {time}.', no_offer: 'Welchen Tag und welche Uhrzeit meinst du genau?',
    fallback: 'Ich muss erst noch in meinen Kalender schauen.',
  },
  fr: {
    available: 'Je suis libre le {time}. Ça te va ?',
    conflict: 'J’ai déjà quelque chose de prévu.', past_time: 'Cette heure est déjà passée.',
    alternative: 'Et le {time} à la place ?', other: 'On choisit un autre moment ?',
    tentative: 'Mon planning n’est pas encore fixé. On note le {time} sous réserve ?',
    tentative_saved: 'Je note le {time} sous réserve, en attendant mon planning.',
    confirmed: 'C’est prévu ! On se voit le {time}.', no_offer: 'Tu peux me redire le jour et l’heure ?',
    fallback: 'Il faut d’abord que je vérifie mon planning.',
  },
  ru: {
    available: '{time} у меня свободно. Тебе подходит?',
    conflict: 'На это время у меня уже есть планы.', past_time: 'Это время уже прошло.',
    alternative: 'Может, тогда {time}?', other: 'Выберем другое время?',
    tentative: 'Расписание ещё не готово. Может, пока наметим на {time}?',
    tentative_saved: 'Пока наметим на {time}. Дождёмся расписания.',
    confirmed: 'Договорились! Увидимся {time}.', no_offer: 'Давай ещё раз уточним день и время?',
    fallback: 'Мне ещё нужно свериться с расписанием.',
  },
}

export function appointmentReply(locale, result) {
  const strings = responses[locale]
  if (!strings) return null
  const { status, offer } = result
  const slot = offer?.activity ? offer : result
  const instant = new Date(slot.date + 'T' + slot.activity?.startTime + ':00Z')
  const time = Number.isFinite(instant.getTime())
    ? new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(instant)
    : null
  let line = strings[status] ?? strings.fallback
  if (status === 'conflict' || status === 'past_time') {
    line += (locale === 'ja' ? '' : ' ') + (time ? strings.alternative : strings.other)
  }
  return !time && line.includes('{time}') ? strings.fallback : line.replace('{time}', time)
}
