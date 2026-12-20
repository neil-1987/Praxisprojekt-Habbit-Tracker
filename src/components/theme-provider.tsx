'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'

/** Dark mode follows the operating system (docs/design-system.md): no toggle. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  )
}
