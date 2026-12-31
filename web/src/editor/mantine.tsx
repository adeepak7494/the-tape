'use client';

import { createTheme, MantineProvider } from '@mantine/core';

const theme = createTheme({
  primaryColor: 'tape',
  primaryShade: 7,
  colors: {
    tape: ['#FBEAE9', '#F5D2CF', '#EBA59F', '#E0766D', '#D64F44', '#CC382C', '#C02C23', '#B3261E', '#8F1D17', '#701611'],
  },
  fontFamily: 'var(--font-inter), system-ui, sans-serif',
  headings: { fontFamily: 'var(--font-newsreader), Georgia, serif' },
  defaultRadius: 'md',
});

export function EditorTheme({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} forceColorScheme="light">
      {children}
    </MantineProvider>
  );
}
