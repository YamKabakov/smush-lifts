import { photoUrl, type Exercise } from "@/lib/exercises";

/** The exercise's start photo, or its initial for her own exercises. */
export function ExerciseThumb({ exercise, size = "size-12" }: { exercise: Exercise; size?: string }) {
  if (exercise.images === 0) {
    return (
      <div aria-hidden className={`${size} grid shrink-0 place-items-center rounded-xl bg-pink-soft text-lg font-black text-pink-deep`}>
        {exercise.name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static file; next/image adds nothing in an export
    <img
      src={photoUrl(exercise)}
      alt=""
      loading="lazy"
      decoding="async"
      className={`${size} shrink-0 rounded-xl bg-blush object-cover`}
    />
  );
}

/** Both photos stacked, the top one fading out and in: start → end position. */
export function ExerciseAnimation({ exercise }: { exercise: Exercise }) {
  if (exercise.images < 2) return null;
  return (
    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-card bg-blush">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(exercise, 1)} alt="" className="absolute inset-0 size-full object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photoUrl(exercise, 0)}
        alt={`${exercise.name}, start and end position`}
        className="absolute inset-0 size-full animate-[frame-swap_2.4s_ease-in-out_infinite_alternate] object-cover"
      />
    </div>
  );
}
