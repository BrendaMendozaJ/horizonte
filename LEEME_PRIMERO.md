# Horizonte: cómo arrancar

## Antes de empezar
- No necesitas instalar Claude Code ni Node en tu computadora para el trabajo nocturno.
- Claude Code en la computadora pide macOS 13 o superior. La sesión en la nube se usa desde el navegador.
- Entra a https://claude.ai/code y comprueba que tu cuenta tiene acceso. El plan gratuito no incluye
  Claude Code. La sesión cuenta en los límites de uso de tu plan.

## Paso 1 y 2. Subir el kit a un repo privado desde VS Code
1. Descomprime el ZIP y en VS Code usa **File > Open Folder** con la carpeta `horizonte`.
   En el explorador deben verse `.claude/`, `.gitignore` y `.env.example`.
2. Revisa `.claude/` (hay un script que se ejecuta solo).
3. Panel **Source Control** > **Initialize Repository**.
4. Abajo a la izquierda debe decir `main`. Si dice `master`: paleta de comandos (Cmd+Shift+P) >
   **Git: Rename Branch** > `main` (hazlo después del primer commit si antes no te deja).
5. Escribe el mensaje `chore: kit de planificacion y base de Horizonte`, haz **Commit** (acepta incluir
   todos los cambios) y comprueba otra vez que la rama sea `main`.
6. **Publish Branch** > inicia sesión en GitHub si lo pide > elige **Publish to GitHub private repository**,
   nombre `horizonte`.
7. En github.com comprueba que dice **Private**, que la rama es `main` y que está la carpeta `.claude`.
No necesitas crear el repo antes. Si VS Code indica que falta Git, avisa antes de seguir.

## Paso 3. Dejar a Claude trabajando en la nube (recomendado)
1. Entra a https://claude.ai/code e inicia sesión con GitHub.
2. Instala la Claude GitHub App eligiendo **Only select repositories** y solo `horizonte`.
3. Entorno: el predeterminado, con acceso de red **Limited** y gestores de paquetes permitidos.
   **No agregues variables, secretos ni claves de AWS.**
4. Abre una sesión normal (no dentro de un "Project"), elige el repo `horizonte` y la rama `main`.
5. Modo de permisos: **Auto**. Si no aparece, **Accept edits**.
6. Pega este mensaje:
```
Sigue docs/NOCHE.md al pie de la letra. Autorizo que trabajes sin pedirme aprobación en lo que ahí
está aprobado (R0 sin AWS, R1 y R2), con commits y push solo a tu rama, nunca a main.
No uses AWS ni instales dependencias nuevas. Al terminar, deja docs/INFORME_NOCHE.md.
```
7. **No te vayas todavía (10 a 15 minutos).** Comprueba que leyó los documentos, que `npm ci` y
   `npm test` pasaron, que está en una rama distinta de `main`, que hizo su primer push (míralo en GitHub)
   y que no está esperando una respuesta tuya. Después puedes apagar la laptop.

Puede quedarse a medias: por un permiso, un error o el límite de uso. Lo que ya subió a su rama queda en GitHub.

## Paso 4. Al despertar: revisar antes de ejecutar
1. Lee `docs/INFORME_NOCHE.md` en la rama de Claude, en github.com.
2. Compara la rama con `main` (en la dirección del repo agrega `/compare/main...RAMA`).
   No deberían cambiar `.claude/`, `.devcontainer/`, `CLAUDE.md`, `data/`, `package.json` en sus
   dependencias ni `package-lock.json`. Si cambia un script, revisa qué ejecuta.
3. Pruébalo en el navegador con **GitHub Codespaces**: en la rama, botón **Code** > **Codespaces** >
   crear en esa rama. Las cuentas personales tienen una cuota gratuita mensual; revisa la tuya y
   **detén el codespace** cuando no lo uses.
4. En la terminal del codespace:
```
node -v
npm ci && npm test && npm run build
npm run dev
```
Abre el puerto 5173 desde la pestaña **Ports** y déjalo en privado. Prueba a 360 px de ancho.
5. Para revisar con los subagentes, abre una sesión nueva en la nube sobre esa rama y pide:
   `Lee .claude/skills/revisar/SKILL.md y aplícalo. No cambies código.`
6. Decidan qué arreglar y recién entonces abran el pull request y únanlo a `main`.

## Paso 5. Seguir despiertos: Bedrock
Primero hay que decidir **dónde** correrá el backend con acceso a AWS: tu Mac (solo si admite Node 22.12
o superior), la computadora de alguien del equipo o un codespace. Nunca pegues claves en un chat, en el
repo ni en el entorno de Claude. En una sesión nueva en la nube, modo Plan:
```
Lee CLAUDE.md, docs/ESTADO.md, ARQUITECTURA.md y PLAN.md. No escribas código todavía.
Dame el plan para probar si mi cuenta puede invocar el modelo en Amazon Bedrock desde un entorno que no
es mi computadora principal: opciones, credenciales de mínimo privilegio, qué hago yo en la consola de
AWS y qué script mínimo haremos. No me pidas pegar claves en el chat.
```

## El ciclo de cada rebanada (de día)
1. Sesión nueva → `Lee .claude/skills/rebanada/SKILL.md y aplícalo a R3` → lee el plan → corrige → aprueba.
2. Prueba a mano en Codespaces (`git pull` de la rama).
3. Al cerrar R2, R3, R4 o R5: pide aplicar la skill `revisar` y elijan qué arreglar.
4. Pide aplicar la skill `estado` → commit y push a la rama → pull request → siguiente.

Chat nuevo por rebanada: la memoria compartida son los archivos (`CLAUDE.md` y `docs/`).

## Antes de entregar
La entrega pide repo **open source con licencia MIT**: sigan "Pasar el repo a público" en `docs/PLAN.md`.

## Prompts útiles
- Entender: `Explícame este cambio como si tuviera que defenderlo ante el jurado, y hazme 3 preguntas.`
- Un error: `Pasó esto: <pega el error sin claves>. Reprodúcelo, encuentra la causa, escribe una prueba que falle y arréglalo.`
- Desvío: `Para. Eso no está en la rebanada. Deshaz solo lo que agregaste fuera del plan y explica qué vas a tocar.`
- Subagente: `Usa el subagente revisor-seguridad sobre backend/.`
- Atraso: `Con docs/PLAN.md y el estado real, ¿qué recortamos? No toques código.`
- Entrega: `Redacta el README solo con lo comprobado: problema, cómo correrlo, arquitectura, qué hace el agente y por qué se necesita, herramientas usadas (incluido el desarrollo con IA), resultados de eval/, costo, límites, siguiente paso, datos y componentes reutilizados.`

## Qué es cada pieza de tu "harness"
| Pieza | Archivo | Para qué | Qué aprendes |
|---|---|---|---|
| Memoria del proyecto | `CLAUDE.md` | Reglas que se cargan al empezar | Dar contexto corto y estable |
| Especificación | `docs/` | Qué construir y cómo saber que está listo | Desarrollo guiado por especificaciones |
| Encargo sin supervisión | `docs/NOCHE.md` | Alcance, límites y cuándo parar | Delegar con límites claros |
| Skills | `.claude/skills/` | Procesos `rebanada`, `revisar`, `estado` | Convertir un proceso en comando |
| Subagentes | `.claude/agents/` | Revisores con contexto aparte y herramientas limitadas | Delegar y revisar |
| Permisos | `.claude/settings.json` | Qué se bloquea, qué se pregunta y qué se permite | Mínimo privilegio |
| Hook | `.claude/hooks/` | Código que se ejecuta antes de editar | Control que no depende del modelo |
| Pruebas | `tests/`, `eval/` | Evidencia | Verificar en vez de creer |

**Dos "agentes" distintos:** los de `.claude/agents/` ayudan a **construir**. El agente de Bedrock es
parte del **producto**. En la presentación, explíquenlos por separado.

**Límites de los candados:** los permisos y el hook no son un sandbox. Las reglas comparan el texto del
comando, así que otra forma de escribirlo puede no coincidir, y un programa ejecutado en la terminal puede
leer o cambiar archivos. GitHub no limita por sí solo a qué rama se sube desde la nube. Por eso se revisa
el diff antes de unir y antes de ejecutar. `npm test` y `npm run build` están permitidos sin preguntar y
ejecutan lo que diga `package.json`.

## Sobre el Claude que tienes en VS Code
Los permisos, el hook, las skills y los subagentes de este kit están hechos para Claude Code.
No des por hecho que otra extensión los respeta.
