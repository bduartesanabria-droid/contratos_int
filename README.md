# Regla Clara: contratos inteligentes ejecutables

Demo educativa con cinco contratos Solidity desplegados y ejecutados en una blockchain local Hardhat. Las transacciones y los ETH son locales/de prueba; no se usa una red pública ni dinero real.

Los roles y los recorridos de prueba toman como referencia funcional [`agropay-taller`](https://github.com/RobinsonAG1/agropay-taller); los contratos de esta demo se implementan y prueban en este proyecto.

## Requisitos

- Node.js 20 o superior
- npm

## Iniciar la demo

Abre tres terminales en la carpeta del proyecto:

1. Instala dependencias una vez: `npm install`
2. Inicia la blockchain local: `npm run chain`
3. En otra terminal, compila y despliega los contratos: `npm run deploy:local`
4. En una tercera terminal, inicia la web: `npm run dev`
5. Abre la URL que muestra Vite, normalmente `http://127.0.0.1:5173`.

La web se conecta a Hardhat a través de un proxy local. No requiere MetaMask. En cada contrato, las tarjetas de actores cambian la cuenta firmante con un clic; también puedes usar el selector global. Cambiar de cuenta conserva los valores escritos en los formularios.

Si detienes y reinicias Hardhat, su estado desaparece: vuelve a ejecutar `npm run deploy:local` antes de usar la web. Las direcciones desplegadas se escriben en `deployed-contracts.json`, que es un archivo local generado.

## Recorrido rápido

- **Cadena de frío:** laboratorio Cuenta 0 crea el lote y firma lecturas con nonce único; el transportista puede enviar la transacción y el hospital (Cuenta 2) solo entrega si el lote nunca entró en cuarentena. Sombra (Cuenta 19) permite probar firmas/acciones no autorizadas.
- **Miel:** cooperativa Cuenta 0 despliega; laboratorio Cuenta 1 firma un dictamen por lote. Los valores se escalan a centésimas de humedad/HMF y décimas de delta. El comprador (Cuenta 2) consulta el veredicto y hash del informe.
- **Votación:** se muestran tres candidatos. La raíz del censo Merkle contiene las Cuentas 1–4 al desplegar; Ana, Beto, Caro y Dani pueden firmar sus papeletas. El contrato valida firma, proceso, prueba de censo y nullifier por identidad. Sombra (Cuenta 19) queda fuera del censo. Cuenta 0 puede cerrar el proceso; cerrado, no acepta votos. El evento no publica la dirección del votante, pero la transacción y su firma pueden vincularse a una billetera: no ofrece voto secreto.
- **AgroPay:** el comprador (Cuenta 0) deposita una garantía común; el oráculo (Cuenta 1) autoriza pagos de lotes o registra rechazos; el productor (Cuenta 2) retira su saldo; el auditor (Cuenta 3) consulta la garantía y autorización.
- **GovTrust:** la entidad (Cuenta 0) deposita garantía y crea hitos con plazo; el supervisor (Cuenta 2) aprueba; el contratista (Cuenta 1) cobra los hitos aprobados. Si un hito no se aprueba a tiempo, la entidad lo reembolsa. El botón de adelantar tiempo solo afecta al reloj de la cadena local y sirve para probar vencimientos.

Los identificadores de lotes e hitos son únicos y se convierten en hashes antes de guardarse en la cadena.

## Pruebas

`npm test` ejecuta las pruebas de los cinco contratos, incluidas firmas falsas, nonces repetidos, prueba Merkle, nullifier, permisos, pagos y vencimientos. `npm run compile` compila el código Solidity.

## Límites importantes

Los formularios son una interfaz de demostración para firmantes locales de Hardhat. La temperatura, humedad, análisis de laboratorio, participación electoral y dictámenes del oráculo se introducen manualmente: el contrato no comprueba la realidad de esos datos. Los votos y los conteos de esta demo son públicos en la cadena. Estos contratos no están auditados y no deben desplegarse para custodiar fondos reales ni usarse en elecciones, compras o certificaciones de producción.
