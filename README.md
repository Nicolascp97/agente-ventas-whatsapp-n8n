# 🐝 Agente de Ventas Autónomo — WhatsApp + n8n + Claude AI

[![n8n](https://img.shields.io/badge/n8n-workflow-orange)](https://n8n.io)
[![Claude](https://img.shields.io/badge/Claude-Haiku-blueviolet)](https://anthropic.com)
[![YCloud](https://img.shields.io/badge/WhatsApp-YCloud-green)](https://ycloud.com)
[![Telegram](https://img.shields.io/badge/Notificaciones-Telegram-blue)](https://telegram.org)

Agente de ventas conversacional 100% autónomo por WhatsApp, construido para **Panal de Litu** — miel artesanal del secano costero de Chile.

El agente gestiona el proceso completo de venta: atiende consultas, recomienda productos, calcula envíos, cierra pedidos y notifica al vendedor por Telegram — sin intervención humana.

---

## 🏗️ Arquitectura

```
Cliente WhatsApp
│
▼
YCloud Webhook ──► n8n Workflow
│
┌────┴─────────────────────┐
│                          │
Dedup Node               Tipo de Mensaje
(anti-retry loop)         (texto / audio / otro)
│
┌───────────┼───────────┐
│           │           │
Texto      Audio    No soportado
│                       │
Abeja Agente      Respuesta
(Claude Haiku)    automática
│
┌──────────┴──────────┐
│                     │
Pedido Completo?    Responder
│
┌──────────┼──────────┐
│          │          │
Confirmar  Datos     Telegram
(WhatsApp) Bancarios  (Nico)
```

---

## ✨ Funcionalidades

- **Conversación natural** en español chileno — el agente se presenta como Nico, el apicultor
- **Memoria por contacto** — recuerda el contexto de cada cliente (últimos 10 mensajes)
- **Soporte de audio** — transcribe notas de voz con Whisper (OpenAI)
- **Anti-loop** — deduplicación por message ID, evita reintentos de YCloud
- **Datos bancarios separados** — se envían en mensaje aparte para facilitar copia
- **Notificación Telegram** — cuando se cierra un pedido, Nico recibe el resumen completo
- **ACK inmediato** — responde 200 OK a YCloud en milisegundos (sin timeouts)

---

## 🧩 Stack tecnológico

| Componente | Tecnología |
|---|---|
| Orquestador | n8n (self-hosted / cloud) |
| LLM | Claude Haiku 4.5 (Anthropic) |
| WhatsApp API | YCloud |
| Transcripción voz | Whisper (OpenAI) |
| Notificaciones | Telegram Bot API |
| Deployment | n8n Cloud |

---

## 🚀 Cómo usar

### 1. Importar el workflow

En tu instancia de n8n: **Settings → Import workflow** → selecciona `workflow/agente-panal-final.json`

### 2. Configurar credenciales

En n8n crea las siguientes credenciales:

| Credencial | Tipo | Uso |
|---|---|---|
| `Ycloud` | HTTP Header Auth (`X-API-Key`) | Envío de WhatsApp |
| `Anthropic account` | Anthropic API | Claude Haiku |
| `Telegram account` | Telegram Bot API | Notificaciones |
| `api-ncp` (OpenAI) | OpenAI API | Transcripción audio |

### 3. Configurar el webhook en YCloud

Copia la URL del nodo **Webhook YCloud1** y pégala en tu dashboard de YCloud como webhook endpoint.

### 4. Personalizar el agente

Edita `scripts/deploy.js`:
- `SYSTEM_PROMPT` — personalidad, productos, precios, zonas
- `BANK_MESSAGE` — datos bancarios del negocio

Luego ejecuta:
```bash
node scripts/deploy.js              # aplica todos los cambios
node scripts/deploy.js --prompt     # solo actualiza el system prompt
node scripts/deploy.js --download   # descarga el estado actual del workflow
```

---

## 📁 Estructura del proyecto

```
├── workflow/
│   └── agente-panal-final.json   # Workflow completo de n8n (importable)
├── scripts/
│   └── deploy.js                 # Script de mantenimiento y actualización
├── README.md
└── .gitignore
```

---

## 🔑 Variables a reemplazar

Busca en `agente-panal-final.json` y reemplaza con tus valores:

| Variable | Descripción |
|---|---|
| `REEMPLAZAR_CON_TU_TELEGRAM_CHAT_ID` | ID del chat de Telegram para notificaciones |
| Credencial Ycloud | Tu API Key de YCloud |
| Credencial Anthropic account | Tu API Key de Anthropic |

---

## 👤 Autor

Desarrollado por Nicolás Cuevas — automatización de negocios con IA
