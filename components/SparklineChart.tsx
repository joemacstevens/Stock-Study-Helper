
import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface SparklineChartProps {
  data: { date: string; price: number }[];
}

export const SparklineChart: React.FC<SparklineChartProps> = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="text-center text-gray-500">Price chart data unavailable.</div>;
  }
  
  const gradientId = "priceGradient";

  return (
    <div className="h-48 w-full mt-4">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.8} />
              <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Tooltip
            contentStyle={{
              backgroundColor: '#1f2937',
              border: '1px solid #374151',
              color: '#d1d5db',
              borderRadius: '0.5rem'
            }}
            labelStyle={{ color: '#9ca3af' }}
            formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
          />
          <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} />
          <YAxis domain={['dataMin', 'dataMax']} tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} />
          <Area type="monotone" dataKey="price" stroke="#22d3ee" fillOpacity={1} fill={`url(#${gradientId})`} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
