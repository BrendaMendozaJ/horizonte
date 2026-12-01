# Prueba de acceso a Amazon Bedrock (la haces tú)

Objetivo: comprobar con **una sola llamada mínima** que tu cuenta de AWS puede usar el modelo elegido.
Claude **no** ejecutó nada de esto: no usó AWS, no llamó a ningún modelo y no leyó credenciales ni `.env`.
Lo marcado con ⚠️ **no está verificado**: confírmalo en la consola o en la documentación antes de fiarte.

La llamada es de unos 20 tokens: su costo es una fracción de centavo.

## 1. Antes de empezar
- Una cuenta de AWS donde puedas crear una política y un usuario o perfil de acceso.
- ⚠️ Falta confirmar qué tipo de crédito tienen (si cubre Bedrock). Revísalo en *Billing → Credits*.
- Node 22.12 o superior (`node -v`) y el proyecto con `npm ci` hecho.

## 2. Elige región y modelo (sin inventar nada)
1. Entra a la consola de AWS → **Amazon Bedrock** y elige arriba a la derecha la **región** donde quieras trabajar.
2. Abre el **catálogo de modelos** y busca primero **gpt-oss-120b**; el respaldo es **Nova 2 Lite** (ver `docs/ARQUITECTURA.md`).
3. Copia el **ID del modelo** exactamente como lo muestra la consola, sin cambiarlo. Si la consola solo ofrece un
   *perfil de inferencia* (ID con un prefijo de región), copia ese.
4. Anota región e ID. **Deben venir de la consola de tu cuenta**: la disponibilidad de cada modelo cambia por región.

Sobre el acceso al modelo (según la [documentación oficial](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html)):
en las regiones comerciales, la mayoría de los modelos serverless se activan la primera vez que se usan, y los que vienen
por AWS Marketplace necesitan que alguien con permisos de Marketplace los habilite una vez.
⚠️ No verifiqué si gpt-oss-120b o Nova 2 Lite piden algún formulario o paso extra en tu cuenta: la consola te lo dirá.

## 3. Permisos mínimos (IAM)
Para llamar a Converse solo hace falta el permiso `bedrock:InvokeModel`
([Converse](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html)). No uses `AdministratorAccess` ni
`AmazonBedrockFullAccess`.

En **IAM → Policies → Create policy → JSON**, pega esto cambiando `REGION` y `ID_DEL_MODELO` por lo que anotaste:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SoloInvocarElModeloElegido",
      "Effect": "Allow",
      "Action": "bedrock:InvokeModel",
      "Resource": "arn:aws:bedrock:REGION::foundation-model/ID_DEL_MODELO"
    }
  ]
}
```

Notas:
- La app usa Converse **sin streaming**, así que no necesita `InvokeModelWithResponseStream`.
- Si el ID que copiaste es un **perfil de inferencia**, la política también debe permitir el ARN de ese perfil y
  el del modelo en cada región de destino
  ([guía](https://docs.aws.amazon.com/bedrock/latest/userguide/geographic-cross-region-inference.html)). ⚠️ No armé ese
  caso porque depende del modelo que elijas; si te sale `AccessDeniedException`, empieza por aquí.
- Ponle un nombre claro, por ejemplo `horizonte-invocar-modelo`.
- Plantilla para un **perfil de inferencia** (⚠️ no verificada con tu cuenta: es la estructura que describe la guía enlazada; confirma los ARN en la consola).
  El perfil se escribe en la región de origen y el modelo en cada región de destino que muestre la consola:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "Perfil", "Effect": "Allow", "Action": "bedrock:InvokeModel",
      "Resource": "arn:aws:bedrock:REGION:CUENTA:inference-profile/ID_DEL_PERFIL" },
    { "Sid": "ModeloEnLasRegionesDelPerfil", "Effect": "Allow", "Action": "bedrock:InvokeModel",
      "Resource": "arn:aws:bedrock:*::foundation-model/ID_DEL_MODELO_BASE",
      "Condition": { "StringLike": { "bedrock:InferenceProfileArn": "arn:aws:bedrock:REGION:CUENTA:inference-profile/ID_DEL_PERFIL" } } }
  ]
}
```
  No pongas `"Resource": "*"` para salir del paso.

## 4. Credenciales: solo en tu máquina, nunca en el repo
Elige **una** opción y crea un perfil local llamado `horizonte`:
- **Recomendada:** IAM Identity Center (SSO) con un usuario que tenga solo esa política → `aws configure sso`.
- **Alternativa:** un usuario IAM solo para esto, con esa política y una clave de acceso → `aws configure --profile horizonte`.
  Guarda la clave únicamente en `~/.aws/` (no en el proyecto) y bórrala cuando termine el hackatón.

⚠️ Los textos exactos que te pide `aws configure` pueden variar según tu versión de la CLI.
**Nunca** pegues claves en el código, en `.env.example`, en variables `VITE_*`, en chats ni en commits.

## 5. Alerta de gasto (antes de probar)
`docs/ARQUITECTURA.md` fija un tope interno de **US$25**. En **Billing → Budgets → Create budget → Cost budget**, pon un
monto mensual, un umbral (por ejemplo 80 %) y tu correo
([guía](https://docs.aws.amazon.com/cost-management/latest/userguide/create-cost-budget.html)).
Ten en cuenta que (a) **avisa, no corta el gasto**; (b) el correo debe verificarse; (c) los datos se actualizan hasta
3 veces al día. Por eso la prueba es de una sola llamada.

## 6. Ejecutar la prueba
Desde la carpeta del proyecto, cambiando los valores entre `<>`:

```
AWS_PROFILE=horizonte AWS_REGION=<región> BEDROCK_MODEL_ID=<id del modelo> node scripts/probar-bedrock.mjs
```

Otra forma, con un archivo `.env` que **crees tú** (no se sube a git; sin claves de acceso, solo región, modelo y perfil):

```
cp .env.example .env      # edita AWS_PROFILE, AWS_REGION y BEDROCK_MODEL_ID
node --env-file=.env scripts/probar-bedrock.mjs
```

Qué hace el script: lee región y modelo **solo** del entorno (si falta alguno, se detiene y te dice cuál), envía un mensaje
de prueba con `maxTokens` 20, e imprime región, modelo, tiempo, `stopReason`, tokens usados y la respuesta.
No imprime credenciales. Si algo falla, imprime solo el **nombre** del error, el **código HTTP** y el **requestId**, nunca el mensaje de AWS (puede traer ARN, usuarios o direcciones de SSO).

## 7. Cómo leer el resultado
| Resultado | Qué significa | Qué hacer |
|---|---|---|
| `✓ El modelo respondió…` | Acceso correcto | Anota los **tokens** (sirven para estimar el costo por orientación) y pasa al punto 8 |
| `Falta configurar: …` | Falta una variable | Defínela con el valor de la consola |
| `CredentialsProviderError` | El SDK no encontró credenciales | Revisa `AWS_PROFILE` y que el perfil exista (`~/.aws/config`) |
| `AccessDeniedException` | Tu usuario no tiene permiso, o el modelo no está habilitado | Revisa la política (paso 3) y el acceso al modelo (paso 2) |
| `ResourceNotFoundException` / `ValidationException` | ID o región incorrectos | Vuelve a copiar el ID desde la consola de **esa** región |
| `ThrottlingException` | Cuota o demasiadas solicitudes | Espera unos minutos y reintenta **una** vez |
| Texto vacío con `✓` | Algunos modelos devuelven antes un bloque de razonamiento | No es error de acceso; sigue al punto 8 |

El costo en dólares **no** lo calcula el script: toma los tokens y la tarifa de la
[página oficial de precios de Bedrock](https://aws.amazon.com/bedrock/pricing/) y anota la fecha de consulta
(`eval/RESULTADOS.md`, R5). ⚠️ No consulté tarifas.

## 8. Después, para cerrar R3 (R3 sigue sin estar terminada)
El agente ya está escrito y probado **con un cliente falso**. Falta probarlo con el modelo real:
1. Con el mismo perfil, región y modelo: `MODO_IA=bedrock AWS_PROFILE=horizonte AWS_REGION=<región> BEDROCK_MODEL_ID=<id> npm run dev`
   (`dev.mjs` pasa el entorno al backend). El backend **no lee `.env` por sí solo**; con archivo: `node --env-file=.env scripts/dev.mjs`.
2. Abre http://127.0.0.1:5173: ya **no** debe verse "Modo de prueba sin IA" y los rótulos deben decir "Interpretación de la IA".
3. Hito de R3: el perfil de ejemplo **P03** llega a 3 rutas con la IA real, y una conversación nueva de cero llega a "Esto entendí".
4. Si falla, mira la terminal: cada llamada deja una línea con `tokensEntrada`, `tokensSalida`, `ms`, `herramientas` y `codigoError`
   (`modelo` = AWS rechazó o no respondió; `salida_invalida` = el modelo respondió algo inutilizable; `limite` = pasó de 5 llamadas).
   Nunca se registra lo que escribió el estudiante.
5. ✅ **Visto en la prueba de P03 (1 de dic, según el registro del equipo):** hubo uso de herramientas con gpt-oss-120b (`codigoError: null`). ⚠️ Falta confirmar que no hubo reintentos
   ocultos y repetirlo con una conversación nueva. Antes de la prueba se dudaba de que el modelo admitiera *tool use* a través de **Converse**. La
   [ficha de gpt-oss-120b](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-openai-gpt-oss-120b.html) lista Converse y
   herramientas, pero la mención de herramientas aparece junto a otros endpoints. Si con gpt-oss no llegan las herramientas,
   prueba el respaldo (Nova 2 Lite) cambiando solo `BEDROCK_MODEL_ID`, y avisa al equipo antes de cambiar de proveedor.
6. ⚠️ También sin verificar: cómo se comporta el modelo con los prompts ACTUALES de `backend/agente/prompt.js` (con IA real solo se probó la versión anterior, en P03: inventó datos; ver `eval/RESULTADOS.md`),
   si `maxTokens` (700 al conversar, 2000 al presentar) alcanza con un modelo que "razona" antes de responder, y si Bedrock acepta que se
   reenvíen los bloques de razonamiento del modelo dentro del historial del bucle.
7. ⚠️ Tiempos: el agente corta a los 45 s por solicitud y el navegador espera 60 s. Mira el campo `ms` de cada línea del registro; si el modelo
   real tarda más, hay que ajustar `PLAZO_TOTAL_MS` (`backend/agente/bucle.js`) y `ESPERA_MAXIMA_MS` (`src/api.js`) **juntos**.
   ⚠️ No verifiqué si el SDK de AWS reintenta por su cuenta ante errores transitorios (cada reintento sería una llamada facturable más); revísalo antes de medir costos.

### Cómo sumar los tokens de una conversación
El servidor **no guarda conversaciones ni identificadores** (a propósito), así que no hay un total por conversación: cada petición deja **una línea**
`{"evento":"modelo","tarea":…,"llamadas":…,"tokensEntrada":…,"tokensSalida":…,"ms":…}` con la suma de sus llamadas al modelo (de 1 a 5).
Para medir una conversación, guarda la terminal de esa sola prueba (`npm run dev 2>&1 | tee sesion.log`) y suma las líneas:

```
node -e "const l=require('fs').readFileSync('sesion.log','utf8').split('\n').map(x=>{try{return JSON.parse(x.replace(/^\[api\] /,''))}catch{}}).filter(x=>x&&x.evento==='modelo');const s=(k)=>l.reduce((a,x)=>a+x[k],0);console.log({peticiones:l.length,llamadas:s('llamadas'),entrada:s('tokensEntrada'),salida:s('tokensSalida')})"
```
Hazlo con **una conversación por archivo** (si no, se mezclan). `salida` ya trae lo que Bedrock informa como `outputTokens`; ⚠️ no verifiqué si ese número
incluye los tokens de razonamiento del modelo (se facturan igual). Compáralo con la factura del día siguiente.

## 9. Al terminar
- Elimina o desactiva la clave de acceso si usaste un usuario IAM.
- Comprueba que no se subió nada: `git status` no debe mostrar `.env` ni archivos de `~/.aws`.
- Mira la factura del día siguiente: Budgets se actualiza con retraso.
