# Guion del vídeo de demostración

**Vídeo publicado:** <https://drive.google.com/file/d/19I1tC2mli4vdd3q9d45BIONEqYLb7rBd/view?usp=sharing>

**Duración máxima:** 3 minutos (objetivo: 2:40).
**Requisito:** mostrar la URL pública, el usuario de prueba y las evidencias
principales: RAG con fuentes, herramienta externa, historial y dos usuarios.

---

## 1. Antes de grabar

- Usar la **URL pública** desplegada, no `localhost`.
- Tener a mano la cuenta de prueba (`docente@globeguide.ai`); la contraseña se
  entrega en el texto de la entrega, no en el repositorio.
- Ventana del navegador a 1920 × 1080, zoom al 100 % y sin pestañas personales.
- Cerrar notificaciones del sistema.
- Abrir antes `/api/health` y `/livez` para despertar Render; la primera
  petición tras 15 minutos de inactividad puede tardar ~1 minuto.

### Herramientas recomendadas

| Herramienta | Cuándo usarla |
|-------------|----------------|
| **OBS Studio** (gratis) | Grabación local sin límite de tiempo, pantalla + micrófono. |
| **Loom** (gratis, extensión) | La opción más rápida: pantalla + cámara + enlace para compartir. |
| **Grabadora de pantalla de Windows** (`Win + Shift + S` → vídeo) | Sin instalar nada; suficiente para una demo corta. |

> No hace falta edición: con cortes entre escenas y una voz clara es
> suficiente. Si se graba sin micrófono, añadir rótulos con el texto clave.

---

## 2. Guion escena por escena (2:40)

### 0:00 — Portada (15 s)

- Abrir la URL pública y mostrar la barra de direcciones.
- Arrastrar el globo ASCII unos segundos.
- Decir: «GlobeGuide AI es un guía turístico con RAG, memoria persistente y
  herramientas en vivo. Todo lo que responde se puede comprobar».

### 0:15 — Login y panel (20 s)

- Iniciar sesión con la cuenta de prueba.
- Mostrar el panel: destino activo, métricas reales y conversaciones recientes.
- Mencionar que cada usuario ve solo sus conversaciones.

### 0:35 — Destino y RAG (35 s)

- Ir a **Destinos**, elegir **Ecuador → Manabí → Portoviejo** y pulsar
  **Hablar con el guía**.
- Preguntar: «¿Qué puedo hacer durante tres días en Portoviejo? Cita la guía
  de la ciudad».
- Desplegar **Fuentes**: documento, ubicación y similitud. Señalar el alcance
  **ciudad**.

### 1:10 — Herramienta externa (25 s)

- Preguntar: «¿Qué tiempo hará mañana en Portoviejo? Consulta el clima real».
- Desplegar la fuente y mostrar que es de tipo **Herramienta**
  (`consultar_clima`, Open-Meteo), distinta de las documentales.

### 1:35 — Historial y memoria (25 s)

- Recargar con `F5`: el historial y el destino se recuperan del backend.
- Abrir la conversación anterior y preguntar: «Si llueve el segundo día, ¿qué
  plan bajo techo me recomiendas?».
- Señalar que el agente recuerda el itinerario sin repetirlo.

### 2:00 — Segundo usuario (25 s)

- Cerrar sesión y entrar con `segundo@globeguide.ai`.
- Mostrar que su historial está vacío: no ve las conversaciones de la primera
  cuenta. Volver a la cuenta de prueba.

### 2:25 — Cierre (15 s)

- Volver al panel y mostrar de nuevo la URL pública.
- Mencionar el repositorio y el informe en PDF publicado en el repositorio.

---

## 3. Qué debe quedar visible

- [ ] URL pública en la barra de direcciones.
- [ ] Panel con métricas y perfil.
- [ ] Respuesta RAG con documento, fuente y similitud.
- [ ] Respuesta con herramienta externa (Open-Meteo).
- [ ] Historial tras recargar y conversación continuada.
- [ ] Segundo usuario con historial propio vacío.

## 4. Errores que conviene evitar

- Superar los 3 minutos: recortar la explicación, no las evidencias.
- Enseñar claves, tokens o la consola con secretos.
- Grabar `localhost` en lugar de la URL desplegada.
- Cortar antes de que se desplieguen las fuentes.
- Grabar en vertical o con notificaciones personales.
