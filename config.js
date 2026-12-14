// Conexión al servidor (Supabase). Mientras estén vacíos, la app funciona en
// "modo demostración" y guarda los registros solo en el celular.
// La clave publicable (anon) es pública por diseño: la seguridad la dan las reglas de la base.
window.FC_CONFIG = {
  supabaseUrl: 'https://ostslvskgwiatlapveno.supabase.co',
  supabaseKey: 'sb_publishable_7v29nwfNdnrF4WS7Z_SUxg_1ZEDV9l4',
  // Clave pública para los avisos al celular (Web Push). La privada va en los secretos de GitHub.
  vapidPublic: 'BECy1bQONQ7U0g0fzRcMuMXTzSvq33karzH-NolD5D8Qq-UbGfak5vMGsU6sFFvzTKJUOCvZIVkKDIgLIarjhiY'
};
