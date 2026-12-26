// Furniture registry (key = type in LAYOUT). A new piece of furniture = a new module (contract in common.js) registered here.
import { wc, mirror } from './lazienka.js';
import { vanity } from './umywalka.js';
import { washer, fan } from './agd.js';
import { enhet } from './szafki.js';
import { socket, hook, tpHolder } from './instalacje.js';

export const CATALOG = Object.fromEntries([wc, mirror, vanity, washer, fan, enhet, socket, hook, tpHolder].map(d => [d.id, d]));
