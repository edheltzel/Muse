# Muse in Empryo

Use this when you have Empryo's `show` tool or its `browser` tool. The file on disk stays the record: whatever the reviewer says, on the page, on a card or in the chat, ends up in it.

## Show a document in the chat

1. Run `muse show-view <file>`.
2. Pass the `show` value to the `show` tool as it is.
3. The answers arrive as the user's next message. Save each one before you act on it:
   - an answer to a listed question: `muse record <file> --question <ref> --message "<the option>"`, with the `ref` from `questions` of the card they answered. If the question changed since, or someone else answered it, the command says so: show the card again and ask;
   - anything else, such as an answer in their own words to a question with options: `muse record <file> --message "<their words>"`.
4. Act on it, answer comments with `muse reply`, and show the card again.

Save only what the user wrote, word for word. A card cannot approve a document. For approval, open the page.

## Open the page in the browser panel

1. Start `muse open <file> --no-open --json` in the background. It prints the private address on standard error.
2. Open that address with `browser(action: "open")`.
3. Wait for the command to end and act on its JSON, as in `interactive-plans.md`. The feedback is already in the file.

The address is a key to the page, so do not repeat it in the chat. In the terminal the browser has no window: leave out `--no-open`, and the page opens in the user's own browser.

## The board of plans

`templates/empryo-plans.json` is a morph for the desktop app: a canvas with the plans in `.agents/visual-plans/`, in columns by their `status`, and the recaps beside them. Install it when the user asks for a board:

```bash
mkdir -p .empryo/morphs
cp "$MUSE_SKILL_DIR/templates/empryo-plans.json" .empryo/morphs/muse-plans.json
```

The project has to be the one the window was opened on: Empryo does not load the board of a project that was added to another window. Then the user:

1. turns it on in Cells & Morphs or with `empryo cells on muse-plans`;
2. switches to it with `/canvas` or the **Muse** button in the top bar, which also leads back to the chat;
3. the first time, picks **Muse plans** under Workspace and presses **Use here**.

**Review** on a card starts at once, and the page opens in the browser panel beside the chat, so switch back to see it. Text under **What should change?** is put in the message box of the chat and waits there for **Send**. In Empryo 4.3.1 the cards do not move by themselves: press the refresh button at the top of the board.

`status` in the frontmatter is `draft`, `review` or `approved`. Write `draft` while the plan is unfinished and `review` when you open it. Muse sets it when a review is sent or approved, and back to `review` when anything in an approved plan changes through Muse. An edit by hand does not change it, so check `approvalDigest` before you build. Cards cannot be dragged, because a change to the file after approval would break its digest. A plan over 64 KB does not appear on the board.
