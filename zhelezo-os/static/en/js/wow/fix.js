

import { onHash } from './kit.js';
import { open } from '../wm.js';

onHash('fix', id => { open('workshop', { fix: id }); });
