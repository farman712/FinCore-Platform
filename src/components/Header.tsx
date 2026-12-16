import {ArrowLeftRight} from 'lucide-react';
import type {FineCoreTab} from '../types/fincore';

interface HeaderProps {
  activeTab: FineCoreTab;
  onSelectTab: (tab: FineCoreTab) => void;
  onOpenTransfer: () => void;
}

const NAV_ITEMS: Array<{id: FineCoreTab; label: string}> = [
  {id: 'overview', label: 'Overview'},
  {id: 'ledger', label: 'Ledger'},
  {id: 'payments', label: 'Payments'},
  {id: 'operations', label: 'Operations'},
  {id: 'copilot', label: 'AI Copilot'},
];

export function Header({
  activeTab,
  onSelectTab,
  onOpenTransfer,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        <a
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('overview');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          FinCore
        </a>

        <nav aria-label="Primary" className="flex items-center gap-6 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  isActive
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenTransfer}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Transfer</span>
          </button>
        </div>
      </div>
    </header>
  );
}
