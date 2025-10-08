import React, { useState, useCallback } from 'react';
import type { BalanceSheetDataPoint } from '../types';
import { Card } from './Card';
import { analyzeBalanceSheet } from '../services/geminiService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface BalanceSheetCardProps {
  data: {
    annual: BalanceSheetDataPoint[];
    quarterly: BalanceSheetDataPoint[];
  };
}

type Period = 'Annual' | 'Quarterly';

const formatTableValue = (value: number | null): string => {
  if (value === null || typeof value === 'undefined') return 'n/a';
  if (Math.abs(value) >= 1e9) {
    return `$${(value / 1e9).toFixed(2)}B`;
  }
  if (Math.abs(value) >= 1e6) {
    return `$${(value / 1e6).toFixed(2)}M`;
  }
   if (Math.abs(value) >= 1e3) {
    return `$${(value / 1e3).toFixed(2)}K`;
  }
  return `$${value.toFixed(2)}`;
};

const formatChartValue = (value: number): string => {
  if (value === null || typeof value === 'undefined') return 'n/a';
  if (Math.abs(value) >= 1e9) {
    return `$${(value / 1e9).toFixed(1)}B`;
  }
  if (Math.abs(value) >= 1e6) {
    return `$${(value / 1e6).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1e3) {
    return `$${(value / 1e3).toFixed(1)}K`;
  }
  return `$${value.toFixed(0)}`;
};


export const BalanceSheetCard: React.FC<BalanceSheetCardProps> = ({ data }) => {
  const [period, setPeriod] = useState<Period>('Annual');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const tableData = period === 'Annual' ? data.annual : data.quarterly;
  const chartData = [...tableData].reverse();

  const handleGenerateAnalysis = useCallback(async () => {
    // Don't run if there's no data
    if (data.annual.length === 0 && data.quarterly.length === 0) {
      setAnalysisError("No balance sheet data is available to analyze.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysis(null);
    
    try {
      const summary = await analyzeBalanceSheet(data.annual, data.quarterly);
      setAnalysis(summary);
    } catch (error: any) {
      console.error("Balance sheet analysis failed:", error);
      setAnalysisError(error.message || "An unknown error occurred during analysis.");
    } finally {
      setIsAnalyzing(false);
    }
  }, [data]);


  const headers = ['Period', 'Assets', 'Liabilities', 'Equity', 'Total Debt', 'L/T Debt', 'Cash', 'Current Ratio'];

  return (
    <Card title="Balance Sheet Analysis" gridCols="grid-cols-1" footer="The balance sheet shows what a company owns (assets) and what it owes (liabilities). A healthy company typically grows its equity (assets minus liabilities) over time without taking on excessive debt.">
      <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700 mb-6">
        <h3 className="text-lg font-bold text-cyan-400 mb-2">AI-Powered Insights</h3>
        {isAnalyzing ? (
          <div className="flex items-center text-gray-400">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span>Analyzing balance sheet trends...</span>
          </div>
        ) : analysisError ? (
          <>
            <p className="text-red-400 text-sm mb-4">{analysisError}</p>
            <button
              onClick={handleGenerateAnalysis}
              className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm"
            >
              Retry Analysis
            </button>
          </>
        ) : analysis ? (
          <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">{analysis}</div>
        ) : (
          <button
            onClick={handleGenerateAnalysis}
            className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-2 px-4 rounded-lg transition-colors text-sm"
          >
            Get Balance Sheet Analysis
          </button>
        )}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Data View</h3>
        <div className="flex rounded-md bg-gray-700 p-1">
          <button
            onClick={() => setPeriod('Annual')}
            className={`px-3 py-1 text-sm font-medium rounded transition-colors ${period === 'Annual' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
            aria-pressed={period === 'Annual'}
          >
            Annual
          </button>
          <button
            onClick={() => setPeriod('Quarterly')}
            className={`px-3 py-1 text-sm font-medium rounded transition-colors ${period === 'Quarterly' ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
            aria-pressed={period === 'Quarterly'}
          >
            Quarterly
          </button>
        </div>
      </div>

      <div className="h-80 w-full mb-6">
        <ResponsiveContainer>
          <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
            <XAxis dataKey="period" tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <YAxis tickFormatter={formatChartValue} tick={{ fill: '#9ca3af', fontSize: 12 }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }}
              labelStyle={{ color: '#9ca3af' }}
              formatter={(value: number) => [formatChartValue(value), null]}
            />
            <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
            <Bar dataKey="totalAssets" fill="#06b6d4" name="Assets" />
            <Bar dataKey="totalLiabilities" fill="#f43f5e" name="Liabilities" />
            <Bar dataKey="totalEquity" fill="#34d399" name="Equity" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left text-gray-400">
          <thead className="text-xs text-gray-300 uppercase bg-gray-700/50">
            <tr>
              {headers.map((header) => (
                <th key={header} scope="col" className="px-4 py-3 whitespace-nowrap">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.map((item) => (
              <tr key={item.period} className="border-b border-gray-700 hover:bg-gray-700/50">
                <td className="px-4 py-3 font-medium text-white whitespace-nowrap">{item.period}</td>
                <td className="px-4 py-3">{formatTableValue(item.totalAssets)}</td>
                <td className="px-4 py-3">{formatTableValue(item.totalLiabilities)}</td>
                <td className="px-4 py-3">{formatTableValue(item.totalEquity)}</td>
                <td className="px-4 py-3">{formatTableValue(item.totalDebt)}</td>
                <td className="px-4 py-3">{formatTableValue(item.longTermDebt)}</td>
                <td className="px-4 py-3">{formatTableValue(item.cash)}</td>
                <td className="px-4 py-3">{item.currentRatio ? item.currentRatio.toFixed(2) : 'n/a'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};