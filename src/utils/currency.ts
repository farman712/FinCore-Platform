import type {TransactionRecord, TransactionType} from '../types/fincore';

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactUsdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatCurrency(amount: number): string {
  return usdFormatter.format(amount);
}

export function formatCompactCurrency(amount: number): string {
  return compactUsdFormatter.format(amount);
}

export function formatSignedAmount(amount: number, type: TransactionType): string {
  if (type === 'credit') {
    return `+${usdFormatter.format(amount)}`;
  }
  if (type === 'debit') {
    return `-${usdFormatter.format(amount)}`;
  }
  return usdFormatter.format(amount);
}

export function exportTransactionsCsv(transactions: TransactionRecord[]): void {
  const headers = [
    'Date',
    'Reference',
    'Counterparty',
    'Category',
    'Account',
    'Type',
    'Status',
    'Amount',
  ];

  const escapeCell = (value: string | number) => {
    const str = String(value);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = transactions.map((tx) =>
    [
      tx.date,
      tx.reference,
      tx.counterparty,
      tx.category,
      tx.accountName,
      tx.type,
      tx.status,
      tx.type === 'debit' ? -tx.amount : tx.amount,
    ]
      .map(escapeCell)
      .join(','),
  );

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `finecore-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
