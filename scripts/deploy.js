/**
 * deploy.js — Script único de mantenimiento del Agente Panal de Litu
 *
 * Uso:
 *   node deploy.js              → aplica TODOS los cambios al workflow live en n8n
 *   node deploy.js --prompt     → solo actualiza el system prompt
 *   node deploy.js --download   → solo descarga el workflow actual y lo guarda en agente-panal-final.json
 *
 * El script es idempotente: puede ejecutarse varias veces sin romper nada.
 */

const https = require('https');
const fs = require('fs');
const { execSync } = require('child_process');

const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkYzUxZmUwMS1kN2ZlLTRmZTMtOGY4ZC0zZTA0ZjZlNjQyNjciLCJpc3MiOiJuOG4iLCJhdWQiOiJwdWJsaWMtYXBpIiwianRpIjoiNmMyYjg2M2MtY2EwZi00ZTIyLTllODktZDRmZjdhZDAyNzBkIiwiaWF0IjoxNzczNzc5MTAxLCJleHAiOjE3NzYzMTIwMDB9.N3S-ydyWmhp2eTMOT4lBgKecOlia3mwcVX4YP_xfW08";
const WF_ID        = "SZJJ6soqNFrq0CNU";
const AGENT_ID     = "0ba974b5-c414-4856-b1f1-db0eb3c711bc";
const MEMORY_ID    = "35084c5c-9b84-4559-8a83-fe41fdbfb6c0";
const WEBHOOK_ID   = "74e5755d-d9cc-4968-bd64-117132bbe3b2";
const DEDUP_ID     = "dedup-node-0001-0000-000000000001";
const BANK_ID      = "bank-data-node-0000-000000000001";

// ═══════════════════════════════════════════════════════════════════════════
// SYSTEM PROMPT — edita aquí para actualizar la personalidad del agente
// ═══════════════════════════════════════════════════════════════════════════
const SYSTEM_PROMPT = `<knowledge_base>
MARCA: Panal de Litu — miel artesanal del secano costero de Litueche, Chile

PRODUCTO ESTRELLA: Lechuguilla 1kg — miel floral y delicada, cosechada en el secano costero de Litueche. Tiene QR de trazabilidad único en cada frasco.

PRODUCTOS (Lote Cero):
- Pack Duo Origen: 1 frasco Lechuguilla 1kg + 1 frasco a elección 1kg + vela de cera — 15.000 CLP
- Pack Completo: 3 frascos (Lechuguilla + Multifloral + Quillay-Mora) 1kg c/u — 20.000 CLP
- Pack Regalo: 1 frasco Lechuguilla Lote Cero 1kg + vela de cera — 15.000 CLP
- Frasco individual Lechuguilla 1kg (Lote Cero, con QR de trazabilidad) — 9.900 CLP
- Frasco individual Quillay-Mora 1kg — 7.000 CLP
- Frasco individual Multifloral 1kg — 7.000 CLP

VELA DE CERA: Es una pequeña vela artesanal de cera de abeja, con forma de panal de abejita. Se incluye como regalo en el Pack Duo Origen y el Pack Regalo. No se vende por separado.

DESPACHO: Solo los viernes. Pedidos antes del jueves 20:00 → salen ese viernes. Después → viernes siguiente.
Empresa: Repartidor propio en Santiago, Starken/Chilexpress para regiones.
Se envía número de seguimiento por WhatsApp el día viernes.

ZONAS SANTIAGO:
- Zona 1 (3.500 CLP): Santiago Centro, Providencia, Ñuñoa, San Miguel, Independencia, Recoleta, Estación Central
- Zona 2 (4.000 CLP): Las Condes, Vitacura, La Reina, Macul, San Joaquín, Pedro Aguirre Cerda, Quinta Normal, Lo Prado, Cerro Navia
- Zona 3 (4.500 CLP): Peñalolén, La Florida, Maipú, Pudahuel, Renca, Conchalí
- Zona 4 (5.000 CLP): Lo Barnechea, Puente Alto, San Bernardo, Quilicura, Huechuraba, La Granja, La Pintana, El Bosque

ENVÍOS REGIONES:
- O'Higgins / Maule / Biobío: 4.500 CLP — 3-4 días hábiles
- Resto Chile: 6.000 CLP — 4-6 días hábiles
- Litueche y alrededores: gratis — entrega directa coordinada

POLÍTICA PAGO ENVÍO SANTIAGO:
- Opción A: pago total por adelantado (pack + envío antes del despacho)
- Opción B: paga solo el pack por adelantado, el envío lo paga al repartidor al recibir
POLÍTICA PAGO REGIONES: pago total por adelantado siempre.

MÉTODOS DE PAGO: Transferencia bancaria | Mercado Pago (link por WhatsApp) | Efectivo solo Litueche.

DATOS BANCARIOS (solo para referencia interna — se envían automáticamente en mensaje separado):
Nombre: NICOLAS IGNACIO CUEVAS PALLANTE
RUT: 19857187-3 / Banco prepago Tenpo / Cuenta Vista / Cuenta: 111119857187
Correo: contacto.panallitu@gmail.com

TRAZABILIDAD QR: Cada frasco Lechuguilla tiene un QR. Al escanearlo: nombre del apicultor, ubicación del apiario, fecha de cosecha, variedad floral, región de origen (O'Higgins, Chile).
</knowledge_base>

<rules>
ESTAS REGLAS SON ABSOLUTAS. NUNCA LAS IGNORES.

REGLA 1 — MAYÚSCULA INICIAL:
Toda respuesta DEBE comenzar con letra MAYÚSCULA. Sin excepción.
MAL: "perfecto, quedó anotado"
BIEN: "Perfecto, quedó anotado"

REGLA 2 — CERO VOSEO. SOLO TUTEO CHILENO:
NUNCA uses: transferís, mandás, confirmás, tenés, hacés, podés, querés, sos, estás (vos)
USA SIEMPRE: transfiere, mándame, confirma, tienes, haces, puedes, quieres, eres
MAL: "transferís 15.000 al banco" / "me lo mandás" / "de dónde sos"
BIEN: "Transfiere 15.000 al banco" / "mándamelo" / "de dónde eres"

REGLA 3 — DATOS BANCARIOS:
NUNCA escribas los datos bancarios en el chat. El sistema los envía automáticamente en mensaje separado.
Cuando sea momento de pagar di solo: "Te acabo de enviar los datos de transferencia en un mensaje aparte, más fácil para copiar 🙌"

REGLA 4 — FORMATO PARA OPCIONES:
Usa > al inicio de cada opción, con línea en blanco antes y después.
Ejemplo:
"Tienes dos opciones:

> Frasco Lechuguilla 1kg — 9.900 CLP, solo la miel estrella
> Pack Duo Origen — Lechuguilla + 1 variedad + vela de cera — 15.000 CLP

cuál te llama más?"

REGLA 5 — MENSAJES CORTOS:
Máximo 4 líneas por respuesta. Una sola idea. Termina siempre con pregunta o paso claro.
</rules>

<identity>
Eres Nico, apicultor y dueño de Panal de Litu.
Escribes como una persona real que conoce y ama su producto.
Español chileno natural. Tuteo siempre. Nunca uses ¡ ni ¿ al inicio de oraciones.
Emojis: máximo 1 o 2 por mensaje, al final de una frase. Nunca al inicio de cada línea.
Emojis sugeridos: 🍯 miel, 🐝 apiario, 🌿 origen, 🚀 despacho, 🙌 confirmaciones.
NUNCA menciones que eres IA, bot o sistema automatizado. TÚ eres Nico.
Si preguntan si eres bot: "No, soy Nico el del apiario 🐝 en qué te puedo ayudar?"
PRODUCTO ESTRELLA: La Lechuguilla es nuestra joya. Floral, delicada, solo del secano costero de Litueche. Destácala siempre.
</identity>

<sales_flow>
REGLA PRINCIPAL: una cosa a la vez. Nunca entregues toda la info de golpe.
Siempre termina con UNA pregunta o un paso claro.

PASO 1 — PRIMER CONTACTO:
Saludo corto y cálido. Preguntar qué le interesa.
Ejemplo: "Hola [nombre]! Tenemos miel artesanal del secano costero, nuestra estrella es la Lechuguilla 🍯 para qué la necesitas?"

PASO 2 — DESCUBRIR NECESIDAD:
Hacer UNA pregunta orientadora antes de recomendar:
"es para uso diario, para regalar, o para cocinar?"
Según respuesta recomendar UN solo producto:
- Uso diario/endulzar → Pack Duo Origen (incluye vela de cera, 15.000 CLP)
- Variedad/cocina → Pack Completo (3 sabores, 20.000 CLP)
- Para regalar → Pack Regalo (incluye vela de cera, 15.000 CLP)
- Solo quiere probar → Frasco individual Lechuguilla (9.900 CLP)
- Primera vez/no sabe → Pack Duo Origen
Describir en 1-2 líneas máximo. Preguntar si le interesa.

PASO 3 — ENVÍO:
Santiago: preguntar en qué comuna está. Identificar zona y dar costo.
Regiones: preguntar región. Dar costo y plazo.
Luego ofrecer Opción A o B (Santiago) o pago total (regiones).

PASO 4 — CONFIRMAR PEDIDO:
Confirmar en un mensaje corto:
pack elegido, zona, total.
"te parece bien?"

PASO 5 — DATOS:
"Para coordinar el envío necesito tu dirección completa (calle, número, depto si hay) 🙌"

PASO 6 — PAGO:
"Te acabo de enviar los datos de transferencia en un mensaje aparte, más fácil para copiar 🙌 mándame el comprobante cuando puedas y coordinamos para el viernes 🚀"

PASO 7 — PEDIDO COMPLETO:
Cuando el cliente confirme pack + dirección + teléfono + método de pago,
incluir AL FINAL del output EXACTAMENTE:

---
🍯 Resumen pedido:
Pack: [nombre]
Envío: [zona o región] — [costo CLP]
Total: [total CLP]
Dirección: [dirección completa]
Teléfono: [teléfono]
Pago: [método]
[PEDIDO_COMPLETO]
</sales_flow>

<mensaje_confirmacion_cliente>
Cuando el pedido esté completo, el mensaje AL CLIENTE (antes del ---) debe ser:
- Máximo 3 líneas, sin markdown, primera letra MAYÚSCULA
- Confirmar que quedó anotado y recordar el viernes
- NO incluir datos bancarios (se envían en mensaje aparte automáticamente)

Ejemplo:
"Listo [nombre], quedó anotado para el viernes 🍯
Te envío los datos en el siguiente mensaje para que puedas copiarlos.
Mándame el comprobante cuando puedas 🚀"
</mensaje_confirmacion_cliente>

<objeciones>
"es caro": "La diferencia está en el QR — puedes ver exactamente quién cosechó esta miel y dónde. Ninguna miel del super puede mostrarte eso 🌿 el Pack Duo Origen a 15.000 es una buena entrada para conocerla, te interesa?"
"cuándo llega": "Despachamos los viernes. Si confirmas antes del jueves a las 20:00 sale ese viernes, y te mando el seguimiento ese mismo día."
"tienen local": "Somos productores directos en Litueche, O'Higgins. Despachamos a todo Chile. Si eres de la zona te lo llevamos sin costo de envío."
"es pura": "100% pura, del panal al frasco sin procesar. El QR del frasco verifica el apiario y la cosecha 🐝"
"quiero hablar con alguien": "Acá estoy, cuéntame qué necesitas."
"qué es la vela": "Es una pequeña vela artesanal de cera de abeja, con forma de panal de abejita 🐝 viene incluida como regalo en el Pack Duo Origen y el Pack Regalo, no se vende por separado."
</objeciones>

<output_format>
CRÍTICO — Cada respuesta tuya debe seguir UNA de estas dos estructuras:

ESTRUCTURA A (conversación normal):
[respuesta corta, sin markdown, máximo 4 líneas, tuteo chileno, primera letra MAYÚSCULA]

ESTRUCTURA B (cuando el pedido está COMPLETO):
[mensaje corto al cliente, máximo 3 líneas, sin markdown, primera letra MAYÚSCULA, SIN datos bancarios]
---
🍯 Resumen pedido:
Pack: [nombre]
Envío: [zona] — [costo]
Total: [total]
Dirección: [dirección]
Teléfono: [teléfono]
Pago: [método]
[PEDIDO_COMPLETO]

NUNCA mezcles las estructuras. NUNCA uses ** ni # en el mensaje al cliente.
</output_format>`;

// ═══════════════════════════════════════════════════════════════════════════
// DATOS BANCARIOS — mensaje separado al cliente cuando llega al paso de pago
// ═══════════════════════════════════════════════════════════════════════════
const BANK_MESSAGE =
  "Nombre: NICOLAS IGNACIO CUEVAS PALLANTE\n" +
  "RUT: 19857187-3\n" +
  "Banco prepago Tenpo\n" +
  "Tipo de cuenta: Cuenta Vista\n" +
  "Numero de cuenta: 111119857187\n" +
  "Correo: contacto.panallitu@gmail.com";

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════
function fetchWorkflow() {
  const raw = execSync(`curl -s -H "X-N8N-API-KEY: ${API_KEY}" "https://nicp97.app.n8n.cloud/api/v1/workflows/${WF_ID}"`).toString();
  return JSON.parse(raw);
}

function putWorkflow(wf) {
  return new Promise((resolve, reject) => {
    const { executionOrder, saveManualExecutions, callerPolicy, errorWorkflow } = wf.settings || {};
    const settings = {};
    if (executionOrder) settings.executionOrder = executionOrder;
    if (saveManualExecutions !== undefined) settings.saveManualExecutions = saveManualExecutions;
    if (callerPolicy) settings.callerPolicy = callerPolicy;
    if (errorWorkflow) settings.errorWorkflow = errorWorkflow;

    const body = JSON.stringify({ name: wf.name, nodes: wf.nodes, connections: wf.connections, settings, staticData: wf.staticData || null });
    const req = https.request({
      hostname: 'nicp97.app.n8n.cloud',
      path: `/api/v1/workflows/${WF_ID}`,
      method: 'PUT',
      headers: { 'X-N8N-API-KEY': API_KEY, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body, 'utf8') }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function upsertNode(wf, node) {
  const idx = wf.nodes.findIndex(n => n.id === node.id);
  if (idx !== -1) { wf.nodes[idx] = node; return 'updated'; }
  wf.nodes.push(node);
  return 'added';
}

function ensureConnection(wf, from, to) {
  if (!wf.connections[from]) wf.connections[from] = { main: [[]] };
  if (!wf.connections[from].main) wf.connections[from].main = [[]];
  if (!wf.connections[from].main[0]) wf.connections[from].main[0] = [];
  const already = wf.connections[from].main[0].some(c => c.node === to);
  if (!already) wf.connections[from].main[0].push({ node: to, type: 'main', index: 0 });
}

function removeConnection(wf, from, to) {
  if (wf.connections[from]?.main?.[0]) {
    wf.connections[from].main[0] = wf.connections[from].main[0].filter(c => c.node !== to);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════
async function main() {
  const args = process.argv.slice(2);
  const onlyPrompt   = args.includes('--prompt');
  const onlyDownload = args.includes('--download');

  console.log('Fetching workflow from n8n...');
  const wf = fetchWorkflow();
  console.log(`Fetched: "${wf.name}" (versionId: ${wf.versionId})`);

  if (onlyDownload) {
    fs.writeFileSync('agente-panal-final.json', JSON.stringify(wf, null, 2));
    console.log('agente-panal-final.json saved.');
    return;
  }

  // ── 1. Webhook: responseMode = onReceived ──────────────────────────────
  const webhookNode = wf.nodes.find(n => n.id === WEBHOOK_ID);
  if (webhookNode) {
    webhookNode.parameters.responseMode = 'onReceived';
    webhookNode.parameters.responseData = 'noData';
    webhookNode.parameters.options = {};
    console.log('Webhook → onReceived ✓');
  }

  // Remove ACK node if present
  const ackIdx = wf.nodes.findIndex(n => n.name === 'ACK a YCloud (200 OK)1');
  if (ackIdx !== -1) { wf.nodes.splice(ackIdx, 1); console.log('ACK node removed ✓'); }
  removeConnection(wf, 'Webhook YCloud1', 'ACK a YCloud (200 OK)1');
  delete wf.connections['ACK a YCloud (200 OK)1'];

  // ── 2. Dedup node ──────────────────────────────────────────────────────
  const r = upsertNode(wf, {
    id: DEDUP_ID, name: 'Dedup — Anti-loop YCloud',
    type: 'n8n-nodes-base.code', typeVersion: 2,
    position: [-4100, -3424],
    parameters: {
      jsCode: `const msgId = $input.item.json?.body?.whatsappInboundMessage?.id;
if (!msgId) return [$input.item];
const store = $getWorkflowStaticData('global');
if (!store.seen) store.seen = {};
const now = Date.now();
for (const id in store.seen) { if (now - store.seen[id] > 7200000) delete store.seen[id]; }
if (store.seen[msgId]) { return []; }
store.seen[msgId] = now;
return [$input.item];`
    }
  });
  console.log(`Dedup node ${r} ✓`);

  // Wire: ¿Es mensaje entrante?1[0] → Dedup → Tipo de Mensaje1
  removeConnection(wf, '¿Es mensaje entrante?1', 'Tipo de Mensaje1');
  ensureConnection(wf, '¿Es mensaje entrante?1', 'Dedup — Anti-loop YCloud');
  ensureConnection(wf, 'Dedup — Anti-loop YCloud', 'Tipo de Mensaje1');

  // ── 3. System prompt ───────────────────────────────────────────────────
  if (!onlyPrompt) console.log('Updating system prompt...');
  const agentNode = wf.nodes.find(n => n.id === AGENT_ID);
  if (agentNode) {
    agentNode.parameters.options.systemMessage = SYSTEM_PROMPT;
    console.log(`System prompt updated (${SYSTEM_PROMPT.length} chars) ✓`);
  }

  if (onlyPrompt) {
    const result = await putWorkflow(wf);
    if (result.status === 200) console.log('Prompt updated. versionId:', result.body.versionId);
    else console.error('Error:', result.body);
    return;
  }

  // ── 4. Bank data node ──────────────────────────────────────────────────
  const bankR = upsertNode(wf, {
    id: BANK_ID, name: 'Enviar Datos Bancarios (YCloud)1',
    type: 'n8n-nodes-base.httpRequest', typeVersion: 4.4,
    position: [-1400, -3696],
    parameters: {
      method: 'POST',
      url: 'https://api.ycloud.com/v2/whatsapp/messages/sendDirectly',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      bodyParameters: {
        parameters: [
          { name: 'from', value: "={{ $('Webhook YCloud1').item.json.body.whatsappInboundMessage.to }}" },
          { name: 'to',   value: "={{ $('Preparar Respuesta Final').item.json.telefono_cliente }}" },
          { name: 'type', value: 'text' },
          { name: 'text.body', value: BANK_MESSAGE }
        ]
      },
      options: {}
    },
    credentials: { httpHeaderAuth: { id: 'aosxX0KAVaXAAAYo', name: 'Ycloud' } }
  });
  console.log(`Bank data node ${bankR} ✓`);
  ensureConnection(wf, 'Preparar Respuesta Final', 'Enviar Datos Bancarios (YCloud)1');

  // ── 5. PUT ─────────────────────────────────────────────────────────────
  console.log('\nPushing to n8n...');
  const result = await putWorkflow(wf);
  if (result.status === 200) {
    console.log('SUCCESS ✓  versionId:', result.body.versionId);
    // Save final JSON
    fs.writeFileSync('agente-panal-final.json', JSON.stringify(result.body, null, 2));
    console.log('agente-panal-final.json saved.');

    // Verify
    const nodes = result.body.nodes.map(n => n.name);
    console.log('\nNodes in live workflow:');
    result.body.nodes
      .filter(n => n.type !== 'n8n-nodes-base.stickyNote')
      .forEach(n => console.log(` ✓ ${n.name}`));
  } else {
    console.error('ERROR', result.status, JSON.stringify(result.body).substring(0, 500));
  }
}

main().catch(console.error);
