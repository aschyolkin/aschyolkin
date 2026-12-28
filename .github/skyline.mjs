// Feed the GitHub GraphQL response on stdin. No project names or private tokens are needed.
import { readFileSync, writeFileSync } from 'node:fs'

const result = JSON.parse(readFileSync(0, 'utf8'))
const collection = result.data?.user?.contributionsCollection
const calendar = collection?.contributionCalendar
if (collection?.restrictedContributionsCount !== 0) throw new Error("Cannot verify public-only activity")
if (result.errors?.length || !calendar) throw new Error('Missing GitHub contribution calendar')
const days = calendar.weeks.flatMap(week => week.contributionDays)
const valid = days.every(({ date, contributionCount: count }, i) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isSafeInteger(count) && count >= 0 &&
  (i === 0 || date > days[i - 1].date))
const total = days.reduce((sum, day) => sum + day.contributionCount, 0)
if (!valid || days.length < 365 || total !== calendar.totalContributions)
  throw new Error('Incomplete GitHub contribution calendar')

const active = days.filter(day => day.contributionCount)
const recent = active.slice(-12)
const peak = Math.max(12, ...recent.map(day => day.contributionCount))
const step = Math.min(115, 792 / Math.max(1, recent.length))
const floorHeight = 132 / peak
const towers = recent.map(({ date, contributionCount: n }, i) => ({
  date, n,
  x: Math.round(424 + (i - (recent.length - 1) / 2) * step),
  y: 193 - Math.round(n * floorHeight) - 6 * (i % 3),
  w: 48 + (i % 2) * 6
}))

const svg = []
const add = line => svg.push(line)
const rect = (x, y, w, h, color, extra = '') =>
  add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${extra}/>`)
const label = (x, y, size, color, text, anchor = 'middle') =>
  add(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}">${text}</text>`)
const ink = '#2b1d49'
const gold = '#fff5b9'
const plural = (n, one, few, many) =>
  n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : [2,3,4].includes(n % 10) ? few : many
const summary = `${total} ${plural(total,'вклад','вклада','вкладов')} за год`
const period = recent.length < active.length ? 'Последние 12 активных дней' :
  `${active.length} ${plural(active.length, 'активный день', 'активных дня', 'активных дней')}`

add(`<svg xmlns="http://www.w3.org/2000/svg" width="848" height="310" viewBox="0 0 848 310" role="img" aria-labelledby="title description" font-family="monospace">
<title id="title">Infrastructure Skyline · ${summary}</title>
<desc id="description">${period}. Один этаж за каждый вклад. ${recent.map(d => d.date + ' - ' + d.contributionCount).join(', ')}</desc>
<defs>
  <linearGradient id="sky" x2="0" y2="100%">
    <stop stop-color="#2b1d49"/><stop offset=".52" stop-color="#825bac"/><stop offset="1" stop-color="#ffb49a"/>
  </linearGradient>
  <pattern id="windows" width="36" height="11" patternUnits="userSpaceOnUse">
    <rect width="36" height="8" fill="#25183f"/>
    <rect x="3" y="2" width="21" height="3" fill="#c6a9ff"/>
    <rect x="28" y="2" width="4" height="3" fill="#83e9da"/>
  </pattern>
</defs>
<style>
@media (prefers-reduced-motion:no-preference) {
  .link { animation: transmit 2.6s linear infinite }
  .light { animation: blink 2s steps(2) infinite alternate }
  @keyframes transmit { to { stroke-dashoffset:-110 } }
  @keyframes blink { to { fill:#ff809c } }
}
</style>`)
rect(0,0,848,238,'url(#sky)')
for (let i=1; i<80; i++) {
  const x = (163*i + 21*i*i) % 848, y = 8 + (91*i + 33*i*i) % 151
  if (i%9 === 0) add(`<path d="M${x-2} ${y}h5m-2.5 -2.5v5" stroke="${gold}"/>`)
  else rect(x,y,i%4?1:2,i%4?1:2,i%3?'#b9a2e4':gold)
}
add('<circle cx="678" cy="89" r="47" fill="#ffebaa"/>')
for (let y=94; y<136; y+=5) rect(630,y,96,1,'#945fa5')
for (let i=0;i<55;i++) {
  const height = 26 + (i*171)%54
  rect(i*16,237-height,14+i%17,height,'#684581')
  rect(i*16+3,229-height,5,10,'#684581')
}

// Draw the cables behind the buildings. Dash offset moves the packets along each curve.
towers.slice(1).forEach((right,i) => {
  const left = towers[i]
  const d = `M${left.x} ${left.y+16} Q${(left.x+right.x)/2} ${Math.max(left.y,right.y)+42} ${right.x} ${right.y+16}`
  add(`<path d="${d}" stroke="#44306e" stroke-width="2" fill="none"/>
<path d="${d}" class="link" pathLength="100" stroke="${gold}" stroke-width="4" stroke-dasharray="7 103" style="animation-delay:-${i*.25}s" fill="none"/>`)
})
for (const [i,{x,y,w,n}] of towers.entries()) {
  const l = x-w/2
  rect(l+10,y-7,w-22,10,ink)
  rect(l+14,y-20,2,18,ink)
  rect(l+13,y-21,4,4,gold,` class="light" style="animation-delay:-${i*.25}s"`)
  rect(l,y,w,237-y,'#241841')
  rect(l+2,y+2,w-5,235-y,'#493073')
  rect(l+w-11,y+2,9,235-y,'#321f58')
  rect(l+2,y+2,w-5,3,'#bd99fe')
  add(`<g transform="translate(${l+5} 230) scale(${(w-19)/36} ${floorHeight/11})">`)
  rect(0,-11*n,36,11*n,'url(#windows)')
  add('</g>')
  label(x+7,y-12,16,gold,n)
}
rect(0,237,848,73,'#211634')
rect(0,238,848,2,'#b496f4')
for (const {x,date} of towers) label(x,261,13,'#e5dafc',date.slice(8)+'.'+date.slice(5,7))
label(25,292,15,gold,'Infrastructure Skyline','start')
label(365,292,13,'#dec8ff','1 этаж = 1 вклад')
label(823,292,14,'#e5dafc',summary+' · '+period,'end')
add('</svg>')
writeFileSync('skyline.svg',svg.join('\n')+'\n')
