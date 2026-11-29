import { Link } from "@tanstack/react-router";

/** Shown after the server confirms the account is gone. */
export function AccountDeleted() {
  return (
    <main className="mx-auto max-w-xl px-5 py-16 text-center" data-testid="account-deleted">
      <h1 className="font-display text-3xl font-bold">Your account has been deleted</h1>
      <p className="mt-3 text-muted-foreground">Your sign-in and all your cases, documents, readings and conversations were removed. Stored files are removed too; any that could not be removed right now are retried automatically. This cannot be undone.</p>
      <p className="mt-6"><Link to="/" className="text-primary underline">Back to Gram Saathi</Link> · <Link to="/privacy" className="text-primary underline">Privacy and retention</Link></p>
    </main>
  );
}
