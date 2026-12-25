import { useEffect } from 'react';

interface ShortcutActions {
  onCommandPalette: () => void;
  onToggleSidebar: () => void;
  onToggleInspector: () => void;
  onNewQuery: () => void;
  onCloseTab: () => void;
}

export function useGlobalShortcuts({
  onCommandPalette,
  onToggleSidebar,
  onToggleInspector,
  onNewQuery,
  onCloseTab,
}: ShortcutActions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;

      switch (event.key.toLowerCase()) {
        case 'k':
          event.preventDefault();
          onCommandPalette();
          break;
        case 'b':
          event.preventDefault();
          onToggleSidebar();
          break;
        case 'i':
          event.preventDefault();
          onToggleInspector();
          break;
        case 't':
          event.preventDefault();
          onNewQuery();
          break;
        case 'w':
          event.preventDefault();
          onCloseTab();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCommandPalette, onToggleSidebar, onToggleInspector, onNewQuery, onCloseTab]);
}
