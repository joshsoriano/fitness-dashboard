import { coros } from './coros';
import type { DataSource } from './types';

export const sources: DataSource[] = [coros];
export const findSource = (id: string) => sources.find((source) => source.id === id);
