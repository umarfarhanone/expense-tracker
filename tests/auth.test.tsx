// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** A pretend Supabase: one account, sessions in memory, sync just echoes the data back. */
const auth = vi.hoisted(() => {
  type Cb = (event: string, s: unknown) => void;
  const state = { session: null as null | { user: { id: string; email: string; user_metadata?: Record<string, unknown> } }, cbs: [] as Cb[], confirm: false, signedOut: 0 };
  const emit = (event: string) => state.cbs.forEach((cb) => cb(event, state.session));
  return { state, emit };
});

vi.mock('../src/lib/cloud', () => {
  const { state, emit } = auth;
  const supabase = {
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        state.cbs.push(cb);
        return { data: { subscription: { unsubscribe: () => { state.cbs = state.cbs.filter((x) => x !== cb); } } } };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        if (email !== 'me@example.com' || password !== 'correct-horse') return { error: { message: 'Invalid login credentials' } };
        state.session = { user: { id: 'u1', email } };
        emit('SIGNED_IN');
        return { error: null };
      },
      signUp: async ({ email, options }: { email: string; options?: { data?: Record<string, unknown> } }) => {
        if (state.confirm) return { data: { session: null }, error: null };
        state.session = { user: { id: 'u2', email, user_metadata: options?.data ?? {} } };
        emit('SIGNED_IN');
        return { data: { session: state.session }, error: null };
      },
      signOut: async () => {
        state.session = null;
        state.signedOut++;
        emit('SIGNED_OUT');
      },
      resetPasswordForEmail: async () => ({ error: null }),
      updateUser: async () => ({ error: null }),
    },
    channel: () => ({ on() { return this; }, subscribe() { return this; } }),
    removeChannel: () => {},
  };
  return { supabase, syncOnce: async (_c: unknown, _u: string, local: unknown) => local, SyncConflict: class extends Error {} };
});

import App from '../src/App';
import * as ops from '../src/lib/ops';
import { STORAGE_KEY, emptyData } from '../src/lib/store';

const $ = (s: string) => document.querySelector<HTMLElement>(s);
const type = (s: string, v: string) => fireEvent.change($(s)!, { target: { value: v } });
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  window.confirm = () => true;
});
beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#/';
  auth.state.session = null;
  auth.state.confirm = false;
});
afterEach(cleanup);

describe('login screen', () => {
  it('blocks the app until signed in, refuses a wrong password, then opens the app', async () => {
    render(<App />);
    await flush();
    expect($('#login-email')).not.toBeNull();
    expect($('.sidebar')).toBeNull();

    type('#login-email', 'me@example.com');
    type('#login-pass', 'short');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-error')?.textContent).toMatch(/8 characters/);

    type('#login-pass', 'wrong-password');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-error')?.textContent).toBe('Wrong email or password.');

    type('#login-pass', 'correct-horse');
    await act(async () => { fireEvent.submit($('.login form')!); });
    await flush();
    expect($('#login-email')).toBeNull();
    expect($('.sidebar')).not.toBeNull();
  });

  it('keeps what was on this device when signing in (so it gets uploaded)', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ops.setBalance(emptyData(), 4321)));
    auth.state.session = { user: { id: 'u1', email: 'me@example.com' } };
    render(<App />);
    await flush();
    expect($('.hero-value')?.textContent).toBe('Rs 4,321');
  });

  it('sign-up that needs email confirmation says so', async () => {
    auth.state.confirm = true;
    render(<App />);
    await flush();
    fireEvent.click([...document.querySelectorAll('.login-seg button')][1]);
    type('#login-name', 'Umar');
    type('#login-email', 'new@example.com');
    type('#login-pass', 'a-good-password');
    type('#login-pass2', 'a-good-password');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-msg')?.textContent).toMatch(/confirmation link to new@example.com/);
    // Back on Sign in, ready for after they confirm.
    expect($('#login-name')).toBeNull();
    expect(($('#login-email') as HTMLInputElement).value).toBe('new@example.com');
  });

  it('create account asks for name, email, password and confirm password', async () => {
    render(<App />);
    await flush();
    expect($('#login-name')).toBeNull();
    expect($('#login-pass2')).toBeNull();
    fireEvent.click([...document.querySelectorAll('.login-seg button')][1]);
    expect($('#login-name')).not.toBeNull();
    expect($('#login-pass2')).not.toBeNull();

    type('#login-email', 'new@example.com');
    type('#login-pass', 'a-good-password');
    type('#login-pass2', 'a-good-password');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-error')?.textContent).toBe('Enter your name.');

    type('#login-name', '  Umar  ');
    type('#login-pass2', 'a-different-one');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-error')?.textContent).toMatch(/don't match/);

    type('#login-pass2', 'a-good-password');
    await act(async () => { fireEvent.submit($('.login form')!); });
    await flush();
    expect($('#login-email')).toBeNull();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.userName).toBe('Umar');
  });

  it('signing out clears this device and goes back to the login screen', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ops.setBalance(emptyData(), 999)));
    auth.state.session = { user: { id: 'u1', email: 'me@example.com' } };
    window.location.hash = '#/settings';
    render(<App />);
    await flush();
    await act(async () => { fireEvent.click([...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Sign out'))!); });
    await flush();
    expect($('#login-email')).not.toBeNull();
    expect(ops.balanceOf(JSON.parse(localStorage.getItem(STORAGE_KEY)!))).toBe(0);
  });

  it('forgot password sends a reset link', async () => {
    render(<App />);
    await flush();
    fireEvent.click([...document.querySelectorAll('.login-links button')][0]);
    type('#login-email', 'me@example.com');
    await act(async () => { fireEvent.submit($('.login form')!); });
    expect($('.form-msg')?.textContent).toMatch(/reset|new password/i);
  });
});
