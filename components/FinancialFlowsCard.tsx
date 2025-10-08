import React, { useState, useMemo } from 'react';
import type { RevenueStream, CashFlowSummary } from '../types';
import { Card } from './Card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface FinancialFlowsCardProps {
  data: {
    revenueStreams: RevenueStream[];
    cashFlows: CashFlowSummary[];
  };
}

type View = 'revenue' | 'cashflow';

const formatChartValue = (value: number): string => {
  if (value === null || typeof value === 'undefined') return 'n/a';
  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (absValue >= 1e9) {
    return `${sign}$${(absValue / 1e9).toFixed(1)}B`;
  }
  if (absValue >= 1e6) {
    return `${sign}$${(absValue / 1e6).toFixed(1)}M`;
  }
  if (absValue >= 1e3) {
    return `${sign}$${(absValue / 1e3).toFixed(1)}K`;
  }
  return `${sign}$${value.toFixed(0)}`;
};

const SEGMENT_COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#00C49F', '#FFBB28', '#0088FE'];

const RevenueChart: React.FC<{ data: RevenueStream[] }> = ({ data }) => {
    const segments = useMemo(() => {
        if (data.length === 0) return [];
        return Object.keys(data[0]).filter(key => key !== 'year');
    }, [data]);

    if (data.length === 0) {
        return <p className="text-center text-gray-500 py-10">Revenue segmentation data is not available for this stock.</p>;
    }

    return (
        <div className="h-80 w-full">
            <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
                    <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                    <YAxis tickFormatter={formatChartValue} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                    <Tooltip
                        contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }}
                        labelStyle={{ color: '#9ca3af' }}
                        formatter={(value: number, name: string) => [formatChartValue(value), name]}
                    />
                    <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
                    {segments.map((segment, index) => (
                        <Bar key={segment} dataKey={segment} stackId="a" name={segment} fill={SEGMENT_COLORS[index % SEGMENT_COLORS.length]} />
                    ))}
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

const CashFlowChart: React.FC<{ data: CashFlowSummary[] }> = ({ data }) => {
     if (data.length === 0) {
        return <p className="text-center text-gray-500 py-10">Cash flow data is not available for this stock.</p>;
    }

    return (
         <div className="h-80 w-full">
            <ResponsiveContainer>
                <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
                    <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                    <YAxis tickFormatter={formatChartValue} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                    <Tooltip
                        contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }}
                        labelStyle={{ color: '#9ca3af' }}
                        formatter={(value: number, name: string) => [formatChartValue(value), name.charAt(0).toUpperCase() + name.slice(1)]}
                    />
                    <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
                    <Bar dataKey="operating" fill="#34d399" name="Operations" />
                    <Bar dataKey="investing" fill="#f43f5e" name="Investing" />
                    <Bar dataKey="financing" fill="#60a5fa" name="Financing" />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};


export const FinancialFlowsCard: React.FC<FinancialFlowsCardProps> = ({ data }) => {
  const [activeView, setActiveView] = useState<View>('revenue');

  return (
    <Card title="How They Make & Spend Money" gridCols="grid-cols-1" footer="Diversified revenue streams can provide stability, while positive cash flow from operations is a key sign of a healthy, self-sustaining business.">
        <div className="flex items-center justify-between mb-4">
            <div className="flex rounded-md bg-gray-700 p-1">
                <button
                    onClick={() => setActiveView('revenue')}
                    className={`px-3 py-1 text-sm font-medium rounded transition-colors ${activeView === 'revenue' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
                    aria-pressed={activeView === 'revenue'}
                >
                    Revenue Streams
                </button>
                <button
                    onClick={() => setActiveView('cashflow')}
                    className={`px-3 py-1 text-sm font-medium rounded transition-colors ${activeView === 'cashflow' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
                    aria-pressed={activeView === 'cashflow'}
                >
                    Cash Flow
                </button>
            </div>
        </div>

        {activeView === 'revenue' && <RevenueChart data={data.revenueStreams} />}
        {activeView === 'cashflow' && <CashFlowChart data={data.cashFlows} />}
    </Card>
  );
};