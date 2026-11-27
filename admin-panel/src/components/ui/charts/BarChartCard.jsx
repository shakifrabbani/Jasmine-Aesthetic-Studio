import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { formatNumber } from '@/utils/format'
import { Card } from '@/components/ui/Card'
import {
  CHART_COLORS,
  CHART_GRID,
  CHART_AXIS_TEXT,
  CHART_CURSOR,
  CHART_TOOLTIP_STYLE,
} from '@/components/ui/charts/palette'

export function BarChartCard({ title, data, xKey, bars, height = 280 }) {
  return (
    <Card>
      {title && (
        <Card.Header>
          <Card.Title>{title}</Card.Title>
        </Card.Header>
      )}
      <Card.Body>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
            <XAxis dataKey={xKey} tick={{ fontSize: 12, fill: CHART_AXIS_TEXT }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 12, fill: CHART_AXIS_TEXT }} axisLine={false} tickLine={false} width={84} tickFormatter={(v) => (typeof v === 'number' ? formatNumber(v) : v)} />
            <Tooltip cursor={{ fill: CHART_CURSOR }} contentStyle={CHART_TOOLTIP_STYLE} />
            {bars.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {bars.map((bar, i) => (
              <Bar
                key={bar.key}
                dataKey={bar.key}
                name={bar.label ?? bar.key}
                fill={bar.color ?? CHART_COLORS[i % CHART_COLORS.length]}
                radius={[4, 4, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </Card.Body>
    </Card>
  )
}
