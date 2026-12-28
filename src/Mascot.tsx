/**
 * Sikka, the Sub Guard mascot: a coin with arms, feet, an antenna and a face.
 * Drawn in SVG so it stays sharp and can move. Decoration only, hidden from screen readers.
 * The mark on the coin follows the chosen currency, or is a neutral coin sign.
 */

export type MascotMood = "calm" | "worried" | "alarm" | "happy";

const MOOD_TEXT: Record<MascotMood, string> = {
  calm: "All calm. Nothing to charge.",
  worried: "Careful. A budget or trial is close.",
  alarm: "Careful. A charge is near.",
  happy: "Nice. That is off your list.",
};

/** Arms are drawn as thick rounded lines. One set per mood. */
const ARMS: Record<MascotMood, [string, string]> = {
  // Relaxed, hands low.
  calm: ["M22 44 q-7 4 -8 12", "M74 44 q7 4 8 12"],
  // Right hand up beside the cheek, held outside the coin.
  worried: ["M22 44 q-7 4 -8 12", "M74 46 q9 -1 8 -12 q-1 -8 -6 -12"],
  // Both arms thrown out.
  alarm: ["M21 42 q-10 -5 -12 -16", "M75 42 q10 -5 12 -16"],
  // Both arms up, cheering.
  happy: ["M21 40 q-9 -8 -9 -20", "M75 40 q9 -8 9 -20"],
};

/** Small pieces that fly out when the user saves money. */
function Confetti() {
  return (
    <span className="confetti" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

export default function Mascot({
  mood,
  glow = false,
  symbol = "$",
  onTap,
  line,
  confetti = false,
}: {
  mood: MascotMood;
  glow?: boolean;
  /** The currency symbol printed on the coin. */
  symbol?: string;
  /** When given, Sikka can be tapped. */
  onTap?: () => void;
  /** A status line that replaces the usual mood text. */
  line?: string;
  /** Show the short burst of confetti. */
  confetti?: boolean;
}) {
  const [leftArm, rightArm] = ARMS[mood];
  const text =
    line ??
    (mood === "alarm" && glow ? "Careful. The budget is used up." : MOOD_TEXT[mood]);
  const eyeR = mood === "alarm" ? 5.4 : mood === "happy" ? 5 : 4.6;
  const mark = symbol.length === 1 ? symbol : "¤";

  const coin = (
    <svg className="mascot-svg" viewBox="0 0 96 96" width="84" height="84" focusable="false">
      <defs>
        <radialGradient id="mascotGlow">
          <stop offset="0%" stopColor="#ff6b6b" stopOpacity="0.75" />
          <stop offset="55%" stopColor="#ff6b6b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ff6b6b" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Alarm light behind the coin. */}
      <circle className="mascot-glow" cx="48" cy="40" r="42" />
      {/* Soft shadow so the character sits in the card. */}
      <ellipse className="mascot-shadow" cx="48" cy="76" rx="21" ry="3" />

      <g className="mascot-bob">
        {/* Antenna: the one extra detail, so it is not another plain circle. */}
        <path className="mascot-antenna-stem" d="M48 13 V7" />
        <circle className="mascot-antenna-ball" cx="48" cy="5.4" r="3" />

        {/* Coin body. The mark follows the chosen currency. */}
        <circle className="mascot-coin" cx="48" cy="41" r="27" />
        <circle className="mascot-rim" cx="48" cy="41" r="22.6" />
        <text className="mascot-mark" x="48" y="61.5" fontSize={mark.length === 1 ? 11 : 8}>
          {mark}
        </text>

        {/* Feet. */}
        <ellipse className="mascot-foot" cx="39" cy="69.5" rx="6.4" ry="3.6" />
        <ellipse className="mascot-foot" cx="57" cy="69.5" rx="6.4" ry="3.6" />

        {/* Arms in front of the coin, so a raised hand reads as a hand. */}
        <path className="mascot-arm" d={leftArm} />
        <path className="mascot-arm" d={rightArm} />

        {/* Brows, eyes, mouth. */}
        <path className="mascot-brow brow-left" d="M34 30 q5 -3 10 -1" />
        <path className="mascot-brow brow-right" d="M62 30 q-5 -3 -10 -1" />

        <g className="mascot-eyes">
          <circle className="mascot-eye" cx="39" cy="38" r={eyeR} />
          <circle className="mascot-eye" cx="57" cy="38" r={eyeR} />
          <circle className="mascot-glint" cx="40.4" cy="36.4" r="1.5" />
          <circle className="mascot-glint" cx="58.4" cy="36.4" r="1.5" />
        </g>

        {mood === "calm" && <path className="mascot-mouth" d="M43 48.5 q5 4.2 10 0" />}
        {mood === "worried" && (
          <ellipse className="mascot-mouth-fill" cx="48" cy="49.5" rx="3" ry="3.6" />
        )}
        {mood === "alarm" && (
          <>
            <ellipse className="mascot-mouth-fill" cx="48" cy="50" rx="4.2" ry="5" />
            <ellipse className="mascot-tongue" cx="48" cy="52.6" rx="2.2" ry="1.6" />
          </>
        )}
        {mood === "happy" && <path className="mascot-mouth-open" d="M41 46.5 q7 8.5 14 0 z" />}

        {/* Sweat drop for the alarm state. */}
        {mood !== "calm" && mood !== "happy" && (
          <path
            className="mascot-sweat"
            d="M70 24 c0 0 3.6 4.6 3.6 7.1 a3.6 3.6 0 1 1 -7.2 0 C66.4 28.6 70 24 70 24z"
          />
        )}
      </g>
    </svg>
  );

  return (
    <div className={`mascot-wrap ${mood}${glow ? " glow" : ""}`}>
      {confetti && <Confetti />}
      {onTap ? (
        <button
          type="button"
          className="mascot-btn"
          onClick={onTap}
          aria-label={`Sikka says: ${text}. Tap for a tip.`}
        >
          {coin}
        </button>
      ) : (
        <span aria-hidden="true">{coin}</span>
      )}
      <p className="mascot-text">{text}</p>
    </div>
  );
}
