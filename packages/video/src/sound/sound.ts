/** A stretch of sound: one number from -1 to 1 for each sample, `rate` of them a second. */
export interface Sound {
  readonly samples: Float32Array;
  readonly rate: number;
}

export const secondsOf = (sound: Sound): number => sound.samples.length / sound.rate;
