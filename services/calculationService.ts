import { THRESHOLDS } from '../constants';
import type { ReportData, FmpBalanceSheet, BalanceSheetDataPoint, BuySellSignal, ScoreCriterion, RevenueStream, FmpRawData, GrowthTrends, ReturnForecast } from '../types';

const safeAvg = (arr: (number | null | undefined)[]): number | null => {
  const validNumbers = arr.filter(n => typeof n === 'number' && isFinite(n)) as number[];
  if (validNumbers.length === 0) return null;
  return validNumbers.reduce((a, b) => a + b, 0) / validNumbers.length;
};

const calculateCagr = (startVal: number | undefined, endVal: number | undefined, years: number): number | null => {
  if (typeof startVal !== 'number' || typeof endVal !== 'number' || startVal <= 0 || years <= 0) {
    return null;
  }
  return (Math.pow(endVal / startVal, 1 / years) - 1) * 100;
};

const mapBalanceSheet = (bs: FmpBalanceSheet): BalanceSheetDataPoint => ({
    period: bs.calendarYear || bs.date,
    totalAssets: bs.totalAssets,
    totalLiabilities: bs.totalAssets != null && bs.totalStockholdersEquity != null ? bs.totalAssets - bs.totalStockholdersEquity : null,
    totalEquity: bs.totalStockholdersEquity,
    totalDebt: bs.totalDebt,
    longTermDebt: bs.longTermDebt,
    cash: bs.cashAndCashEquivalents,
    currentRatio: bs.totalCurrentAssets != null && bs.totalCurrentLiabilities != null && bs.totalCurrentLiabilities > 0
      ? bs.totalCurrentAssets / bs.totalCurrentLiabilities
      : null,
});

const calculateBuySellSignal = (data: Omit<ReportData, 'buySellSignal' | 'plainEnglish'>): BuySellSignal => {
    let growthScore = 0;
    const growthBreakdown: ScoreCriterion[] = [];
    
    const salesCagrMet = (data.growthQuality.salesCagr5Pct ?? 0) >= THRESHOLDS.SALES_CAGR_STRONG;
    if (salesCagrMet) growthScore++;
    growthBreakdown.push({ criterion: `Sales CAGR > ${THRESHOLDS.SALES_CAGR_STRONG}%`, met: salesCagrMet, value: `${data.growthQuality.salesCagr5Pct?.toFixed(1) ?? 'N/A'}%`, points: 1 });
    
    const epsCagrMet = (data.growthQuality.epsCagr5Pct ?? 0) >= THRESHOLDS.EPS_CAGR_STRONG;
    if (epsCagrMet) growthScore++;
    growthBreakdown.push({ criterion: `EPS CAGR > ${THRESHOLDS.EPS_CAGR_STRONG}%`, met: epsCagrMet, value: `${data.growthQuality.epsCagr5Pct?.toFixed(1) ?? 'N/A'}%`, points: 1 });

    const roeMet = (data.growthQuality.roe5yAvgPct ?? 0) >= THRESHOLDS.ROE_HEALTHY;
    if (roeMet) growthScore++;
    growthBreakdown.push({ criterion: `ROE > ${THRESHOLDS.ROE_HEALTHY}%`, met: roeMet, value: `${data.growthQuality.roe5yAvgPct?.toFixed(1) ?? 'N/A'}%`, points: 1 });

    let healthScore = 0;
    const healthBreakdown: ScoreCriterion[] = [];
    
    const debtMet = (data.growthQuality.debtToCapitalPct ?? 100) < THRESHOLDS.DEBT_CAPITAL_IDEAL;
    if (debtMet) healthScore++;
    healthBreakdown.push({ criterion: `Debt/Capital < ${THRESHOLDS.DEBT_CAPITAL_IDEAL}%`, met: debtMet, value: `${data.growthQuality.debtToCapitalPct?.toFixed(1) ?? 'N/A'}%`, points: 1 });

    const piotroskiMet = (data.financialHealth.piotroskiScore ?? 0) >= 7;
    if (piotroskiMet) healthScore++;
    healthBreakdown.push({ criterion: `Piotroski Score >= 7`, met: piotroskiMet, value: `${data.financialHealth.piotroskiScore ?? 'N/A'}`, points: 1 });

    const altmanZMet = (data.financialHealth.altmanZScore ?? 0) > 2.99;
    if (altmanZMet) healthScore++;
    healthBreakdown.push({ criterion: `Altman Z-Score > 2.99`, met: altmanZMet, value: `${data.financialHealth.altmanZScore?.toFixed(2) ?? 'N/A'}`, points: 1 });

    let valuationScore = 0;
    const valuationBreakdown: ScoreCriterion[] = [];

    const cheapMet = (data.valuation.relativeValuePct ?? 1000) < 100;
    if (cheapMet) valuationScore++;
    valuationBreakdown.push({ criterion: `Relative P/E < 100%`, met: cheapMet, value: `${data.valuation.relativeValuePct?.toFixed(0) ?? 'N/A'}%`, points: 1 });
    
    const veryCheapMet = (data.valuation.relativeValuePct ?? 1000) < 85;
    if (veryCheapMet) valuationScore++;
    valuationBreakdown.push({ criterion: `Relative P/E < 85%`, met: veryCheapMet, value: `${data.valuation.relativeValuePct?.toFixed(0) ?? 'N/A'}%`, points: 1 });

    // This part is tricky because it depends on the interactive forecast. We can't use it directly.
    // Let's create a simplified placeholder based on static data.
    const defaultPe = data.valuation.peCurrent ?? 25;
    const growth = data.growthQuality.epsCagr5Pct ?? 5;
    const peg = defaultPe / growth;
    const upsideMet = peg < 1.5;
    if(upsideMet) valuationScore++;
    valuationBreakdown.push({ criterion: `PEG Ratio < 1.5`, met: upsideMet, value: `${peg.toFixed(1)}x`, points: 1 });
    
    const returnMet = growth > 12;
    if(returnMet) valuationScore++;
    valuationBreakdown.push({ criterion: `Est. Growth > 12%`, met: returnMet, value: `${growth.toFixed(1)}%`, points: 1 });


    const score = growthScore + healthScore + valuationScore;

    let signal: BuySellSignal['signal'];
    let summary: string;

    if (score >= 9) {
        signal = 'Strong Buy';
        summary = 'Excellent fundamentals meet an attractive valuation and high expected returns.';
    } else if (score >= 7) {
        signal = 'Buy';
        summary = 'Solid fundamentals with a fair or better valuation.';
    } else if (score >= 4) {
        signal = 'Hold';
        summary = 'Mixed signals. Could be a good company at a high price, or fundamentals have some weaknesses.';
    } else if (score >= 2) {
        signal = 'Consider Selling';
        summary = 'Weak fundamentals and/or an unattractive valuation suggest caution.';
    } else {
        signal = 'Strong Sell';
        summary = 'Significant fundamental concerns combined with a poor risk/reward profile.';
    }

    return {
        signal,
        score,
        growthScore,
        healthScore,
        valuationScore,
        summary,
        breakdown: {
            growth: growthBreakdown,
            health: healthBreakdown,
            valuation: valuationBreakdown,
        }
    };
};


export const processFinancialData = (ticker: string, rawData: Omit<FmpRawData, 'history'>): Omit<ReportData, 'plainEnglish'> => {
    const now = new Date();
    const profile = rawData.profile?.[0];
    const quote = rawData.quote?.[0];
    const income = rawData.income ?? [];
    const ratios = rawData.ratios ?? [];
    
    const fiveYearIncome = income.slice(0, 5);
    const tenYearIncome = income.slice(0, 10);
    const fiveYearRatios = ratios.slice(0, 5);

    const yearsForCagr = fiveYearIncome.length > 1 ? fiveYearIncome.length - 1 : 0;
    const salesCagr5 = calculateCagr(fiveYearIncome[fiveYearIncome.length - 1]?.revenue, fiveYearIncome[0]?.revenue, yearsForCagr);
    const epsCagr5 = calculateCagr(fiveYearIncome[fiveYearIncome.length - 1]?.eps, fiveYearIncome[0]?.eps, yearsForCagr);

    const avgRoe5y = safeAvg(fiveYearRatios.map(r => r.returnOnEquity * 100));
    const avgPreTaxMargin5y = safeAvg(fiveYearIncome.map(i => i.incomeBeforeTax / i.revenue * 100));
    
    const latestBalanceSheet = rawData.balance?.[0];
    const debtToCapital = latestBalanceSheet && latestBalanceSheet.totalDebt != null && latestBalanceSheet.totalStockholdersEquity != null && (latestBalanceSheet.totalDebt + latestBalanceSheet.totalStockholdersEquity) > 0
        ? (latestBalanceSheet.totalDebt / (latestBalanceSheet.totalDebt + latestBalanceSheet.totalStockholdersEquity)) * 100
        : null;

    const currentPe = quote?.pe ?? null;
    const pe5yAvg = safeAvg(fiveYearRatios.map(r => r.priceEarningsRatio));
    const relativeValue = currentPe && pe5yAvg ? (currentPe / pe5yAvg) * 100 : null;

    // Revenue Segmentation Processing
    const revenueStreams = (rawData.revenueSegmentation ?? []).slice(0, 5).map(yearData => {
        const streams: RevenueStream = { year: yearData.fiscalYear };
        for (const [segment, value] of Object.entries(yearData.data)) {
            streams[segment] = value;
        }
        return streams;
    }).reverse();
    
    // Cash Flow Processing
    const cashFlows = (rawData.cashFlow ?? []).slice(0, 5).map(cf => ({
        year: cf.fiscalYear,
        operating: cf.netCashProvidedByOperatingActivities,
        investing: cf.netCashProvidedByInvestingActivities,
        financing: cf.netCashProvidedByFinancingActivities,
    })).reverse();

    // Growth Trends Processing
    const growthYears = tenYearIncome.map(i => i.calendarYear).reverse();
    const growthRevenue = tenYearIncome.map(i => i.revenue).reverse();
    const growthEps = tenYearIncome.map(i => i.eps).reverse();
    const cagrNotes: string[] = [];

    const getCagr = (data: number[], years: number): number | null => {
        if (data.length < years) {
            cagrNotes.push(`Insufficient data for ${years}Y CAGR.`);
            return null;
        }
        const startVal = data[data.length - years];
        const endVal = data[data.length - 1];
        return calculateCagr(startVal, endVal, years-1);
    }
    
    const growthTrends: GrowthTrends = {
        periodLabel: `${growthYears[0]}-${growthYears[growthYears.length-1]}`,
        availableYears: growthYears.length,
        years: growthYears,
        revenue: growthRevenue,
        eps: growthEps,
        sources: [{ provider: 'FMP', url: `https://financialmodelingprep.com/api/v3/income-statement/${ticker}`, fetchedAt: now.toISOString() }],
        revenueCagr5y: getCagr(growthRevenue, 5),
        revenueCagr10y: getCagr(growthRevenue, 10),
        epsCagr5y: getCagr(growthEps, 5),
        epsCagr10y: getCagr(growthEps, 10),
        cagrNotes,
    };
    
    // Total Return Analysis
    const currentPrice = quote?.price ?? null;
    const currentEps = quote?.eps ?? null;
    const epsGrowthForecast = rawData.estimates?.[0]?.growthEstimationYear5 ? rawData.estimates[0].growthEstimationYear5 * 100 : null;
    const historicalPeRatios = rawData.keyMetrics?.map(m => m.peRatio).filter(pe => pe != null && isFinite(pe) && pe > 0) ?? [];
    
    const isDataSufficient = currentPrice != null && currentEps != null && currentEps > 0 && epsGrowthForecast != null && historicalPeRatios.length > 2;

    const returnForecast: ReturnForecast = {
        isDataSufficient,
        currentPrice: currentPrice,
        currentEps: currentEps,
        epsGrowthForecast: epsGrowthForecast,
        dividendYield: rawData.keyMetricsTTM?.[0]?.dividendYieldTTM ?? null,
        payoutRatio: rawData.keyMetricsTTM?.[0]?.payoutRatioTTM ?? null,
        historicalPeRatios: historicalPeRatios,
        sources: [{ provider: 'FMP', url: 'Multiple Endpoints', fetchedAt: now.toISOString() }],
    };

    const partialReport: Omit<ReportData, 'buySellSignal' | 'plainEnglish'> = {
        ticker: ticker.toUpperCase(),
        asOf: now.toISOString(),
        snapshot: {
            name: profile?.companyName ?? 'N/A',
            sector: profile?.sector ?? 'N/A',
            industry: profile?.industry ?? 'N/A',
            exchange: profile?.exchangeShortName ?? 'N/A',
            summary: profile?.description?.split('.').slice(0, 2).join('.') + '.' ?? 'No description available.',
            fullDescription: profile?.description ?? 'No description available.',
            marketCap: profile?.marketCap ?? null,
            dividendYieldPct: profile?.dividendYield ? profile.dividendYield * 100 : null,
        },
        growthQuality: {
            salesCagr5Pct: salesCagr5,
            epsCagr5Pct: epsCagr5,
            preTaxMargin5yAvgPct: avgPreTaxMargin5y,
            roe5yAvgPct: avgRoe5y,
            debtToCapitalPct: debtToCapital,
        },
        financialHealth: {
            piotroskiScore: rawData.score?.[0]?.piotroskiScore ?? null,
            altmanZScore: rawData.score?.[0]?.altmanZScore ?? null,
        },
        financialFlows: {
            revenueStreams,
            cashFlows,
        },
        balanceSheetHistory: {
            annual: (rawData.balance ?? []).map(mapBalanceSheet),
            quarterly: (rawData.balanceQuarterly ?? []).map(mapBalanceSheet),
        },
        valuation: {
            price: quote?.price ?? null,
            range52w: { low: quote?.yearLow ?? null, high: quote?.yearHigh ?? null },
            peCurrent: currentPe,
            pe5yAvg: pe5yAvg,
            relativeValuePct: relativeValue,
        },
        flags: [
            { name: "Consistent Profit", ok: (fiveYearIncome.every(i => i.netIncome > 0)), note: "Net income > 0 for 5Y" },
            { name: "Manageable Debt", ok: (debtToCapital === null || debtToCapital < THRESHOLDS.DEBT_CAPITAL_ACCEPTABLE), note: `Debt/Capital < ${THRESHOLDS.DEBT_CAPITAL_ACCEPTABLE}%`},
            { name: "Sustainable Payout", ok: (rawData.keyMetricsTTM?.[0]?.payoutRatioTTM ?? 0) < (THRESHOLDS.PAYOUT_RATIO_SUSTAINABLE / 100), note: `Payout < ${THRESHOLDS.PAYOUT_RATIO_SUSTAINABLE}%` }
        ],
        growthTrends,
        returnForecast
    };

    // This is a temporary hack because BuySellSignal depends on data not easily available here.
    // It should ideally be calculated based on the interactive forecast results.
    const buySellSignal = calculateBuySellSignal(partialReport);

    return { ...partialReport, buySellSignal };
};