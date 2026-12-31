// Layered styles rank below globals.css, so the public pages keep their own look.
import '@mantine/core/styles.layer.css';
import '@mantine/dates/styles.layer.css';
import { EditorTheme } from '@/editor/mantine';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <EditorTheme>{children}</EditorTheme>;
}
