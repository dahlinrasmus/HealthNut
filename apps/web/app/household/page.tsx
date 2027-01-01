import Link from "next/link";
import sv from "../../messages/sv.json";
import { createClient } from "../../lib/supabase";
import { SubmitButton } from "../submit-button";
import { createInvite, joinHousehold, removeMember } from "./actions";

const ERRORS = ["invalid_code", "has_members", "already_member", "save"] as const;

interface Member {
  user_id: string;
  email: string | null;
  role: "owner" | "member";
  is_me: boolean;
}

export default async function HouseholdPage({ searchParams }: { searchParams: Promise<{ code?: string; error?: string }> }) {
  const { code, error } = await searchParams;
  const shown = code && /^[0-9A-F]{10}$/.test(code) ? code : null;
  const problem = ERRORS.find((key) => key === error);
  const supabase = await createClient();
  const result = await supabase.rpc("household_overview");
  if (result.error) console.error("reading household failed", result.error.message);
  const members = (result.data ?? []) as Member[];
  const me = members.find((member) => member.is_me);

  return (
    <main>
      <p><Link href="/">← {sv.scan.back}</Link></p>
      <h1>{sv.household.title}</h1>
      {problem && <p className="error" role="alert">{sv.household.errors[problem]}</p>}
      {result.error && (
        <p className="error" role="alert">
          {sv.household.failed} ({sv.login.errorCode}: {result.error.code})
        </p>
      )}

      <ul>
        {members.map((member) => (
          <li key={member.user_id}>
            <div>
              <strong>{member.email}</strong>
              {member.is_me && ` (${sv.household.you})`} · {sv.household.roles[member.role]}
            </div>
            {me?.role === "owner" && member.role === "member" && (
              <details>
                <summary>{sv.recipes.remove}</summary>
                <form action={removeMember}>
                  <input type="hidden" name="userId" value={member.user_id} />
                  <SubmitButton label={sv.household.confirmRemove} />
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>

      {me?.role === "owner" && (
        <section>
          <h2>{sv.household.invite}</h2>
          {shown ? (
            <>
              <p className="code">{shown}</p>
              <p>{sv.household.codeHint}</p>
            </>
          ) : (
            <form action={createInvite}>
              <SubmitButton label={sv.household.createCode} />
            </form>
          )}
        </section>
      )}

      {me?.role === "owner" && members.length === 1 && (
        <section>
          <h2>{sv.household.join}</h2>
          <p><small>{sv.household.joinHint}</small></p>
          <form action={joinHousehold}>
            <input name="code" maxLength={40} required autoCapitalize="characters" autoComplete="off" placeholder={sv.household.code} aria-label={sv.household.code} />
            <SubmitButton label={sv.household.joinButton} />
          </form>
        </section>
      )}

      {me?.role === "member" && (
        <details>
          <summary>{sv.household.leave}</summary>
          <p>{sv.household.leaveHint}</p>
          <form action={removeMember}>
            <SubmitButton label={sv.household.confirmLeave} />
          </form>
        </details>
      )}
    </main>
  );
}
