import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';

import { storeApiCredentials, toClientSession } from '@/lib/auth-session';
import { authorizeSpecialist } from '@/lib/server/specialist-login';

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: authorizeSpecialist,
    }),
  ],
  pages: {
    signIn: '/login',
  },
  callbacks: {
    jwt: ({ token, user }) => storeApiCredentials(token, user),
    session: ({ session, token }) => toClientSession(session, token),
  },
  session: {
    strategy: 'jwt',
  },
  secret: process.env.AUTH_SECRET,
});
