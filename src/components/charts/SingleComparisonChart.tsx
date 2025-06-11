
import React from 'react';
import { SimpleValueComparisonChart } from './SimpleValueComparisonChart';

interface SingleComparisonChartProps {
  beforeValue: number;
  afterValue: number;
  title?: string;
}

export const SingleComparisonChart: React.FC<SingleComparisonChartProps> = ({ 
  beforeValue, 
  afterValue, 
  title = "Value Comparison" 
}) => {
  return (
    <SimpleValueComparisonChart 
      beforeValue={beforeValue}
      afterValue={afterValue}
      title={title}
    />
  );
};
