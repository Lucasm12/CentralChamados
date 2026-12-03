import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { readSupabaseEnv } from '@/lib/env';
import { ConfigMissingPage } from '@/pages/ConfigMissingPage';
import './index.css';

const root = createRoot(document.getElementById('root')!);

function render(node: ReactNode) {
  root.render(<StrictMode>{node}</StrictMode>);
}

// O app (e o cliente do Supabase) só carrega com as variáveis configuradas.
if (readSupabaseEnv()) {
  const { App } = await import('./App');
  render(<App />);
} else {
  render(<ConfigMissingPage />);
}
