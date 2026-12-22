import {ACTIVITIES} from './model.js';
import {ui} from './locale.js';

// Quick practice is stored as a reading block with its own flag.
export const progressType = block => block.quickPractice ? 'quick' : block.type;
export const progressTypeLabel = type => type==='quick' ? ui('Quick practice','Práctica rápida')
  : type==='reading' ? ui('Sheet music reading','Lectura de partituras') : ACTIVITIES[type];
