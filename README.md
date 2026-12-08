# 🦅 CondorFi - Quantitative Trading Terminal

<div align="center">

![CondorFi Logo](condorfi-ui/src/assets/condorfi-logo.png)

**Plataforma institucional para la gestión de portafolios y análisis cuantitativo de mercados (TradFi y Cripto).**  
Diseñada para el inversor activo en mercados globales y en la plaza financiera argentina (BYMA / CEDEARs / Cripto / Wall Street).

[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20RLS-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel Serverless](https://img.shields.io/badge/Vercel-Serverless%20Functions-000000?logo=vercel&logoColor=white)](https://vercel.com/)
[![Telegram Bot API](https://img.shields.io/badge/Telegram-Bot%20API%20v7-2CA5E0?logo=telegram&logoColor=white)](https://core.telegram.org/bots/api)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

[🌐 Demo en Vivo](https://condorfi.vercel.app) • [📱 Bot Oficial @CondorFi_bot](https://t.me/CondorFi_bot)

</div>

---

## 📌 Visión General

**CondorFi** es una terminal cuantitativa de grado institucional que unifica el monitoreo *Mark-to-Market* en vivo, la ingestión masiva y concurrente de cotizaciones financieras y un motor algorítmico de alertas vía Telegram basado en análisis técnico matemático (MTFA - *Multi-Timeframe Analysis*).

Resuelve la dispersión de activos de los inversores argentinos y de la región, permitiendo consolidar en una única cartera:
* **CEDEARs y Renta Fija Local (.BA / BYMA)** con tipo de cambio implícito (CCL).
* **Acciones y ETFs Globales (Wall Street / NYSE / NASDAQ)** en USD.
* **Criptoactivos y Stablecoins (USDT, BTC, ETH, SOL)** cruzados con el Dólar Cripto en tiempo real.

---

## ✨ Características Principales

### 💵 Gestión Multidivisa y FX en Vivo
* **Cotización Cruzada en Tiempo Real (ARS/USD):** Integración en vivo con cotizaciones de arbitraje y Dólar Cripto, descartando valores estáticos o mocks.
* **Lógica Inteligente de CEDEARs (.BA):** Detección automática de instrumentos locales de BYMA; si el activo finaliza en `.BA`, el sistema reconoce que su precio base ya incorpora el Contado con Liquidación (CCL) implícito, evitando sobrevaluaciones accidentales por doble conversión FX.
* **Autocomplete de Activos sin Límites:** Buscador combobox unificado sobre el catálogo total de Acciones, ETFs, Bonos Soberanos, Cripto e Índices.

### 📐 Motor Cuantitativo Automatizado (MTFA & RSI)
* **Algoritmo de Alisado Exponencial de Wilder:** Cálculo fiel del Índice de Fuerza Relativa (RSI de 14 períodos) en JavaScript puro, superando las distorsiones de las medias móviles simples (SMA).
* **Reglas de Disparo Cuantitativas:**
  * 🟢 **Señal de Compra (Sobreventa extrema):** $\text{RSI} < 30$
  * 🔴 **Señal de Venta (Sobrecompra extrema):** $\text{RSI} > 70$
* **Control de Riesgo de Portafolio:** Alertas complementarias de *Take Profit* ($\ge +10\%$) y *Stop Loss / Riesgo* ($\le -7\%$) sobre costo base promedio.

### 📱 Alertas Instantáneas vía Telegram Bot
* **Bot Oficial [@CondorFi_bot](https://t.me/CondorFi_bot):** Integrado mediante Webhooks serverless (`/api/telegram.js`).
* **Vinculación Segura OTP & Deep-Linking:** Generación de códigos unívocos (ej. `CDF-9K42`) y redirección con un clic a `https://t.me/CondorFi_bot?start=CODIGO`.
* **Despacho Universal de Alertas (`/api/telegram/send.js`):** Endpoint privado que valida la sesión autenticada del operador en Supabase y despacha mensajes estructurados con soporte de Markdown.
* **Test de Conectividad en Vivo:** Botón interactivo en frontend para validar en 1 segundo la recepción de alertas en el teléfono del usuario.

### 🛡️ Aislamiento Institucional Multi-Tenant (RLS)
* **Row Level Security en PostgreSQL:** Políticas estrictas de Supabase donde cada fila de `cartera_activa` y `telegram_links` está ligada al `auth.uid()`.
* **Privacidad Total:** Es matemáticamente imposible que un usuario consulte, modifique o envíe alertas al portafolio o chat_id de otro operador.
* **Autenticación Híbrida:** Google OAuth 2.0 y Magic Link / Email & Password, con muro de registro para proteger las herramientas analíticas de la terminal.

---

## 🏗️ Arquitectura Técnica y Stack

```mermaid
flowchart TD
    subgraph Frontend ["Frontend (SPA en Vercel)"]
        UI["React 19 + Vite + Tailwind CSS"]
        AuthCtx["AuthContext (Google OAuth)"]
        FXCtx["CurrencyContext (Dólar Cripto en Vivo)"]
        PortafolioUI["Portafolio & Autocomplete Combobox"]
        TeleConfig["TelegramConfig (Test en Vivo & DeepLink)"]
    end

    subgraph Serverless ["Backend Serverless (Vercel Functions)"]
        ApiSend["/api/telegram/send.js\n(Gateway Seguro de Salida)"]
        ApiWebhook["/api/telegram.js\n(Webhook Receptor de Bot)"]
        ApiScanner["/api/cron/scanner.js\n(Motor Cuantitativo MTFA)"]
        ApiScrapper["/api/scrapper-tradfi.js\n(Ingestor Concurrente TradFi)"]
    end

    subgraph Automation ["Orquestación 100% Gratuita (GitHub Actions Node.js)"]
        GHA_Market["scanner-cron.yml\n(*/30 14-20 * * 1-5)\nHorario bursátil BYMA/Wall Street"]
        GHA_Crypto["crypto-bot-cron.yml\n(0 */2 * * *)\nCripto 24/7 + Retención DB"]
        Runner["condorfi-ui/scripts/run-crons.mjs\n(Ejecución directa en Node.js, 0 CPU Vercel)"]
    end

    subgraph Storage ["Base de Datos & Auth (Supabase Free Plan)"]
        Auth["Supabase Auth (JWT)"]
        DB_Cartera["public.cartera_activa (RLS)"]
        DB_Links["public.telegram_links (RLS)"]
        DB_Quotes["public.cotizaciones_tradfi / historicas\n(Limpieza automática 14-30 días)"]
    end

    subgraph Feeds ["Proveedores de Datos Externos"]
        YF["Yahoo Finance API\n(Velas 1D/1H, TradFi, CEDEARs)"]
        Binance["Binance / CriptoYa API\n(Klines & Arbitraje Cripto)"]
        DolarApi["DolarAPI / CriptoYa\n(FX Dólar Cripto en Vivo)"]
        TelegramAPI["Telegram Bot API\n(sendMessage HTTPS)"]
    end

    GHA_Market -->|node scripts/run-crons.mjs market| Runner
    GHA_Crypto -->|node scripts/run-crons.mjs crypto| Runner
    Runner -->|Consulta posiciones y retención| DB_Cartera
    Runner -->|Persiste cotizaciones y limpia >14d| DB_Quotes
    Runner -->|Velas históricas| YF
    Runner -->|Velas y spreads cripto| Binance
    Runner -->|Despacha alerta directa| TelegramAPI

    UI -->|Google OAuth| Auth
    UI -->|FX vivo| DolarApi
    UI -->|CRUD posiciones| DB_Cartera
    UI -->|POST /api/telegram/send| ApiSend

    TelegramAPI -->|POST Webhook| ApiWebhook
    ApiWebhook -->|Valida código OTP| DB_Links
    ApiSend -->|Verifica chat_id| DB_Links
    ApiSend -->|HTTPS sendMessage| TelegramAPI
```

---

## 🚀 Desafíos Técnicos Resueltos

### 1. Arquitectura de Notificaciones Webhook Segura
* **El Problema:** Asociar de manera confiable un usuario autenticado en la web con su cuenta de Telegram sin exponer identidades ni sufrir colisiones entre cuentas.
* **La Solución:** Sistema de vinculación mediante One-Time Passwords (OTP) alfanuméricos con deep-linking (`/start CODIGO`). El Webhook oficial consulta Supabase con Service Role Keys para validar el código, asocia el `telegram_chat_id` correspondiente y activa la verificación RLS instantáneamente, permitiendo al frontend actualizarse en tiempo real mediante Supabase Channels y polling defensivo.

### 2. Optimización Serverless y Límites de Payload (Vercel)
* **El Problema:** El scraper de activos masivos devolvía arrays consolidados con cientos de instrumentos financieros con indicadores técnicos, provocando el fallo `Response data too large` en servicios de cron externos y cuellos de botella de memoria en Node.js.
* **La Solución:** Desacople estricto entre ingestión y telemetría HTTP. Los datos se persisten en lote (`bulk insert`) en Supabase y la función retorna un payload ultraligero de confirmación (~150 bytes con status, tiempo de ejecución y total de filas procesadas), asegurando estabilidad 24/7 sin bloqueos por memoria.

### 3. Automatización 100% Gratuita en GitHub Actions (0 CPU en Vercel)
* **El Problema:** Las cuentas gratuitas de Vercel (Hobby) limitan los cron jobs integrados a 1 ejecución diaria y aplican una cuota mensual estricta de *Fluid Active CPU* (4 horas/mes). Invocar endpoints HTTP de Vercel desde `cron-job.org` agotaba esa cuota a mitad de mes y pausaba los despliegues (`402 DEPLOYMENT_DISABLED`). Adicionalmente, la acumulación ilimitada de filas en Supabase podía acercarse al límite gratuito de 500 MB.
* **La Solución:**
  * Se eliminaron los crons de `vercel.json` y se reemplazaron invocaciones HTTP externas por ejecución **directa en Node.js dentro de GitHub Actions** mediante [`condorfi-ui/scripts/run-crons.mjs`](condorfi-ui/scripts/run-crons.mjs):
    * [`.github/workflows/scanner-cron.yml`](.github/workflows/scanner-cron.yml) (`*/30 14-20 * * 1-5`): escáner MTFA, scraper TradFi e insights durante horario bursátil de BYMA y Wall Street.
    * [`.github/workflows/crypto-bot-cron.yml`](.github/workflows/crypto-bot-cron.yml) (`0 */2 * * *`): recolector de arbitraje cripto 24/7, insights cripto y tarea `cleanup`.
  * **Retención Automática en Supabase:** La tarea `cleanup` elimina automáticamente cotizaciones con más de 14 días y alertas con más de 30 días, manteniendo la base de datos por debajo de los 500 MB del plan gratuito y consumiendo **0 CPU en Vercel** para tareas en segundo plano.

### 4. Fidelidad Matemática del RSI (Wilder's Smoothing)
* **El Problema:** Las librerías genéricas de análisis técnico suelen aproximar el RSI utilizando medias móviles simples (SMA), generando señales falsas de sobrecompra o sobreventa en activos de alta volatilidad.
* **La Solución:** Implementación fiel en JavaScript moderno del método original de J. Welles Wilder: primer ciclo sobre las primeras 14 velas seguido de suavizado exponencial ponderado `(avgGain * 13 + gain) / 14` para el resto de la serie histórica.

---

## 💻 Instalación y Configuración Local

### Prerrequisitos
* Node.js v20+ o v22+
* Cuenta en [Supabase](https://supabase.com)
* Bot de Telegram creado en [@BotFather](https://t.me/botfather)

### 1. Clonar el repositorio
```bash
git clone https://github.com/edumoyano86/CondorFi.git
cd CondorFi
```

### 2. Instalar dependencias
```bash
# Dependencias raíz y del frontend
npm install
npm --prefix condorfi-ui install
```

### 3. Configurar variables de entorno
Crea un archivo `.env` en la raíz y en `condorfi-ui/`:

```env
# Supabase
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_public_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_secret_key

# Telegram Bot API
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz

# Cron & Endpoints (Opcional)
CRON_SECRET=tu_secreto_para_proteger_los_cron_endpoints
```

### 4. Inicializar base de datos
Ejecuta el script SQL incluido en tu consola de Supabase:
```bash
# Contenido disponible en:
schema.sql
```

### 5. Iniciar en entorno de desarrollo
```bash
npm run dev
```
La aplicación estará disponible en `http://localhost:5173`.

### 6. GitHub Repository Secrets (para Crons Gratuitos en GitHub Actions)
En tu repositorio de GitHub ve a **Settings → Secrets and variables → Actions** y configura:
* `SUPABASE_URL`: URL de tu proyecto en Supabase (`https://...supabase.co`).
* `SUPABASE_SERVICE_ROLE_KEY`: Service Role Key de Supabase (permite escritura y limpieza batch saltando RLS de usuario).
* `TELEGRAM_BOT_TOKEN`: Token del bot generado en `@BotFather`.
* `TELEGRAM_CHAT_ID` *(Opcional)*: Chat ID para reportes consolidados generales.
* `CRON_SECRET` *(Opcional)*: Secreto compartido para endpoints protegidos.

También puedes ejecutar las tareas localmente con:
```bash
npm run cron:run -- market   # scanner + scrapper-tradfi + insights-tradfi
npm run cron:run -- crypto   # bot + insights-cripto + cleanup
npm run cron:run -- cleanup  # limpieza de retención en Supabase
```

---

## 📊 Formato de Alertas Cuantitativas (Telegram)

Cuando el escáner detecta condiciones de sobrecompra o sobreventa en activos de tu portafolio, despacha una notificación estructurada como la siguiente:

```text
🦅 ALERTA MTFA: VIG.BA | 🟢 SEÑAL DE COMPRA (Sobreventa RSI: 26.40) | Precio Actual: $ 10.310,00

🦅 ALERTA MTFA: VIG.BA
────────────────────────
🟢 SEÑAL DE COMPRA (Sobreventa RSI: 26.40)
💵 Precio Actual: $ 10.310,00

📊 Análisis Técnico Cuantitativo:
• Indicador: RSI (14 períodos de Wilder)
• Lectura: 26.40 (Zona de Sobreventa extrema < 30)
• Posición en Cartera: 11 nominales
• Precio Base de Compra: $ 10.500,00

💡 Interpretación Cuantitativa: Agotamiento vendedor detectado en temporalidad diaria. Evaluar compras tácticas o rebalanceo alcista.
────────────────────────
⚙️ CondorFi Quantitative Trading Terminal
```

---

## 🗺️ Roadmap & Posibles Mejoras

- [x] Gestión de portafolio Mark-to-Market con conversión FX en vivo.
- [x] Soporte estricto de CEDEARs BYMA (.BA) con CCL implícito.
- [x] Motor de escaneo técnico con cálculo de RSI(14) de Wilder.
- [x] Integración de Telegram Bot con autenticación OTP y Webhooks.
- [x] Automatización bursátil mediante GitHub Actions.
- [x] **Historial de Alertas en Dashboard:** Registro auditable en Supabase y Centro de Notificaciones en la UI con feed en vivo.
- [x] **Modo Demostración / Invitado ("One-Click Demo"):** Botón de acceso inmediato desde la Landing/Login sin registro obligatorio.
- [x] **Confluencia Multi-Temporal (MTFA 1D + 1H):** Confirmación combinada de micro-impulso horario y macro-tendencia diaria (Wilder RSI).
- [x] **Curva de Rendimiento Histórico (Equity Curve):** Gráfica interactiva de evolución patrimonial comparada contra el S&P 500 (SPY) con cálculo de Alpha, Beta y Sharpe Ratio.

---

## 📜 Disclaimer

> **Aviso Legal:** CondorFi es un desarrollo de software con fines demostrativos y de investigación cuantitativa. Las señales, indicadores técnicos y proyecciones calculadas por el sistema no constituyen asesoramiento financiero, recomendaciones de compra/venta ni intermediación bursátil bajo ninguna circunstancia.

