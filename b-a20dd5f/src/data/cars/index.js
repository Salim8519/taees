// Every car the player can pick, in garage order. The first one is the plan's stock 4x4 (D002).
import { STOCK_4X4 } from '../vehicle.js';
import { REEM } from './reem.js';
import { HADDAR } from './haddar.js';

export const CARS = { [STOCK_4X4.id]: STOCK_4X4, [REEM.id]: REEM, [HADDAR.id]: HADDAR };
export const FIRST_CAR = STOCK_4X4.id;
export const carOf = (id) => CARS[id] || STOCK_4X4;
