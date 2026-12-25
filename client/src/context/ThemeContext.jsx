import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('campussplit_theme');
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    // Default to Luxury Charcoal Black & Champagne Gold dark identity
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    if (theme === 'dark') {
      root.classList.add('dark');
      if (body) body.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      if (body) body.classList.remove('dark');
      root.style.colorScheme = 'light';
    }

    // Keep browser chrome & iOS/Android status bar color synced with active theme
    const statusColor = theme === 'dark' ? '#1B1B1B' : '#FFFFFF';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      if (!meta.hasAttribute('media')) {
        meta.setAttribute('content', statusColor);
      }
    });
    let dynamicMeta = document.querySelector('meta[name="theme-color"][data-dynamic="true"]');
    if (!dynamicMeta) {
      dynamicMeta = document.createElement('meta');
      dynamicMeta.setAttribute('name', 'theme-color');
      dynamicMeta.setAttribute('data-dynamic', 'true');
      document.head.appendChild(dynamicMeta);
    }
    dynamicMeta.setAttribute('content', statusColor);

    const iosBarMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (iosBarMeta) {
      iosBarMeta.setAttribute('content', theme === 'dark' ? 'black' : 'default');
    }
    localStorage.setItem('campussplit_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (newTheme) => {
    if (newTheme === 'dark' || newTheme === 'light') {
      setThemeState(newTheme);
    }
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === 'dark',
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
