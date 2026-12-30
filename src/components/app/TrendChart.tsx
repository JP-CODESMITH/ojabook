import { naira, receivedEvents, today, type Job, type Rec } from '../../lib/store'

/* ==========================================================================
   TrendChart — a compact 7-day line graph for the Home screen.
   Cash in is a solid ochre line; profit is a dashed line that stays green
   above zero and turns clay below it (loss). Cash counts on the day it is
   received, so a debt paid later lands on the payment day, not the sale day.
   Pure inline SVG so it stays offline-friendly; a screen-reader table mirrors
   the same numbers.
   ========================================================================== */

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

const W = 340
const H = 196
const PLOT_LEFT = 46
const PLOT_RIGHT = 10
const PLOT_TOP = 14
const PLOT_BOTTOM = 160
const LABEL_Y = 184

interface Day {
  date: string
  label: string
  cashIn: number
  spent: number
  net: number
  isToday: boolean
}

interface Point {
  x: number
  y: number
  value: number
}

interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
  positive: boolean
}

function ymd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildDays(recs: Rec[], count: number, jobs: Job[] = []): Day[] {
  const buckets = new Map<string, { cashIn: number; spent: number }>()
  const bucketFor = (date: string) => {
    const b = buckets.get(date) ?? { cashIn: 0, spent: 0 }
    buckets.set(date, b)
    return b
  }

  for (const r of recs) {
    if (r.type === 'sale') {
      for (const e of receivedEvents(r)) bucketFor(e.date).cashIn += e.amount
    } else {
      bucketFor(r.date).spent += r.amount
    }
  }

  for (const j of jobs) {
    for (const p of j.payments) bucketFor(p.date).cashIn += p.amount
    for (const e of j.expenses) bucketFor(e.date).spent += e.amount
  }

  const end = new Date(today() + 'T00:00:00')
  const days: Day[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(end)
    d.setDate(end.getDate() - i)
    const date = ymd(d)
    const b = buckets.get(date) ?? { cashIn: 0, spent: 0 }
    days.push({
      date,
      label: DAY_LABELS[d.getDay()],
      cashIn: b.cashIn,
      spent: b.spent,
      net: b.cashIn - b.spent,
      isToday: i === 0,
    })
  }
  return days
}

/** A round tick spacing (1, 2, 5 x 10^n) for about `target` intervals. */
function niceStep(range: number, target = 4): number {
  const raw = range / target
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const normalised = raw / magnitude
  const nice = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 5 ? 5 : 10
  return nice * magnitude
}

/** Short naira label for an axis tick: ₦0, ₦2.5k, ₦1m. */
function compactNaira(value: number): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  const trim = (n: number) => String(Math.round(n * 10) / 10)
  if (abs >= 1_000_000) return `${sign}\u20a6${trim(abs / 1_000_000)}m`
  if (abs >= 1_000) return `${sign}\u20a6${trim(abs / 1_000)}k`
  return `${sign}\u20a6${Math.round(abs)}`
}

export default function TrendChart({ recs, jobs = [] }: { recs: Rec[]; jobs?: Job[] }) {
  const days = buildDays(recs, 7, jobs)

  const cashInTotal = days.reduce((a, d) => a + d.cashIn, 0)
  const profitTotal = days.reduce((a, d) => a + d.net, 0)
  const hasData = days.some((d) => d.cashIn > 0 || d.spent > 0)

  const margin =
    cashInTotal > 0 ? Math.round((profitTotal / cashInTotal) * 100) : 0
  const isLoss = profitTotal < 0

  const maxValue = Math.max(0, ...days.map((d) => Math.max(d.cashIn, d.net)))
  const minValue = Math.min(0, ...days.map((d) => d.net))
  const step = niceStep(Math.max(1, maxValue - minValue))
  const minTick = Math.floor(minValue / step) * step
  const maxTick = Math.max(minTick + step, Math.ceil(maxValue / step) * step)
  const tickSpan = maxTick - minTick

  const ticks: number[] = []
  for (let t = minTick; t <= maxTick + step / 2; t += step) {
    ticks.push(Number(t.toFixed(6)))
  }

  const yFor = (value: number) =>
    PLOT_TOP + ((maxTick - value) / tickSpan) * (PLOT_BOTTOM - PLOT_TOP)
  const xFor = (index: number) =>
    PLOT_LEFT +
    (index * (W - PLOT_LEFT - PLOT_RIGHT)) / Math.max(1, days.length - 1)

  const zeroY = yFor(0)
  const cashPoints: Point[] = days.map((d, i) => ({
    x: xFor(i),
    y: yFor(d.cashIn),
    value: d.cashIn,
  }))
  const profitPoints: Point[] = days.map((d, i) => ({
    x: xFor(i),
    y: yFor(d.net),
    value: d.net,
  }))

  // Split the profit line at zero crossings so each part gets its own colour.
  const segment = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    positive: boolean,
  ): Segment => ({
    x1: from.x,
    y1: from.y,
    x2: to.x,
    y2: to.y,
    positive,
  })
  const profitSegments: Segment[] = []
  for (let i = 1; i < profitPoints.length; i++) {
    const a = profitPoints[i - 1]
    const b = profitPoints[i]
    if (a.value >= 0 && b.value >= 0) {
      profitSegments.push(segment(a, b, true))
    } else if (a.value <= 0 && b.value <= 0) {
      profitSegments.push(segment(a, b, false))
    } else {
      const t = a.value / (a.value - b.value)
      const cross = { x: a.x + (b.x - a.x) * t, y: zeroY }
      if (a.value > 0) {
        profitSegments.push(segment(a, cross, true))
        profitSegments.push(segment(cross, b, false))
      } else {
        profitSegments.push(segment(a, cross, false))
        profitSegments.push(segment(cross, b, true))
      }
    }
  }

  return (
    <div className="card">
      <span className="card-title">Last 7 days</span>

      {hasData ? (
        <>
          <div className="trend">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={`Line graph of cash received and profit or loss for each of the last 7 days. Cash in over the week ${naira(cashInTotal)}, ${isLoss ? 'loss' : 'profit'} ${naira(Math.abs(profitTotal))}.`}
            >
              {ticks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={PLOT_LEFT}
                    y1={yFor(tick)}
                    x2={W - PLOT_RIGHT}
                    y2={yFor(tick)}
                    className={tick === 0 ? 'trend-zero' : 'trend-grid'}
                  />
                  <text
                    x={PLOT_LEFT - 8}
                    y={yFor(tick)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="trend-axis"
                  >
                    {compactNaira(tick)}
                  </text>
                </g>
              ))}

              {days.map((d, i) => (
                <text
                  key={d.date}
                  x={xFor(i)}
                  y={LABEL_Y}
                  textAnchor="middle"
                  className={d.isToday ? 'trend-day is-today' : 'trend-day'}
                >
                  {d.label}
                </text>
              ))}

              <circle
                cx={cashPoints[cashPoints.length - 1].x}
                cy={cashPoints[cashPoints.length - 1].y}
                r={7}
                className="trend-halo"
              />
              <circle
                cx={profitPoints[profitPoints.length - 1].x}
                cy={profitPoints[profitPoints.length - 1].y}
                r={7}
                className="trend-halo"
              />

              {cashPoints.slice(1).map((point, i) => (
                <line
                  key={`cash-${days[i + 1].date}`}
                  x1={cashPoints[i].x}
                  y1={cashPoints[i].y}
                  x2={point.x}
                  y2={point.y}
                  className="trend-line-cash"
                />
              ))}
              {profitSegments.map((segment, i) => (
                <line
                  key={`profit-${i}`}
                  x1={segment.x1}
                  y1={segment.y1}
                  x2={segment.x2}
                  y2={segment.y2}
                  className={
                    segment.positive ? 'trend-line-profit' : 'trend-line-loss'
                  }
                />
              ))}

              {cashPoints.map((point, i) => (
                <circle
                  key={`cash-dot-${days[i].date}`}
                  cx={point.x}
                  cy={point.y}
                  r={3.2}
                  className="trend-dot-cash"
                />
              ))}
              {profitPoints.map((point, i) => (
                <circle
                  key={`profit-dot-${days[i].date}`}
                  cx={point.x}
                  cy={point.y}
                  r={3.2}
                  className={
                    point.value < 0 ? 'trend-dot-loss' : 'trend-dot-profit'
                  }
                />
              ))}
            </svg>
          </div>

          <div className="trend-legend">
            <span>
              <i className="trend-cash" /> Cash in
            </span>
            <span>
              <i className="trend-profit" /> Profit
            </span>
            <span>
              <i className="trend-loss" /> Loss
            </span>
          </div>

          <div className="trend-caption">
            <span>
              Cash in this week <b>{naira(cashInTotal)}</b>
            </span>
            <span>
              {isLoss ? 'Loss' : 'Profit'}{' '}
              <b className={isLoss ? 'neg' : 'pos'}>
                {naira(Math.abs(profitTotal))}
              </b>
            </span>
            <span>
              {isLoss ? 'Loss' : 'Profit'} margin{' '}
              <b className={isLoss ? 'neg' : 'pos'}>{Math.abs(margin)}%</b>
            </span>
          </div>

          <table className="sr-only">
            <caption>
              Cash received and profit or loss for the last 7 days
            </caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Cash in</th>
                <th>Profit or loss</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.date}>
                  <th scope="row">{d.date}</th>
                  <td>{naira(d.cashIn)}</td>
                  <td>
                    {d.net < 0 ? 'loss ' : 'profit '}
                    {naira(Math.abs(d.net))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <div className="empty">No cash in or expenses in the last 7 days.</div>
      )}
    </div>
  )
}
