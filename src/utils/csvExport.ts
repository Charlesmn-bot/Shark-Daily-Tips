import { DailySharkCard } from '../types/shark';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCardToCsv(card: DailySharkCard): void {
  const headers = [
    'Date',
    'Slip #',
    'Tier',
    'Stake (KES)',
    'Kick-Off (EAT)',
    'Match',
    'Primary Market Selection',
    'Best Safer Alternative',
    'Total Slip Odds',
    'Confidence Rating',
    'Status',
    'Shark Rationale',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const slip of card.slips) {
    const payoutPotential = Math.round(slip.stakeKES * slip.totalSlipOdds);
    void payoutPotential;

    if (slip.legs.length === 0) {
      rows.push(
        [
          card.dateEAT,
          `Slip ${slip.slipNumber}`,
          slip.tierName,
          slip.stakeKES,
          '—',
          '—',
          '—',
          '—',
          slip.totalSlipOdds.toFixed(2),
          slip.confidenceRating,
          slip.status,
          'No legs recorded',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      continue;
    }

    for (const leg of slip.legs) {
      rows.push(
        [
          leg.date || card.dateEAT,
          `Slip ${slip.slipNumber}`,
          slip.tierName,
          slip.stakeKES,
          leg.kickoffEAT,
          leg.match,
          leg.primarySelection,
          leg.saferAlternative,
          slip.totalSlipOdds.toFixed(2),
          slip.confidenceRating,
          slip.status,
          leg.rationale,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  const csvContent = `\uFEFF${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `shark-card-${card.dateEAT}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
