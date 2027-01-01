import { races, type Choices } from "./rules";

import { racePixels } from "./racePixels";

type Race = Choices["race"];

export function RaceIcon({
  race,
  className,
}: {
  race: Race;
  className?: string;
}) {
  return (
    <span
      className={className}
      role="img"
      aria-label={races[race].name}
      style={{ backgroundImage: "none" }}
    >
      <canvas
        ref={racePixels[race].paint}
        width={28}
        height={28}
        style={{
          display: "block",
          width: "100%",
          imageRendering: "pixelated",
          borderRadius: "inherit",
        }}
      />
    </span>
  );
}
