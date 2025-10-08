import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { GrowthTrends } from '../types';
import { Card } from './Card';
import { Metric } from './Metric';
import { generateGrowthNarrative } from '../services/geminiService';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface GrowthTrendsCardProps {
  data: GrowthTrends;
}

const formatChartValue = (value: number): string => {
  if (value === null || typeof value === 'undefined') return 'n/a';
  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (absValue >= 1e9) {
    return `${sign}${(absValue / 1e9).toFixed(1)}B`;
  }
  if (absValue >= 1e6) {
    return `${sign}${(absValue / 1e6).toFixed(1)}M`;
  }
  return value.toLocaleString();
};

export const GrowthTrendsCard: React.FC<GrowthTrendsCardProps> = ({ data }) => {
  const [scale, setScale] = useState<'linear' | 'log'>('linear');
  const [narrative, setNarrative] = useState<string | null>(null);
  const [isNarrativeLoading, setIsNarrativeLoading] = useState<boolean>(true);
  const [narrativeError, setNarrativeError] = useState<string | null>(null);

  const handleGenerateNarrative = useCallback(async () => {
    if (!data || data.availableYears < 2) {
      setIsNarrativeLoading(false);
      return;
    }
    setIsNarrativeLoading(true);
    setNarrativeError(null);
    try {
      const result = await generateGrowthNarrative(data);
      setNarrative(result);
    } catch (err: any) {
      setNarrativeError(err.message || "Failed to generate summary.");
    } finally {
      setIsNarrativeLoading(false);
    }
  }, [data]);
  
  useEffect(() => {
    handleGenerateNarrative();
  }, [handleGenerateNarrative]);

  const chartData = useMemo(() => {
    return data.years.map((year, index) => ({
      year,
      revenue: data.revenue[index],
      eps: data.eps[index],
    }));
  }, [data.years, data.revenue, data.eps]);

  const hasNegativeEps = data.eps.some(e => e < 0);
  const logScaleDisabled = scale === 'log' && hasNegativeEps;

  if (data.availableYears < 2) {
    return (
      <Card title="10-Year Growth Trends" gridCols="grid-cols-1">
        <p className="text-gray-500">Not enough historical data available to display trends.</p>
      </Card>
    );
  }

  const source = data.sources?.[0];
  const footerContent = source ? (
    <span className="not-italic">
      Source: <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">{source.provider}</a> | {data.periodLabel} | Fetched: {new Date(source.fetchedAt).toLocaleString()}
    </span>
  ) : (
    data.periodLabel
  );

  return (
    <Card title="10-Year Growth Trends" gridCols="grid-cols-1" footer={footerContent}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6 border-b border-gray-700 pb-6">
        <Metric label="Revenue CAGR (5Y)" value={data.revenueCagr5y} unit="%" />
        <Metric label="Revenue CAGR (10Y)" value={data.revenueCagr10y} unit="%" />
        <Metric label="EPS CAGR (5Y)" value={data.epsCagr5y} unit="%" />
        <Metric label="EPS CAGR (10Y)" value={data.epsCagr10y} unit="%" />
        {data.cagrNotes.length > 0 && (
          <p className="col-span-full text-xs text-yellow-400 italic mt-2">{data.cagrNotes.join(' ')}</p>
        )}
      </div>

       <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700 mb-6">
        <h3 className="text-lg font-bold text-cyan-400 mb-2">AI-Powered Summary</h3>
        {isNarrativeLoading ? (
            <div className="flex items-center text-gray-400">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <span>Generating trend summary...</span>
            </div>
        ) : narrativeError ? (
            <p className="text-red-400 text-sm">{narrativeError}</p>
        ) : (
            <p className="text-gray-300 text-sm leading-relaxed">{narrative}</p>
        )}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Revenue vs. EPS Trend</h3>
        <div className="flex rounded-md bg-gray-700 p-1">
          <button
            onClick={() => setScale('linear')}
            className={`px-3 py-1 text-sm font-medium rounded transition-colors ${scale === 'linear' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
          >
            Linear
          </button>
          <button
            onClick={() => setScale('log')}
            disabled={hasNegativeEps}
            className={`px-3 py-1 text-sm font-medium rounded transition-colors ${scale === 'log' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'} disabled:opacity-50 disabled:cursor-not-allowed`}
            title={hasNegativeEps ? "Log scale disabled for negative EPS values" : ""}
          >
            Log
          </button>
        </div>
      </div>
      
      {logScaleDisabled && <p className="text-xs text-yellow-400 text-center mb-2">Log scale is not applicable to the EPS trend due to non-positive values.</p>}

      <div className="h-96 w-full">
        <ResponsiveContainer>
          <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
            <XAxis dataKey="year" tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <YAxis yAxisId="left" scale={scale} domain={['auto', 'auto']} tickFormatter={formatChartValue} tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <YAxis yAxisId="right" orientation="right" scale={logScaleDisabled ? 'linear' : scale} domain={['auto', 'auto']} tickFormatter={(val) => val.toFixed(2)} tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }}
              labelStyle={{ color: '#9ca3af' }}
              formatter={(value: number, name: string) => [name === 'Revenue' ? formatChartValue(value) : `$${value.toFixed(2)}`, name]}
            />
            <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
            <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#22d3ee" />
            <Line yAxisId="right" type="monotone" dataKey="eps" name="EPS" stroke="#67e8f9" strokeWidth={2} dot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};