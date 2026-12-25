# rpa-automation

Reads bank statement PDFs (Stone and Nubank), turns the incoming payments into planned sales, registers the approved ones in the MapOS ERP and issues the NFC-e (Brazil's electronic consumer receipt). It runs from the command line or through a Telegram bot.

Nothing is sent to the ERP by default: `launch` and `nfce` only simulate until you confirm.

## How it works

```mermaid
flowchart LR
    A[Statement PDFs] --> B[Parse and classify entries]
    B --> C[Plan sales]
    C --> D{Status}
    D -- check / review --> E[Human review]
    E --> F[Simulate launch]
    D -- ok --> F
    F -- confirm --> G[Register in MapOS]
    G --> H[Simulate NFC-e]
    H -- confirm --> I[Issue NFC-e]
```

1. **Parse:** reads each PDF, detects the bank and classifies every entry. Transfers from the owner, loans and investment income are left out.
2. **Plan:** card and meal voucher payments arrive with fees already deducted, so the original amount is estimated from the configured fee rates.
3. **Suggest items:** bank statements don't say what was sold. The planner suggests catalog items that match the amount, and may adjust a unit price within a set limit. **These are suggestions, not a record of the sale: check them against the real sale before issuing a receipt.**
4. **Review:** sales the planner resolves are marked `ok` automatically, including their suggested items. Those with an uncertain amount are marked `check`, and those it can't resolve are marked `review`. These two are not launched until someone approves it.
5. **Launch and issue:** registers the sales, then issues the receipts.

### Safeguards

- Sales already launched are recorded, so they are never launched twice.
- Before launching, sales already in the ERP with the same date and amount are held as possible duplicates.
- Amounts are compared in cents, which avoids floating-point errors.
- The Telegram bot only answers allowed chat IDs, and the webhook checks a secret token.

## Stack

TypeScript, Node.js 22+, PostgreSQL (optional), pdf.js, Pino, Jest and Biome.

The code uses constructor injection and is organized by module (`statements`, `planning`, `launch`, `mapos`, `nfce`, `storage`, `telegram`). Storage sits behind one interface, with file, PostgreSQL and in-memory versions.

## Getting started

```bash
npm install
cp .env.example .env
cp data/catalog.example.json data/catalog.json
cp data/settings.example.json data/settings.json
```

Then:

1. Fill in `.env`.
2. Put your products in `data/catalog.json`. Each `id` must be the product's id in MapOS.
3. Set your card and meal voucher fees in `data/settings.json`.
4. Put the statement PDFs in `data/statements/`.

Customer data stays in `data/`, which is ignored by git except for the example files.

### Command line

```bash
npm run plan                  # reads the PDFs, writes plan.json and plan.csv to data/output/
npm run launch                # simulates the launch
npm run launch -- --confirm   # registers the approved sales
npm run nfce                  # simulates issuing the receipts
npm run nfce -- --confirm     # issues them (add --no-email to skip the email)
```

- To approve a sale, change its `status` to `ok` in `plan.json`.
- `plan` won't replace an existing plan unless you add `--overwrite`.
- An approved sale without `items` gets a new suggestion at launch.

### Telegram bot

```bash
npm run bot
```

Send the statement PDFs in the chat and use the buttons to plan, review, simulate and confirm. To correct an amount, reply to that sale's message with the right value. The bot's messages are in Portuguese.

| Command | Action |
| --- | --- |
| `/plano` | Generate the plan |
| `/pendentes` | List sales waiting for review |
| `/lancar` | Simulate the launch |
| `/nfce` | Simulate the receipts |
| `/limpar` | Discard the statements received |
| `/backup` | Export all data as JSON |

If `TELEGRAM_ALLOWED_CHAT_IDS` is empty, the bot replies with the chat ID so you can add it.

## Configuration

| Variable | Description |
| --- | --- |
| `BASE_URL`, `EMAIL`, `PASSWORD` | MapOS address and login |
| `NFCE_EMAIL` | Address that receives the receipts (defaults to `EMAIL`) |
| `OWN_PAYERS` | Owner names, separated by commas, whose transfers are not sales |
| `DATABASE_URL` | PostgreSQL connection. Without it, data is stored in files |
| `TELEGRAM_BOT_TOKEN` | Token from [@BotFather](https://t.me/BotFather) |
| `TELEGRAM_ALLOWED_CHAT_IDS` | Chat IDs allowed to use the bot, separated by commas |
| `TELEGRAM_WEBHOOK_URL`, `TELEGRAM_WEBHOOK_SECRET` | Webhook mode only. Without a URL, the bot uses polling |

## Deployment

`render.yaml` describes a free [Render](https://render.com) web service, which can use a free [Neon](https://neon.com) PostgreSQL database.

1. Set `DATABASE_URL` in `.env` and run `npm run push-data` to copy your local data to the database.
2. Create a Render Blueprint from this repository and fill in the variables it asks for.

Render generates the webhook secret, and the bot registers its own webhook on startup. On the free plan the service sleeps when idle, so the first message can take about a minute.

## Development

```bash
npm test
npm run typecheck
npm run lint
npm run format
```
