import { StyleSheet, Text, View } from 'react-native'
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg'
import { naira, receivedEvents, today, type Rec } from '../lib/ledger'
import { colors, type } from '../theme'
import Card from './Card'

/* ==========================================================================
   TrendChart - a compact 7-day bar chart for the Home screen.
   Cash in is drawn as a pale bar; profit (or loss) sits beside it from the
   same zero line, green above it and clay below. Cash counts on the day it
   was received. Geometry matches the web component's inline SVG.
   ========================================================================== */

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const

const W = 340
const PLOT_TOP = 16
const PLOT_BOTTOM = 176
const LABEL_Y = 195
const PAD_X = 2

interface Day {
  date: string
  label: string
  cashIn: number
  spent: number
  net: number
  isToday: boolean
}

function ymd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildDays(recs: Rec[], count: number): Day[] {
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

export default function TrendChart({ recs }: { recs: Rec[] }) {
  const days = buildDays(recs, 7)

  const cashInTotal = days.reduce((a, d) => a + d.cashIn, 0)
  const profitTotal = days.reduce((a, d) => a + d.net, 0)
  const hasData = days.some((d) => d.cashIn > 0 || d.spent > 0)

  const margin =
    cashInTotal > 0 ? Math.round((profitTotal / cashInTotal) * 100) : 0
  const isLoss = profitTotal < 0

  const maxUp = Math.max(
    1,
    ...days.map((d) => Math.max(d.cashIn, Math.max(d.net, 0))),
  )
  const maxDown = Math.max(0, ...days.map((d) => Math.max(-d.net, 0)))
  const scale = (PLOT_BOTTOM - PLOT_TOP) / (maxUp + maxDown)
  const zeroY = PLOT_TOP + maxUp * scale

  const colW = (W - PAD_X * 2) / days.length
  const barW = Math.min(colW * 0.3, 16)

  return (
    <Card title="Last 7 days">
      {hasData ? (
        <>
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Bar chart of cash received and profit or loss for each of the last 7 days. Cash in over the week ${naira(cashInTotal)}, ${isLoss ? 'loss' : 'profit'} ${naira(Math.abs(profitTotal))}.`}
          >
            <Svg width="100%" height={210} viewBox={`0 0 ${W} 210`}>
              {days.map((d, i) => {
                const centre = PAD_X + (i + 0.5) * colW
                const cashH = d.cashIn * scale
                const netH = Math.abs(d.net) * scale
                const cashX = centre - barW - 1
                const netX = centre + 1
                return (
                  <G key={d.date}>
                    {d.isToday && (
                      <Rect
                        x={centre - colW / 2 + 2}
                        y={PLOT_TOP - 6}
                        width={colW - 4}
                        height={PLOT_BOTTOM - PLOT_TOP + 12}
                        rx={6}
                        fill={colors.paperSunken}
                        opacity={0.6}
                      />
                    )}
                    <Rect
                      x={cashX}
                      y={zeroY - cashH}
                      width={barW}
                      height={Math.max(cashH, d.cashIn > 0 ? 2 : 0)}
                      rx={3}
                      fill={colors.brand}
                      fillOpacity={0.24}
                    />
                    <Rect
                      x={netX}
                      y={d.net >= 0 ? zeroY - netH : zeroY}
                      width={barW}
                      height={Math.max(netH, d.net !== 0 ? 2 : 0)}
                      rx={3}
                      fill={d.net >= 0 ? colors.brand : colors.clay}
                    />
                  </G>
                )
              })}
              <Line
                x1={0}
                y1={zeroY}
                x2={W}
                y2={zeroY}
                stroke={colors.line}
                strokeWidth={1}
              />
              {days.map((d, i) => {
                const centre = PAD_X + (i + 0.5) * colW
                return (
                  <SvgText
                    key={d.date}
                    x={centre}
                    y={LABEL_Y}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={d.isToday ? '700' : '400'}
                    fill={d.isToday ? colors.ink : colors.inkFaint}
                  >
                    {d.label}
                  </SvgText>
                )
              })}
            </Svg>
          </View>

          <View style={styles.legend}>
            <LegendItem color={colors.brand} opacity={0.24} label="Cash in" />
            <LegendItem color={colors.brand} label="Profit" />
            <LegendItem color={colors.clay} label="Loss" />
          </View>

          <View style={styles.captions}>
            <Text style={styles.caption}>
              Cash in this week <Text style={styles.captionStrong}>{naira(cashInTotal)}</Text>
            </Text>
            <Text style={styles.caption}>
              {isLoss ? 'Loss' : 'Profit'}{' '}
              <Text style={[styles.captionStrong, isLoss ? styles.neg : styles.pos]}>
                {naira(Math.abs(profitTotal))}
              </Text>
            </Text>
            <Text style={styles.caption}>
              {isLoss ? 'Loss' : 'Profit'} margin{' '}
              <Text style={[styles.captionStrong, isLoss ? styles.neg : styles.pos]}>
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
  opacity = 1,
  label,
}: {
  color: string
  opacity?: number
  label: string
}) {
  return (
    <View style={styles.legendItem}>
      <View
        style={[styles.swatch, { backgroundColor: color, opacity }]}
      />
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
  swatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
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
