import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line } from 'recharts';
import { fetchHistoricalData, fetchIntradayData } from '../services/fmpService';
import type { FmpHistoricalPrice, FmpIntradayPrice } from '../types';

type TimeFrame = '1D' | '5D' | '1M' | '6M' | 'YTD' | '1Y' | '5Y' | 'All';

const TIME_FRAMES: TimeFrame[] = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y', 'All'];

interface PriceChartCardProps {
    ticker: string;
    initialPrice: number | null;
}

interface ChartDataPoint {
    date: string;
    price: number;
}

const getFromDate = (timeFrame: TimeFrame): string => {    
    const now = new Date();
    switch (timeFrame) {
        case '5D':
            now.setDate(now.getDate() - 7); // A bit more to catch weekends
            break;
        case '1M':
            now.setMonth(now.getMonth() - 1);
            break;
        case '6M':
            now.setMonth(now.getMonth() - 6);
            break;
        case 'YTD':
            return `${now.getFullYear()}-01-01`;
        case '1Y':
            now.setFullYear(now.getFullYear() - 1);
            break;
        case '5Y':
            now.setFullYear(now.getFullYear() - 5);
            break;
        case 'All':
            now.setFullYear(now.getFullYear() - 40); // Max history
            break;
        default: // 1D
            return ''; // Not used for intraday
    }
    return now.toISOString().split('T')[0];
}


export const PriceChartCard: React.FC<PriceChartCardProps> = ({ ticker, initialPrice }) => {
    const [timeFrame, setTimeFrame] = useState<TimeFrame>('1Y');
    const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            setChartData([]);

            try {
                let data: ChartDataPoint[] | null = null;
                if (timeFrame === '1D') {
                    const rawData = await fetchIntradayData(ticker);
                    data = rawData ? rawData.map(d => ({ date: d.date, price: d.close })).reverse() : null;
                } else {
                    const from = getFromDate(timeFrame);
                    const rawData = await fetchHistoricalData(ticker, from);
                    data = rawData ? rawData.map(d => ({ date: d.date, price: d.close })).reverse() : null;
                }

                if (!data || data.length === 0) {
                    throw new Error('No historical price data available for this timeframe.');
                }
                setChartData(data);
            } catch (err: any) {
                setError(err.message || 'Failed to fetch price data.');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [ticker, timeFrame]);
    
    const { currentPrice, priceChange, priceChangePct } = useMemo(() => {
        if (chartData.length === 0) {
            return { currentPrice: initialPrice, priceChange: null, priceChangePct: null };
        }
        const firstPoint = chartData[0].price;
        const lastPoint = chartData[chartData.length - 1].price;
        const change = lastPoint - firstPoint;
        const pctChange = firstPoint !== 0 ? (change / firstPoint) * 100 : 0;
        return {
            currentPrice: lastPoint,
            priceChange: change,
            priceChangePct: pctChange
        };
    }, [chartData, initialPrice]);

    const changeColor = priceChange === null || priceChange === 0 ? 'text-gray-300' : priceChange > 0 ? 'text-green-400' : 'text-red-400';
    const gradientId = "priceGradient";
    const strokeColor = priceChange === null || priceChange === 0 ? '#9ca3af' : priceChange > 0 ? '#4ade80' : '#f87171';
    
    const formatXAxisTick = (tickItem: string) => {
        if (timeFrame === '1D') {
            return new Date(tickItem).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit'});
        }
        if (timeFrame === '5D' || timeFrame === '1M') {
            return new Date(tickItem).toLocaleDateString([], { month: 'short', day: 'numeric' });
        }
        if (timeFrame === 'YTD' || timeFrame === '1Y') {
             return new Date(tickItem).toLocaleDateString([], { month: 'short' });
        }
        return new Date(tickItem).getFullYear().toString();
    };

    return (
        <div className="bg-gray-800 rounded-lg p-6 shadow-lg border border-gray-700">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4">
                <div>
                     <h2 className="text-xl font-bold text-cyan-400 mb-1">Price Performance</h2>
                     <div className="flex items-end gap-4">
                        <p className="text-4xl font-bold text-white">{currentPrice?.toLocaleString('en-US', { style: 'currency', currency: 'USD' }) ?? '...'}</p>
                        {priceChange !== null && priceChangePct !== null && (
                            <div className={`text-lg font-semibold ${changeColor}`}>
                                <span>{priceChange?.toLocaleString('en-US', { style: 'currency', currency: 'USD', signDisplay: 'always' })}</span>
                                <span className="ml-2">({priceChangePct.toFixed(2)}%)</span>
                            </div>
                        )}
                     </div>
                </div>
                <div className="flex rounded-md bg-gray-700 p-1 mt-4 sm:mt-0 flex-wrap justify-start">
                  {TIME_FRAMES.map(tf => (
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
                        <AreaChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                             <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.8} />
                                <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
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
                                formatter={(value: number, name, props) => [value.toLocaleString('en-US', { style: 'currency', currency: 'USD' }), 'Price']}
                                labelFormatter={(label) => new Date(label).toLocaleString()}
                            />
                            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
                            <XAxis dataKey="date" tickFormatter={formatXAxisTick} tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} />
                            <YAxis domain={['dataMin', 'dataMax']} tickFormatter={(tick) => tick.toLocaleString('en-US', { style: 'currency', currency: 'USD' })} tick={{ fill: '#9ca3af', fontSize: 12 }} tickLine={false} axisLine={false} />
                            <Area type="monotone" dataKey="price" stroke={strokeColor} strokeWidth={2} fillOpacity={1} fill={`url(#${gradientId})`} />
                        </AreaChart>
                    </ResponsiveContainer>
                )}
            </div>
        </div>
    );
};
