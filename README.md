# 🛡️ LaunchGuard

**Is this token launch fair and safe for me?**

LaunchGuard reads a token launch on Meteora's **Dynamic Bonding Curve (DBC)** straight from the Solana blockchain and gives it a grade from **A to F**, in plain English. No charts, no jargon.

It also lets you **launch your own token on devnet** with fair settings already switched on, in one wallet approval, and then shows you your own grade.

- Live app (devnet): https://launchguard-orcin.vercel.app
- Example report ($GOF, launched from Phantom on devnet, grade A): https://launchguard-orcin.vercel.app/grade/CXMesQsUe5mgrvEYihX2fNRHX2WBotC7zdo5hQQoZwMC
- Its launch transaction: https://explorer.solana.com/tx/XBaxzDB3jQMJdWGQc9jfyMGhwPR2CVdDSvXBFX7em9a2gSmF2DhBdfuFxrG2METNg5bBrJrV9o1myCXHGvfbuYi?cluster=devnet

> Devnet only. Play money. LaunchGuard checks a launch's *rules*, not the people behind it. Not financial advice.

---

## What it looks at

Every Meteora DBC launch has a set of rules saved on-chain (its "config"). LaunchGuard reads four of them:

| | Rule | The plain-English question |
|---|---|---|
| 📈 | **Price curve & supply** | How far up the price ladder is it? Is a pile of tokens held back for insiders? |
| 🎓 | **Graduation** | How much money is needed before it "graduates" to a normal Meteora pool (DAMM v1/v2)? Is a cut taken when it does? |
| 🛡️ | **Fees & anti-sniper** | What do I pay per trade? Do launch-second bots pay extra (fee scheduler / dynamic fee)? Who gets the fees (creator vs platform)? |
| 🔒 | **Liquidity lock** | After graduation, is the pool's money locked forever, unlocked slowly, or withdrawable right away? Can anyone still print tokens? |

## How the grade works

Each rule gets a score from 0 to 100:

- **Price curve & supply (20%)**: full marks when everyone buys from the same curve. Points come off when a big slice is set aside for the team, or a large leftover sits outside the sale.
- **Graduation (20%)**: a real finish line (5+ SOL) scores high; a tiny one (under 1 SOL) scores low because one buy can trigger it. A cut taken from the money at graduation lowers the score.
- **Fees (25%)**: a normal fee of 1% or less, plus an anti-bot fee that starts high and slides down, scores best. High ongoing fees (over 5%) score badly.
- **Liquidity lock (35%)**: 90%+ locked forever is an A. Withdrawable liquidity is the "rug" risk and lowers the score. Anyone still able to mint new tokens is a big penalty.

The weighted total becomes the letter: **A ≥ 85, B ≥ 70, C ≥ 55, D ≥ 40, F below**. If any one rule scores under 40, the grade is capped at C, because good fees can't make up for a pool that can be emptied.

You also get a one-line verdict, "who this suits" (early birds vs cautious buyers), and things to watch out for (for example, "the launch fee is still high, wait 90 seconds").

## Fair-launch defaults (Launch page and CLI)

- 1,000,000,000 tokens, **no team allocation**: everything is sold on the curve or goes into the graduated pool.
- **Anti-sniper fee**: starts at 50%, slides (exponentially) to 1% over the first 2 minutes. Dynamic fee on.
- **Graduates to Meteora DAMM v2** after 10 devnet SOL is raised. No migration cut.
- **100% of the graduated pool's liquidity locked forever** (50% creator / 50% partner).
- Token name and image are **immutable**. Creator gets 50% of trading fees (after Meteora's 20%).
- Config + pool + token are created in **one transaction**: your wallet approves once.

---

## Run it locally

You need Node.js 20+.

```bash
git clone https://github.com/cipoklean/launchguard.git
cd launchguard
npm install
npm run dev
# open http://localhost:3000
```

Optional settings (copy `.env.example` to `.env.local`):

- `NEXT_PUBLIC_RPC_URL`: a faster devnet RPC. Default `https://api.devnet.solana.com`.
- `NEXT_PUBLIC_EXAMPLE_POOL`: the pool the "Try an example" button opens.

Production build: `npm run build && npm start`.

Grade any devnet pool or token mint from the terminal:

```bash
npx tsx scripts/grade.ts <pool-or-mint>
npx tsx scripts/grade.ts <pool-or-mint> --json
```

There's also a JSON API: `GET /api/grade?address=<pool-or-mint>`.

## Launch a token on devnet

### In the browser (Phantom or Solflare)

1. Install **Phantom** (or Solflare) on your phone or browser.
2. Switch it to devnet. Phantom: *Settings → Developer Settings → Testnet Mode → Solana Devnet*.
3. Get free devnet SOL at **https://faucet.solana.com** (paste your wallet address, pick devnet). A launch costs about 0.03 devnet SOL, so 0.05 is plenty.
4. Open the LaunchGuard site. On a phone, open it **inside Phantom's browser** (the 🌐 tab), or tap "Open in Phantom" on the Launch page.
5. Go to **Launch**, connect, type a name and symbol (image URL optional) and press **Launch on devnet**. Approve once in your wallet.
6. You get the transaction link on Solana Explorer and the grade report for your new token. Press **Buy** on the report to make a small devnet buy and watch the curve move.

### From the terminal (CLI fallback)

```bash
# make a throwaway devnet keypair (never use a wallet with real money)
node -e "const {Keypair}=require('@solana/web3.js');const k=Keypair.generate();require('fs').writeFileSync('devnet-keypair.json',JSON.stringify([...k.secretKey]));console.log(k.publicKey.toBase58())"
# fund that address at https://faucet.solana.com (devnet), then:
npx tsx scripts/launch-devnet.ts --keypair ./devnet-keypair.json --name "My Token" --symbol MYT --buy 0.05
```

It prints the transaction, an Explorer link, the pool and mint addresses, and the LaunchGuard grade. `devnet-keypair.json` is git-ignored.

Check the web launch code path without a browser wallet (simulates, sends nothing):

```bash
npx tsx scripts/test-launch-path.ts --keypair ./devnet-keypair.json --pool <any devnet DBC pool>
```

## Project structure

```
app/          pages (home, grade report, launch, about) and API routes
components/   UI pieces (report, wallet connect, buy button, header)
lib/          grading, chain reads, launch and transaction building
scripts/      CLI: grade, devnet launch, launch-path test
public/       default token image
```

## How it's built

- Next.js 15 (App Router), React 19, TypeScript. Mobile-first, with a two-column layout on desktop.
- `@meteora-ag/dynamic-bonding-curve-sdk` v3 (Solana Kit) for reading pools/configs, building the curve (`buildCurve`), `createConfigAndPool` and swaps.
- `@solana/wallet-adapter` (Phantom, Solflare, Wallet Standard incl. Phantom's in-app browser and Android Mobile Wallet Adapter).
- The SDK's Kit instructions are compiled into a `VersionedTransaction`; the web app and the CLI share that same code (`lib/launch.ts`, `lib/tx.ts`). The wallet signs first, then the two fresh keys (config and mint) sign in the browser.
- Grading is pure code in `lib/grade.ts` (no AI, no server needed): the same report renders in the browser, the API and the CLI.

Built for Meteora **#Shipmas**.
