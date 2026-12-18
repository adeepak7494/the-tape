import { NextResponse } from 'next/server';

const MAX_AGE = 60 * 60 * 24 * 14;

function base() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  };
}

export function setSession(response: NextResponse, name: 'tape_reader' | 'tape_writer', token: string) {
  response.cookies.set(name, token, { ...base(), maxAge: MAX_AGE });
}

export function clearSession(response: NextResponse, name: 'tape_reader' | 'tape_writer') {
  response.cookies.set(name, '', { ...base(), maxAge: 0 });
}
