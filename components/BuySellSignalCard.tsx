import React, { useState } from 'react';
import type { BuySellSignal, ScoreCriterion } from '../types';

interface BuySellSignalCardProps {
  data: BuySellSignal;
}

const getSignalColorClasses = (signal: BuySellSignal['signal']): { bg: string, text: string, border: string } => {
  switch (signal) {
    case 'Strong Buy':
      return { bg: 'bg-green-500/10', text: 'text-green-400', border: 'border-green-500/50' };
    case 'Buy':
      return { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/50' };
    case 'Hold':
      return { bg: 'bg-yellow-500/10', text: 'text-yellow-400', border: 'border-yellow-500/50' };
    case 'Consider Selling':
      return { bg: 'bg-orange-500/10', text: 'text-orange-400', border: 'border-orange-500/50' };
    case 'Strong Sell':
      return { bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/50' };
    default:
      return { bg: 'bg-gray-700', text: 'text-gray-300', border: 'border-gray-600' };
  }
};

const ScoreBar: React.FC<{ score: number; maxScore: number; label: string }> = ({ score, maxScore, label }) => (
    <div>
        <div className="flex justify-between items-center mb-1">
            <p className="text-sm text-gray-300">{label}</p>
            <p className="text-sm font-semibold text-white">{score} / {maxScore}</p>
        </div>
        <div className="w-full bg-gray-700 rounded-full h-2">
            <div className="bg-cyan-500 h-2 rounded-full" style={{ width: `${(score / maxScore) * 100}%` }}></div>
        </div>
    </div>
);

const CriterionRow: React.FC<{ criterion: ScoreCriterion }> = ({ criterion }) => (
    <div className="flex justify-between items-center text-sm py-1.5">
        <div className="flex items-center">
            <span className={`mr-3 w-4 h-4 flex items-center justify-center rounded-full text-xs font-bold ${criterion.met ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                {criterion.met ? '✓' : '✗'}
            </span>
            <span className="text-gray-300">{criterion.criterion}</span>
        </div>
        <div className="text-right">
            <span className="font-mono text-gray-400">{criterion.value}</span>
        </div>
    </div>
);

export const BuySellSignalCard: React.FC<BuySellSignalCardProps> = ({ data }) => {
  const { signal, score, growthScore, healthScore, valuationScore, summary, breakdown } = data;
  const [isExpanded, setIsExpanded] = useState(false);
  const colors = getSignalColorClasses(signal);

  return (
    <div className={`p-6 rounded-lg border ${colors.border} ${colors.bg} shadow-lg transition-all duration-300`}>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div className="md:w-1/3 text-center md:text-left mb-4 md:mb-0">
          <p className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Overall Signal</p>
          <h2 className={`text-4xl lg:text-5xl font-extrabold ${colors.text}`}>{signal}</h2>
          <p className="text-lg font-bold text-white mt-1">Score: {score} / 10</p>
        </div>
        
        <div className="md:w-px bg-gray-700 self-stretch mx-6 hidden md:block"></div>

        <div className="flex-1 space-y-4">
            <p className="text-gray-300 text-sm italic text-center md:text-left">"{summary}"</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <ScoreBar score={growthScore} maxScore={3} label="Growth" />
                <ScoreBar score={healthScore} maxScore={3} label="Health" />
                <ScoreBar score={valuationScore} maxScore={4} label="Valuation/Reward" />
            </div>
        </div>
      </div>

      <div className="mt-4 border-t border-gray-700/50">
        <button 
          onClick={() => setIsExpanded(!isExpanded)} 
          className="w-full text-center text-sm font-semibold text-cyan-400 hover:text-cyan-300 py-2 flex items-center justify-center"
          aria-expanded={isExpanded}
        >
          {isExpanded ? 'Hide Details' : 'Show Score Reasoning'}
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ml-2 transform transition-transform duration-300 ${isExpanded ? 'rotate-180' : 'rotate-0'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-gray-700/50 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div>
                <h4 className="font-bold text-white mb-2">Growth ({growthScore}/3)</h4>
                <div className="space-y-1">
                    {breakdown.growth.map((c, i) => <CriterionRow key={i} criterion={c} />)}
                </div>
            </div>

            <div>
                <h4 className="font-bold text-white mb-2">Health ({healthScore}/3)</h4>
                <div className="space-y-1">
                    {breakdown.health.map((c, i) => <CriterionRow key={i} criterion={c} />)}
                </div>
            </div>

            <div>
                <h4 className="font-bold text-white mb-2">Valuation ({valuationScore}/4)</h4>
                <div className="space-y-1">
                    {breakdown.valuation.map((c, i) => <CriterionRow key={i} criterion={c} />)}
                </div>
            </div>

          </div>
        </div>
      )}
      <style>{`
        .animate-fade-in {
          animation: fadeIn 0.5s ease-in-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};