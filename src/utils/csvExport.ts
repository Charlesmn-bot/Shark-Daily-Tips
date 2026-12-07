import { DailySharkCard, getCardRuns } from '../types/shark';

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
    'Run',
    'Slip #',
    'Tier',
    'Stake (KES)',
    'Kick-Off (EAT)',
    'Match',
    'Primary Market Selection',
    'Leg Odds',
    'Best Safer Alternative',
    'Total Slip Odds',
    'Confidence Rating',
    'Status',
    'Shark Rationale',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];
  const runs = getCardRuns(card);
  const batches =
    runs.length > 0
      ? runs.map((r) => ({ runLabel: `Run ${r.runNumber}`, slips: r.slips }))
      : [{ runLabel: 'Run 1', slips: card.slips }];

  for (const batch of batches) {
    for (const slip of batch.slips) {
      if (slip.legs.length === 0) {
        rows.push(
          [
            card.dateEAT,
            batch.runLabel,
            `Slip ${slip.slipNumber}`,
            slip.tierName,
            slip.stakeKES,
            '—',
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
            batch.runLabel,
            `Slip ${slip.slipNumber}`,
            slip.tierName,
            slip.stakeKES,
            leg.kickoffEAT,
            leg.match,
            leg.primarySelection,
            typeof leg.legOdds === 'number' ? leg.legOdds.toFixed(2) : '—',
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
