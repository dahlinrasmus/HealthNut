import sv from "../../messages/sv.json";
import { signIn } from "../actions";

const MESSAGES = ["signInFailed", "signupFailed", "confirmEmail"] as const;

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const { message } = await searchParams;
  const key = MESSAGES.find((m) => m === message);

  return (
    <main>
      <h1>{sv.login.title}</h1>
      {key && <p role="status">{sv.login[key]}</p>}
      <form action={signIn}>
        <label>
          {sv.login.email}
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          {sv.login.password}
          <input name="password" type="password" autoComplete="current-password" minLength={8} required />
        </label>
        <button name="intent" value="signin">{sv.login.signIn}</button>
        <button name="intent" value="signup">{sv.login.signUp}</button>
      </form>
    </main>
  );
}
