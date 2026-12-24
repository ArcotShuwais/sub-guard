/** A small mascot that shows how the money is doing. Calm, worried or alarmed. */

export type MascotMood = "calm" | "worried" | "alarm";

const MOOD_TEXT: Record<MascotMood, string> = {
  calm: "All calm. Nothing is about to charge.",
  worried: "Keep an eye out. A trial or your budget is close.",
  alarm: "Careful. A charge is near or the budget is used up.",
};

const MOOD_LABEL: Record<MascotMood, string> = {
  calm: "Mascot is calm",
  worried: "Mascot looks worried",
  alarm: "Mascot is alarmed",
};

export default function Mascot({ mood, compact = false }: { mood: MascotMood; compact?: boolean }) {
  return (
    <div className={`mascot-wrap ${mood}`}>
      <svg
        className="mascot-svg"
        viewBox="0 0 72 72"
        width={compact ? 44 : 60}
        height={compact ? 44 : 60}
        role="img"
        aria-label={MOOD_LABEL[mood]}
      >
        <ellipse cx="36" cy="63" rx="14" ry="2.6" fill="rgba(0,0,0,0.28)" />
        <path
          className="mascot-body"
          d="M36 9c11.6 0 19.5 8.3 19.5 20.2C55.5 41.9 47 53 36 53S16.5 41.9 16.5 29.2C16.5 17.3 24.4 9 36 9z"
        />
        <path className="mascot-shine" d="M26 19c3-3.4 6.6-4.6 9.4-4.8" />
        <circle className="mascot-eye" cx="29" cy="30" r="4.1" />
        <circle className="mascot-eye" cx="43" cy="30" r="4.1" />
        <circle className="mascot-glint" cx="30.4" cy="28.6" r="1.3" />
        <circle className="mascot-glint" cx="44.4" cy="28.6" r="1.3" />
        {mood !== "calm" && (
          <>
            <path className="mascot-brow" d="M24 22.6l6.4 2.2" />
            <path className="mascot-brow" d="M48 22.6l-6.4 2.2" />
          </>
        )}
        {mood === "calm" && <path className="mascot-mouth" d="M30.5 39.5q5.5 4.6 11 0" />}
        {mood === "worried" && <path className="mascot-mouth" d="M30.5 40.5q5.5 -2.4 11 0" />}
        {mood === "alarm" && (
          <ellipse className="mascot-mouth-open" cx="36" cy="40.5" rx="3.4" ry="4" />
        )}
        {mood !== "calm" && (
          <path
            className="mascot-sweat"
            d="M53 22c0 0 3.4 4.4 3.4 6.8a3.4 3.4 0 1 1-6.8 0c0-2.4 3.4-6.8 3.4-6.8z"
          />
        )}
      </svg>
      {!compact && <p className="mascot-text">{MOOD_TEXT[mood]}</p>}
    </div>
  );
}
