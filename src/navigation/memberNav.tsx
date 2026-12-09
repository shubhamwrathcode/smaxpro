import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

type MemberNavValue = {
  path: string;
  customTitle?: string;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  go: (path: string, title?: string) => void;
};

const MemberNavContext = createContext<MemberNavValue | null>(null);

export function MemberNavProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState('/app/dashboard');
  const [customTitle, setCustomTitle] = useState<string | undefined>();
  const [menuOpen, setMenuOpen] = useState(false);

  const go = useCallback((next: string, title?: string) => {
    setPath(next);
    setCustomTitle(title);
    setMenuOpen(false);
  }, []);

  const value = useMemo(
    () => ({ path, customTitle, menuOpen, setMenuOpen, go }),
    [path, customTitle, menuOpen, go],
  );

  return <MemberNavContext.Provider value={value}>{children}</MemberNavContext.Provider>;
}

export function useMemberNav() {
  const value = useContext(MemberNavContext);
  if (!value) throw new Error('useMemberNav must be used within MemberNavProvider');
  return value;
}
