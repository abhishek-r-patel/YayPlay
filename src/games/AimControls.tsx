/** Aim and power controls that work without dragging. */
export function AimControls({
  angle,
  power,
  onAngle,
  onPower,
}: {
  angle: number
  power: number
  onAngle: (angle: number) => void
  onPower: (power: number) => void
}) {
  const turn = (by: number) => onAngle((angle + by + 360) % 360)

  return (
    <>
      <div className="aim-controls">
        <button type="button" className="button button-secondary" aria-label="Turn aim left 10 degrees" onClick={() => turn(-10)}>⟲ 10°</button>
        <button type="button" className="button button-secondary" aria-label="Turn aim left 2 degrees" onClick={() => turn(-2)}>⟲ 2°</button>
        <output aria-label="Aim angle">{angle}°</output>
        <button type="button" className="button button-secondary" aria-label="Turn aim right 2 degrees" onClick={() => turn(2)}>⟳ 2°</button>
        <button type="button" className="button button-secondary" aria-label="Turn aim right 10 degrees" onClick={() => turn(10)}>⟳ 10°</button>
      </div>
      <label className="aim-power">
        Power {power}
        <input type="range" min={1} max={100} value={power} onChange={(event) => onPower(Number(event.target.value))} />
      </label>
    </>
  )
}
