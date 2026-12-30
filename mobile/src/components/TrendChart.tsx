import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg'
import { naira, receivedEvents, today, type Job, type Rec } from '../lib/ledger'
import { colors, type } from '../theme'
import Card from './Card'

/* ==========================================================================
   TrendChart - a compact 7-day line graph for the Home screen.
   Cash in is a solid ochre line; profit is a dashed line that stays green
   above zero and turns clay below it (loss). Cash counts on the day it was
   received. Geometry matches the web component's inline SVG.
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

  const lastIndex = days.length - 1

  return (
    <Card title="Last 7 days">
      {hasData ? (
        <>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Line graph of cash received and profit or loss for each of the last 7 days. Cash in over the week ${naira(cashInTotal)}, ${isLoss ? 'loss' : 'profit'} ${naira(Math.abs(profitTotal))}.`}
          >
            <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
              {ticks.map((tick) => (
                <Line
                  key={tick}
                  x1={PLOT_LEFT}
                  y1={yFor(tick)}
                  x2={W - PLOT_RIGHT}
                  y2={yFor(tick)}
                  stroke={tick === 0 ? colors.lineStrong : colors.line}
                  strokeWidth={tick === 0 ? 1.2 : 1}
                  strokeDasharray={tick === 0 ? undefined : [2, 3]}
                  opacity={tick === 0 ? 1 : 0.7}
                />
              ))}
              {ticks.map((tick) => (
                <SvgText
                  key={`label-${tick}`}
                  x={PLOT_LEFT - 8}
                  y={yFor(tick) + 3}
                  textAnchor="end"
                  fontSize={10}
                  fill={colors.inkFaint}
                >
                  {compactNaira(tick)}
                </SvgText>
              ))}

              {days.map((d, i) => (
                <SvgText
                  key={d.date}
                  x={xFor(i)}
                  y={LABEL_Y}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={d.isToday ? '700' : '400'}
                  fill={d.isToday ? colors.ink : colors.inkFaint}
                >
                  {d.label}
                </SvgText>
              ))}

              <Circle
                cx={cashPoints[lastIndex].x}
                cy={cashPoints[lastIndex].y}
                r={7}
                fill={colors.paperSunken}
                opacity={0.8}
              />
              <Circle
                cx={profitPoints[lastIndex].x}
                cy={profitPoints[lastIndex].y}
                r={7}
                fill={colors.paperSunken}
                opacity={0.8}
              />

              {cashPoints.slice(1).map((point, i) => (
                <Line
                  key={`cash-${days[i + 1].date}`}
                  x1={cashPoints[i].x}
                  y1={cashPoints[i].y}
                  x2={point.x}
                  y2={point.y}
                  stroke={colors.ochre}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              ))}
              {profitSegments.map((seg, i) => (
                <Line
                  key={`profit-${i}`}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={seg.positive ? colors.brand : colors.clay}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeDasharray={[5, 3]}
                />
              ))}

              {cashPoints.map((point, i) => (
                <Circle
                  key={`cash-dot-${days[i].date}`}
                  cx={point.x}
                  cy={point.y}
                  r={3.2}
                  fill={colors.ochre}
                  stroke={colors.paperRaised}
                  strokeWidth={1.2}
                />
              ))}
              {profitPoints.map((point, i) => (
                <Circle
                  key={`profit-dot-${days[i].date}`}
                  cx={point.x}
                  cy={point.y}
                  r={3.2}
                  fill={point.value < 0 ? colors.clay : colors.brand}
                  stroke={colors.paperRaised}
                  strokeWidth={1.2}
                />
              ))}
            </Svg>
          </View>

          <View style={styles.legend}>
            <LegendItem color={colors.ochre} label="Cash in" />
            <LegendItem color={colors.brand} label="Profit" dashed />
            <LegendItem color={colors.clay} label="Loss" dashed />
          </View>

          <View style={styles.captions}>
            <Text style={styles.caption}>
              Cash in this week{' '}
              <Text style={styles.captionStrong}>{naira(cashInTotal)}</Text>
            </Text>
            <Text style={styles.caption}>
              {isLoss ? 'Loss' : 'Profit'}{' '}
              <Text
                style={[styles.captionStrong, isLoss ? styles.neg : styles.pos]}
              >
                {naira(Math.abs(profitTotal))}
              </Text>
            </Text>
            <Text style={styles.caption}>
              {isLoss ? 'Loss' : 'Profit'} margin{' '}
              <Text
                style={[styles.captionStrong, isLoss ? styles.neg : styles.pos]}
              >
                {Math.abs(margin)}%
              </Text>
            </Text>
          </View>
        </>
      ) : (
        <Text style={styles.empty}>
          No cash in or expenses in the last 7 days.
        </Text>
      )}
    </Card>
  )
}

function LegendItem({
  color,
  label,
  dashed = false,
}: {
  color: string
  label: string
  dashed?: boolean
}) {
  return (
    <View style={styles.legendItem}>
      {dashed ? (
        <View style={styles.dashes}>
          <View style={[styles.dash, { backgroundColor: color }]} />
          <View style={[styles.dash, { backgroundColor: color }]} />
          <View style={[styles.dash, { backgroundColor: color }]} />
        </View>
      ) : (
        <View style={[styles.solidSwatch, { backgroundColor: color }]} />
      )}
      <Text style={styles.legendText}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    columnGap: 16,
    marginTop: 12,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  solidSwatch: {
    width: 16,
    height: 3,
    borderRadius: 2,
  },
  dashes: {
    flexDirection: 'row',
    gap: 2,
    width: 16,
  },
  dash: {
    width: 4,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    fontSize: type.small,
    color: colors.inkSoft,
  },
  captions: {
    gap: 2,
  },
  caption: {
    fontSize: type.label,
    color: colors.inkSoft,
  },
  captionStrong: {
    color: colors.ink,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pos: {
    color: colors.brand,
  },
  neg: {
    color: colors.clay,
  },
  empty: {
    color: colors.inkSoft,
    textAlign: 'center',
    paddingVertical: 22,
    fontSize: type.label,
  },
})
