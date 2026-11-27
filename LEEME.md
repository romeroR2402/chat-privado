# Chat Privado (se instala como "Puzzle Bloques")

Para no llamar la atención, en el teléfono aparece como un juego: ícono de bloques de colores y nombre **Puzzle Bloques**.

- **Al abrir la app se ve un juego de bloques que se puede jugar** (tablero 8×8: arrastras piezas y borras filas o columnas completas).
- **Para entrar al chat: toca 5 veces seguidas el puntaje** (el número grande de arriba), en menos de 3 segundos.
- **Para volver al juego:** botón 🎮 en el chat, "Volver al juego" en *Mi cuenta*, o tocar el ícono en la pantalla de entrada. Si la app pasa más de 30 segundos en segundo plano, al volver aparece el juego.
- Los mensajes siguen llegando mientras se ve el juego. Las notificaciones solo dicen "¡Tienes algo nuevo! 🎁".
- El nombre se cambia en `config.js` (`APP_NAME`), `manifest.webmanifest` e `index.html`.

Chat al estilo WhatsApp entre **el administrador y cada usuario aprobado**, con cifrado de extremo a extremo.

## Cómo funciona
- La gente se registra con correo y contraseña. Su cuenta queda **pendiente** hasta que el administrador la aprueba.
- **La primera persona que entra a la app se vuelve administrador.** Entra tú primero.
- Cada usuario solo ve y escribe en su chat con el administrador. Los usuarios no se ven entre sí.
- El administrador puede aprobar, rechazar y bloquear usuarios.

## Emojis, GIFs e instalación
- **Emojis**: botón 😊 junto al clip. Tiene categorías y una sección de "Recientes". Si un mensaje lleva solo 1 a 3 emojis, se ven grandes, como en WhatsApp.
- **GIFs**: pestaña "GIF" del mismo panel. El GIF elegido se descarga y se envía **cifrado** como video en bucle. También se pueden enviar GIFs desde la galería.
  - Para **buscar** GIFs hace falta una clave gratuita de GIPHY: entra a https://developers.giphy.com → *Create an App* → *API*, copia la clave y pégala en `config.js` (`GIPHY_KEY`).
  - Lo que se escribe en el buscador de GIFs sí lo ve GIPHY. Los mensajes no.
- **Instalar como app**: botón "Instalar app" en la pantalla de entrada y en *Mi cuenta*. En Android, y en computadoras con Chrome o Edge, se instala con un clic. En iPhone muestra los pasos (Safari → Compartir → Agregar a pantalla de inicio).

## Seguridad
- **Cifrado de extremo a extremo** (Web Crypto: ECDH P‑256 + AES‑256‑GCM). Los textos, fotos, videos y PDF se cifran en el dispositivo antes de enviarse. En Supabase solo se guardan datos ilegibles.
- La clave privada de cada persona se guarda en el servidor **cifrada con su contraseña** (PBKDF2, 600 000 iteraciones). En el navegador se guarda como clave no exportable.
- **Código de seguridad** (botón del candado): si coincide en los dos teléfonos, nadie más puede leer la conversación.
- Las reglas de la base de datos impiden que alguien lea o escriba conversaciones ajenas, se apruebe a sí mismo o edite mensajes.
- Los archivos van a un almacenamiento privado (bucket `chat-media`) ya cifrados, con un límite de 50 MB.
- Las notificaciones no muestran el contenido de los mensajes.

**Importante:**
- Si alguien **olvida su contraseña** y la restablece por correo, se le crean claves nuevas y **pierde su historial**. Esto es inevitable con un cifrado real.
- Cambiar la contraseña desde *Mi cuenta → Cambiar contraseña* sí conserva todo el historial.

## Publicarla (GitHub Pages, igual que Los-ponpones)
La app se publica en **https://chat.appsromero.com** desde el repositorio `romeroR2402/chat-privado` (rama `main`). El archivo `CNAME` ya trae el dominio.

1. **GitHub → Settings → Pages**: en *Source* elige "Deploy from a branch", rama `main`, carpeta `/ (root)`. Guarda.
2. **DNS de appsromero.com** (donde configuraste `ponpones`): agrega un registro **CNAME** con nombre `chat` que apunte a `romeror2402.github.io`.
3. Cuando GitHub diga que el dominio está listo, marca **Enforce HTTPS**.
4. **Supabase → psicoagenda → Authentication → URL Configuration → Redirect URLs**: agrega `https://chat.appsromero.com/**`.
5. Abre https://chat.appsromero.com y **regístrate tú primero** para quedar como administrador.
6. En el celular: menú del navegador → **"Agregar a pantalla de inicio"**.

## Notas
- Comparte la base de usuarios con psicoagenda. Quien ya tenga cuenta allí puede iniciar sesión en el chat, pero solo aparecerá como solicitud pendiente.
- Los correos de confirmación usan la plantilla de psicoagenda. Se cambian en Authentication → Email Templates.
- Archivos: `index.html`, `app.js` (interfaz), `crypto.js` (cifrado), `config.js` (datos del proyecto), `sw.js` + `manifest.webmanifest` (app instalable), `CNAME` (dominio), `vendor/supabase.js` (librería incluida).
