# Despliegue en AWS (demo)

Desplegado el 2 de diciembre de 2026 en **us-east-1**. Es una demo para el jurado, **protegida con usuario y contraseña**
(los tiene el equipo; no están en el repo). El enlace desplegado es opcional en las bases: no suma ni resta puntos.

- **Web:** https://main.d2ysvveas6hq6d.amplifyapp.com (pide usuario y contraseña).
- La web y la API usan el **mismo código** que corre en local. La única diferencia es el adaptador `backend/lambda.js`.

## Qué hay

| Recurso | Configuración | Protección |
|---|---|---|
| **Amplify** `horizonte`, rama `main` | Web estática subida a mano (sin conectar GitHub). Reenvía `/api/*` a la API, así el navegador nunca ve la dirección de la API | **Usuario y contraseña** para todo el sitio, incluida `/api` |
| **API Gateway** (HTTP API) `horizonte-api` | Ruta `ANY /api/{proxy+}` → Lambda | **Límite global: 1 pedido/s, ráfaga de 3**. Su dirección no está en el repo ni en la web |
| **Lambda** `horizonte-api` | Node 22 (arm64), 512 MB, 30 s, `MODO_IA=bedrock`, `BEDROCK_MODEL_ID=openai.gpt-oss-120b-1:0` | Plazo del agente de **25 s** (API Gateway corta a los 30 s). Voz apagada. Sin claves: usa el rol |
| **Rol IAM** `horizonte-lambda` | Solo `bedrock:InvokeModel` sobre gpt-oss-120b y escribir en su propio grupo de registros | Mínimo privilegio |
| **CloudWatch Logs** `/aws/lambda/horizonte-api` | Retención de 7 días | Solo método, ruta, estado, duración y métricas del modelo; nunca texto del estudiante |
| **AWS Budgets** | Se reutilizan las alertas que ya tenía la cuenta | Aviso por correo |

**Límite de costo:** cada conversación completa cuesta ~US$ 0,003 en Bedrock (tarifa NO confirmada; ver `eval/RESULTADOS.md`).
Lo demás entra en la capa gratuita. La cuenta permite 10 Lambdas simultáneas en total, así que no se pudo reservar un tope menor;
el freno es el límite de API Gateway.

**Verificado al desplegar:** sin contraseña, la web y `/api/salud` responden 401. Con contraseña, la web responde 200, `/api/salud`
responde `modo: bedrock` y `/api/rutas` con P03 devolvió C26, C25 y C39 en 5 s.

## Cómo se armó (para repetirlo)

```bash
node scripts/empaquetar-lambda.mjs          # .despliegue/lambda/: backend, 3 CSV y dependencias de producción
# comprimir .despliegue/lambda/ en lambda.zip y subirlo:
aws lambda update-function-code --function-name horizonte-api --zip-file fileb://lambda.zip --profile <perfil> --region us-east-1

npm run build                                # dist/
# comprimir dist/ en web.zip; en Amplify: create-deployment → subir el zip a zipUploadUrl → start-deployment
```

`.despliegue/` está en `.gitignore`.

## Cómo apagarlo

En este orden, con un perfil con permisos (`--region us-east-1`):

```bash
aws amplify delete-app --app-id d2ysvveas6hq6d
aws apigatewayv2 delete-api --api-id <id de horizonte-api>     # aws apigatewayv2 get-apis
aws lambda delete-function --function-name horizonte-api
aws logs delete-log-group --log-group-name /aws/lambda/horizonte-api
aws iam delete-role-policy --role-name horizonte-lambda --policy-name horizonte-minimo
aws iam delete-role --role-name horizonte-lambda
```

## Antes de usarlo con estudiantes reales (no es el caso de la demo)

- Rotar las claves y revisar la privacidad de Sol (hoy la voz está apagada en el despliegue).
- Cambiar la contraseña compartida por un acceso real y agregar un límite por persona (AWS WAF con un API Gateway REST o CloudFront).
