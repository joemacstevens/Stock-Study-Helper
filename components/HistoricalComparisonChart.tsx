import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchHistoricalData } from '../services/fmpService';
import type { FmpHistoricalPrice } from '../types';

interface ChartDataPoint {
  date: string;
  [key: string]: number | string;
}

interface HistoricalComparisonChartProps {
  ticker1: string;
  ticker2: string;
}

type TimeFrame = '1Y' | '3Y' | '5Y' | 'MAX';

const timeFrames: TimeFrame[] = ['1Y', '3Y', '5Y', 'MAX'];

const getDateFromTimeFrame = (timeFrame: TimeFrame): string => {
  const now = new Date();
  switch (timeFrame) {
    case '1Y':
      now.setFullYear(now.getFullYear() - 1);
      break;
    case '3Y':
      now.setFullYear(now.getFullYear() - 3);
      break;
    case '5Y':
      now.setFullYear(now.getFullYear() - 5);
      break;
    case 'MAX':
      now.setFullYear(now.getFullYear() - 40); // FMP historical limit
      break;
  }
  return now.toISOString().split('T')[0];
};

export const HistoricalComparisonChart: React.FC<HistoricalComparisonChartProps> = ({ ticker1, ticker2 }) => {
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeFrame, setTimeFrame] = useState<TimeFrame>('1Y');

  const processAndCombineData = useCallback((
    data1: FmpHistoricalPrice[],
    data2: FmpHistoricalPrice[],
    t1: string,
    t2: string
  ) => {
    const dataMap = new Map<string, { [key: string]: number }>();

    data1.forEach(item => {
      dataMap.set(item.date, { [t1]: item.close });
    });

    data2.forEach(item => {
      if (dataMap.has(item.date)) {
        dataMap.get(item.date)![t2] = item.close;
      } else {
        dataMap.set(item.date, { [t2]: item.close });
      }
    });

    const sortedDates = Array.from(dataMap.keys()).sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    
    // Find the first date where both tickers have data
    let firstCommonDate: string | null = null;
    for (const date of sortedDates) {
        const values = dataMap.get(date);
        if(values && values[t1] != null && values[t2] != null) {
            firstCommonDate = date;
            break;
        }
    }
    
    if(!firstCommonDate) {
        setError("Could not find overlapping historical data for the selected tickers.");
        return [];
    }
    
    const basePrice1 = dataMap.get(firstCommonDate)![t1];
    const basePrice2 = dataMap.get(firstCommonDate)![t2];
    
    const normalizedData: ChartDataPoint[] = [];
    
    sortedDates.forEach(date => {
        if(new Date(date) >= new Date(firstCommonDate!)) {
            const values = dataMap.get(date)!;
            const point: ChartDataPoint = { date };
            if(values[t1] != null) {
                point[t1] = (values[t1] / basePrice1) * 100;
            }
            if(values[t2] != null) {
                point[t2] = (values[t2] / basePrice2) * 100;
            }
            normalizedData.push(point);
        }
    });

    return normalizedData;
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      setChartData([]);
      
      const fromDate = getDateFromTimeFrame(timeFrame);

      try {
        const [data1, data2] = await Promise.all([
          fetchHistoricalData(ticker1, fromDate),
          fetchHistoricalData(ticker2, fromDate),
        ]);

        if (!data1 || !data2 || data1.length === 0 || data2.length === 0) {
          throw new Error('Could not retrieve historical data for one or both tickers.');
        }

        const combinedData = processAndCombineData(data1.reverse(), data2.reverse(), ticker1, ticker2);
        setChartData(combinedData);
      } catch (err: any) {
        setError(err.message || 'An unknown error occurred.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [ticker1, ticker2, timeFrame, processAndCombineData]);

  return (
    <div className="bg-gray-800 rounded-lg p-6 shadow-lg border border-gray-700">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4">
        <h2 className="text-xl font-bold text-cyan-400 mb-2 sm:mb-0">
          Historical Performance: {ticker1} vs. {ticker2}
        </h2>
        <div className="flex rounded-md bg-gray-700 p-1">
          {timeFrames.map(tf => (
            <button
              key={tf}
              onClick={() => setTimeFrame(tf)}
              className={`px-3 py-1 text-sm font-medium rounded transition-colors ${timeFrame === tf ? 'bg-cyan-500 text-white' : 'text-gray-300 hover:bg-gray-600'}`}
              aria-pressed={timeFrame === tf}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>
      <div className="h-96 w-full">
        {loading && (
          <div className="flex items-center justify-center h-full">
             <svg className="animate-spin h-8 w-8 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
          </div>
        )}
        {error && <div className="flex items-center justify-center h-full text-red-400">{error}</div>}
        {!loading && !error && chartData.length > 0 && (
          <ResponsiveContainer>
            <LineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
              <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: '#9ca3af', fontSize: 12 }} />
              <YAxis
                tick={{ fill: '#9ca3af', fontSize: 12 }}
                domain={['auto', 'auto']}
                tickFormatter={(value: number) => `${(value - 100).toFixed(0)}%`}
                />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }}
                labelStyle={{ color: '#9ca3af' }}
                formatter={(value: number) => [`${(value - 100).toFixed(2)}%`, 'Change']}
                />
              <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
              <Line type="monotone" dataKey={ticker1} stroke="#22d3ee" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey={ticker2} stroke="#ec4899" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
       <p className="text-xs italic text-gray-400 mt-6 border-t border-gray-700 pt-3">
          Performance is normalized to 100 at the start of the selected period to show relative growth.
        </p>
    </div>
  );
};