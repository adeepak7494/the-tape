import { AccountForm } from '@/components/account-form';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Forgot password' };

export default function Page() {
  return <AccountForm kind="forgot" />;
}
