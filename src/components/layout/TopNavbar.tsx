import React from 'react';

export type TabId = 'tv' | 'deportes' | 'destacados' | 'peliculas' | 'series' | 'kids' | 'anime' | 'explorar' | 'adultos';

export interface TabItem {
  id: TabId;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

export const TABS: TabItem[] = [
  {
    id: 'tv',
    label: 'TV',
    icon: (
      <svg viewBox="0 0 33 33" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4">
        <rect x="3.5" y="7" width="26" height="17" rx="2.5" />
        <path d="M11 24.5v3h11v-3" />
      </svg>
    )
  }
];

/** "+18": only when the adult section is enabled in Perfil › Bloqueo; opens the section after the PIN */
export const ADULT_TAB: TabItem = {
  id: 'adultos',
  label: '+18',
  icon: (
    <svg viewBox="0 0 33 33" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4">
      <rect x="7" y="14" width="19" height="14" rx="2.5" />
      <path d="M11 14v-3.5a5.5 5.5 0 0 1 11 0V14" />
    </svg>
  )
};

/** The header's tabs: without the ones hidden in Perfil › Pestañas, plus "+18" when enabled */
export function getTabs(adultEnabled: boolean, hidden: TabId[] = []): TabItem[] {
  const shown = TABS.filter(t => hidden.indexOf(t.id) < 0);
  return adultEnabled ? [...shown, ADULT_TAB] : shown;
}

interface TopNavbarProps {
  selectedTab: TabId;
  focusedIndex: number | null;
  onSelectTab: (tab: TabId) => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  selectedTab,
  focusedIndex,
  onSelectTab
}) => {
  return (
    <nav className="top-navbar">
      <div className="navbar-track">
        {TABS.map((tab, idx) => {
          const isSelected = selectedTab === tab.id;
          const isFocused = focusedIndex === idx;

          return (
            <button
              key={tab.id}
              className={`nav-tab-btn ${isSelected ? 'is-selected' : ''} ${isFocused ? 'is-focused' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              <span className="nav-tab-icon">{tab.icon}</span>
              <span className="nav-tab-label">{tab.label}</span>
              {tab.badge && <span className="nav-tab-badge">{tab.badge}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
