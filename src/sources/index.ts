import { coros } from './coros';
import { strava } from './strava';
import type { DataSource } from './types';

export const sources: DataSource[] = [coros, strava];
export const findSource = (id: string) => sources.find((source) => source.id === id);
