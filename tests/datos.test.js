import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { describe, expect, it } from 'vitest';

const leer = (ruta) => parse(readFileSync(ruta, 'utf8'), { columns: true, skip_empty_lines: true, bom: true });

describe('datos del reto', () => {
  it('trae 40 carreras', () => {
    expect(leer('data/carreras.csv')).toHaveLength(40);
  });
  it('trae 10 perfiles ficticios', () => {
    expect(leer('data/perfiles.csv')).toHaveLength(10);
  });
});
