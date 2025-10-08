import React, { useState, useEffect, useMemo } from 'react';
import type { ReturnForecast } from '../types';
import { Card } from './Card';
import { Metric } from './Metric';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { generateReturnForecastNarrative } from '../services/geminiService';

interface ReturnForecastCardProps {
  data: ReturnForecast;
}

const formatPercent = (val: number | null) => val !== null ? `${val.toFixed(1)}%` : 'N/A';
const formatCurrency = (val: number | null) => val !== null ? `$${val.toFixed(2)}` : 'N/A';
const formatMultiple = (val: number | null) => val !== null ? `${val.toFixed(1)}x` : 'N/A';

type Zone = 'Buy' | 'Hold' | 'Sell';

const ZoneBanner: React.FC<{ zone: Zone; rationale: string }> = ({ zone, rationale }) => {
    const zoneStyles: { [key in Zone]: { bg: string, text: string, border: string } } = {
        Buy: { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/50' },
        Hold: { bg: 'bg-yellow-500/10', text: 'text-yellow-400', border: 'border-yellow-500/50' },
        Sell: { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/50' },
    };
    const style = zoneStyles[zone];

    return (
        <div className={`p-4 rounded-lg border ${style.border} ${style.bg} shadow-lg transition-all duration-300`}>
            <div className="flex items-center">
                <div className={`w-1/4 text-center font-extrabold text-2xl ${style.text}`}>{zone.toUpperCase()}</div>
                <div className="w-px bg-gray-700 self-stretch mx-4"></div>
                <div className="w-3/4 text-sm text-gray-300">{rationale}</div>
            </div>
        </div>
    );
};

export const ReturnForecastCard: React.FC<ReturnForecastCardProps> = ({ data }) => {
  if (!data.isDataSufficient) {
    return (
      <Card title="5-Year Total Return & Zones" gridCols="grid-cols-1">
        <p className="text-gray-500 text-center py-4">Insufficient data for projection. Missing EPS, growth forecast, or historical P/E data.</p>
      </Card>
    );
  }

  const { currentPrice, currentEps, epsGrowthForecast, dividendYield, payoutRatio, historicalPeRatios, sources } = data;

  // User-adjustable state
  const [epsGrowth, setEpsGrowth] = useState(epsGrowthForecast ?? 0);
  const [highPeMultiplier, setHighPeMultiplier] = useState(0.8);
  const [lowPeMultiplier, setLowPeMultiplier] = useState(1.0);
  const [dividendMethod, setDividendMethod] = useState<'yield' | 'payout'>('yield');
  const [returnTarget, setReturnTarget] = useState(12);
  const [downsideGuardrail, setDownsideGuardrail] = useState(4);

  const [narrative, setNarrative] = useState<string | null>(null);
  const [isNarrativeLoading, setIsNarrativeLoading] = useState<boolean>(true);
  const [narrativeError, setNarrativeError] = useState<string | null>(null);

  const historicalHighPe = useMemo(() => Math.max(...historicalPeRatios), [historicalPeRatios]);
  const historicalLowPe = useMemo(() => Math.min(...historicalPeRatios), [historicalPeRatios]);

  const calculations = useMemo(() => {
    if (currentEps === null || currentPrice === null) return null;

    const projectedHighPe = historicalHighPe * highPeMultiplier;
    const projectedLowPe = historicalLowPe * lowPeMultiplier;
    const forecastEps5Y = currentEps * Math.pow(1 + epsGrowth / 100, 5);
    const projectedHighPrice = forecastEps5Y * projectedHighPe;
    const projectedLowPrice = forecastEps5Y * projectedLowPe;
    
    let totalDividend5Y = 0;
    if (dividendMethod === 'yield') {
        const annualDividend = currentPrice * (dividendYield ?? 0);
        totalDividend5Y = annualDividend * 5;
    } else { // 'payout' method
        if (payoutRatio !== null) {
            // Simple geometric series sum approximation for dividends
            let cumulativeDiv = 0;
            for (let i = 1; i <= 5; i++) {
                const yearEps = currentEps * Math.pow(1 + epsGrowth / 100, i);
                cumulativeDiv += yearEps * payoutRatio;
            }
            totalDividend5Y = cumulativeDiv;
        }
    }

    const highCaseTotalValue = projectedHighPrice + totalDividend5Y;
    const optimisticAnnualPct = highCaseTotalValue > 0 && currentPrice > 0 ? (Math.pow(highCaseTotalValue / currentPrice, 1 / 5) - 1) * 100 : 0;

    const lowCaseTotalValue = projectedLowPrice + totalDividend5Y;
    const conservativeAnnualPct = lowCaseTotalValue > 0 && currentPrice > 0 ? (Math.pow(lowCaseTotalValue / currentPrice, 1 / 5) - 1) * 100 : 0;
    
    const baseCaseTotalValue = currentPrice + totalDividend5Y;
    const baseAnnualPct = baseCaseTotalValue > 0 && currentPrice > 0 ? (Math.pow(baseCaseTotalValue / currentPrice, 1 / 5) - 1) * 100 : 0;
    
    const chartData = [
        { year: 0, low: currentPrice, base: currentPrice, high: currentPrice },
        { year: 5, low: projectedLowPrice, base: currentPrice, high: projectedHighPrice }
    ];

    return { projectedHighPe, projectedLowPe, forecastEps5Y, projectedHighPrice, projectedLowPrice, optimisticAnnualPct, conservativeAnnualPct, baseAnnualPct, chartData };
  }, [currentEps, currentPrice, dividendYield, payoutRatio, epsGrowth, highPeMultiplier, lowPeMultiplier, dividendMethod, historicalHighPe, historicalLowPe]);

  const zoneInfo = useMemo(() => {
    if (!calculations) return { zone: 'Hold' as Zone, rationale: 'Calculation error.' };

    const baseReturn = calculations.optimisticAnnualPct;
    const downsideReturn = calculations.conservativeAnnualPct;
    
    if (baseReturn < 8 || downsideReturn < 0) {
        return {
            zone: 'Sell' as Zone,
            rationale: baseReturn < 8 ? `Projected base return of ${formatPercent(baseReturn)} is below the minimum threshold of 8%.` : `Potential for negative returns (${formatPercent(downsideReturn)}) in the conservative scenario.`
        };
    }
    if (baseReturn >= returnTarget && downsideReturn >= downsideGuardrail) {
        return {
            zone: 'Buy' as Zone,
            rationale: `The base return of ${formatPercent(baseReturn)} meets the ${returnTarget}% target, and the downside of ${formatPercent(downsideReturn)} is above the ${downsideGuardrail}% guardrail.`
        };
    }
    // All other cases are Hold
    let rationale = `The risk/reward profile does not meet the "Buy" criteria. `;
    if (baseReturn < returnTarget) {
        rationale += `The base return is below the ${returnTarget}% target. `;
    }
    if (downsideReturn < downsideGuardrail) {
        rationale += `The downside risk is greater than the ${downsideGuardrail}% guardrail.`;
    }
    return { zone: 'Hold' as Zone, rationale: rationale.trim() };
  }, [calculations, returnTarget, downsideGuardrail]);

  useEffect(() => {
    const generateInitialNarrative = async () => {
        if (!data.isDataSufficient || calculations === null) {
            setIsNarrativeLoading(false);
            return;
        }
        setIsNarrativeLoading(true);
        setNarrativeError(null);
        try {
            const result = await generateReturnForecastNarrative({
                epsGrowth: epsGrowthForecast,
                lowPe: calculations.projectedLowPe,
                highPe: calculations.projectedHighPe,
                lowPrice: calculations.projectedLowPrice,
                highPrice: calculations.projectedHighPrice,
                lowReturn: calculations.conservativeAnnualPct,
                highReturn: calculations.optimisticAnnualPct,
            });
            setNarrative(result);
        } catch (err: any) {
            setNarrativeError(err.message || "Failed to generate summary.");
        } finally {
            setIsNarrativeLoading(false);
        }
    };

    generateInitialNarrative();
  // This effect runs only once on mount with the initial data props.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.isDataSufficient]);
  
  const source = sources?.[0];

  return (
    <Card title="5-Year Total Return & Zones" gridCols="grid-cols-1" footer={
        <span>Data source: FMP | Calculated {new Date(source.fetchedAt).toLocaleString()}</span>
    }>
        <div className="mb-6">
            <ZoneBanner zone={zoneInfo.zone} rationale={zoneInfo.rationale} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Left side: Inputs & Assumptions */}
            <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">Assumptions & Inputs</h3>
                <div className="space-y-4 bg-gray-900/30 p-4 rounded-lg">
                    {/* Sliders */}
                    <div>
                        <label htmlFor="eps-growth" className="block text-sm font-medium text-gray-300 mb-1">Forecast 5Y EPS Growth</label>
                        <div className="flex items-center gap-4"><input id="eps-growth" type="range" min="-10" max="40" step="0.5" value={epsGrowth} onChange={(e) => setEpsGrowth(parseFloat(e.target.value))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer" /><span className="font-mono text-cyan-400 w-20 text-right">{epsGrowth.toFixed(1)}%</span></div>
                    </div>
                    <div>
                        <label htmlFor="high-pe" className="block text-sm font-medium text-gray-300 mb-1">High P/E Multiplier (vs Hist. High)</label>
                        <div className="flex items-center gap-4"><input id="high-pe" type="range" min="0.5" max="1.2" step="0.05" value={highPeMultiplier} onChange={(e) => setHighPeMultiplier(parseFloat(e.target.value))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer" /><span className="font-mono text-cyan-400 w-20 text-right">{highPeMultiplier.toFixed(2)}x</span></div>
                    </div>
                     <div>
                        <label htmlFor="low-pe" className="block text-sm font-medium text-gray-300 mb-1">Low P/E Multiplier (vs Hist. Low)</label>
                        <div className="flex items-center gap-4"><input id="low-pe" type="range" min="0.8" max="1.5" step="0.05" value={lowPeMultiplier} onChange={(e) => setLowPeMultiplier(parseFloat(e.target.value))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer" /><span className="font-mono text-cyan-400 w-20 text-right">{lowPeMultiplier.toFixed(2)}x</span></div>
                    </div>
                    {/* Other inputs */}
                    <div className="flex items-center justify-between pt-2">
                        <label className="text-sm font-medium text-gray-300">Dividend Method</label>
                        <div className="flex rounded-md bg-gray-700 p-1"><button onClick={() => setDividendMethod('yield')} className={`px-2 py-0.5 text-xs font-medium rounded ${dividendMethod === 'yield' ? 'bg-cyan-500' : ''}`}>Yield</button><button onClick={() => setDividendMethod('payout')} disabled={payoutRatio === null} className={`px-2 py-0.5 text-xs font-medium rounded disabled:opacity-50 ${dividendMethod === 'payout' ? 'bg-cyan-500' : ''}`}>Payout</button></div>
                    </div>
                    <div className="flex items-center justify-between">
                         <label htmlFor="return-target" className="text-sm font-medium text-gray-300">Return Target</label>
                        <input id="return-target" type="number" value={returnTarget} onChange={(e) => setReturnTarget(Number(e.target.value))} className="w-20 bg-gray-700 text-white rounded-md py-1 px-2 text-right font-mono" />
                    </div>
                     <div className="flex items-center justify-between">
                         <label htmlFor="guardrail" className="text-sm font-medium text-gray-300">Downside Guardrail</label>
                        <input id="guardrail" type="number" value={downsideGuardrail} onChange={(e) => setDownsideGuardrail(Number(e.target.value))} className="w-20 bg-gray-700 text-white rounded-md py-1 px-2 text-right font-mono" />
                    </div>
                </div>

                <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
                    <ul className="text-sm space-y-2">
                        <li className="flex justify-between"><span>Current Price / EPS:</span> <span className="font-mono">{formatCurrency(currentPrice)} / {formatCurrency(currentEps)}</span></li>
                        <li className="flex justify-between"><span>Div Yield / Payout Ratio:</span> <span className="font-mono">{formatPercent(dividendYield ? dividendYield * 100 : 0)} / {formatPercent(payoutRatio ? payoutRatio * 100 : null)}</span></li>
                        <li className="flex justify-between"><span>Hist. P/E Range (10Y):</span> <span className="font-mono">{formatMultiple(historicalLowPe)} - {formatMultiple(historicalHighPe)}</span></li>
                        <li className="flex justify-between border-t border-gray-600 pt-2 mt-2"><span>Projected P/E Range:</span> <strong className="font-mono text-white">{formatMultiple(calculations?.projectedLowPe)} - {formatMultiple(calculations?.projectedHighPe)}</strong></li>
                         <li className="flex justify-between"><span>Forecast EPS (5Y):</span> <strong className="font-mono text-white">{formatCurrency(calculations?.forecastEps5Y)}</strong></li>
                    </ul>
                </div>
            </div>

            {/* Right side: Outputs & Chart */}
            <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">Projections & Returns</h3>
                <div className="grid grid-cols-2 gap-4">
                    <Metric label="Optimistic Ann. Return" value={calculations?.optimisticAnnualPct} unit="%" color="text-green-400" subtext={formatCurrency(calculations?.projectedHighPrice)} />
                    <Metric label="Conservative Ann. Return" value={calculations?.conservativeAnnualPct} unit="%" color="text-red-400" subtext={formatCurrency(calculations?.projectedLowPrice)} />
                </div>
                <div className="h-64 w-full">
                     <ResponsiveContainer>
                        <LineChart data={calculations?.chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
                            <XAxis dataKey="year" type="number" domain={[0, 5]} ticks={[0, 5]} tickFormatter={(val) => `Yr ${val}`} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                            <YAxis domain={['auto', 'auto']} tickFormatter={(val) => `$${val.toFixed(0)}`} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                            <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }} labelStyle={{ color: '#9ca3af' }} formatter={(value: number, name: string) => [formatCurrency(value), name]} labelFormatter={(label) => `Year ${label}`}/>
                            <Legend wrapperStyle={{ fontSize: '14px', color: '#d1d5db', paddingTop: '10px' }} />
                            <Line dataKey="high" name={`Optimistic (${formatPercent(calculations?.optimisticAnnualPct)})`} stroke="#4ade80" dot={false} strokeWidth={2} />
                            <Line dataKey="base" name={`Base (Price Return)`} stroke="#9ca3af" dot={false} strokeWidth={2} strokeDasharray="5 5" />
                            <Line dataKey="low" name={`Conservative (${formatPercent(calculations?.conservativeAnnualPct)})`} stroke="#f87171" dot={false} strokeWidth={2} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700 mt-6">
            <h3 className="text-lg font-bold text-cyan-400 mb-2">AI-Powered Summary (Initial Defaults)</h3>
             {isNarrativeLoading ? (
                <div className="flex items-center text-gray-400 text-sm"><svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg><span>Generating summary...</span></div>
            ) : narrativeError ? (
                <p className="text-red-400 text-sm">{narrativeError}</p>
            ) : (
                <p className="text-gray-300 text-sm leading-relaxed">{narrative}</p>
            )}
        </div>
    </Card>
  );
};