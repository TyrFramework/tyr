# Chat

> Experimental: this may change between versions.

`tyr chat` opens a local web page with a chat on one side and a file browser on the other.

```bash
tyr chat ./my-project --split 0.35
# ✔ Chat ready at: http://localhost:4646
```

| Option | What it does | Default |
|---|---|---|
| `[directory]` | Folder to browse. **Write it before the options** | Current folder |
| `--port <n>` | Port. If it's busy, the next free one is used | `4646` |
| `--split <0-1>` | Width of the chat pane | `0.4` |
| `--priority <level>` | Cost and quality of the model: `low`, `mid-low`, `mid`, `mid-high`, `high`, `very-high` | `mid` |
| `--max-priority <level>` | Upper limit for the previous option | `AI_CHAT_MAX_PRIORITY` |

Answers come from the AI vendor set in `~/.tyr/.env`, and need its API key:

```bash
AI_VENDOR=anthropic      # or openai, gemini
ANTHROPIC_API_KEY=...    # or OPENAI_API_KEY, GEMINI_API_KEY
```

Tyr sends the vendor the conversation, the images you attach and the folder's path. It doesn't send
the files in the folder.

Your messages are also printed in the terminal and saved in `~/.tyr/logs/`.

The server only accepts connections from your own computer. It has no password, so any program running
on your computer can use it while it's open.

## Writing your own

The chat doesn't depend on AI. In a command, `chat.onMessage()` decides how to answer:

```typescript
import type { TyrContext } from '@tyrframework/cli';

export default ({ chat, logger }: TyrContext) => {
    return async ([folder = '.']: string[]) => {
        chat.onMessage(async ({ message, history }) => {
            // Decide how to answer: a script, a local model, `aiVendor.complete()`...
            return `Message ${history.length}: ${message.text}`;
        });
        chat.on('message:response', ({ message }) => logger.info(`Replied: ${message.text}`));

        const session = await chat.open(folder, { splitRatio: 0.4 });
        logger.success(`Chat ready at: ${session.url}`);
    };
};
```

To answer with the configured AI vendor, add `aiVendor` to the first line and replace the handler with:

```typescript
chat.onMessage(async ({ message }) => {
    const result = await aiVendor.complete([{ role: 'user', content: message.text }]);
    return result.content;
});
```

[`src/core/sys/chat.ts`](../src/core/sys/chat.ts) is the built-in command, and a longer example of the
same API.
