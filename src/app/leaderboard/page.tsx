import React from 'react';
import SampleHeader from '@/components/SampleHeader';
import Standings from './Standings';

export default function LeaderboardPage() {
  return (
    <main className="flex-1">
      <SampleHeader title="Standings" view="standings" />
      <Standings />
    </main>
  );
}
