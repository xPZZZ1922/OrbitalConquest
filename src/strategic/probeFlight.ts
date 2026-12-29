const PROBE_SPEED = 10;

interface Point {
  x: number;
  z: number;
}

interface Marker {
  draw(x: number, z: number, seconds: number): void;
  dispose(): void;
}

/** One active probe. Time comes from the strategic simulation so pause and speed apply. */
export function createProbeFlight(createMarker: () => Marker) {
  let flight: { marker: Marker; advance(dt: number): boolean; arrive(): void } | null = null;

  function dispose() {
    flight?.marker.dispose();
    flight = null;
  }

  return {
    launch(origin: Point, target: Point, arrive: () => void) {
      if (flight) return false;
      const { x, z } = origin;
      const dx = target.x - x;
      const dz = target.z - z;
      const duration = Math.hypot(dx, dz) / PROBE_SPEED;
      let elapsed = 0;
      const marker = createMarker();
      marker.draw(x, z, elapsed);
      flight = {
        marker,
        arrive,
        advance(dt) {
          elapsed += dt;
          const fraction = duration > 0 ? Math.min(1, elapsed / duration) : 1;
          marker.draw(x + dx * fraction, z + dz * fraction, elapsed);
          return fraction === 1;
        },
      };
      return true;
    },
    update(dt: number) {
      if (!flight || dt <= 0 || !flight.advance(dt)) return;
      const { arrive } = flight;
      dispose();
      arrive();
    },
    inFlight: () => flight !== null,
    dispose,
  };
}
