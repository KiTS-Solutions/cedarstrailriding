// Footage for the "Ride with us" homepage, cut by scripts/encode-ride.sh from CTR's own masters.
// Paths have no deploy base (use withBase). Where a clip was filmed is never stated on the site.

export type RideClip = { wide: string; phone: string; posterWide: string; posterPhone: string };

const clip = (name: string): RideClip => ({
  wide: `/images/ride/${name}-wide.mp4`,
  phone: `/images/ride/${name}-phone.mp4`,
  posterWide: `/images/ride/${name}-wide.webp`,
  posterPhone: `/images/ride/${name}-phone.webp`,
});

export const rideClips = {
  open: clip("open"),
  crew: clip("crew"),
  canter: clip("canter"),
  pines: clip("pines"),
  river: clip("river"),
  ridge: clip("ridge"),
  snow: clip("snow"),
  sunset: clip("sunset"),
} as const satisfies Record<string, RideClip>;
