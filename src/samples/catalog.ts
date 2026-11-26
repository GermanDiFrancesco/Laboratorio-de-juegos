import type { Project } from '../model/types';
import { createSampleArenaProject } from './arena';
import { createSampleMazeProject } from './laberinto';
import { createSamplePlatformerProject } from './plataformas';
import { createSampleTopDownProject } from './topdown';

export interface SampleEntry {
  id: string;
  name: string;
  tag: string;
  description: string;
  create: () => Project;
}

export const SAMPLE_GAMES: readonly SampleEntry[] = [
  {
    id: 'plataformas',
    name: 'Mi primer plataformas',
    tag: 'Plataformas',
    description: 'Saltá plataformas, juntá monedas, esquivá pinchos y llegá al trofeo en 2 niveles.',
    create: createSamplePlatformerProject,
  },
  {
    id: 'topdown',
    name: 'Calabozo Top-Down',
    tag: 'Top-Down',
    description: 'Explorá 2 salas desde arriba, conseguí la llave para abrir la puerta y esquivá enemigos.',
    create: createSampleTopDownProject,
  },
  {
    id: 'laberinto',
    name: 'Laberinto Pac-Man',
    tag: 'Laberinto',
    description: 'Recorré el laberinto en 4 direcciones, juntá todas las pastillas y escapá de los fantasmas.',
    create: createSampleMazeProject,
  },
  {
    id: 'arena',
    name: 'Arena de disparos',
    tag: 'Acción Top-Down',
    description: 'Movete en 4 direcciones y dispará con el botón A contra oleadas de enemigos.',
    create: createSampleArenaProject,
  },
];
