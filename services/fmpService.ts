import { FMP_API_BASE_URL, FMP_API_KEY } from '../constants';
import type { FmpRawData, FmpHistoricalPrice, FmpIntradayPrice } from '../types';

async function fetchFmp<T,>(endpoint: string): Promise<T | null> {
  // Directly address the user's concern: check if the API key exists.
  if (!FMP_API_KEY) {
    const errorMsg = "FMP API Key is missing. Please ensure the API_KEY environment variable is set.";
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  try {
    const isFullUrl = endpoint.startsWith('http');
    let url: string;

    const separator = endpoint.includes('?') ? '&' : '?';
    const urlWithKey = `${endpoint}${separator}apikey=${FMP_API_KEY}`;

    if (isFullUrl) {
      url = urlWithKey;
    } else {
      url = `${FMP_API_BASE_URL}/${urlWithKey}`;
    }
    
    const response = await fetch(url);
    if (!response.ok) {
      console.error(`Failed to fetch ${endpoint}: ${response.status} ${response.statusText}`);
      return null;
    }
    const data = await response.json();
    if (Array.isArray(data) && data.length === 0) {
      return null;
    }
    if (typeof data === 'object' && data !== null && 'Error Message' in data) {
      console.error(`FMP API Error for ${endpoint}:`, (data as any)['Error Message']);
      return null;
    }
    return data;
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error);
    return null;
  }
}

export const fetchStockData = async (ticker: string): Promise<Omit<FmpRawData, 'history'> | null> => {
  const upperTicker = ticker.toUpperCase();

  // Corrected endpoints to use FMP v3 format (ticker as path param)
  const endpoints = [
    `profile/${upperTicker}`,
    `quote/${upperTicker}`,
    `income-statement/${upperTicker}?period=annual&limit=15`,
    `balance-sheet-statement/${upperTicker}?period=annual&limit=10`,
    `balance-sheet-statement/${upperTicker}?period=quarter&limit=10`,
    `ratios/${upperTicker}?period=annual&limit=10`,
    `analyst-estimates/${upperTicker}?period=annual`,
    // Removed score endpoint - v4 specific. This data is in other v3 endpoints.
    `revenue-segmentation/${upperTicker}?period=annual`,
    `cash-flow-statement/${upperTicker}?period=annual&limit=10`,
    `key-metrics/${upperTicker}?period=annual&limit=10`,
    `key-metrics-ttm/${upperTicker}`,
  ];
  
  const [profile, quote, income, balance, balanceQuarterly, ratios, estimates, revenueSegmentation, cashFlow, keyMetrics, keyMetricsTTM] = await Promise.all(endpoints.map(ep => fetchFmp(ep)));

  if (!profile || (Array.isArray(profile) && profile.length === 0)) {
    throw new Error(`Could not find data for ticker "${upperTicker}". Please check the ticker symbol.`);
  }

  return {
    profile,
    quote,
    income,
    balance,
    balanceQuarterly,
    ratios,
    estimates,
    score: [], // Provide empty array for score as it's no longer fetched separately
    revenueSegmentation,
    cashFlow,
    keyMetrics,
    keyMetricsTTM,
  } as Omit<FmpRawData, 'history'>;
};

// Updated to use FMP API v3 endpoint ('historical-price-full') and its response structure.
export const fetchHistoricalData = async (ticker: string, from: string): Promise<FmpHistoricalPrice[] | null> => {
    const data = await fetchFmp<{ historical: FmpHistoricalPrice[] }>(`historical-price-full/${ticker.toUpperCase()}?from=${from}`);
    if (!data?.historical) {
      return null;
    }
    return data.historical;
};

export const fetchIntradayData = async (ticker: string): Promise<FmpIntradayPrice[] | null> => {
    return await fetchFmp<FmpIntradayPrice[]>(`historical-chart/5min/${ticker.toUpperCase()}`);
};