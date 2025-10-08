import { GoogleGenAI } from '@google/genai';
// FIX: Add ReportData to type imports to be used in the new summary generation function.
import type { BalanceSheetDataPoint, GrowthTrends, ReportData } from '../types';

// FIX: Initialize Gemini API. The API key is sourced from `process.env.API_KEY` as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

// FIX: Replaced OpenAI API call with Gemini API call.
async function fetchGeminiAnalysis(userPrompt: string, systemInstruction: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: userPrompt,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.3,
      },
    });

    // FIX: Use `response.text` to access the generated text as per Gemini API guidelines.
    const text = response.text;
    
    return text?.trim() ?? "No response from AI.";

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        // FIX: Updated error message to refer to Gemini API.
        throw new Error(`Failed to get analysis from Gemini API: ${error.message}`);
    }
    // FIX: Updated error message to refer to Gemini API.
    throw new Error("An unknown error occurred while contacting the Gemini API.");
  }
}

const formatBalanceSheetDataForPrompt = (data: BalanceSheetDataPoint[]): string => {
  if (!data || data.length === 0) return "No data available.";
  return JSON.stringify(data.map(d => ({
    period: d.period,
    totalAssets: d.totalAssets,
    totalLiabilities: d.totalLiabilities,
    totalEquity: d.totalEquity,
    longTermDebt: d.longTermDebt,
    cash: d.cash,
    currentRatio: d.currentRatio,
  })), null, 2);
};

export const analyzeBalanceSheet = async (
  annualData: BalanceSheetDataPoint[],
  quarterlyData: BalanceSheetDataPoint[]
): Promise<string> => {
  const systemInstruction = `
    Act as an expert financial analyst for long-term growth stock evaluation.
    Your task is to:
    1.  Provide a concise, one-paragraph summary of the company's financial health based on its balance sheet trends.
    2.  Identify key "Good Points" (strengths) and "Bad Points" (weaknesses).
    3.  Focus on trends in total assets, equity, debt levels (especially long-term debt vs. equity), and liquidity (cash and current ratio).
    4.  Keep the language clear, direct, and accessible to an informed investor. Avoid excessive jargon.
    5.  Structure your response with a "Summary:", "Good Points:", and "Bad Points:" section.
  `;

  const userPrompt = `
    Analyze the following annual and quarterly balance sheet data.

    Annual Data:
    ${formatBalanceSheetDataForPrompt(annualData)}
    
    Quarterly Data (most recent trends):
    ${formatBalanceSheetDataForPrompt(quarterlyData)}
  `;
  
  // FIX: Switched to Gemini for analysis.
  return fetchGeminiAnalysis(userPrompt, systemInstruction);
};

const formatGrowthDataForPrompt = (trends: GrowthTrends): string => {
  if (trends.years.length === 0) return "No data available.";
  const latestRevenue = trends.revenue[trends.revenue.length - 1];
  const oldestRevenue = trends.revenue[0];
  const latestEps = trends.eps[trends.eps.length - 1];
  const oldestEps = trends.eps[0];
  return `
    - Period: ${trends.periodLabel}
    - Starting Revenue: ${oldestRevenue.toLocaleString()} | Ending Revenue: ${latestRevenue.toLocaleString()}
    - Starting EPS: ${oldestEps.toFixed(2)} | Ending EPS: ${latestEps.toFixed(2)}
    - 5Y Revenue CAGR: ${trends.revenueCagr5y?.toFixed(1) ?? 'N/A'}%
    - 10Y Revenue CAGR: ${trends.revenueCagr10y?.toFixed(1) ?? 'N/A'}%
    - 5Y EPS CAGR: ${trends.epsCagr5y?.toFixed(1) ?? 'N/A'}%
    - 10Y EPS CAGR: ${trends.epsCagr10y?.toFixed(1) ?? 'N/A'}%
    - Notes: ${trends.cagrNotes.length > 0 ? trends.cagrNotes.join(', ') : 'None'}
  `;
}

export const generateGrowthNarrative = async (trends: GrowthTrends): Promise<string> => {
    const systemInstruction = `You are a financial analyst providing a brief, neutral summary of financial trends. Your response must be two sentences maximum (under 50 words) and directly state the key trends without any introductory phrases.`
    const userPrompt = `
    Based on the following financial trend data, write a brief, two-sentence summary (max 50 words) with a neutral tone, highlighting the key trends in sales (revenue) and EPS.

    Data:
    ${formatGrowthDataForPrompt(trends)}
    `;

    // FIX: Switched to Gemini for analysis.
    return fetchGeminiAnalysis(userPrompt, systemInstruction);
};

interface ForecastNarrativeData {
    epsGrowth: number | null;
    lowPe: number | null;
    highPe: number | null;
    lowPrice: number | null;
    highPrice: number | null;
    lowReturn: number | null;
    highReturn: number | null;
}

export const generateReturnForecastNarrative = async (data: ForecastNarrativeData): Promise<string> => {
    const systemInstruction = `
        You are a neutral financial analyst. Your task is to provide a concise, factual, and non-advisory summary of a 5-year stock return projection.
        - The summary must be under 80 words.
        - Mention the assumed EPS growth rate, the historical P/E range used, the resulting 5-year price range, and the implied annual total return range.
        - Maintain a neutral tone. The output is for informational purposes and is not a recommendation.
        - Start the summary directly, without any preamble.
    `;
    
    const userPrompt = `
        Generate a summary based on the following data:
        - Assumed EPS Growth Rate: ${data.epsGrowth?.toFixed(1) ?? 'N/A'}%
        - P/E Range Used: ${data.lowPe?.toFixed(1) ?? 'N/A'}x to ${data.highPe?.toFixed(1) ?? 'N/A'}x
        - Estimated 5-Year Price Range: $${data.lowPrice?.toFixed(2) ?? 'N/A'} to $${data.highPrice?.toFixed(2) ?? 'N/A'}
        - Implied Annual Total Return Range: ${data.lowReturn?.toFixed(1) ?? 'N/A'}% to ${data.highReturn?.toFixed(1) ?? 'N/A'}%
    `;

    // FIX: Switched to Gemini for analysis.
    return fetchGeminiAnalysis(userPrompt, systemInstruction);
};

// FIX: Added helper function to format report data for the plain-english summary prompt.
const formatReportDataForPrompt = (data: Omit<ReportData, 'plainEnglish'>): string => {
    const simplifiedData = {
        ticker: data.ticker,
        companyName: data.snapshot.name,
        sector: data.snapshot.sector,
        description: data.snapshot.summary,
        keyMetrics: {
            marketCap: data.snapshot.marketCap,
            dividendYieldPct: data.snapshot.dividendYieldPct,
            salesCagr5Pct: data.growthQuality.salesCagr5Pct,
            epsCagr5Pct: data.growthQuality.epsCagr5Pct,
            roe5yAvgPct: data.growthQuality.roe5yAvgPct,
            debtToCapitalPct: data.growthQuality.debtToCapitalPct,
            piotroskiScore: data.financialHealth.piotroskiScore,
            altmanZScore: data.financialHealth.altmanZScore,
            peCurrent: data.valuation.peCurrent,
            relativeValuePct: data.valuation.relativeValuePct,
        },
        buySellSignal: {
          signal: data.buySellSignal.signal,
          summary: data.buySellSignal.summary,
        },
    };
    return JSON.stringify(simplifiedData, null, 2);
};

// FIX: Added function to generate a plain-english summary for the entire report.
export const generatePlainEnglishSummary = async (reportData: Omit<ReportData, 'plainEnglish'>): Promise<string> => {
    const systemInstruction = `
        You are a seasoned financial analyst writing for an executive summary. Your audience is smart but busy.
        Your goal is to provide a concise, plain-english summary of a stock's health and potential, based on the provided data.
        - Start with a direct, one-sentence conclusion about the company's investment profile (e.g., "This appears to be a high-quality company trading at a fair price.").
        - Follow up with 2-3 sentences explaining the key drivers for this conclusion, referencing specific metrics like growth rates, profitability, debt, and valuation.
        - The entire summary must be under 100 words.
        - Do not use markdown or complex formatting. Just a single paragraph of text.
        - Maintain a neutral, professional tone.
    `;

    const userPrompt = `
        Based on the following financial report data for ${reportData.ticker}, generate a plain-english summary.

        Data:
        ${formatReportDataForPrompt(reportData)}
    `;

    return fetchGeminiAnalysis(userPrompt, systemInstruction);
};
