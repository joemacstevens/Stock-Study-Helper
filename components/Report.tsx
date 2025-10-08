import React, { useRef, useState } from 'react';
import type { ReportData } from '../types';
import { Card } from './Card';
import { Metric } from './Metric';
import { THRESHOLDS } from '../constants';
import { BalanceSheetCard } from './BalanceSheetCard';
import { BuySellSignalCard } from './BuySellSignalCard';
import { FinancialFlowsCard } from './FinancialFlowsCard';
import { PriceChartCard } from './PriceChartCard';
import { GrowthTrendsCard } from './GrowthTrendsCard';
import { ReturnForecastCard } from './ReturnForecastCard';

interface ReportProps {
  data: ReportData;
}

const getGrowthColor = (value: number | null, good: number, strong: number) => {
  if (value === null) return 'text-white';
  if (value >= strong) return 'text-green-400';
  if (value >= good) return 'text-yellow-400';
  return 'text-red-400';
};

const getRoeColor = (value: number | null, healthy: number) => {
  if (value === null) return 'text-white';
  return value >= healthy ? 'text-green-400' : 'text-red-400';
};

const getDebtColor = (value: number | null, ideal: number, acceptable: number) => {
    if (value === null) return 'text-white';
    if (value <= ideal) return 'text-green-400';
    if (value <= acceptable) return 'text-yellow-400';
    return 'text-red-400';
}

const getRelativeValueColor = (value: number | null, expensive: number) => {
    if (value === null) return 'text-white';
    if (value >= expensive) return 'text-red-400';
    if (value >= 115) return 'text-yellow-400';
    return 'text-green-400';
}

const getPiotroskiColor = (value: number | null) => {
    if (value === null) return 'text-white';
    if (value >= 7) return 'text-green-400';
    if (value >= 4) return 'text-yellow-400';
    return 'text-red-400';
}

const getAltmanZColor = (value: number | null) => {
    if (value === null) return 'text-white';
    if (value > 2.99) return 'text-green-400';
    if (value > 1.81) return 'text-yellow-400';
    return 'text-red-400';
}

export const Report: React.FC<ReportProps> = ({ data }) => {
  const printableRef = useRef<HTMLDivElement>(null);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const { snapshot, growthQuality, valuation, flags, plainEnglish, financialHealth, balanceSheetHistory, buySellSignal, financialFlows, growthTrends, returnForecast } = data;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8">
       <div className="flex justify-between items-center">
        <h1 className="text-4xl font-extrabold text-white">
          {snapshot.name} ({data.ticker})
        </h1>
        <button
          onClick={handlePrint}
          className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-2 px-4 rounded-lg transition-colors"
        >
          Meeting Memo
        </button>
      </div>

      <PriceChartCard ticker={data.ticker} initialPrice={valuation.price} />

      <BuySellSignalCard data={buySellSignal} />

      <div id="printable-area" ref={printableRef} className="space-y-6">
        <Card title="Company Snapshot" gridCols="grid-cols-2 md:grid-cols-4">
            <div className="col-span-2 md:col-span-4">
                <p className="text-sm text-gray-400">{snapshot.sector} / {snapshot.industry} ({snapshot.exchange})</p>
                <p className="text-sm text-gray-300 mt-2 whitespace-pre-wrap">
                    {isDescriptionExpanded ? snapshot.fullDescription : snapshot.summary}
                </p>
                 {snapshot.summary !== snapshot.fullDescription && (
                    <button 
                        onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                        className="text-cyan-400 hover:text-cyan-300 text-sm mt-2 font-semibold"
                    >
                        {isDescriptionExpanded ? 'Show less' : 'Show more'}
                    </button>
                )}
            </div>
            <Metric label="Market Cap" value={snapshot.marketCap} unit="$" />
            <Metric label="Dividend Yield" value={snapshot.dividendYieldPct} unit="%" />
        </Card>

        <Card title="Growth & Quality" gridCols="grid-cols-2 md:grid-cols-5" footer="Consistent growth and high profitability are hallmarks of a quality, long-term investment.">
            <Metric label="Sales CAGR (5Y)" value={growthQuality.salesCagr5Pct} unit="%" color={getGrowthColor(growthQuality.salesCagr5Pct, THRESHOLDS.SALES_CAGR_GOOD, THRESHOLDS.SALES_CAGR_STRONG)} />
            <Metric label="EPS CAGR (5Y)" value={growthQuality.epsCagr5Pct} unit="%" color={getGrowthColor(growthQuality.epsCagr5Pct, THRESHOLDS.EPS_CAGR_GOOD, THRESHOLDS.EPS_CAGR_STRONG)} />
            <Metric label="Pre-Tax Margin (5Y Avg)" value={growthQuality.preTaxMargin5yAvgPct} unit="%" />
            <Metric label="ROE (5Y Avg)" value={growthQuality.roe5yAvgPct} unit="%" color={getRoeColor(growthQuality.roe5yAvgPct, THRESHOLDS.ROE_HEALTHY)} />
            <Metric label="Debt/Capital" value={growthQuality.debtToCapitalPct} unit="%" color={getDebtColor(growthQuality.debtToCapitalPct, THRESHOLDS.DEBT_CAPITAL_IDEAL, THRESHOLDS.DEBT_CAPITAL_ACCEPTABLE)} />
        </Card>
        
        <GrowthTrendsCard data={growthTrends} />

        <FinancialFlowsCard data={financialFlows} />

        <Card title="Financial Health" gridCols="grid-cols-2" footer="These scores assess bankruptcy risk (Altman Z-Score) and overall financial strength (Piotroski F-Score).">
            <Metric label="Piotroski F-Score" value={financialHealth.piotroskiScore} subtext="out of 9" color={getPiotroskiColor(financialHealth.piotroskiScore)} />
            <Metric label="Altman Z-Score" value={financialHealth.altmanZScore} subtext=">2.99 is safe" color={getAltmanZColor(financialHealth.altmanZScore)} />
        </Card>

        <BalanceSheetCard data={balanceSheetHistory} />

        <Card title="Valuation Overview" gridCols="grid-cols-2 md:grid-cols-3" footer="This shows if the current stock price is high, low, or fair compared to its own history.">
            <Metric label="Current Price" value={valuation.price} unit="$" />
            <Metric label="52-Week Range" value={`${valuation.range52w.low?.toFixed(2) ?? 'n/a'} - ${valuation.range52w.high?.toFixed(2) ?? 'n/a'}`} />
            <Metric label="Current P/E" value={valuation.peCurrent} unit="x" />
            <Metric label="5-Year Avg P/E" value={valuation.pe5yAvg} unit="x" />
            <Metric label="Relative Value" value={valuation.relativeValuePct} unit="%" color={getRelativeValueColor(valuation.relativeValuePct, THRESHOLDS.RELATIVE_VALUE_EXPENSIVE)} subtext="vs. 5Y Avg P/E" />
        </Card>

        <ReturnForecastCard data={returnForecast} />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Quick Health Flags" gridCols="grid-cols-1">
                <div className="space-y-3">
                    {flags.map(flag => (
                        <div key={flag.name} className="flex items-center justify-between text-sm">
                            <div className="flex items-center">
                                <span className="mr-3 text-xl">{flag.ok ? '✅' : '⚠️'}</span>
                                <span>{flag.name}</span>
                            </div>
                            <span className="font-mono text-gray-400">{flag.note}</span>
                        </div>
                    ))}
                </div>
            </Card>

            <div className="bg-gray-800 rounded-lg p-6 shadow-lg border border-gray-700">
              <h2 className="text-xl font-bold text-cyan-400 mb-4">Plain-English Summary</h2>
              <p className="text-gray-300 text-sm leading-relaxed">{plainEnglish}</p>
            </div>
        </div>
      </div>
    </div>
  );
};