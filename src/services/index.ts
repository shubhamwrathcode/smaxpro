import { config } from '../config';
import { httpApi } from './http';

export const api = httpApi;
export const isDemoMode = config.useMockApi;
