# Despliegue en AWS (demo)

Desplegado el 2 de diciembre de 2026 en **us-east-1**. Es una demo **abierta** (sin contraseña) con límites de uso y de gasto. El enlace desplegado es opcional en las bases: no suma ni resta puntos.

- **Web:** https://main.d2ysvveas6hq6d.amplifyapp.com
- La web y la API usan el **mismo código** que corre en local. La única diferencia es el adaptador `backend/lambda.js`.

## Qué hay

| Recurso | Configuración | Protección |
|---|---|---|
| **Amplify** `horizonte`, rama `main` | Web estática subida a mano (sin conectar GitHub). Reenvía `/api/*` a la API, así el navegador nunca ve la dirección de la API | Sitio abierto. La dirección de la API no se expone |
| **API Gateway** (HTTP API) `horizonte-api` | Ruta `ANY /api/{proxy+}` → Lambda | **Límite global: 5 pedidos/s, ráfaga de 10**. Su dirección no está en el repo ni en la web |
| **Lambda** `horizonte-api` | Node 22 (arm64), 512 MB, 30 s, `MODO_IA=bedrock`, `BEDROCK_MODEL_ID=openai.gpt-oss-120b-1:0` | Plazo del agente de **25 s** (API Gateway corta a los 30 s). Voz apagada. Sin claves: usa el rol. **Guardrail de tema** y **40 000 tokens por persona por hora** (`CUOTA_TABLA`, `CUOTA_SAL`) |
| **Rol IAM** `horizonte-lambda` | Solo `bedrock:InvokeModel` sobre gpt-oss-120b, leer y sumar en su tabla de cuota y escribir en su propio grupo de registros | Mínimo privilegio |
| **DynamoDB** `horizonte-cuota` | Bajo demanda, TTL en `exp` (2 h) | Clave = HMAC de IP + hora: **la IP no se guarda** |
| **AWS Budgets** `horizonte-tope-30` | US$ 30 al mes, aviso al 80 % | **Al 100 % adjunta sola** la política `horizonte-corte-ia` (niega Bedrock) al rol de la Lambda, con el rol `horizonte-budgets-corte`. El costo real llega con horas de retraso |
| **CloudWatch Logs** `/aws/lambda/horizonte-api` | Retención de 7 días | Solo método, ruta, estado, duración y métricas del modelo; nunca texto del estudiante |
| **AWS Budgets** | Se reutilizan las alertas que ya tenía la cuenta | Aviso por correo |

**Límite de costo:** cada conversación completa cuesta ~US$ 0,003 en Bedrock (tarifa NO confirmada; ver `eval/RESULTADOS.md`).
Lo demás entra en la capa gratuita. La cuenta permite 10 Lambdas simultáneas en total, así que no se pudo reservar un tope menor;
los frenos son el límite por persona, el de API Gateway y el tope de US$ 30.

**Verificado al desplegar (2 dic, 12:10):** la web responde 200 sin contraseña; «haz una función de python» devuelve `fuera_de_tema`
sin llamar a la IA; «me gusta programar y los videojuegos» guardó el interés en 2,7 s y sumó 3 877 tokens a la cuota de esa persona.
La posición de la IP real en `X-Forwarded-For` (tercera desde el final) se comprobó con un pedido real. Antes: `/api/rutas` con P03 devolvió C26, C25 y C39 en 5 s.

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
aws budgets delete-budget --account-id <cuenta> --budget-name horizonte-tope-30
aws amplify delete-app --app-id d2ysvveas6hq6d
aws apigatewayv2 delete-api --api-id <id de horizonte-api>     # aws apigatewayv2 get-apis
aws lambda delete-function --function-name horizonte-api
aws logs delete-log-group --log-group-name /aws/lambda/horizonte-api
aws iam delete-role-policy --role-name horizonte-lambda --policy-name horizonte-minimo
aws iam detach-role-policy --role-name horizonte-lambda --policy-arn arn:aws:iam::<cuenta>:policy/horizonte-corte-ia   # solo si se aplicó
aws iam delete-role --role-name horizonte-lambda
aws iam delete-role-policy --role-name horizonte-budgets-corte --policy-name solo-corte-horizonte
aws iam delete-role --role-name horizonte-budgets-corte
aws iam delete-policy --policy-arn arn:aws:iam::<cuenta>:policy/horizonte-corte-ia
aws dynamodb delete-table --table-name horizonte-cuota
```

## Antes de usarlo con estudiantes reales (no es el caso de la demo)

- Rotar las claves y revisar la privacidad de Sol (hoy la voz está apagada en el despliegue).
- Una IP compartida (un colegio con un solo wifi) comparte el límite por persona: para uso real, un acceso por estudiante o AWS WAF.
