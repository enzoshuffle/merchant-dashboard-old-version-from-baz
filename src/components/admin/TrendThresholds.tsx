
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TREND_THRESHOLDS } from '@/services/merchantDataService';

export const TrendThresholds = () => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Message Trend Thresholds</CardTitle>
        <p className="text-sm text-gray-600">
          These ranges determine when positive, neutral, or negative messages are shown
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-2">
              ROI Percentage
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-600">Positive:</span>
                <span>≥ {TREND_THRESHOLDS.roi.positive}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-yellow-600">Neutral:</span>
                <span>{TREND_THRESHOLDS.roi.negative}% - {TREND_THRESHOLDS.roi.positive}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-red-600">Negative:</span>
                <span>≤ {TREND_THRESHOLDS.roi.negative}%</span>
              </div>
            </div>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-2">
              Weekly Spend
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-600">Positive:</span>
                <span>≥ £{TREND_THRESHOLDS.weekly_spend.positive.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-yellow-600">Neutral:</span>
                <span>£{TREND_THRESHOLDS.weekly_spend.negative} - £{TREND_THRESHOLDS.weekly_spend.positive}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-red-600">Negative:</span>
                <span>≤ £{TREND_THRESHOLDS.weekly_spend.negative}</span>
              </div>
            </div>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-2">
              Weekly Visits
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-600">Positive:</span>
                <span>≥ {TREND_THRESHOLDS.weekly_visits.positive}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-yellow-600">Neutral:</span>
                <span>{TREND_THRESHOLDS.weekly_visits.negative} - {TREND_THRESHOLDS.weekly_visits.positive}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-red-600">Negative:</span>
                <span>≤ {TREND_THRESHOLDS.weekly_visits.negative}</span>
              </div>
            </div>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-sm uppercase tracking-wide text-gray-700 mb-2">
              New Profiles
            </h4>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-green-600">Positive:</span>
                <span>≥ {TREND_THRESHOLDS.profiles.positive}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-yellow-600">Neutral:</span>
                <span>{TREND_THRESHOLDS.profiles.negative} - {TREND_THRESHOLDS.profiles.positive}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-red-600">Negative:</span>
                <span>≤ {TREND_THRESHOLDS.profiles.negative}</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
