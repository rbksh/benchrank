'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { Team } from '@/data/demoData';

const Inner = dynamic(() => import('./ProtocolGroupedBarChartInner'), { ssr: false });

export default function ProtocolGroupedBarChart({ teams }: { teams: Team[] }) {
  return <Inner teams={teams} />;
}
