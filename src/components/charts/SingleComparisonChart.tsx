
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
  console.log('SingleComparisonChart props:', { beforeValue, afterValue, title });
  
  return (
    <SimpleValueComparisonChart 
      beforeValue={beforeValue}
      afterValue={afterValue}
      title={title}
    />
  );
};
