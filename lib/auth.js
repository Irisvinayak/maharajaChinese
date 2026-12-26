import CredentialsProvider from "next-auth/providers/credentials";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { loginSchema } from "@/lib/validators";
import { rateLimit, clientIp } from "@/lib/rateLimit";

export const authOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: { identifier: {}, password: {} },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { identifier, password } = parsed.data;
        const ip = clientIp(req?.headers);
        // 10 tries per 15 min per IP+account, and 30 per IP
        if (!rateLimit(`login:${ip}:${identifier.toLowerCase()}`, 10, 15 * 60 * 1000).ok || !rateLimit(`login-ip:${ip}`, 30, 15 * 60 * 1000).ok) {
          throw new Error("Too many attempts. Try again in a few minutes.");
        }
        await connectDB();
        const user = await User.findOne(
          identifier.includes("@") ? { email: identifier.toLowerCase() } : { phone: identifier }
        );
        if (!user) return null;
        if (!(await bcrypt.compare(password, user.passwordHash))) return null;
        return { id: user._id.toString(), name: user.name, email: user.email || null, phone: user.phone || "", role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.phone = user.phone;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.phone = token.phone;
      return session;
    },
  },
};

export const getSession = () => getServerSession(authOptions);

// Use inside API routes: returns { session } or { error: Response }.
import { fail } from "@/lib/api";

// The login token keeps the role for up to 30 days, so the current role is read from the
// database on every protected request: a demoted admin or a deleted account loses access at once.
async function currentAccount() {
  const session = await getSession();
  if (!session?.user?.id || !/^[a-f\d]{24}$/i.test(session.user.id)) return { error: fail("Please log in", 401) };
  await connectDB();
  const user = await User.findById(session.user.id).select("role").lean();
  if (!user) return { error: fail("Please log in", 401) };
  session.user.role = user.role;
  return { session };
}

export async function requireUser() {
  return currentAccount();
}

export async function requireAdmin() {
  const r = await currentAccount();
  if (r.error) return r;
  if (r.session.user.role !== "admin") return { error: fail("Forbidden", 403) };
  return r;
}
