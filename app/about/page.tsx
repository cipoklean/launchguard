import Link from 'next/link'

export default function About() {
  return (
    <div className="card prose">
      <h2>How the grade works</h2>
      <p>
        LaunchGuard reads four rules of a Meteora Dynamic Bonding Curve (DBC) launch from the blockchain and scores each
        from 0 to 100.
      </p>
      <ol>
        <li>
          <b>📈 Price curve & supply (20%)</b>: where the price is on its ladder, how close it is to graduating, and
          whether a slice of tokens is held back for the team.
        </li>
        <li>
          <b>🎓 Graduation (20%)</b>: how much money is needed before it moves to a normal Meteora pool (DAMM v1/v2), and
          whether a cut is taken when it does.
        </li>
        <li>
          <b>🛡️ Fees (25%)</b>: the normal trading fee, whether launch-second bots pay a higher “anti-sniper” fee, and who
          gets the fees.
        </li>
        <li>
          <b>🔒 Liquidity lock (35%)</b>: after graduation, how much of the pool’s money is locked forever versus
          withdrawable, and whether anyone can still print tokens or edit the token.
        </li>
      </ol>
      <p>
        The weighted total gives the letter: A ≥ 85, B ≥ 70, C ≥ 55, D ≥ 40, otherwise F. If any single rule scores under
        40, the grade is capped at C.
      </p>
      <p className="muted small">
        LaunchGuard checks the launch’s rules, not the project behind it. A fair launch can still be a bad idea. Devnet
        only. Not financial advice.
      </p>
      <Link className="btn" href="/">
        Grade a token
      </Link>
    </div>
  )
}
