<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Registrar operations live in src/lib/registrar.functions.ts; matric numbers come only from the DB function registrar_next_matric so concurrent saves never collide.
- External deployments (e.g. Vercel) have no Supabase secrets: src/start.ts's `remoteBackendRelay` forwards their server-function calls to the Lovable-hosted app (the only holder of the secrets) and is inert wherever the secrets exist. Never put backend secrets in the client bundle or in external deployments; keep Vercel and Lovable deployments built from the same code so server-function ids match.
