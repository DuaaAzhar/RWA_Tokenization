import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';

// Generate sample portfolio data
const generatePerformanceData = (days = 30) => {
  const data = [];
  let value = 10000;
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);

    // Random daily change between -3% and +5%
    const change = (Math.random() * 8 - 3) / 100;
    value = value * (1 + change);

    data.push({
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      value: Math.round(value * 100) / 100,
      change: (change * 100).toFixed(2),
    });
  }

  return data;
};

const timeRanges = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '1Y', days: 365 },
];

const COLORS = ['#0ea5e9', '#d946ef', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export function PerformanceChart({ data }) {
  const [selectedRange, setSelectedRange] = useState('30D');
  const { theme } = useTheme();

  const isDark = theme === 'dark';
  const chartData = data || generatePerformanceData(
    timeRanges.find(r => r.label === selectedRange)?.days || 30
  );

  const startValue = chartData[0]?.value || 0;
  const endValue = chartData[chartData.length - 1]?.value || 0;
  const percentageChange = startValue > 0
    ? (((endValue - startValue) / startValue) * 100).toFixed(2)
    : 0;
  const isPositive = percentageChange >= 0;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className={`px-4 py-3 rounded-xl shadow-lg border ${
          isDark
            ? 'bg-dark-800 border-dark-700'
            : 'bg-white border-gray-200'
        }`}>
          <p className={`text-sm ${isDark ? 'text-dark-400' : 'text-gray-500'}`}>{label}</p>
          <p className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
            ${payload[0].value.toLocaleString()}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-lg font-semibold dark:text-white text-gray-900">Portfolio Performance</h3>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold dark:text-white text-gray-900">
              ${endValue.toLocaleString()}
            </span>
            <span className={`text-sm font-medium ${
              isPositive ? 'text-green-500' : 'text-red-500'
            }`}>
              {isPositive ? '+' : ''}{percentageChange}%
            </span>
          </div>
        </div>

        <div className="flex gap-1 p-1 rounded-lg dark:bg-dark-800 bg-gray-100">
          {timeRanges.map((range) => (
            <button
              key={range.label}
              onClick={() => setSelectedRange(range.label)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                selectedRange === range.label
                  ? 'bg-primary-500 text-white'
                  : 'dark:text-dark-400 text-gray-600 dark:hover:text-white hover:text-gray-900'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-64 -ml-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor={isPositive ? '#10b981' : '#ef4444'}
                  stopOpacity={0.3}
                />
                <stop
                  offset="95%"
                  stopColor={isPositive ? '#10b981' : '#ef4444'}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={isDark ? '#1e293b' : '#e2e8f0'}
              vertical={false}
            />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={{ fill: isDark ? '#64748b' : '#94a3b8', fontSize: 12 }}
              dy={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: isDark ? '#64748b' : '#94a3b8', fontSize: 12 }}
              tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
              width={50}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={isPositive ? '#10b981' : '#ef4444'}
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorValue)"
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function AllocationChart({ holdings = [] }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Sample data if no holdings
  const data = holdings.length > 0
    ? holdings.map((h, i) => ({
        name: h.name || `Asset ${i + 1}`,
        value: parseFloat(h.value) || 0,
        color: COLORS[i % COLORS.length],
      }))
    : [
        { name: 'Real Estate', value: 45, color: COLORS[0] },
        { name: 'Commodities', value: 25, color: COLORS[1] },
        { name: 'Art & Collectibles', value: 15, color: COLORS[2] },
        { name: 'Other', value: 15, color: COLORS[3] },
      ];

  const total = data.reduce((sum, item) => sum + item.value, 0);

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      const percentage = ((item.value / total) * 100).toFixed(1);
      return (
        <div className={`px-4 py-3 rounded-xl shadow-lg border ${
          isDark
            ? 'bg-dark-800 border-dark-700'
            : 'bg-white border-gray-200'
        }`}>
          <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {item.name}
          </p>
          <p className={`text-sm ${isDark ? 'text-dark-400' : 'text-gray-500'}`}>
            {percentage}%
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card">
      <h3 className="text-lg font-semibold mb-6 dark:text-white text-gray-900">Asset Allocation</h3>

      <div className="flex flex-col md:flex-row items-center gap-6">
        <div className="w-48 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                animationBegin={0}
                animationDuration={1500}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex-1 space-y-3">
          {data.map((item, index) => {
            const percentage = ((item.value / total) * 100).toFixed(1);
            return (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm dark:text-dark-300 text-gray-600">{item.name}</span>
                </div>
                <span className="text-sm font-medium dark:text-white text-gray-900">{percentage}%</span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default PerformanceChart;
