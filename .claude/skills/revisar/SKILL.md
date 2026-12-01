---
name: revisar
description: Pide revisiones independientes con los subagentes y resume qué arreglar.
argument-hint: "[reto|seguridad|experiencia|todo]"
disable-model-invocation: true
---
Revisión solicitada: $ARGUMENTS (si está vacío, "todo").
Usa los subagentes que correspondan: revisor-reto, revisor-seguridad y revisor-experiencia.
Pueden correr en paralelo porque solo leen.
Luego: comprueba en el código cada hallazgo importante, descarta los que no se sostengan, une duplicados
y muestra una tabla: arreglar ahora / si sobra tiempo / descartado (con motivo).
No arregles nada hasta que el equipo elija.
