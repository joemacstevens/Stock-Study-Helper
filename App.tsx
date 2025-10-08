import React, { useState, useCallback } from 'react';
import { fetchStockData } from './services/fmpService';
import { processFinancialData } from './services/calculationService';
import { Report } from './components/Report';
import type { ReportData } from './types';
import { HistoricalComparisonChart } from './components/HistoricalComparisonChart';
// FIX: Import the new Gemini service function to generate the overall summary.
import { generatePlainEnglishSummary } from './services/geminiService';

const App: React.FC = () => {
  const [ticker, setTicker] = useState<string>('AAPL');
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [comparisonTicker1, setComparisonTicker1] = useState('SPY');
  const [comparisonTicker2, setComparisonTicker2] = useState('QQQ');
  const [tickersToCompare, setTickersToCompare] = useState<{t1: string, t2: string} | null>(null);


  const handleAnalyze = useCallback(async () => {
    if (!ticker) {
      setError('Please enter a stock ticker.');
      return;
    }
    setLoading(true);
    setError(null);
    setReportData(null);
    setTickersToCompare(null);
    try {
      const rawData = await fetchStockData(ticker);
      if (rawData) {
        const processedData = processFinancialData(ticker, rawData);
        // FIX: The original code was missing the `plainEnglish` property, causing a type error.
        // This now calls the Gemini service to generate the summary and creates a complete ReportData object.
        const summary = await generatePlainEnglishSummary(processedData);
        const fullReportData: ReportData = {
          ...processedData,
          plainEnglish: summary,
        };
        setReportData(fullReportData);
      } else {
        throw new Error('No data received from the server.');
      }
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [ticker]);

  const handleCompare = () => {
    if (!comparisonTicker1 || !comparisonTicker2) {
      setError('Please enter two tickers to compare.');
      return;
    }
    setError(null);
    setReportData(null);
    setTickersToCompare({ t1: comparisonTicker1, t2: comparisonTicker2 });
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-cyan-400 tracking-tight">Stock Study Helper</h1>
          <p className="text-gray-400 mt-1">Your personal stock analysis assistant</p>
        </header>

        <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Single Ticker Analysis */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Single Stock Analysis</label>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <input
                  type="text"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
                  placeholder="e.g., AAPL"
                  className="w-full sm:w-auto flex-grow bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-md py-2 px-4 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <button
                  onClick={handleAnalyze}
                  disabled={loading}
                  className="w-full sm:w-auto bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-2 px-6 rounded-md transition-colors disabled:bg-gray-600 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Analyzing...
                    </>
                  ) : (
                    'Analyze'
                  )}
                </button>
              </div>
            </div>
            {/* Ticker Comparison */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Compare Two Stocks</label>
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <input
                  type="text"
                  value={comparisonTicker1}
                  onChange={(e) => setComparisonTicker1(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleCompare()}
                  placeholder="e.g., SPY"
                  className="w-full flex-grow bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-md py-2 px-4 focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
                <input
                  type="text"
                  value={comparisonTicker2}
                  onChange={(e) => setComparisonTicker2(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && handleCompare()}
                  placeholder="e.g., QQQ"
                  className="w-full flex-grow bg-gray-700 text-white placeholder-gray-400 border border-gray-600 rounded-md py-2 px-4 focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
                <button
                  onClick={handleCompare}
                  disabled={loading}
                  className="w-full sm:w-auto bg-pink-500 hover:bg-pink-600 text-white font-bold py-2 px-6 rounded-md transition-colors disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  Compare
                </button>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-8" role="alert">
            <strong className="font-bold">Error: </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {tickersToCompare && (
          <HistoricalComparisonChart ticker1={tickersToCompare.t1} ticker2={tickersToCompare.t2} />
        )}

        {reportData && !loading && (
          <Report data={reportData} />
        )}

        {!reportData && !loading && !error && !tickersToCompare && (
            <div className="text-center py-20">
                <p className="text-gray-500 text-lg">Enter a stock ticker to begin your analysis or compare two tickers.</p>
            </div>
        )}

      </div>
    </div>
  );
};

export default App;