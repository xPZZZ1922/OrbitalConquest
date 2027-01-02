// The watch on the command deck: they work at a post, then now and again walk over to another.
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Character } from "./characters";
import type { Seat } from "./deckFurnishings";

type Point = [number, number];

interface Post {
  /** Where the figure works, and which way it faces. */
  x: number;
  z: number;
  yaw: number;
  /** Where it steps in from, and the point of the round it leaves by. */
  beside: Point;
  gate: Point;
  seat?: Seat;
  taken: boolean;
}

/** A round clear of the furniture: all moves between posts go along it. */
const LEFT = -4.2, RIGHT = 4.2, FORE = -7, AFT = -14;
const CORNERS: Point[] = [[LEFT, FORE], [RIGHT, FORE], [RIGHT, AFT], [LEFT, AFT]];
const WIDTH = RIGHT - LEFT, DEPTH = FORE - AFT, ROUND = 2 * (WIDTH + DEPTH);

/** Distance along the round, clockwise from its first corner, of a point lying on it. */
function along([x, z]: Point) {
  if (Math.abs(z - FORE) < 0.01) return x - LEFT;
  if (Math.abs(x - RIGHT) < 0.01) return WIDTH + (FORE - z);
  if (Math.abs(z - AFT) < 0.01) return WIDTH + DEPTH + (RIGHT - x);
  return 2 * WIDTH + DEPTH + (z - AFT);
}

/** The corners to pass, the shorter way, between two points of the round. */
function corners(from: Point, to: Point) {
  const start = along(from), forward = (along(to) - start + ROUND) % ROUND;
  const way = forward <= ROUND / 2 ? 1 : -1;
  const length = way === 1 ? forward : ROUND - forward;
  return CORNERS
    .map((corner) => ({ corner, at: (way * (along(corner) - start) + ROUND) % ROUND }))
    .filter(({ at }) => at > 0 && at < length)
    .sort((a, b) => a.at - b.at)
    .map(({ corner }) => corner);
}

export function deckCrew(root: TransformNode, seats: Seat[], player: TransformNode, recruit: (index: number) => Character) {
  // The captain's chair, in the middle, is left to the player.
  const posts: Post[] = seats.filter((seat) => seat.x !== 0).map((seat) => {
    const side = Math.sign(seat.x);
    return { x: seat.x, z: seat.z, yaw: seat.yaw, beside: [side * 5.3, seat.z], gate: [side * RIGHT, seat.z], seat, taken: false };
  });
  posts.push(
    { x: -2.35, z: -11, yaw: Math.PI / 2, beside: [-2.35, -11], gate: [LEFT, -11], taken: false },
    { x: 2.35, z: -11, yaw: -Math.PI / 2, beside: [2.35, -11], gate: [RIGHT, -11], taken: false },
    { x: 0, z: -8.9, yaw: Math.PI, beside: [0, -8.9], gate: [0, FORE], taken: false },
  );

  const free = () => posts.filter((post) => !post.taken && !post.seat?.taken);

  function settle(member: Member) {
    const { actor, post } = member;
    actor.animate(0, false);
    actor.hitbox.position.set(post.x, post.seat ? post.seat.y : 1, post.z);
    actor.hitbox.rotation.set(0, post.yaw, 0);
    actor.pose = post.seat ? "sit" : "work";
  }

  type Member = { actor: Character; post: Post; wait: number; path: Point[] };
  const members: Member[] = [0, 1, 2, 3].map((index) => {
    const actor = recruit(index);
    actor.hitbox.parent = root;
    // Two at the consoles, two around the table.
    const post = posts[[0, 3, 4, 5][index]];
    post.taken = true;
    if (post.seat) post.seat.taken = true;
    const member = { actor, post, wait: 5 + index * 4, path: [] as Point[] };
    settle(member);
    return member;
  });

  return {
    /** Whether a step from (x, z) to (nx, nz) would walk into one of them. */
    blocks(x: number, z: number, nx: number, nz: number) {
      return members.some(({ actor, post, path }) => {
        if (post.seat && !path.length) return false; // The furniture already stands in the way.
        const p = actor.hitbox.position;
        const next = Math.hypot(nx - p.x, nz - p.z);
        return next < 0.75 && next < Math.hypot(x - p.x, z - p.z);
      });
    },
    update(dt: number) {
      for (const member of members) {
        const { actor, path } = member;
        const body = actor.hitbox;
        if (!path.length) {
          if ((member.wait -= dt) > 0) continue;
          const choices = free();
          if (!choices.length) continue;
          const from = member.post, to = choices[Math.floor(Math.random() * choices.length)];
          from.taken = false;
          if (from.seat) from.seat.taken = false;
          to.taken = true;
          if (to.seat) to.seat.taken = true;
          member.post = to;
          path.push(from.gate, ...corners(from.gate, to.gate), to.gate, to.beside);
          actor.pose = undefined;
          actor.rest?.();
          body.position.set(from.beside[0], 1, from.beside[1]);
          continue;
        }
        const [x, z] = path[0];
        const dx = x - body.position.x, dz = z - body.position.z, distance = Math.hypot(dx, dz);
        // Give way to the player rather than walking through them.
        const ahead = Math.hypot(body.position.x + dx * 0.2 - player.position.x, body.position.z + dz * 0.2 - player.position.z);
        const moving = !(ahead < 1 && Math.abs(player.position.y - root.position.y - 1) < 2);
        if (moving && distance > 0.01) {
          const step = Math.min(distance, dt * 1.5);
          body.position.x += (dx / distance) * step;
          body.position.z += (dz / distance) * step;
          body.rotation.y = Math.atan2(dx, dz);
        }
        actor.animate(dt, moving);
        if (Math.hypot(x - body.position.x, z - body.position.z) > 0.02) continue;
        path.shift();
        if (!path.length) {
          member.wait = 12 + Math.random() * 18;
          settle(member);
        }
      }
    },
  };
}
