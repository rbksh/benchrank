'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { MetricPoint } from '@/data/demoData';

const DynamicChart = dynamic(() => import('./LatencyChartInner'), { ssr: false });

interface LatencyChartProps {
  data: MetricPoint[];
}

export default function LatencyChart({ data }: LatencyChartProps) {
  return <DynamicChart data={data} />;
}
