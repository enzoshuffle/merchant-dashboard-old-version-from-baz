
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
  console.log('🎯 SingleComparisonChart RENDERED with props:', { beforeValue, afterValue, title });
  console.log('🎯 SingleComparisonChart beforeValue type:', typeof beforeValue);
  console.log('🎯 SingleComparisonChart afterValue type:', typeof afterValue);
  
  return (
    <div>
      <div style={{ background: 'yellow', padding: '10px', margin: '10px' }}>
        DEBUG: SingleComparisonChart - Before: {beforeValue}, After: {afterValue}
      </div>
      <SimpleValueComparisonChart 
        beforeValue={beforeValue}
        afterValue={afterValue}
        title={title}
      />
    </div>
  );
};
