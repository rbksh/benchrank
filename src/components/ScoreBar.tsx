import React from 'react';
import type { Team } from '@/data/demoData';

/** The three parts of a score, end to end on a track that is 1000 points long. */
export default function ScoreBar({ team }: { team: Team }) {
  const parts = [
    { name: 'Speed', points: team.speedScore, className: 'bg-text' },
    { name: 'Stability', points: team.stabilityScore, className: 'bg-dim' },
    { name: 'Accuracy', points: team.accuracyScore, className: 'bg-bid-fill' },
  ];
  return (
    <div className="flex gap-px h-2 bg-ground">
      {parts.map((p) => (
        <span
          key={p.name}
          title={`${p.name}: ${p.points}`}
          className={p.className}
          style={{ width: `${p.points / 10}%` }}
        />
      ))}
    </div>
  );
}
