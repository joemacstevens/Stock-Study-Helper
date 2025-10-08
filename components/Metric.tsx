
import React from 'react';

interface MetricProps {
  label: string;
  value: string | number | null | undefined;
  unit?: string;
  color?: string;
  subtext?: string;
}

const formatValue = (value: string | number | null | undefined, unit?: string): string => {
  if (value === null || typeof value === 'undefined') return 'n/a';
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numValue)) return value.toString();

  let formattedValue: string;
  if (Math.abs(numValue) >= 1e12) {
    formattedValue = `${(numValue / 1e12).toFixed(2)}T`;
  } else if (Math.abs(numValue) >= 1e9) {
    formattedValue = `${(numValue / 1e9).toFixed(2)}B`;
  } else if (Math.abs(numValue) >= 1e6) {
    formattedValue = `${(numValue / 1e6).toFixed(2)}M`;
  } else {
    formattedValue = numValue.toLocaleString(undefined, {
      minimumFractionDigits: unit === '%' || unit === 'x' ? 1 : 2,
      maximumFractionDigits: unit === '%' || unit === 'x' ? 1 : 2,
    });
  }

  return unit ? `${formattedValue}${unit}` : formattedValue;
};

export const Metric: React.FC<MetricProps> = ({ label, value, unit, color, subtext }) => {
  const valueColor = color || 'text-white';

  return (
    <div>
      <p className="text-sm text-gray-400">{label}</p>
      <p className={`text-2xl lg:text-3xl font-bold ${valueColor}`}>{formatValue(value, unit)}</p>
      {subtext && <p className="text-xs text-gray-500">{subtext}</p>}
    </div>
  );
};
