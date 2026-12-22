/** 產生每天重複的行事曆提醒(.ics),手機和電腦的行事曆都能匯入 */
export function reminderIcs(time: string, now: Date = new Date()): string {
  const [h, m] = time.split(':')
  const p = (n: number) => String(n).padStart(2, '0')
  const day = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DevTOEIC//ZH-TW', 'BEGIN:VEVENT', 'UID:daily-reminder@devtoeic', `DTSTAMP:${stamp}`,
    `DTSTART:${day}T${h}${m}00`, 'DURATION:PT20M', 'RRULE:FREQ=DAILY', 'SUMMARY:練英文', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:練英文', 'TRIGGER:PT0M',
    'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}
