// Clerk, around the whole site (only when there's a key for it).
import { useEffect } from 'react';
import { ClerkProvider, useAuth, useClerk } from '@clerk/react';
import { CLERK_KEY, connect } from '../account.js';
import { useLight } from '../theme.js';

const LOOK = {
  dark: { colorBackground: '#1a1a20', colorForeground: '#f0f0f1', colorMutedForeground: '#c4c5cc', colorNeutral: '#ffffff', colorPrimary: '#f0f0f1', colorPrimaryForeground: '#101115', colorInput: '#26272d', colorInputForeground: '#f0f0f1' },
  light: { colorPrimary: '#26272c' },
};

function Connect() {
  const clerk = useClerk();
  const { isLoaded, userId, getToken } = useAuth();
  useEffect(() => { if (isLoaded) connect(clerk, getToken, userId || null); }, [isLoaded, userId, clerk, getToken]);
  return null;
}

export default function Account({ children }) {
  const light = useLight();
  return (
    <ClerkProvider publishableKey={CLERK_KEY} appearance={{ variables: { ...LOOK[light ? 'light' : 'dark'], borderRadius: '14px' } }}>
      <Connect />
      {children}
    </ClerkProvider>
  );
}
