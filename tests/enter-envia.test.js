// En el chat: Enter envía, Shift+Enter hace salto de línea; en pantallas táctiles Enter no envía (se usa el botón).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { debeEnviarConEnter } from '../src/componentes/Chat.jsx';

describe('debeEnviarConEnter', () => {
  it('Enter solo envía', () => expect(debeEnviarConEnter({ key: 'Enter', shiftKey: false })).toBe(true));
  it('Shift+Enter no envía (salto de línea)', () => expect(debeEnviarConEnter({ key: 'Enter', shiftKey: true })).toBe(false));
  it('mientras se compone un acento o IME no envía', () => expect(debeEnviarConEnter({ key: 'Enter', shiftKey: false, nativeEvent: { isComposing: true } })).toBe(false));
  it('en pantalla táctil no envía', () => expect(debeEnviarConEnter({ key: 'Enter', shiftKey: false }, true)).toBe(false));
  it('otras teclas no envían', () => expect(debeEnviarConEnter({ key: 'a', shiftKey: false })).toBe(false));
  it('el cuadro de respuesta usa la regla', () => {
    const f = readFileSync('src/componentes/Chat.jsx', 'utf8');
    expect(f).toContain('onKeyDown={teclaEnTexto}');
    expect(f).toContain('enterKeyHint="send"');
  });
});
