# Codex configuration

## Purpose

Define how Codex discovers and uses the canonical `do-muse` skill from `plugins/Muse/`.

## Ownership

This file owns Codex-specific installation, discovery, invocation, output location, and browser constraints.

## Local Contracts

- Install the skill under `~/.agents/skills/do-muse`; Codex scans that user-level Agent Skills directory and follows symlinked skill folders.
- Keep the native plugin manifest at `plugins/Muse/.codex-plugin/plugin.json` and the Codex marketplace at `.agents/plugins/marketplace.json`.
- Treat command markdown under `plugins/Muse/commands/` as workflow reference material, not a Codex prompt-install contract.
- Use the shared request from `plugins/Muse/skills/do-muse/references/invocation.md`; that file is the only owner of host-native explicit syntax.
- Write pages to `.agents/diagrams/<slug>/page.mdx` and open them with `muse open`; opening the browser may depend on sandbox permissions.
- `muse open` starts a background server on `127.0.0.1` and keeps its record in `~/.muse`. Codex's `workspace-write` sandbox blocks both. Either approve running `muse` outside the sandbox when asked, or add this to `~/.codex/config.toml`:

  ```toml
  [sandbox_workspace_write]
  network_access = true
  writable_roots = ["/Users/<you>/.muse"]
  ```

  A server that Codex started in its sandbox can write only where Codex can. If another agent is refused, run `muse stop` and open the document again.
- The optional HTML sharing helper is `plugins/Muse/skills/do-muse/scripts/share.sh`; it requires the Vercel CLI and an authenticated session.

## Work Guidance

Ask `Use do-muse to <task>`. Codex may also select `do-muse` for a natural-language request for a diagram, visual explainer, diff review, plan review, slide deck, or complex table.

## Verification

The review loop (open, wait, edit, reply, resolve, approve) passed with codex-cli 0.160.0 and these settings on 2026-12-29.

## Child DOX Index
