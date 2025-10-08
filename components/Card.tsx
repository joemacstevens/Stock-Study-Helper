
import React from 'react';

interface CardProps {
  title: string;
  children: React.ReactNode;
  gridCols?: string;
  footer?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ title, children, gridCols = 'grid-cols-2 md:grid-cols-3', footer }) => {
  return (
    <div className="bg-gray-800 rounded-lg p-6 shadow-lg border border-gray-700">
      <h2 className="text-xl font-bold text-cyan-400 mb-4">{title}</h2>
      <div className={`grid ${gridCols} gap-6`}>
        {children}
      </div>
      {footer && (
        <div className="text-xs italic text-gray-400 mt-6 border-t border-gray-700 pt-3">
          <span className="font-bold">Why it matters:</span> {footer}
        </div>
      )}
    </div>
  );
};